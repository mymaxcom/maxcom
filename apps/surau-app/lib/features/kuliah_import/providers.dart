// The timetable import's pieces for the screens: the door to the cloud (a second cloud session when the app is
// connected to MAXCOM at the surau), the repository on it, and the reads the lecture list and the wait screen use.

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../app/providers.dart';
import '../../box/box_client.dart';
import '../../box/cloud_origin.dart';
import '../../box/locator.dart' show CloudLocator;
import '../../ops/fleet/fleet_providers.dart' show actingSurauIdProvider;
import '../shell/box_gateway.dart' show BoxGateway;
import '../../ops/ops_build.dart' show kOpsBuild;
import '../../sync/sync_providers.dart';
import '../../sync/transport.dart';
import '../unlock/session_keeper.dart' show pinMemoryProvider;
import 'cloud_door.dart';
import 'models.dart';
import 'repository.dart';

const String _syncStatusPath = '/api/sync/status';

/// The door to the cloud for this feature. Null until the phone is enrolled. It is rebuilt (so its cloud session is
/// dropped) whenever the main session ends or changes hands.
final kuliahCloudDoorProvider = Provider<KuliahCloudDoor?>((ref) => cloudDoorFor(ref));

/// A door for a provider that owns it. [viaBox] false: the routes are the cloud's own and the box does not carry them,
/// so a session at the cloud is opened even on the surau network.
KuliahCloudDoor? cloudDoorFor(Ref ref, {bool viaBox = true}) {
  final box = ref.watch(enrolledBoxProvider);
  if (box == null) return null;
  ref.watch(sessionProvider.select((s) => s == null ? null : '${s.user.id}|${s.via}|${s.base}'));
  final deps = ref.watch(appDepsProvider);
  final cloud = cloudOriginOf(box);

  Future<BoxClient> clientFor(Uri base) async {
    final c = await deps.enrolledClient(boxAt(box, base));
    // MAXCOM Ops: a Pentadbir MAXCOM works in one surau at a time, named in a header.
    // Through the gateway's own guarded helper (as gatewayProvider does), so the public build never reaches the ops
    // header code or the fleet paths it names.
    return BoxGateway.forActingSurau(c, kOpsBuild ? ref.read(actingSurauIdProvider) : null);
  }

  final door = KuliahCloudDoor(
    session: () => ref.read(sessionProvider),
    clientFor: clientFor,
    linked: () async {
      final gateway = ref.read(gatewayProvider);
      final s = ref.read(sessionProvider);
      if (gateway == null || s == null || s.offline) return null;
      try {
        final j = await gateway.client.getJson(_syncStatusPath, token: gateway.token);
        return j['linked'] == true;
      } on Object {
        return null; // the box is out of reach, or this role may not read it: the cloud itself says
      }
    },
    appLockOn: () => ref.read(effectiveLockProvider),
    pin: () => ref.read(pinMemoryProvider).value,
    unlockCloud: (pin) async {
      final out = await unlockAtLocated(
        locator: CloudLocator(clientFor: (c) => deps.enrolledClient(boxAt(box, c))),
        box: box,
        clientFor: (b) => deps.enrolledClient(boxAt(box, b)),
        key: deps.key,
        biometric: deps.biometric,
        // Its own token store: this session is for the import only and never becomes the app's session.
        tokens: SessionTokens(),
        pin: pin,
        noPin: pin == null,
      );
      return out.session;
    },
    wake: () async {
      await ref.read(cloudWakeProvider)?.wake(cloud, force: true);
    },
    // Signed in on the box (the surau network, web and apps alike): the box carries the import to its cloud, so the
    // box client and the box token are used and nothing is asked of the cloud from here.
    boxSession: () {
      if (!viaBox) return null;
      final s = ref.read(sessionProvider);
      if (s == null || s.via != SessionDto.viaBox || s.offline) return null;
      final gateway = ref.read(gatewayProvider);
      if (gateway == null) return null;
      return (client: gateway.client, token: gateway.token);
    },
  );
  ref.onDispose(door.close);
  return door;
}

/// The calls of the import on that door. Open the door first ([KuliahCloudDoor.open]); a call before that throws a
/// [StateError].
final kuliahImportRepositoryProvider = Provider<KuliahImportRepository?>((ref) {
  final door = ref.watch(kuliahCloudDoorProvider);
  return door == null ? null : KuliahImportRepository(door);
});

/// What the lecture list shows: the cloud's state when it can be read quietly (the door is open, or the app works
/// through the cloud), else null. Never wakes the cloud or asks for a PIN, and never fails: a refusal is null too.
final kuliahImportStateProvider = FutureProvider.autoDispose<KiState?>((ref) async {
  final door = ref.watch(kuliahCloudDoorProvider);
  final repo = ref.watch(kuliahImportRepositoryProvider);
  if (door == null || repo == null) return null;
  if (await door.openIfQuiet() != KiDoor.ready) return null;
  try {
    return await repo.state();
  } on KiError {
    return null;
  }
});

/// One job, followed until it ends (see [KuliahImportRepository.watch]). Open the door first. A failed read is not
/// tried again by the provider (it would be ten silent tries): the error reaches the screen, which offers "Cuba lagi".
final kuliahJobProvider = StreamProvider.autoDispose.family<KiJob, String>(retry: (_, _) => null, (ref, id) {
  final repo = ref.watch(kuliahImportRepositoryProvider);
  if (repo == null) return const Stream<KiJob>.empty();
  return repo.watch(id);
});
