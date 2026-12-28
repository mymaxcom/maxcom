// "Papar di laman web": which posters, programmes and announcements the cloud shows on the surau website. The mark
// lives in the cloud only, never in the post. It outlives the editor, so a post that reaches the cloud a little after
// it was saved still gets its mark.

import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../app/providers.dart';
import '../../box/box_client.dart';
import '../../ops/fleet/fleet_providers.dart' show actingSurauIdProvider;
import '../../ops/ops_build.dart' show kOpsBuild;
import '../kuliah_import/cloud_door.dart';
import '../shell/box_gateway.dart' show BoxGateway;
import '../unlock/session_keeper.dart' show sessionKeeperProvider;
import '../unlock/unlock_flow.dart';
import 'providers.dart' show PublicPhase, patient, refusalPhase, websiteDoor;

/// The content kinds that can be shown on the website.
const Set<String> markableKinds = {'poster', 'programKhas', 'pengumuman'};

/// The door for the marks: through the box when signed in there, else a session at the cloud.
final postMarksDoorProvider = Provider<KuliahCloudDoor?>((ref) {
  if (kOpsBuild) ref.watch(actingSurauIdProvider); // the marks of one surau are never shown for another
  // a door keeps the token it was opened with: a renewed cloud session needs a new one
  ref.watch(sessionProvider.select((s) => s?.via == SessionDto.viaCloud ? s?.token : null));
  return websiteDoor(ref, PostMarksController._base);
});

class PostMarks {
  const PostMarks({
    this.phase,
    this.marked = const {},
    this.pictureFailed = const {},
    this.pending = const {},
    this.itemOff = false,
    this.asleep = false,
    this.behind = false,
  });

  /// Null until the cloud has been asked.
  final PublicPhase? phase;

  /// `kind/id` of the marked posts; meaningful only while [known].
  final Set<String> marked;

  /// Marked posts whose picture the cloud could not put on the website.
  final Set<String> pictureFailed;

  /// The latest choice of posts that is still on its way: shown on the website, or not.
  final Map<String, bool> pending;

  /// "Hebahan surau" is off in WEB API; as last read while the marks are not known.
  final bool itemOff;

  /// The surau's Box follows another main Box: nothing can be changed here.
  final bool asleep;

  /// The website has not taken the latest change; the cloud keeps trying.
  final bool behind;

  bool get known => phase == PublicPhase.ready;

  bool isMarked(String kind, String id) => known && marked.contains('$kind/$id');

  bool isWaiting(String kind, String id) => pending.containsKey('$kind/$id');

  /// What the person last asked for, as far as this phone knows.
  bool wants(String kind, String id) => pending['$kind/$id'] ?? isMarked(kind, id);

  PostMarks copyWith({
    Set<String>? marked,
    Set<String>? pictureFailed,
    Map<String, bool>? pending,
    bool? itemOff,
    bool? asleep,
  }) => PostMarks(
    phase: phase,
    marked: marked ?? this.marked,
    pictureFailed: pictureFailed ?? this.pictureFailed,
    pending: pending ?? this.pending,
    itemOff: itemOff ?? this.itemOff,
    asleep: asleep ?? this.asleep,
    behind: behind,
  );
}

/// One choice for one post, from [PostMarksController.begin]. A later choice for the same post replaces it.
class MarkJob {
  MarkJob._(this.kind, this.id, this.show, this.expect, this._who, this._turn, this._now) : _at = _now();

  final String kind;
  final String id;
  final bool show;

  /// The post as it was just saved: the cloud marks it only when it holds the same.
  final Map<String, dynamic>? expect;

  /// The person and surau it was chosen for.
  final String? _who;
  final int _turn;

  /// When the person made this choice, on two clocks: a stopwatch stands still while the phone sleeps, and the wall
  /// clock may be set back.
  final Stopwatch _asked = Stopwatch()..start();
  final DateTime Function() _now;
  final DateTime _at;

  Duration get _age {
    final wall = _now().difference(_at);
    return wall > _asked.elapsed ? wall : _asked.elapsed;
  }

