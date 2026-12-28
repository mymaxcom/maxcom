// How the timetable import reaches the MAXCOM cloud. The reading always happens in the cloud, and a session token is
// valid only at the base that issued it. When the app already works through the cloud (away from the surau) its
// session is used as is. When it is connected to MAXCOM at the surau on the Wi-Fi, the token is the box's, so this
// feature opens a second session of its own at the cloud: the box says whether the surau is linked, the cloud is woken
// (it sleeps when unused), and the same device proof (and PIN, when the app lock is on) opens a cloud session. That
// session is kept in memory only, for this feature, and is dropped with the main session.

import 'dart:async';

import '../../box/box_client.dart';
import '../../box/locator.dart' show CloudWaking;
import '../unlock/unlock_flow.dart';

/// What the import has to call the cloud with: a client that talks to the cloud and a token the cloud issued.
abstract interface class KiCloud {
  BoxClient get client;
  String get token;
}

/// The signed-in session on the box itself, for the surau network: the box's client and token. The box carries the import
/// to its cloud, so no cloud session, PIN or wake is needed from the app.
typedef KiBoxSession = ({BoxClient client, String token});

enum KiDoor {
  /// [KuliahCloudDoor.client] and [KuliahCloudDoor.token] are ready.
  ready,

  /// The box says this surau is not linked to the cloud.
  notLinked,

  /// The cloud cannot be reached (no internet, or it did not wake in time).
  offline,

  /// The app lock is on and no PIN is in memory: ask for it and call [KuliahCloudDoor.openWithPin].
  needsPin,
}

class KuliahCloudDoor implements KiCloud {
  KuliahCloudDoor({
    required this.session,
    required this.clientFor,
    required this.linked,
    required this.appLockOn,
    required this.pin,
    required this.unlockCloud,
    required this.wake,
    this.boxSession,
    Future<void> Function(Duration)? delay,
    this.wakeCap = const Duration(seconds: 90),
  }) : _delay = delay ?? Future<void>.delayed;

  /// The main session now (null before sign-in).
  final SessionDto? Function() session;

  /// A client for a base (the cloud origin), pinned or public as the app does it.
  final Future<BoxClient> Function(Uri base) clientFor;

  /// Asks the box `GET /api/sync/status`: true when linked, false when not, null when it cannot be known (the box
  /// does not answer, or this role may not read it). Never throws.
  final Future<bool?> Function() linked;

  /// The box's app lock (the PIN is asked at every unlock).
  final bool Function() appLockOn;

  /// The PIN typed in this run (PinMemory), or null.
  final String? Function() pin;

  /// Opens a session at the cloud with the device proof: [pin] when the app lock is on, none otherwise. Throws the
  /// unlock failures of [UnlockFlow], [CloudWaking] when the cloud sleeps, [BoxUnreachable] when it cannot be reached.
  final Future<SessionDto> Function(String? pin) unlockCloud;

  /// Sends the signed wake to the cloud (forced, not debounced). Never throws.
  final Future<void> Function() wake;

  /// The box session when the person is signed in on the box (the surau network), else null. Read fresh at every call, so
  /// a renewed token is used. When it is there the door never unlocks or wakes the cloud.
  final KiBoxSession? Function()? boxSession;

  /// What is read on the box to know whether it carries the calls of this feature. Set before the door is opened.
  String boxProbe = '/api/kuliah/import/state';

  /// This app is a web page. A page of the box may call only the box: the cloud takes no other origin, so the browser
  /// refuses a direct call even with the internet working. Set before the door is opened.
  bool inBrowser = false;

  /// The website pages: when the box cannot reach the cloud or its clock is wrong, an app (not a web page) goes to
  /// the cloud itself, if it has a way there. Set before the door is opened.
  bool directWhenBoxCannot = false;

  final Future<void> Function(Duration) _delay;

  /// How long the door waits for a sleeping cloud before it says [KiDoor.offline].
  final Duration wakeCap;

  final StreamController<int> _waking = StreamController<int>.broadcast();
  BoxClient? _client;
  String? _token;
  bool _closed = false;
  bool _boxOpen = false;
  bool _refusedHere = false;

  /// Seconds waited so far for a sleeping cloud, once a second step of the wait; for the clock of the wait screen.
  Stream<int> get wakingSeconds => _waking.stream;

  @override
  BoxClient get client => _boxLive()?.client ?? _client ?? _notOpen();

  @override
  String get token => _boxLive()?.token ?? _token ?? _notOpen();

  bool get isOpen => _client != null || _boxOpen;

  /// The calls go through the box, with the app's own session there.
  bool get onBox => _boxOpen;

  /// [KiDoor.offline] because this web page could not call the cloud itself; that says nothing about the internet.
  bool get refusedHere => _refusedHere;

  KiBoxSession? _boxLive() => _boxOpen ? boxSession?.call() : null;

  /// Opened on the box but the box session is gone now (it moved to the cloud, or the box is offline): the callers
  /// show the offline view, so this is [BoxUnreachable] and not a programming error.
  Never _notOpen() {
    if (_boxOpen) throw const BoxUnreachable('box');
    throw StateError('the cloud door is not open');
  }

  /// The door for this feature, as a state. Call again after [KiDoor.needsPin] with [openWithPin].
  Future<KiDoor> open() async {
    if (_client != null || _boxOpen) return KiDoor.ready;
    final box = boxSession?.call();
    if (box != null) {
      final door = await _openBox(box);
      if (door != null) return door;
      // An older box (2026.11.15 or before) does not carry the import: use the cloud path as before.
    }
    return _openDirect();
  }

