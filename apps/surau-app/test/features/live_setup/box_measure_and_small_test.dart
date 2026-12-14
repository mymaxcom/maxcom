// 13 Dec 2026 Box answers: the Box measures the sound delay (Sumber audio offers it beside the two buttons) and keeps the
// small picture and its corner for the next live (written through `PUT /api/live/next`, read back, the phone copy kept for an
// older Box).

import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:surau_app/app/app_lang.dart';
import 'package:surau_app/app/providers.dart';
import 'package:surau_app/box/wire.dart';
import 'package:surau_app/features/live/fake_publisher.dart';
import 'package:surau_app/features/live/live_controller.dart';
import 'package:surau_app/features/live/live_next.dart';
import 'package:surau_app/features/live/live_source.dart';
import 'package:surau_app/features/live/publisher.dart' show VideoSourceKind;
import 'package:surau_app/features/shell/live_camera_gateway.dart' show AudioSourceMix, LiveAudioMix;

import '../fakes.dart' show jsonResponse;
import '../shell/harness.dart';

Finder k(String key) => find.byKey(ValueKey(key));

class _FakeMicTest extends BoxMicTestNotifier {
  @override
  BoxMicTestState build() => const BoxMicTestState(devices: [BoxMicDevice(name: 'Mic-in', selected: true, code: 'ok', meanDb: -30)], loaded: true);

  @override
  Future<void> loadDevices() async {}

  @override
  Future<void> test() async {}
}

class _Source extends LiveSourceNotifier {
  @override
  LiveSourceState build() {
    followBoxSmall();
    return LiveSourceState(
    video: VideoSourceKind.external,
    loaded: true,
    sourcesUi: true,
    mix: const LiveAudioMix(
      camera: AudioSourceMix(enabled: false, volume: 100),
      deviceMic: AudioSourceMix(enabled: false, volume: 100),
      boxInput: AudioSourceMix(enabled: true, volume: 100),
    ),
    );
  }
}

Future<ShellHarness> _open(WidgetTester tester, {String? audioMeasure, AppLang lang = AppLang.ms, String path = '/live/settings/audio'}) async {
  final h = await pumpShell(
    tester,
    roles: const ['admin'],
    overrides: [
      livePublisherProvider.overrideWithValue(FakePublisher()),
      liveBoxProvider.overrideWith(() => LiveBoxNotifier(LiveBoxStatus(audioMeasure: audioMeasure))),
      boxMicTestProvider.overrideWith(_FakeMicTest.new),
      liveSourceProvider.overrideWith(_Source.new),
      appLangStoreProvider.overrideWithValue(MemoryAppLangStore(lang)),
    ],
  );
  h.settings['liveCamera'] = {'enabled': true, 'name': 'Kamera', 'transport': 'auto'};
  h.container.invalidate(settingsProvider);
  await settle(tester);
  tester.view.physicalSize = const Size(700, 6000);
  tester.view.devicePixelRatio = 1.0;
  addTearDown(tester.view.resetPhysicalSize);
  addTearDown(tester.view.resetDevicePixelRatio);
  h.router.go(path);
  await settle(tester);
  return h;
}

