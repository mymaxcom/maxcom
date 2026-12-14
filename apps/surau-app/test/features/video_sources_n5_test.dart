// Package N5 (design-live-redesign.md, R3.5 and c7): one camera form. Adding a source starts with the search of the surau
// network (found cameras listed by their own name; one tap, the login, the address is filled in), "Tidak jumpa kamera
// anda?" opens the kind choice that was the first step before; the old Kamera luaran card is gone, so a box without
// saved sources shows its camera read-only with "Kemas kini MAXCOM".

import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/misc.dart' show Override;
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:surau_app/app/providers.dart' show isCloudGatewayProvider, settingsProvider;
import 'package:surau_app/features/live/fake_publisher.dart';
import 'package:surau_app/features/live/live_screen.dart' show livePublisherProvider;

import 'fakes.dart';
import 'shell/harness.dart';

Finder k(String key) => find.byKey(ValueKey(key));

class _Box {
  final List<http.Request> seen = [];
  final List<Map<String, Object?>> sources = [];
  List<Map<String, String>> cameras = [
    {'name': 'Kamera Mimbar', 'ip': '10.168.1.50'},
    {'name': '', 'ip': '10.168.1.51'},
  ];
  bool discoverFails = false;
  bool loginWrong = false;
}

Future<(ShellHarness, _Box)> _open(WidgetTester tester, {bool videoSources = true, List<Override> overrides = const []}) async {
  final box = _Box();
  final h = await pumpShell(
    tester,
    roles: const ['admin'],
    overrides: [livePublisherProvider.overrideWithValue(FakePublisher()), ...overrides],
    health: {
      ...healthyJson,
      'features': [...(healthyJson['features'] as List), if (videoSources) 'videoSources'],
    },
  );
  h.handlers['GET /api/live/sources'] = (r) async => jsonResponse(200, {'sources': box.sources, 'max': 8, 'warnings': <Object>[]});
  h.handlers['POST /api/live/sources'] = (r) async {
    box.seen.add(r);
    final b = jsonDecode(r.body) as Map<String, dynamic>;
    final s = {
      'id': 's0000001x',
      'name': b['name'],
      'kind': b['kind'],
      'type': b['type'],
      'mode': 'pull',
      'enabled': true,
      'url': 'rtsp://siaran:••••••@10.168.1.50:554/utama',
      'username': 'siaran',
      'hasPassword': true,
      'slot': null,
      'state': 'unknown',
      'lastTest': null,
      'control': {'enabled': false, 'protocol': 'http'},
    };
    box.sources.add(s);
    return jsonResponse(201, s);
  };
  h.handlers['POST /api/live/sources/s0000001x/control/scan'] = (r) async => jsonResponse(200, {'capability': null});
  h.handlers['POST /api/live/camera/discover'] = (r) async {
    box.seen.add(r);
    if (box.discoverFails) return jsonResponse(404, {'errors': ['x']});
    return jsonResponse(200, {'cameras': box.cameras});
  };
  h.handlers['POST /api/live/camera/discover/fill'] = (r) async {
    box.seen.add(r);
    if (box.loginWrong) return jsonResponse(401, {'errors': ['Log masuk kamera salah.'], 'code': 'login'});
    final b = jsonDecode(r.body) as Map<String, dynamic>;
    return jsonResponse(200, {'url': 'rtsp://${b['username']}:${b['password']}@${b['ip']}:554/utama'});
  };
  if (!videoSources) {
    h.settings['liveCamera'] = {'enabled': true, 'name': 'Kamera Mimbar', 'transport': 'auto'};
    h.container.invalidate(settingsProvider);
    await settle(tester);
    h.handlers['GET /api/live/camera'] = (r) async => jsonResponse(200, {
      'configured': true,
      'url': 'rtsp://siaran:••••••@10.168.1.50:554/utama',
      'username': 'siaran',
      'hasPassword': true,
      'lastTest': null,
    });
  }
  h.router.go('/settings/liveCamera');
  await settle(tester);
  return (h, box);
}

Future<void> tapKey(WidgetTester tester, String key) async {
  await reveal(tester, k(key));
  await tester.tap(k(key));
  await settle(tester);
}

