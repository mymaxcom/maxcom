// The Android side of the Live tab (Plan 5, Task 10): a thin client for the
// in-repo Kotlin plugin `my.maxcom.app.live` (RootEncoder). One camera
// capture and one encoder feed the kiosk leg (SRT to the box), the optional
// YouTube leg (RTMPS) and a segmented MP4 recording, inside a foreground
// service. This file only maps the MethodChannel and EventChannel to the
// [LivePublisher] seam. The stream key and passphrase cross the channel once
// in `start`; nothing here stores, logs or prints them, and engine messages
// that are not plain reason codes are replaced before they reach a state.
//
// 2026.11.15 (B9): the engine and its foreground service outlive the screen.
// The service keeps the session facts, so this publisher is a
// [LiveSessionHolder]: `status()` asks the service for the live it still runs.
// The box's session id reaches the service through [liveSessionId] (set it
// before `start`, or after it once the id is known). When a screen attaches
// during a live the engine replays its present state as ordinary events
// (phase, outputs, recording, warnings), so the states of this publisher
// catch up by themselves.
//
// Channel additions (all additive; the existing maps are unchanged):
// - method `status` answers null, or `{sessionId, startedAt (epoch ms),
//   streaming, youtube, kiosk, video ('phone' | 'external'), recording,
//   recordings: [names]}`.
// - method `setSession` takes `{sessionId}`; `start` takes one more key,
//   `sessionId`.
// - event `ended` has two more reasons: `notification_stop` (the person
//   tapped "Hentikan siaran" in the notification) and `unattended` (no screen
//   attached and the box unreachable for ten minutes); `camera_lost` as before.
// - event `warning` has one more kind, `weakIngest` (far fewer pictures
//   arrive from the camera than it sends). It is dropped here until [Warning]
//   has a value of that name.
// - event `recording` may carry `lastError: 'empty_recording'` (a segment with
//   nothing in it was not kept).

import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/gestures.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';

import '../shell/live_camera_gateway.dart' show LiveAudioMix;
import 'lost_card.dart';
import 'publisher.dart';

/// A refusal from the native plugin; [code] is a reason code, never a URL.
class PublisherException implements Exception {
  const PublisherException(this.code);
  final String code;

  @override
  String toString() => 'PublisherException($code)';
}

class _MetricsWatcher with WidgetsBindingObserver {
  _MetricsWatcher(this.onTurn);
  final void Function() onTurn;

  @override
  void didChangeMetrics() => onTurn();
}

