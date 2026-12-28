// The state of the saved video sources behind the screens: the list, and every call that changes it.
//
// One controller serves the list, the add flow and the detail screens of one visit to the page. It holds no key and no
// password: the forms hold what is typed until a call answers, and a key shown for copying lives in the widget that
// shows it. Nothing here is logged.

import 'package:flutter/foundation.dart';

import '../../../app/app_lang.dart';
import '../../../box/box_client.dart';
import '../../../l10n/s_lookup.dart' show sFor;
import '../../common/error_text.dart' show errorText;
import '../../labels_cam.dart' show cameraAtSurauOnly, cameraCloudUnsigned, cameraTestBoxAway;
import '../../labels_src.dart';
import '../../shell/box_gateway.dart';
import '../../shell/live_camera_gateway.dart' show CameraRelayTarget, CameraTestOutcome;
import '../../shell/video_sources_gateway.dart';

class SourcesController extends ChangeNotifier {
  SourcesController(this._gateway, {bool Function()? viaCloud, bool Function()? liveUsesCamera})
    : _viaCloud = viaCloud ?? (() => false),
      _liveUsesCamera = liveUsesCamera ?? (() => false);

  final BoxGateway? Function() _gateway;
  final bool Function() _viaCloud;
  final bool Function() _liveUsesCamera;

  /// A live is running as far as the app knows (the status it already polls): camera checks and standby wait.
  bool liveUsesCamera() => _liveUsesCamera();

  /// The session came from the cloud: changes are sealed to the box's key and relayed one source per message; the
  /// test and the inbound key need the surau's own network.
  bool get viaCloud => _viaCloud();

  /// The box (or cloud) client, or null when none is signed in.
  BoxGateway? gateway() => _gateway();

  /// The language of the messages this controller makes (the screens set it on every build).
  AppLang lang = AppLang.ms;

  VideoSourceList? list;
  bool loading = true;
  String? loadError;
  bool _disposed = false;

  List<VideoSource> get sources => list?.sources ?? const [];

  VideoSource? byId(String id) {
    for (final s in sources) {
      if (s.id == id) return s;
    }
    return null;
  }

  bool nameTaken(String name, {String? exceptId}) {
    final n = name.trim().toLowerCase();
    return sources.any((s) => s.id != exceptId && s.name.trim().toLowerCase() == n);
  }

  @override
  void dispose() {
    _disposed = true;
    super.dispose();
  }

  void _notify() {
    if (!_disposed) notifyListeners();
  }

  /// The words for a refusal: this feature's own for its codes, else the app's usual wording.
  String errorWords(Object e) {
    if (e is BoxUnreachable) return cameraTestBoxAway(lang);
    if (e is BoxError) {
      switch (e.code) {
        case 'source_in_use':
          return srcInUse(lang);
        case 'name_taken':
          return srcNameTaken(lang);
        case 'sources_full':
          return srcFull(lang);
        case 'at_surau_only':
          return cameraAtSurauOnly(lang);
        case 'unsigned':
          // the box refused a relayed change no phone of the surau proved, or this phone has no device key
          return cameraCloudUnsigned(lang);
      }
      if (e.status == 404 && viaCloud) return cameraAtSurauOnly(lang);
    }
    if (e is FormatException) return srcLoadFailed(lang);
    return errorText(sFor(lang), e);
  }

  Future<void> load() async {
    final g = _gateway();
    if (g == null) {
      loading = false;
      loadError = srcLoadFailed(lang);
      _notify();
      return;
    }
    loading = list == null;
    loadError = null;
    _notify();
    try {
      list = await g.listVideoSources(merged: viaCloud);
    } on SessionExpired {
      // the session keeper takes over
    } on Object catch (e) {
      loadError = list == null ? errorWords(e) : null;
    }
    loading = false;
    _notify();
  }

  bool _refreshing = false;

  /// Reads the list again behind the one shown: one request at a time, nothing on screen says it is asking, and a
  /// failure keeps the list.
  Future<void> refresh() async {
    final g = _gateway();
    final before = list;
    if (g == null || before == null || _refreshing || loading || busy) return;
    _refreshing = true;
    try {
      final next = await g.listVideoSources(merged: viaCloud);
      // a save, delete or load that happened meanwhile is newer than this answer
      if (identical(list, before) && !busy) {
        list = next;
        _notify();
      }
    } on Object {
      // the shown list stands
    } finally {
      _refreshing = false;
    }
  }

