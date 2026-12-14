// The saved video sources on the box (2026.12.1): the typed face of `/api/live/sources*`.
//
// An inbound key or passphrase comes back only from [BoxGatewayVideoSources.videoSourceIngest] and
// [BoxGatewayVideoSources.rotateVideoSourceKey]; the caller holds it in widget state and drops it with the page.
// Nothing here keeps, logs or caches a key. A pull source's password never comes back (the address is masked and
// `hasPassword` says there is one).
//
// Over the cloud a change is sealed to the BOX's key and relayed one source per message (`sealSourceRelay`); the
// test, the key and the control need the surau's own network and answer 409 `at_surau_only` there.

import '../../box/box_client.dart' show BoxError;
import '../../sync/camera_relay_seal.dart';
import 'box_gateway.dart';
import 'live_camera_gateway.dart';

/// What the admin picked when adding a source (core `VideoSourceKind`).
enum VideoSourceKind {
  ipCamera,
  laptop,
  pushCamera,
  srtCamera;

  static VideoSourceKind? fromWire(Object? v) {
    for (final k in values) {
      if (k.name == v) return k;
    }
    return null;
  }

  /// A push source sends to MAXCOM; the others are pulled.
  bool get isPush => this == laptop || this == pushCamera;
}

/// `ready`, `unreachable`, `waiting` (a push source with nothing arriving) or `unknown`.
enum VideoSourceState {
  ready,
  unreachable,
  waiting,
  unknown;

  static VideoSourceState fromWire(Object? v) {
    for (final k in values) {
      if (k.name == v) return k;
    }
    return unknown;
  }
}

/// One saved source as the box answers it (masked).
class VideoSource {
  const VideoSource({
    required this.id,
    required this.name,
    required this.kind,
    required this.type,
    required this.mode,
    required this.enabled,
    required this.url,
    required this.username,
    required this.hasPassword,
    required this.slot,
    required this.state,
    required this.lastTest,
    required this.control,
    required this.secretNeeded,
  });

  /// Null for a row the app cannot show (a kind it does not know).
  static VideoSource? fromJson(Object? j) {
    if (j is! Map) return null;
    final kind = VideoSourceKind.fromWire(j['kind']);
    final id = j['id'];
    if (kind == null || id is! String) return null;
    return VideoSource(
      id: id,
      name: j['name'] is String ? j['name'] as String : '',
      kind: kind,
      type: j['type'] is String ? j['type'] as String : 'rtsp',
      mode: j['mode'] == 'push' ? 'push' : 'pull',
      enabled: j['enabled'] != false,
      url: j['url'] is String ? j['url'] as String : '',
      username: j['username'] is String ? j['username'] as String : null,
      hasPassword: j['hasPassword'] == true,
      slot: j['slot'] is int ? j['slot'] as int : null,
      state: VideoSourceState.fromWire(j['state']),
      lastTest: j['lastTest'] is Map ? CameraTestOutcome.fromJson((j['lastTest'] as Map).cast<String, dynamic>()) : null,
      control: j['control'] is Map ? LiveCameraControl.fromJson(j['control']) : null,
      secretNeeded: j['secretNeeded'] == true,
    );
  }

  final String id;
  final String name;
  final VideoSourceKind kind;

  /// `rtsp`, `srt` or `rtmp`.
  final String type;

  /// `pull` or `push`.
  final String mode;
  final bool enabled;

  /// Pull: the address with the password as dots. Push: empty.
  final String url;
  final String? username;
  final bool hasPassword;
  final int? slot;
  final VideoSourceState state;
  final CameraTestOutcome? lastTest;

  /// The network control setting of an rtsp camera (opt-in, profile); null for a source that has none.
  final LiveCameraControl? control;

  bool get controlEnabled => control?.enabled == true;

  /// Restored from the cloud backup: the password, or a new key, must be copied again.
  final bool secretNeeded;

  bool get isPush => mode == 'push';
}

/// `GET /api/live/sources`: the list, and over the cloud what the next change is sealed to.
class VideoSourceList {
  const VideoSourceList({
    required this.sources,
    required this.max,
    this.wrongKey = false,
    this.rtmpAfterLive = false,
    this.rtmpPortBlocked = false,
    this.relay,
    this.pending = false,
    this.boxHasSources = true,
    this.failure,
  });