  /// The last answer was a refusal for the PIN, also when it is told as not known.
  bool _needsPin = false;
  bool get needsPin => _needsPin;

  /// An earlier send of this choice may have been carried out.
  bool get unsure => _unsure;

  /// The PIN typed for this choice, for a try after one that did not get through. Memory only; see [_dropPin].
  String? _pin;

  /// A send of this choice may have been carried out: a later refusal does not mean it was not done.
  bool _unsure = false;

  String get key => '$kind/$id';

  /// A later choice for the same post was sent, or another person or surau is here: not to be sent again.
  bool get isOver => _over?.call() ?? false;
  bool Function()? _over;
}

/// The person and the surau of the session now; null without a session.
String? personOf(ProviderContainer container) {
  final user = container.read(sessionProvider)?.user.id;
  if (user == null) return null;
  return '$user|${container.read(enrolledBoxProvider)?.boxId}|${kOpsBuild ? container.read(actingSurauIdProvider) : null}';
}

/// The gateway of the session now, for a write that had to wait: the session may have been renewed meanwhile. Null when
/// [person] is not signed in any more; what they wrote is never saved in the name of another.
Future<BoxGateway?> gatewayFor(ProviderContainer container, String? person) async {
  for (var i = 0; i < 20; i++) {
    if (person == null || personOf(container) != person) return null;
    final gateway = container.read(gatewayProvider);
    if (gateway != null) return gateway;
    // a session at another address: its client is still being made
    await Future<void>.delayed(const Duration(milliseconds: 100));
  }
  return null;
}

/// The waits of the marks. They outlive a change of session and end with the app.
class _Waits {
  final Set<Timer> _timers = {};

  Timer run(Duration after, void Function() then) {
    late final Timer timer;
    timer = Timer(after, () {
      _timers.remove(timer);
      then();
    });
    _timers.add(timer);
    return timer;
  }

  Future<void> pause(Duration time) {
    final done = Completer<void>();
    run(time, done.complete);
    return done.future;
  }

  void close() {
    for (final t in _timers) {
      t.cancel();
    }
    _timers.clear();
  }
}

final _waitsProvider = Provider<_Waits>((ref) {
  final waits = _Waits();
  ref.onDispose(waits.close);
  return waits;
});

class PostMarksController extends Notifier<PostMarks> {
  /// The answer for a choice that a later one replaced: nothing is to be said about it.
  static const String replaced = 'replaced';

  static const String _base = '/api/public-posts';
  static const Duration _pinKept = Duration(minutes: 5);
  static const Duration _retryFor = Duration(minutes: 3);

  /// The oldest choice the cloud takes. An older "show" is not sent at all: the person opens the post again.
  static const Duration _maxAge = Duration(hours: 1);
  static const Duration _pictureLook = Duration(seconds: 70);

  /// [_retryFor]: every 5 seconds at first, then every 10.
  static final List<Duration> _gaps = [
    for (var i = 0; i < 6; i++) const Duration(seconds: 5),
    for (var i = 0; i < 15; i++) const Duration(seconds: 10),
  ];

  String? _pin;
  String? _pinWho;
  Timer? _pinTimer;
  ProviderSubscription<SessionDto?>? _pinWatch;

  /// Whose "Hebahan surau" was last read as off.
  String? _offFor;

  /// Loads are numbered; an answer older than what is shown is dropped.
  int _loads = 0;
  int _shown = 0;

  /// Raised by every change the cloud took: what was read before it is old.
  int _changes = 0;

  /// The session was renewed and no call has worked with it yet: it is not renewed again for the same refusal.
  bool _unproven = false;

  KuliahCloudDoor? _openingDoor;
  Future<KiDoor>? _opening;

  /// By `kind/id`: the number of the last choice made, of the last one sent, and the last call in the line.
  final Map<String, int> _turns = {};
  final Map<String, int> _sent = {};
  final Map<String, Future<void>> _line = {};

  /// The choices from [begin] to their end.
  final Set<MarkJob> _jobs = {};

  _Waits get _waits => ref.read(_waitsProvider);

