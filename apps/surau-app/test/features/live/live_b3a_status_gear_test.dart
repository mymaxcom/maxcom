// Build 3, B3-A and B3-G (design-live-redesign.md, Revision 3): the three buttons Skrin, YouTube and Rakam carry the
// state of their destination (one calculation, findings 1, 14, 15), the duplicate "Keluaran" rows and the stats strip
// go (finding 28), one "Kongsi" (finding 7), and the gear in the header opens the plain "Siaran langsung" setup page in
// place of the "Tetapan siaran" fold.

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:surau_app/app/app_lang.dart';
import 'package:surau_app/features/live/fake_publisher.dart';
import 'package:surau_app/features/live/live_screen.dart';
import 'package:surau_app/features/live/publisher.dart';
import 'package:surau_app/features/live_setup/live_setup_page.dart';

import '../../golden_sizes.dart';
import '../shell/harness.dart';

Finder k(String key) => find.byKey(ValueKey(key));

const _signedIn = LiveBoxStatus(youtube: YoutubeAccount.signedIn('Surau Contoh'));

class _Live {
  _Live(this.h, this.pub);

  final ShellHarness h;
  final FakePublisher pub;

  LiveBoxNotifier get box => h.container.read(liveBoxProvider.notifier);

  /// The engine says [state]; a starting live folds the screen by itself, so it is opened again.
  Future<void> emit(WidgetTester tester, PublisherState state) async {
    pub.emit(state);
    await settle(tester);
    h.container.read(liveFoldedProvider.notifier).set(false);
    await settle(tester);
  }
}

Future<_Live> _open(WidgetTester tester, {List<String> roles = const ['live'], LiveBoxStatus box = _signedIn, String path = '/live'}) async {
  final pub = FakePublisher();
  final h = await pumpShell(
    tester,
    roles: roles,
    overrides: [
      livePublisherProvider.overrideWithValue(pub),
      liveBoxProvider.overrideWith(() => LiveBoxNotifier(box)),
    ],
  );
  // a tall window builds the whole list: "absent" means absent, not off screen
  tester.view.physicalSize = const Size(700, 6000);
  tester.view.devicePixelRatio = 1.0;
  addTearDown(tester.view.resetPhysicalSize);
  addTearDown(tester.view.resetDevicePixelRatio);
  h.router.go(path);
  await settle(tester);
  return _Live(h, pub);
}

PublisherState _running({
  OutputState? kiosk = OutputState.up,
  OutputState? youtube = OutputState.up,
  RecordingState recording = const RecordingState(on: true, segments: 2, bytes: 1395864371),
}) => PublisherState(
  phase: PublisherPhase.live,
  outputs: PublisherOutputs(kiosk: kiosk, youtube: youtube),
  recording: recording,
  stats: const StreamStats(bitrateKbps: 2450, fps: 30, rttMs: 18),
  durationSec: 1421,
);

/// The badge of a destination pill: `on` (tick), `warn` ("!"), `off` (dash) or `unknown` ("?").
String _badge(WidgetTester tester, String dest) {
  final badges = find.descendant(
    of: k('live-dest-$dest'),
    matching: find.byWidgetPredicate((w) => w.key is ValueKey<String> && (w.key! as ValueKey<String>).value.startsWith('live-dest-badge-')),
  );
  expect(badges, findsOneWidget, reason: dest);
  return (tester.widget(badges).key! as ValueKey<String>).value.substring('live-dest-badge-'.length);
}

