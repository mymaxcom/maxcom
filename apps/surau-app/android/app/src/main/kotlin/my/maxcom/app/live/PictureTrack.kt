package my.maxcom.app.live

import android.content.Context
import android.os.Handler
import android.os.Looper
import android.util.Log
import android.view.TextureView
import com.pedro.common.ConnectChecker
import com.pedro.encoder.input.sources.OrientationForced
import com.pedro.encoder.input.sources.audio.SilenceAudioSource
import com.pedro.encoder.input.sources.video.Camera2Source
import com.pedro.encoder.input.video.CameraHelper
import com.pedro.library.multiple.MultiStream
import com.pedro.library.multiple.MultiType
import com.pedro.encoder.utils.gl.AspectRatioMode

/* The phone's camera as ONE picture of a live the MAXCOM Kiosk Box pulls (2026.12.1 build 8, Option A): the back
   camera, H.264 to one SRT target, a silent audio track (the phone microphone is never opened), no YouTube leg, no
   recording. It is a second, picture-only engine beside [LiveEngine]: its own RootEncoder [MultiStream], its own
   foreground-service hold (camera type only), and it never touches the session facts [LiveService.session] or any
   event the app reads as "the live this phone runs". The app drives it with three channel calls:

   - `pictureCamera {on}`: the camera is held for the tile's preview (the preview shows in the one platform view);
   - `pictureOpen {srt}`: the picture is sent to the target (the camera is opened first when it is not);
   - `pictureClose`: the picture stops; the camera stays only while the preview wants it.

   The SRT address (stream id and passphrase) lives in memory for the sending only: it is never logged, put in a
   notification or sent back to Dart. A dropped link is dialled again by itself with the engine's back-off. A
   `pictureOpen` with another address restarts the sender alone. With auto-rotate off the picture follows the sensor
   ([HeldOrientation]): until the link starts, a turn between upright and sideways builds the encoder again; after that
   the shape stays. */

/** Pure rules of the picture track, shared with its JVM unit tests. */
object PictureRules {
    /** The camera is held for the preview, or because the picture is being sent. */
    fun cameraHeld(previewWanted: Boolean, sending: Boolean): Boolean = previewWanted || sending

    /** The foreground service holds the camera type only: the track never records sound. */
    fun needs(): ForegroundNeeds = ForegroundNeeds(camera = true, microphone = false)

    /** The service may go only when no live runs and the track holds nothing. */
    fun serviceMayStop(engineLive: Boolean, held: Boolean): Boolean = !engineLive && !held

    /** 2500 kbps unless the app says otherwise; kept in a sane range. */
    fun bitrateKbps(asked: Number?): Int = (asked?.toInt() ?: DEFAULT_KBPS).coerceIn(500, 6000)

    const val DEFAULT_KBPS = 2500
    const val FPS = 30
    const val AUDIO_RATE = 48_000

    /** `{host, port, streamId, passphrase}` from the channel; null when the target is not usable. */
    fun srtOf(map: Map<*, *>?): SrtTarget? {
        if (map == null) return null
        val host = map["host"] as? String
        val port = (map["port"] as? Number)?.toInt()
        if (host.isNullOrBlank() || port == null || port !in 1..65535) return null
        return SrtTarget(host, port, map["streamId"] as? String ?: "", (map["passphrase"] as? String)?.takeIf { it.isNotEmpty() })
    }

    /** The box gave another address (or login): the sender has to start again. */
    fun targetChanged(old: SrtTarget, new: SrtTarget): Boolean =
        old.host != new.host || old.port != new.port || old.streamId != new.streamId || old.passphrase != new.passphrase

    fun mayStartLink(sending: Boolean, linkStarted: Boolean, restartPending: Boolean): Boolean =
        sending && !linkStarted && !restartPending

    /** The stopped sender closes its old socket on its own thread; the new one starts after this. */
    const val RESTART_DELAY_MS = 1000L

    /** The picture is sent upright as the phone sees it: portrait when the display says so (rotation 90 or 270). */
    fun encoderRotation(cameraOrientation: Int): Int = ((cameraOrientation % 360) + 360) % 360
}

