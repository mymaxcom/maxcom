// "Laman web surau": the way to the cloud, the items as the cloud holds them, the changes (with the PIN step-up), and
// the look of each embed as this phone remembers it. Addresses and codes are never written to a log or kept on disk.

import 'dart:async';

import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../app/providers.dart';
import '../../box/box_client.dart';
import '../kuliah_import/cloud_door.dart';
import '../kuliah_import/providers.dart' show cloudDoorFor;
import '../unlock/session_keeper.dart' show sessionKeeperProvider;
import '../unlock/unlock_flow.dart';
import 'models.dart';

/// Whether the app runs as a web page (the iPad, a browser); a test plays one.
final webPageProvider = Provider<bool>((ref) => kIsWeb);

/// The door of the website pages: through the box when the app is signed in there (the box carries the calls to its
/// cloud), else straight to the cloud. [probe]: what is read on the box to know.
KuliahCloudDoor? websiteDoor(Ref ref, String probe) {
  final door = cloudDoorFor(ref);
  door?.boxProbe = probe;
  door?.inBrowser = ref.watch(webPageProvider);
  door?.directWhenBoxCannot = true;
  return door;
}

/// [client] with the time a website change may take: the Box answers within 25 s of one (boxRelay.ts), and an app that
/// gives up sooner says it failed while the cloud still does it.
BoxClient patient(BoxClient client) =>
    BoxClient(client.box, client.client, connect: client.connect, read: const Duration(seconds: 22));

/// The door for this page, one per visit.
final publicItemsDoorProvider = Provider.autoDispose<KuliahCloudDoor?>((ref) {
  // a door keeps the token it was opened with: a renewed cloud session needs a new one
  ref.watch(sessionProvider.select((s) => s?.via == SessionDto.viaCloud ? s?.token : null));
  return websiteDoor(ref, PublicItemsController._base);
});

enum PublicPhase {
  opening,
  needsPin,
  notLinked,
  offline,

  /// A web page that may not call the cloud itself, and no box carries its calls. Not a question of the internet.
  blocked,

  /// The cloud does not know the surau website.
  oldCloud,

  /// The cloud may know it, but does not take these calls from a box yet; the Android app still reaches it.
  oldRelay,

  /// The cloud was reached and said no: the role there, or the clock of the box.
  refused,
  ready,
}

/// What a refusal of the cloud, or of the box on the way, means for these pages.
PublicPhase refusalPhase(BoxError e) => switch (e.code) {
  'cloud_only' || 'cloud_not_linked' => PublicPhase.notLinked,
  'cloud_old' => PublicPhase.oldRelay,
  _ when e.status == 404 => PublicPhase.oldCloud,
  _ when e.status == 403 => PublicPhase.refused,
  _ => PublicPhase.offline,
};

class PublicItems {
  const PublicItems(this.phase, {this.items = const {}, this.busy});

  final PublicPhase phase;
  final Map<PublicItem, ItemInfo> items;

  /// The item being changed now.
  final PublicItem? busy;
}

class PublicItemsController extends Notifier<PublicItems> {
  static const String _base = '/api/public-items';
  static const Duration _lookAgain = Duration(seconds: 5);
  static const int _looks = 12;

  /// The PIN the cloud last took, for the rest of this visit.
  String? _pin;

  /// The next look at an item that has not arrived yet, and how many are left.
  Timer? _next;
  int _left = 0;

  /// The session was renewed and nothing has worked with it yet: it is not renewed again for the same refusal.
  bool _unproven = false;

  @override
  PublicItems build() {
    ref.watch(publicItemsDoorProvider);
    ref.onDispose(() => _next?.cancel());
    Future.microtask(load);
    return const PublicItems(PublicPhase.opening);
  }

  KuliahCloudDoor? get _door => ref.read(publicItemsDoorProvider);

  Future<void> load() async {
    if (!ref.mounted) return;
    state = const PublicItems(PublicPhase.opening);
    final door = _door;
    var phase = PublicPhase.offline;
    Map<PublicItem, ItemInfo> items = const {};
    try {
      switch (await door?.open()) {
        case KiDoor.ready:
          items = await _list(door!);
          phase = PublicPhase.ready;
        case KiDoor.needsPin:
          phase = PublicPhase.needsPin;
        case KiDoor.notLinked:
          phase = PublicPhase.notLinked;
        case KiDoor.offline || null:
          if (door?.refusedHere ?? false) phase = PublicPhase.blocked;
      }
    } on BoxError catch (e) {
      phase = refusalPhase(e);
      if (e is SessionExpired) _expired();
    } on Object {
      // not reachable, or an answer that cannot be read: "offline" with another try
    }
    if (!ref.mounted) return;
    state = PublicItems(phase, items: items);
    _follow();
  }

  /// While an item that is on has not arrived, the cloud is asked again now and then (for a minute at most).
  void _follow() {
    _left = _looks;
    _schedule();
  }

  void _schedule() {
    _next?.cancel();
    if (_left <= 0 || !state.items.values.any((i) => i.on && i.state != ItemState.live)) return;
    _next = Timer(_lookAgain, _look);
  }

  Future<void> _look() async {
    _left--;
    final before = state;
    final door = _door;
    if (door == null || before.phase != PublicPhase.ready) return;
    try {
      final items = before.busy == null ? await _list(door) : before.items;
      // a change made meanwhile knows better
      if (ref.mounted && identical(state, before)) state = PublicItems(PublicPhase.ready, items: items);
    } on Object {
      // keep what was last read
    }
    if (ref.mounted) _schedule();
  }