  @override
  PostMarks build() {
    ref.watch(postMarksDoorProvider);
    ref.watch(sessionProvider.select((s) => s?.user.id));
    final who = person;
    if (who != _pinWho) _forgetPin();
    return PostMarks(pending: _pendingFor(who), itemOff: _isOff(who));
  }

  String? get person => personOf(ref.container);

  bool _isOff(String? who) => who != null && who == _offFor;

  Map<String, bool> _pendingFor(String? who) => {
    // in the order they were made, so the latest of a post stays
    for (final job in _jobs)
      if (job._who == who && !_isReplaced(job)) job.key: job.show,
  };

  void _showPending() {
    if (ref.mounted) state = state.copyWith(pending: _pendingFor(person));
  }

  void _end(MarkJob job) {
    job._pin = null;
    if (_jobs.remove(job)) _showPending();
  }

  void _keepPin(String? pin) {
    if (pin == null) return;
    _pinTimer?.cancel();
    _pin = pin;
    _pinWho = person;
    _pinTimer = _waits.run(_pinKept, _forgetPin);
    _watchPerson();
  }

  /// Of the container, so that it also hears while nothing watches the marks.
  void _watchPerson() {
    _pinWatch ??= ref.container.listen(sessionProvider, (_, _) {
      final now = person;
      for (final job in _jobs) {
        if (job._who != now) job._pin = null;
      }
      if (now != _pinWho) _forgetPin();
    });
  }

  void _forgetPin() {
    _pinTimer?.cancel();
    _pinTimer = null;
    // still needed while a choice holds a PIN of its own
    if (!_jobs.any((j) => j._pin != null)) {
      _pinWatch?.close();
      _pinWatch = null;
    }
    _pin = null;
    _pinWho = null;
  }

  void _dropPin(MarkJob job) {
    job._pin = null;
    _forgetPin();
  }

  /// One opening at a time: a second caller waits for the first instead of signing in again.
  Future<KiDoor> _open(KuliahCloudDoor door) {
    if (!identical(door, _openingDoor)) {
      _openingDoor = door;
      _opening = door.open().whenComplete(() {
        if (identical(door, _openingDoor)) _openingDoor = null;
      });
    }
    return _opening!;
  }

  Future<bool>? _renewing;

  /// The cloud no longer takes the token: the app's own session is renewed the usual way, and the door is made anew.
  /// False when that was just done and did not help. A call refused while another renews waits for that one.
  Future<bool> _renew(KuliahCloudDoor? door) => _renewing ??= _renewOnce(door).whenComplete(() => _renewing = null);

  /// The calls go out with the app's own session, not with one the door opened for itself.
  bool _ownSession(KuliahCloudDoor? door) =>
      ref.read(sessionProvider)?.via == SessionDto.viaCloud || (door?.onBox ?? false);

  Future<bool> _renewOnce(KuliahCloudDoor? door) async {
    bool changed() => !identical(door, ref.read(postMarksDoorProvider));
    if (changed()) return true;
    if (_unproven) {
      _unproven = false;
      return false;
    }
    _unproven = true;
    if (_ownSession(door)) {
      await ref.read(sessionKeeperProvider).expired();
      if (!ref.mounted || changed()) return true;
    }
    ref.invalidate(postMarksDoorProvider);
    return true;
  }

  /// Asks the cloud. [quiet] only when that costs nothing (no wake, no PIN, no sign-in); otherwise nothing changes.
  Future<void> load({bool quiet = false}) => _load(quiet, true);

