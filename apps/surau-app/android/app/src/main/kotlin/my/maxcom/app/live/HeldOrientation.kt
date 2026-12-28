package my.maxcom.app.live

import android.content.Context
import android.os.SystemClock
import android.provider.Settings
import android.view.OrientationEventListener

/* C8: with auto-rotate off the screen does not turn, and RootEncoder follows the phone only while the screen does, so
   a phone held sideways sent a picture lying on its side. This reads how the phone is really held from the sensor.
   With auto-rotate on nothing here is used. */

/** What the picture track does with its encoder before and while sending. */
enum class ShapeStep { KEEP, WAIT, REBUILD, START }

/** Pure rules, shared with the JVM unit tests. A turn is the sensor's own quarter: 0, 90, 180 or 270. */
object HeldRules {
    /** A reading counts only this close to a quarter turn: between them (near 45 degrees) the last turn stays. */
    const val TOLERANCE = 30

    /** How long the sending waits for the first reading before it takes the screen's turn. */
    const val WAIT_MS = 500L

    /** A turn read this long after the sensor was switched off still counts (the engine's short pauses). */
    const val FRESH_MS = 2000L

    fun stillGood(leftAt: Long, now: Long): Boolean = now - leftAt <= FRESH_MS

    /**
     * The encoder's shape follows the hand until the link starts ([shapeFixed]), then it stays. With auto-rotate on
     * nothing waits and nothing is rebuilt. A closed picture ([sending] false) is never started.
     */
    fun shapeStep(
        autoRotateOff: Boolean, sending: Boolean, shapeFixed: Boolean, turn: Int?, waitOver: Boolean,
        builtPortrait: Boolean, screenPortrait: Boolean,
    ): ShapeStep {
        val asBuilt = if (sending) ShapeStep.START else ShapeStep.KEEP
        if (!autoRotateOff || shapeFixed) return asBuilt
        if (turn == null && !sending) return ShapeStep.KEEP
        if (turn == null && !waitOver) return ShapeStep.WAIT
        val portrait = turn?.let { isPortrait(it) } ?: screenPortrait
        return if (portrait != builtPortrait) ShapeStep.REBUILD else asBuilt
    }

    /** The turn after a sensor reading. A negative reading (held flat) keeps [last]. */
    fun next(last: Int?, sensorDegrees: Int): Int? {
        if (sensorDegrees < 0) return last
        val quarter = (sensorDegrees + 45) / 90 % 4 * 90
        val off = Math.abs(sensorDegrees % 360 - quarter).let { minOf(it, 360 - it) }
        return if (off <= TOLERANCE) quarter else last
    }

    /** The display rotation in degrees a turned screen would have had: the sensor turns the other way. */
    fun displayDegrees(turn: Int): Int = (360 - turn) % 360

    fun isPortrait(turn: Int): Boolean = turn % 180 == 0

    /** `prepareVideo`'s rotation, the same value `CameraHelper.getCameraOrientation` gives for that screen turn. */
    fun prepareRotation(turn: Int): Int = (turn + 90) % 360
}

/** The one sensor listener, on while somebody watches. Main thread only. */
object HeldOrientation {
    private var listener: OrientationEventListener? = null
    private val watchers = LinkedHashMap<Any, () -> Unit>()

    /** The last clear turn; dropped when the sensor was off for longer than [HeldRules.FRESH_MS]. */
    private var turn: Int? = null
    private var leftAt = 0L

    /** The turn to frame by, or null to follow the screen (auto-rotate is on, or nothing was read yet). */
    fun lockedTurn(context: Context): Int? = if (autoRotateOff(context)) turn else null

    fun autoRotateOff(context: Context): Boolean = try {
        Settings.System.getInt(context.contentResolver, Settings.System.ACCELEROMETER_ROTATION, 1) == 0
    } catch (_: RuntimeException) {
        false
    }

    /** [onChange] runs after each new turn, until [unwatch] with the same [key]. */
    fun watch(key: Any, context: Context, onChange: () -> Unit) {
        watchers[key] = onChange
        if (listener != null) return
        if (!HeldRules.stillGood(leftAt, SystemClock.elapsedRealtime())) turn = null
        val l = object : OrientationEventListener(context.applicationContext) {
            override fun onOrientationChanged(orientation: Int) {
                val now = HeldRules.next(turn, orientation)
                if (now == turn) return
                turn = now
                watchers.values.toList().forEach { it() }
            }
        }
        if (!l.canDetectOrientation()) return
        l.enable()
        listener = l
    }

    fun unwatch(key: Any) {
        watchers.remove(key)
        if (watchers.isNotEmpty()) return
        val l = listener ?: return
        l.disable()
        listener = null
        leftAt = SystemClock.elapsedRealtime()
    }
}
