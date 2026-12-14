package my.maxcom.app

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Test

class NotificationTextsTest {
    private val english = mapOf(
        "liveTitle" to "MAXCOM is broadcasting",
        "liveStop" to "Stop the broadcast",
        "liveChannel" to "Live broadcast",
        "uploadTitle" to "MAXCOM is uploading a recording",
        "uploadCancel" to "Cancel",
        "uploadChannel" to "Recording uploads",
        "uploadPart" to "Part {i} of {n}: {pct}%",
    )

    @Test
    fun defaultsAreTodaysBahasaMalaysiaWording() {
        val d = NotificationTexts.DEFAULT
        assertEquals("MAXCOM sedang bersiaran", d.liveTitle)
        assertEquals("Hentikan siaran", d.liveStop)
        assertEquals("Siaran langsung", d.liveChannel)
        assertEquals("MAXCOM memuat naik rakaman", d.uploadTitle)
        assertEquals("Batal", d.uploadCancel)
        assertEquals("Muat naik rakaman", d.uploadChannel)
        assertEquals("Bahagian 2 daripada 4: 35%", d.progress(2, 4, 35))
        assertEquals("50%", d.progress(1, 1, 50))
    }

    @Test
    fun theTextsDartSentAreUsed() {
        val t = NotificationTexts.fromMap(english)!!
        assertEquals("MAXCOM is broadcasting", t.liveTitle)
        assertEquals("Stop the broadcast", t.liveStop)
        assertEquals("Live broadcast", t.liveChannel)
        assertEquals("MAXCOM is uploading a recording", t.uploadTitle)
        assertEquals("Cancel", t.uploadCancel)
        assertEquals("Recording uploads", t.uploadChannel)
        assertEquals("Part 2 of 4: 35%", t.progress(2, 4, 35))
        assertEquals("50%", t.progress(1, 1, 50))
    }

    @Test
    fun arabicTextsKeepTheirWordsAndTheNumbersStayPlain() {
        val t = NotificationTexts.fromMap(mapOf("uploadPart" to "الجزء {i} من {n}: {pct}%", "uploadCancel" to "إلغاء"))!!
        assertEquals("الجزء 2 من 4: 35%", t.progress(2, 4, 35))
        assertEquals("إلغاء", t.uploadCancel)
    }

    @Test
    fun noMapMeansKeepWhatIsStored() {
        assertNull(NotificationTexts.fromMap(null))
    }

    @Test
    fun aMissingEmptyOrBadTextFallsBackToBahasaMalaysiaPerKey() {
        val t = NotificationTexts.fromMap(
            mapOf("liveTitle" to "   ", "liveStop" to 7, "liveChannel" to "x".repeat(NotificationTexts.MAX_LENGTH + 1), "uploadCancel" to "Cancel"),
        )!!
        assertEquals(NotificationTexts.LIVE_TITLE, t.liveTitle)
        assertEquals(NotificationTexts.LIVE_STOP, t.liveStop)
        assertEquals(NotificationTexts.LIVE_CHANNEL, t.liveChannel)
        assertEquals("Cancel", t.uploadCancel)
        assertEquals(NotificationTexts.UPLOAD_TITLE, t.uploadTitle)
    }

    @Test
    fun aPartTextWithoutAllThreePlaceholdersFallsBack() {
        val t = NotificationTexts.fromMap(mapOf("uploadPart" to "Part {i}"))!!
        assertEquals(NotificationTexts.UPLOAD_PART, t.uploadPart)
    }

    @Test
    fun controlCharactersAreDropped() {
        val t = NotificationTexts.fromMap(mapOf("liveStop" to "Stop\nthe\u0000 broadcast"))!!
        assertEquals("Stopthe broadcast", t.liveStop)
        assertFalse(t.liveStop.any { it.isISOControl() })
    }

    @Test
    fun whatIsStoredComesBackTheSame() {
        val t = NotificationTexts.fromMap(english)!!
        assertEquals(t, NotificationTexts.fromJson(t.toJson()))
        val ar = NotificationTexts.fromMap(mapOf("liveStop" to "إيقاف البث", "liveTitle" to "MAXCOM يبث الآن"))!!
        assertEquals(ar, NotificationTexts.fromJson(ar.toJson()))
    }

    @Test
    fun nothingStoredOrDamagedMeansBahasaMalaysia() {
        assertEquals(NotificationTexts.DEFAULT, NotificationTexts.fromJson(null))
        assertEquals(NotificationTexts.DEFAULT, NotificationTexts.fromJson(""))
        assertEquals(NotificationTexts.DEFAULT, NotificationTexts.fromJson("{not json"))
        assertNotNull(NotificationTexts.fromJson("[]"))
        assertEquals(NotificationTexts.DEFAULT, NotificationTexts.fromJson("[]"))
    }

    @Test
    fun aStoredSetWithOneKeyMissingKeepsTheRestAndFillsTheGap() {
        val t = NotificationTexts.fromJson("""{"liveStop":"Stop the broadcast"}""")
        assertEquals("Stop the broadcast", t.liveStop)
        assertEquals(NotificationTexts.LIVE_TITLE, t.liveTitle)
    }
}