  Future<void> _load(bool quiet, bool mayRenew) async {
    if (!ref.mounted) return;
    final door = ref.read(postMarksDoorProvider);
    final who = person;
    final number = ++_loads;
    bool old() =>
        !ref.mounted || number < _shown || who != person || !identical(door, ref.read(postMarksDoorProvider));
    if (!quiet && !state.known) state = PostMarks(phase: PublicPhase.opening, pending: _pendingFor(who), itemOff: _isOff(who));
    var next = const PostMarks(phase: PublicPhase.offline);
    try {
      final opened = door == null
          ? null
          : quiet
          ? await door.openIfQuiet()
          : await _open(door);
      if (old() || (quiet && opened != KiDoor.ready)) return;
      switch (opened) {
        case KiDoor.ready:
          int changes;
          do {
            changes = _changes;
            next = await _read(door!.client, door.token);
          } while (!old() && changes != _changes);
        case KiDoor.needsPin:
          next = const PostMarks(phase: PublicPhase.needsPin);
        case KiDoor.notLinked:
          next = const PostMarks(phase: PublicPhase.notLinked);
        case KiDoor.offline || null:
          if (door?.refusedHere ?? false) next = const PostMarks(phase: PublicPhase.blocked);
      }
    } on BoxError catch (e) {
      next = e.code == 'surau_asleep'
          ? const PostMarks(phase: PublicPhase.ready, asleep: true)
          : PostMarks(phase: refusalPhase(e));
      if (e is SessionExpired && !old() && mayRenew && await _renew(door)) {
        return _load(quiet, false);
      }
    } on Object {
      // not reachable, or an answer that cannot be read
    }
    if (old() || (quiet && !next.known)) return;
    _show(next, number);
  }

  void _show(PostMarks next, int number) {
    _shown = number;
    final who = person;
    if (next.known && !next.asleep) _offFor = next.itemOff ? who : null;
    state = next.copyWith(pending: _pendingFor(who), itemOff: next.known ? null : _isOff(who));
  }

  Future<PostMarks> _read(BoxClient client, String token) async {
    final body = await client.getJson(_base, token: token);
    final marked = <String>{};
    final failed = <String>{};
    for (final row in body['posts']! as List) {
      final key = '${(row as Map)['kind']}/${row['id']}';
      marked.add(key);
      if (row['picture'] == 'failed') failed.add(key);
    }
    _unproven = false;
    return PostMarks(
      phase: PublicPhase.ready,
      marked: marked,
      pictureFailed: failed,
      itemOff: body['itemOn'] == false,
      asleep: body['asleep'] == true,
      behind: body['state'] == 'failed',
    );
  }

  /// The PIN for the cloud sign-in. Returns the refusal to show under the field, or null.
  Future<String?> signIn(String pin) async {
    final door = ref.read(postMarksDoorProvider);
    final who = person;
    try {
      await door?.openWithPin(pin);
      if (ref.mounted && door != null && who != null && who == person) _keepPin(pin);
    } on UnlockWrongPin {
      return 'wrong_pin';
    } on UnlockLocked {
      return 'locked';
    } on UnlockTooMany {
      return 'locked';
    } on Object {
      // [load] says what is wrong
    }
    await load();
    return null;
  }

  /// Whether a post deleted while its mark was not known may be public; [then]: the marks at that time. Asks at most
  /// the Box, which is near.
  Future<bool> mayBePublic(PostMarks then) async {
    if (then.itemOff || then.phase == PublicPhase.notLinked || then.phase == PublicPhase.oldCloud) return false;
    if (ref.read(sessionProvider)?.via == SessionDto.viaCloud) return true;
    try {
      final asked = ref.read(postMarksDoorProvider)?.linked().then<bool?>((v) => v);
      final linked = await asked?.timeout(const Duration(seconds: 5), onTimeout: () => null);
      return linked != false;
    } on Object {
      return true;
    }
  }

  /// A new choice for a post, pending from now until [send] or [retry] ends it, or [drop]. Once sent it replaces the
  /// ones made before it, also one that is still tried. [who]: the [person] who made it, when that was a while ago.
  MarkJob begin(String kind, String id, bool show, {Map<String, dynamic>? expect, String? who}) {
    final key = '$kind/$id';
    final turn = _turns[key] = (_turns[key] ?? 0) + 1;
    final job = MarkJob._(kind, id, show, expect, who ?? person, turn, ref.read(appDepsProvider).now);
    job._over = () => !ref.mounted || _isReplaced(job) || person != job._who;
    _jobs.add(job);
    _showPending();
    return job;
  }

  /// The choice is not sent after all.
  void drop(MarkJob job) => _end(job);

  bool _isReplaced(MarkJob job) => (_sent[job.key] ?? 0) > job._turn;

