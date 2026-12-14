// The external camera on the box (plan 4.2, 4.3) and the audio mix of a
// running live (4.2): the typed face of `/api/live/camera*` and
// `/api/live/audio`.
//
// The camera login never comes back whole: `GET /api/live/camera` answers
// the address with the password as dots plus `hasPassword`. Only
// [BoxGatewayLiveCamera.liveCameraSource] (`live:control`) returns the full
// address, for the phone that pulls the camera itself; it is held in
// memory by the caller and never written down here.

import '../../box/box_client.dart' show BoxError;
import '../../sync/camera_relay_seal.dart';
import 'box_gateway.dart';

/// The last "Uji sambungan" of the box, stored with the record.
class CameraTestOutcome {
  const CameraTestOutcome({
    required this.code,
    required this.ok,
    required this.hasAudio,
    required this.codecs,
    required this.transport,
    this.message,
    this.at,
    this.reason,
  });

  factory CameraTestOutcome.fromJson(Map<String, dynamic> j) => CameraTestOutcome(
    code: j['code'] is String ? j['code'] as String : 'unavailable',
    ok: j['ok'] == true,
    hasAudio: j['hasAudio'] is bool ? j['hasAudio'] as bool : null,
    codecs: [
      if (j['codecs'] is List)
        for (final c in j['codecs'] as List)
          if (c is String) c,
    ],
    transport: j['transport'] is String ? j['transport'] as String : null,
    message: j['message'] is String ? j['message'] as String : null,
    at: j['at'] is String ? j['at'] as String : null,
    reason: j['reason'] is String ? j['reason'] as String : null,
  );

  /// `ok`, `unreachable`, `login`, `path`, `codec`, `busy`, `not_configured`, `bad_address` or `unavailable`.
  final String code;

  /// Only with `bad_address`: the rule the address broke (`not_rtsp`, `not_ipv4`, ...); null from an older box.
  final String? reason;
  final bool ok;

  /// Null when the camera was not reached.
  final bool? hasAudio;

  /// MediaMTX track names seen: `H264`, `H265`, `MPEG-4 Audio`, `G711`.
  final List<String> codecs;

  /// `tcp` or `udp`: the one that delivered the picture.
  final String? transport;

  /// The box's own fixed wording of the result (BM).
  final String? message;
  final String? at;
}

/// Where a camera change sent through the cloud is sealed to: the box, its public key and the number the change takes.
class CameraRelayTarget {
  const CameraRelayTarget({required this.boxId, required this.key, required this.seq});

  static CameraRelayTarget? fromJson(Object? j) {
    if (j is! Map) return null;
    final key = j['key'];
    final seq = j['seq'];
    if (j['boxId'] is! String || key is! Map || seq is! int) return null;
    return CameraRelayTarget(boxId: j['boxId'] as String, key: key.cast<String, dynamic>(), seq: seq);
  }

  final String boxId;
  final Map<String, dynamic> key;
  final int seq;
}

/// The one-tap camera profile kept on the box (Lane X part 2): [preset] 1 to 3, [focus] `continuous`, `single` or
/// `manual`, [tracking] `off` or `human`, [exposureEv] -3.0 to +3.0 in steps of 0.5.
class LiveCameraProfile {
  const LiveCameraProfile({this.preset = 1, this.focus = 'continuous', this.tracking = 'off', this.exposureEv = 0});

  factory LiveCameraProfile.fromJson(Object? j) {
    if (j is! Map) return const LiveCameraProfile();
    final p = j['preset'];
    final f = j['focus'];
    final t = j['tracking'];
    final e = j['exposureEv'];
    return LiveCameraProfile(
      preset: p is int && p >= 1 && p <= 3 ? p : 1,
      focus: f == 'single' || f == 'manual' ? f as String : 'continuous',
      tracking: t == 'human' ? 'human' : 'off',
      exposureEv: e is num && e >= -3 && e <= 3 ? (e * 2).round() / 2 : 0,
    );
  }

  final int preset;
  final String focus;
  final String tracking;
  final double exposureEv;

  LiveCameraProfile copyWith({int? preset, String? focus, String? tracking, double? exposureEv}) => LiveCameraProfile(
    preset: preset ?? this.preset,
    focus: focus ?? this.focus,
    tracking: tracking ?? this.tracking,
    exposureEv: exposureEv ?? this.exposureEv,
  );

