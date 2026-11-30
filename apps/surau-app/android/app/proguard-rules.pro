# R8 rules for the release build (code shrinking, renaming, resource shrinking).
# The default Android rules (proguard-android-optimize.txt) are added by build.gradle.kts and already keep native
# method names, enum helpers, Parcelable creators, View constructors used from XML and the manifest components.
# Everything below is what is reached by name (reflection, JNI, class name stored on disk) and so must not be renamed.
# Libraries with their own consumer rules (androidx, WorkManager, ML Kit, CameraX, webview_flutter, the Pigeon and jni
# plugins) bring those rules with them, BUT under AGP 9 a library rule written as a bare "-keep class X" keeps the
# class name and no longer its no-arg constructor. Every library class that is built by reflection through that
# constructor is therefore kept again below with "{ <init>(); }". Check the mapping after each build: a class kept
# by name with no <init> line is a crash or a silent failure waiting to happen.

# Stack traces: keep file and line, hide the real file name. The mapping file in
# build/app/outputs/mapping/release/mapping.txt turns them back (upload it to Google Play).
-keepattributes SourceFile,LineNumberTable,Signature,*Annotation*,InnerClasses,EnclosingMethod
-renamesourcefileattribute SourceFile

# Flutter engine and embedding: FlutterJNI is called from native code by name, and the plugin registrant is looked up
# by name when the engine starts.
-keep class io.flutter.** { *; }
-keep class io.flutter.plugins.GeneratedPluginRegistrant { *; }
-dontwarn io.flutter.embedding.engine.deferredcomponents.**
-dontwarn com.google.android.play.core.**

# Components named in AndroidManifest.xml.
-keep class my.maxcom.app.MainActivity { *; }
-keep class my.maxcom.app.ShareChosenReceiver { *; }
-keep class my.maxcom.app.live.LiveService { *; }

# WorkManager stores the worker class name in its database and builds the worker from that name, also after an update
# of the app: the name must be stable.
-keep class my.maxcom.app.upload.UploadWorker { *; }

# Room (inside WorkManager) builds WorkDatabase_Impl by reflection through its no-arg constructor. R8 removed that
# constructor in 2026.11.16 and the app stopped at start ("Failed to create an instance of class
# androidx.work.impl.WorkDatabase"). Keep the generated database classes and their constructors.
-keep class * extends androidx.room.RoomDatabase { <init>(); }
-keep class androidx.work.impl.WorkDatabase_Impl { *; }

# WorkManager builds the input merger of every job by name (OverwritingInputMerger by default): without the
# constructor each catch-up upload job fails ("Could not create Input Merger").
-keep class * extends androidx.work.InputMerger { <init>(); }

# ML Kit (QR pairing scanner) builds its component registrars by name from the manifest meta-data.
-keep class * implements com.google.firebase.components.ComponentRegistrar { <init>(); }

# Other library classes made by name through the no-arg constructor (bare keep rules in their own libraries).
-keep class * implements androidx.versionedparcelable.VersionedParcelable { <init>(); }

# Platform views and method channel handlers of the app are created in code, not by name, so they can be renamed.

# Exception class names appear in the app's own diagnostic lines (javaClass.simpleName); keep them readable.
-keepnames class * extends java.lang.Throwable

# Optional classes some libraries mention but the app does not ship.
-dontwarn org.slf4j.**
-dontwarn javax.annotation.**
-dontwarn org.checkerframework.**
-dontwarn com.google.errorprone.annotations.**