  /// Answers after which [retry] may still get it done. Until then the choice stays pending.
  static bool triesAgain(String? code) => switch (code) {
    'not_synced' || 'offline' || 'unknown' || 'waking' || 'expired' => true,
    _ => false,
  };

  /// Sends the choice, after any earlier call for the same post has ended. Returns null when done, else why not:
  /// [replaced], `not_synced`, `too_many_posts`, `pin_required`, `wrong_pin`, `locked`, `too_many`, `surau_asleep`,
  /// `too_many_changes`, `not_linked`, `session` (it ended, or another person or surau is here now), `offline`,
  /// `waking`, `failed`, `changed_since` (somebody else changed it after this choice was made), or `unknown` when it
  /// cannot be told whether it was done. With [renew] false the app's own session is left alone, because something else
  /// must still be saved with it: `expired`.
  Future<String?> send(MarkJob job, {String? pin, bool renew = true}) async {
    if (_isReplaced(job)) {
      _end(job);
      return replaced;
    }
    _sent[job.key] = job._turn;
    for (final other in _jobs) {
      if (other.key == job.key && other._turn < job._turn) other._pin = null;
    }
    _jobs.add(job); // again after a PIN was asked for
    if (pin != null) {
      job._pin = pin;
      _watchPerson();
    }
    _showPending();
    String? code = 'unknown';
    try {
      code = await _queue(job, pin, renew);
    } on Object {
      // told as not known
    }
    if (code == 'unknown') job._unsure = true;
    if (!triesAgain(code)) _end(job);
    return code;
  }

  Future<String?> _queue(MarkJob job, String? pin, bool renew) {
    final before = _line[job.key] ?? Future<void>.value();
    final mine = before.then((_) async {
      final code = await _put(job, pin, renew);
      job._needsPin = code == 'pin_required' || code == 'wrong_pin';
      return code;
    });
    _line[job.key] = mine.then((_) {}, onError: (Object _) {});
    return mine;
  }

  /// After an answer that [triesAgain]: tries for 3 minutes, over a renewed session too. Returns as [send] does.
  /// [atOnce]: the first try does not wait.
  Future<String?> retry(MarkJob job, {bool atOnce = false}) async {
    // a try may itself take long: none begins after the 3 minutes
    var over = false;
    final limit = _waits.run(_retryFor, () => over = true);
    String? code = 'not_synced';
    final since = job._age; // the timer stands still while the phone sleeps
    try {
      for (final gap in [if (atOnce) Duration.zero, ..._gaps]) {
        if (over) break;
        if (_isReplaced(job)) return replaced;
        if (gap > Duration.zero) await _waits.pause(gap);
        if (!ref.mounted || _isReplaced(job)) return replaced;
        if (job._age - since >= _retryFor) break;
        code = await _queue(job, null, true);
        if (!ref.mounted || _isReplaced(job)) return replaced;
        if (code == 'unknown') job._unsure = true;
        if (!triesAgain(code) && !(code == 'session' && person == job._who)) break;
      }
    } on Object {
      code = 'unknown';
    } finally {
      limit.cancel();
      if (ref.mounted) _end(job);
    }
    // after a send that may have got through, no refusal says it was not done
    // (an old "show" claims nothing either way: the post is to be opened again)
    return job._unsure && code != null && !(code == 'changed_since' && job.show) ? 'unknown' : code;
  }