class AndroidPublisher
    implements LivePublisher, LiveSourceControl, LiveMicControl, LiveLiftControl, LiveSessionHolder, LivePreparedRelease, LiveBrightnessControl, LiveLostCardControl, LiveScreenKeep, LiveRecordingClaims, LivePictureTrackControl, LivePhoneCamera {
  AndroidPublisher({
    this.segmentMinutes = 15,
    this.videoBitrateKbps = 3500,
    this.recordDir = 'Movies/MAXCOM',
    bool Function()? portraitProvider,
    this.notificationTexts,
  }) : _portraitProvider = portraitProvider ?? _deviceIsPortrait {
    WidgetsBinding.instance.addObserver(_metrics);
    _events = eventChannel.receiveBroadcastStream().listen(
      _onEvent,
      onError: (Object _) {},
    );
  }

  static const methodChannel = MethodChannel('my.maxcom/live');
  static const eventChannel = EventChannel('my.maxcom/live/events');
  static const previewViewType = 'my.maxcom/live/preview';

  /// `recording.segmentMinutes` from the box settings.
  final int segmentMinutes;

  /// The kiosk leg's fixed bitrate (`liveYoutube.maxBitrateKbps` caps it).
  final int videoBitrateKbps;

  /// A label for where recordings land (shown, not a path the plugin trusts).
  final String recordDir;

  /// The words of the live notification in the language the app shows now
  /// (`notificationTextsOf`); sent with each start. Null: the service keeps
  /// Bahasa Malaysia.
  final Map<String, String> Function()? notificationTexts;

  final bool Function() _portraitProvider;
  late final _metrics = _MetricsWatcher(deviceTurned);

  /// True when the first view is taller than wide.
  static bool _deviceIsPortrait() {
    final views = WidgetsBinding.instance.platformDispatcher.views;
    if (views.isEmpty) return false;
    final size = views.first.physicalSize;
    return size.height > size.width;
  }

  final _controller = StreamController<PublisherState>.broadcast();
  StreamSubscription<dynamic>? _events;
  PublisherState _state = PublisherState.initial;
  bool _recordingOn = true;
  String? _liveSessionId;

  /// The box's session id of the live this publisher sends (a handle, not a
  /// secret). The foreground service keeps it, so [status] can name the live
  /// after the screen went away. Set it before [start]; set after [start]
  /// (the id became known later) it is handed to the service at once.
  String? get liveSessionId => _liveSessionId;

  set liveSessionId(String? id) {
    _liveSessionId = id;
    if (id == null || id.isEmpty) return;
    final p = _state.phase;
    if (p != PublisherPhase.live && p != PublisherPhase.starting) return;
    unawaited(
      methodChannel
          .invokeMethod<void>('setSession', {'sessionId': id})
          .catchError((Object _) {}),
    );
  }

  /// The live the service still holds, or null. A screen opened again during
  /// a live reads this to re-attach: the engine keeps sending, and its
  /// present state arrives as ordinary events. Never a key or an address.
  @override
  Future<PublisherSession?> status() async {
    final Map<Object?, Object?>? r;
    try {
      r = await methodChannel.invokeMethod<Map<Object?, Object?>>('status');
    } on PlatformException {
      return null;
    } on MissingPluginException {
      return null;
    }
    if (r == null) return null;
    final id = r['sessionId'];
    final at = r['startedAt'];
    if (id is! String || at is! num) return null;
    final video = r['video'] == VideoSourceKind.external.name
        ? VideoSourceKind.external
        : VideoSourceKind.phone;
    final names = r['recordings'];
    final session = PublisherSession(
      sessionId: id,
      startedAt: DateTime.fromMillisecondsSinceEpoch(at.toInt()),
      streaming: r['streaming'] == true,
      youtube: r['youtube'] == true,
      video: video,
      recordings: [
        if (names is List)
          for (final n in names)
            if (n is String) n,
      ],
    );
    // What the events do not carry: the source and whether Rakam is on.
    _recordingOn = r['recording'] == true;
    if (id.isNotEmpty) _liveSessionId = id;
    if (_state.video != video || _state.recording.on != _recordingOn) {
      _emit(
        _state.copyWith(
          video: video,
          recording: RecordingState(
            on: _recordingOn,
            segments: _state.recording.segments,
            bytes: _state.recording.bytes,
            lastError: _state.recording.lastError,
          ),
        ),
      );
    }
    return session;
  }

  @override
  Stream<PublisherState> get states => _controller.stream;

  @override
  PublisherState get current => _state;

  void _emit(PublisherState s) {
    _state = s;
    if (!_controller.isClosed) _controller.add(s);
  }

  @override
  Future<void> prepare(PublisherConfig c) async {
    _recordingOn = c.recording;
    final portrait = c.portrait ?? _portraitProvider();
    if (c.video == VideoSourceKind.external && c.camera == null) {
      _emit(_state.copyWith(phase: PublisherPhase.error));
      return;
    }
    _emit(
      _state.copyWith(
        phase: PublisherPhase.preparing,
        portrait: portrait,
        clearEndReason: true,
      ),
    );
    try {
      final r = await methodChannel.invokeMethod<Map<Object?, Object?>>(
        'prepare',
        {
          'facing': c.frontCamera ? 'front' : 'back',
          // The output is always 16:9 1280x720, upright. Held in portrait,
          // the plugin crops a centred 16:9 band of the camera.
          'width': 1280,
          'height': 720,
          'fps': 30,
          'portrait': portrait,
          ..._sourceArgs(c.video, c.camera, c.mix, c.avOffsetMs),
        },
      );
      if (r != null && r['ok'] == false) {
        _emit(_state.copyWith(phase: PublisherPhase.error));
        return;
      }
      _emit(
        _state.copyWith(
          phase: PublisherPhase.ready,
          frontCamera: c.frontCamera,
          recording: RecordingState(on: c.recording),
          video: c.video,
          clearExternal: c.video == VideoSourceKind.phone,
        ),
      );
    } on PlatformException {
      _emit(_state.copyWith(phase: PublisherPhase.error));
    }
  }

  // ---- the phone camera as a picture of a live the Box pulls (2026.12.1 build 8) ----
  //
  // A second, picture-only engine in the plugin (`PictureTrack`): the back camera, H.264 to one SRT target, no
  // microphone, no YouTube, no recording. Channel methods `pictureCamera {on}` (the tile's preview), `pictureOpen {srt,
  // video, notificationTexts}` (the picture is sent) and `pictureClose` (it stops; the camera stays while the preview
  // wants it). It never emits an event and never changes `status`, so the live the app thinks the engine runs is
  // untouched. The SRT address holds the credentials: it is kept here in memory only and crosses the channel in
  // `pictureOpen`; nothing logs it.

  String? _pictureUrl;
  String? _pictureSentUrl; // the address the plugin was last given for the open picture
  bool _pictureOpen = false;
  bool _cameraWanted = false;

  @override
  void setPictureTarget(String? srtUrl) {
    _pictureUrl = srtUrl;
    // C8: the box gave a new address while the picture is open. The plugin
    // restarts the phone's sender alone; camera, preview and sound stay.
    if (_pictureOpen && srtUrl != _pictureSentUrl) unawaited(_sendPicture(restart: true));
  }

  @override
  bool get pictureTrackOpen => _pictureOpen;

  @override
  bool get phoneCameraOn => _cameraWanted || _pictureOpen;

  @override
  Future<bool> openPictureTrack() async {
    if (!await _sendPicture()) return false;
    _pictureOpen = true;
    return true;
  }

  /// Gives the plugin the current address. A refused one is not kept as sent,
  /// so the next status tries it again. [restart] only moves a sender that is
  /// running: one stopped from the notification stays stopped.
  Future<bool> _sendPicture({bool restart = false}) async {
    final url = _pictureUrl;
    final srt = _srtTarget(url);
    if (srt == null) return false;
    final before = _pictureSentUrl;
    _pictureSentUrl = url;
    try {
      await methodChannel.invokeMethod<void>('pictureOpen', {
        'srt': srt,
        'video': {'bitrateKbps': 2500, 'fps': 30},
        if (restart) 'restart': true,
        if (notificationTexts != null) 'notificationTexts': notificationTexts!(),
      });
      return true;
    } on PlatformException {
      _pictureSentUrl = before;
      return false;
    } on MissingPluginException {
      _pictureSentUrl = before;
      return false;
    }
  }

  @override
  Future<void> closePictureTrack() async {
    _pictureOpen = false;
    _pictureSentUrl = null;
    try {
      await methodChannel.invokeMethod<void>('pictureClose');
    } on PlatformException {
      // the engine ends it with the live or at the next close
    } on MissingPluginException {
      // an engine without the method sends no picture
    }
  }

  @override
  Future<bool> setPhoneCamera(bool on) async {
    _cameraWanted = on;
    try {
      await methodChannel.invokeMethod<void>('pictureCamera', {'on': on, if (notificationTexts != null) 'notificationTexts': notificationTexts!()});
      return true;
    } on PlatformException {
      _cameraWanted = false;
      return false;
    } on MissingPluginException {
      _cameraWanted = false;
      return false;
    }
  }

  // ---- the external camera and the audio mix (K2) ----

  /// The channel arguments of a source: `source` = `{kind, url, transport}`,
  /// `mix` and `avOffsetMs`. The address (it may hold the login) is sent for
  /// the external camera only, here and nowhere else; it is not kept.
  static Map<String, Object?> _sourceArgs(
    VideoSourceKind kind,
    ExternalCameraSource? camera,
    LiveAudioMix? mix,
    int avOffsetMs,
  ) => {
    'source': {
      'kind': kind.name,
      if (kind == VideoSourceKind.external && camera != null) ...{
        'url': camera.url,
        'transport': camera.transport,
      },
    },
    'mix': mix?.toJson(),
    'avOffsetMs': avOffsetMs,
  };

  @override
  Future<void> setVideoSource(
    VideoSourceKind kind, {
    ExternalCameraSource? camera,
    LiveAudioMix? mix,
    int avOffsetMs = 0,
  }) async {
    if (kind == VideoSourceKind.external && camera == null) {
      throw const PublisherException('camera_source_missing');
    }
    try {
      await methodChannel.invokeMethod<void>(
        'setSource',
        _sourceArgs(kind, camera, mix, avOffsetMs),
      );
    } on PlatformException catch (e) {
      throw PublisherException(_code(e.code) ?? 'error');
    }
    _emit(
      _state.copyWith(
        video: kind,
        clearExternal: kind == VideoSourceKind.phone,
      ),
    );
  }

  @override
  Future<void> setAudioMix(LiveAudioMix mix) => _call('setMix', {
    'source': {'kind': _state.video.name},
    'mix': mix.toJson(),
  });

  @override
  Future<void> setAvOffset(int ms) => _call('setAvOffset', ms);

  @override
  Future<void> setBrightness(String level) => _call('setBrightness', {'level': level});

  @override
  Future<void> setLostCard(LostCardInfo info) async {
    try {
      await _call('setLostCard', info.toChannel());
    } on PublisherException {
      // the card keeps its defaults (Bahasa Melayu, the MAXCOM mark); a live never stops for it
    } on MissingPluginException {
      // an engine without the method keeps what it has
    }
  }

  @override
  Future<void> keepScreenOn(bool on) async {
    try {
      await _call('keepScreen', on);
    } on PublisherException {
      // the screen may time out as before; a live never stops for it
    } on MissingPluginException {
      // an engine without the method keeps what it has
    }
  }

  @override
  Future<void> setLift(String id, bool on) => _call('setLift', {'id': id, 'on': on});

  Future<void> _call(String method, [Object? args]) async {
    try {
      await methodChannel.invokeMethod<void>(method, args);
    } on PlatformException catch (e) {
      throw PublisherException(_code(e.code) ?? 'error');
    }
  }

  /// The device was turned: the picture follows (crop band or full frame)
  /// without touching the encoder, so a live stream is not dropped.
  void deviceTurned() {
    final portrait = _portraitProvider();
    if (portrait == _state.portrait) return;
    _emit(_state.copyWith(portrait: portrait));
    unawaited(
      methodChannel
          .invokeMethod<void>('setPortrait', portrait)
          .catchError((Object _) {}),
    );
  }

  @override
  Future<void> start(PublisherTargets t) async {
    deviceTurned(); // the framing at Mula siaran is the one in hand
    final args = <String, Object?>{
      'srt': t.outputs.kiosk ? _srtTarget(t.ingestUrl) : null,
      'rtmps': t.outputs.youtube ? _rtmpsTarget(t.youtubeUrl) : null,
      'record': _recordingOn
          ? {
              'dir': recordDir,
              'prefix': _prefix(t.kuliahId),
              'segmentMinutes': segmentMinutes,
            }
          : null,
      'video': {'bitrateKbps': videoBitrateKbps, 'fps': 30, 'gopSeconds': 2},
      'audio': {'bitrateKbps': 128, 'sampleRate': 48000, 'stereo': false},
      // The box's session id, for the service's `status` (a handle only):
      // the one this start belongs to, else the one set on the publisher.
      'sessionId': t.sessionId ?? _liveSessionId,
      if (notificationTexts != null) 'notificationTexts': notificationTexts!(),
    };
    _emit(
      _state.copyWith(
        phase: PublisherPhase.starting,
        // the engine starts every live unmuted (F2)
        muted: false,
        outputs: PublisherOutputs(
          kiosk: t.outputs.kiosk ? OutputState.connecting : null,
          youtube: t.outputs.youtube ? OutputState.connecting : null,
        ),
        recording: RecordingState(on: _recordingOn),
      ),
    );
    try {
      await methodChannel.invokeMethod<void>('start', args);
    } on PlatformException catch (e) {
      _emit(_state.copyWith(phase: PublisherPhase.error));
      throw PublisherException(_code(e.code) ?? 'error');
    }
  }

  @override
  Future<void> startYoutube(String url) async {
    final target = _rtmpsTarget(url);
    if (target == null) return;
    _emit(
      _state.copyWith(
        outputs: PublisherOutputs(
          kiosk: _state.outputs.kiosk,
          youtube: OutputState.connecting,
        ),
      ),
    );
    try {
      await methodChannel.invokeMethod<void>('startYoutube', target);
    } on PlatformException catch (e) {
      throw PublisherException(_code(e.code) ?? 'error');
    }
  }

  @override
  Future<void> releasePrepared() async {
    final p = _state.phase;
    // only what a prepare opened and no live uses
    if (p != PublisherPhase.ready && p != PublisherPhase.error && p != PublisherPhase.stopped) return;
    try {
      final released = await methodChannel.invokeMethod<bool>('release');
      // the engine refuses under a live or a stop: its own events say where it stands
      if (released == false) return;
      final now = _state.phase;
      if (now == PublisherPhase.ready || now == PublisherPhase.error || now == PublisherPhase.stopped) {
        _emit(_state.copyWith(phase: PublisherPhase.idle));
      }
    } on PlatformException {
      // the camera stays as it was; the next prepare or state event says so
    } on MissingPluginException {
      // an engine without the method keeps what it has
    }
  }

  @override
  Future<void> stop() async {
    _emit(_state.copyWith(phase: PublisherPhase.stopping));
    try {
      await methodChannel.invokeMethod<void>('stop');
    } on PlatformException {
      _emit(_state.copyWith(phase: PublisherPhase.error));
    }
  }

  @override
  String? get recordingSessionId => null;

  @override
  Future<List<String>> sessionRecordings() async {
    try {
      final l = await methodChannel.invokeMethod<List<dynamic>>(
        'sessionRecordings',
      );
      return [
        for (final n in l ?? const <dynamic>[])
          if (n is String) n,
      ];
    } on PlatformException {
      return const [];
    } on MissingPluginException {
      return const [];
    }
  }

  @override
  Future<Map<String, List<String>>> pendingRecordings() async {
    try {
      final m = await methodChannel.invokeMethod<Map<dynamic, dynamic>>('pendingRecordings');
      return {
        for (final e in (m ?? const {}).entries)
          if (e.key is String && e.value is List) e.key as String: [for (final n in e.value as List) if (n is String) n],
      };
    } on PlatformException {
      return const {};
    } on MissingPluginException {
      return const {};
    }
  }

  @override
  Future<void> claimRecordings(String sessionId) async {
    try {
      await methodChannel.invokeMethod<void>('claimRecordings', {'sessionId': sessionId});
    } on PlatformException {
      // kept by the engine: offered again later
    } on MissingPluginException {
      // an engine without it keeps nothing
    }
  }

  @override
  Future<void> switchCamera() async {
    try {
      await methodChannel.invokeMethod<void>('switchCamera');
      _emit(_state.copyWith(frontCamera: !_state.frontCamera));
    } on PlatformException {
      // The camera stays as it was; the next state event says so.
    }
  }

  @override
  void setMuted(bool muted) {
    _emit(_state.copyWith(muted: muted));
    unawaited(
      methodChannel
          .invokeMethod<void>('setMuted', muted)
          .catchError((Object _) {}),
    );
  }

  @override
  Widget preview(BuildContext context) => PlatformViewLink(
    viewType: previewViewType,
    surfaceFactory: (context, controller) => AndroidViewSurface(
      controller: controller as AndroidViewController,
      gestureRecognizers: const <Factory<OneSequenceGestureRecognizer>>{},
      hitTestBehavior: PlatformViewHitTestBehavior.transparent,
    ),
    onCreatePlatformView: (params) =>
        PlatformViewsService.initSurfaceAndroidView(
            id: params.id,
            viewType: previewViewType,
            layoutDirection: TextDirection.ltr,
            creationParamsCodec: const StandardMessageCodec(),
            onFocus: () => params.onFocusChanged(true),
          )
          ..addOnPlatformViewCreatedListener(params.onPlatformViewCreated)
          ..create(),
  );

  Future<void> dispose() async {
    WidgetsBinding.instance.removeObserver(_metrics);
    await _events?.cancel();
    await _controller.close();
  }

  @override
  String toString() => 'AndroidPublisher(${_state.phase.name})';

  // ---- targets ----

  /// `srt://host:port?streamid=...&passphrase=...` from the box's start
  /// answer, split for the plugin. Null when the URL is missing or bad.
  static Map<String, Object?>? _srtTarget(String? url) {
    if (url == null || url.isEmpty) return null;
    final u = Uri.tryParse(url);
    if (u == null || u.host.isEmpty || u.port == 0) return null;
    final pass = u.queryParameters['passphrase'];
    return {
      'host': u.host,
      'port': u.port,
      'streamId': u.queryParameters['streamid'] ?? '',
      'passphrase': (pass == null || pass.isEmpty) ? null : pass,
    };
  }

  /// A full `rtmps://` URL is used as given; a bare stream key is placed on
  /// YouTube's ingest address.
  static Map<String, Object?>? _rtmpsTarget(String? urlOrKey) {
    if (urlOrKey == null || urlOrKey.isEmpty) return null;
    final url = urlOrKey.startsWith('rtmps://')
        ? urlOrKey
        : 'rtmps://a.rtmps.youtube.com:443/live2/$urlOrKey';
    return {'url': url};
  }

  static String _prefix(String? kuliahId) {
    final s = (kuliahId ?? '').replaceAll(RegExp(r'[^A-Za-z0-9_-]'), '-');
    if (s.isEmpty) return 'siaran';
    return s.length > 40 ? s.substring(0, 40) : s;
  }

  // ---- events ----

  static final _codeRe = RegExp(r'^[a-z0-9_]{1,40}$');

  /// Engine messages are reason codes; anything else may hold a URL.
  static String? _code(Object? m) {
    if (m is! String || m.isEmpty) return null;
    return _codeRe.hasMatch(m) ? m : 'error';
  }

  /// The microphone the live records from: a `type:product` id, [LiveMicControl.deviceOwn] (the device's own) or null
  /// (automatic: an attached wired or USB microphone, else the device's own). The engine applies it with
  /// `AudioRecord.setPreferredDevice` and answers with a `micRouted` event.
  @override
  String? get ownMicrophoneId => LiveMicControl.deviceOwn;

  @override
  Future<bool> setMicrophone(String? deviceId) async {
    try {
      await methodChannel.invokeMethod<void>('setMic', {'id': deviceId});
      return true;
    } on PlatformException {
      return false;
    } on MissingPluginException {
      return false;
    }
  }

  void _onEvent(dynamic e) {
    if (e is! Map) return;
    switch (e['type']) {
      case 'phase':
        final p = _byName(PublisherPhase.values, e['value']);
        if (p != null) _emit(_state.copyWith(phase: p));
      case 'output':
        final st = _byName(OutputPhase.values, e['state']);
        final name = e['name'];
        if (st == null || (name != 'kiosk' && name != 'youtube')) return;
        final retry = e['retryInSec'];
        final o = OutputState(
          st,
          retryInSec: retry is int ? retry : null,
          message: _code(e['message']),
        );
        _emit(
          _state.copyWith(
            outputs: PublisherOutputs(
              kiosk: name == 'kiosk' ? o : _state.outputs.kiosk,
              youtube: name == 'youtube' ? o : _state.outputs.youtube,
            ),
          ),
        );
      case 'stats':
        _emit(
          _state.copyWith(
            stats: StreamStats(
              bitrateKbps: _int(e['bitrateKbps']),
              fps: _int(e['fps']),
              dropped: _int(e['dropped']),
              rttMs: e['rttMs'] is int ? e['rttMs'] as int : null,
            ),
            durationSec: e['durationSec'] is int
                ? e['durationSec'] as int
                : null,
          ),
        );
      case 'recording':
        _emit(
          _state.copyWith(
            recording: RecordingState(
              on: _state.recording.on,
              segments: _int(e['segments']),
              bytes: _int(e['bytes']),
              lastError: _code(e['lastError']),
            ),
          ),
        );
      case 'warning':
        final w = _byName(Warning.values, e['kind']);
        if (w == null) return;
        final next = {..._state.warnings};
        if (e['active'] == false) {
          next.remove(w);
        } else {
          next.add(w);
        }
        _emit(_state.copyWith(warnings: next));
      case 'audio':
        _onAudio(e);
      case 'ended':
        final reason = _code(e['reason']);
        if (reason != null) _emit(_state.copyWith(endReason: reason));
      case 'micRouted':
        final id = e['id'];
        final un = e['unavailable'];
        final name = e['name'];
        final kind = e['kind'];
        final unName = un is String && un.length <= 120 ? un : null;
        _emit(
          _state.copyWith(
            micRoute: id is String && id.length <= 200
                ? MicRouteInfo(
                    id: id,
                    name: name is String && name.length <= 120 ? name : '',
                    kind: kind == 'external' ? 'external' : 'builtin',
                  )
                : null,
            clearMicRoute: id is! String,
            micUnavailable: unName,
            clearMicUnavailable: un is! String,
          ),
        );
    }
  }

  /// The phone's own mix: a row per source with its meter and alignment, the
  /// mixed level and the camera link. Anything unexpected is dropped.
  void _onAudio(Map<dynamic, dynamic> e) {
    final rows = <AudioRow>[];
    final src = e['sources'];
    if (src is List) {
      for (final r in src) {
        if (r is! Map || r['id'] is! String) continue;
        final align = r['align'];
        rows.add(
          AudioRow(
            id: r['id'] as String,
            enabled: r['enabled'] == true,
            volume: _int(r['volume']),
            level: _level(r['level']),
            state: _stateWord(r['state']),
            alignState: align is Map ? _alignWord(align['state']) : null,
            delayMs: align is Map && align['delayMs'] is num
                ? (align['delayMs'] as num).toInt()
                : null,
            residualMs: align is Map && align['residualMs'] is num
                ? (align['residualMs'] as num).toDouble()
                : null,
          ),
        );
      }
    }
    final cam = e['camera'];
    _emit(
      _state.copyWith(
        audio: PublisherAudio(
          rows: rows,
          mixed: _level(e['mixed']),
          micFailed: e['micFailed'] == true,
        ),
        camera: cam is Map
            ? CameraStatus(
                link:
                    _byName(CameraLink.values, cam['link']) ?? CameraLink.idle,
                hasAudio: cam['hasAudio'] is bool
                    ? cam['hasAudio'] as bool
                    : null,
                lostSec: _int(cam['lostSec']),
                transport:
                    cam['transport'] == 'tcp' || cam['transport'] == 'udp'
                    ? cam['transport'] as String
                    : null,
                width: _int(cam['width']),
                height: _int(cam['height']),
              )
            : null,
      ),
    );
  }

  static double _level(Object? v) =>
      v is num ? v.toDouble().clamp(0.0, 1.0) : 0.0;

  static String _stateWord(Object? v) =>
      v == 'lost' || v == 'silent' ? v as String : 'ok';

  static String? _alignWord(Object? v) {
    const words = {'searching', 'locked', 'holding', 'failed', 'manual'};
    return v is String && words.contains(v) ? v : null;
  }

  static int _int(Object? v) => v is num ? v.toInt() : 0;

  static T? _byName<T extends Enum>(List<T> values, Object? name) {
    if (name is! String) return null;
    for (final v in values) {
      if (v.name == name) return v;
    }
    return null;
  }
}
