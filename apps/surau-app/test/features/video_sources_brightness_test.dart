// "Kecerahan gambar" on the Sumber video page (a box with saved sources): the picture brightness of every live must
// stay reachable after Task 11 replaced the Kamera luaran card, with its saved value, saved at once through the
// settings route, and disabled for a person who cannot write the feature.

import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:surau_app/app/providers.dart' show settingsProvider;
import 'package:surau_app/features/settings_widgets/brightness_card.dart';

import 'fakes.dart';
import 'shell/harness.dart';

Finder k(String key) => find.byKey(ValueKey(key));

Future<ShellHarness> open(WidgetTester tester, {String? brightness}) async {
  final h = await pumpShell(
    tester,
    roles: const ['admin'],
    health: {
      ...healthyJson,
      'features': [...(healthyJson['features'] as List), 'videoSources'],
    },
  );
  h.handlers['GET /api/live/sources'] = (r) async => jsonResponse(200, {'sources': <Object?>[], 'max': 8, 'warnings': <String>[]});
  h.settings['liveCamera'] = {'enabled': true, 'name': 'Kamera Mimbar', 'transport': 'auto', 'brightness': ?brightness};
  h.container.invalidate(settingsProvider);
  await settle(tester);
  h.router.go('/settings/liveCamera');
  await settle(tester);
  return h;
}

void main() {
  testWidgets('the Sumber video page shows Kecerahan gambar with the saved value', (tester) async {
    await open(tester, brightness: 'bright');
    expect(k('src-empty'), findsOneWidget, reason: 'this is the new page, not the old card');
    expect(k('camera-card'), findsNothing);
    await reveal(tester, k('camera-brightness-card'));
    expect(find.text('Kecerahan gambar'), findsOneWidget);
    final seg = tester.widget<DropdownMenu<String>>(find.descendant(of: k('camera-brightness-card'), matching: find.byType(DropdownMenu<String>)));
    expect(seg.initialSelection, 'bright');
  });

  testWidgets('a box that stored nothing shows Automatik', (tester) async {
    await open(tester);
    await reveal(tester, k('camera-brightness-card'));
    final seg = tester.widget<DropdownMenu<String>>(find.descendant(of: k('camera-brightness-card'), matching: find.byType(DropdownMenu<String>)));
    expect(seg.initialSelection, 'auto');
  });

  testWidgets('choosing another value saves liveCamera.brightness at once', (tester) async {
    final h = await open(tester, brightness: 'auto');
    await reveal(tester, k('camera-brightness-card'));
    await tester.tap(find.descendant(of: k('camera-brightness-card'), matching: find.text('Automatik')));
    await settle(tester);
    await tester.tap(find.text('Cerah').last);
    await settle(tester);
    final puts = h.box.seen.where((r) => r.method == 'PUT' && r.url.path == '/api/settings/liveCamera').toList();
    expect(puts, hasLength(1));
    expect(jsonDecode(puts.single.body), {'brightness': 'bright'});
    await reveal(tester, k('camera-brightness-card'));
    final seg = tester.widget<DropdownMenu<String>>(find.descendant(of: k('camera-brightness-card'), matching: find.byType(DropdownMenu<String>)));
    expect(seg.initialSelection, 'bright', reason: 'the page shows what was saved');
  });

  testWidgets('a person who cannot write the feature sees the choice disabled', (tester) async {
    // The page itself needs live:settings, which always carries the write; the card still takes the rule from the caller.
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: BrightnessCard(value: 'normal', readOnly: true, onChanged: (_) => fail('a read-only card must not change')),
        ),
      ),
    );
    final seg = tester.widget<DropdownMenu<String>>(find.byType(DropdownMenu<String>));
    expect(seg.enabled, isFalse);
    expect(seg.initialSelection, 'normal');
  });
}