void main() {
  group('the Box measures the sound delay', () {
    testWidgets('a Box without the route (no audioMeasure): the two buttons only', (tester) async {
      await _open(tester);
      expect(k('live-lipsync-card'), findsOneWidget);
      expect(k('live-lipsync-measure'), findsNothing);
    });

    testWidgets('a Box with it: the button posts {mic: boxInput} and keeps the answered delay like the buttons do', (tester) async {
      final h = await _open(tester, audioMeasure: 'idle');
      final posts = <Map<String, dynamic>>[];
      final puts = <Map<String, dynamic>>[];
      h.handlers['POST /api/live/audio/measure'] = (r) async {
        posts.add(jsonDecode(r.body) as Map<String, dynamic>);
        return jsonResponse(200, {'mic': 'boxInput', 'avOffsetMs': 450, 'lagMs': 441, 'confidence': 0.8});
      };
      h.handlers['PUT /api/settings/liveCamera'] = (r) async {
        puts.add(jsonDecode(r.body) as Map<String, dynamic>);
        return jsonResponse(200, h.settings['liveCamera']!);
      };
      expect(k('live-lipsync-measure'), findsOneWidget);
      await tester.tap(k('live-lipsync-measure'));
      await settle(tester);
      expect(posts, [
        {'mic': 'boxInput'},
      ]);
      expect(puts.last, {
        'avOffsetMs': {'deviceMic': 0, 'boxInput': 450},
      });
      expect(find.text('Bunyi sudah dipadankan dengan gambar.'), findsOneWidget);
    });

    testWidgets('a refusal says why in words and keeps the buttons', (tester) async {
      final h = await _open(tester, audioMeasure: 'idle');
      h.handlers['POST /api/live/audio/measure'] = (r) async => jsonResponse(409, {
        'errors': ['x'],
        'code': 'measure_no_sound',
      });
      await tester.tap(k('live-lipsync-measure'));
      await settle(tester);
      expect(find.text('Tiada bunyi yang jelas di dalam bilik. Bercakap berhampiran mikrofon, kemudian cuba lagi.'), findsOneWidget);
      expect(k('live-lipsync-later'), findsOneWidget);
      expect(k('live-lipsync-earlier'), findsOneWidget);
    });

    testWidgets('English words', (tester) async {
      await _open(tester, audioMeasure: 'idle', lang: AppLang.en);
      expect(find.text('Let MAXCOM measure'), findsOneWidget);
    });
  });

  group('the small picture and its corner kept on the Box', () {
    test('the next-live record reads them; a Box without them does not offer them', () {
      final a = LiveNextLiveDto.maybe({'picture': 'phone', 'small': 'sabc12345', 'corner': 'tl'})!;
      expect(a.smallOffered, isTrue);
      expect(a.small, 'sabc12345');
      expect(a.corner, 'tl');
      final b = LiveNextLiveDto.maybe({'picture': 'phone', 'small': null, 'corner': 'br'})!;
      expect(b.smallOffered, isTrue);
      expect(b.small, isNull);
      final old = LiveNextLiveDto.maybe({'picture': 'phone'})!;
      expect(old.smallOffered, isFalse);
      expect(old.corner, 'br');
    });

    testWidgets('choosing a corner writes small and corner to PUT /api/live/next; the status leads afterwards', (tester) async {
      final h = await _open(tester, path: '/live');
      final puts = <Map<String, dynamic>>[];
      var next = <String, Object?>{'picture': 'phone', 'sound': null, 'tv': true, 'youtube': true, 'recording': false, 'small': null, 'corner': 'br'};
      h.handlers['PUT /api/live/next'] = (r) async {
        final body = jsonDecode(r.body) as Map<String, dynamic>;
        puts.add(body);
        next = {...next, ...body};
        return jsonResponse(200, next);
      };
      h.container.read(liveNextProvider.notifier).fromStatus(LiveNextLiveDto.maybe(next));
      await settle(tester);
      h.container.read(liveSourceProvider.notifier).selectCorner('tl');
      await settle(tester);
      expect(puts.last, {'small': null, 'corner': 'tl'});
      expect(h.container.read(liveNextProvider).corner, 'tl');
      // another admin moves it back: this phone follows
      h.container.read(liveNextProvider.notifier).fromStatus(LiveNextLiveDto.maybe({...next, 'corner': 'bl'}));
      await settle(tester);
      expect(h.container.read(liveSourceProvider).corner, 'bl');
    });

    testWidgets('a Box that does not keep them is not asked', (tester) async {
      final h = await _open(tester, path: '/live');
      var asked = 0;
      h.handlers['PUT /api/live/next'] = (r) async {
        asked++;
        return jsonResponse(200, {});
      };
      h.container.read(liveNextProvider.notifier).fromStatus(LiveNextLiveDto.maybe({'picture': 'phone', 'sound': null, 'tv': true, 'youtube': true, 'recording': false}));
      h.container.read(liveSourceProvider.notifier).selectCorner('tr');
      await settle(tester);
      // an older Box would refuse the unknown keys: nothing is written, the phone keeps it
      expect(asked, 0);
      expect(h.container.read(liveSourceProvider).corner, 'tr');
    });
  });
}
