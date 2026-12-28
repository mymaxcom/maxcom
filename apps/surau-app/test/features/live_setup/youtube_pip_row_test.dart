// The switch "Gambar kecil di YouTube" on the YouTube settings page (release 2026.12.2): shown from the Box's health answer
// (`youtubePip {enabled, on, reason}` and the feature `videoPipYoutube`), written with `PUT /api/live/youtube-pip`. A Box that
// cannot shows it grey with the reason; an older Box (no field) shows no switch.

import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:surau_app/app/app_lang.dart';

import '../fakes.dart' show jsonResponse;
import '../shell/harness.dart';

Finder k(String key) => find.byKey(ValueKey(key));

Map<String, Object?> _health({bool feature = true, Map<String, Object?>? row}) => {
  ...healthyJson,
  'features': [...(healthyJson['features']! as List), if (feature) 'videoPipYoutube'],
  'youtubePip': ?row,
};

Map<String, Object?> _row(bool on) => {'enabled': true, 'on': on, 'reason': null};
Map<String, Object?> _grey(String reason) => {'enabled': false, 'on': false, 'reason': reason};

const _title = 'Gambar kecil di YouTube';
const _note = 'MAXCOM bekerja lebih kuat. Jika terlalu sibuk, YouTube kembali kepada gambar utama dan TV tidak terjejas.';
const _weak = 'MAXCOM ini tidak cukup kuat untuk menggabungkan dua gambar.';

Future<ShellHarness> _open(WidgetTester tester, Map<String, Object?> health, {AppLang lang = AppLang.ms, String page = 'liveYoutube'}) async {
  final h = await pumpShell(
    tester,
    roles: const ['admin'],
    features: const {'liveYoutube': true},
    health: health,
    overrides: [appLangStoreProvider.overrideWithValue(MemoryAppLangStore(lang))],
  );
  tester.view.physicalSize = const Size(700, 6000);
  tester.view.devicePixelRatio = 1.0;
  addTearDown(tester.view.resetPhysicalSize);
  addTearDown(tester.view.resetDevicePixelRatio);
  h.router.go('/settings/$page');
  await settle(tester);
  return h;
}

Finder get _switchFinder => find.descendant(of: k('youtube-pip'), matching: find.byType(Switch));
Switch _switch(WidgetTester tester) => tester.widget<Switch>(_switchFinder);

void main() {
  testWidgets('an older Box (no field) has no switch, and other pages never have it', (tester) async {
    await _open(tester, _health(feature: false));
    expect(k('youtube-pip'), findsNothing);
    expect(k('feature-switch'), findsOneWidget);
  });

  testWidgets('only on the YouTube page', (tester) async {
    await _open(tester, _health(row: _row(false)), page: 'liveOnKiosk');
    expect(k('youtube-pip'), findsNothing);
  });

  testWidgets('off: the words of the approved drawing, no note; a tap sends {on:true} and shows the answer with the note', (tester) async {
    final h = await _open(tester, _health(row: _row(false)));
    expect(find.text(_title), findsOneWidget);
    expect(find.text('YouTube memaparkan gambar utama sahaja.'), findsOneWidget);
    expect(find.text(_note), findsNothing);
    expect(_switch(tester).value, isFalse);
    final calls = <Object?>[];
    h.handlers['PUT /api/live/youtube-pip'] = (r) async {
      calls.add(jsonDecode(r.body));
      h.health = _health(row: _row(true));
      return jsonResponse(200, {'youtubePip': _row(true)});
    };
    await tester.tap(_switchFinder);
    await settle(tester);
    expect(calls, [
      {'on': true},
    ]);
    expect(_switch(tester).value, isTrue);
    expect(find.text('Kedua-dua gambar dihantar ke YouTube.'), findsOneWidget);
    expect(find.text(_note), findsOneWidget);
  });

  testWidgets('a failed write puts the old value back and says so', (tester) async {
    final h = await _open(tester, _health(row: _row(false)));
    h.handlers['PUT /api/live/youtube-pip'] = (r) async => jsonResponse(500, {
      'errors': ['x'],
    });
    await tester.tap(_switchFinder);
    await settle(tester);
    expect(_switch(tester).value, isFalse);
    expect(find.text('Pilihan tidak dapat disimpan. Cuba lagi.'), findsOneWidget);
  });

  const reasons = {
    'encoder': _weak,
    'something_new': _weak,
    'box_slow': '$_weak Semasa ujian, Box ini menjadi terlalu perlahan untuk menjawab arahan.',
    'not_checked': 'Sedang menyemak. Pilihan ini berubah sendiri apabila semakan selesai.',
    'phone_sends': 'Telefon menghantar gambar terus ke YouTube dalam siaran ini.',
  };
  for (final e in reasons.entries) {
    testWidgets('grey with the reason ${e.key}', (tester) async {
      await _open(tester, _health(feature: e.key == 'phone_sends', row: _grey(e.key)));
      expect(find.text(_title), findsOneWidget);
      expect(find.text(e.value), findsOneWidget);
      expect(find.text(_note), findsNothing);
      expect(_switch(tester).onChanged, isNull);
      expect(_switch(tester).value, isFalse);
    });
  }

  testWidgets('grey but saved on: it stands on with the reason, can be turned off, and then cannot be turned on', (tester) async {
    final h = await _open(tester, _health(row: {'enabled': false, 'on': true, 'reason': 'phone_sends'}));
    expect(_switch(tester).value, isTrue);
    expect(find.text('Telefon menghantar gambar terus ke YouTube dalam siaran ini.'), findsOneWidget);
    expect(find.text(_note), findsNothing);
    final calls = <Object?>[];
    h.handlers['PUT /api/live/youtube-pip'] = (r) async {
      calls.add(jsonDecode(r.body));
      h.health = _health(row: _grey('phone_sends'));
      return jsonResponse(200, {'youtubePip': _grey('phone_sends')});
    };
    await tester.tap(_switchFinder);
    await settle(tester);
    expect(calls, [
      {'on': false},
    ]);
    expect(_switch(tester).value, isFalse);
    expect(_switch(tester).onChanged, isNull);
  });

  testWidgets('English and Arabic', (tester) async {
    final h = await _open(tester, _health(row: _row(true)), lang: AppLang.en);
    expect(find.text('Small picture on YouTube'), findsOneWidget);
    expect(find.text('Both pictures are sent to YouTube.'), findsOneWidget);
    await h.container.read(appLangProvider.notifier).set(AppLang.ar);
    await settle(tester);
    expect(find.text('الصورة الصغيرة على YouTube'), findsOneWidget);
  });
}