void main() {
  group('B3-A the three buttons are the status', () {
    testWidgets('the "Keluaran" rows are gone before and during the live; the pills say where it goes', (tester) async {
      final t = await _open(tester);
      expect(k('live-section-out'), findsNothing, reason: 'the folded "Ke mana siaran pergi" card repeats the pills');
      await t.emit(tester, _running());
      for (final row in ['live-kiosk', 'live-youtube', 'live-recording']) {
        expect(k(row), findsNothing, reason: row);
      }
      expect(_badge(tester, 'kiosk'), 'on');
      expect(_badge(tester, 'youtube'), 'on', reason: 'the engine sends to YouTube: the pill says so, as the row did');
      expect(_badge(tester, 'recording'), 'on');
    });

    testWidgets('a YouTube leg that is down or retrying shows "!" on the YouTube pill', (tester) async {
      final t = await _open(tester);
      await t.emit(tester, _running(youtube: OutputState.down));
      expect(_badge(tester, 'youtube'), 'warn');
      await t.emit(tester, _running(youtube: const OutputState(OutputPhase.retrying, retryInSec: 5)));
      expect(_badge(tester, 'youtube'), 'warn');
      await t.emit(tester, _running());
      expect(_badge(tester, 'youtube'), 'on');
    });

    testWidgets('a live without YouTube shows the dash on the YouTube pill', (tester) async {
      final t = await _open(tester);
      await t.emit(tester, _running(youtube: null));
      expect(_badge(tester, 'youtube'), 'off');
    });

    testWidgets('a screen leg that is down shows "!" on Skrin', (tester) async {
      final t = await _open(tester);
      await t.emit(tester, _running(kiosk: OutputState.down));
      expect(_badge(tester, 'kiosk'), 'warn');
    });

    testWidgets('a recording that stopped on its own (storage low) shows "!" on Rakam', (tester) async {
      final t = await _open(tester);
      await t.emit(tester, _running(recording: const RecordingState(on: true, segments: 1, bytes: 10, lastError: 'storage_low')));
      expect(_badge(tester, 'recording'), 'warn');
    });

    testWidgets('[finding 14] an engine error is an error on the picture, never "Sedia"', (tester) async {
      final t = await _open(tester);
      await t.emit(tester, const PublisherState(phase: PublisherPhase.error));
      expect(k('live-preview-error'), findsOneWidget);
      expect(find.descendant(of: k('live-preview-error'), matching: find.text('Siaran tidak dapat dimulakan')), findsOneWidget);
      expect(find.text('Sedia'), findsNothing);
    });

    testWidgets('[finding 15] another admin\'s live: the pills show what that live sends, not "Sedia"', (tester) async {
      final t = await _open(tester);
      t.box.set(
        _signedIn.copyWith(
          otherLive: const OtherLive(sessionId: 's9', starter: 'iPad Ustaz Ali', video: 'phone'),
          sessionKiosk: true,
          sessionYoutube: true,
          youtubeLeg: OutputState.down,
          sessionRecording: false,
        ),
      );
      await settle(tester);
      expect(find.text('Sedia'), findsNothing);
      expect(_badge(tester, 'kiosk'), 'on');
      expect(_badge(tester, 'youtube'), 'warn');
      expect(_badge(tester, 'recording'), 'off');
      // the sheet tells the detail; nothing in it can be switched from this phone
      await tester.tap(k('live-dest-kiosk'));
      await settle(tester);
      expect(k('live-dest-sheet'), findsOneWidget);
      expect(tester.widget<Switch>(k('live-dest-kiosk-switch')).onChanged, isNull);
      expect(tester.widget<Switch>(k('live-dest-recording-switch')).onChanged, isNull);
    });

    testWidgets('[finding 28] only "Tempoh" stays under the picture', (tester) async {
      final t = await _open(tester);
      expect(find.text('Tempoh'), findsOneWidget);
      expect(find.text('Kadar bit'), findsNothing);
      expect(find.text('Bingkai sesaat'), findsNothing);
      await t.emit(tester, _running());
      expect(find.text('Tempoh'), findsOneWidget);
      expect(find.text('Kadar bit'), findsNothing);
      expect(find.text('Bingkai sesaat'), findsNothing);
    });

    testWidgets('[finding 7] one "Kongsi" during the live: the banner\'s', (tester) async {
      final t = await _open(tester, box: _signedIn.copyWith(watchUrl: 'https://www.youtube.com/watch?v=AAAAAAAAAAA', sessionId: 's1'));
      await t.emit(tester, _running());
      expect(k('live-notice-banner-share'), findsOneWidget);
      expect(k('live-notice-share'), findsNothing);
      expect(find.text('Kongsi pautan'), findsOneWidget);
    });
  });

  group('B3-G the gear', () {
    testWidgets('a holder of live:settings has the gear beside the status icon; the fold is gone', (tester) async {
      await _open(tester);
      final gear = k('live-setup-gear');
      expect(find.descendant(of: find.byType(AppBar), matching: gear), findsOneWidget);
      expect(tester.widget<Tooltip>(gear).message, 'Tetapan siaran');
      // beside the status icon: just before the box icon in the same bar
      expect(tester.getTopRight(gear).dx, lessThanOrEqualTo(tester.getTopLeft(k('link-box')).dx));
      expect(k('live-section-set'), findsNothing);
      expect(k('live-settings-liveCamera'), findsNothing);
    });

    testWidgets('its label speaks English and Arabic', (tester) async {
      final t = await _open(tester);
      await t.h.container.read(appLangProvider.notifier).set(AppLang.en);
      await settle(tester);
      expect(tester.widget<Tooltip>(k('live-setup-gear')).message, 'Live settings');
      await t.h.container.read(appLangProvider.notifier).set(AppLang.ar);
      await settle(tester);
      expect(tester.widget<Tooltip>(k('live-setup-gear')).message, 'إعدادات البث');
    });

    testWidgets('the gear opens "Siaran langsung" with the entries in order; each opens today\'s form', (tester) async {
      final t = await _open(tester, roles: const ['admin']);
      await tester.tap(k('live-setup-gear'));
      await settle(tester);
      expect(find.byType(LiveSetupPage), findsOneWidget);
      expect(find.descendant(of: find.byType(AppBar), matching: find.text('Siaran langsung')), findsWidgets);
      final entries = [
        k('live-settings-liveCamera'),
        k('live-settings-liveOnKiosk'),
        k('live-settings-liveYoutube'),
        k('live-settings-recording'),
        k('live-youtube-account'),
      ];
      for (final e in entries) {
        expect(e, findsOneWidget);
      }
      final tops = [for (final e in entries) tester.getTopLeft(e).dy];
      expect([...tops]..sort(), tops);
      await tester.tap(k('live-settings-recording'));
      await settle(tester);
      expect(t.h.location, '/live/settings/recording');
      expect(k('feature-recording'), findsOneWidget, reason: 'the same form screen as before');
    });

    testWidgets('Back on the page returns to the live screen', (tester) async {
      final t = await _open(tester);
      await tester.tap(k('live-setup-gear'));
      await settle(tester);
      expect(find.byType(LiveSetupPage), findsOneWidget);
      await tester.tap(find.byType(BackButton));
      await settle(tester);
      expect(find.byType(LiveSetupPage), findsNothing);
      expect(t.h.location, '/live');
      expect(k('live-setup-gear'), findsOneWidget);
    });

    testWidgets('Konfigurasi\'s pointer (?tetapan=1) opens the page', (tester) async {
      await _open(tester, path: '/live?tetapan=1');
      expect(find.byType(LiveSetupPage), findsOneWidget);
    });
  });

  group('goldens', () {
    testWidgets('live_setup_page', (tester) async {
      final t = await _open(tester, roles: const ['admin']);
      await tester.tap(k('live-setup-gear'));
      await settle(tester);
      await expectGoldens(tester, t.h.app, 'live_setup_page');
    });

    testWidgets('live_engine_error', (tester) async {
      final t = await _open(tester);
      await t.emit(tester, const PublisherState(phase: PublisherPhase.error));
      await expectGoldens(tester, t.h.app, 'live_engine_error', sizes: const [GoldenSize.phone]);
    });

    testWidgets('live_dest_problem', (tester) async {
      final t = await _open(tester);
      await t.emit(tester, _running(youtube: OutputState.down));
      await expectGoldens(tester, t.h.app, 'live_dest_problem', sizes: const [GoldenSize.phone]);
    });
  });
}
