// The wiring of the import's door and reads, over the app harness (no network).

import 'package:flutter_test/flutter_test.dart';
import 'package:surau_app/app/providers.dart';
import 'package:surau_app/box/box_client.dart' show SessionDto;
import 'package:surau_app/features/kuliah_import/cloud_door.dart';
import 'package:surau_app/features/kuliah_import/providers.dart';

import '../fakes.dart' show jsonResponse;
import '../shell/harness.dart';

const _stateBody = {
  'enabled': true,
  'pdf': true,
  'limits': {'imageBytes': 8388608, 'pdfBytes': 10485760, 'pdfPages': 6},
  'quota': {
    'dayUsed': 0,
    'dayMax': 10,
    'monthUsed': 0,
    'monthMax': 40,
    'nextDay': '2026-12-02T16:00:00.000Z',
    'nextMonth': '2026-12-31T16:00:00.000Z',
  },
};

void main() {
  testWidgets('the door exists once enrolled and is closed until it is opened', (tester) async {
    final h = await pumpShell(tester, roles: ['media']);
    final door = h.container.read(kuliahCloudDoorProvider);
    expect(door, isNotNull);
    expect(door!.isOpen, isFalse);
    expect(h.container.read(kuliahImportRepositoryProvider), isNotNull);
  });

  testWidgets('on the surau Wi-Fi the list reads nothing quietly: no state, no cloud call', (tester) async {
    final h = await pumpShell(tester, roles: ['media']);
    final state = await h.container.read(kuliahImportStateProvider.future);
    expect(state, isNull);
    expect(h.container.read(kuliahCloudDoorProvider)!.isOpen, isFalse);
  });

  testWidgets('a session on the box: the import uses the box client and token, no cloud unlock, PIN or wake', (
    tester,
  ) async {
    final h = await pumpShell(tester, roles: ['media']);
    h.handlers['GET /api/kuliah/import/state'] = (_) async => jsonResponse(200, _stateBody);
    final door = h.container.read(kuliahCloudDoorProvider)!;
    expect(await door.open(), KiDoor.ready);
    expect(door.token, 'tok-1');
    final repo = h.container.read(kuliahImportRepositoryProvider)!;
    expect((await repo.state()).enabled, isTrue);
    final paths = h.box.seen.map((r) => '${r.method} ${r.url.path}').toList();
    expect(paths.where((p) => p.contains('/api/kuliah/')), isNotEmpty);
    expect(paths.where((p) => p.contains('/api/auth/') || p.contains('/api/sync/')), isEmpty);
    for (final r in h.box.seen.where((r) => r.url.path.startsWith('/api/kuliah/'))) {
      expect(r.headers['authorization'], 'Bearer tok-1');
    }
  });

  testWidgets('a session through the cloud: the cloud door keeps its own session and base', (tester) async {
    final h = await pumpShell(tester, roles: ['media']);
    final cloud = Uri.parse('https://api.example.test');
    h.container.read(sessionProvider.notifier).set(h.session().issuedBy(cloud, SessionDto.viaCloud));
    h.box.seen.clear();
    final door = h.container.read(kuliahCloudDoorProvider)!;
    expect(await door.openIfQuiet(), KiDoor.ready);
    expect(door.token, 'tok-1');
    expect(door.client.box.origin, cloud.origin);
    expect(h.box.seen.where((r) => r.url.path.startsWith('/api/kuliah/')), isEmpty, reason: 'no probe through the box');
    // The session keeper follows a cloud session with a timer; end the session so none is left pending.
    h.container.read(sessionProvider.notifier).clear();
  });

  testWidgets('the box answers map: cloud_not_linked is notLinked, 503 offline is offline', (tester) async {
    final h = await pumpShell(tester, roles: ['media']);
    h.handlers['GET /api/kuliah/import/state'] = (_) async => jsonResponse(409, {'code': 'cloud_not_linked'});
    expect(await h.container.read(kuliahCloudDoorProvider)!.open(), KiDoor.notLinked);

    h.container.invalidate(kuliahCloudDoorProvider);
    h.handlers['GET /api/kuliah/import/state'] = (_) async => jsonResponse(503, {'code': 'offline'});
    expect(await h.container.read(kuliahCloudDoorProvider)!.open(), KiDoor.offline);
  });
}