class PictureTrack private constructor(private val app: Context) {
    companion object {
        private const val TAG = "MaxcomPicture"

        @Volatile private var instance: PictureTrack? = null

        fun get(context: Context): PictureTrack =
            instance ?: synchronized(this) { instance ?: PictureTrack(context.applicationContext).also { instance = it } }

        /** The track if this process has made one. */
        fun peek(): PictureTrack? = instance
    }

    private val main = Handler(Looper.getMainLooper())
    private var stream: MultiStream? = null
    private var previewView: TextureView? = null
    private var previewing = false
    private var previewWanted = false
    @Volatile private var sending = false
    private var linkStarted = false
    private var target: SrtTarget? = null
    private var attempts = 0
    private var kbps = PictureRules.DEFAULT_KBPS
    private var serviceHeld = false
    private var restartPending = false
    private var framedByHeld = false // C8: the camera pass follows the sensor, not the screen
    private var builtPortrait = true
    private var shapeFixed = false // the link has started: the encoder keeps its shape until the picture is closed
    private var waiting = false // for the first sensor reading
    private var waitOver = false
    private var rebuildFails = 0
    private val later = Runnable {
        if (waiting) { waiting = false; waitOver = true }
        if (PictureRules.cameraHeld(previewWanted, sending)) update()
    }
    private val restart = Runnable {
        restartPending = false
        if (PictureRules.mayStartLink(sending, linkStarted, restartPending)) startLink()
    }

    /** True between [open] and [close]: the picture is being sent. */
    val isSending: Boolean get() = sending

    /** True while the camera or the picture is held. */
    val active: Boolean get() = PictureRules.cameraHeld(previewWanted, sending)

    // ---- the preview (the platform view of the Live tab) ----

    fun attachPreview(view: TextureView) {
        previewView = view
        startPreviewIfReady()
    }

    fun detachPreview(view: TextureView) {
        if (previewView !== view) return
        previewView = null
        val s = stream
        if (previewing && s != null) {
            try { s.stopPreview(true) } catch (_: RuntimeException) {}
        }
        previewing = false
    }

    private fun startPreviewIfReady() {
        val s = stream ?: return
        val v = previewView ?: return
        if (previewing) return
        try {
            s.startPreview(v, true)
            previewing = true
        } catch (_: RuntimeException) {
            previewing = false
        }
    }

    // ---- the three calls ----

    /** The tile's preview wants the camera ([on]) or lets it go. Null on success or a reason code. */
    fun setCamera(on: Boolean): String? {
        previewWanted = on
        val err = update()
        // A camera that did not open is not wanted: otherwise the track stays "active" and keeps the service up.
        if (err != null && on) { previewWanted = false; update() }
        return err
    }

    /** Sends the picture to [srt]. Null on success or a reason code. */
    fun open(srt: SrtTarget, bitrateKbps: Int = PictureRules.DEFAULT_KBPS): String? {
        val changed = linkStarted && target?.let { PictureRules.targetChanged(it, srt) } == true
        target = srt
        kbps = bitrateKbps
        attempts = 0
        sending = true
        if (changed) restartLink()
        val err = update()
        if (err != null) { sending = false; target = null; update() }
        return err
    }

    /** The picture stops; the camera stays only while the preview wants it. */
    fun close() {
        sending = false
        target = null
        update()
    }

    /** Everything stops (the notification's stop, the end of the app's live). */
    fun closeAll() {
        previewWanted = false
        close()
    }

    /** Brings the camera, the SRT leg and the service to what [previewWanted] and [sending] ask. */
    private fun update(): String? {
        val held = PictureRules.cameraHeld(previewWanted, sending)
        if (!sending) {
            // a close during the wait cancels it, and the next opening chooses its shape again
            cancelLater()
            shapeFixed = false
            waitOver = false
        }
        if (!held) {
            stopLink()
            HeldOrientation.unwatch(this)
            teardown()
            releaseService()
            return null
        }
        if (stream == null) {
            HeldOrientation.watch(this, app) { onTurned() }
            val err = acquireService() ?: build()
            if (err != null) { teardown(); if (!sending) releaseService(); return err }
        }
        if (!sending) stopLink()
        return settle()
    }