  factory VideoSourceList.fromJson(Map<String, dynamic> j) => VideoSourceList(
    sources: [
      if (j['sources'] is List)
        for (final x in j['sources'] as List)
          if (VideoSource.fromJson(x) case final VideoSource s) s,
    ],
    max: j['max'] is int ? j['max'] as int : 8,
    wrongKey: j['warnings'] is List && (j['warnings'] as List).contains('ingest_wrong_key'),
    rtmpAfterLive: j['warnings'] is List && (j['warnings'] as List).contains('rtmp_after_live'),
    rtmpPortBlocked: j['warnings'] is List && (j['warnings'] as List).contains('rtmp_port_blocked'),
    relay: CameraRelayTarget.fromJson(j['relay']),
    pending: j['pending'] == true,
    boxHasSources: j['boxHasSources'] != false,
    failure: j['failure'] is Map && (j['failure'] as Map)['code'] is String ? (j['failure'] as Map)['code'] as String : null,
  );

  final List<VideoSource> sources;
  final int max;

  /// Something tried to send to a source with a wrong key (`ingest_wrong_key`).
  final bool wrongKey;

  /// A change of the laptop listener waits for the live to end (`rtmp_after_live`).
  final bool rtmpAfterLive;

  /// The firewall of the MAXCOM computer does not let a laptop in (`rtmp_port_blocked`).
  final bool rtmpPortBlocked;

  /// Cloud only: who the next change is sealed to.
  final CameraRelayTarget? relay;

  /// Cloud only: a change waits for the box.
  final bool pending;

  /// Cloud only: false for a box that is older than video sources.
  final bool boxHasSources;

  /// Cloud only: the code of the last change the box refused.
  final String? failure;

  bool get full => sources.length >= max;
}

/// `GET /api/live/sources/:id/ingest`: what to copy into the laptop app or the camera menu. Held in memory by the
/// caller only; [toString] never prints the key.
class VideoSourceIngest {
  const VideoSourceIngest({required this.type, required this.address, this.streamKey, this.streamId, this.passphrase});

  factory VideoSourceIngest.fromJson(Map<String, dynamic> j) => VideoSourceIngest(
    type: j['type'] == 'srt' ? 'srt' : 'rtmp',
    address: j['address'] is String ? j['address'] as String : '',
    streamKey: j['streamKey'] is String ? j['streamKey'] as String : null,
    streamId: j['streamId'] is String ? j['streamId'] as String : null,
    passphrase: j['passphrase'] is String ? j['passphrase'] as String : null,
  );

  /// `rtmp` or `srt`.
  final String type;
  final String address;
  final String? streamKey;
  final String? streamId;
  final String? passphrase;

  @override
  String toString() => 'VideoSourceIngest($type)';
}

/// What a saved source is made from (the body of a create or an edit).
Map<String, Object?> videoSourceBody({
  required String name,
  required VideoSourceKind kind,
  required String type,
  String? url,
  String? username,
  String? password,
  bool? enabled,
}) => {
  'name': name,
  'kind': kind.name,
  'type': type,
  'url': ?url,
  'username': ?username,
  'password': ?password,
  'enabled': ?enabled,
};

/// The calls of the saved sources. Live-only (never queued): the box answers, or the usual `BoxUnreachable` reaches
/// the caller.
extension BoxGatewayVideoSources on BoxGateway {
  static const String videoSourcesPath = '/api/live/sources';

  static String _one(String id) => '$videoSourcesPath/${Uri.encodeComponent(id)}';

  /// `GET /api/live/sources` (`live:settings`). [merged]: over the cloud, ask for the list that also names the saved camera
  /// (`?merged=1`, 2026.12.1: the cloud names it only when it and the Box have merged their camera and sources).
  Future<VideoSourceList> listVideoSources({bool merged = false}) async =>
      VideoSourceList.fromJson(await getFresh(merged ? '$videoSourcesPath?merged=1' : videoSourcesPath));

  /// `POST /api/live/sources`: 201 with the new masked source. Refusals: `sources_full`, `bad_address`, `name_taken`.
  Future<VideoSource> createVideoSource(Map<String, Object?> body) async {
    final out = await post(videoSourcesPath, body);
    final s = VideoSource.fromJson(out);
    if (s == null) throw const FormatException('source'); // lang-ok: diagnostic exception text, not shown
    return s;
  }

  /// `PUT /api/live/sources/:id`: only the fields given. `source_in_use` while a live holds it and the address, login
  /// or key would change.
  Future<VideoSource> updateVideoSource(String id, Map<String, Object?> body) async {
    final out = await put(_one(id), body);
    final s = VideoSource.fromJson(out);
    if (s == null) throw const FormatException('source'); // lang-ok: diagnostic exception text, not shown
    return s;
  }

  /// `DELETE /api/live/sources/:id` (204). `source_in_use` while a live holds it.
  Future<void> deleteVideoSource(String id) => delete(_one(id));

