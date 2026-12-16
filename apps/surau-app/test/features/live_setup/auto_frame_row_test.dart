// The automatic framing row on the live gear page (release 2026.12.1): one switch, shown from the Box's health answer
// (`videoAutoFrame` feature and `autoFrame {enabled, on, reason}`), written with `PUT /api/live/auto-frame`. A Box that
// cannot shows the same row grey with the reason; an older Box (no field) shows no row.

import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:surau_app/app/app_lang.dart';
import 'package:surau_app/features/live/fake_publisher.dart';
import 'package:surau_app/features/live/live_controller.dart';

import '../../golden_sizes.dart';
import '../fakes.dart' show jsonResponse;
import '../shell/harness.dart';

Finder k(String key) => find.byKey(ValueKey(key));

Map<String, Object?> _health({bool feature = true, Map<String, Object?>? autoFrame}) => {
  ...healthyJson,
  'features': [...(healthyJson['features']! as List), if (feature) 'videoAutoFrame'],
  'autoFrame': ?autoFrame,
};

Map<String, Object?> _on() => {'enabled': true, 'on': true, 'reason': null};
Map<String, Object?> _off() => {'enabled': true, 'on': false, 'reason': null};
Map<String, Object?> _grey(String reason) => {'enabled': false, 'on': false, 'reason': reason};

Future<ShellHarness> _open(WidgetTester tester, Map<String, Object?> health, {AppLang lang = AppLang.ms}) async {
  final h = await pumpShell(
    tester,
    roles: const ['admin'],
    health: health,
    overrides: [
      livePublisherProvider.overrideWithValue(FakePublisher()),
      liveBoxProvider.overrideWith(() => LiveBoxNotifier(const LiveBoxStatus())),
      appLangStoreProvider.overrideWithValue(MemoryAppLangStore(lang)),
    ],
  );
  tester.view.physicalSize = const Size(700, 6000);
  tester.view.devicePixelRatio = 1.0;
  addTearDown(tester.view.resetPhysicalSize);
  addTearDown(tester.view.resetDevicePixelRatio);
  h.router.go('/live');
  await settle(tester);
  await tester.tap(k('live-setup-gear'));
  await settle(tester);
  return h;
}

Switch _switch(WidgetTester tester) => tester.widget<Switch>(find.descendant(of: k('live-auto-frame'), matching: find.byType(Switch)));