    /** Before the link: the shape the hand asks for (C8), then the sender. Null on success or a reason code. */
    private fun settle(): String? {
        if (stream == null || linkStarted || restartPending) return null
        val step = HeldRules.shapeStep(
            HeldOrientation.autoRotateOff(app), sending, shapeFixed, HeldOrientation.lockedTurn(app), waitOver,
            builtPortrait, CameraHelper.getCameraOrientation(app) % 180 != 0,
        )
        if (step == ShapeStep.WAIT) {
            if (!waiting) { waiting = true; main.postDelayed(later, HeldRules.WAIT_MS) }
            return null
        }
        cancelLater()
        if (step == ShapeStep.REBUILD) {
            Diag.log("picture_shape_rebuild")
            teardown()
            val err = build()
            if (err != null) {
                teardown()
                // the camera may not be free at once; a few more tries, or the next call builds it
                if (++rebuildFails <= 3) main.postDelayed(later, PictureRules.RESTART_DELAY_MS)
                return err
            }
        }
        rebuildFails = 0
        if (PictureRules.mayStartLink(sending, linkStarted, restartPending)) startLink()
        return null
    }

    private fun cancelLater() {
        main.removeCallbacks(later)
        waiting = false
    }

    private fun onTurned() {
        applyHeld()
        if (HeldOrientation.autoRotateOff(app)) settle()
    }

    private fun acquireService(): String? {
        if (serviceHeld) return null
        return try {
            LiveService.start(app, PictureRules.needs())
            serviceHeld = true
            null
        } catch (_: RuntimeException) {
            "service_failed"
        }
    }

    private fun releaseService() {
        if (!serviceHeld) return
        serviceHeld = false
        // the service stays for a live the main engine runs; it never ends under it
        val live = LiveEngine.peek()?.live == true
        if (PictureRules.serviceMayStop(live, active)) {
            try { LiveService.stop(app) } catch (_: RuntimeException) {}
        }
    }

    /** The camera and the encoder, silent audio, back camera. Null on success or a reason code. */
    private fun build(): String? = try {
        val cam = Camera2Source(app)
        val ms = MultiStream(app, arrayOf<ConnectChecker>(Idle), null, arrayOf<ConnectChecker>(leg), null, cam, SilenceAudioSource())
        ms.getStreamClient(MultiType.SRT, 0).setReTries(Int.MAX_VALUE)
        // Upright as the phone sees it: RootEncoder swaps width and height for a portrait rotation (720x1280), and
        // the picture follows the display; the Box keeps the shape.
        // Auto-rotate off (C8): as the phone is held now, and that shape stays for this encoder.
        val held = HeldOrientation.lockedTurn(app)
        val rotation = PictureRules.encoderRotation(held?.let { HeldRules.prepareRotation(it) } ?: CameraHelper.getCameraOrientation(app))
        builtPortrait = rotation % 180 != 0
        val okVideo = ms.prepareVideo(LiveLogic.STREAM_WIDTH, LiveLogic.STREAM_HEIGHT, PictureRules.DEFAULT_KBPS * 1000, PictureRules.FPS, 2, rotation)
        val okAudio = ms.prepareAudio(PictureRules.AUDIO_RATE, false, 32_000)
        if (!okVideo || !okAudio) {
            ms.release()
            "encoder_unsupported"
        } else {
            // the back camera, as the tile and the picture promise
            if (cam.getCameraFacing() == CameraHelper.Facing.FRONT) cam.switchCamera()
            try {
                ms.getGlInterface().setAspectRatioMode(AspectRatioMode.Fill)
                ms.getGlInterface().autoHandleOrientation = true
            } catch (e: Exception) {
                Log.w(TAG, "gl setup failed: ${e.javaClass.simpleName}")
            }
            stream = ms
            previewing = false
            framedByHeld = false
            applyHeld()
            startPreviewIfReady()
            Diag.log("picture_camera_open")
            null
        }
    } catch (e: IllegalArgumentException) {
        "resolution_unsupported"
    } catch (e: RuntimeException) {
        "prepare_failed"
    }

