// The camera's own pieces of the saved-source pages (formerly the Kamera luaran card, removed in 2026.12.1): the controller
// that holds a camera's address, login, test, control and standby (`CameraSourceController`), the control section
// ("Benarkan kawalan kamera", the scan, the power row, the one-tap profile and the positions) and the search sheet of
// "Cari kamera di rangkaian" (ONVIF, task O1). The address and login are a sealed record on the box; a password typed
// lives only in a text controller until the save answers, and the box answers the address masked and `hasPassword`.
// [cameraDiscoveryFill] is the list-only switch: off, a tap only puts the camera's address in the form.

import 'dart:async' show Timer, unawaited;

import 'package:flutter/material.dart';

import '../../../app/app_lang.dart' show AppLang;
import '../../../app/theme.dart';
import '../../../box/box_client.dart';
import '../../../l10n/generated/s.dart' show S;
import '../../../l10n/s_lookup.dart' show sFor;
import '../../common/error_text.dart' show errorText;
import '../../live/camera_url.dart';
import '../../labels.dart';
import '../../labels_cam.dart';
import '../../shell/box_gateway.dart';
import '../../shell/live_camera_gateway.dart';
import '../../shell/video_sources_gateway.dart';

/// "Cari kamera di rangkaian" (ONVIF, task O1): the entry point is drawn.
const bool cameraDiscoveryReady = true;

/// The auto-fill step of discovery (login sheet, `GetStreamUri` on the box). Off is list-only mode: choosing a camera
/// from the list only fills `rtsp://<ip>:554/` and the person completes the address.
const bool cameraDiscoveryFill = true;

/// The dots the box puts where the camera password was (core `CAMERA_PASSWORD_MASK`).
const String cameraPasswordMask = '••••••';

/// The address with the password replaced by dots, as core `maskCameraUrl`: never throws, never returns the password.
/// An `@` after the first `/`, `?` or `#` belongs to the path, not the login.
String maskCameraUrl(String url) {
  final s = url.indexOf('://');
  final head = s == -1 ? '' : url.substring(0, s + 3);
  final rest = s == -1 ? url : url.substring(s + 3);
  final cut = rest.indexOf(RegExp(r'[/?#]'));
  final authority = cut == -1 ? rest : rest.substring(0, cut);
  final tail = cut == -1 ? '' : rest.substring(cut);
  final at = authority.lastIndexOf('@');
  var out = url;
  if (at != -1) {
    final info = authority.substring(0, at);
    final colon = info.indexOf(':');
    if (colon != -1) {
      out =
          '$head${info.substring(0, colon)}:$cameraPasswordMask${authority.substring(at)}$tail';
    }
  }
  return _maskQuery(out);
}

const _querySecretKeys = <String>{'pass', 'pwd', 'password', 'passwd'};

/// Each non-empty value of a password parameter of the query becomes the dots (as core `maskCameraQuery`).
String _maskQuery(String url) {
  final h = url.indexOf('#');
  final hash = h == -1 ? '' : url.substring(h);
  final noHash = h == -1 ? url : url.substring(0, h);
  final q = noHash.indexOf('?');
  if (q == -1) return url;
  var changed = false;
  final pairs = noHash
      .substring(q + 1)
      .split('&')
      .map((p) {
        final eq = p.indexOf('=');
        if (eq == -1) return p;
        var key = p.substring(0, eq);
        try {
          key = Uri.decodeComponent(key);
        } on Object {
          // a key that does not decode is compared as it is
        }
        if (_querySecretKeys.contains(key.toLowerCase()) && eq < p.length - 1) {
          changed = true;
          return '${p.substring(0, eq)}=$cameraPasswordMask';
        }
        return p;
      })
      .join('&');
  return changed ? '${noHash.substring(0, q)}?$pairs$hash' : url;
}

/// Where the address points: host, port and path (login and scheme left out), lower-cased host. Two addresses with
/// the same value reach the same stream, so a saved password may stay; a different one needs the password again.
String cameraTarget(String url) {
  final s = url.indexOf('://');
  final rest = s == -1 ? url : url.substring(s + 3);
  final cut = rest.indexOf(RegExp(r'[/?#]'));
  final authority = cut == -1 ? rest : rest.substring(0, cut);
  final tail = cut == -1 ? '' : rest.substring(cut);
  final at = authority.lastIndexOf('@');
  final hostPort = (at == -1 ? authority : authority.substring(at + 1))
      .toLowerCase();
  return '$hostPort$tail';
}

/// The login part of an address holds a password that is typed in full (not the dots).
bool _hasInlinePassword(String url) {
  final s = url.indexOf('://');
  final rest = s == -1 ? url : url.substring(s + 3);
  final cut = rest.indexOf(RegExp(r'[/?#]'));
  final authority = cut == -1 ? rest : rest.substring(0, cut);
  final at = authority.lastIndexOf('@');
  if (at == -1) return false;
  final info = authority.substring(0, at);
  final colon = info.indexOf(':');
  return colon != -1 && info.substring(colon + 1) != cameraPasswordMask;
}

/// The address without the dots where the password was, so that the password goes in its own field.
String _withoutMask(String url) =>
    url.replaceFirst(':$cameraPasswordMask@', '@');

/// The state of "Uji sambungan".
enum CameraTestPhase { idle, running, done, failed }

/// The state and the calls of the camera record behind the form.
class CameraSourceController extends ChangeNotifier {
  CameraSourceController(
    this._gateway, {
    bool Function()? viaCloud,
    bool Function()? liveUsesCamera,
  }) : _viaCloud = viaCloud ?? (() => false),
       _liveUsesCamera = liveUsesCamera ?? (() => false) {
    url.addListener(_changed);
    username.addListener(_changed);
    password.addListener(_changed);
  }

  final BoxGateway? Function() _gateway;

  /// The session came from the cloud: the address and login are sealed to the box's key and sent through it
  /// (the box applies them on its next check); the test and the ONVIF search need the surau's own network.
  final bool Function() _viaCloud;

  /// A live that uses this camera is running (asked when the control section is drawn): the camera is not checked and
  /// not put on standby then. Also set once the box answers a scan with 409 `live_running`.
  final bool Function() _liveUsesCamera;

  /// Read by the card: the form is the cloud's (a change waits for the box, no test, no ONVIF search).
  bool get viaCloud => _viaCloud();

  /// While a change sent through the cloud waits for the box, the cloud is asked again now and then.
  Timer? _pendingTimer;
  static const Duration _pendingEvery = Duration(seconds: 15);

  /// The box does not know the camera routes (HTTP 404: the cloud, or an old box): the same words as the cloud card,
  /// never the raw `not found: GET ...` text.
  static bool _isNotFound(BoxError e) => e.status == 404;

  /// The app language the messages this controller keeps (errors, test results) are in;
  /// the card sets it on every build.
  AppLang lang = AppLang.ms;

  final TextEditingController url = TextEditingController();
  final TextEditingController username = TextEditingController();
  final TextEditingController password = TextEditingController();

  /// The password field: focused when the box restored the camera and waits for its password.
  final FocusNode passwordFocus = FocusNode(debugLabel: 'camera-password');

  /// The box restored the camera from the cloud backup (which never holds the password) and waits for it here.
  bool get passwordNeeded => record.passwordNeeded && !record.hasPassword;

  LiveCameraRecord record = LiveCameraRecord.none;
  bool loading = true;
  String? loadError;

  /// "Tukar kata laluan" was pressed: the box shows for the new one.
  bool changingPassword = false;
  bool showPassword = false;

  String? urlError;
  String? loginError;
  String? passwordError;
  String? saveError;

  CameraTestPhase testPhase = CameraTestPhase.idle;
  CameraTestOutcome? testOutcome;
  String? testMessage;
  bool _disposed = false;

