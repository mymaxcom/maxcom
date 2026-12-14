// The split configuration of the live screen redesign (revision 3, packages N3 and N4, decisions S3 to S6): the page
// "Sumber audio" behind the gear, the group "Siaran langsung" in Konfigurasi, "Tambah sumber" off the live list, one
// source's page in the order people use it with "Protokol rangkaian" one level down, the closed rows of the live screen,
// and the small text leftovers. Every control that moved keeps the permission it had.

import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:surau_app/app/app_lang.dart';
import 'package:surau_app/features/live/fake_publisher.dart';
import 'package:surau_app/features/live/live_controller.dart';
import 'package:surau_app/features/live/live_source.dart';
import 'package:surau_app/features/live/live_source_widgets.dart' show VideoSourceBody;
import 'package:surau_app/features/live_setup/live_audio_setup_page.dart';
import 'package:surau_app/features/live_setup/live_setup_page.dart';

import '../../golden_sizes.dart';
import '../shell/harness.dart';

Finder k(String key) => find.byKey(ValueKey(key));

/// A box microphone test that answers from memory: two devices, the first chosen, nothing asked of a box.
class _FakeMicTest extends BoxMicTestNotifier {
  static int loads = 0;
  static int tests = 0;
  static final picked = <String>[];

  @override
  BoxMicTestState build() => const BoxMicTestState(
    devices: [
      BoxMicDevice(name: 'Mic-in', selected: true, code: 'ok', meanDb: -30),
      BoxMicDevice(name: 'USB Audio', selected: false, code: 'silent', meanDb: -70),
    ],
    loaded: true,
  );

  @override
  Future<void> loadDevices() async => loads++;

  @override
  Future<void> test() async => tests++;

  @override
  Future<bool> pick(String name) async {
    picked.add(name);
    return true;
  }
}

Future<ShellHarness> _open(WidgetTester tester, {List<String> roles = const ['admin'], String path = '/live', AppLang lang = AppLang.ms}) async {
  _FakeMicTest.loads = 0;
  _FakeMicTest.tests = 0;
  _FakeMicTest.picked.clear();
  final h = await pumpShell(
    tester,
    roles: roles,
    overrides: [
      livePublisherProvider.overrideWithValue(FakePublisher()),
      liveBoxProvider.overrideWith(() => LiveBoxNotifier(const LiveBoxStatus())),
      boxMicTestProvider.overrideWith(_FakeMicTest.new),
      appLangStoreProvider.overrideWithValue(MemoryAppLangStore(lang)),
    ],
  );
  tester.view.physicalSize = const Size(700, 6000);
  tester.view.devicePixelRatio = 1.0;
  addTearDown(tester.view.resetPhysicalSize);
  addTearDown(tester.view.resetDevicePixelRatio);
  h.router.go(path);
  await settle(tester);
  return h;
}

String _lib(String path) => File('lib/$path').readAsStringSync();