void main() {
  group('add a source starts with the search', () {
    testWidgets('the search runs at once and lists the cameras by their own name', (tester) async {
      final (_, box) = await _open(tester);
      await tapKey(tester, 'src-add');
      expect(k('src-find'), findsOneWidget);
      expect(k('src-pick'), findsNothing, reason: 'the kind choice is no longer the first step');
      expect(box.seen.where((r) => r.url.path == '/api/live/camera/discover'), hasLength(1));
      expect(find.text('Kamera Mimbar'), findsOneWidget);
      expect(find.text('10.168.1.50'), findsOneWidget);
      expect(find.text('Kamera'), findsOneWidget, reason: 'a camera with no name of its own is "Kamera"');
    });

    testWidgets('"Laptop atau komputer" is a first-level choice next to the found cameras', (tester) async {
      await _open(tester);
      await tapKey(tester, 'src-add');
      expect(k('src-find-laptop'), findsOneWidget);
      await tapKey(tester, 'src-find-laptop');
      expect(k('src-pick'), findsNothing, reason: 'no kind choice in between');
      expect(k('src-form'), findsOneWidget);
      expect(tester.widget<TextField>(k('src-name')).controller!.text, isEmpty);
    });

    testWidgets('one tap, the login, and the form opens with the name and the address filled in; Simpan saves it', (tester) async {
      final (_, box) = await _open(tester);
      await tapKey(tester, 'src-add');
      await tapKey(tester, 'camera-discover-item-10.168.1.50');
      await tester.enterText(k('camera-login-user'), 'siaran');
      await tester.enterText(k('camera-login-pass'), 'rahsia2026');
      await tapKey(tester, 'camera-login-fill');
      expect(k('src-form'), findsOneWidget);
      expect(tester.widget<TextField>(k('src-name')).controller!.text, 'Kamera Mimbar');
      expect(tester.widget<TextField>(k('src-url')).controller!.text, isNot(contains('rahsia2026')), reason: 'the field shows the address masked');
      await tapKey(tester, 'src-save');
      expect(find.text('Disimpan'), findsOneWidget, reason: 'the save is confirmed');
      final posts = box.seen.where((r) => r.method == 'POST' && r.url.path == '/api/live/sources').toList();
      expect(posts, hasLength(1));
      final body = jsonDecode(posts.single.body) as Map<String, dynamic>;
      expect(body['name'], 'Kamera Mimbar');
      expect(body['kind'], 'ipCamera');
      expect(body['url'], contains('10.168.1.50'));
      expect(k('src-list'), findsOneWidget, reason: 'back on the list');
    });

    testWidgets('a wrong login is said and nothing is filled in', (tester) async {
      final (_, box) = await _open(tester);
      box.loginWrong = true;
      await tapKey(tester, 'src-add');
      await tapKey(tester, 'camera-discover-item-10.168.1.50');
      await tester.enterText(k('camera-login-user'), 'siaran');
      await tester.enterText(k('camera-login-pass'), 'salah');
      await tapKey(tester, 'camera-login-fill');
      expect(k('camera-login-error'), findsOneWidget);
      expect(k('src-form'), findsNothing);
    });

    testWidgets('"Tidak jumpa kamera anda?" opens the kind choice, and from there the forms as before', (tester) async {
      await _open(tester);
      await tapKey(tester, 'src-add');
      await tapKey(tester, 'src-find-manual');
      expect(k('src-pick'), findsOneWidget);
      await tapKey(tester, 'src-pick-laptop');
      expect(k('src-form'), findsOneWidget);
    });

    testWidgets('a search that fails still offers the manual way', (tester) async {
      final (_, box) = await _open(tester);
      box.discoverFails = true;
      await tapKey(tester, 'src-add');
      expect(k('src-find'), findsOneWidget);
      expect(k('src-find-manual'), findsOneWidget);
    });

    testWidgets('nothing found says so, with the manual way and a new search', (tester) async {
      final (_, box) = await _open(tester);
      box.cameras = [];
      await tapKey(tester, 'src-add');
      expect(k('camera-discover-empty'), findsOneWidget);
      expect(k('camera-discover-again'), findsOneWidget);
      expect(k('src-find-manual'), findsOneWidget);
    });

    testWidgets('on a cloud session there is no network to search: the kind choice is the first step', (tester) async {
      await _open(tester, overrides: [isCloudGatewayProvider.overrideWithValue(true)]);
      await tapKey(tester, 'src-add');
      expect(k('src-find'), findsNothing);
      expect(k('src-pick'), findsOneWidget);
    });
  });

  group('the old card is gone', () {
    testWidgets('a box without saved sources shows its camera read-only and asks for the MAXCOM update', (tester) async {
      await _open(tester, videoSources: false);
      expect(k('camera-card'), findsNothing);
      expect(k('src-legacy'), findsOneWidget);
      expect(find.text('Kemas kini MAXCOM'), findsWidgets);
      expect(find.text('Kamera Mimbar'), findsWidgets);
      expect(find.text('Simpan'), findsNothing);
      expect(find.byType(TextField), findsNothing, reason: 'nothing to type: it is read-only');
    });
  });
}
