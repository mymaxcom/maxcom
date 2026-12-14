package my.maxcom.app

import android.content.Intent
import android.os.Bundle
import androidx.core.view.WindowCompat
import io.flutter.embedding.android.FlutterFragmentActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel
import my.maxcom.app.live.Diag
import my.maxcom.app.live.LiveChannel

// FlutterFragmentActivity: BiometricPrompt needs a FragmentActivity.
// The live engine and its foreground service belong to the process, not to
// this activity: nothing here releases or stops them, so a recording still
// finishes if the activity goes away. The lifecycle lines go to the diag file.
class MainActivity : FlutterFragmentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        Diag.init(this)
        Diag.log("activity_create")
        // The app draws under the system bars on every version; Android 15+ does this by itself for
        // targetSdk 35+. The bar colours and the cutout mode come from the theme (styles.xml), so no
        // deprecated Window colour/cutout calls are made. The Dart screens pad for the bars.
        WindowCompat.setDecorFitsSystemWindows(window, false)
        super.onCreate(savedInstanceState)
    }

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        KeystoreChannel.register(flutterEngine, this)
        SecureScreenChannel.register(flutterEngine, this)
        LiveChannel.register(flutterEngine, this)
        my.maxcom.app.upload.UploadChannel.register(flutterEngine, this)
        FilePickChannel.register(flutterEngine, this)
        ShareChannel.register(flutterEngine, this)
        // Plan 14 Task 24: the Dart start-up check compares kOpsBuild with this.
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "my.maxcom/build")
            .setMethodCallHandler { call, result ->
                if (call.method == "packageName") result.success(packageName) else result.notImplemented()
            }
        DiscoveryChannel.register(flutterEngine, this)
    }

    // The document picker answers through startActivityForResult.
    @Deprecated("Deprecated in Java")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        if (!FilePickChannel.onResult(requestCode, resultCode, data)) {
            super.onActivityResult(requestCode, resultCode, data)
        }
    }

    override fun onResume() {
        super.onResume()
        // O12: a live or a recording keeps the screen on, whichever app screen is showing.
        LiveChannel.reapplyScreenOn(this)
    }

    override fun onPause() {
        Diag.log("activity_pause", "finishing=$isFinishing")
        super.onPause()
    }

    override fun onStop() {
        Diag.log("activity_stop", "finishing=$isFinishing")
        super.onStop()
    }

    override fun onDestroy() {
        Diag.log("activity_destroy", "finishing=$isFinishing")
        super.onDestroy()
    }
}