  void _changed() {
    urlError = null;
    loginError = null;
    passwordError = null;
    saveError = null;
    _notify();
  }

  void _notify() {
    if (!_disposed) notifyListeners();
  }

  /// The password box is open: a first password, or a replacement.
  bool get passwordBoxOpen =>
      !record.hasPassword || changingPassword || addressMoved;

  /// A saved camera whose host, port or path was changed here: the box will not carry the saved password to a new
  /// address, so the dots go and the password is asked for again. A password typed inside the address counts as given.
  bool get addressMoved {
    if (!record.hasPassword || record.url.isEmpty) return false;
    final full = _filledFull;
    if (full != null && url.text.trim() == _filledMasked) return false;
    final typed = url.text.trim();
    if (_hasInlinePassword(typed)) return false;
    return cameraTarget(typed) != cameraTarget(record.url);
  }

  /// The full address a "fill" brought, held in memory only; the field shows [_filledMasked]. Never in a widget.
  String? _filledFull;
  String? _filledMasked;

  /// What goes to the box: the full address of a fill while the field still shows its masked form, else what is typed.
  String get _urlForBox {
    final full = _filledFull;
    if (full != null && url.text.trim() == _filledMasked) return full;
    return url.text.trim();
  }

  /// What goes to the box (the saved-source form uses it too): the full address of a fill, else what is typed.
  String get addressForBox => _urlForBox;

  /// Something here is not on the box yet.
  bool get dirty =>
      (_filledFull != null && url.text.trim() == _filledMasked) ||
      url.text.trim() != record.url ||
      username.text.trim() != (record.username ?? '') ||
      password.text.isNotEmpty;

  /// The same rules as the box (a Dart twin of core's `cameraUrlError`), minus the box's own addresses, which only the
  /// box knows: its `is_box` refusal lands under the field.
  bool get valid =>
      url.text.trim().isEmpty || cameraAddressReason(url.text.trim()) == null;

  /// What is wrong with the address as typed, in the person's words, while they type; null when nothing is.
  /// The first letters of `rtsp://` are not an error yet.
  String? get urlLiveError {
    final t = url.text.trim();
    if (t.isEmpty || _rtspPrefix.startsWith(t)) return null;
    return cameraReasonText(sFor(lang), cameraAddressReason(t));
  }

  static const String _rtspPrefix = 'rtsp://';

  bool get hasAddress => url.text.trim().isNotEmpty;

  /// The camera has an audio track as far as the last test knows; null when unknown.
  bool? get hasAudio => record.lastTest?.hasAudio;

  /// The last test's codec names, e.g. `MPEG-4 Audio`.
  List<String> get codecs => record.lastTest?.codecs ?? const [];

  Future<void> load() async {
    final g = _gateway();
    if (g == null) return;
    loading = true;
    loadError = null;
    _notify();
    try {
      _apply(await g.liveCamera());
    } on BoxUnreachable {
      loadError = cameraTestBoxAway(lang);
    } on SessionExpired {
      loadError = cameraLoadFailed(lang);
    } on BoxError catch (e) {
      loadError = _isNotFound(e) ? cameraAtSurauOnly(lang) : e.message;
    }
    loading = false;
    _notify();
  }

