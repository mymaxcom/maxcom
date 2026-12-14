package my.maxcom.app.live

import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * Audit 2 H4: the names of a live that ended without the app filing them (the notification, the unattended rule, the
 * lost camera, a dead process) are kept by session id across the next start, until the app claims them.
 */
class RecordingClaimsTest {
    private class Memory : RecordingClaims.Store {
        val map = HashMap<String, String>()
        override fun get(key: String): String? = map[key]
        override fun put(key: String, value: String?) { if (value == null) map.remove(key) else map[key] = value }
    }

    private val a = listOf("2026-12-09-2000-siaran-01.mp4", "2026-12-09-2000-siaran-02.mp4")
    private val b = listOf("2026-12-10-0600-siaran-01.mp4")

    @Test
    fun aNewStartKeepsTheUnclaimedNamesOfTheLastLiveUnderItsSession() {
        val c = RecordingClaims(Memory())
        c.recorded("S1", a)
        c.newLive()
        assertEquals(mapOf("S1" to a), c.pending(live = true))
    }

    @Test
    fun claimedNamesAreNotKeptAtTheNextStart() {
        val c = RecordingClaims(Memory())
        c.recorded("S1", a)
        c.claim("S1")
        c.newLive()
        assertEquals(emptyMap<String, List<String>>(), c.pending(live = true))
    }

    @Test
    fun theLastLiveIsPendingOnceItEndedAndUntilClaimed() {
        val c = RecordingClaims(Memory())
        c.recorded("S1", a)
        // during the live its names are not offered: the live files them itself at its end
        assertEquals(emptyMap<String, List<String>>(), c.pending(live = true))
        assertEquals(mapOf("S1" to a), c.pending(live = false))
        c.claim("S1")
        assertEquals(emptyMap<String, List<String>>(), c.pending(live = false))
    }

    @Test
    fun severalLivesStayApartAndAClaimTakesOnlyItsOwn() {
        val m = Memory()
        val c = RecordingClaims(m)
        c.recorded("S1", a)
        c.newLive()
        c.recorded("S2", b)
        c.newLive()
        // a dead process: a new engine reads the same store
        val again = RecordingClaims(m)
        assertEquals(mapOf("S1" to a, "S2" to b), again.pending(live = false))
        again.claim("S1")
        assertEquals(mapOf("S2" to b), again.pending(live = false))
    }

    @Test
    fun aLiveWithNoNamesLeavesNothing() {
        val c = RecordingClaims(Memory())
        c.recorded("S3", emptyList())
        c.newLive()
        c.recorded("", emptyList())
        c.newLive()
        assertEquals(emptyMap<String, List<String>>(), c.pending(live = false))
    }

    @Test
    fun aLiveWithNoSessionIdKeepsItsNamesUnderALocalIdAndOffersThem() {
        val c = RecordingClaims(Memory(), clock = { 1234L })
        c.recorded("", a)
        c.newLive()
        assertEquals(mapOf("local-1234" to a), c.pending(live = true))
        c.claim("local-1234")
        assertEquals(emptyMap<String, List<String>>(), c.pending(live = false))
    }

    @Test
    fun theKeptListIsBounded() {
        val c = RecordingClaims(Memory())
        for (i in 1..(RecordingClaims.MAX_KEPT + 5)) {
            c.recorded("S$i", listOf("f$i.mp4"))
            c.newLive()
        }
        val p = c.pending(live = false)
        assertEquals(RecordingClaims.MAX_KEPT, p.size)
        // the newest are kept
        assertTrue(p.containsKey("S${RecordingClaims.MAX_KEPT + 5}"))
    }

    @Test
    fun theEngineStashesBeforeItClearsAndTheChannelOffersAndClaims() {
        val engine = File("src/main/kotlin/my/maxcom/app/live/LiveEngine.kt").readText()
        val start = engine.substringAfter("fun start(").substringBefore("fun startYoutube(")
        val stash = start.indexOf("claims.newLive()")
        assertTrue("start() keeps the unclaimed names", stash > 0)
        assertTrue(stash < start.indexOf("sessionNames.clear()"))
        val channel = File("src/main/kotlin/my/maxcom/app/live/LiveChannel.kt").readText()
        assertTrue(channel.contains("\"pendingRecordings\" ->"))
        assertTrue(channel.contains("\"claimRecordings\" ->"))
    }
}