    /** C8: auto-rotate off: turn the picture with the phone. Field writes on the GL side only, so a live is not stopped. */
    private fun applyHeld() {
        val gl = stream?.getGlInterface() ?: return
        val held = HeldOrientation.lockedTurn(app)
        try {
            if (held != null) {
                gl.autoHandleOrientation = false
                gl.setCameraOrientation(held)
                gl.setIsPortrait(HeldRules.isPortrait(held))
                framedByHeld = true
            } else if (framedByHeld) {
                // auto-rotate was switched on: back to the screen's turn
                framedByHeld = false
                gl.autoHandleOrientation = true
                gl.forceOrientation(OrientationForced.NONE)
                gl.setIsPortrait(CameraHelper.isPortrait(app))
            }
        } catch (e: Exception) {
            Log.w(TAG, "orientation failed: ${e.javaClass.simpleName}")
        }
    }

    private fun teardown() {
        val s = stream ?: return
        try { if (previewing) s.stopPreview(true) } catch (_: RuntimeException) {}
        try { s.release() } catch (_: RuntimeException) {}
        stream = null
        previewing = false
        linkStarted = false
        Diag.log("picture_camera_closed")
    }

    // ---- the SRT leg ----

    private fun startLink() {
        val s = stream ?: return
        val t = target ?: return
        try {
            s.startStream(MultiType.SRT, 0, LiveLogic.srtUrl(t.host, t.port, t.streamId, t.passphrase))
            s.setVideoBitrateOnFly(kbps * 1000)
            linkStarted = true
            shapeFixed = true
            applyHeld() // C8: the encoder starting again must not lose the turn
            Diag.log("picture_link_start")
        } catch (_: RuntimeException) {
            linkStarted = false
            // dialled again by the retry below once the leg reports the failure; a throw here is a bad target
            Diag.log("picture_link_start_failed")
        }
    }

    /** Only the sender: the camera, the preview and the silent sound stay. */
    private fun restartLink() {
        Diag.log("picture_link_new_address")
        stopLink()
        restartPending = true
        main.postDelayed(restart, PictureRules.RESTART_DELAY_MS)
    }

    private fun stopLink() {
        main.removeCallbacks(restart)
        restartPending = false
        val s = stream
        if (s != null && linkStarted) {
            try { s.stopStream(MultiType.SRT, 0) } catch (_: Exception) {}
        }
        linkStarted = false
    }

    private fun retry() {
        val s = stream ?: return
        if (!sending || restartPending) return // a late callback of the stopped sender
        val n = ++attempts
        val delay = LiveLogic.backoffSeconds(n)
        Diag.log("picture_link_retry", "attempt=$n in=${delay}s")
        val client = s.getStreamClient(MultiType.SRT, 0)
        val again = try { client.reTry(delay * 1000L, "connect_failed") } catch (_: RuntimeException) { false }
        if (!again) Diag.log("picture_link_gave_up")
    }

    /** The SRT leg's callbacks; they only dial again, nothing here reaches the app. */
    private val leg = object : ConnectChecker {
        override fun onConnectionStarted(url: String) {}
        override fun onConnectionSuccess() { main.post { attempts = 0; Diag.log("picture_link_up") } }
        override fun onConnectionFailed(reason: String) { main.post { retry() } }
        override fun onDisconnect() { main.post { if (sending && linkStarted) retry() } }
        override fun onAuthError() { main.post { Diag.log("picture_link_auth_error") } }
        override fun onAuthSuccess() {}
        override fun onNewBitrate(bitrate: Long) {}
    }

    /** The (unused) YouTube slot of a [MultiStream]: the track never opens it. */
    private object Idle : ConnectChecker {
        override fun onConnectionStarted(url: String) {}
        override fun onConnectionSuccess() {}
        override fun onConnectionFailed(reason: String) {}
        override fun onDisconnect() {}
        override fun onAuthError() {}
        override fun onAuthSuccess() {}
        override fun onNewBitrate(bitrate: Long) {}
    }
}
