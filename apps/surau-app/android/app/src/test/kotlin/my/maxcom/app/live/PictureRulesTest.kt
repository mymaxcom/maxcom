package my.maxcom.app.live

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** The phone camera as a picture of a live the Box pulls (build 8): the rules of its picture-only engine. */
class PictureRulesTest {
    private val camera = 0x40
    private val microphone = 0x80

    @Test
    fun theCameraIsHeldForThePreviewOrForThePicture() {
        assertFalse(PictureRules.cameraHeld(previewWanted = false, sending = false))
        assertTrue(PictureRules.cameraHeld(previewWanted = true, sending = false))
        assertTrue(PictureRules.cameraHeld(previewWanted = false, sending = true))
        assertTrue(PictureRules.cameraHeld(previewWanted = true, sending = true))
    }

    @Test
    fun theServiceHoldsTheCameraTypeAndNeverTheMicrophone() {
        val needs = PictureRules.needs()
        assertTrue(needs.camera)
        assertFalse(needs.microphone)
        assertEquals(camera, LiveForeground.types(needs, 34))
        assertEquals(camera, LiveForeground.types(needs, 29))
        assertEquals(0, LiveForeground.types(needs, 34) and microphone)
    }

    @Test
    fun theServiceNeverEndsUnderARunningLiveOrAHeldCamera() {
        assertTrue(PictureRules.serviceMayStop(engineLive = false, held = false))
        assertFalse(PictureRules.serviceMayStop(engineLive = true, held = false))
        assertFalse(PictureRules.serviceMayStop(engineLive = false, held = true))
    }

    @Test
    fun theBitrateIs2500ByDefaultAndStaysInRange() {
        assertEquals(2500, PictureRules.bitrateKbps(null))
        assertEquals(2500, PictureRules.bitrateKbps(2500))
        assertEquals(500, PictureRules.bitrateKbps(10))
        assertEquals(6000, PictureRules.bitrateKbps(99_999))
    }

    @Test
    fun theTargetNeedsAHostAndAPort() {
        val t = PictureRules.srtOf(mapOf("host" to "10.168.1.5", "port" to 8890, "streamId" to "publish:surau-in:u:p", "passphrase" to "abc"))
        assertNotNull(t)
        assertEquals("10.168.1.5", t!!.host)
        assertEquals(8890, t.port)
        assertEquals("publish:surau-in:u:p", t.streamId)
        assertEquals("abc", t.passphrase)
        assertNull(PictureRules.srtOf(null))
        assertNull(PictureRules.srtOf(mapOf("port" to 8890)))
        assertNull(PictureRules.srtOf(mapOf("host" to "h", "port" to 0)))
        assertNull(PictureRules.srtOf(mapOf("host" to "h", "port" to 70000)))
        // an empty passphrase is no passphrase
        assertNull(PictureRules.srtOf(mapOf("host" to "h", "port" to 1, "passphrase" to ""))!!.passphrase)
    }

    @Test
    fun theEncoderRotationIsTheDisplaysUprightTurn() {
        assertEquals(0, PictureRules.encoderRotation(0))
        assertEquals(90, PictureRules.encoderRotation(90))
        assertEquals(270, PictureRules.encoderRotation(-90))
        assertEquals(90, PictureRules.encoderRotation(450))
    }

    @Test
    fun aNewAddressRestartsTheSenderAndTheSameOneDoesNot() {
        val a = SrtTarget("10.168.1.5", 8890, "publish:in:u:p", "abc")
        assertFalse(PictureRules.targetChanged(a, SrtTarget("10.168.1.5", 8890, "publish:in:u:p", "abc")))
        assertTrue(PictureRules.targetChanged(a, SrtTarget("10.168.1.6", 8890, "publish:in:u:p", "abc")))
        assertTrue(PictureRules.targetChanged(a, SrtTarget("10.168.1.5", 8891, "publish:in:u:p", "abc")))
        assertTrue(PictureRules.targetChanged(a, SrtTarget("10.168.1.5", 8890, "publish:in:u:q", "abc")))
        assertTrue(PictureRules.targetChanged(a, SrtTarget("10.168.1.5", 8890, "publish:in:u:p", null)))
    }

    @Test
    fun theSenderStartsOnlyWhenNoRestartIsWaiting() {
        assertTrue(PictureRules.mayStartLink(sending = true, linkStarted = false, restartPending = false))
        assertFalse(PictureRules.mayStartLink(sending = true, linkStarted = false, restartPending = true))
        assertFalse(PictureRules.mayStartLink(sending = true, linkStarted = true, restartPending = false))
        assertFalse(PictureRules.mayStartLink(sending = false, linkStarted = false, restartPending = false))
    }

    @Test
    fun theSessionFactsOfANormalLiveAreUntouched() {
        // the picture track keeps no session facts: a service with none reports no live
        assertNull(LiveSessionHolder().status(streaming = false, recordings = emptyList()))
    }
}