  void _apply(LiveCameraRecord r) {
    if (_disposed) return;
    record = r;
    _watchPending();
    _filledFull = null;
    _filledMasked = null;
    // The listeners must not read these writes as typing.
    url.removeListener(_changed);
    username.removeListener(_changed);
    password.removeListener(_changed);
    url.text = r.url;
    username.text = r.username ?? '';
    password.clear();
    url.addListener(_changed);
    username.addListener(_changed);
    password.addListener(_changed);
    changingPassword = false;
    showPassword = false;
    urlError = null;
    loginError = null;
    saveError = null;
    if (passwordNeeded) {
      // after the form is drawn with the open password box
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!_disposed &&
            passwordNeeded &&
            passwordFocus.canRequestFocus &&
            passwordFocus.context != null)
          passwordFocus.requestFocus();
      });
    }
  }

  /// Cloud only: asks again every few seconds while a change waits for the box, so the form settles by itself.
  void _watchPending() {
    _pendingTimer?.cancel();
    _pendingTimer = null;
    if (!record.pending || !_viaCloud()) return;
    _pendingTimer = Timer.periodic(
      _pendingEvery,
      (_) => unawaited(_refreshPending()),
    );
  }

  bool _refreshing = false;

  Future<void> _refreshPending() async {
    final g = _gateway();
    if (_disposed || g == null || _refreshing || !record.pending) return;
    _refreshing = true;
    try {
      final fresh = await g.liveCamera();
      if (_disposed) return;
      if (!fresh.pending) {
        // settled: the box applied it (the address it holds is shown) or refused it (`failure` says why)
        if (dirty) {
          // the person is typing again: their text stays, only the state changes
          record = fresh;
          _watchPending();
        } else {
          _apply(fresh);
        }
        _notify();
      }
    } on Object {
      // the next round tries again
    } finally {
      _refreshing = false;
    }
  }

  void startChangingPassword() {
    changingPassword = true;
    _notify();
  }

  void cancelChangingPassword() {
    password.clear();
    changingPassword = false;
    showPassword = false;
    _notify();
  }

  void toggleShowPassword() {
    showPassword = !showPassword;
    _notify();
  }

  /// Saves the record when something changed. True when there is nothing to save or the box accepted it.
  Future<bool> save() async {
    if (!dirty) return true;
    if (!valid) {
      urlError =
          urlLiveError ??
          cameraReasonText(sFor(lang), cameraAddressReason(url.text.trim())) ??
          sFor(lang).errcBadAddress;
      _notify();
      return false;
    }
    if (addressMoved && password.text.isEmpty) {
      passwordError = cameraPassAgain(lang);
      _notify();
      return false;
    }
    final g = _gateway();
    if (g == null) return false;
    if (_viaCloud()) return _saveViaCloud(g);
    // a camera saved for the first time, or at another address, is looked at again (the box does not scan by itself)
    final scanAfter = addressMoved || record.control.capability == null;
    try {
      final saved = await g.saveLiveCamera(
        url: addressMoved ? _withoutMask(_urlForBox) : _urlForBox,
        username: username.text.trim(),
        password: password.text.isNotEmpty ? password.text : null,
      );
      _apply(saved);
      _notify();
      if (scanAfter) unawaited(scan());
      return true;
    } on BoxUnreachable {
      saveError = cameraTestBoxAway(lang);
    } on OfflineWriteRefused {
      saveError = OfflineWriteRefused.message;
    } on SessionExpired {
      return false;
    } on BoxError catch (e) {
      if (_isNotFound(e)) {
        saveError = cameraAtSurauOnly(lang);
      } else if (e.code == 'password_again') {
        passwordError = cameraPassAgain(lang);
        changingPassword = true;
      } else if (e.code == 'bad_address') {
        urlError = errorText(sFor(lang), e);
      } else if (e.code == 'bad_login') {
        loginError = errorText(sFor(lang), e);
      } else {
        saveError = errorText(sFor(lang), e);
      }
    }
    _notify();
    return false;
  }

  /// The login typed inside the address (`rtsp://user:pass@host`), or null.
  static String? _inlineUser(String url) {
    final m = RegExp(r'^rtsp://([^:@/?#]*)(?::[^@/?#]*)?@').firstMatch(url);
    final u = m?.group(1);
    return u == null || u.isEmpty ? null : u;
  }

  /// Cloud: seals the address and login to the box's key and sends them; the box applies them on its next check.
  /// What the form shows meanwhile is the masked address that was sent, with the "sent to the box" note.
  Future<bool> _saveViaCloud(BoxGateway g) async {
    var relay = record.relay;
    if (relay == null) {
      saveError = cameraCloudNoBox(lang);
      _notify();
      return false;
    }
    final sentUrl = addressMoved ? _withoutMask(_urlForBox) : _urlForBox;
    final sentUser = username.text.trim();
    final sentPassword = password.text.isNotEmpty ? password.text : null;
    final keptPassword =
        record.hasPassword && !addressMoved && sentPassword == null;
    try {
      LiveCameraRecord? out;
      for (var attempt = 0; attempt < 2 && out == null; attempt++) {
        try {
          out = await g.saveLiveCameraViaCloud(
            relay: relay!,
            url: sentUrl,
            username: sentUser,
            password: sentPassword,
          );
        } on BoxError catch (e) {
          // another change got in first: read the number again and seal again, once
          if (e.code != 'stale' || attempt == 1) rethrow;
          final fresh = await g.liveCamera();
          relay = fresh.relay;
          if (relay == null)
            throw const BoxError(409, 'no_box', code: 'no_box');
        }
      }
      final inline = _inlineUser(sentUrl);
      final user = inline ?? (sentUser.isNotEmpty ? sentUser : null);
      final inlinePassword = _hasInlinePassword(sentUrl);
      _apply(
        LiveCameraRecord(
          configured: true,
          url: maskCameraUrl(sentUrl),
          username: user,
          hasPassword: sentPassword != null || inlinePassword || keptPassword,
          lastTest: null,
          pending: true,
          relay: out!.relay ?? relay,
        ),
      );
      _notify();
      return true;
    } on BoxUnreachable {
      saveError = cameraTestBoxAway(lang);
    } on OfflineWriteRefused {
      saveError = OfflineWriteRefused.message;
    } on SessionExpired {
      return false;
    } on BoxError catch (e) {
      if (e.code == 'no_box') {
        saveError = cameraCloudNoBox(lang);
      } else if (_isNotFound(e)) {
        saveError = cameraAtSurauOnly(lang);
      } else if (e.code == 'unsigned') {
        // the box refused it, or this phone has no device key to sign it
        saveError = cameraCloudUnsigned(lang);
      } else {
        saveError = errorText(sFor(lang), e);
      }
    }
    _notify();
    return false;
  }

  /// "Uji sambungan": saves what is typed first (the box tests the saved address), then asks the box.
  Future<void> runTest(String transport) async {
    if (testPhase == CameraTestPhase.running) return;
    final g = _gateway();
    if (g == null) return;
    // the test needs the box next to the camera; the card does not offer it over the cloud
    if (_viaCloud()) return;
    if (!hasAddress) {
      urlError = cameraTestNeedUrl(lang);
      _notify();
      return;
    }
    testPhase = CameraTestPhase.running;
    testOutcome = null;
    testMessage = null;
    _notify();
    if (!await save()) {
      testPhase = CameraTestPhase.idle;
      _notify();
      return;
    }
    try {
      final out = await g.testLiveCamera(transport: transport);
      testOutcome = out;
      testPhase = CameraTestPhase.done;
      const kept = {'ok', 'unreachable', 'login', 'path', 'codec'};
      if (kept.contains(out.code)) record = record.withTest(out);
    } on BoxUnreachable {
      testPhase = CameraTestPhase.failed;
      testMessage = cameraTestBoxAway(lang);
    } on SessionExpired {
      testPhase = CameraTestPhase.idle;
    } on BoxError catch (e) {
      // 409 live_busy, 429 too_many: the app's words for the code.
      testPhase = CameraTestPhase.failed;
      testMessage = _isNotFound(e)
          ? cameraAtSurauOnly(lang)
          : errorText(sFor(lang), e);
    }
    _notify();
  }

  // ---- camera control (Lane X)

  /// A change of the control opt-in is on its way to the box.
  bool controlBusy = false;

  /// The box's words when the opt-in could not be changed.
  String? controlError;

  /// "Benarkan kawalan kamera": switches the opt-in of the saved camera on the box. What is typed in the form is kept.
  /// A saved video source this controller's control section belongs to (`PUT /api/live/sources/:id/control`); null
  /// is the old single camera (`/api/live/camera/control`). The saved-source form sets it once the source exists.
  String? sourceId;

  /// Points the control section at a saved source and shows its [control] (the form keeps the rest of its own state).
  void bindSource(String id, LiveCameraControl control) {
    sourceId = id;
    record = LiveCameraRecord(
      configured: true,
      url: '',
      username: null,
      hasPassword: false,
      lastTest: null,
      control: control,
    );
    _notify();
  }

  Future<LiveCameraRecord> _control(
    BoxGateway g, {
    bool? enabled,
    LiveCameraProfile? profile,
    bool? applyOnLive,
    bool? wakeOnLive,
  }) async {
    final id = sourceId;
    if (id == null)
      return g.setLiveCameraControl(
        enabled: enabled,
        profile: profile,
        applyOnLive: applyOnLive,
        wakeOnLive: wakeOnLive,
      );
    final s = await g.setVideoSourceControl(
      id,
      enabled: enabled,
      profile: profile,
      applyOnLive: applyOnLive,
      wakeOnLive: wakeOnLive,
    );
    return record.withControl(s.control ?? const LiveCameraControl());
  }

  /// A scan of the camera is on its way ("Semak semula", or the first look before the switch can go on).
  bool scanning = false;

  /// The box said a live is running (409 `live_running`).
  bool _liveSaid = false;

  /// A live is running: no scan, no standby.
  bool get liveBusy => _liveSaid || _liveUsesCamera();

  /// A power or home command is on its way.
  bool actionBusy = false;

  /// What the last power or home command came to, in the app's words (null = nothing to say).
  String? controlNote;

  /// The last [scan] found no check route on the box (404 with no code: a box running the previous release).
  bool _noScanRoute = false;

  /// "Semak semula": asks the saved camera what it can do; the box keeps the answer. True when something answered.
  Future<bool> scan({bool quiet = false}) async {
    if (scanning) return false;
    final g = _gateway();
    if (g == null || _viaCloud() || !record.configured) return false;
    if (_liveUsesCamera()) {
      _liveSaid = true;
      _notify();
      return false;
    }
    scanning = !quiet;
    _noScanRoute = false;
    controlError = null;
    if (!quiet) controlNote = null;
    _notify();
    var found = false;
    try {
      final id = sourceId;
      final res = id == null
          ? await g.scanLiveCamera()
          : await g.scanVideoSource(id);
      // what the box KEPT with the camera: a check that found nothing leaves an earlier good result (and the switch) as it was
      record = record.withControl(
        record.control.copyWith(
          capability: res.capability,
          enabled: res.enabled,
        ),
      );
      found = res.capability.supported;
      if (quiet) controlNote = null;
      _liveSaid = false;
    } on BoxUnreachable {
      controlError = cameraTestBoxAway(lang);
    } on OfflineWriteRefused {
      controlError = OfflineWriteRefused.message;
    } on Uncertain {
      controlError = cameraTestBoxAway(lang);
    } on SessionExpired {
      // the session ends the page
    } on BoxError catch (e) {
      if (e.code == 'live_running') {
        _liveSaid = true;
      } else if (_isNotFound(e) && e.code == null) {
        // an older box cannot check the camera: nothing is wrong to say (the cloud never gets here)
        _noScanRoute = true;
      } else {
        controlError = errorText(sFor(lang), e);
      }
    }
    scanning = false;
    _notify();
    return found;
  }

  /// The switch. A camera never scanned is looked at first: control goes on only when something answered. A box
  /// that cannot check is sent the switch as it is.
  Future<void> setControl(bool on) async {
    if (on && record.control.capability == null) {
      if (!await scan() && !_noScanRoute) return;
    }
    await _putControl((g) => _control(g, enabled: on));
  }

  /// The profile fields under the switch: the whole profile is sent at each change (the box checks every field).
  Future<void> setProfile(LiveCameraProfile p) =>
      _putControl((g) => _control(g, profile: p));

  /// "Terapkan semasa siaran bermula".
  Future<void> setApplyOnLive(bool on) =>
      _putControl((g) => _control(g, applyOnLive: on));

  /// "Hidupkan kamera sebelum siaran bermula".
  Future<void> setWakeOnLive(bool on) =>
      _putControl((g) => _control(g, wakeOnLive: on));

  /// "Rehatkan" / "Hidupkan": the camera goes to standby or wakes. The shown state follows only when the camera confirmed.
  Future<void> setPower(bool on) => _act(
    (g) => sourceId == null
        ? g.controlLiveCamera(power: on)
        : g.controlVideoSource(sourceId!, power: on),
    powerOn: on,
    afterConfirmed: () {
      final cap = record.control.capability;
      if (cap != null)
        record = record.withControl(
          record.control.copyWith(
            capability: cap.withPower(on ? 'on' : 'standby'),
          ),
        );
    },
  );

  /// "Kembali ke asal": the camera goes back to its home position (an instant command, not a saved setting).
  Future<void> goHome() => _act(
    (g) => sourceId == null
        ? g.controlLiveCamera(resetPosition: true)
        : g.controlVideoSource(sourceId!, resetPosition: true),
  );

  Timer? _reread;

  /// How long after an unconfirmed power command the state is read again.
  Duration rereadAfter = const Duration(seconds: 4);

  Future<void> _act(
    Future<CameraControlOutcome> Function(BoxGateway g) call, {
    void Function()? afterConfirmed,
    bool? powerOn,
  }) async {
    if (actionBusy) return;
    final g = _gateway();
    if (g == null || _viaCloud() || !record.configured) return;
    actionBusy = true;
    controlError = null;
    controlNote = null;
    _notify();
    try {
      final out = await call(g);
      final t = sFor(lang);
      if (out.confirmed) {
        afterConfirmed?.call();
      } else if (out.sent && powerOn != null) {
        // the camera takes a moment to wake or to rest: say so, then read its power state again (the state alone, never a check)
        controlNote = powerOn ? t.liveCamCtlWaking : t.liveCamCtlResting;
        _reread?.cancel();
        _reread = Timer(
          rereadAfter,
          () => unawaited(_readPower(powerOn ? 'on' : 'standby')),
        );
      } else {
        controlNote = out.sent ? t.liveCamCtlSent : t.liveCamCtlFailed;
      }
    } on BoxUnreachable {
      controlError = cameraTestBoxAway(lang);
    } on OfflineWriteRefused {
      controlError = OfflineWriteRefused.message;
    } on Uncertain {
      controlError = cameraTestBoxAway(lang);
    } on SessionExpired {
      // the session ends the page
    } on BoxError catch (e) {
      if (e.code == 'live_running') {
        // the box refused standby: a live is running (the row greys out and says why)
        _liveSaid = true;
      } else {
        controlError = _isNotFound(e) && e.code == null
            ? cameraAtSurauOnly(lang)
            : errorText(sFor(lang), e);
      }
    }
    actionBusy = false;
    _notify();
  }

  /// The quiet re-read after an unconfirmed power command: one question about the power state, no check and no login.
  /// What the box says is shown; an answer that does not come, or says nothing, changes nothing that is shown.
  Future<void> _readPower(String wanted) async {
    if (_disposed) return;
    final g = _gateway();
    if (g == null || _viaCloud() || !record.configured) return;
    try {
      final id = sourceId;
      final p = id == null
          ? await g.liveCameraPower()
          : await g.videoSourcePower(id);
      if (_disposed) return;
      final cap = record.control.capability;
      if (p == null || cap == null) return;
      record = record.withControl(
        record.control.copyWith(capability: cap.withPower(p)),
      );
      if (p == wanted) controlNote = null;
      _notify();
    } catch (_) {
      // a quiet re-read that fails changes nothing shown
    }
  }

  Future<void> _putControl(
    Future<LiveCameraRecord> Function(BoxGateway g) call,
  ) async {
    if (controlBusy) return;
    final g = _gateway();
    if (g == null || _viaCloud() || !record.configured) return;
    controlBusy = true;
    controlError = null;
    _notify();
    try {
      final out = await call(g);
      record = record.withControl(out.control);
    } on BoxUnreachable {
      controlError = cameraTestBoxAway(lang);
    } on SessionExpired {
      // the session ends the page
    } on BoxError catch (e) {
      controlError = _isNotFound(e)
          ? cameraAtSurauOnly(lang)
          : errorText(sFor(lang), e);
    }
    controlBusy = false;
    _notify();
  }

  // ---- discovery (O1)

  bool discovering = false;
  List<DiscoveredCamera>? found;
  String? discoverError;
  bool filling = false;
  String? fillError;

  /// "Cari kamera di rangkaian": the box probes the network. [found] is empty when nothing answered.
  Future<void> discover() async {
    if (discovering) return;
    final g = _gateway();
    if (g == null) return;
    discovering = true;
    discoverError = null;
    found = null;
    _notify();
    try {
      found = await g.discoverLiveCameras();
    } on BoxUnreachable {
      discoverError = cameraTestBoxAway(lang);
    } on SessionExpired {
      discoverError = cameraLoadFailed(lang);
    } on BoxError catch (e) {
      discoverError = _isNotFound(e) ? cameraAtSurauOnly(lang) : e.message;
    } catch (_) {
      discoverError = cameraTestOther(lang);
    } finally {
      discovering = false;
      _notify();
    }
  }

  /// Asks the box for the address of [camera] with the typed login and puts it in the form (not saved: `Simpan` does
  /// that). The login then lives only inside the address text, which the box masks once it is saved. Null on success,
  /// else the words to show.
  Future<String?> fillFrom(
    DiscoveredCamera camera,
    String user,
    String pass,
  ) async {
    if (filling) return null;
    final g = _gateway();
    if (g == null) return cameraTestBoxAway(lang);
    filling = true;
    fillError = null;
    _notify();
    try {
      final address = await g.fillDiscoveredCamera(
        ip: camera.ip,
        username: user,
        password: pass,
      );
      if (address.isEmpty) {
        fillError = cameraTestOther(lang);
      } else {
        username.clear();
        password.clear();
        changingPassword = false;
        // the field shows the masked address; the full one stays here for `Simpan`
        _filledFull = address;
        _filledMasked = maskCameraUrl(address);
        url.text = _filledMasked!;
      }
    } on BoxUnreachable {
      fillError = cameraTestBoxAway(lang);
    } on SessionExpired {
      fillError = cameraLoadFailed(lang);
    } on BoxError catch (e) {
      fillError = _isNotFound(e)
          ? cameraAtSurauOnly(lang)
          : (e.code == 'username_missing'
                ? cameraUserMissing(lang)
                : e.message);
    } catch (_) {
      fillError = cameraTestOther(lang);
    } finally {
      filling = false;
      _notify();
    }
    return fillError;
  }

  /// List-only mode: just the camera's address, to be completed by hand.
  void fillAddressOnly(DiscoveredCamera camera) {
    username.clear();
    password.clear();
    _filledFull = null;
    _filledMasked = null;
    url.text = 'rtsp://${camera.ip}:554/';
    _notify();
  }

  /// "Padam tetapan kamera": the box and the cloud forget the record.
  Future<bool> deleteRecord() async {
    final g = _gateway();
    if (g == null) return false;
    try {
      if (_viaCloud()) {
        // sealed to the box and signed by this phone, like a save; a 409 `stale` reads the number again, once
        var relay = record.relay;
        for (var attempt = 0; ; attempt++) {
          if (relay == null)
            throw const BoxError(409, 'no_box', code: 'no_box');
          try {
            await g.clearLiveCameraViaCloud(relay: relay);
            break;
          } on BoxError catch (e) {
            if (e.code != 'stale' || attempt == 1) rethrow;
            relay = (await g.liveCamera()).relay;
          }
        }
      } else {
        await g.clearLiveCamera();
      }
      if (_viaCloud()) {
        // the box removes it on its next check; until then the form says so
        final fresh = await g.liveCamera();
        _apply(
          LiveCameraRecord(
            configured: false,
            url: '',
            username: null,
            hasPassword: false,
            lastTest: null,
            pending: fresh.pending,
            relay: fresh.relay,
          ),
        );
        testPhase = CameraTestPhase.idle;
        testOutcome = null;
        _notify();
        return true;
      }
    } on BoxUnreachable {
      saveError = cameraTestBoxAway(lang);
      _notify();
      return false;
    } on SessionExpired {
      return false;
    } on BoxError catch (e) {
      saveError = switch (e.code) {
        'no_box' => cameraCloudNoBox(lang),
        'unsigned' => cameraCloudUnsigned(lang),
        // `stale`: the setting changed meanwhile, read again and send again
        'stale' || 'invalid' => errorText(sFor(lang), e),
        _ => _isNotFound(e) ? cameraAtSurauOnly(lang) : e.message,
      };
      _notify();
      return false;
    }
    _apply(LiveCameraRecord.none);
    testPhase = CameraTestPhase.idle;
    testOutcome = null;
    _notify();
    return true;
  }

  @override
  void dispose() {
    _disposed = true;
    _pendingTimer?.cancel();
    _reread?.cancel();
    url.dispose();
    username.dispose();
    password.dispose();
    passwordFocus.dispose();
    super.dispose();
  }
}