  Map<String, Object?> toJson() => {'preset': preset, 'focus': focus, 'tracking': tracking, 'exposureEv': exposureEv};

  @override
  bool operator ==(Object other) =>
      other is LiveCameraProfile &&
      other.preset == preset &&
      other.focus == focus &&
      other.tracking == tracking &&
      other.exposureEv == exposureEv;

  @override
  int get hashCode => Object.hash(preset, focus, tracking, exposureEv);
}

/// The protocols and actions the box's scan can name (build 2). A word the app does not know is ignored, never shown.
const List<String> cameraControlProtocols = ['http', 'osc', 'visca', 'onvif'];
const List<String> cameraControlActions = ['preset', 'reset', 'tracking', 'focus', 'exposure', 'power'];

/// What the box's scan found out about the saved camera (`POST .../control/scan`, and kept with the control setting).
/// [protocol] is the one the box chose (null = nothing answered, the camera cannot be controlled from MAXCOM);
/// [actions] what that protocol can do on this camera; [presets] how many positions are usable (0 to 3);
/// [power] the last known state when the protocol can tell; [model] a short text from the camera's own answer.
/// [reachable] is false when the last check found nothing and the box kept the earlier result; [loginFailed] when the
/// camera refused the login during the check (the address or login needs a look, the camera is not "unsupported").
class CameraControlCapability {
  const CameraControlCapability({
    this.protocol,
    this.found = const [],
    this.actions = const {},
    this.presets = 0,
    this.power,
    this.model,
    this.checkedAt,
    this.reachable = true,
    this.loginFailed = false,
  });

  /// Reads the box's answer defensively: an unknown protocol or action word is dropped, a number is clamped, a model
  /// that is only digits (an id, not a name) or not printable is dropped. Anything that is not a map is null.
  static CameraControlCapability? fromJson(Object? j) {
    if (j is! Map) return null;
    final p = j['protocol'];
    final found = <String>[
      if (j['found'] is List)
        for (final x in j['found'] as List)
          if (x is String && cameraControlProtocols.contains(x)) x,
    ];
    final acts = <String>{
      if (j['actions'] is List)
        for (final x in j['actions'] as List)
          if (x is String && cameraControlActions.contains(x)) x,
    };
    final n = j['presets'];
    final pw = j['power'];
    return CameraControlCapability(
      protocol: p is String && cameraControlProtocols.contains(p) ? p : null,
      found: found.toSet().toList(),
      actions: acts,
      presets: n is num ? n.toInt().clamp(0, 3) : 0,
      power: pw == 'on' || pw == 'standby' ? pw as String : null,
      model: _cleanModel(j['model']),
      checkedAt: j['checkedAt'] is String ? DateTime.tryParse(j['checkedAt'] as String)?.toLocal() : null,
      reachable: j['reachable'] != false,
      loginFailed: j['loginFailed'] == true,
    );
  }

  /// A model line only when it is a name: printable, 1 to 40 characters, not just digits.
  static String? _cleanModel(Object? v) {
    if (v is! String) return null;
    final t = v.trim();
    if (t.isEmpty || t.length > 40 || RegExp(r'^\d+$').hasMatch(t)) return null;
    // a VISCA answer gives ids, not a name ("VISCA 0001-0510"): hidden like a bare number
    if (RegExp(r'^VISCA [0-9A-Fa-f -]+$').hasMatch(t)) return null;
    if (RegExp(r'[\u0000-\u001f\u007f]').hasMatch(t)) return null;
    return t;
  }

  final String? protocol;
  final List<String> found;
  final Set<String> actions;
  final int presets;
  final String? power;
  final String? model;
  final DateTime? checkedAt;
  final bool reachable;
  final bool loginFailed;

  /// The camera answered on some protocol: control can be switched on.
  bool get supported => protocol != null;
  bool can(String action) => supported && actions.contains(action);

  /// Positions that can be chosen (1 to [presets]); none without the `preset` action.
  int get presetCount => can('preset') ? presets : 0;

  CameraControlCapability withPower(String? p) => CameraControlCapability(
    protocol: protocol,
    found: found,
    actions: actions,
    presets: presets,
    power: p,
    model: model,
    checkedAt: checkedAt,
    reachable: reachable,
    loginFailed: loginFailed,
  );
}

/// The answer of a scan: what the box KEPT with the camera (a check that found nothing keeps an earlier good result)
/// and whether control is on after it, so the card shows exactly what the box holds. [enabled] is null when the box
/// did not say.
class CameraScanResult {
  const CameraScanResult({required this.capability, this.enabled});

