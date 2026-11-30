package my.maxcom.app.live

import java.util.Locale

/* The camera-lost picture of a live (decision 2026-11-29, option C, 2026.11.16 b2). Pure rules: no Android classes, so
   the unit tests and the engine share them. The drawing itself is LostCardRenderer. */

/** What the stream shows over the held last picture: nothing, the small pill, or the full card. */
enum class LostCardState { NONE, PILL, CARD }

/** The words of one language: the pill, the main line and the sub line of the card. [rtl] for Arabic. */
class LostCardText(val pill: String, val main: String, val sub: String, val rtl: Boolean)

/**
 * What the Dart side tells the engine: the MAXCOM Kiosk Box SCREEN language (`ms`, `en` or `ar`), the surau name
 * (spaced capitals on the card; empty = none) and the surau logo bytes (null = the MAXCOM mark). [nameWithLogo] false
 * says the logo already carries the name (a wordmark): the name is then left out only when the logo is really drawn
 * ([LostCardLogic.nameFor]). Safe defaults: BM, no name, no logo.
 */
class LostCardConfig(val lang: String, val name: String, val logo: ByteArray?, val nameWithLogo: Boolean = true) {
    companion object {
        /** A logo larger than this is ignored (the card then shows the MAXCOM mark). */
        const val MAX_LOGO_BYTES = 4 * 1024 * 1024
        const val MAX_NAME = 80

        val DEFAULT = LostCardConfig(LostCardLogic.LANG_MS, "", null)

        /** Never throws: a bad part falls back to its default. */
        fun fromMap(m: Map<*, *>?): LostCardConfig {
            if (m == null) return DEFAULT
            val name = (m["name"] as? String)?.trim().orEmpty().take(MAX_NAME)
            val logo = (m["logo"] as? ByteArray)?.takeIf { it.isNotEmpty() && it.size <= MAX_LOGO_BYTES }
            val withLogo = m["nameWithLogo"] as? Boolean ?: true
            return LostCardConfig(LostCardLogic.langOf(m["lang"] as? String), name, logo, withLogo)
        }
    }
}

object LostCardLogic {
    /** The name the card writes: all of it, except when the logo carries it AND the logo bytes did decode and are drawn. */
    fun nameFor(cfg: LostCardConfig, logoDrawn: Boolean): String = if (logoDrawn && !cfg.nameWithLogo) "" else cfg.name

    const val LANG_MS = "ms"
    const val LANG_EN = "en"
    const val LANG_AR = "ar"

    /** A camera still lost after this long gets the full card; before it only the small pill (the last picture stays). */
    const val CARD_AFTER_MS = 10_000L

    /** One language only; anything unknown is Bahasa Melayu. */
    fun langOf(raw: String?): String = when (raw?.trim()?.lowercase(Locale.ROOT)) {
        LANG_EN -> LANG_EN
        LANG_AR -> LANG_AR
        else -> LANG_MS
    }

    /** The main line is the kiosk display's `liveResuming` of the same language (apps/kiosk-display/src/i18n.ts). */
    fun textFor(lang: String): LostCardText = when (langOf(lang)) {
        LANG_EN -> LostCardText(
            pill = "Reconnecting the camera",
            main = "The broadcast will resume shortly",
            sub = "Reconnecting the camera. Please stay with us.",
            rtl = false,
        )
        LANG_AR -> LostCardText(
            pill = "جارٍ إعادة الاتصال بالكاميرا",
            main = "سيُستأنف البث بعد قليل",
            sub = "جارٍ إعادة الاتصال بالكاميرا. يُرجى البقاء معنا.",
            rtl = true,
        )
        else -> LostCardText(
            pill = "Menyambung semula kamera",
            main = SourceLogic.LOST_MESSAGE,
            sub = "Sedang menyambung semula kamera. Sila kekal bersama kami.",
            rtl = false,
        )
    }

