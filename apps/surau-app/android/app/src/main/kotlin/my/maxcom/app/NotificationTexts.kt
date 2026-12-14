package my.maxcom.app

import android.content.Context
import org.json.JSONObject

/**
 * The words of the two phone notifications (the live service and the upload worker), in the language the person chose
 * in the app. The app has its own language switch and does not follow the phone's, so Dart sends the ready texts with
 * `start` (live) and `enqueue` (upload), and this class keeps them.
 *
 * Kept on disk ([NotificationTextsStore]) because an upload outlives the app's process: WorkManager can start the
 * worker with no Flutter engine at all, and the worker reads the texts from here each time it draws the notification.
 * Anything missing, empty or too long falls back to Bahasa Malaysia, the wording the notifications always had.
 */
data class NotificationTexts(
    val liveTitle: String = LIVE_TITLE,
    val liveStop: String = LIVE_STOP,
    val liveChannel: String = LIVE_CHANNEL,
    val uploadTitle: String = UPLOAD_TITLE,
    val uploadCancel: String = UPLOAD_CANCEL,
    val uploadChannel: String = UPLOAD_CHANNEL,
    /** With the placeholders {i}, {n} and {pct}; used when a recording goes up in more than one part. */
    val uploadPart: String = UPLOAD_PART,
) {
    /** The progress line: numbers only, so no address, token, file name or kuliah title can get into it. */
    fun progress(partIndex: Int, partCount: Int, pct: Int): String =
        if (partCount > 1) {
            uploadPart.replace("{i}", partIndex.toString()).replace("{n}", partCount.toString())
                .replace("{pct}", pct.toString())
        } else {
            "$pct%"
        }

    fun toJson(): String = JSONObject().apply {
        for ((k, v) in fields()) put(k, v)
    }.toString()

    private fun fields() = listOf(
        KEY_LIVE_TITLE to liveTitle, KEY_LIVE_STOP to liveStop, KEY_LIVE_CHANNEL to liveChannel,
        KEY_UPLOAD_TITLE to uploadTitle, KEY_UPLOAD_CANCEL to uploadCancel, KEY_UPLOAD_CHANNEL to uploadChannel,
        KEY_UPLOAD_PART to uploadPart,
    )

    companion object {
        // Bahasa Malaysia: today's wording, the fallback of every key.
        const val LIVE_TITLE = "MAXCOM sedang bersiaran"
        const val LIVE_STOP = "Hentikan siaran"
        const val LIVE_CHANNEL = "Siaran langsung"
        const val UPLOAD_TITLE = "MAXCOM memuat naik rakaman"
        const val UPLOAD_CANCEL = "Batal"
        const val UPLOAD_CHANNEL = "Muat naik rakaman"
        const val UPLOAD_PART = "Bahagian {i} daripada {n}: {pct}%"

        const val KEY_LIVE_TITLE = "liveTitle"
        const val KEY_LIVE_STOP = "liveStop"
        const val KEY_LIVE_CHANNEL = "liveChannel"
        const val KEY_UPLOAD_TITLE = "uploadTitle"
        const val KEY_UPLOAD_CANCEL = "uploadCancel"
        const val KEY_UPLOAD_CHANNEL = "uploadChannel"
        const val KEY_UPLOAD_PART = "uploadPart"

        /** A notification line is short; anything longer is not a text the app wrote. */
        const val MAX_LENGTH = 200

        val DEFAULT = NotificationTexts()

        /** One text: the value when it is a usable string, else [fallback]. Control characters are dropped. */
        private fun pick(value: Any?, fallback: String): String {
            val s = (value as? String)?.filter { !it.isISOControl() }?.trim() ?: return fallback
            return if (s.isEmpty() || s.length > MAX_LENGTH) fallback else s
        }

        /**
         * From the map Dart sent. Null when the call carried no texts (an older caller): the caller then keeps what
         * is stored instead of overwriting it with Bahasa Malaysia.
         */
        fun fromMap(map: Map<*, *>?): NotificationTexts? {
            if (map == null) return null
            return NotificationTexts(
                liveTitle = pick(map[KEY_LIVE_TITLE], LIVE_TITLE),
                liveStop = pick(map[KEY_LIVE_STOP], LIVE_STOP),
                liveChannel = pick(map[KEY_LIVE_CHANNEL], LIVE_CHANNEL),
                uploadTitle = pick(map[KEY_UPLOAD_TITLE], UPLOAD_TITLE),
                uploadCancel = pick(map[KEY_UPLOAD_CANCEL], UPLOAD_CANCEL),
                uploadChannel = pick(map[KEY_UPLOAD_CHANNEL], UPLOAD_CHANNEL),
                uploadPart = pick(map[KEY_UPLOAD_PART], UPLOAD_PART).let {
                    // A part text with no placeholder would show the same line for every part: use the BM template.
                    if (it.contains("{i}") && it.contains("{n}") && it.contains("{pct}")) it else UPLOAD_PART
                },
            )
        }

        /** From what [toJson] wrote; Bahasa Malaysia for a null, empty or damaged value. */
        fun fromJson(json: String?): NotificationTexts {
            if (json.isNullOrEmpty()) return DEFAULT
            return try {
                val o = JSONObject(json)
                fromMap(o.keys().asSequence().associateWith { o.opt(it) }) ?: DEFAULT
            } catch (_: Exception) {
                DEFAULT
            }
        }
    }
}

/** The one place the texts live on the phone: a language is per phone, so one set, the last one the app sent. */
object NotificationTextsStore {
    private const val PREFS = "maxcom_notification_texts"
    private const val KEY = "texts"

    fun save(context: Context, texts: NotificationTexts) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY, texts.toJson()).apply()
    }

    /** What the app last sent; Bahasa Malaysia before it ever did. */
    fun load(context: Context): NotificationTexts =
        NotificationTexts.fromJson(context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY, null))
}