/// `H264` and friends as people write them.
String cameraCodecLabel(String track) => switch (track) {
  'H264' => 'H.264',
  'H265' => 'H.265',
  'MPEG-4 Audio' => 'AAC',
  'G711' => 'G.711',
  _ => track,
};

const TextStyle _smallHint = TextStyle(fontSize: 14);

/// Name, address, login, audio line, test and the folded Lanjutan: the form of mockups 07 to 16.
/// The network control of the camera: the switch "Benarkan kawalan kamera", what the scan found, the power row and,
/// while the switch is on, the one-tap profile and the positions. Shared by the old Kamera luaran card and the
/// saved-source form (the controller's [CameraSourceController.sourceId] says which route it saves through).
///
/// The scan decides what is drawn: a camera nothing answered is a grey box and a switch that stays off; a camera that
/// answered shows only the actions it can do (a missing action is hidden, not greyed). A camera never scanned (an older
/// box) shows what it always showed.
class CameraControlSection extends StatelessWidget {
  const CameraControlSection({
    super.key,
    required this.controller,
    this.readOnly = false,
    this.now,
  });

  /// The clock used when [now] is not given; replaced by tests.
  @visibleForTesting
  static DateTime Function() clock = DateTime.now;

  final CameraSourceController controller;
  final bool readOnly;

