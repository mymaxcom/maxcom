// Templat paparan: the built-in themes with their English names, the active one on top with a live
// preview, Guna tema ini, the count of customised screens, an older box, a read-only role. Golden: theme_gallery.

import 'dart:async';
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:surau_app/app/providers.dart';
import 'package:surau_app/features/registry.g.dart' show builtInThemeIds;
import 'package:surau_app/screens/theme/theme_gallery_screen.dart' show themeBandColours;

import 'package:surau_app/features/theme/theme_api.dart' show themeSupportFullProvider;
import 'package:surau_app/features/theme/theme_providers.dart' show themeSupportProvider;

import '../features/fakes.dart' show jsonResponse;
import '../features/shell/harness.dart';
import '../golden_sizes.dart';

Finder k(String key) => find.byKey(ValueKey(key));

const Map<String, Object?> themedHealth = {
  ...healthyJson,
  'themes': {
    'contract': 1,
    'builtIn': ['default', 'colourful', 'creative', 'oldschool', 'minimal'],
  },
};

Future<ShellHarness> open(
  WidgetTester tester, {
  List<String> roles = const ['admin'],
  Map<String, Object?>? health = themedHealth,
  String active = 'creative',
  Map<String, Object?>? themeStyle,
}) async {
  final h = await pumpShell(tester, roles: roles, health: health);
  h.settings['kioskTemplate'] = {'enabled': true, 'templateId': active};
  if (themeStyle != null) h.settings['themeStyle'] = {'enabled': true, 'packs': <String, Object?>{}, ...themeStyle};
  h.container.invalidate(settingsProvider);
  h.container.invalidate(healthProvider);
  h.router.go('/settings/templat');
  await settle(tester);
  return h;
}

Map<String, dynamic> puts(ShellHarness h) => {
  for (final r in h.box.seen.where((r) => r.method == 'PUT' && r.url.path.startsWith('/api/settings/')))
    r.url.pathSegments.last: jsonDecode(r.body) as Map<String, dynamic>,
};