  factory CameraScanResult.fromJson(Map<String, dynamic> j) => CameraScanResult(
    capability: CameraControlCapability.fromJson(j['capability']) ?? const CameraControlCapability(),
    enabled: j['enabled'] is bool ? j['enabled'] as bool : null,
  );

  final CameraControlCapability capability;
  final bool? enabled;
}

String? _powerWord(Object? v) => v == 'on' || v == 'standby' ? v as String : null;

/// The opt-in for network control of the camera (Lane X), kept with the camera record on the box. Off by default;
/// [protocol] is the one the box chose from its scan (the app never sends one). An older box says nothing: off, and
/// [capability] is null (never scanned).
class LiveCameraControl {
  const LiveCameraControl({
    this.enabled = false,
    this.protocol = 'http',
    this.profile = const LiveCameraProfile(),
    this.applyOnLive = false,
    this.capability,
    this.wakeOnLive = false,
  });

  factory LiveCameraControl.fromJson(Object? j) => j is Map
      ? LiveCameraControl(
          enabled: j['enabled'] == true,
          protocol: j['protocol'] == 'visca'
              ? 'visca'
              : j['protocol'] == 'osc'
              ? 'osc'
              : j['protocol'] == 'onvif'
              ? 'onvif'
              : 'http',
          profile: LiveCameraProfile.fromJson(j['profile']),
          applyOnLive: j['applyOnLive'] == true,
          capability: CameraControlCapability.fromJson(j['capability']),
          wakeOnLive: j['wakeOnLive'] == true,
        )
      : const LiveCameraControl();

  final bool enabled;
  final String protocol;
  final LiveCameraProfile profile;

  /// Send the profile once when a live that uses this camera starts.
  final bool applyOnLive;

  /// The last scan of the camera; null = never scanned (an older box, or a camera saved before build 2).
  final CameraControlCapability? capability;

  /// Wake the camera from standby before a live that uses it starts.
  final bool wakeOnLive;

  /// The exposure compensation: from the scan when there is one, else every method but VISCA has it.
  bool get hasBrightness => capability != null && capability!.supported ? capability!.actions.contains('exposure') : protocol != 'visca';

  LiveCameraControl copyWith({
    bool? enabled,
    LiveCameraProfile? profile,
    bool? applyOnLive,
    CameraControlCapability? capability,
    bool? wakeOnLive,
  }) => LiveCameraControl(
    enabled: enabled ?? this.enabled,
    protocol: capability?.protocol ?? protocol,
    profile: profile ?? this.profile,
    applyOnLive: applyOnLive ?? this.applyOnLive,
    capability: capability ?? this.capability,
    wakeOnLive: wakeOnLive ?? this.wakeOnLive,
  );
}

/// What `POST /api/live/camera/control` answers: `sent` = the message left the box, `confirmed` = the camera answered.
/// [steps] is only there for the profile: each step (`preset`, `focus`, `tracking`, `exposure`) with its own answer.
class CameraControlOutcome {
  const CameraControlOutcome({required this.sent, required this.confirmed, this.steps = const []});

  factory CameraControlOutcome.fromJson(Map<String, dynamic> j) => CameraControlOutcome(
    sent: j['sent'] == true,
    confirmed: j['confirmed'] == true,
    steps: [
      if (j['steps'] is List)
        for (final x in j['steps'] as List)
          if (x is Map) (step: '${x['step']}', sent: x['sent'] == true, confirmed: x['confirmed'] == true),
    ],
  );

  final bool sent;
  final bool confirmed;
  final List<({String step, bool sent, bool confirmed})> steps;
}

/// What `GET /api/live/camera` and `PUT /api/live/camera` answer: masked.
///
/// Over the cloud the answer also says whether a change sent from here still waits for the box ([pending]), why the
/// box refused the last one ([failure], a short code) and who to seal the next one to ([relay]).
class LiveCameraRecord {
  const LiveCameraRecord({
    required this.configured,
    required this.url,
    required this.username,
    required this.hasPassword,
    required this.lastTest,
    this.pending = false,
    this.failure,
    this.relay,
    this.passwordNeeded = false,
    this.control = const LiveCameraControl(),
  });