void main() {
  group('the row', () {
    testWidgets('an older Box (no field) has no row', (tester) async {
      await _open(tester, _health(feature: false));
      expect(k('live-auto-frame'), findsNothing);
      expect(k('live-settings-liveCamera'), findsOneWidget);
    });

    testWidgets('on by default: the row sits under the video sources, with the mockup words and the switch on', (tester) async {
      await _open(tester, _health(autoFrame: _on()));
      expect(k('live-auto-frame'), findsOneWidget);
      expect(find.text('Besarkan penceramah secara automatik'), findsOneWidget);
      expect(find.text('Gambar siaran dipotong supaya penceramah memenuhi skrin. Untuk TV, YouTube dan rakaman.'), findsOneWidget);
      expect(_switch(tester).value, isTrue);
      expect(_switch(tester).onChanged, isNotNull);
      expect(tester.getTopLeft(k('live-auto-frame')).dy, greaterThan(tester.getTopLeft(k('live-settings-liveCamera')).dy));
      expect(tester.getTopLeft(k('live-auto-frame')).dy, lessThan(tester.getTopLeft(k('live-settings-audio')).dy));
    });

    testWidgets('a tap sends PUT /api/live/auto-frame with {on:false} and shows the Box\'s answer', (tester) async {
      final h = await _open(tester, _health(autoFrame: _on()));
      final calls = <Map<String, dynamic>>[];
      h.handlers['PUT /api/live/auto-frame'] = (r) async {
        calls.add(jsonDecode(r.body) as Map<String, dynamic>);
        h.health = _health(autoFrame: _off());
        return jsonResponse(200, {'autoFrame': _off()});
      };
      await tester.tap(find.descendant(of: k('live-auto-frame'), matching: find.byType(Switch)));
      await settle(tester);
      expect(calls, [
        {'on': false},
      ]);
      expect(_switch(tester).value, isFalse);
    });

    testWidgets('a refused write (409) puts the row grey with the reason the Box gives', (tester) async {
      final h = await _open(tester, _health(autoFrame: _on()));
      h.handlers['PUT /api/live/auto-frame'] = (r) async {
        h.health = _health(autoFrame: _grey('detector_failed'));
        return jsonResponse(409, {
          'errors': ['x'],
          'code': 'auto_frame_unavailable',
        });
      };
      await tester.tap(find.descendant(of: k('live-auto-frame'), matching: find.byType(Switch)));
      await settle(tester);
      expect(_switch(tester).onChanged, isNull);
      expect(find.text('Pengesan penceramah tidak bersedia pada Box ini.'), findsOneWidget);
    });

    testWidgets('a failed write puts the old value back and says so', (tester) async {
      final h = await _open(tester, _health(autoFrame: _on()));
      h.handlers['PUT /api/live/auto-frame'] = (r) async => jsonResponse(500, {
        'errors': ['x'],
      });
      await tester.tap(find.descendant(of: k('live-auto-frame'), matching: find.byType(Switch)));
      await settle(tester);
      expect(_switch(tester).value, isTrue);
      expect(find.text('Pilihan tidak dapat disimpan. Cuba lagi.'), findsOneWidget);
    });

    const reasons = {
      'android': 'Tidak tersedia pada MAXCOM ini. Box Android tidak boleh menyediakan gambar yang dipotong.',
      'platform': 'Tidak tersedia pada MAXCOM ini. Box Android tidak boleh menyediakan gambar yang dipotong.',
      'level': 'Tidak tersedia pada MAXCOM ini. Perlu tahap "Dua gambar", yang belum dicapai oleh Box ini.',
      'weak': 'Tidak tersedia pada MAXCOM ini. Box ini kurang kuat untuk membesarkan penceramah semasa siaran.',
      'not_checked': 'Sedang menyemak. Pilihan ini berubah sendiri apabila semakan selesai.',
      'detector_missing': 'Pengesan penceramah tidak bersedia pada Box ini.',
      'detector_slow': 'Pengesan penceramah tidak bersedia pada Box ini.',
      'detector_failed': 'Pengesan penceramah tidak bersedia pada Box ini.',
      'something_new': 'Tidak tersedia pada MAXCOM ini.',
    };
    for (final e in reasons.entries) {
      testWidgets('grey with the reason ${e.key}', (tester) async {
        await _open(tester, _health(feature: e.key != 'android', autoFrame: _grey(e.key)));
        expect(k('live-auto-frame'), findsOneWidget);
        expect(find.text('Besarkan penceramah secara automatik'), findsOneWidget);
        expect(find.text(e.value), findsOneWidget);
        expect(_switch(tester).onChanged, isNull);
        expect(_switch(tester).value, isFalse);
      });
    }

    testWidgets('English and Arabic', (tester) async {
      final h = await _open(tester, _health(autoFrame: _on()), lang: AppLang.en);
      expect(find.text('Enlarge the preacher automatically'), findsOneWidget);
      await h.container.read(appLangProvider.notifier).set(AppLang.ar);
      await settle(tester);
      expect(find.text('تكبير الخطيب تلقائيًا'), findsOneWidget);
    });

    testWidgets('no word of the row names the technique behind it', (tester) async {
      await _open(tester, _health(autoFrame: _on()));
      final texts = find.descendant(of: k('live-auto-frame'), matching: find.byType(Text)).evaluate().map((e) => (e.widget as Text).data!).join(' ');
      expect(RegExp(r'\b(AI|model|machine learning|artificial)\b', caseSensitive: false).hasMatch(texts), isFalse);
    });
  });

  group('goldens', () {
    testWidgets('live_setup_auto_frame_on', (tester) async {
      final h = await _open(tester, _health(autoFrame: _on()));
      await expectGoldens(tester, h.app, 'live_setup_auto_frame_on', sizes: const [GoldenSize.phone]);
    });

    testWidgets('live_setup_auto_frame_off', (tester) async {
      final h = await _open(tester, _health(autoFrame: _off()));
      await expectGoldens(tester, h.app, 'live_setup_auto_frame_off', sizes: const [GoldenSize.phone]);
    });

    testWidgets('live_setup_auto_frame_grey', (tester) async {
      final h = await _open(tester, _health(feature: false, autoFrame: _grey('android')));
      await expectGoldens(tester, h.app, 'live_setup_auto_frame_grey', sizes: const [GoldenSize.phone]);
    });
  });
}
