// What a Box can do, in "Butiran sistem" (2026.12.1, box capability levels part 3): the level in words, when it was
// measured, one plain reason for each level not reached, the admin's lower limit ("Had Box ini"), "Ukur semula", the numbers
// behind "Butiran teknikal" for the MAXCOM Administrator, and the two refusals of the Box wired to their words. Three
// languages, and pictures of the section on the phone and the two iPad sizes.

import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:surau_app/app/app_lang.dart';
import 'package:surau_app/app/providers.dart' show isCloudGatewayProvider;
import 'package:surau_app/box/box_client.dart';
import 'package:surau_app/features/common/error_text.dart';
import 'package:surau_app/features/live/fake_publisher.dart';
import 'package:surau_app/features/live/live_screen.dart' show livePublisherProvider;
import 'package:surau_app/features/shell/capability_words.dart';
import 'package:surau_app/l10n/generated/s.dart';
import 'package:surau_app/sync/live_only.dart' show isBoxLocalOnly;

import '../../golden_sizes.dart';
import '../fakes.dart' show jsonResponse;
import 'harness.dart';

const _reasons = [
  'android_no_encoder',
  'no_ffmpeg',
  'no_encoder',
  'no_hardware_encoder',
  'few_processors',
  'little_memory',
  'encoder_behind',
  'box_slow',
  'memory_low',
  'not_measured',
  'unreliable',
  'limited_by_admin',
];

final _locales = <String, S>{
  'ms': lookupS(const Locale('ms')),
  'en': lookupS(const Locale('en')),
  'ar': lookupS(const Locale('ar')),
};

Map<String, Object?> _trial(String encoder, {String outcome = 'done', int out = 250}) => {
  'outcome': outcome,
  'encoder': encoder,
  'seconds': 10,
  'framesIn': 250,
  'framesOut': out,
  'longestGapMs': 56,
  'loopDelayP99Ms': 22.4,
  'healthWorstMs': 120,
  'freeMemoryMinBytes': 8584000000,
  'elapsedMs': 10400,
};

/// The block of a Box at the surau. 14:00 UTC is 22:00 on the test clock's day.
Map<String, Object?> _cap({
  String level = 'reencode',
  List<Map<String, String>> refused = const [
    {'level': 'pip', 'reason': 'box_slow'},
  ],
  String? measuredAt = '2026-11-04T14:00:00.000Z',
  String? limit,
  bool unreliable = false,
  String? measuring,
  bool reported = false,
  bool numbers = true,
}) => {
  'level': level,
  'refused': refused,
  'measuredAt': measuredAt,
  'limit': limit,
  'unreliable': unreliable,
  'measuring': measuring,
  'numbers': numbers && !reported ? {'reencode': _trial('libx264'), 'pip': _trial('h264_qsv', outcome: 'timeout', out: 120)} : null,
  'facts': reported ? null : {'processors': 4, 'memoryMb': 3800, 'hardwareEncoder': 'h264_qsv'},
  if (reported) 'reported': true,
};

Finder _k(String key) => find.byKey(ValueKey(key));

Future<ShellHarness> _open(
  WidgetTester tester, {
  List<String> roles = const ['superadmin'],
  Map<String, Object?>? capability,
  bool cloud = false,
  AppLang lang = AppLang.ms,
  GoldenSize size = GoldenSize.phone,
}) async {
  final h = await pumpShell(
    tester,
    roles: roles,
    health: {...healthyJson, 'name': 'box1-Surau Contoh', 'capability': ?capability},
    overrides: [livePublisherProvider.overrideWithValue(FakePublisher()), if (cloud) isCloudGatewayProvider.overrideWithValue(true)],
  );
  if (lang != AppLang.ms) await h.container.read(appLangProvider.notifier).set(lang);
  await pumpAtSize(tester, h.app, size);
  await tester.tap(_k('dash-system-toggle'));
  await settle(tester);
  if (capability != null) await reveal(tester, _k('capability-section'));
  return h;
}

String _textOf(WidgetTester tester, String key) => tester.widget<Text>(find.descendant(of: _k(key), matching: find.byType(Text)).first).data!;