  factory LiveCameraRecord.fromJson(Map<String, dynamic> j) => LiveCameraRecord(
    configured: j['configured'] == true,
    url: j['url'] is String ? j['url'] as String : '',
    username: j['username'] is String ? j['username'] as String : null,
    hasPassword: j['hasPassword'] == true,
    lastTest: j['lastTest'] is Map ? CameraTestOutcome.fromJson((j['lastTest'] as Map).cast<String, dynamic>()) : null,
    pending: j['pending'] == true,
    failure: j['failure'] is String ? j['failure'] as String : null,
    relay: CameraRelayTarget.fromJson(j['relay']),
    passwordNeeded: j['passwordNeeded'] == true,
    control: LiveCameraControl.fromJson(j['control']),
  );

  static const LiveCameraRecord none = LiveCameraRecord(
    configured: false,
    url: '',
    username: null,
    hasPassword: false,
    lastTest: null,
  );

  final bool configured;

  /// The address with the password replaced by dots.
  final String url;
  final String? username;
  final bool hasPassword;
  final CameraTestOutcome? lastTest;

  /// Cloud only: a change sent from here waits for the box (it applies it on its next check).
  final bool pending;

  /// Cloud only: the box refused the last change; `bad_address`, `bad_login`, `password_again`, `unreadable` or `error`.
  final String? failure;

  /// Cloud only: what the next change is sealed to; null when no box is linked to the cloud.
  final CameraRelayTarget? relay;

  /// The camera came back from the cloud backup, which never holds the password: it must be typed again here.
  final bool passwordNeeded;

  /// Lane X: the control opt-in (off when the box says nothing).
  final LiveCameraControl control;

  /// The same record with another control opt-in (the form keeps what was typed).
  LiveCameraRecord withControl(LiveCameraControl c) => LiveCameraRecord(
    configured: configured,
    url: url,
    username: username,
    hasPassword: hasPassword,
    lastTest: lastTest,
    pending: pending,
    failure: failure,
    relay: relay,
    passwordNeeded: passwordNeeded,
    control: c,
  );

  LiveCameraRecord withTest(CameraTestOutcome? t) => LiveCameraRecord(
    configured: configured,
    url: url,
    username: username,
    hasPassword: hasPassword,
    lastTest: t,
    pending: pending,
    failure: failure,
    relay: relay,
    passwordNeeded: passwordNeeded,
    control: control,
  );
}

/// One camera that answered the ONVIF probe (task O1): the name from its own scopes and its address.
class DiscoveredCamera {
  const DiscoveredCamera({required this.name, required this.ip});

  final String name;
  final String ip;
}

/// One entry of the audio mix: on or off, and a volume 0 to 100 in steps of 5.
class AudioSourceMix {
  const AudioSourceMix({required this.enabled, required this.volume});

  final bool enabled;
  final int volume;

  Map<String, Object?> toJson() => {'enabled': enabled, 'volume': volume};
}

/// `LiveAudioMix` of core: one entry per source.
class LiveAudioMix {
  const LiveAudioMix({required this.camera, required this.deviceMic, required this.boxInput});

  final AudioSourceMix camera;
  final AudioSourceMix deviceMic;
  final AudioSourceMix boxInput;

  Map<String, Object?> toJson() => {
    'camera': camera.toJson(),
    'deviceMic': deviceMic.toJson(),
    'boxInput': boxInput.toJson(),
  };
}

/// The camera and mix calls of the box. Every call is live-only (never
/// queued): the box answers, or the usual [BoxUnreachable] reaches the caller.
extension BoxGatewayLiveCamera on BoxGateway {
  static const String liveCameraPath = '/api/live/camera';
  static const String liveCameraTestPath = '/api/live/camera/test';
  static const String liveCameraSourcePath = '/api/live/camera/source';
  static const String liveCameraDiscoverPath = '/api/live/camera/discover';
  static const String liveCameraFillPath = '/api/live/camera/discover/fill';
  static const String liveAudioPath = '/api/live/audio';
  static const String liveCameraReleasePath = '/api/live/camera/release';
  static const String liveCameraControlPath = '/api/live/camera/control';

