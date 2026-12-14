// "Protokol rangkaian" of the saved camera on the Sumber video page: `liveCamera.transport` (auto, tcp, udp) must stay
// reachable after the Kamera luaran card was replaced. It shows on the detail page of the saved camera (source
// `external`) only, saves at once through the settings route, and respects the read-only rule.

import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:surau_app/app/providers.dart' show gatewayProvider, settingsProvider;
import 'package:surau_app/features/settings_repository.dart';
import 'package:surau_app/features/settings_widgets/video_sources/transport_card.dart';

import 'fakes.dart';
import 'shell/harness.dart';

Finder k(String key) => find.byKey(ValueKey(key));

Map<String, Object?> _rtsp(String id, String name) => {
  'id': id,
  'name': name,
  'kind': 'ipCamera',
  'type': 'rtsp',
  'mode': 'pull',
  'enabled': true,
  'url': 'rtsp://siaran:••••••@10.168.1.50:554/utama',
  'username': 'siaran',
  'hasPassword': true,
  'slot': null,
  'state': 'unknown',
  'lastTest': null,
  'control': null,
};

/// A repository whose device has synced and holds no row for the feature (B4).
class _NoRowRepo extends SettingsRepository {
  _NoRowRepo(super.gateway, {super.onSaved});

  @override
  Future<bool> rowMissing(String feature) async => true;
}

Future<ShellHarness> open(WidgetTester tester, {String? transport, bool noRow = false, String openId = 'external'}) async {
  final h = await pumpShell(
    tester,
    roles: const ['admin'],
    health: {
      ...healthyJson,
      'features': [...(healthyJson['features'] as List), 'videoSources'],
    },
    overrides: [
      if (noRow)
        settingsRepositoryProvider.overrideWith((ref) {
          final g = ref.watch(gatewayProvider);
          return g == null ? null : _NoRowRepo(g, onSaved: () => ref.invalidate(settingsProvider));
        }),
    ],
  );
  h.handlers['GET /api/live/sources'] = (r) async => jsonResponse(200, {
    'sources': [_rtsp('external', 'Kamera Mimbar'), _rtsp('s0000002x', 'Kamera Lain')],
    'max': 8,
    'warnings': <String>[],
  });
  h.settings['liveCamera'] = {'enabled': true, 'name': 'Kamera Mimbar', 'transport': ?transport, 'brightness': 'auto'};
  h.container.invalidate(settingsProvider);
  await settle(tester);
  h.router.go('/settings/liveCamera');
  await settle(tester);
  await tester.tap(k('src-row-$openId'));
  await settle(tester);
  return h;
}

/// "Protokol rangkaian" is one level down, inside "Nama, alamat dan kata laluan": open that fold, then bring the card on screen.
Future<void> _openProtocol(WidgetTester tester) async {
  await reveal(tester, k('src-identity-head'));
  await tester.tap(k('src-identity-head'));
  await settle(tester);
  await reveal(tester, k('camera-transport-card'));
}

String _selected(WidgetTester tester) {
  final seg = tester.widget<SegmentedButton<String>>(find.descendant(of: k('camera-transport-card'), matching: find.byType(SegmentedButton<String>)));
  return seg.selected.single;
}

void main() {
  testWidgets('the saved camera shows Protokol rangkaian with the stored value and its help', (tester) async {
    await open(tester, transport: 'udp');
    await _openProtocol(tester);
    expect(find.text('Protokol rangkaian'), findsOneWidget);
    expect(_selected(tester), 'udp');
  });

  testWidgets('a box that stored nothing shows Automatik', (tester) async {
    await open(tester);
    await _openProtocol(tester);
    expect(_selected(tester), 'auto');
  });

  testWidgets('choosing TCP saves liveCamera.transport alone, at once', (tester) async {
    final h = await open(tester, transport: 'auto');
    await _openProtocol(tester);
    await tester.tap(find.descendant(of: k('camera-transport-card'), matching: find.text('TCP')));
    await settle(tester);
    final puts = h.box.seen.where((r) => r.method == 'PUT' && r.url.path == '/api/settings/liveCamera').toList();
    expect(puts, hasLength(1));
    expect(jsonDecode(puts.single.body), {'transport': 'tcp'});
    expect(_selected(tester), 'tcp');
  });

  testWidgets('the first save of a feature with no stored row sends the whole row', (tester) async {
    final h = await open(tester, transport: 'auto', noRow: true);
    await _openProtocol(tester);
    await tester.tap(find.descendant(of: k('camera-transport-card'), matching: find.text('UDP')));
    await settle(tester);
    final puts = h.box.seen.where((r) => r.method == 'PUT' && r.url.path == '/api/settings/liveCamera').toList();
    expect(puts, hasLength(1));
    final body = jsonDecode(puts.single.body) as Map<String, dynamic>;
    expect(body['transport'], 'udp');
    expect(body.containsKey('enabled'), isTrue);
    expect(body.length, greaterThan(2), reason: 'the whole row, not one key');
  });

  testWidgets('another source does not show the card', (tester) async {
    await open(tester, openId: 's0000002x');
    expect(find.text('Padam sumber ini'), findsOneWidget, reason: 'the detail page of the other source is open');
    expect(k('camera-transport-card'), findsNothing);
  });

  testWidgets('a failed save puts the shown value back', (tester) async {
    final h = await open(tester, transport: 'auto');
    h.handlers['PUT /api/settings/liveCamera'] = (r) async => jsonResponse(500, {'errors': ['x']});
    await _openProtocol(tester);
    await tester.tap(find.descendant(of: k('camera-transport-card'), matching: find.text('TCP')));
    await settle(tester);
    expect(_selected(tester), 'auto');
  });

  testWidgets('a person who cannot write the feature sees the choice disabled', (tester) async {
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: TransportCard(value: 'tcp', readOnly: true, onSave: (_) async => fail('a read-only card must not save')),
        ),
      ),
    );
    final seg = tester.widget<SegmentedButton<String>>(find.byType(SegmentedButton<String>));
    expect(seg.onSelectionChanged, isNull);
    expect(seg.selected.single, 'tcp');
  });
}
