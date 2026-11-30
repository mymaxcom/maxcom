package my.maxcom.app.live

import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.Test

/** The camera-lost picture (option C, 2026-11-29): the state machine, the language, the words and the layout rules. */
class LostCardTest {
    private val t0 = 1_700_000_000_000L

    private fun state(link: CameraLinkState, everPlayed: Boolean, lostSince: Long, now: Long) =
        LostCardLogic.stateFor(link, everPlayed, lostSince, now)

    // ---- state machine ----

    @Test
    fun aCameraThatIsNotLostShowsNothing() {
        for (l in listOf(CameraLinkState.IDLE, CameraLinkState.CONNECTING, CameraLinkState.PLAYING, CameraLinkState.STOPPED)) {
            assertEquals(LostCardState.NONE, state(l, true, 0, t0))
            assertEquals(LostCardState.NONE, state(l, false, 0, t0))
        }
    }

    @Test
    fun lostForLessThanTenSecondsShowsOnlyThePill() {
        assertEquals(LostCardState.PILL, state(CameraLinkState.LOST, true, t0, t0))
        assertEquals(LostCardState.PILL, state(CameraLinkState.LOST, true, t0, t0 + 1))
        assertEquals(LostCardState.PILL, state(CameraLinkState.LOST, true, t0, t0 + 9_999))
    }

    @Test
    fun lostForTenSecondsOrMoreShowsTheCard() {
        assertEquals(10_000L, LostCardLogic.CARD_AFTER_MS)
        assertEquals(LostCardState.CARD, state(CameraLinkState.LOST, true, t0, t0 + 10_000))
        assertEquals(LostCardState.CARD, state(CameraLinkState.LOST, true, t0, t0 + 10_001))
        assertEquals(LostCardState.CARD, state(CameraLinkState.LOST, true, t0, t0 + 9 * 60_000L))
    }

    @Test
    fun aCameraThatNeverDeliveredAPictureShowsTheCardAtOnce() {
        assertEquals(LostCardState.CARD, state(CameraLinkState.LOST, false, t0, t0))
        assertEquals(LostCardState.CARD, state(CameraLinkState.LOST, false, 0, t0))
    }

    @Test
    fun thePictureReturningClearsPillAndCardAtOnce() {
        // lost long enough for the card, then the link plays again: nothing on the very next look
        assertEquals(LostCardState.CARD, state(CameraLinkState.LOST, true, t0, t0 + 30_000))
        assertEquals(LostCardState.NONE, state(CameraLinkState.PLAYING, true, 0, t0 + 30_001))
        // and the same after only the pill, and after a card that was there from the start
        assertEquals(LostCardState.NONE, state(CameraLinkState.PLAYING, true, 0, t0 + 3_000))
        assertEquals(LostCardState.NONE, state(CameraLinkState.PLAYING, true, 0, t0 + 5))
    }

    @Test
    fun aLossClockThatIsUnsetOrInTheFutureCountsAsJustLost() {
        assertEquals(LostCardState.PILL, state(CameraLinkState.LOST, true, 0, t0))
        assertEquals(LostCardState.PILL, state(CameraLinkState.LOST, true, t0 + 5_000, t0))
    }

    // ---- language ----

    @Test
    fun theLanguageIsOneOfThreeAndBahasaMelayuWhenUnknown() {
        assertEquals("ms", LostCardLogic.langOf("ms"))
        assertEquals("en", LostCardLogic.langOf("en"))
        assertEquals("ar", LostCardLogic.langOf("ar"))
        assertEquals("en", LostCardLogic.langOf(" EN "))
        assertEquals("ms", LostCardLogic.langOf(null))
        assertEquals("ms", LostCardLogic.langOf(""))
        assertEquals("ms", LostCardLogic.langOf("fr"))
        assertEquals("ms", LostCardLogic.langOf("auto"))
    }

    @Test
    fun theWordsFollowTheChosenLanguageAndOnlyThatLanguage() {
        val ms = LostCardLogic.textFor("ms")
        assertEquals("Menyambung semula kamera", ms.pill)
        assertEquals("Siaran akan bersambung sebentar lagi", ms.main)
        assertEquals("Sedang menyambung semula kamera. Sila kekal bersama kami.", ms.sub)
        assertFalse(ms.rtl)
        val en = LostCardLogic.textFor("en")
        assertEquals("Reconnecting the camera", en.pill)
        assertEquals("The broadcast will resume shortly", en.main)
        assertEquals("Reconnecting the camera. Please stay with us.", en.sub)
        assertFalse(en.rtl)
        val ar = LostCardLogic.textFor("ar")
        assertEquals("جارٍ إعادة الاتصال بالكاميرا", ar.pill)
        assertEquals("سيُستأنف البث بعد قليل", ar.main)
        assertEquals("جارٍ إعادة الاتصال بالكاميرا. يُرجى البقاء معنا.", ar.sub)
        assertTrue(ar.rtl)
        // an unknown language gets the Bahasa Melayu words
        assertEquals(ms.main, LostCardLogic.textFor("zz").main)
        // no second-language text anywhere: each language's three strings are all different from the others'
        val all = listOf(ms, en, ar).flatMap { listOf(it.pill, it.main, it.sub) }
        assertEquals(9, all.toSet().size)
    }

