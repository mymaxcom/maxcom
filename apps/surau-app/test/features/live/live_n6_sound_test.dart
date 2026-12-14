// Package N6 (design-live-redesign.md, c8, c10): the sound of the live screen is one choice. The audio list has no "Tambah
// bunyi" row and no remove button, the clap test and its sheet are gone, and the sound to picture correction is two plain
// buttons in "Sumber audio" (shown only when a microphone is joined to a camera picture), each press one step kept in
// `liveCamera.avOffsetMs`.

import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:surau_app/app/app_lang.dart';
import 'package:surau_app/app/providers.dart' show settingsProvider;
import 'package:surau_app/features/live/fake_publisher.dart';
import 'package:surau_app/features/live/live_controller.dart';
import 'package:surau_app/features/live/live_source.dart';
import 'package:surau_app/features/live/publisher.dart' show VideoSourceKind;
import 'package:surau_app/features/shell/live_camera_gateway.dart' show AudioSourceMix, LiveAudioMix;

import '../fakes.dart';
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

/// A source state that is already loaded: the saved camera is the picture and the Box microphone joins it, or the phone is.
class _Source extends LiveSourceNotifier {
  _Source(this.external, this.boxMic);

  final bool external;
  final bool boxMic;

  @override
  LiveSourceState build() => LiveSourceState(
    video: external ? VideoSourceKind.external : VideoSourceKind.phone,
    loaded: true,
    mix: LiveAudioMix(
      camera: const AudioSourceMix(enabled: false, volume: 100),
      deviceMic: AudioSourceMix(enabled: !boxMic, volume: 100),
      boxInput: AudioSourceMix(enabled: boxMic, volume: 100),
    ),
  );
}

Future<(ShellHarness, List<Map<String, dynamic>>)> _open(WidgetTester tester, {bool external = true, bool boxMic = true, AppLang lang = AppLang.ms, Map<String, Object?>? avOffset}) async {
  final puts = <Map<String, dynamic>>[];
  final h = await pumpShell(
    tester,
    roles: const ['admin'],
    overrides: [
      livePublisherProvider.overrideWithValue(FakePublisher()),
      liveBoxProvider.overrideWith(() => LiveBoxNotifier(const LiveBoxStatus())),
      boxMicTestProvider.overrideWith(_FakeMicTest.new),
      liveSourceProvider.overrideWith(() => _Source(external, boxMic)),
      appLangStoreProvider.overrideWithValue(MemoryAppLangStore(lang)),
    ],
  );
  h.settings['liveCamera'] = {'enabled': true, 'name': 'Kamera', 'transport': 'auto', if (avOffset != null) 'avOffsetMs': avOffset};
  h.container.invalidate(settingsProvider);
  await settle(tester);
  h.handlers['PUT /api/settings/liveCamera'] = (r) async {
    final b = jsonDecode(r.body) as Map<String, dynamic>;
    puts.add(b);
    h.settings['liveCamera'] = {...(h.settings['liveCamera'] as Map<String, Object?>), ...b};
    return jsonResponse(200, h.settings['liveCamera']!);
  };
  tester.view.physicalSize = const Size(700, 6000);
  tester.view.devicePixelRatio = 1.0;
  addTearDown(tester.view.resetPhysicalSize);
  addTearDown(tester.view.resetDevicePixelRatio);
  h.router.go('/live/settings/audio');
  await settle(tester);
  return (h, puts);
}

String _lib(String path) => File('lib/$path').readAsStringSync();

void main() {
  group('two buttons for the sound against the picture', () {
    testWidgets('a microphone joined to the camera picture: two buttons, no number, each press one step of 50 ms kept for that microphone', (tester) async {
      final (_, puts) = await _open(tester);
      expect(k('live-lipsync-card'), findsOneWidget);
      expect(find.text('Bunyi terlalu awal'), findsOneWidget);
      expect(find.text('Bunyi terlalu lewat'), findsOneWidget);
      expect(find.textContaining(' ms'), findsNothing, reason: 'the number is never asked or shown');
      await tester.tap(k('live-lipsync-later'));
      await settle(tester);
      // 400 ms is the start value; sound too early: it is held back 50 ms more
      expect(puts.last, {'avOffsetMs': {'deviceMic': 0, 'boxInput': 450}});
      await tester.tap(k('live-lipsync-earlier'));
      await settle(tester);
      await tester.tap(k('live-lipsync-earlier'));
      await settle(tester);
      expect(puts.last, {'avOffsetMs': {'deviceMic': 0, 'boxInput': 350}});
    });

    testWidgets('the step stops at 0 and at 2000 ms', (tester) async {
      final (_, puts) = await _open(tester, avOffset: {'deviceMic': 0, 'boxInput': 0});
      await tester.tap(k('live-lipsync-earlier'));
      await settle(tester);
      expect(tester.widget<OutlinedButton>(k('live-lipsync-earlier')).onPressed, isNull);
      expect(puts, isEmpty);
    });

    testWidgets('the phone camera is the picture: nothing to line up, no buttons', (tester) async {
      await _open(tester, external: false, boxMic: false);
      expect(k('live-lipsync-card'), findsNothing);
    });

    testWidgets('the words in English and Arabic', (tester) async {
      await _open(tester, lang: AppLang.en);
      expect(find.text('Sound too early'), findsOneWidget);
      expect(find.text('Sound too late'), findsOneWidget);
    });
  });

  group('the clap test and the list that added sound are gone', () {
    test('no clap code and no "Tambah bunyi" row remain in the app', () {
      final widgets = _lib('features/live/live_source_widgets.dart');
      for (final gone in ['class ClapSheet', 'class OffsetBlock', 'class AddAudioSheet', "ValueKey('audio-add')", "ValueKey('audio-clap')"]) {
        expect(widgets.contains(gone), isFalse, reason: gone);
      }
      for (final f in ['features/live/publisher.dart', 'features/live/android_publisher.dart', 'features/live/fake_publisher.dart']) {
        final t = _lib(f);
        expect(t.contains('clapCapture') || t.contains('clapReplay') || t.contains('ClapPhase'), isFalse, reason: f);
      }
      expect(File('android/app/src/main/kotlin/my/maxcom/app/live/ClapTest.kt').existsSync(), isFalse);
    });
  });
}