  /// `PUT /api/live/camera/control` (`live:settings`): switches the control opt-in of the saved camera. The answer is
  /// the masked record. A box without a saved camera answers 404; 409 `control_unsupported` when the scan found nothing
  /// that answers. The protocol is never sent: the box keeps the one its scan chose.
  /// Every field is optional; only the ones given are sent (the box keeps the rest).
  Future<LiveCameraRecord> setLiveCameraControl({
    bool? enabled,
    LiveCameraProfile? profile,
    bool? applyOnLive,
    bool? wakeOnLive,
  }) async {
    final out = await put(liveCameraControlPath, {
      'enabled': ?enabled,
      if (profile != null) 'profile': profile.toJson(),
      'applyOnLive': ?applyOnLive,
      'wakeOnLive': ?wakeOnLive,
    });
    return LiveCameraRecord.fromJson(out);
  }

  /// `POST /api/live/camera/control/scan` (`live:settings`): asks the saved camera what it can do (read only, a few
  /// seconds). 409 `live_running` during a live, 404 `no_camera` when nothing is saved. The box keeps the answer.
  Future<CameraScanResult> scanLiveCamera() async => CameraScanResult.fromJson(await post('$liveCameraControlPath/scan', const <String, Object?>{}));

  /// `GET /api/live/camera/control/power` (`live:control`): the power state alone ('on', 'standby', or null when the
  /// camera did not say). One question to the camera, no check and no login: used to read the state again after a
  /// power command.
  Future<String?> liveCameraPower() async => _powerWord((await getFresh('$liveCameraControlPath/power'))['power']);

  /// `POST /api/live/camera/control` (`live:control`): one fixed action to the camera: [exposure] (EV, -3.0 to 3.0),
  /// [preset] (1 to 3), [resetPosition], [aiTracking], [power] (on or standby), or [applyProfile] (the box sends the
  /// profile it saved: preset, focus, tracking, brightness). The box answers `sent` and `confirmed`; it never refuses
  /// because the camera was silent. 404 `control_off` while the opt-in is off, 400 `not_supported` for an action the
  /// camera cannot do, `too_many` after ten a minute.
  Future<CameraControlOutcome> controlLiveCamera({
    double? exposure,
    int? preset,
    bool resetPosition = false,
    bool? aiTracking,
    bool applyProfile = false,
    bool? power,
  }) async {
    final action = applyProfile
        ? 'applyProfile'
        : exposure != null
        ? 'exposure'
        : preset != null
        ? 'preset'
        : resetPosition
        ? 'resetPosition'
        : power != null
        ? 'power'
        : 'aiTracking';
    final body = <String, Object?>{'action': action, 'ev': ?exposure, 'preset': ?preset, 'on': ?(power ?? aiTracking)};
    return CameraControlOutcome.fromJson(await post(liveCameraControlPath, body));
  }

  /// `GET /api/live/camera` (`live:settings`): the masked record.
  Future<LiveCameraRecord> liveCamera() async => LiveCameraRecord.fromJson(await getFresh(liveCameraPath));

  /// `PUT /api/live/camera`. [password] left null keeps the stored one; an address that still holds the dots keeps it
  /// too. The answer is the masked record: the password is not in it.
  Future<LiveCameraRecord> saveLiveCamera({required String url, String? username, String? password}) async {
    final out = await put(liveCameraPath, {
      'url': url,
      'username': ?username,
      'password': ?password,
    });
    return LiveCameraRecord.fromJson(out);
  }

  /// `PUT /api/live/camera` over the cloud: the address and login are sealed to the BOX's key here, so the cloud only
  /// relays a value it cannot open; inside the seal the change is signed by this phone ([relaySigner]). [url] may hold the dots in place of the password and [password] left null keeps the
  /// stored one (the box decides, as on its own form). The answer is the masked record with `pending: true` until the
  /// box has applied it. A 409 `stale` means another change got in first: read again ([liveCamera]) and send again.
  Future<LiveCameraRecord> saveLiveCameraViaCloud({
    required CameraRelayTarget relay,
    required String url,
    String? username,
    String? password,
  }) async {
    // the box applies only a change signed by an enrolled phone of its surau: without the key nothing is sent
    final signer = relaySigner;
    if (signer == null) throw const BoxError(403, BoxError.genericMessage, code: 'unsigned');
    final sealed = await sealCameraChange(
      boxPublicJwk: relay.key,
      boxId: relay.boxId,
      seq: relay.seq,
      fields: {'op': 'put', 'url': url, 'username': ?username, 'password': ?password},
      signer: signer,
    );
    final out = await put(liveCameraPath, {'boxId': relay.boxId, 'seq': relay.seq, 'sealed': sealed});
    return LiveCameraRecord.fromJson(out);
  }