    /**
     * What to show now. [everPlayed]: the camera has delivered at least one picture in this source. A camera that never
     * did (the live began with it unreachable) has no last picture to hold, so it gets the card at once. Otherwise the
     * pill for the first [CARD_AFTER_MS], then the card. Not lost (connecting, playing, idle, stopped): nothing, so the
     * picture's return clears pill and card at once.
     */
    fun stateFor(link: CameraLinkState, everPlayed: Boolean, lostSinceMs: Long, nowMs: Long): LostCardState {
        if (link != CameraLinkState.LOST) return LostCardState.NONE
        if (!everPlayed) return LostCardState.CARD
        val lostFor = if (lostSinceMs <= 0 || nowMs < lostSinceMs) 0L else nowMs - lostSinceMs
        return if (lostFor >= CARD_AFTER_MS) LostCardState.CARD else LostCardState.PILL
    }

    /** True when the Arabic script is in [s]: no letter spacing then (it would break the joined letters). */
    fun hasArabic(s: String): Boolean = s.any { it.code in 0x0600..0x06FF || it.code in 0x0750..0x077F || it.code in 0xFB50..0xFDFF || it.code in 0xFE70..0xFEFF }
}

/** Sizes of the drawing as shares of the real stream size (all in pixels of a [w] x [h] frame). */
object LostCardLayout {
    /** The TV draws its own "SIARAN LANGSUNG" strip over the bottom of the picture: the card keeps clear of it. */
    const val SAFE_BOTTOM_SHARE = 0.15f

    /** The card's content is never nearer to the top than this share of the height. */
    const val MIN_TOP_SHARE = 0.03f

    class Card(
        val tileH: Float,
        val gapLogo: Float,
        val nameSize: Float,
        val gapName: Float,
        val mainSize: Float,
        val gapMain: Float,
        val subSize: Float,
        val gapSub: Float,
        val dot: Float,
        val dotGap: Float,
        /** The widest a line of text gets before it wraps. */
        val textWidth: Float,
    )

    fun card(w: Int, h: Int): Card {
        val fw = w.toFloat()
        return Card(
            tileH = fw * 0.13f,
            gapLogo = fw * 0.030f,
            nameSize = fw * 0.016f,
            gapName = fw * 0.030f,
            mainSize = fw * 0.038f,
            gapMain = fw * 0.016f,
            subSize = fw * 0.0185f,
            gapSub = fw * 0.036f,
            dot = fw * 0.0125f,
            dotGap = fw * 0.0125f,
            textWidth = fw * 0.80f,
        )
    }

    /**
     * The top of the content block: centred inside the part of the frame above the TV strip, never above
     * [MIN_TOP_SHARE]. A block taller than that room (a long line that wrapped twice) starts at the minimum and
     * [fitScale] tells the renderer how much to shrink it.
     */
    fun contentTop(contentH: Float, h: Int): Float {
        val room = h * (1f - SAFE_BOTTOM_SHARE)
        return maxOf(h * MIN_TOP_SHARE, (room - contentH) / 2f)
    }

    /** 1 when the block fits above the TV strip, else the factor that makes it fit. */
    fun fitScale(contentH: Float, h: Int): Float {
        val room = h * (1f - SAFE_BOTTOM_SHARE) - h * MIN_TOP_SHARE
        return if (contentH <= room || contentH <= 0f) 1f else room / contentH
    }

    class Pill(
        val top: Float,
        val right: Float,
        val textSize: Float,
        val padX: Float,
        val padY: Float,
        val spinner: Float,
        val spinnerStroke: Float,
        val gap: Float,
    )

    fun pill(w: Int, @Suppress("UNUSED_PARAMETER") h: Int): Pill {
        val fw = w.toFloat()
        return Pill(
            top = fw * 0.028f,
            right = fw * 0.035f,
            textSize = fw * 0.0175f,
            padX = fw * 0.016f,
            padY = fw * 0.0085f,
            spinner = fw * 0.0155f,
            spinnerStroke = fw * 0.0028f,
            gap = fw * 0.0085f,
        )
    }
}
