// The surau's choices for its NEXT live as the Box keeps them (2026.12.1, package N1): the picture, the sound, the TV
// screen and the recording, for every admin. The Box reports them in the live status (`nextLive`) and takes a change at
// `PUT /api/live/next` (permission `live:control`); it only stores them, a start still sends its own choices. YouTube
// stays on its own route (`/api/live/youtube/next-live`, the same stored setting).
//
// A Box that does not report `nextLive` (an older one) is not asked: the choices stay on this phone, as before. A write
// is shown at once and held until the Box's status agrees, so a tap never flickers back.

import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../app/providers.dart';
import '../../box/box_client.dart' show BoxError;
import '../../box/wire.dart' show LiveNextLiveDto;
import '../common/ui_flags.dart';
import 'live_source.dart'
    show liveMainRefStoreProvider, liveSmallStoreProvider, phoneRef;

class LiveNext {
  const LiveNext({this.fromBox, this.pending = const {}, this.failures = 0});

  /// `nextLive` of the last live status; null until the Box said it (an older Box never does).
  final LiveNextLiveDto? fromBox;

  /// What this phone wrote and the status has not yet agreed with.
  final Map<String, Object?> pending;

  /// Writes the Box refused or never answered.
  final int failures;

  /// The Box keeps the next live's choices.
  bool get offered => fromBox != null;

  String? get picture => pending['picture'] as String? ?? fromBox?.picture;
  String? get sound => pending.containsKey('sound')
      ? pending['sound'] as String?
      : fromBox?.sound;
  bool? get tv => pending['tv'] as bool? ?? fromBox?.tv;
  bool? get recording => pending['recording'] as bool? ?? fromBox?.recording;

  /// The Box keeps the small picture and its corner for the next live.
  bool get smallOffered => fromBox?.smallOffered ?? false;
  String? get small => pending.containsKey('small')
      ? pending['small'] as String?
      : fromBox?.small;
  String get corner => pending['corner'] as String? ?? fromBox?.corner ?? 'br';
  String get layout => pending['layout'] as String? ?? fromBox?.layout ?? 'corner';

  LiveNext _with({
    LiveNextLiveDto? fromBox,
    bool clearBox = false,
    Map<String, Object?>? pending,
    int? failures,
  }) => LiveNext(
    fromBox: clearBox ? null : (fromBox ?? this.fromBox),
    pending: pending ?? this.pending,
    failures: failures ?? this.failures,
  );
}

class LiveNextNotifier extends Notifier<LiveNext> {
  bool _seeding = false;

  @override
  LiveNext build() {
    // another enrolled Box has its own choices
    ref.watch(enrolledBoxProvider.select((b) => b?.boxId));
    return const LiveNext();
  }

  /// The live status answered: [next] is the Box's own record (null on an older Box).
  void fromStatus(LiveNextLiveDto? next) {
    if (next == null) {
      if (state.fromBox != null || state.pending.isNotEmpty)
        state = state._with(clearBox: true, pending: const {});
      return;
    }
    final keep = <String, Object?>{
      for (final e in state.pending.entries)
        if (!_agrees(next, e.key, e.value)) e.key: e.value,
    };
    final first = state.fromBox == null;
    state = state._with(fromBox: next, pending: keep);
    if (first) unawaited(_seedFromPhone(next));
  }

  static bool _agrees(LiveNextLiveDto d, String key, Object? v) =>
      switch (key) {
        'picture' => d.picture == v,
        'sound' => d.sound == v,
        'tv' => d.tv == v,
        'recording' => d.recording == v,
        'small' => d.small == v,
        'corner' => d.corner == v,
        'layout' => d.layout == v,
        _ => true,
      };

  /// Once per Box on this phone: what the phone remembered (the picture, the TV screen switched off) moves to a Box that
  /// still holds its defaults, so an upgrade does not lose the choice. After that the Box leads.
  Future<void> _seedFromPhone(LiveNextLiveDto box) async {
    if (_seeding) return;
    _seeding = true;
    try {
      final boxId = ref.read(enrolledBoxProvider)?.boxId ?? '';
      final flags = ref.read(uiFlagsStoreProvider);
      final seededKey = 'live.nextSeeded.$boxId';
      if (await flags.get(seededKey)) return;
      final body = <String, Object?>{};
      final picture = await ref.read(liveMainRefStoreProvider).read();
      if (picture != null && box.picture == phoneRef && picture != phoneRef)
        body['picture'] = picture;
      if (box.tv && await flags.get('live.kioskOff.$boxId')) body['tv'] = false;
      if (box.smallOffered && box.small == null) {
        final small = await ref.read(liveSmallStoreProvider).read();
        if (small.ref != null &&
            small.ref != (body['picture'] ?? box.picture)) {
          body['small'] = small.ref;
          body['corner'] = small.corner;
        }
      }
      await flags.set(seededKey, true);
      if (body.isNotEmpty && ref.mounted) await save(body);
    } on Object {
      // the choice stays on the phone; nothing is lost
    } finally {
      _seeding = false;
    }
  }

  /// Keeps [partial] (`picture`, `sound`, `tv`, `recording`, `small`, `corner`, `layout`) on the Box. False when the Box does not offer it (the
  /// caller keeps the choice on the phone) or refused it.
  Future<bool> save(Map<String, Object?> partial) async {
    return _save(partial, retried: false);
  }

  Future<bool> _save(
    Map<String, Object?> partial, {
    required bool retried,
  }) async {
    if (!state.offered || partial.isEmpty) return false;
    final gateway = ref.read(gatewayProvider);
    if (gateway == null) return false;
    state = state._with(pending: {...state.pending, ...partial});
    try {
      final answer = await gateway.put('/api/live/next', partial);
      if (!ref.mounted) return true;
      final now = LiveNextLiveDto.maybe(answer);
      final keep = {...state.pending}
        ..removeWhere((k, v) => partial.containsKey(k) && partial[k] == v);
      state = state._with(fromBox: now, pending: keep);
      return true;
    } on Object catch (e) {
      if (!ref.mounted) return false;
      final keep = {...state.pending}
        ..removeWhere((k, v) => partial.containsKey(k) && partial[k] == v);
      state = state._with(pending: keep);
      // the Box still holds that picture as the small one (this phone's copy was stale): the small one goes, the main choice stays
      if (!retried &&
          e is BoxError &&
          e.status == 409 &&
          e.code == 'picture_same' &&
          partial.containsKey('picture') &&
          !partial.containsKey('small')) {
        return _save({...partial, 'small': null}, retried: true);
      }
      state = state._with(failures: state.failures + 1);
      return false;
    }
  }
}

final liveNextProvider = NotifierProvider<LiveNextNotifier, LiveNext>(
  LiveNextNotifier.new,
);