  /// The PIN for the cloud sign-in (the app lock is on). Returns the refusal to show under the field, or null.
  Future<String?> signIn(String pin) async {
    try {
      await _door?.openWithPin(pin);
      _pin = pin;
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

  Future<Map<PublicItem, ItemInfo>> _list(KuliahCloudDoor door) async {
    final body = await door.client.getJson(_base, token: door.token);
    _unproven = false;
    // an older cloud does not list "Hebahan surau": it gets no row
    final out = {
      for (final item in PublicItem.values)
        if (item != PublicItem.hebahan) item: const ItemInfo(),
    };
    for (final row in body['items']! as List) {
      final item = PublicItem.fromWire((row as Map)['item']);
      if (item != null) out[item] = ItemInfo.fromJson(row);
    }
    return out;
  }

  Future<String?> setOn(PublicItem item, bool on, {String? pin}) => _change(item, on ? 'enable' : 'disable', pin);

  Future<String?> rotate(PublicItem item, {String? pin}) => _change(item, 'rotate', pin);

  Future<String?> setSites(PublicItem item, List<String> sites, {String? pin}) => _change(item, 'sites', pin, sites);

  /// One change at the cloud. Returns null when it is done, else why not: `pin_required`, `wrong_pin`, `locked`,
  /// `too_many`, `bad_sites`, `off`, `unavailable`, `surau_asleep`, `too_many_changes`, `offline` or `failed`. The items shown are always the cloud's, never a guess.
  Future<String?> _change(PublicItem item, String action, String? pin, [List<String>? sites]) async {
    final door = _door;
    if (door == null || state.phase != PublicPhase.ready || state.busy != null) return 'failed';
    final use = pin ?? _pin;
    state = PublicItems(PublicPhase.ready, items: state.items, busy: item);
    String code;
    try {
      final path = '$_base/${item.wire}/$action';
      final body = <String, Object?>{'pin': ?use, 'sites': ?sites};
      final client = patient(door.client);
      final row = sites == null
          ? await client.postJson(path, body, token: door.token)
          : await client.putJson(path, body, token: door.token);
      if (!ref.mounted) return null;
      _pin = use;
      _unproven = false;
      state = PublicItems(PublicPhase.ready, items: {...state.items, item: ItemInfo.fromJson(row).keeping(state.items[item])});
      _follow();
      return null;
    } on BoxError catch (e) {
      code = switch (e.code) {
        'pin_required' || 'wrong_pin' || 'locked' || 'bad_sites' || 'off' || 'unavailable' || 'surau_asleep' || 'too_many_changes' => e.code!,
        // the box could not reach the cloud, or it is still waking
        'offline' || 'waking' || 'server_busy' => 'offline',
        _ when e.status == 423 => 'locked',
        _ when e.status == 429 => 'too_many',
        _ => 'failed',
      };
      if (!ref.mounted) return code;
      if (code == 'pin_required' || code == 'wrong_pin') {
        _pin = null;
      } else if (e is SessionExpired) {
        _expired();
        return 'failed';
      }
    } on Object {
      code = 'offline';
    }
    if (!ref.mounted) return code;
    var items = state.items;
    // A refusal of the PIN changed nothing. Anything else may have: ask what is really on.
    if (code == 'failed' || code == 'offline' || code == 'off' || code == 'unavailable') {
      try {
        items = await _list(door);
      } on Object {
        // keep what was last read
      }
    }
    if (ref.mounted) state = PublicItems(PublicPhase.ready, items: items);
    return code;
  }

  /// The cloud no longer takes the token. The app's own session is renewed the usual way; a session of this page is
  /// dropped, so the next try signs in again.
  void _expired() {
    if (_unproven) {
      _unproven = false;
      return;
    }
    _unproven = true;
    final session = ref.read(sessionProvider);
    if (session != null && session.via == SessionDto.viaCloud) {
      ref.read(sessionKeeperProvider).expired();
    } else if (_door?.onBox ?? false) {
      // the app's own session at the box: once it is renewed the page is read again
      unawaited(ref.read(sessionKeeperProvider).expired().then((_) {
        if (ref.mounted) ref.invalidate(publicItemsDoorProvider);
      }));
    } else {
      ref.invalidate(publicItemsDoorProvider);
    }
  }
}

final publicItemsProvider = NotifierProvider.autoDispose<PublicItemsController, PublicItems>(PublicItemsController.new);

// ---- the look of each embed ----

/// Where this phone keeps the choices of each item's embed (never synced, never sent).
abstract class EmbedChoicesStore {
  Future<String?> get(String item);
  Future<void> set(String item, String value);
}

class PrefsEmbedChoicesStore implements EmbedChoicesStore {
  const PrefsEmbedChoicesStore();

  static String _key(String item) => 'publicEmbed.$item';

  @override
  Future<String?> get(String item) async {
    try {
      return (await SharedPreferences.getInstance()).getString(_key(item));
    } on Object {
      return null;
    }
  }

  @override
  Future<void> set(String item, String value) async =>
      (await SharedPreferences.getInstance()).setString(_key(item), value);
}

/// In memory (tests).
class MemoryEmbedChoicesStore implements EmbedChoicesStore {
  final Map<String, String> values = {};

  @override
  Future<String?> get(String item) async => values[item];

  @override
  Future<void> set(String item, String value) async => values[item] = value;
}

final embedChoicesStoreProvider = Provider<EmbedChoicesStore>((ref) => const PrefsEmbedChoicesStore());

/// The kept choices of one embed ([EmbedChoices.decode]), by its name in the public address.
final keptChoicesProvider = FutureProvider.family<String?, String>(
  retry: (_, _) => null,
  (ref, wire) => ref.watch(embedChoicesStoreProvider).get(wire),
);

/// The name "Hari ini di surau" keeps its choices under.
const String hariIniWire = 'hari-ini';