void main() {
  testWidgets('lists the five built-ins with English names and marks the active one', (tester) async {
    final h = await open(tester);
    expect(h.location, '/settings/templat');
    expect(find.text('Creative'), findsNWidgets(2), reason: 'the active card and the grid');
    for (final name in ['Default', 'Colourful', 'Old School', 'Minimal']) {
      expect(find.text(name), findsOneWidget, reason: name);
    }
    expect(find.text('Aktif'), findsOneWidget);
    expect(find.text('Semua tema (5)'), findsOneWidget);
    await reveal(tester, k('theme-card-minimal'));
    expect(find.text('Terbina dalam MAXCOM'), findsNWidgets(5));
    // The active theme is previewed live, on the Biasa screen, with the surau's own values.
    final req = h.previewRequests.last;
    expect(req.theme!.theme, 'creative');
    expect(req.theme!.screen, 'biasa');
    await expectGoldens(tester, h.app, 'theme_gallery');
  });

  testWidgets('Arabic Art is listed only when every box of the surau has it', (tester) async {
    const six = ['default', 'colourful', 'creative', 'oldschool', 'minimal', 'arabic'];
    const five = ['default', 'colourful', 'creative', 'oldschool', 'minimal'];
    Map<String, Object?> support(List<List<String>> boxes) => {
      'contract': 1,
      'builtIn': six,
      'boxes': [for (final (i, b) in boxes.indexed) {'boxId': 'b$i', 'name': 'Kotak $i', 'contract': 1, 'builtIn': b}],
      'complete': true,
    };
    final h = await open(tester);
    h.handlers['GET /api/themes/support'] = (r) async => jsonResponse(200, support([six, five]));
    h.container.invalidate(themeSupportFullProvider);
    await settle(tester);
    expect(find.text('Arabic Art'), findsNothing);
    h.handlers['GET /api/themes/support'] = (r) async => jsonResponse(200, support([six, six]));
    h.container.invalidate(themeSupportFullProvider);
    await settle(tester);
    await reveal(tester, k('theme-card-arabic'));
    expect(find.text('Arabic Art'), findsOneWidget);
    expect(find.text('BAHARU'), findsOneWidget);
  });

  const five = ['default', 'colourful', 'creative', 'oldschool', 'minimal'];
  const six = [...five, 'arabic'];
  const eight = [...six, 'bar', 'flipboard'];
  Map<String, Object?> support(List<List<String>> boxes) => {
    'contract': 1,
    'builtIn': eight,
    'boxes': [for (final (i, b) in boxes.indexed) {'boxId': 'b$i', 'name': 'Peti $i', 'contract': 1, 'builtIn': b}],
    'complete': true,
  };
  Future<void> answer(WidgetTester tester, ShellHarness h, List<List<String>> boxes) async {
    h.handlers['GET /api/themes/support'] = (r) async => jsonResponse(200, support(boxes));
    h.container.invalidate(themeSupportFullProvider);
    await settle(tester);
  }

  testWidgets('the gallery lists eight built-ins when every box lists eight', (tester) async {
    final h = await open(tester);
    await answer(tester, h, [eight, eight]);
    expect(find.text('Semua tema (8)'), findsOneWidget);
    await reveal(tester, k('theme-card-flipboard'));
    for (final id in builtInThemeIds) {
      expect(k('theme-card-$id'), findsOneWidget, reason: id);
    }
    expect(find.text('Bar'), findsOneWidget);
    expect(find.text('Flipboard'), findsOneWidget);
    expect(find.text('Terbina dalam MAXCOM'), findsNWidgets(8));
    await expectGoldens(tester, h.app, 'theme_gallery_eight');
  });

  testWidgets('bar and flipboard are hidden when one box lists six', (tester) async {
    final h = await open(tester);
    await answer(tester, h, [eight, six]);
    expect(find.text('Semua tema (6)'), findsOneWidget);
    expect(k('theme-card-bar'), findsNothing);
    expect(k('theme-card-flipboard'), findsNothing);
    expect(k('theme-card-arabic'), findsOneWidget);
    // a box that has not answered, or an incomplete list, offers neither
    h.handlers['GET /api/themes/support'] = (r) async => jsonResponse(500, {'error': 'x'});
    h.container.invalidate(themeSupportFullProvider);
    await settle(tester);
    expect(k('theme-card-bar'), findsNothing);
    expect(k('theme-card-flipboard'), findsNothing);
  });

  testWidgets('M1: a failed support read is asked again when the gallery is opened again', (tester) async {
    final h = await open(tester);
    h.handlers['GET /api/themes/support'] = (r) async => jsonResponse(500, {'error': 'x'});
    h.container.invalidate(themeSupportFullProvider);
    await settle(tester);
    expect(k('theme-card-bar'), findsNothing);
    h.handlers['GET /api/themes/support'] = (r) async => jsonResponse(200, support([eight, eight]));
    h.router.go('/settings');
    await settle(tester);
    h.router.go('/settings/templat');
    await settle(tester);
    await reveal(tester, k('theme-card-flipboard'));
    expect(k('theme-card-bar'), findsOneWidget);
    expect(k('theme-card-flipboard'), findsOneWidget);
  });

  testWidgets('M3: while the box answer is still loading the gallery does not say to update MAXCOM', (tester) async {
    final h = await pumpShell(
      tester,
      roles: const ['admin'],
      health: themedHealth,
      overrides: [themeSupportProvider.overrideWith((ref) => Completer<Never>().future)],
    );
    h.router.go('/settings/templat');
    await settle(tester);
    expect(k('theme-needs-update'), findsNothing);
    expect(find.text('Ubah suai'), findsNothing);
  });

  testWidgets('an active bar stays listed on an older box set', (tester) async {
    final h = await open(tester, active: 'bar');
    await answer(tester, h, [eight, six]);
    expect(find.text('Bar'), findsNWidgets(2), reason: 'the active card and the grid');
    expect(k('theme-card-bar'), findsOneWidget);
    expect(k('theme-card-flipboard'), findsNothing);
  });

  testWidgets('bar and flipboard carry the new badge', (tester) async {
    final h = await open(tester);
    await answer(tester, h, [eight]);
    await reveal(tester, k('theme-card-flipboard'));
    expect(find.text('BAHARU'), findsNWidgets(3), reason: 'Arabic Art, Bar and Flipboard');
    for (final id in ['arabic', 'bar', 'flipboard']) {
      expect(find.descendant(of: k('theme-card-$id'), matching: k('theme-new-badge')), findsOneWidget, reason: id);
    }
    expect(find.descendant(of: k('theme-card-minimal'), matching: k('theme-new-badge')), findsNothing);
  });

  test('the band colours exist for every built-in id', () {
    for (final id in builtInThemeIds) {
      expect(themeBandColours[id], isNotNull, reason: id);
      expect(themeBandColours[id], isNotEmpty, reason: id);
    }
    expect(themeBandColours['bar'], const [Color(0xFFFFFFFF), Color(0xFF08347F), Color(0xFFFFD23F)]);
    expect(themeBandColours['flipboard'], const [Color(0xFF0A0A0A), Color(0xFF262626), Color(0xFFFFD400)]);
  });

  testWidgets('Guna tema ini on flipboard saves kioskTemplate and nothing else', (tester) async {
    final h = await open(tester);
    await answer(tester, h, [eight]);
    await reveal(tester, k('theme-card-flipboard'));
    await tester.tap(k('theme-card-flipboard'));
    await settle(tester);
    expect(h.previewRequests.last.theme!.theme, 'flipboard');
    await tester.tap(k('theme-use'));
    await settle(tester);
    expect(puts(h), {
      'kioskTemplate': {'templateId': 'flipboard'},
    });
  });

  testWidgets('Guna tema ini saves kioskTemplate and nothing else', (tester) async {
    final h = await open(tester);
    await reveal(tester, k('theme-card-minimal'));
    await tester.tap(k('theme-card-minimal'));
    await settle(tester);
    expect(h.previewRequests.last.theme!.theme, 'minimal');
    await tester.tap(k('theme-use'));
    await settle(tester);
    expect(puts(h), {
      'kioskTemplate': {'templateId': 'minimal'},
    });
    expect(find.text('Tema ditukar'), findsOneWidget);
  });

  testWidgets('counts customised screens of the active theme', (tester) async {
    await open(
      tester,
      themeStyle: {
        'styles': {
          'creative': {
            'semua': <String, Object?>{},
            'skrin': {
              'kuliah': {'shade': 20},
              'hadis': {'scale': 'L'},
              'ayat': {'align': 'tengah'},
              'poster': {'shade': 10},
            },
          },
        },
      },
    );
    expect(find.text('4 skrin diubah suai.'), findsOneWidget);
  });

  testWidgets('an older box: no Ubah suai, the update notice, built-ins still choosable', (tester) async {
    final h = await open(tester, health: healthyJson);
    expect(find.text('Ubah suai'), findsNothing);
    expect(k('theme-needs-update'), findsOneWidget);
    expect(find.text('Kemas kini MAXCOM di surau untuk mengubah suai tema.'), findsOneWidget);
    await reveal(tester, k('theme-card-oldschool'));
    await tester.tap(k('theme-card-oldschool'));
    await settle(tester);
    expect(k('theme-use'), findsOneWidget);
    expect(h.previewRequests, isNotEmpty);
  });

  testWidgets('a role without settings:write sees the gallery read only', (tester) async {
    await open(tester, roles: const ['ajk']);
    expect(find.text('Ubah suai'), findsNothing);
    expect(find.text('Creative'), findsWidgets);
    await reveal(tester, k('theme-card-minimal'));
    await tester.tap(k('theme-card-minimal'));
    await settle(tester);
    expect(find.text('Gunakan tema ini'), findsNothing);
  });

  testWidgets('Tetapan does not list Gaya tema; Templat paparan opens the gallery', (tester) async {
    final h = await pumpShell(tester, roles: const ['admin'], health: themedHealth);
    h.router.go('/settings');
    await settle(tester);
    // Open every group so every row is built.
    for (final g in ['skrin']) {
      final head = find.byKey(ValueKey('settings-group-$g'));
      if (head.evaluate().isNotEmpty) {
        await tester.ensureVisible(head);
        await tester.tap(head);
        await settle(tester);
      }
    }
    expect(find.text('Gaya tema'), findsNothing);
    expect(k('settings-row-themeStyle'), findsNothing);
    h.router.go('/settings/kioskTemplate');
    await settle(tester);
    expect(h.location, '/settings/templat');
  });
}