  /// `DELETE /api/live/camera`: "Padam tetapan kamera" on the box's own network.
  Future<void> clearLiveCamera() => delete(liveCameraPath);

  /// `DELETE /api/live/camera` over the cloud: the clear is sealed to the BOX's key and signed by this phone like a
  /// save, so the box clears only what a phone of its surau asked for. The body is `{boxId, seq, sealed}`; with no
  /// device key a [BoxError] `unsigned` is thrown and nothing is sent. A 409 `stale`: read again and send again.
  Future<void> clearLiveCameraViaCloud({required CameraRelayTarget relay}) async {
    final signer = relaySigner;
    if (signer == null) throw const BoxError(403, BoxError.genericMessage, code: 'unsigned');
    final sealed = await sealCameraChange(
      boxPublicJwk: relay.key,
      boxId: relay.boxId,
      seq: relay.seq,
      fields: const {'op': 'delete'},
      signer: signer,
    );
    await delete(liveCameraPath, body: {'boxId': relay.boxId, 'seq': relay.seq, 'sealed': sealed});
  }

  /// `POST /api/live/camera/test` (`live:settings`): the box tries the saved address. [transport] is `auto`, `tcp`
  /// or `udp`; null lets the box use the setting. Refused with a [BoxError] `live_busy` while a live runs and
  /// `too_many` after six a minute.
  Future<CameraTestOutcome> testLiveCamera({String? transport}) async =>
      CameraTestOutcome.fromJson(await post(liveCameraTestPath, {'transport': ?transport}));

  /// `POST /api/live/camera/discover` (`live:settings`): the box probes its network for ONVIF cameras and answers
  /// name + address of each. An empty list is a normal answer. Refused with `too_many` after six a minute.
  Future<List<DiscoveredCamera>> discoverLiveCameras() async {
    final out = await post(liveCameraDiscoverPath, const {});
    final list = out['cameras'];
    return [
      if (list is List)
        for (final c in list)
          if (c is Map && c['ip'] is String)
            DiscoveredCamera(name: c['name'] is String ? c['name'] as String : '', ip: c['ip'] as String),
    ];
  }

  /// `POST /api/live/camera/discover/fill` (`live:settings`): the box asks the camera at [ip] for its RTSP address and
  /// answers it with the login merged in. The caller puts it in the form and saves it through [saveLiveCamera]; it is
  /// never kept here. Refused with a [BoxError] whose `code` is `login`, `not_onvif`, `no_stream`, `unreachable`,
  /// `bad_address` or `too_many`, and whose message is the box's own fixed BM wording.
  Future<String> fillDiscoveredCamera({required String ip, String username = '', String password = ''}) async {
    final out = await post(liveCameraFillPath, {'ip': ip, 'username': username, 'password': password});
    final url = out['url'];
    return url is String ? url : '';
  }

  /// `GET /api/live/camera/source` (`live:control`): the full address, for the phone that pulls the camera. Keep it in
  /// memory only.
  Future<String> liveCameraSource() async {
    final out = await getFresh(liveCameraSourcePath);
    final url = out['url'];
    return url is String ? url : '';
  }

  /// `POST /api/live/camera/release` (the starting device only; 204): this phone pulled the camera itself and now sends
  /// its own camera, so the box's "camera in use" flag for it is cleared. Best effort: the caller ignores a failure.
  Future<void> releaseLiveCamera(String sessionId) async {
    await post(liveCameraReleasePath, {'sessionId': sessionId});
  }

  /// `POST /api/live/audio` (`live:control`, the starting device only): the mix of a box-combined live.
  ///
  /// [video] (`phone` or `external`) switches the picture of a live the box
  /// pulls; [avOffsetMs] (0 to 2000, steps of 50) is the hand-set delay of the
  /// iPad microphone. Both are left out of the body when null.
  Future<void> changeLiveAudio(
    LiveAudioMix mix, {
    String? video,
    int? avOffsetMs,
    String? avOffsetId,
    bool clearOffset = false,
  }) async {
    await post(liveAudioPath, {
      'audio': mix.toJson(),
      'video': ?video,
      // [clearOffset] sends an explicit null with [avOffsetId]: the source leaves manual mode and the box measures again
      if (clearOffset) 'avOffsetMs': null else 'avOffsetMs': ?avOffsetMs,
      // which source the hand-set delay belongs to (`deviceMic` or `boxInput`); left out it means deviceMic
      'avOffsetId': ?avOffsetId,
    });
  }
}