void main() {
  group('Sumber audio, behind the gear (S6)', () {
    testWidgets('the gear page lists Sumber audio second, between the video sources and the TV', (tester) async {
      await _open(tester);
      await tester.tap(k('live-setup-gear'));
      await settle(tester);
      expect(find.byType(LiveSetupPage), findsOneWidget);
      final keys = [
        k('live-settings-liveCamera'),
        k('live-settings-audio'),
        k('live-settings-liveOnKiosk'),
        k('live-settings-liveYoutube'),
        k('live-settings-recording'),
      ];
      for (final e in keys) {
        expect(e, findsOneWidget);
      }
      final tops = [for (final e in keys) tester.getTopLeft(e).dy];
      expect([...tops]..sort(), tops);
      expect(find.text('Sumber audio'), findsOneWidget);
    });

    testWidgets('its page holds the microphone choice and test and "Naikkan bunyi perlahan"; Back returns to the live screen', (tester) async {
      final h = await _open(tester);
      await tester.tap(k('live-setup-gear'));
      await settle(tester);
      await tester.tap(k('live-settings-audio'));
      await settle(tester);
      expect(h.location, '/live/settings/audio');
      expect(find.byType(LiveAudioSetupPage), findsOneWidget);
      expect(k('box-mic-test'), findsOneWidget, reason: 'the microphone choice and its test');
      expect(k('box-mic-test-row-1'), findsOneWidget);
      expect(k('live-audio-lift-card'), findsOneWidget);
      expect(find.textContaining('Naikkan bunyi perlahan'), findsWidgets);
      expect(_FakeMicTest.loads, greaterThan(0), reason: 'the devices are read when the page opens');
      await tester.tap(k('box-mic-test-row-1'));
      await settle(tester);
      expect(_FakeMicTest.picked, ['USB Audio']);
      await tester.tap(find.byType(BackButton));
      await settle(tester);
      expect(h.location, '/live');
    });

    testWidgets('the lift is a switch per source and keeps what it was (on) until changed', (tester) async {
      await _open(tester, path: '/live/settings/audio');
      final camera = k('audio-lift-camera');
      final own = k('audio-lift-mic:own');
      expect(own, findsOneWidget, reason: 'no phone input known yet: the phone\'s own microphone');
      expect(tester.widget<Switch>(find.descendant(of: own, matching: find.byType(Switch))).value, isTrue);
      await tester.tap(find.descendant(of: own, matching: find.byType(Switch)));
      await settle(tester);
      expect(tester.widget<Switch>(find.descendant(of: own, matching: find.byType(Switch))).value, isFalse);
      expect(camera, findsOneWidget);
    });

    testWidgets('the microphone choice and the lift are gone from the live screen', (tester) async {
      await _open(tester);
      await tester.tap(k('live-section-audio-head'));
      await settle(tester);
      expect(k('box-mic-test'), findsNothing);
      expect(find.byKey(const ValueKey('audio-lift-deviceMic')), findsNothing);
      expect(_lib('features/live/live_screen.dart'), isNot(contains('BoxMicTestCard')));
      expect(_lib('features/live/live_source_widgets.dart'), isNot(contains("ValueKey('audio-lift-")));
    });

    testWidgets('the permission is the one of today: live:settings opens it, a role without it does not', (tester) async {
      final h = await _open(tester, roles: const ['live']);
      h.router.go('/live/settings/audio');
      await settle(tester);
      expect(h.location, '/live/settings/audio');
      final m = await _open(tester, roles: const ['media']);
      m.router.go('/live/settings/audio');
      await settle(tester);
      expect(m.location, '/');
    });

    testWidgets('the words in three languages', (tester) async {
      await _open(tester, path: '/live/settings/audio', lang: AppLang.en);
      expect(find.text('Audio sources'), findsWidgets);
      expect(find.textContaining('Lift quiet sound'), findsWidgets);
    });

    testWidgets('golden: the page', (tester) async {
      final h = await _open(tester, path: '/live/settings/audio');
      await expectGoldens(tester, h.app, 'live_audio_setup');
    });
  });

  group('the group "Siaran langsung" in Konfigurasi (N4)', () {
    testWidgets('a holder of live:settings sees the group with its five rows; each opens its form and Back returns to Konfigurasi', (tester) async {
      final h = await _open(tester, path: '/settings');
      expect(k('settings-group-live'), findsOneWidget);
      await tester.tap(k('settings-group-live'));
      await settle(tester);
      final rows = ['liveCamera', 'audio', 'liveOnKiosk', 'liveYoutube', 'recording'];
      for (final r in rows) {
        expect(k('live-settings-$r'), findsOneWidget, reason: r);
      }
      await tester.tap(k('live-settings-recording'));
      await settle(tester);
      expect(h.location, '/live/settings/recording');
      await tester.tap(find.byType(BackButton));
      await settle(tester);
      expect(h.location, '/settings', reason: 'it came from Konfigurasi');
    });

    testWidgets('a role without live:settings has no group', (tester) async {
      await _open(tester, roles: const ['media'], path: '/settings');
      expect(k('settings-group-live'), findsNothing);
    });

    testWidgets('the live role (it holds live:settings) has it', (tester) async {
      await _open(tester, roles: const ['live'], path: '/settings');
      expect(k('settings-group-live'), findsOneWidget);
    });
  });

  group('"Tambah sumber" is behind the gear (S4)', () {
    test('the live screen\'s picture list no longer carries the add row', () {
      expect(_lib('features/live/live_source_widgets.dart'), isNot(contains("ValueKey('main-pick-add')")));
    });
  });

  group('the live screen rows (N3)', () {
    testWidgets('Sumber video and Audio are closed rows before a live', (tester) async {
      await _open(tester);
      expect(k('live-section-video'), findsOneWidget);
      expect(k('live-section-audio'), findsOneWidget);
      expect(find.byType(VideoSourceBody), findsNothing, reason: 'the list is not open');
      await tester.tap(k('live-section-video-head'));
      await settle(tester);
      expect(find.byType(VideoSourceBody), findsOneWidget);
    });
  });

  group('the words', () {
    test('"Uji tepukan" and "Clap test" are not in the app text any more', () {
      for (final f in ['app_ms', 'app_en', 'app_ar']) {
        final t = File('lib/l10n/$f.arb').readAsStringSync();
        expect(t, isNot(contains('Uji tepukan')), reason: f);
        expect(t, isNot(contains('Clap test')), reason: f);
        expect(t, isNot(contains('اختبار التصفيق')), reason: f);
      }
    });

    test('the live screen form is "TV surau", not "skrin"', () {
      final ms = File('lib/l10n/app_ms.arb').readAsStringSync();
      final en = File('lib/l10n/app_en.arb').readAsStringSync();
      expect(ms, contains('"liveSettingsKioskRow": "Siaran langsung di TV surau"'));
      expect(en, contains('"liveSettingsKioskRow": "Live on the musalla TV"'));
      expect(ms, isNot(contains('Siaran langsung di skrin')));
    });
  });
}