    @Test
    fun theMainLineIsTheOneTheKioskDisplayAlreadyShows() {
        // apps/kiosk-display/src/i18n.ts `liveResuming`, ms / en / ar (found relative to the repo; skipped elsewhere)
        var dir: File? = File("").absoluteFile
        var file: File? = null
        while (dir != null && file == null) {
            val f = File(dir, "apps/kiosk-display/src/i18n.ts")
            if (f.isFile) file = f
            dir = dir.parentFile
        }
        assumeTrue(file != null)
        val src = file!!.readText(Charsets.UTF_8)
        val found = Regex("liveResuming:\\s*'([^']*)'").findAll(src).map { it.groupValues[1] }.toList()
        assertEquals(3, found.size)
        assertEquals(found[0], LostCardLogic.textFor("ms").main)
        assertEquals(found[1], LostCardLogic.textFor("en").main)
        assertEquals(found[2], LostCardLogic.textFor("ar").main)
    }

    // ---- what the screen sends ----

    @Test
    fun theConfigFromTheScreenNeverThrowsAndDefaultsToBahasaMelayuWithNoLogo() {
        assertSame(LostCardConfig.DEFAULT, LostCardConfig.fromMap(null))
        val d = LostCardConfig.fromMap(mapOf("lang" to 5, "name" to 7, "logo" to "bytes"))
        assertEquals("ms", d.lang)
        assertEquals("", d.name)
        assertEquals(null, d.logo)
    }

    @Test
    fun theConfigKeepsTheLanguageTheTrimmedNameAndAUsableLogo() {
        val logo = byteArrayOf(1, 2, 3)
        val c = LostCardConfig.fromMap(mapOf("lang" to "ar", "name" to "  Surau D'Waqaf ", "logo" to logo))
        assertEquals("ar", c.lang)
        assertEquals("Surau D'Waqaf", c.name)
        assertTrue(c.logo!!.contentEquals(logo))
        // an empty or oversize logo is dropped (the MAXCOM mark is drawn instead); a long name is cut
        assertEquals(null, LostCardConfig.fromMap(mapOf("logo" to ByteArray(0))).logo)
        assertEquals(null, LostCardConfig.fromMap(mapOf("logo" to ByteArray(LostCardConfig.MAX_LOGO_BYTES + 1))).logo)
        assertEquals(LostCardConfig.MAX_NAME, LostCardConfig.fromMap(mapOf("name" to "x".repeat(500))).name.length)
    }

    @Test
    fun theNameIsLeftOutOnlyWhenTheLogoCarriesItAndIsReallyDrawn() {
        val wordmark = LostCardConfig.fromMap(mapOf("name" to "Surau Contoh", "logo" to byteArrayOf(1, 2), "nameWithLogo" to false))
        assertFalse(wordmark.nameWithLogo)
        assertEquals("", LostCardLogic.nameFor(wordmark, logoDrawn = true))
        // the bytes did not decode as a picture: the MAXCOM mark is drawn, so the name is written
        assertEquals("Surau Contoh", LostCardLogic.nameFor(wordmark, logoDrawn = false))
        val plain = LostCardConfig.fromMap(mapOf("name" to "Surau Contoh", "logo" to byteArrayOf(1, 2)))
        assertTrue(plain.nameWithLogo)
        assertEquals("Surau Contoh", LostCardLogic.nameFor(plain, logoDrawn = true))
    }

    @Test
    fun arabicLettersAreFoundSoTheirSpacingIsNotWidened() {
        assertTrue(LostCardLogic.hasArabic("مصلى النور"))
        assertFalse(LostCardLogic.hasArabic("Surau D'Waqaf"))
        assertTrue(LostCardLogic.hasArabic("Surau مصلى"))
    }

    // ---- layout ----

    @Test
    fun theCardContentIsCentredAndStaysAboveTheTvStrip() {
        val h = 720
        // the nominal block (logo, name, two lines, dots) of a 1280 x 720 frame is about 430 px
        for (content in listOf(300f, 430f, 520f)) {
            val top = LostCardLayout.contentTop(content, h)
            assertTrue("top $top", top >= h * LostCardLayout.MIN_TOP_SHARE)
            assertTrue("bottom ${top + content}", top + content <= h * (1f - LostCardLayout.SAFE_BOTTOM_SHARE) + 0.001f)
            assertEquals(1f, LostCardLayout.fitScale(content, h), 0f)
        }
        // centred in the room above the strip
        val top = LostCardLayout.contentTop(400f, h)
        assertEquals((h * 0.85f - 400f) / 2f, top, 0.001f)
    }

    @Test
    fun aTallerBlockIsShrunkToFitAboveTheStrip() {
        val h = 720
        val content = 800f
        val s = LostCardLayout.fitScale(content, h)
        assertTrue(s < 1f)
        val top = LostCardLayout.contentTop(content * s, h)
        assertTrue(top + content * s <= h * 0.85f + 0.01f)
        assertTrue(top >= h * LostCardLayout.MIN_TOP_SHARE - 0.01f)
    }

    @Test
    fun theSizesFollowTheRealStreamSize() {
        val small = LostCardLayout.card(1280, 720)
        val big = LostCardLayout.card(1920, 1080)
        assertEquals(small.mainSize * 1.5f, big.mainSize, 0.01f)
        assertEquals(small.tileH * 1.5f, big.tileH, 0.01f)
        assertTrue(small.textWidth < 1280f)
        val p = LostCardLayout.pill(1280, 720)
        // the pill sits at the top right: nearer the right edge than the left, near the top
        assertTrue(p.top < 720 * 0.1f)
        assertTrue(p.right < 1280 * 0.1f)
        assertNotEquals(0f, p.textSize)
    }
}
