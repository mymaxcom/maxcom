package my.maxcom.app.live

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RadialGradient
import android.graphics.RectF
import android.graphics.Shader
import android.graphics.Typeface
import android.text.Layout
import android.text.StaticLayout
import android.text.TextDirectionHeuristics
import android.text.TextPaint
import java.util.Locale
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min

/**
 * Draws the camera-lost picture with android.graphics.Canvas at the REAL stream size, so the text is crisp and the
 * platform shapes the Arabic. One bitmap per state and language; the engine adds it as a full-frame image filter and
 * draws it again only when the state, the language, the name or the logo changes. The pill bitmap is transparent
 * everywhere except the pill, so the held last picture stays visible.
 */
object LostCardRenderer {
    private const val GLASS = 0xFF06302B.toInt()
    private const val GLASS_LIGHT = 0xFF0D4A43.toInt()
    private const val TEAL = 0xFF0B5C55.toInt()
    private const val TEAL_NAME = 0xFF5FE0C4.toInt()
    private const val SUB = 0xFFCFE3DF.toInt()
    private const val GOLD = 0xFFF0C97A.toInt()

    /** The longest side a decoded logo keeps (a bigger picture is sampled down while it is read). */
    private const val LOGO_MAX_SIDE = 640

    /** Reads the logo bytes into a bitmap no bigger than [LOGO_MAX_SIDE]; null for bytes that are not a picture. */
    fun decodeLogo(bytes: ByteArray?): Bitmap? {
        if (bytes == null || bytes.isEmpty()) return null
        return try {
            val o = BitmapFactory.Options().apply { inJustDecodeBounds = true }
            BitmapFactory.decodeByteArray(bytes, 0, bytes.size, o)
            if (o.outWidth <= 0 || o.outHeight <= 0) return null
            var sample = 1
            while (max(o.outWidth, o.outHeight) / sample > LOGO_MAX_SIDE * 2) sample *= 2
            val d = BitmapFactory.Options().apply { inSampleSize = sample }
            BitmapFactory.decodeByteArray(bytes, 0, bytes.size, d)
        } catch (_: RuntimeException) {
            null
        } catch (_: OutOfMemoryError) {
            null
        }
    }

    /** A [w] x [h] bitmap for [state] (never [LostCardState.NONE]). */
    fun render(state: LostCardState, w: Int, h: Int, text: LostCardText, name: String, logo: Bitmap?, mark: Bitmap?): Bitmap {
        val bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
        val c = Canvas(bmp)
        when (state) {
            LostCardState.PILL -> drawPill(c, w, h, text)
            LostCardState.CARD -> drawCard(c, w, h, text, name, logo, mark)
            LostCardState.NONE -> {}
        }
        return bmp
    }

    private fun tp(size: Float, color: Int, bold: Boolean): TextPaint = TextPaint(Paint.ANTI_ALIAS_FLAG or Paint.SUBPIXEL_TEXT_FLAG).apply {
        textSize = size
        this.color = color
        typeface = Typeface.create("sans-serif", if (bold) Typeface.BOLD else Typeface.NORMAL)
    }

    private fun layout(s: String, p: TextPaint, width: Int, rtl: Boolean): StaticLayout =
        StaticLayout.Builder.obtain(s, 0, s.length, p, max(1, width))
            .setAlignment(Layout.Alignment.ALIGN_CENTER)
            .setTextDirection(if (rtl) TextDirectionHeuristics.RTL else TextDirectionHeuristics.LTR)
            .setIncludePad(false)
            .build()