  /// The clock the "Disemak" line compares with (tests).
  final DateTime? now;

  @override
  Widget build(BuildContext context) =>
      _controlSwitch(context, controller, readOnly);

  /// Lane X: the opt-in for network control of the camera. Off by default; the live screen shows its control row only
  /// while it is on. Drawn on a box connection only (the cloud does not relay it).
  Widget _controlSwitch(
    BuildContext context,
    CameraSourceController c,
    bool ro,
  ) {
    final s = sFor(appLangOf(context));
    final text = Theme.of(context).textTheme;
    final cap = c.record.control.capability;
    final enabled = c.record.control.enabled;
    final none = cap != null && !cap.supported;
    // a camera nothing answered cannot be switched on (it can still be switched off if it was left on)
    final canToggle =
        !ro && !c.controlBusy && !c.scanning && (enabled || !none);
    return Padding(
      padding: const EdgeInsets.fromLTRB(20, 8, 20, 8),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          SwitchListTile(
            key: const ValueKey('camera-control-switch'),
            contentPadding: EdgeInsets.zero,
            title: Text(s.liveCamCtlAllow, style: text.titleSmall),
            subtitle: Text(
              none ? s.liveCamCtlAllowNa : s.liveCamCtlAllowNote,
              style: _smallHint.copyWith(color: SurauColors.muted),
            ),
            value: enabled,
            onChanged: canToggle ? (v) => c.setControl(v) : null,
          ),
          if (c.scanning)
            _scanBox(context, s)
          else if (cap != null && !cap.supported)
            _noneBox(context, c, s, ro)
          else if (cap != null)
            ..._supported(context, c, cap, s, ro)
          else if (enabled)
            _profileFields(context, c, null, ro, false),
          if (c.controlNote != null)
            Padding(
              padding: const EdgeInsets.only(top: 6),
              child: Text(
                c.controlNote!,
                key: const ValueKey('camera-control-note'),
                style: text.bodySmall!.copyWith(color: SurauColors.muted),
              ),
            ),
          if (c.controlError != null)
            Text(
              c.controlError!,
              key: const ValueKey('camera-control-error'),
              style: text.bodySmall!.copyWith(color: SurauColors.danger),
            ),
        ],
      ),
    );
  }

  /// A rounded box with an icon (or spinner) and a title and a sentence, as the sketch draws them.
  Widget _box(
    BuildContext context, {
    required Key key,
    required Color color,
    required Widget lead,
    required String title,
    required String body,
    List<Widget> extra = const [],
    Border? border,
  }) {
    final text = Theme.of(context).textTheme;
    return Container(
      key: key,
      margin: const EdgeInsets.only(top: 8),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: color,
        borderRadius: BorderRadius.circular(SurauTheme.radiusControl),
        border: border,
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          lead,
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title, style: text.titleSmall),
                const SizedBox(height: 3),
                Text(
                  body,
                  style: _smallHint.copyWith(
                    color: SurauColors.muted,
                    height: 1.4,
                  ),
                ),
                ...extra,
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _scanBox(BuildContext context, S s) => _box(
    context,
    key: const ValueKey('camera-control-scanning'),
    color: SurauColors.paper,
    lead: const SizedBox(
      width: 22,
      height: 22,
      child: CircularProgressIndicator(strokeWidth: 3),
    ),
    title: s.liveCamCtlScanning,
    body: s.liveCamCtlScanningNote,
  );

  /// Nothing answered: a neutral grey box (not an error, the picture still works), the reassurance and "Semak semula".
  Widget _noneBox(
    BuildContext context,
    CameraSourceController c,
    S s,
    bool ro,
  ) {
    final cap = c.record.control.capability!;
    return _box(
      context,
      key: const ValueKey('camera-control-none'),
      color: SurauColors.paperDeep,
      lead: const Icon(
        Icons.link_off_rounded,
        size: 22,
        color: SurauColors.muted,
      ),
      // the camera refused the login: say so (the camera's own login words), not "cannot be controlled"
      title: cap.loginFailed
          ? cameraTestLogin(appLangOf(context))
          : s.liveCamCtlNoneTitle,
      body: cap.loginFailed
          ? '${cameraTestLoginDetail(appLangOf(context))} ${s.liveCamCtlLoginHint}'
          : s.liveCamCtlNoneNote,
      extra: [
        const SizedBox(height: 12),
        Align(
          alignment: AlignmentDirectional.centerStart,
          child: _recheck(context, c, s, ro, outlined: true),
        ),
        if (cap.checkedAt != null) _checkedLine(context, c, cap),
        if (c.liveBusy) _liveCheckNote(context, s),
      ],
    );
  }

  Widget _checkedLine(
    BuildContext context,
    CameraSourceController c,
    CameraControlCapability cap,
  ) => Padding(
    padding: const EdgeInsets.only(top: 8),
    child: Text(
      cameraCheckedLabel(appLangOf(context), cap.checkedAt!, now ?? clock()),
      key: const ValueKey('camera-control-checked'),
      style: _smallHint.copyWith(color: SurauColors.muted, fontSize: 13),
    ),
  );

  /// A small muted line under the status (the last check found nothing, or the camera refused the login).
  Widget _checkNote(String text, Key key) => Padding(
    padding: const EdgeInsets.only(top: 6),
    child: Text(
      text,
      key: key,
      style: _smallHint.copyWith(color: SurauColors.muted, fontSize: 13),
    ),
  );

  Widget _liveCheckNote(BuildContext context, S s) => Padding(
    padding: const EdgeInsets.only(top: 6),
    child: Text(
      s.liveCamCtlCheckNotDuringLive,
      key: const ValueKey('camera-control-live-note'),
      style: _smallHint.copyWith(color: SurauColors.muted, fontSize: 13),
    ),
  );

  /// "Semak semula": greyed while a live runs or a scan is on its way.
  Widget _recheck(
    BuildContext context,
    CameraSourceController c,
    S s,
    bool ro, {
    bool outlined = false,
  }) {
    final off = ro || c.scanning || c.liveBusy;
    final label = Text(s.liveCamCtlCheckAgain);
    const icon = Icon(Icons.refresh_rounded, size: 20);
    return outlined
        ? OutlinedButton.icon(
            key: const ValueKey('camera-control-recheck'),
            onPressed: off ? null : c.scan,
            icon: icon,
            label: label,
          )
        : TextButton.icon(
            key: const ValueKey('camera-control-recheck'),
            onPressed: off ? null : c.scan,
            icon: icon,
            label: label,
          );
  }

  /// The camera answered: status, model and protocol word, when it was checked, then (with the switch on) the rest.
  List<Widget> _supported(
    BuildContext context,
    CameraSourceController c,
    CameraControlCapability cap,
    S s,
    bool ro,
  ) {
    final text = Theme.of(context).textTheme;
    final lang = appLangOf(context);
    final enabled = c.record.control.enabled;
    final asleep = cap.power == 'standby';
    final chip = Container(
      key: const ValueKey('camera-control-protocol'),
      padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
      decoration: BoxDecoration(
        color: SurauColors.paperDeep,
        borderRadius: BorderRadius.circular(6),
      ),
      child: Directionality(
        textDirection: TextDirection.ltr,
        child: Text(
          cameraProtocolWord(cap.protocol!),
          style: const TextStyle(
            fontSize: 11.5,
            fontWeight: FontWeight.w600,
            letterSpacing: 0.4,
            color: SurauColors.muted,
          ),
        ),
      ),
    );
    return [
      Padding(
        padding: const EdgeInsets.only(top: 6),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Padding(
              padding: EdgeInsets.only(top: 1),
              child: Icon(
                Icons.check_circle_rounded,
                size: 22,
                color: SurauColors.success,
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                key: const ValueKey('camera-control-status'),
                children: [
                  Text(
                    s.liveCamCtlSupported,
                    style: text.titleSmall!.copyWith(
                      color: SurauColors.success,
                    ),
                  ),
                  Padding(
                    padding: const EdgeInsets.only(top: 2),
                    child: Wrap(
                      crossAxisAlignment: WrapCrossAlignment.center,
                      spacing: 8,
                      runSpacing: 4,
                      children: [
                        if (cap.model != null)
                          Text(
                            s.liveCamCtlModel(cap.model!),
                            key: const ValueKey('camera-control-model'),
                            style: _smallHint.copyWith(
                              color: SurauColors.muted,
                              fontSize: 13,
                            ),
                          ),
                        Text(
                          s.liveCamCtlVia,
                          style: _smallHint.copyWith(
                            color: SurauColors.muted,
                            fontSize: 13,
                          ),
                        ),
                        chip,
                      ],
                    ),
                  ),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      if (cap.checkedAt != null)
                        Flexible(
                          child: Text(
                            cameraCheckedLabel(
                              lang,
                              cap.checkedAt!,
                              now ?? clock(),
                            ),
                            key: const ValueKey('camera-control-checked'),
                            style: _smallHint.copyWith(
                              color: SurauColors.muted,
                              fontSize: 13,
                            ),
                          ),
                        )
                      else
                        const SizedBox.shrink(),
                      _recheck(context, c, s, ro),
                    ],
                  ),
                  if (!cap.reachable)
                    _checkNote(
                      s.liveCamCtlUnreachable,
                      const ValueKey('camera-control-unreachable'),
                    ),
                  if (cap.loginFailed)
                    _checkNote(
                      '${cameraTestLoginDetail(lang)} ${s.liveCamCtlLoginHint}',
                      const ValueKey('camera-control-login-failed'),
                    ),
                  if (c.liveBusy) _liveCheckNote(context, s),
                ],
              ),
            ),
          ],
        ),
      ),
      if (cap.protocol == 'onvif')
        Container(
          key: const ValueKey('camera-control-standard'),
          margin: const EdgeInsets.only(top: 8),
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
          decoration: BoxDecoration(
            color: SurauColors.tealSoft,
            borderRadius: BorderRadius.circular(SurauTheme.radiusControl),
          ),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Icon(
                Icons.info_outline_rounded,
                size: 20,
                color: SurauColors.teal,
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Text(
                  s.liveCamCtlStdNote,
                  style: _smallHint.copyWith(
                    color: SurauColors.text,
                    fontSize: 13.5,
                    height: 1.4,
                  ),
                ),
              ),
            ],
          ),
        ),
      if (enabled && cap.can('power')) ..._powerRows(context, c, cap, s, ro),
      if (enabled) _profileFields(context, c, cap, ro, asleep),
    ];
  }

  /// "Kuasa kamera": the state as a pill, "Rehatkan" (greyed while a live runs), or the soft gold box with "Hidupkan
  /// kamera" while the camera is on standby; then the switch that wakes it before a live starts.
  List<Widget> _powerRows(
    BuildContext context,
    CameraSourceController c,
    CameraControlCapability cap,
    S s,
    bool ro,
  ) {
    final text = Theme.of(context).textTheme;
    final busy = ro || c.actionBusy;
    final asleep = cap.power == 'standby';
    final standbyOff = busy || c.liveBusy;
    final divider = const Padding(
      padding: EdgeInsets.only(top: 14),
      child: Divider(height: 1, color: SurauColors.line),
    );
    return [
      divider,
      if (asleep)
        _box(
          context,
          key: const ValueKey('camera-control-asleep'),
          color: SurauColors.goldSoft,
          border: Border.all(color: SurauColors.gold),
          lead: const Icon(
            Icons.bedtime_outlined,
            size: 22,
            color: SurauColors.ink,
          ),
          title: s.liveCamCtlStandbyTitle,
          body: s.liveCamCtlStandbyNote,
          extra: [
            const SizedBox(height: 12),
            SizedBox(
              width: double.infinity,
              child: FilledButton.icon(
                key: const ValueKey('camera-control-wake-btn'),
                onPressed: busy ? null : () => c.setPower(true),
                icon: const Icon(Icons.power_settings_new_rounded, size: 22),
                label: Text(s.liveCamCtlTurnOnCamera),
              ),
            ),
          ],
        )
      else ...[
        Padding(
          padding: const EdgeInsets.only(top: 14),
          child: Row(
            key: const ValueKey('camera-control-power'),
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(s.liveCamCtlPowerTitle, style: text.titleSmall),
                    if (cap.power == 'on')
                      _pill(
                        s.liveCamCtlPowerOn,
                        SurauColors.successSoft,
                        SurauColors.success,
                      ),
                  ],
                ),
              ),
              if (cap.power == null)
                OutlinedButton(
                  key: const ValueKey('camera-control-on-btn'),
                  onPressed: busy ? null : () => c.setPower(true),
                  child: Text(s.liveCamCtlTurnOn),
                ),
              if (cap.power == null) const SizedBox(width: 8),
              OutlinedButton.icon(
                key: const ValueKey('camera-control-standby-btn'),
                onPressed: standbyOff ? null : () => c.setPower(false),
                icon: const Icon(Icons.bedtime_outlined, size: 20),
                label: Text(s.liveCamCtlToStandby),
              ),
            ],
          ),
        ),
        Padding(
          padding: const EdgeInsets.only(top: 8),
          child: Text(
            s.liveCamCtlPowerNote,
            style: _smallHint.copyWith(
              color: SurauColors.muted,
              fontSize: 13,
              height: 1.4,
            ),
          ),
        ),
        if (c.liveBusy)
          Padding(
            padding: const EdgeInsets.only(top: 4),
            child: Text(
              s.liveCamCtlStandbyNotDuringLive,
              key: const ValueKey('camera-control-standby-live'),
              style: _smallHint.copyWith(
                color: SurauColors.muted,
                fontSize: 13,
              ),
            ),
          ),
      ],
      if (c.sourceId == null)
        SwitchListTile(
          key: const ValueKey('camera-control-wake-switch'),
          contentPadding: EdgeInsets.zero,
          title: Text(s.liveCamCtlWakeOnLive, style: text.titleSmall),
          subtitle: Text(
            s.liveCamCtlWakeOnLiveNote,
            style: _smallHint.copyWith(color: SurauColors.muted, fontSize: 13),
          ),
          value: c.record.control.wakeOnLive,
          onChanged: ro || c.controlBusy ? null : (v) => c.setWakeOnLive(v),
        ),
      const Divider(height: 1, color: SurauColors.line),
    ];
  }

  Widget _pill(String label, Color bg, Color fg) => Container(
    key: const ValueKey('camera-control-power-pill'),
    margin: const EdgeInsets.only(top: 3),
    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
    decoration: BoxDecoration(
      color: bg,
      borderRadius: BorderRadius.circular(999),
    ),
    child: Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          width: 8,
          height: 8,
          decoration: BoxDecoration(color: fg, shape: BoxShape.circle),
        ),
        const SizedBox(width: 6),
        Text(
          label,
          style: TextStyle(
            fontSize: 13,
            fontWeight: FontWeight.w600,
            color: fg,
          ),
        ),
      ],
    ),
  );

  /// The one-tap profile ("Terapkan tetapan kamera"): Kedudukan, Fokus, Jejak automatik, Kecerahan, and whether the box
  /// sends it when a live starts. Each change is saved on the box at once. With a scan ([cap] not null) only what the
  /// camera can do is drawn, Kedudukan has one segment per usable position, and "Kembali ke asal" sits by its title;
  /// [asleep] greys the controls (the two switches stay, they are settings, not commands).
  Widget _profileFields(
    BuildContext context,
    CameraSourceController c,
    CameraControlCapability? cap,
    bool ro,
    bool asleep,
  ) {
    final s = sFor(appLangOf(context));
    final text = Theme.of(context).textTheme;
    final p = c.record.control.profile;
    final settingOff = ro || c.controlBusy;
    final off = settingOff || asleep;
    bool has(String a) => cap == null || cap.can(a);
    final presets = cap == null ? 3 : cap.presetCount;
    Widget seg<T>(
      String key,
      T value,
      Map<T, String> labels,
      void Function(T) pick,
    ) => SizedBox(
      width: double.infinity,
      child: SegmentedButton<T>(
        key: ValueKey(key),
        showSelectedIcon: false,
        emptySelectionAllowed: true,
        segments: [
          for (final e in labels.entries)
            ButtonSegment<T>(
              value: e.key,
              label: FittedBox(
                fit: BoxFit.scaleDown,
                child: Text(e.value, maxLines: 1),
              ),
            ),
        ],
        selected: labels.containsKey(value) ? {value} : <T>{},
        onSelectionChanged: off
            ? null
            : (v) {
                if (v.isNotEmpty) pick(v.first);
              },
      ),
    );
    Widget title(String t, {Widget? trailing}) => Padding(
      padding: const EdgeInsets.only(top: 12, bottom: 6),
      child: Row(
        children: [
          Expanded(child: Text(t, style: text.titleSmall)),
          ?trailing,
        ],
      ),
    );
    final ev = p.exposureEv;
    final home = cap != null && cap.can('reset')
        ? TextButton.icon(
            key: const ValueKey('camera-control-home'),
            onPressed: off || c.actionBusy ? null : c.goHome,
            icon: const Icon(Icons.home_outlined, size: 20),
            label: Text(s.liveCamCtlBackHome),
          )
        : null;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      key: const ValueKey('camera-profile'),
      children: [
        if (has('preset') && presets > 0 || home != null)
          title(s.liveCamCtlPosition, trailing: home),
        if (has('preset') && presets > 0)
          seg<int>('camera-profile-preset', p.preset, {
            for (var i = 1; i <= presets; i++) i: '$i',
          }, (v) => c.setProfile(p.copyWith(preset: v))),
        if (has('focus')) ...[
          title(s.liveCamCtlFocus),
          seg<String>('camera-profile-focus', p.focus, {
            'continuous': s.liveCamCtlFocusContinuous,
            'single': s.liveCamCtlFocusSingle,
            'manual': s.liveCamCtlFocusManual,
          }, (v) => c.setProfile(p.copyWith(focus: v))),
        ],
        if (has('tracking')) ...[
          title(s.liveCamCtlTracking),
          seg<String>('camera-profile-tracking', p.tracking, {
            'off': s.liveCamCtlTrackingOff,
            'human': s.liveCamCtlTrackingHuman,
          }, (v) => c.setProfile(p.copyWith(tracking: v))),
        ],
        if (has('exposure')) ...[
          title(s.liveCamCtlBrightness),
          Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              IconButton.outlined(
                key: const ValueKey('camera-profile-darker'),
                tooltip: s.liveCamCtlBrightnessDown,
                onPressed: off || ev <= -3
                    ? null
                    : () => c.setProfile(p.copyWith(exposureEv: ev - 0.5)),
                icon: const Icon(Icons.remove_rounded),
              ),
              SizedBox(
                width: 72,
                child: Text(
                  '${ev > 0 ? '+' : ''}${ev.toStringAsFixed(1)}',
                  key: const ValueKey('camera-profile-ev'),
                  textAlign: TextAlign.center,
                  style: text.titleMedium,
                ),
              ),
              IconButton.outlined(
                key: const ValueKey('camera-profile-brighter'),
                tooltip: s.liveCamCtlBrightnessUp,
                onPressed: off || ev >= 3
                    ? null
                    : () => c.setProfile(p.copyWith(exposureEv: ev + 0.5)),
                icon: const Icon(Icons.add_rounded),
              ),
            ],
          ),
        ],
        SwitchListTile(
          key: const ValueKey('camera-profile-on-live'),
          contentPadding: EdgeInsets.zero,
          title: Text(s.liveCamCtlApplyOnLive, style: text.titleSmall),
          value: c.record.control.applyOnLive,
          onChanged: settingOff ? null : (v) => c.setApplyOnLive(v),
        ),
      ],
    );
  }
}