  /// `POST /api/live/sources/:id/test`: the box tries the source; a push source is only looked at.
  Future<CameraTestOutcome> testVideoSource(String id, {String? transport}) async =>
      CameraTestOutcome.fromJson(await post('${_one(id)}/test', {'transport': ?transport}));

  /// `GET /api/live/sources/:id/ingest` (push sources only): the address and key to copy. Not cached by the box.
  Future<VideoSourceIngest> videoSourceIngest(String id) async =>
      VideoSourceIngest.fromJson(await getFresh('${_one(id)}/ingest'));

  /// `POST /api/live/sources/:id/key`: a NEW key; the old one stops at once. `source_in_use` while a live holds it.
  Future<VideoSourceIngest> rotateVideoSourceKey(String id) async =>
      VideoSourceIngest.fromJson(await post('${_one(id)}/key', const {}));

  /// `PUT /api/live/sources/:id/control` (rtsp only, `live:settings`): the opt-in, the one-tap profile, whether it is
  /// sent when a live starts and whether the camera is woken first. The body is the one of `PUT /api/live/camera/control`
  /// (no protocol: the box keeps the one its scan chose); only the fields given are sent. 409 `control_unsupported`
  /// when the scan found nothing that answers.
  Future<VideoSource> setVideoSourceControl(
    String id, {
    bool? enabled,
    LiveCameraProfile? profile,
    bool? applyOnLive,
    bool? wakeOnLive,
  }) async {
    final out = await put('${_one(id)}/control', {
      'enabled': ?enabled,
      if (profile != null) 'profile': profile.toJson(),
      'applyOnLive': ?applyOnLive,
      'wakeOnLive': ?wakeOnLive,
    });
    final s = VideoSource.fromJson(out);
    if (s == null) throw const FormatException('source'); // lang-ok: diagnostic exception text, not shown
    return s;
  }

  /// `POST /api/live/sources/:id/control/scan` (rtsp only, `live:settings`): what the saved camera can do. 409
  /// `live_running` during a live, 404 `no_camera` when nothing is saved.
  Future<CameraScanResult> scanVideoSource(String id) async => CameraScanResult.fromJson(await post('${_one(id)}/control/scan', const <String, Object?>{}));

  /// `GET /api/live/sources/:id/control/power` (`live:control`): the power state alone ('on', 'standby' or null).
  Future<String?> videoSourcePower(String id) async {
    final v = (await getFresh('${_one(id)}/control/power'))['power'];
    return v == 'on' || v == 'standby' ? v as String : null;
  }

  /// `POST /api/live/sources/:id/control` (`live:control`): one fixed action of the camera of this source, the same
  /// ones [BoxGateway.controlLiveCamera] sends: [power], [resetPosition], [exposure], [preset], [aiTracking] or
  /// [applyProfile] (the box sends the profile it saved).
  Future<CameraControlOutcome> controlVideoSource(
    String id, {
    bool? power,
    bool resetPosition = false,
    double? exposure,
    int? preset,
    bool? aiTracking,
    bool applyProfile = false,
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
    return CameraControlOutcome.fromJson(await post('${_one(id)}/control', body));
  }

  /// A change over the cloud: ONE source per message, sealed to the box's key here so the cloud relays what it cannot
  /// open, and signed inside the seal by this phone ([relaySigner]; with none, a [BoxError] `unsigned` and nothing is
  /// sent). [id] is null for a new source. [op] `put` sends [source] (the fields of [videoSourceBody]); `delete` sends
  /// only the id. The cap of the sealed text is checked before anything is sent (a [FormatException] is thrown past
  /// it). The answer is the cloud's list, with `pending` until the box has applied it. A 409 `stale` means another
  /// change got in first: read the list again and send again.
  Future<VideoSourceList> saveVideoSourceViaCloud({
    required CameraRelayTarget relay,
    required String op,
    String? id,
    Map<String, Object?> source = const {},
  }) async {
    // the box applies only a change signed by an enrolled phone of its surau: without the key nothing is sent
    final signer = relaySigner;
    if (signer == null) throw const BoxError(403, BoxError.genericMessage, code: 'unsigned');
    final sealed = await sealSourceRelay(
      boxPublicJwk: relay.key,
      boxId: relay.boxId,
      seq: relay.seq,
      op: op,
      source: op == 'delete' ? {'id': id} : {'id': ?id, ...source},
      signer: signer,
    );
    final body = {'boxId': relay.boxId, 'seq': relay.seq, 'sealed': sealed};
    if (op == 'delete') {
      // the cloud answers the list after a queued change; read it again for the shape
      await delete(_one(id!), body: body);
      return listVideoSources();
    }
    final out = id == null ? await post(videoSourcesPath, body) : await put(_one(id), body);
    return VideoSourceList.fromJson(out);
  }
}
