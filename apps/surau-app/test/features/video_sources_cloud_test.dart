// Audit 1, H1 and M3, on the app: a phone on a CLOUD session reads the cloud's health, which lists `videoSources` for a
// surau whose linked box reported it. The page then shows the saved sources, queues a change for the box ("pending"),
// and keeps the saved camera (`external`, which the cloud's backup leaves out) reachable through the existing
// Kamera luaran card. The transport of the camera is a setting that stays editable on the page.

import 'dart:async';
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:surau_app/app/providers.dart';
import 'package:surau_app/box/box_client.dart';
import 'package:surau_app/features/unlock/session_keeper.dart';
import 'package:surau_app/sync/camera_relay_seal.dart';

import 'fakes.dart';
import 'shell/harness.dart';

Finder k(String key) => find.byKey(ValueKey(key));

const boxJwk = {
  'kty': 'EC',
  'crv': 'P-256',
  'x': '_3cj-DakG4KtizzNP0ZmsiA6N2jVMtLgLYY9iZNxEUg',
  'y': 'RsoTz1uetxQljH94us22AGtsGHfpQERE_jECHeqtlN0',
  'd': 'Mgiv-LvGFamfSh93EKF5BuhllvQSDIO-GKY9TTdPZ98',
};
const boxId = 'aaaa000000000001';

Map<String, Object?> _list({bool pending = false, int seq = 1, bool boxHasSources = true}) => {
  'sources': <Object?>[],
  'max': 8,
  'boxHasSources': boxHasSources,
  'pending': pending,
  'failure': null,
  'relay': {'boxId': boxId, 'key': {for (final e in boxJwk.entries) if (e.key != 'd') e.key: e.value}, 'seq': seq},
};

Future<ShellHarness> open(WidgetTester tester, {required bool cloud, bool videoSources = true}) async {
  final h = await pumpShell(
    tester,
    roles: const ['admin'],
    health: {
      ...healthyJson,
      'features': [...(healthyJson['features'] as List), if (videoSources) 'videoSources'],
    },
    overrides: [
      if (cloud)
        sessionKeeperProvider.overrideWith(
          (ref) => SessionKeeper(
            attempt: ({required bool boxOnly}) async => throw const BoxUnreachable('test'),
            onConnected: (_) {},
            onRefused: (_) {},
            onUnavailable: () async {},
            schedule: (d, f) => Timer(d, f)..cancel(),
          ),
        ),
    ],
  );
  h.settings['liveCamera'] = {'enabled': true, 'name': 'Kamera Mimbar', 'transport': 'auto', 'brightness': 'auto'};
  if (cloud) h.container.read(sessionProvider.notifier).set(h.session().issuedBy(Uri.parse('https://api.mymaxcom.my'), SessionDto.viaCloud));
  h.container.invalidate(settingsProvider);
  await settle(tester);
  return h;
}