  Future<String?> _put(MarkJob job, String? pin, bool renew) async {
    // a door that changes under the call is opened anew, a few times at most
    for (var i = 0; i < 4; i++) {
      if (!ref.mounted || _isReplaced(job)) return replaced;
      if (job.show && job._age > _maxAge) return 'changed_since';
      final door = ref.read(postMarksDoorProvider);
      if (door == null || job._who == null || person != job._who) {
        if (person != job._who) job._pin = null;
        return 'session';
      }
      bool moved() => person != job._who || !identical(door, ref.read(postMarksDoorProvider));
      final use = pin ?? job._pin ?? (_pinWho == job._who ? _pin : null);
      try {
        var opened = await _open(door);
        if (!ref.mounted) return replaced;
        if (moved()) continue;
        if (opened == KiDoor.needsPin && use != null) {
          await door.openWithPin(use);
          opened = KiDoor.ready;
        }
        if (opened == KiDoor.needsPin) return 'pin_required';
        if (opened == KiDoor.notLinked) return 'not_linked';
        if (opened == KiDoor.offline) return 'offline';
      } on UnlockWrongPin {
        _dropPin(job);
        return 'wrong_pin';
      } on UnlockLocked {
        return 'locked';
      } on UnlockTooMany {
        return 'locked';
      } on Object {
        if (!ref.mounted) return replaced;
        if (moved()) continue;
        return 'offline';
      }
      if (!ref.mounted || _isReplaced(job)) return replaced;
      if (moved()) continue;
      // the door may have taken long to open
      if (job.show && job._age > _maxAge) return 'changed_since';
      final client = door.client;
      final token = door.token;
      try {
        final answer = await patient(client).putJson('$_base/${job.key}', {
          'show': job.show,
          'pin': ?use,
          'askedAgo': job._age.inMilliseconds.clamp(0, _maxAge.inMilliseconds), // the most the cloud takes
          if (job.show) 'expect': ?job.expect,
        }, token: token);
        if (ref.mounted) _done(job, answer, use);
        return null;
      } on BoxError catch (e) {
        if (!ref.mounted) return replaced;
        switch (e.code) {
          case 'pin_required':
            _forgetPin();
            return e.code;
          case 'wrong_pin':
            _dropPin(job);
            return e.code;
          case 'changed_since':
            if (!moved()) unawaited(load(quiet: true));
            return e.code;
          case 'surau_asleep':
            if (!moved()) state = state.copyWith(asleep: true);
            return e.code;
          case 'not_synced':
            // the PIN was checked before this answer
            if (person == job._who) _keepPin(use);
            return e.code;
          case 'too_many_posts' || 'locked' || 'too_many_changes':
            return e.code;
        }
        if (e is SessionExpired) {
          if (!renew && !moved() && _ownSession(door)) return 'expired';
          if (await _renew(door)) continue;
          return 'session';
        }
        if (e.code == 'cloud_not_linked') return 'not_linked';
        // the box wakes the cloud itself; when it has no room for the call, nothing was sent
        if (door.onBox && (e.code == 'waking' || e.code == 'server_busy')) return 'waking';
        if (e.status == 503 && (e.code == null || e.code == 'waking')) {
          unawaited(door.wake().then((_) {}, onError: (Object _) {}));
          return 'waking';
        }
        if (e.status == 423) return 'locked';
        if (e.status == 429) return 'too_many';
        return _check(job, client, token, moved, e.code == 'offline' ? 'offline' : 'failed');
      } on Object {
        return _check(job, client, token, moved, 'offline');
      }
    }
    return 'session';
  }

  void _done(MarkJob job, Map<String, dynamic> answer, String? pin) {
    _changes++;
    _unproven = false;
    if (person != job._who) return; // done, but these marks are not the ones shown now
    _keepPin(pin);
    if (state.known) {
      final marked = {...state.marked};
      final failed = {...state.pictureFailed}..remove(job.key);
      job.show ? marked.add(job.key) : marked.remove(job.key);
      if (job.show && answer['picture'] == 'failed') failed.add(job.key);
      state = state.copyWith(marked: marked, pictureFailed: failed);
    } else {
      unawaited(load(quiet: true));
    }
    // by then the cloud knows whether the picture could be put on the website
    if (job.show && answer['picture'] == 'waiting') _waits.run(_pictureLook, () => load(quiet: true));
  }

  /// No usable answer: the cloud may have done it all the same, so it is asked once.
  Future<String?> _check(MarkJob job, BoxClient client, String token, bool Function() moved, String code) async {
    final PostMarks now;
    try {
      now = await _read(client, token);
    } on Object {
      return 'unknown';
    }
    if (ref.mounted && !moved()) _show(now, ++_loads);
    return now.marked.contains(job.key) == job.show ? null : code;
  }
}

final postMarksProvider = NotifierProvider<PostMarksController, PostMarks>(PostMarksController.new);
