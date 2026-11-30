// Dhuha in the admin app: the day's time by the same rule as core, the three
// alarm switches with their own labels and a hint, the feature's ranges, and
// the day sheet showing a computed time marked as computed.

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:surau_app/app/app_lang.dart';
import 'package:surau_app/features/labels.dart';
import 'package:surau_app/features/prayer/day_sheet.dart';
import 'package:surau_app/features/prayer/location_screen.dart' show prayerRepositoryProvider;
import 'package:surau_app/features/prayer/dhuha_time.dart';
import 'package:surau_app/features/prayer/prayer_repository.dart';
import 'package:surau_app/features/registry.g.dart';
import 'package:surau_app/features/validate.dart';
import 'package:surau_app/app/providers.dart';
import 'package:surau_app/features/shell/read_cache.dart';
import 'package:surau_app/l10n/generated/s.dart';

class _Settings extends SettingsNotifier {
  _Settings(this.minutes);
  final int? minutes;
  @override
  Future<Read<Map<String, dynamic>>?> build() async => minutes == null
      ? null
      : Read<Map<String, dynamic>>({'dhuha': {'minutesAfterSyuruk': minutes}}, at: DateTime(2026), stale: false);
}

const _times = {'syuruk': '06:55', 'zohor': '13:00'};

void main() {
  group('dhuhaTimeOfDay (core dhuhaTimeOf)', () {
    test('uses the source value strictly between syuruk and zohor', () {
      expect(dhuhaTimeOfDay(_times, '07:21'), (time: '07:21', computed: false));
      expect(dhuhaTimeOfDay(_times, '06:56'), (time: '06:56', computed: false));
      expect(dhuhaTimeOfDay(_times, '12:59'), (time: '12:59', computed: false));
    });
    test('computes syuruk plus the minutes when there is none', () {
      expect(dhuhaTimeOfDay(_times, null), (time: '07:23', computed: true));
      expect(dhuhaTimeOfDay(_times, null, minutesAfterSyuruk: 15), (time: '07:10', computed: true));
      expect(dhuhaTimeOfDay(_times, null, minutesAfterSyuruk: 60), (time: '07:55', computed: true));
    });
    test('ignores an invalid source value', () {
      for (final bad in ['06:55', '13:00', '06:00', '14:00', '7:21', 'xx', '24:10', '']) {
        expect(dhuhaTimeOfDay(_times, bad), (time: '07:23', computed: true), reason: bad);
      }
    });
    test('null when it cannot fall before zohor or syuruk is unreadable', () {
      expect(dhuhaTimeOfDay({'syuruk': '12:40', 'zohor': '13:00'}, null), isNull);
      expect(dhuhaTimeOfDay({'syuruk': 'bad', 'zohor': '13:00'}, null), isNull);
      expect(dhuhaTimeOfDay({'zohor': '13:00'}, null), isNull);
    });
    test('minutes from the box settings, default 28', () {
      expect(dhuhaMinutesFromSettings(null), 28);
      expect(dhuhaMinutesFromSettings({'dhuha': {'minutesAfterSyuruk': 40}}), 40);
      expect(dhuhaMinutesFromSettings({'dhuha': {'minutesAfterSyuruk': 'x'}}), 28);
    });
  });

  group('the feature', () {
    final f = features.firstWhere((x) => x.key == 'dhuha');
    test('is off by default with the agreed defaults', () {
      expect(f.defaultEnabled, isFalse);
      expect(f.defaults, {'durationMinutes': 2, 'beep': false, 'minutesAfterSyuruk': 28});
      expect(features.firstWhere((x) => x.key == 'isyraq').defaults['beep'], false);
    });
    test('ranges: duration 1 to 30 and minutes after syuruk 15 to 60, for dhuha only', () {
      bool ok(String k, Object? patch) => validateFeatureSettings(k, patch).ok;
      expect(ok('dhuha', {'durationMinutes': 1}), isTrue);
      expect(ok('dhuha', {'durationMinutes': 30}), isTrue);
      expect(ok('dhuha', {'durationMinutes': 0}), isFalse);
      expect(ok('dhuha', {'durationMinutes': 31}), isFalse);
      expect(ok('dhuha', {'minutesAfterSyuruk': 15}), isTrue);
      expect(ok('dhuha', {'minutesAfterSyuruk': 60}), isTrue);
      expect(ok('dhuha', {'minutesAfterSyuruk': 14}), isFalse);
      expect(ok('dhuha', {'minutesAfterSyuruk': 61}), isFalse);
      expect(ok('isyraq', {'minutesAfterSyuruk': 10, 'durationMinutes': 0}), isTrue);
    });
    test('name and description in three languages', () {
      expect(featureLabel(f, AppLang.ms), 'Waktu dhuha');
      expect(featureLabel(f, AppLang.en), 'Dhuha time');
      expect(featureLabel(f, AppLang.ar), isNotEmpty);
      for (final l in AppLang.values) {
        expect(featureDesc('dhuha', l), isNotEmpty, reason: '$l');
      }
    });
  });

  group('the three alarm switches', () {
    const want = {
      'syurukWarning': ('Bunyi penggera syuruk', 'Sunrise alarm sound'),
      'isyraq': ('Bunyi penggera isyraq', 'Isyraq alarm sound'),
      'dhuha': ('Bunyi penggera dhuha', 'Dhuha alarm sound'),
    };
    test('each has its own label, never the generic one, and a hint about the global switches', () {
      final seen = <String>{};
      for (final e in want.entries) {
        expect(featureSettingLabel(e.key, 'beep', AppLang.ms), e.value.$1);
        expect(featureSettingLabel(e.key, 'beep', AppLang.en), e.value.$2);
        final ar = featureSettingLabel(e.key, 'beep', AppLang.ar);
        expect(RegExp(r'[؀-ۿ]').hasMatch(ar), isTrue);
        expect(ar, isNot(settingLabel('beep', AppLang.ar)));
        seen.add(ar);
        for (final l in AppLang.values) {
          expect(featureSettingHelp(e.key, 'beep', l), isNotNull, reason: '${e.key} $l');
        }
      }
      expect(seen.length, 3);
      expect(featureSettingHelp('syurukWarning', 'beep', AppLang.en), contains('Beeps'));
      // the other features keep the generic label
      expect(featureSettingLabel('azanCountdown', 'beep', AppLang.ms), 'Bunyi amaran');
    });
  });

  group('the day sheet', () {
    Future<void> show(WidgetTester tester, ResolvedDay day, {int? minutes}) async {
      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            prayerRepositoryProvider.overrideWithValue(null),
            settingsProvider.overrideWith(() => _Settings(minutes)),
          ],
          child: MaterialApp(
            localizationsDelegates: S.localizationsDelegates,
            supportedLocales: S.supportedLocales,
            locale: const Locale('ms'),
            home: Scaffold(body: DaySheet(day: day)),
          ),
        ),
      );
      await tester.pump();
    }

    ResolvedDay day({String? dhuha}) => ResolvedDay(
      date: '2026-11-03',
      times: const {
        'imsak': '05:38', 'subuh': '05:48', 'syuruk': '06:55', 'zohor': '13:00',
        'asar': '16:20', 'maghrib': '18:58', 'isyak': '20:09',
      },
      dhuha: dhuha,
    );

    testWidgets('the source time shows as it is, not marked', (tester) async {
      await show(tester, day(dhuha: '07:21'));
      expect(tester.widget<Text>(find.byKey(const ValueKey('pd-dhuha-time'))).data, '07:21');
      expect(find.byKey(const ValueKey('pd-dhuha-computed')), findsNothing);
    });

    testWidgets('no source time: the computed time shows, marked as computed', (tester) async {
      await show(tester, day());
      expect(tester.widget<Text>(find.byKey(const ValueKey('pd-dhuha-time'))).data, '07:23');
      expect(tester.widget<Text>(find.byKey(const ValueKey('pd-dhuha-computed'))).data, 'Kiraan');
    });

    testWidgets('the computed time follows the minutes the surau set for Dhuha', (tester) async {
      await show(tester, day(), minutes: 40);
      expect(tester.widget<Text>(find.byKey(const ValueKey('pd-dhuha-time'))).data, '07:35');
    });

    testWidgets('a source time outside syuruk and zohor is ignored: computed instead', (tester) async {
      await show(tester, day(dhuha: '14:00'));
      expect(tester.widget<Text>(find.byKey(const ValueKey('pd-dhuha-time'))).data, '07:23');
      expect(find.byKey(const ValueKey('pd-dhuha-computed')), findsOneWidget);
    });
  });
}