    private fun drawPill(c: Canvas, w: Int, h: Int, t: LostCardText) {
        val g = LostCardLayout.pill(w, h)
        val p = tp(g.textSize, Color.WHITE, true)
        val textW = p.measureText(t.pill)
        val lay = layout(t.pill, p, Math.ceil(textW.toDouble()).toInt() + 2, t.rtl)
        val inner = max(lay.height.toFloat(), g.spinner)
        val pillH = inner + 2 * g.padY
        val pillW = g.padX * 2 + g.spinner + g.gap + lay.width
        val right = w - g.right
        val box = RectF(right - pillW, g.top, right, g.top + pillH)
        val bg = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.argb(230, 6, 48, 43) }
        c.drawRoundRect(box, pillH / 2f, pillH / 2f, bg)
        // Row order follows the language: the spinner leads, so it sits at the left in LTR and at the right in RTL.
        val spinX = if (t.rtl) box.right - g.padX - g.spinner else box.left + g.padX
        val textX = if (t.rtl) box.left + g.padX else box.left + g.padX + g.spinner + g.gap
        val cy = box.centerY()
        drawSpinner(c, spinX + g.spinner / 2f, cy, g.spinner, g.spinnerStroke)
        c.save()
        c.translate(textX, cy - lay.height / 2f)
        lay.draw(c)
        c.restore()
    }

    private fun drawSpinner(c: Canvas, cx: Float, cy: Float, d: Float, stroke: Float) {
        val r = RectF(cx - d / 2f + stroke / 2f, cy - d / 2f + stroke / 2f, cx + d / 2f - stroke / 2f, cy + d / 2f - stroke / 2f)
        val ring = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            strokeWidth = stroke
            color = Color.argb(77, 240, 201, 122)
        }
        c.drawOval(r, ring)
        ring.color = GOLD
        ring.strokeCap = Paint.Cap.ROUND
        c.drawArc(r, -90f, 100f, false, ring)
    }

    private fun drawCard(c: Canvas, w: Int, h: Int, t: LostCardText, rawName: String, logo: Bitmap?, mark: Bitmap?) {
        // Background: the radial dark green of the mockup (ellipse at 50% 30%, light centre to the glass colour).
        val cx = w * 0.5f
        val cy = h * 0.3f
        val reach = hypot(max(cx, w - cx), max(cy, h - cy)) * 0.62f
        val bg = Paint().apply { shader = RadialGradient(cx, cy, reach, GLASS_LIGHT, GLASS, Shader.TileMode.CLAMP) }
        c.drawRect(0f, 0f, w.toFloat(), h.toFloat(), bg)

        val g = LostCardLayout.card(w, h)
        val textW = g.textWidth.toInt()
        val arabicName = LostCardLogic.hasArabic(rawName)
        val name = if (arabicName) rawName else rawName.uppercase(Locale.ROOT)
        val namePaint = tp(g.nameSize, TEAL_NAME, true).apply { if (!arabicName) letterSpacing = 0.32f }
        val nameLay = if (name.isEmpty()) null else layout(name, namePaint, textW, t.rtl && arabicName)
        val mainLay = layout(t.main, tp(g.mainSize, Color.WHITE, true), textW, t.rtl)
        val subLay = layout(t.sub, tp(g.subSize, SUB, false), textW, t.rtl)

        // The logo tile: a white rounded tile, as wide as the picture's own shape says (a square mark, a wide wordmark).
        val pic = logo ?: mark
        val tileH = g.tileH
        val aspect = if (pic != null && pic.height > 0) pic.width.toFloat() / pic.height else 1f
        val tileW = (tileH * aspect).coerceIn(tileH, min(tileH * 5f, w * 0.5f))

        var total = tileH
        if (nameLay != null) total += g.gapLogo + nameLay.height
        total += g.gapName + mainLay.height + g.gapMain + subLay.height + g.gapSub + g.dot
        val scale = LostCardLayout.fitScale(total, h)
        val top = LostCardLayout.contentTop(total * scale, h)

        c.save()
        c.translate(w / 2f, top)
        c.scale(scale, scale)
        var y = 0f

        val tile = RectF(-tileW / 2f, y, tileW / 2f, y + tileH)
        c.drawRoundRect(tile, tileH * 0.18f, tileH * 0.18f, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.WHITE })
        val pad = tileH * 0.09f
        if (pic != null) {
            val dst = RectF(tile.left + pad, tile.top + pad, tile.right - pad, tile.bottom - pad)
            c.drawBitmap(pic, null, fit(pic, dst), Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG))
        } else {
            val mp = tp(tileH * 0.2f, TEAL, true)
            c.drawText("MAXCOM", -mp.measureText("MAXCOM") / 2f, tile.centerY() + mp.textSize * 0.35f, mp)
        }
        y += tileH

        if (nameLay != null) {
            y += g.gapLogo
            drawCentred(c, nameLay, y)
            y += nameLay.height
        }
        y += g.gapName
        drawCentred(c, mainLay, y)
        y += mainLay.height + g.gapMain
        drawCentred(c, subLay, y)
        y += subLay.height + g.gapSub

        val dot = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = GOLD }
        val r = g.dot / 2f
        for (i in -1..1) c.drawCircle(i * (g.dot + g.dotGap), y + r, r, dot)
        c.restore()
    }

    private fun drawCentred(c: Canvas, l: StaticLayout, y: Float) {
        c.save()
        c.translate(-l.width / 2f, y)
        l.draw(c)
        c.restore()
    }

    /** [dst] shrunk to the picture's own shape (never stretched), centred. */
    private fun fit(pic: Bitmap, dst: RectF): RectF {
        val pa = pic.width.toFloat() / pic.height
        val da = dst.width() / dst.height()
        return if (pa > da) {
            val hh = dst.width() / pa
            RectF(dst.left, dst.centerY() - hh / 2f, dst.right, dst.centerY() + hh / 2f)
        } else {
            val ww = dst.height() * pa
            RectF(dst.centerX() - ww / 2f, dst.top, dst.centerX() + ww / 2f, dst.bottom)
        }
    }
}