  /// The way to the cloud that does not use the box's.
  Future<KiDoor> _openDirect() async {
    final s = session();
    if (s != null && s.via == SessionDto.viaCloud && s.base != null && s.token.isNotEmpty) {
      _client = await clientFor(s.base!);
      _token = s.token;
      return KiDoor.ready;
    }
    if (await linked() == false) return KiDoor.notLinked;
    final p = pin();
    // a PIN does not help a page that may not call the cloud
    if (appLockOn() && p == null) return _refusedHere ? KiDoor.offline : KiDoor.needsPin;
    try {
      return await _connect(p);
    } on UnlockWrongPin {
      // A PIN kept from an earlier unlock that the cloud no longer takes: ask again.
      return KiDoor.needsPin;
    } on UnlockPinMissing {
      return KiDoor.needsPin;
    }
  }

  /// The door only when it costs nothing: already open, or the app works through the cloud anyway. Never asks the
  /// box, wakes the cloud or asks for a PIN; null otherwise. For the strip on the lecture list.
  Future<KiDoor?> openIfQuiet() async {
    if (_client != null || _boxOpen) return KiDoor.ready;
    if (boxSession?.call() != null) return null; // a call through the box could wake the cloud
    final s = session();
    if (s != null && s.via == SessionDto.viaCloud && s.base != null && s.token.isNotEmpty) return open();
    return null;
  }

  /// [open] with a PIN typed on the sheet. A wrong PIN throws [UnlockWrongPin] (the sheet says so and stays open),
  /// a locked person [UnlockLocked] or [UnlockTooMany].
  Future<void> openWithPin(String pin) async {
    final door = await _connect(pin);
    if (door != KiDoor.ready) throw const BoxUnreachable('cloud');
  }

  /// On the surau network the box answers the import at the cloud's own paths and carries it to its cloud. One read of the
  /// state tells what the box says: not linked, the cloud waking (waited for, as a sleeping cloud is), or not reachable.
  /// A box that does not know the calls (cloud_only, or a 404 without a code) gives null: the caller falls back to the
  /// cloud path. So does a cloud that does not take them from a box yet (404 cloud_old), except in a web page, which has
  /// no other way. With [directWhenBoxCannot] an app whose box cannot reach the cloud (503 offline) or has a wrong clock
  /// (403 clock), or does not answer, takes the cloud path when that opens. Any other answer leaves the door open: the screens show it.
  Future<KiDoor?> _openBox(KiBoxSession box) async {
    var waited = Duration.zero;
    while (true) {
      try {
        await box.client.getJson(boxProbe, token: box.token);
        if (_closed) return KiDoor.offline;
        _boxOpen = true;
        return KiDoor.ready;
      } on BoxError catch (e) {
        if (e.status == 409 && e.code == 'cloud_not_linked') return KiDoor.notLinked;
        if (e.code == 'cloud_only' || (e.status == 404 && e.code == null)) return null;
        if (e.status == 404 && e.code == 'cloud_old' && !inBrowser) return null;
        final clock = e.status == 403 && e.code == 'clock';
        final away = e.status == 503 && e.code == 'offline';
        if (clock || away) {
          final direct = await _directInstead();
          if (direct != null) return direct;
        }
        if (away) return KiDoor.offline;
        if (e.status == 503 && (e.code == 'waking' || (e.code == null && e.retryAfterSec != null))) {
          final secs = (e.retryAfterSec ?? 5).clamp(2, 15);
          if (waited + Duration(seconds: secs) > wakeCap || _closed) return KiDoor.offline;
          if (!_waking.isClosed) _waking.add(waited.inSeconds);
          await _delay(Duration(seconds: secs));
          waited += Duration(seconds: secs);
          if (!_waking.isClosed) _waking.add(waited.inSeconds);
          continue;
        }
        _boxOpen = true;
        return KiDoor.ready;
      } on BoxUnreachable {
        // the box is off or out of reach: the phone may have internet of its own
        return await _directInstead() ?? KiDoor.offline;
      }
    }
  }

  /// The cloud path in place of a box that cannot carry the calls, see [directWhenBoxCannot]. Null when there is no such
  /// way either: what the box said stands.
  Future<KiDoor?> _directInstead() async {
    if (!directWhenBoxCannot || inBrowser) return null;
    try {
      final direct = await _openDirect();
      return direct == KiDoor.offline ? null : direct;
    } on BoxUnreachable {
      return null;
    }
  }

  Future<KiDoor> _connect(String? p) async {
    unawaited(wake().then((_) {}, onError: (Object _) {}));
    var waited = Duration.zero;
    while (true) {
      try {
        final s = await unlockCloud(p);
        if (_closed) return KiDoor.offline;
        _client = await clientFor(s.base ?? (throw const BoxUnreachable('base')));
        _token = s.token;
        return KiDoor.ready;
      } on CloudWaking catch (w) {
        final secs = (w.retryAfterSec ?? 5).clamp(2, 15);
        if (waited + Duration(seconds: secs) > wakeCap || _closed) return KiDoor.offline;
        if (!_waking.isClosed) _waking.add(waited.inSeconds);
        await _delay(Duration(seconds: secs));
        waited += Duration(seconds: secs);
        if (!_waking.isClosed) _waking.add(waited.inSeconds);
      } on BoxUnreachable {
        _refusedHere = inBrowser;
        return KiDoor.offline;
      } on UnlockRevoked {
        // The cloud does not know this device: the surau was never linked.
        return KiDoor.notLinked;
      }
    }
  }

  /// Drops the cloud session (the main session ended) and closes the wait clock.
  void close() {
    _closed = true;
    _boxOpen = false;
    _client = null;
    _token = null;
    unawaited(_waking.close());
  }
}
