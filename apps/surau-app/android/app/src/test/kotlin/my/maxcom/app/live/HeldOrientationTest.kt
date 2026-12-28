package my.maxcom.app.live

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** C8: how the phone is really held, for the picture when auto-rotate is off. */
class HeldOrientationTest {
    @Test
    fun aClearTurnIsTaken() {
        assertEquals(0, HeldRules.next(null, 0))
        assertEquals(0, HeldRules.next(90, 340))
        assertEquals(90, HeldRules.next(0, 62))
        assertEquals(180, HeldRules.next(90, 175))
        assertEquals(270, HeldRules.next(0, 290))
    }

    @Test
    fun near45DegreesTheLastTurnStays() {
        for (d in 31..59) {
            assertEquals(0, HeldRules.next(0, d))
            assertEquals(90, HeldRules.next(90, d))
        }
        assertEquals(270, HeldRules.next(270, 315))
        assertNull(HeldRules.next(null, 45))
    }

    @Test
    fun heldFlatTheLastTurnStays() {
        // OrientationEventListener.ORIENTATION_UNKNOWN
        assertEquals(90, HeldRules.next(90, -1))
        assertNull(HeldRules.next(null, -1))
    }

    @Test
    fun theEncoderRotationMatchesTheDisplayOneForTheSameTurn() {
        // held upright: as ROTATION_0 (90); turned to ROTATION_90 (sensor 270): 0
        assertEquals(90, HeldRules.prepareRotation(0))
        assertEquals(0, HeldRules.prepareRotation(270))
        assertEquals(270, HeldRules.prepareRotation(180))
        assertEquals(180, HeldRules.prepareRotation(90))
    }

    private fun step(
        off: Boolean = true, sending: Boolean = true, fixed: Boolean = false, turn: Int? = 270,
        waitOver: Boolean = false, builtPortrait: Boolean = true, screenPortrait: Boolean = true,
    ) = HeldRules.shapeStep(off, sending, fixed, turn, waitOver, builtPortrait, screenPortrait)

    @Test
    fun theFirstReadingAfterTheBuildGivesTheShape() {
        assertEquals(ShapeStep.WAIT, step(turn = null))
        assertEquals(ShapeStep.KEEP, step(turn = null, sending = false))
        assertEquals(ShapeStep.REBUILD, step(turn = 270))
        assertEquals(ShapeStep.REBUILD, step(turn = 270, sending = false))
        assertEquals(ShapeStep.START, step(turn = 180))
        assertEquals(ShapeStep.KEEP, step(turn = 0, sending = false))
    }

    @Test
    fun noReadingInTimeFallsBackToTheScreen() {
        assertEquals(ShapeStep.START, step(turn = null, waitOver = true))
        assertEquals(ShapeStep.REBUILD, step(turn = null, waitOver = true, builtPortrait = false))
    }

    @Test
    fun onceTheLinkHasStartedTheShapeStays() {
        assertEquals(ShapeStep.START, step(fixed = true, turn = 270))
        assertEquals(ShapeStep.START, step(fixed = true, turn = null))
    }

    @Test
    fun aCloseDuringTheWaitStartsNothing() {
        assertEquals(ShapeStep.KEEP, step(sending = false, turn = null, waitOver = true))
    }

    @Test
    fun withAutoRotateOnNothingWaitsOrRebuilds() {
        assertEquals(ShapeStep.START, step(off = false, turn = null))
        assertEquals(ShapeStep.START, step(off = false, turn = 270))
        assertEquals(ShapeStep.KEEP, step(off = false, sending = false, turn = 270))
    }

    @Test
    fun aTurnLeftLongAgoIsStale() {
        assertTrue(HeldRules.stillGood(leftAt = 10_000, now = 11_000))
        assertFalse(HeldRules.stillGood(leftAt = 10_000, now = 13_000))
    }

    @Test
    fun theDisplayDegreesOfAHeldPhone() {
        assertEquals(0, HeldRules.displayDegrees(0))
        assertEquals(90, HeldRules.displayDegrees(270))
        assertEquals(180, HeldRules.displayDegrees(180))
        assertEquals(270, HeldRules.displayDegrees(90))
        assertTrue(HeldRules.isPortrait(180))
        assertFalse(HeldRules.isPortrait(270))
    }
}