void main() {
  testWidgets('on a cloud session whose health lists videoSources the page shows, and an added source is sealed and queued', (tester) async {
    final h = await open(tester, cloud: true);
    var pending = false;
    h.handlers['GET /api/live/sources'] = (r) async => jsonResponse(200, _list(pending: pending, seq: pending ? 2 : 1));
    final posts = <Map<String, dynamic>>[];
    h.handlers['POST /api/live/sources'] = (r) async {
      posts.add(jsonDecode(r.body) as Map<String, dynamic>);
      pending = true;
      return jsonResponse(200, _list(pending: true, seq: 2));
    };
    h.router.go('/settings/liveCamera');
    await settle(tester);
    expect(k('src-empty'), findsOneWidget, reason: 'the Sumber video page, not the old single card');
    expect(k('camera-card'), findsNothing);

    // a change is sealed to the box and queued: nothing readable goes to the cloud
    await tester.tap(k('src-add'));
    await settle(tester);
    await tester.tap(k('src-pick-ipCamera'));
    await settle(tester);
    // the form of an IP camera: the address is typed, the cloud has no test
    await tester.enterText(k('src-name'), 'Kamera Stor');
    await tester.enterText(k('src-url'), 'rtsp://10.168.1.60:554/main');
    await tester.pump();
    await reveal(tester, k('src-save'));
    await tester.tap(k('src-save'));
    await settle(tester);
    expect(posts, hasLength(1));
    expect(posts.single.keys.toSet(), {'boxId', 'seq', 'sealed'});
    expect(jsonEncode(posts.single), isNot(contains('10.168.1.60')));
    final wrapper = jsonDecode(openCameraRelay(boxPrivateJwk: boxJwk, sealed: posts.single['sealed'] as String, aad: cameraRelayAad(boxId, 1))) as Map<String, dynamic>;
    // signed by this phone's device key (the harness key), over the source prefix and the body
    expect(wrapper['v'], 2);
    expect(base64Url.decode(base64Url.normalize(wrapper['sig'] as String)), FakeDeviceKey.fakeSignature(relaySigMessage(RelayKind.source, wrapper['body'] as String)));
    final plain = jsonDecode(wrapper['body'] as String) as Map<String, dynamic>;
    expect(plain['deviceId'], h.container.read(enrolledBoxProvider)!.deviceId);
    expect((plain['source'] as Map)['name'], 'Kamera Stor');
    expect(k('src-pending'), findsOneWidget);
  });

  testWidgets('on a cloud session the saved camera stays reachable: a row opens the saved camera read-only', (tester) async {
    final h = await open(tester, cloud: true);
    h.handlers['GET /api/live/sources'] = (r) async => jsonResponse(200, _list());
    h.handlers['GET /api/live/camera'] = (r) async => jsonResponse(200, {
      'configured': false,
      'url': '',
      'username': null,
      'hasPassword': false,
      'lastTest': null,
      'pending': false,
      'failure': null,
      'relay': {'boxId': boxId, 'key': {for (final e in boxJwk.entries) if (e.key != 'd') e.key: e.value}, 'seq': 1},
    });
    h.router.go('/settings/liveCamera');
    await settle(tester);
    await reveal(tester, k('src-open-camera-card'));
    expect(find.text('Kamera luaran'), findsWidgets);
    await tester.tap(k('src-open-camera-card'));
    await settle(tester);
    expect(k('camera-card'), findsNothing, reason: 'the old card is gone (2026.12.1)');
    expect(k('src-legacy'), findsOneWidget, reason: 'the saved camera is shown read-only');
    expect(k('camera-url'), findsNothing);
  });

  testWidgets('at the surau there is no such row (the list holds the saved camera itself)', (tester) async {
    final h = await open(tester, cloud: false);
    h.handlers['GET /api/live/sources'] = (r) async => jsonResponse(200, {'sources': <Object?>[], 'max': 8, 'warnings': <String>[]});
    h.router.go('/settings/liveCamera');
    await settle(tester);
    expect(k('src-empty'), findsOneWidget);
    expect(k('src-open-camera-card'), findsNothing);
  });

  testWidgets('a cloud whose health does not list videoSources shows the camera read-only', (tester) async {
    final h = await open(tester, cloud: true, videoSources: false);
    h.handlers['GET /api/live/camera'] = (r) async => jsonResponse(200, {
      'configured': false,
      'url': '',
      'username': null,
      'hasPassword': false,
      'lastTest': null,
      'pending': false,
      'failure': null,
      'relay': {'boxId': boxId, 'key': {for (final e in boxJwk.entries) if (e.key != 'd') e.key: e.value}, 'seq': 1},
    });
    h.router.go('/settings/liveCamera');
    await settle(tester);
    expect(k('src-legacy'), findsOneWidget);
    expect(k('src-empty'), findsNothing);
  });

  testWidgets('a merged cloud lists the saved camera as a row: the list is asked with ?merged=1 and the read-only row is gone', (tester) async {
    final h = await open(tester, cloud: true);
    final asked = <String>[];
    h.handlers['GET /api/live/sources'] = (r) async {
      asked.add(r.url.toString());
      return jsonResponse(200, {
        ..._list(),
        'merged': true,
        'sources': [
          {'id': 'external', 'name': 'Kamera Mimbar', 'kind': 'ipCamera', 'type': 'rtsp', 'mode': 'pull', 'enabled': true, 'url': 'rtsp://10.168.1.50:554/main', 'username': null, 'hasPassword': false, 'slot': null, 'state': 'unknown', 'lastTest': null, 'control': null},
        ],
      });
    };
    h.router.go('/settings/liveCamera');
    await settle(tester);
    expect(asked.any((u) => u.contains('merged=1')), isTrue);
    expect(find.text('Kamera Mimbar'), findsWidgets);
    expect(k('src-open-camera-card'), findsNothing, reason: 'the camera is a row of the list now');
  });
}
