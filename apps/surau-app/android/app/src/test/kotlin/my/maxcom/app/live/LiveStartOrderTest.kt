package my.maxcom.app.live

import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * Audit 2 M9: a start the engine refuses at once must not start the foreground service, and a service stopped before
 * it went to the foreground goes there first (Android ends an app whose `startForegroundService` is not followed by
 * `startForeground`).
 */
class LiveStartOrderTest {
    private fun src(name: String) = File("src/main/kotlin/my/maxcom/app/live/$name").readText()

    @Test
    fun theStartPlanNamesEveryRefusalBeforeAnythingStarts() {
        assertEquals("not_prepared", LiveLogic.startRefusal(prepared = false, live = false, stopping = false, anyOutput = true))
        assertEquals("already_live", LiveLogic.startRefusal(prepared = true, live = true, stopping = false, anyOutput = true))
        assertEquals("stopping", LiveLogic.startRefusal(prepared = true, live = false, stopping = true, anyOutput = true))
        assertEquals("no_output", LiveLogic.startRefusal(prepared = true, live = false, stopping = false, anyOutput = false))
        assertNull(LiveLogic.startRefusal(prepared = true, live = false, stopping = false, anyOutput = true))
    }

    @Test
    fun aStopBeforeTheServiceReachedTheForegroundWaitsForIt() {
        assertTrue(LiveForeground.stopAfterForeground(startPending = true))
        assertFalse(LiveForeground.stopAfterForeground(startPending = false))
    }

    @Test
    fun theChannelAsksTheEngineBeforeItStartsTheService() {
        val start = src("LiveChannel.kt").substringAfter("private fun start(call: MethodCall")
        val check = start.indexOf("engine.startRefusal(")
        assertTrue("the channel checks the engine first", check > 0)
        assertTrue(check < start.indexOf("LiveService.start("))
    }

    @Test
    fun theEngineUsesTheSamePlan() {
        val start = src("LiveEngine.kt").substringAfter("    fun start(").substringBefore("fun startYoutube(")
        assertTrue(start.contains("startRefusal(srt, rtmpsUrl, record)?.let { return it }"))
    }

    @Test
    fun theServiceStopsItselfOnlyAfterItWentToTheForeground() {
        val service = src("LiveService.kt")
        val stop = service.substringAfter("fun stop(context: Context) {").substringBefore("\n        }\n")
        assertTrue(stop.contains("LiveForeground.stopAfterForeground(startPending)"))
        val cmd = service.substringAfter("override fun onStartCommand(").substringBefore("private fun buildNotification")
        val fg = cmd.indexOf("enterForeground(")
        val pending = cmd.indexOf("if (stopPending)")
        assertTrue(fg in 0 until pending)
    }

    @Test
    fun aNewStartForgetsAnOldStopAndAStopIntentClearsTheStartGuard() {
        val service = src("LiveService.kt")
        val start = service.substringAfter("fun start(context: Context, needs: ForegroundNeeds = ForegroundNeeds.BOTH) {").substringBefore("try {")
        assertTrue(start.contains("stopPending = false"))
        val cmd = service.substringAfter("override fun onStartCommand(").substringBefore("stopFromNotification()")
        assertTrue(cmd.contains("startPending = false"))
    }
}