/// The sheet of "Cari kamera di rangkaian": the list (name + IP), the empty state with advice, then the login of the
/// chosen camera. It closes itself once the address is filled in.
class CameraDiscoverySheet extends StatefulWidget {
  const CameraDiscoverySheet({
    super.key,
    required this.controller,
    required this.fill,
  });

  final CameraSourceController controller;
  final bool fill;

  @override
  State<CameraDiscoverySheet> createState() => CameraDiscoverySheetState();
}

class CameraDiscoverySheetState extends State<CameraDiscoverySheet> {
  DiscoveredCamera? _picked;
  final TextEditingController _user = TextEditingController();
  final TextEditingController _pass = TextEditingController();
  bool _show = false;

  @override
  void dispose() {
    _user.dispose();
    _pass.dispose();
    super.dispose();
  }

  void _pick(DiscoveredCamera cam) {
    if (!widget.fill) {
      widget.controller.fillAddressOnly(cam);
      Navigator.of(context).pop();
      return;
    }
    widget.controller.fillError = null;
    setState(() => _picked = cam);
  }

  Future<void> _submit() async {
    final cam = _picked;
    if (cam == null) return;
    final err = await widget.controller.fillFrom(
      cam,
      _user.text.trim(),
      _pass.text,
    );
    // The password box is emptied whatever the answer: the login is not kept here.
    _pass.clear();
    if (err == null && mounted) Navigator.of(context).pop();
  }