  void _replace(VideoSource s) {
    final l = list;
    if (l == null) return;
    final next = [for (final x in l.sources) x.id == s.id ? s : x];
    if (!next.any((x) => x.id == s.id)) next.add(s);
    list = VideoSourceList(sources: next, max: l.max, wrongKey: l.wrongKey, rtmpAfterLive: l.rtmpAfterLive, rtmpPortBlocked: l.rtmpPortBlocked, relay: l.relay, pending: l.pending, boxHasSources: l.boxHasSources);
  }

  /// Adds a source. Returns the saved source, or null with [error] set to say why not.
  String? error;

  /// The last refusal came from a delete (the detail screen says it by the delete button).
  bool deleteFailed = false;
  bool busy = false;

  Future<T?> _guard<T>(Future<T> Function(BoxGateway g) call) async {
    final g = _gateway();
    if (g == null) {
      error = cameraTestBoxAway(lang);
      _notify();
      return null;
    }
    busy = true;
    error = null;
    deleteFailed = false;
    _notify();
    try {
      return await call(g);
    } on SessionExpired {
      return null;
    } on Object catch (e) {
      if (e is BoxError && e.code == 'stale') {
        // another change got in first: read again so the next try is sealed to the right number
        error = errorWords(e);
        try {
          list = await g.listVideoSources(merged: viaCloud);
        } on Object {
          // the words above stand
        }
      } else {
        error = errorWords(e);
      }
      return null;
    } finally {
      busy = false;
      _notify();
    }
  }

  /// Saves a new source (`id` null) or an edit. On the cloud the change is relayed and the saved source is not known
  /// yet: the answer is true and [list] holds the cloud's view with `pending`. Returns the source the box saved, or
  /// null on a refusal or on the cloud.
  Future<({bool ok, VideoSource? saved})> save({String? id, required Map<String, Object?> body}) async {
    final out = await _guard<({bool ok, VideoSource? saved})>((g) async {
      if (viaCloud) {
        final relay = list?.relay ?? (await g.listVideoSources(merged: viaCloud)).relay;
        if (relay == null) throw const BoxError(409, 'no_box', code: 'no_box');
        list = await g.saveVideoSourceViaCloud(relay: relay, op: 'put', id: id, source: body);
        return (ok: true, saved: null);
      }
      final saved = id == null ? await g.createVideoSource(body) : await g.updateVideoSource(id, body);
      _replace(saved);
      return (ok: true, saved: saved);
    });
    return out ?? (ok: false, saved: null);
  }

  /// "Tawarkan sumber ini": the switch saves at once.
  Future<bool> setEnabled(VideoSource s, bool on) async {
    final r = await save(id: s.id, body: {'enabled': on});
    return r.ok;
  }

  Future<bool> delete(VideoSource s) async {
    final done = await _guard<bool>((g) async {
      if (viaCloud) {
        final relay = list?.relay ?? (await g.listVideoSources(merged: viaCloud)).relay;
        if (relay == null) throw const BoxError(409, 'no_box', code: 'no_box');
        list = await g.saveVideoSourceViaCloud(relay: relay, op: 'delete', id: s.id);
        return true;
      }
      await g.deleteVideoSource(s.id);
      final l = list;
      if (l != null) {
        list = VideoSourceList(
          sources: [for (final x in l.sources) if (x.id != s.id) x],
          max: l.max,
          wrongKey: l.wrongKey,
          rtmpAfterLive: l.rtmpAfterLive,
          rtmpPortBlocked: l.rtmpPortBlocked,
          relay: l.relay,
          pending: l.pending,
          boxHasSources: l.boxHasSources,
        );
      }
      return true;
    });
    deleteFailed = done == null;
    return done ?? false;
  }

  /// The box tries the source; the saved source is read again so the list shows what the test found.
  Future<CameraTestOutcome?> test(String id) => _guard<CameraTestOutcome>((g) async {
    final out = await g.testVideoSource(id);
    try {
      final l = await g.listVideoSources(merged: viaCloud);
      list = l;
    } on Object {
      // the result stands without the refreshed list
    }
    return out;
  });

  Future<VideoSourceIngest?> ingest(String id) => _guard<VideoSourceIngest>((g) => g.videoSourceIngest(id));

  Future<VideoSourceIngest?> rotate(String id) => _guard<VideoSourceIngest>((g) => g.rotateVideoSourceKey(id));

  Future<bool> setControl(VideoSource s, bool on) async {
    final out = await _guard<VideoSource>((g) => g.setVideoSourceControl(s.id, enabled: on));
    if (out == null) return false;
    _replace(out);
    _notify();
    return true;
  }

  /// The relay's target, for tests.
  CameraRelayTarget? get relay => list?.relay;
}