void main() {
  group('the words', () {
    test('every reason code has its own sentence in each language, plain and without a dash or an arrow', () {
      for (final l in _locales.entries) {
        final seen = <String>{};
        for (final code in _reasons) {
          final t = capabilityReasonWords(l.value, code);
          expect(t, isNotNull, reason: '$code/${l.key}');
          expect(t!.trim(), isNotEmpty);
          expect(t, isNot(matches(RegExp('[\u2012-\u2015\u2192\u2248\u2190\u2194]'))), reason: '$code/${l.key}');
          expect(seen.add(t), isTrue, reason: 'each reason reads differently ($code/${l.key})');
        }
      }
    });

    test('the live warning of the step-down reads in every language, and says the picture is copied now', () {
      final titles = <String>{};
      for (final l in _locales.entries) {
        expect(l.value.liveWarnStepDownTitle.trim(), isNotEmpty, reason: l.key);
        expect(l.value.liveWarnStepDownBody.trim(), isNotEmpty, reason: l.key);
        expect(l.value.liveWarnStepDownBody, isNot(matches(RegExp('[\u2012-\u2015\u2192\u2248]'))), reason: l.key);
        titles.add(l.value.liveWarnStepDownTitle);
      }
      expect(titles.length, 3);
      expect(_locales['en']!.liveWarnStepDownBody, contains('copied as is'));
    });

    test('the native read of 9 Dec: the labels say what their value is', () {
      final ms = _locales['ms']!, en = _locales['en']!, ar = _locales['ar']!;
      // a label beside "Belum diukur" must not say "measured" again
      expect(ms.capMeasuredLabel, 'Ukuran terakhir');
      expect(en.capMeasuredLabel, 'Last measured');
      // the value is the slowest reply of the health check, in ms
      expect(ms.capNumHealth, 'Jawapan kesihatan paling lambat');
      expect(en.capNumHealth, 'Slowest health reply');
      expect(ar.capNumHealth, 'أبطأ استجابة لفحص الحالة');
      // a gap in time between frames ("jurang" is a valley or a difference)
      expect(ms.capNumGap, 'Selang terpanjang antara bingkai');
      expect(en.capNumGap, 'Longest gap between frames');
      expect(ar.capNumGap, 'أطول انقطاع بين الإطارات');
      expect(en.capNumTrialPip, 'Two-picture trial');
      expect(ms.liveWarnStepDownBody, startsWith('Box tidak cukup pantas untuk kod semula.'));
      expect(ms.capReasonUnreliable, contains('siaran langsung'));
      expect(ms.capReasonUnreliable, endsWith('baru-baru ini.'));
      expect(en.capReasonUnreliable, endsWith('The level comes back when the Box is measured again.'));
      expect(ar.capReasonUnreliable, isNot(contains('بثوث')));
      expect(ms.capLimitHelp, endsWith('tahap yang diukur.'));
      expect(ar.capLimitHelp, endsWith('المستوى المَقيس.'));
      expect(en.capReasonNoFfmpeg, endsWith('missing from this Box.'));
      expect(en.capReasonNoEncoder, endsWith('missing from this Box.'));
    });

    test('an unknown reason or level has no words, and never fails', () {
      for (final s in _locales.values) {
        expect(capabilityReasonWords(s, 'from_the_future'), isNull);
        expect(capabilityReasonWords(s, null), isNull);
        expect(capabilityLevelWords(s, 'quad'), isNull);
      }
    });

    test('the three levels in BM, English and Arabic', () {
      expect([for (final l in capabilityLevels) capabilityLevelWords(_locales['ms']!, l)], ['Asas', 'Kod semula', 'Dua gambar']);
      expect([for (final l in capabilityLevels) capabilityLevelWords(_locales['en']!, l)], ['Basic', 'Re-encode', 'Two pictures']);
      expect([for (final l in capabilityLevels) capabilityLevelWords(_locales['ar']!, l)], ['أساسي', 'إعادة ترميز', 'صورتان']);
    });

    test('the two older pip codes read as the Android reason where they mean it', () {
      expect(capabilityReasonWords(_locales['ms']!, 'android'), capabilityReasonWords(_locales['ms']!, 'android_no_encoder'));
      expect(capabilityReasonWords(_locales['ms']!, 'encoder'), isNull);
    });

    test('the limit choices stop at the level measured', () {
      List<String?> choices(String measured) => capabilityLimitChoices(measured);
      expect(choices('basic'), [null, 'basic']);
      expect(choices('reencode'), [null, 'basic', 'reencode']);
      expect(choices('pip'), [null, 'basic', 'reencode']);
    });

    test('the reason a feature is not offered is the Box refusal of that level, in words', () {
      final c = CapabilityDto.maybe(_cap(level: 'basic', refused: [
        {'level': 'reencode', 'reason': 'android_no_encoder'},
        {'level': 'pip', 'reason': 'android_no_encoder'},
      ]));
      final ms = _locales['ms']!;
      expect(reencodeUnavailableWords(ms, c), 'Kod semula tidak tersedia. Box Android tidak dapat mengekod video. Gunakan Salin terus.');
      expect(reencodeUnavailableWords(_locales['en']!, c), 'Re-encode is not available. An Android Box cannot encode video. Use Copy as is.');
      expect(reencodeUnavailableWords(_locales['ar']!, c), contains('جهاز Box'));
      expect(reencodeUnavailableWords(ms, CapabilityDto.maybe(_cap(level: 'pip', refused: const []))), isNull);
      expect(reencodeUnavailableWords(ms, null), isNull);
      expect(reencodeUnavailableWords(ms, CapabilityDto.maybe(_cap(level: 'basic', refused: [{'level': 'reencode', 'reason': 'from_the_future'}]))), isNull);
      expect(pipUnavailableWords(ms, 'box_slow'), capabilityReasonWords(ms, 'box_slow'));
      expect(pipUnavailableWords(ms, null), isNull);
    });

    test('the cloud has no capability route: the limit and the measurement never go to it', () {
      expect(isBoxLocalOnly('PUT', '/api/box/capability/limit'), isTrue);
      expect(isBoxLocalOnly('POST', '/api/box/capability/measure'), isTrue);
    });
  });

  group('Butiran sistem', () {
    testWidgets('an older box sends nothing about levels: nothing is shown', (tester) async {
      await _open(tester);
      expect(_k('capability-section'), findsNothing);
      expect(find.text('Keupayaan Box'), findsNothing);
    });

    for (final (lang, level, words) in [
      (AppLang.ms, 'basic', 'Asas'),
      (AppLang.ms, 'reencode', 'Kod semula'),
      (AppLang.ms, 'pip', 'Dua gambar'),
      (AppLang.en, 'basic', 'Basic'),
      (AppLang.en, 'reencode', 'Re-encode'),
      (AppLang.en, 'pip', 'Two pictures'),
      (AppLang.ar, 'basic', 'أساسي'),
      (AppLang.ar, 'reencode', 'إعادة ترميز'),
      (AppLang.ar, 'pip', 'صورتان'),
    ]) {
      testWidgets('the level $level reads "$words" (${lang.name})', (tester) async {
        await _open(
          tester,
          lang: lang,
          capability: _cap(
            level: level,
            refused: [
              for (final l in capabilityLevels.skip(capabilityLevels.indexOf(level) + 1)) {'level': l, 'reason': 'box_slow'},
            ],
          ),
        );
        expect(_textOf(tester, 'capability-level'), words);
      });
    }

    testWidgets('when it was measured, in the app words; never measured and measuring read as such', (tester) async {
      await _open(tester, capability: _cap());
      expect(_textOf(tester, 'capability-measured'), '10:00 malam');
    });

    testWidgets('never measured says so', (tester) async {
      await _open(tester, capability: _cap(measuredAt: null));
      expect(_textOf(tester, 'capability-measured'), 'Belum diukur');
    });

    testWidgets('"sedang diukur" while a trial runs; a queued one says it waits for an idle Box', (tester) async {
      await _open(tester, capability: _cap(measuring: 'running'));
      expect(find.text('Sedang diukur'), findsOneWidget);
      expect(find.text('Akan diukur apabila Box tidak sibuk'), findsNothing);
    });

    testWidgets('a queued trial says it runs when the Box is idle', (tester) async {
      await _open(tester, capability: _cap(measuring: 'queued'));
      expect(find.text('Akan diukur apabila Box tidak sibuk'), findsOneWidget);
      expect(find.text('Sedang diukur'), findsNothing);
    });

    testWidgets('each level not reached has ONE reason, in the person\'s language', (tester) async {
      await _open(tester, capability: _cap(level: 'basic', refused: [
        {'level': 'reencode', 'reason': 'no_encoder'},
        {'level': 'pip', 'reason': 'no_encoder'},
      ]));
      expect(find.text('Tidak tersedia'), findsOneWidget);
      expect(find.descendant(of: _k('capability-refused-reencode'), matching: find.text('Kod semula')), findsOneWidget);
      expect(find.descendant(of: _k('capability-refused-reencode'), matching: find.text('Pengekod video tiada pada Box ini.')), findsOneWidget);
      expect(find.descendant(of: _k('capability-refused-pip'), matching: find.text('Dua gambar')), findsOneWidget);
      expect(find.descendant(of: _k('capability-refused-pip'), matching: find.text('Pengekod video tiada pada Box ini.')), findsOneWidget);
    });

    testWidgets('a Box that reaches the top says nothing is unavailable', (tester) async {
      await _open(tester, capability: _cap(level: 'pip', refused: const []));
      expect(find.text('Tidak tersedia'), findsNothing);
      expect(_k('capability-refused-pip'), findsNothing);
    });

    testWidgets('a reason this app does not know is left out, and the section still draws', (tester) async {
      await _open(tester, capability: _cap(level: 'basic', refused: [
        {'level': 'reencode', 'reason': 'from_the_future'},
        {'level': 'pip', 'reason': 'few_processors'},
      ]));
      expect(_k('capability-refused-reencode'), findsNothing);
      expect(find.text('Box ini mempunyai terlalu sedikit pemproses.'), findsOneWidget);
      expect(_textOf(tester, 'capability-level'), 'Asas');
    });

    for (final (lang, reason) in [
      (AppLang.ms, 'Semasa ujian, Box ini menjadi terlalu perlahan untuk menjawab arahan.'),
      (AppLang.en, 'During the test, this Box became too slow to answer commands.'),
      (AppLang.ar, 'أثناء الاختبار، أصبح جهاز Box هذا أبطأ من أن يستجيب للأوامر.'),
    ]) {
      testWidgets('the reason of the second picture, ${lang.name}', (tester) async {
        await _open(tester, lang: lang, capability: _cap());
        expect(find.descendant(of: _k('capability-refused-pip'), matching: find.text(reason)), findsOneWidget);
      });
    }

    testWidgets('"unreliable" and "limited by the admin" read naturally', (tester) async {
      await _open(tester, capability: _cap(level: 'reencode', limit: 'reencode', unreliable: true, refused: [
        {'level': 'pip', 'reason': 'unreliable'},
      ]));
      expect(find.text('Tahap ini terpaksa diturunkan beberapa kali dalam siaran langsung baru-baru ini.'), findsOneWidget);
    });

    testWidgets('the cloud: only the level and "as the Box last reported"', (tester) async {
      await _open(
        tester,
        roles: const ['superadmin'],
        cloud: true,
        capability: _cap(level: 'pip', refused: const [], measuredAt: null, reported: true),
      );
      expect(_textOf(tester, 'capability-level'), 'Dua gambar');
      expect(find.text('Seperti yang dilaporkan oleh Box kali terakhir'), findsOneWidget);
      expect(_k('capability-measured'), findsNothing);
      expect(_k('capability-measure'), findsNothing);
      expect(_k('capability-numbers'), findsNothing);
      expect(find.text('Tidak tersedia'), findsNothing);
      expect(_k('capability-limit-basic'), findsNothing);
      // the admin's limit is shown read only, with where it can be changed
      expect(find.text('Had ini hanya boleh diubah di Wi-Fi surau.'), findsOneWidget);
    });

    testWidgets('on the cloud an ordinary person sees the level and nothing about the limit', (tester) async {
      await _open(tester, roles: const ['ajk'], cloud: true, capability: _cap(level: 'basic', refused: const [], measuredAt: null, reported: true));
      expect(_textOf(tester, 'capability-level'), 'Asas');
      expect(find.text('Had ini hanya boleh diubah di Wi-Fi surau.'), findsNothing);
    });
  });

  group('who sees what', () {
    testWidgets('the MAXCOM Administrator sees the limit, "Ukur semula" and the numbers', (tester) async {
      await _open(tester, roles: const ['superadmin'], capability: _cap());
      expect(find.text('Had Box ini'), findsOneWidget);
      expect(_k('capability-measure'), findsOneWidget);
      expect(_k('capability-numbers'), findsOneWidget);
    });

    testWidgets('an admin sees the limit but neither "Ukur semula" nor the numbers', (tester) async {
      await _open(tester, roles: const ['admin'], capability: _cap());
      expect(find.text('Had Box ini'), findsOneWidget);
      expect(_k('capability-limit-basic'), findsOneWidget);
      expect(_k('capability-measure'), findsNothing);
      expect(_k('capability-numbers'), findsNothing);
      expect(_textOf(tester, 'capability-level'), 'Kod semula');
    });

    testWidgets('someone else reads the level and the reasons only', (tester) async {
      await _open(tester, roles: const ['ajk'], capability: _cap());
      expect(_textOf(tester, 'capability-level'), 'Kod semula');
      expect(find.text('Semasa ujian, Box ini menjadi terlalu perlahan untuk menjawab arahan.'), findsOneWidget);
      expect(find.text('Had Box ini'), findsNothing);
      expect(_k('capability-limit-basic'), findsNothing);
      expect(_k('capability-measure'), findsNothing);
      expect(_k('capability-numbers'), findsNothing);
    });

    testWidgets('the numbers are folded; they open to facts and trials', (tester) async {
      await _open(tester, roles: const ['superadmin'], capability: _cap());
      expect(find.descendant(of: _k('capability-numbers'), matching: find.text('Pemproses')), findsNothing);
      await tester.tap(find.descendant(of: _k('capability-numbers'), matching: find.text('Butiran teknikal')));
      await settle(tester);
      Finder inNumbers(String t) => find.descendant(of: _k('capability-numbers'), matching: find.text(t));
      expect(inNumbers('Pemproses'), findsOneWidget);
      expect(inNumbers('4'), findsOneWidget);
      expect(inNumbers('3800 MB'), findsOneWidget);
      expect(inNumbers('h264_qsv'), findsOneWidget);
      expect(inNumbers('Ujian kod semula: Bingkai'), findsOneWidget);
      expect(inNumbers('250 / 250'), findsOneWidget);
      expect(inNumbers('120 / 250'), findsOneWidget);
      expect(inNumbers('Ujian dua gambar: Keputusan'), findsOneWidget);
      expect(inNumbers('Tamat masa'), findsOneWidget);
      expect(inNumbers('Selesai'), findsOneWidget);
      expect(inNumbers('56 ms'), findsNWidgets(2));
      expect(inNumbers('8186 MB'), findsNWidgets(2));
    });
  });

  group('Had Box ini', () {
    testWidgets('the choices go up to the measured level and "Ikut ukuran" returns to the measure', (tester) async {
      final h = await _open(tester, roles: const ['admin'], capability: _cap(level: 'reencode', refused: [
        {'level': 'pip', 'reason': 'box_slow'},
      ]));
      expect(_k('capability-limit-follow'), findsOneWidget);
      expect(_k('capability-limit-basic'), findsOneWidget);
      expect(_k('capability-limit-reencode'), findsOneWidget);
      expect(_k('capability-limit-pip'), findsNothing, reason: 'the top of the ladder is "Ikut ukuran"');
      h.handlers['PUT /api/box/capability/limit'] = (r) async => jsonResponse(200, {'capability': _cap(level: 'basic', limit: 'basic')});
      await tester.tap(_k('capability-limit-basic'));
      await settle(tester);
      final put = h.box.seen.singleWhere((r) => r.method == 'PUT' && r.url.path == '/api/box/capability/limit');
      expect(jsonDecode(put.body), {'limit': 'basic'});
    });

    testWidgets('a Box that measured only the basic level offers nothing above it', (tester) async {
      await _open(tester, roles: const ['admin'], capability: _cap(level: 'basic', refused: [
        {'level': 'reencode', 'reason': 'no_encoder'},
        {'level': 'pip', 'reason': 'no_encoder'},
      ]));
      expect(_k('capability-limit-basic'), findsOneWidget);
      expect(_k('capability-limit-reencode'), findsNothing);
      expect(_k('capability-limit-pip'), findsNothing);
    });

    testWidgets('a limit set lowers the level but the choices still reach what was measured', (tester) async {
      final h = await _open(tester, roles: const ['admin'], capability: _cap(level: 'basic', limit: 'basic', refused: [
        {'level': 'reencode', 'reason': 'limited_by_admin'},
        {'level': 'pip', 'reason': 'limited_by_admin'},
      ]));
      expect(find.text('Pentadbir menetapkan had yang lebih rendah untuk Box ini.'), findsNWidgets(2));
      expect(_k('capability-limit-reencode'), findsOneWidget);
      h.handlers['PUT /api/box/capability/limit'] = (r) async => jsonResponse(200, {'capability': _cap()});
      await tester.tap(_k('capability-limit-follow'));
      await settle(tester);
      final put = h.box.seen.singleWhere((r) => r.method == 'PUT' && r.url.path == '/api/box/capability/limit');
      expect(jsonDecode(put.body), {'limit': null});
    });

    testWidgets('the health is read again after a change', (tester) async {
      final h = await _open(tester, roles: const ['admin'], capability: _cap());
      h.handlers['PUT /api/box/capability/limit'] = (r) async => jsonResponse(200, {'capability': _cap(level: 'basic', limit: 'basic')});
      final before = h.box.seen.where((r) => r.url.path == '/api/health').length;
      await tester.tap(_k('capability-limit-basic'));
      await settle(tester);
      expect(h.box.seen.where((r) => r.url.path == '/api/health').length, greaterThan(before));
    });

    for (final (status, code, text) in [
      (404, 'capability_unavailable', 'Box ini tidak mengukur keupayaannya.'),
      (409, 'capability_not_ready', 'Box ini belum selesai membaca butirannya. Cuba lagi sebentar lagi.'),
      (429, 'too_many', 'Terlalu banyak percubaan. Tunggu sebentar dan cuba lagi.'),
    ]) {
      testWidgets('the refusal $code is worded', (tester) async {
        final h = await _open(tester, roles: const ['admin'], capability: _cap());
        h.handlers['PUT /api/box/capability/limit'] = (r) async => jsonResponse(status, {'errors': ['sentence of the Box'], 'code': code});
        await tester.tap(_k('capability-limit-basic'));
        await settle(tester);
        expect(find.descendant(of: _k('capability-error'), matching: find.text(text)), findsOneWidget);
        expect(find.text('sentence of the Box'), findsNothing);
      });
    }

    test('the codes of the two refusals read in every language from the one table', () {
      for (final code in ['capability_unavailable', 'capability_not_ready', 'too_many']) {
        final texts = <String>{};
        for (final l in _locales.entries) {
          final t = errorText(l.value, BoxError(409, 'sentence of the Box', code: code));
          expect(t, isNot('sentence of the Box'), reason: '$code/${l.key}');
          expect(t.trim(), isNotEmpty);
          texts.add(t);
        }
        expect(texts.length, 3, reason: code);
      }
    });
  });

  group('Ukur semula', () {
    testWidgets('asks the Box and says it will run when the Box is idle', (tester) async {
      final h = await _open(tester, roles: const ['superadmin'], capability: _cap());
      h.handlers['POST /api/box/capability/measure'] = (r) async => jsonResponse(202, {'capability': _cap(measuring: 'queued')});
      expect(find.text('Akan diukur apabila Box tidak sibuk'), findsNothing);
      await tester.tap(_k('capability-measure'));
      await settle(tester);
      expect(h.box.seen.where((r) => r.method == 'POST' && r.url.path == '/api/box/capability/measure'), hasLength(1));
      expect(find.text('Akan diukur apabila Box tidak sibuk'), findsOneWidget);
    });

    testWidgets('while a trial is asked for or running the button waits', (tester) async {
      final h = await _open(tester, roles: const ['superadmin'], capability: _cap(measuring: 'running'));
      await tester.tap(_k('capability-measure'));
      await settle(tester);
      expect(h.box.seen.where((r) => r.url.path == '/api/box/capability/measure'), isEmpty);
    });

    testWidgets('a refusal is worded', (tester) async {
      final h = await _open(tester, roles: const ['superadmin'], capability: _cap());
      h.handlers['POST /api/box/capability/measure'] = (r) async => jsonResponse(429, {'errors': ['x'], 'code': 'too_many'});
      await tester.tap(_k('capability-measure'));
      await settle(tester);
      expect(find.descendant(of: _k('capability-error'), matching: find.text('Terlalu banyak percubaan. Tunggu sebentar dan cuba lagi.')), findsOneWidget);
    });
  });

  group('goldens', () {
    for (final (name, lang) in [('bm', AppLang.ms), ('en', AppLang.en), ('ar', AppLang.ar)]) {
      for (final size in GoldenSize.values) {
        testWidgets('the section, $name, ${size.name}', (tester) async {
          final h = await _open(tester, lang: lang, size: size, capability: _cap());
          await expectLater(find.byWidget(h.app), matchesGoldenFile('box_capability_${name}_${size.name}.png'));
        });
      }
    }
  });
}