  @override
  Widget build(BuildContext context) {
    final pad = MediaQuery.of(context).viewInsets.bottom;
    return SafeArea(
      child: Padding(
        padding: EdgeInsets.fromLTRB(20, 0, 20, 16 + pad),
        child: ListenableBuilder(
          listenable: widget.controller,
          builder: (context, _) => SingleChildScrollView(
            child: _picked == null ? _list(context) : _login(context, _picked!),
          ),
        ),
      ),
    );
  }

  Widget _list(BuildContext context) {
    final lang = appLangOf(context);
    final c = widget.controller;
    final text = Theme.of(context).textTheme;
    final help = text.bodySmall!.copyWith(color: SurauColors.muted);
    final list = c.found;
    return Column(
      key: const ValueKey('camera-discover-sheet'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: [
        Text(cameraDiscoverTitle(lang), style: text.titleMedium),
        const SizedBox(height: 12),
        if (c.discovering) ...[
          const LinearProgressIndicator(minHeight: 2),
          const SizedBox(height: 10),
          Text(
            cameraDiscoverSearching(lang),
            key: const ValueKey('camera-discover-searching'),
            style: help,
          ),
        ] else if (c.discoverError != null)
          _Line(c.discoverError!, bad: true)
        else if (list != null && list.isEmpty) ...[
          Text(
            cameraDiscoverNone(lang),
            key: const ValueKey('camera-discover-empty'),
            style: text.titleSmall,
          ),
          const SizedBox(height: 6),
          Text(cameraDiscoverNoneHelp(lang), style: help),
        ] else if (list != null) ...[
          Text(cameraDiscoverHelp(lang), style: help),
          const SizedBox(height: 8),
          for (final cam in list)
            ListTile(
              key: ValueKey('camera-discover-item-${cam.ip}'),
              contentPadding: EdgeInsets.zero,
              minVerticalPadding: 8,
              leading: const Icon(Icons.videocam_outlined),
              title: Text(
                cam.name.isEmpty ? cameraDiscoverNoName(lang) : cam.name,
              ),
              subtitle: Text(cam.ip),
              trailing: const Icon(Icons.chevron_right_rounded),
              onTap: () => _pick(cam),
            ),
        ],
        const SizedBox(height: 12),
        Row(
          children: [
            OutlinedButton(
              key: const ValueKey('camera-discover-again'),
              onPressed: c.discovering ? null : c.discover,
              child: Text(cameraDiscoverAgain(lang)),
            ),
            const Spacer(),
            TextButton(
              key: const ValueKey('camera-discover-close'),
              onPressed: () => Navigator.of(context).pop(),
              child: Text(cameraDiscoverClose(lang)),
            ),
          ],
        ),
      ],
    );
  }

  Widget _login(BuildContext context, DiscoveredCamera cam) {
    final lang = appLangOf(context);
    final c = widget.controller;
    final text = Theme.of(context).textTheme;
    final help = text.bodySmall!.copyWith(color: SurauColors.muted);
    return Column(
      key: const ValueKey('camera-login-sheet'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: [
        Text(cameraLoginTitle(lang), style: text.titleMedium),
        const SizedBox(height: 4),
        Text(
          '${cam.name.isEmpty ? cameraDiscoverNoName(lang) : cam.name} · ${cam.ip}',
          style: help,
        ),
        const SizedBox(height: 12),
        Text(cameraLoginHelp(lang), style: help),
        const SizedBox(height: 12),
        Text(cameraUserLabel(lang), style: text.titleSmall),
        const SizedBox(height: 8),
        TextField(
          key: const ValueKey('camera-login-user'),
          controller: _user,
          enabled: !c.filling,
          autocorrect: false,
          enableSuggestions: false,
          autofillHints: const [],
        ),
        const SizedBox(height: 12),
        Text(cameraPassLabel(lang), style: text.titleSmall),
        const SizedBox(height: 8),
        TextField(
          key: const ValueKey('camera-login-pass'),
          controller: _pass,
          enabled: !c.filling,
          obscureText: !_show,
          autocorrect: false,
          enableSuggestions: false,
          autofillHints: const [],
          decoration: InputDecoration(
            suffixIcon: IconButton(
              key: const ValueKey('camera-login-toggle'),
              tooltip: _show ? cameraPassHide(lang) : cameraPassShow(lang),
              onPressed: () => setState(() => _show = !_show),
              icon: Icon(
                _show ? Icons.visibility_off_rounded : Icons.visibility_rounded,
              ),
            ),
          ),
        ),
        if (c.fillError != null) ...[
          const SizedBox(height: 12),
          Container(
            key: const ValueKey('camera-login-error'),
            child: _Line(c.fillError!, bad: true),
          ),
        ],
        if (c.filling) ...[
          const SizedBox(height: 12),
          const LinearProgressIndicator(minHeight: 2),
          const SizedBox(height: 6),
          Text(cameraLoginFilling(lang), style: help),
        ],
        const SizedBox(height: 16),
        Row(
          children: [
            TextButton(
              key: const ValueKey('camera-login-back'),
              onPressed: c.filling
                  ? null
                  : () => setState(() => _picked = null),
              child: Text(cameraLoginBack(lang)),
            ),
            const Spacer(),
            FilledButton(
              key: const ValueKey('camera-login-fill'),
              onPressed: c.filling ? null : _submit,
              child: Text(cameraLoginFill(lang)),
            ),
          ],
        ),
      ],
    );
  }
}

/// A line under the card: the network notice (info) or a refusal (bad).
class _Line extends StatelessWidget {
  const _Line(this.message, {required this.bad});

  final String message;
  final bool bad;

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    return Container(
      padding: const EdgeInsets.fromLTRB(14, 12, 14, 12),
      decoration: BoxDecoration(
        color: bad ? SurauColors.dangerSoft : SurauColors.tealSoft,
        borderRadius: BorderRadius.circular(SurauTheme.radiusControl),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(
            bad ? Icons.error_outline_rounded : Icons.info_outline_rounded,
            size: 20,
            color: bad ? SurauColors.danger : SurauColors.teal,
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              message,
              style: text.bodyMedium!.copyWith(
                color: bad ? SurauColors.dangerInk : SurauColors.glass,
              ),
            ),
          ),
        ],
      ),
    );
  }
}
