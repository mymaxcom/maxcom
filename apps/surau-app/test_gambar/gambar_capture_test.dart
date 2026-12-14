// Captures the guide pictures (GAMBAR) of the Admin app: ten screens, each in Malay, English and Arabic, at the phone
// golden size. The set-ups are copies of the existing golden tests (private helpers cannot be imported); the files are
// written to test_gambar/out/<lang>/<id>.png by:
//   flutter test --update-goldens test_gambar/gambar_capture_test.dart

import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/misc.dart' show Override;
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';
import 'package:surau_app/app/app_lang.dart';
import 'package:surau_app/app/providers.dart' show settingsProvider;
import 'package:surau_app/features/live/fake_publisher.dart';
import 'package:surau_app/features/live/live_controller.dart';
import 'package:surau_app/features/live/live_screen.dart';
import 'package:surau_app/features/live/live_source.dart';
import 'package:surau_app/features/live/publisher.dart';
import 'package:surau_app/features/shell/live_camera_gateway.dart' show LiveAudioMix;

import '../test/features/fakes.dart' show jsonResponse;
import '../test/features/shell/harness.dart';
import '../test/golden_sizes.dart';

Finder k(String key) => find.byKey(ValueKey(key));

const _langs = [AppLang.ms, AppLang.en, AppLang.ar];

Override _lang(AppLang l) => appLangStoreProvider.overrideWithValue(MemoryAppLangStore(l));

/// Writes the screen as test_gambar/out/<lang>/<id>.png at the phone size.
Future<void> _shot(WidgetTester tester, Widget app, AppLang lang, String id, {Future<void> Function()? before}) async {
  await pumpAtSize(tester, app, GoldenSize.phone);
  if (before != null) await before();
  await expectLater(find.byWidget(app), matchesGoldenFile('out/${lang.name}/$id.png'));
}

// ---------------------------------------------------------------- the live settings page, audio page, warning

const _signedIn = LiveBoxStatus(youtube: YoutubeAccount.signedIn('Surau Contoh'));

Future<ShellHarness> _openLive(WidgetTester tester, AppLang lang, {List<String> roles = const ['live'], String path = '/live', List<Override> extra = const [], Map<String, Object?>? health, LiveBoxStatus box = _signedIn, FakePublisher? pub}) async {
  final h = await pumpShell(
    tester,
    roles: roles,
    health: health,
    overrides: [
      livePublisherProvider.overrideWithValue(pub ?? FakePublisher()),
      liveBoxProvider.overrideWith(() => LiveBoxNotifier(box)),
      _lang(lang),
      ...extra,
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

class _FakeMicTest extends BoxMicTestNotifier {
  @override
  BoxMicTestState build() => const BoxMicTestState(
    devices: [
      BoxMicDevice(name: 'Mic-in', selected: true, code: 'ok', meanDb: -30),
      BoxMicDevice(name: 'USB Audio', selected: false, code: 'silent', meanDb: -70),
    ],
    loaded: true,
  );

  @override
  Future<void> loadDevices() async {}

  @override
  Future<void> test() async {}

  @override
  Future<bool> pick(String name) async => true;
}

Map<String, Object?> _health({bool feature = true, Map<String, Object?>? autoFrame}) => {
  ...healthyJson,
  'features': [...(healthyJson['features']! as List), if (feature) 'videoAutoFrame'],
  'autoFrame': ?autoFrame,
};

Future<ShellHarness> _openFrame(WidgetTester tester, AppLang lang, Map<String, Object?> health) async {
  final h = await _openLive(tester, lang, roles: const ['admin'], health: health, box: const LiveBoxStatus());
  await tester.tap(k('live-setup-gear'));
  await settle(tester);
  return h;
}

PublisherState _running({OutputState youtube = OutputState.up, Set<Warning> warnings = const {}, int duration = 1421}) => PublisherState(
  phase: PublisherPhase.live,
  outputs: PublisherOutputs(kiosk: OutputState.up, youtube: youtube),
  recording: const RecordingState(on: true, segments: 2, bytes: 1395864371),
  stats: const StreamStats(bitrateKbps: 2450, fps: 30, rttMs: 18),
  warnings: warnings,
  durationSec: duration,
);

// ---------------------------------------------------------------- add a source (cameras found)

class _SrcBox {
  final List<Map<String, Object?>> sources = [];
}

Future<ShellHarness> _openDiscover(WidgetTester tester, AppLang lang) async {
  final box = _SrcBox();
  final h = await pumpShell(
    tester,
    roles: const ['admin'],
    overrides: [livePublisherProvider.overrideWithValue(FakePublisher()), _lang(lang)],
    health: {
      ...healthyJson,
      'features': [...(healthyJson['features'] as List), 'videoSources'],
    },
  );
  h.handlers['GET /api/live/sources'] = (r) async => jsonResponse(200, {'sources': box.sources, 'max': 8, 'warnings': <Object>[]});
  h.handlers['POST /api/live/camera/discover'] = (r) async => jsonResponse(200, {
    'cameras': [
      {'name': 'Kamera Mimbar', 'ip': '10.168.1.50'},
      {'name': '', 'ip': '10.168.1.51'},
    ],
  });
  h.handlers['POST /api/live/camera/discover/fill'] = (r) async {
    final b = jsonDecode(r.body) as Map<String, dynamic>;
    return jsonResponse(200, {'url': 'rtsp://${b['username']}:${b['password']}@${b['ip']}:554/utama'});
  };
  h.router.go('/settings/liveCamera');
  await settle(tester);
  await reveal(tester, k('src-add'));
  await tester.tap(k('src-add'));
  await settle(tester);
  return h;
}

// ---------------------------------------------------------------- the picture card (before and during a live)

class _MemStore implements LiveSourceStore {
  @override
  Future<({VideoSourceKind video, LiveAudioMix mix, Map<String, int> offsets})?> read() async => (
    video: VideoSourceKind.external,
    mix: defaultMix(VideoSourceKind.external),
    offsets: const {idDeviceMic: 0, idBoxInput: 0},
  );

  @override
  Future<void> write(VideoSourceKind v, LiveAudioMix m) async {}
}

class _MemSmall implements LiveSmallStore {
  String? ref;
  String corner = 'br';

  @override
  Future<({String? ref, String corner})> read() async => (ref: ref, corner: corner);

  @override
  Future<void> write(String? r, String c) async {
    ref = r;
    corner = c;
  }
}

class _MemMain implements LiveMainRefStore {
  _MemMain(this.ref);

  String? ref;

  @override
  Future<String?> read() async => ref;

  @override
  Future<void> write(String r) async => ref = r;
}

Map<String, Object?> _src(String id, String name, {String kind = 'ipCamera', String type = 'rtsp', String state = 'ready'}) => {
  'id': id,
  'name': name,
  'kind': kind,
  'type': type,
  'mode': type == 'rtsp' ? 'pull' : 'push',
  'enabled': true,
  'state': state,
};

const _mimbar = 'smimbar01';
const _dewan = 'sdewan002';
const _laptop = 'slaptop03';

List<Map<String, Object?>> _sources() => [
  _src(_mimbar, 'Kamera Mimbar'),
  _src(_dewan, 'Kamera Dewan', state: 'unreachable'),
  _src(_laptop, 'Laptop Slaid', kind: 'laptop', type: 'rtmp'),
];

String _nameOf(String ref) => ref == 'phone' ? 'Kamera telefon' : (_sources().firstWhere((s) => s['id'] == ref)['name'] as String);

class _Pic {
  String main = _laptop;
  String? small;
  String corner = 'br';
  bool show = true;

  Map<String, Object?> json() => {
    'main': {'ref': main, 'name': _nameOf(main), 'state': 'received'},
    'small': small == null ? null : {'ref': small, 'name': _nameOf(small!), 'state': show ? 'received' : 'hidden'},
    'corner': corner,
    'show': show,
    'canPip': true,
    'preview': false,
  };
}

class _T {
  _T(this.h);

  final ShellHarness h;
  final _Pic pic = _Pic();
  bool liveRunning = false;
}

Future<_T> _openPicture(WidgetTester tester, AppLang lang) async {
  final h = await pumpShell(
    tester,
    roles: const ['live'],
    health: {
      ...healthyJson,
      'features': [...(healthyJson['features'] as List), 'videoSources', 'videoPip'],
    },
    overrides: [
      livePublisherProvider.overrideWithValue(FakePublisher()),
      liveDeviceKindProvider.overrideWithValue('phone'),
      liveSourceStoreProvider.overrideWithValue(_MemStore()),
      liveMainRefStoreProvider.overrideWithValue(_MemMain(_laptop)),
      liveSmallStoreProvider.overrideWithValue(_MemSmall()),
      _lang(lang),
    ],
  );
  final t = _T(h);
  tester.view.physicalSize = const Size(412, 3600) * goldenPixelRatio;
  addTearDown(tester.view.resetPhysicalSize);
  h.settings['liveCamera'] = {'enabled': true, 'name': 'Kamera Mimbar', 'transport': 'auto'};
  h.handlers['GET /api/live/camera'] = (r) async => jsonResponse(200, {
    'configured': true,
    'url': 'rtsp://10.168.1.50:554/stream1',
    'hasPassword': false,
    'lastTest': {
      'code': 'ok',
      'ok': true,
      'hasAudio': true,
      'codecs': ['H264'],
    },
    'control': {
      'enabled': false,
      'protocol': 'http',
      'profile': {'preset': 1, 'focus': 'continuous', 'tracking': 'off', 'exposureEv': 0.0},
    },
  });
  h.handlers['GET /api/live/audio-inputs'] = (r) async => jsonResponse(200, {'available': true, 'devices': <Object>[], 'selected': null});
  h.handlers['GET /api/live/picture/sources'] = (r) async => jsonResponse(200, {'sources': _sources()});
  h.handlers['POST /api/live/start'] = (r) async {
    t.liveRunning = true;
    return jsonResponse(200, {
      'session': {'id': 's1'},
      'ingest': {
        'srt': {'host': '10.168.1.2', 'port': 8890, 'streamId': 'x', 'passphrase': 'y'},
      },
    });
  };
  Map<String, Object?> status() => {
    'session': t.liveRunning
        ? {'id': 's1', 'startedBy': 'Ustaz Ali', 'mine': true, 'videoPath': 'box', 'boxPulled': true, 'startedBoxPulled': true, 'source': 'android'}
        : null,
    'video': 'external',
    if (t.liveRunning) 'picture': t.pic.json(),
    'warnings': <Object>[],
    'ingest': {'ready': t.liveRunning},
    'relay': {'state': 'off'},
    'youtube': {'signedIn': true, 'state': 'none'},
  };
  h.handlers['GET /api/live/status'] = (r) async => jsonResponse(200, status());
  h.handlers['POST /api/live/picture'] = (r) async => jsonResponse(200, status());
  h.container.invalidate(settingsProvider);
  h.router.go('/live');
  await settle(tester);
  if (find.byKey(const ValueKey('live-section-video-head')).evaluate().isNotEmpty) {
    await tester.ensureVisible(find.byKey(const ValueKey('live-section-video-head')));
    await tester.tap(find.byKey(const ValueKey('live-section-video-head')));
    await settle(tester);
  }
  return t;
}

Future<void> _poll(WidgetTester tester, _T t) async {
  await (t.h.container.read(liveBoxProvider.notifier) as LiveController).pollOnce();
  await settle(tester);
}

Future<void> _openSmall(WidgetTester tester) async {
  await tester.ensureVisible(k('live-section-small-head'));
  await tester.tap(k('live-section-small-head'));
  await settle(tester);
}

Future<void> _scrollTo(WidgetTester tester, String key, {double alignment = 0.02}) async {
  final f = k(key);
  for (var i = 0; i < 40 && f.evaluate().isEmpty; i++) {
    await tester.drag(find.byType(ListView).first, const Offset(0, -300));
    await tester.pump();
  }
  expect(f, findsOneWidget, reason: key);
  await Scrollable.ensureVisible(tester.element(f), alignment: alignment);
  await tester.pumpAndSettle();
}

// ---------------------------------------------------------------- the tests

void main() {
  setUp(() => SharedPreferences.setMockInitialValues({}));

  for (final lang in _langs) {
    group('gambar ${lang.name}', () {
      testWidgets('setup_page', (tester) async {
        final h = await _openLive(tester, lang, roles: const ['admin']);
        await tester.tap(k('live-setup-gear'));
        await settle(tester);
        await _shot(tester, h.app, lang, 'setup_page');
      });

      testWidgets('discover_list', (tester) async {
        final h = await _openDiscover(tester, lang);
        expect(k('src-find'), findsOneWidget);
        await _shot(tester, h.app, lang, 'discover_list');
      });

      testWidgets('discover_login', (tester) async {
        final h = await _openDiscover(tester, lang);
        await reveal(tester, k('camera-discover-item-10.168.1.50'));
        await tester.tap(k('camera-discover-item-10.168.1.50'));
        await settle(tester);
        expect(k('camera-login-fill'), findsOneWidget);
        await _shot(tester, h.app, lang, 'discover_login');
      });

      testWidgets('audio_setup', (tester) async {
        final h = await _openLive(tester, lang, roles: const ['admin'], path: '/live/settings/audio', extra: [boxMicTestProvider.overrideWith(_FakeMicTest.new)], box: const LiveBoxStatus());
        await _shot(tester, h.app, lang, 'audio_setup');
      });

      testWidgets('before_two', (tester) async {
        final t = await _openPicture(tester, lang);
        await _openSmall(tester);
        await tester.tap(k('small-pick-$_mimbar'));
        await settle(tester);
        await _openSmall(tester);
        await _shot(tester, t.h.app, lang, 'before_two', before: () => _scrollTo(tester, 'live-section-small'));
        t.h.container.dispose();
      });

      testWidgets('before_small', (tester) async {
        final t = await _openPicture(tester, lang);
        await _openSmall(tester);
        await tester.tap(k('small-pick-$_mimbar'));
        await settle(tester);
        await _shot(tester, t.h.app, lang, 'before_small', before: () => _scrollTo(tester, 'live-section-small'));
        t.h.container.dispose();
      });

      testWidgets('during_two', (tester) async {
        final t = await _openPicture(tester, lang);
        t.pic.small = _mimbar;
        await tester.tap(k('live-start'));
        await settle(tester);
        await _poll(tester, t);
        await _shot(tester, t.h.app, lang, 'during_two', before: () => _scrollTo(tester, 'live-picture-card'));
        t.h.container.dispose();
      });

      testWidgets('frame_on', (tester) async {
        final h = await _openFrame(tester, lang, _health(autoFrame: {'enabled': true, 'on': true, 'reason': null}));
        await _shot(tester, h.app, lang, 'frame_on');
      });

      testWidgets('frame_grey', (tester) async {
        final h = await _openFrame(tester, lang, _health(feature: false, autoFrame: {'enabled': false, 'on': false, 'reason': 'android'}));
        await _shot(tester, h.app, lang, 'frame_grey');
      });

      testWidgets('warning', (tester) async {
        final pub = FakePublisher();
        final h = await pumpShell(
          tester,
          roles: const ['live'],
          overrides: [
            livePublisherProvider.overrideWithValue(pub),
            liveBoxProvider.overrideWith(() => LiveBoxNotifier(_signedIn)),
            _lang(lang),
          ],
        );
        final kl = h.content['kuliah']!;
        final i = kl.indexWhere((x) => x['id'] == 'c3');
        kl[i] = {...kl[i], 'status': 'aktif', 'kitabId': 'k1', 'topic': 'Sabar ketika diuji'};
        h.router.go('/live');
        await settle(tester);
        pub.emit(
          _running(
            youtube: const OutputState(OutputPhase.retrying, retryInSec: 5),
            warnings: const {Warning.lowBattery, Warning.hot, Warning.screenLockRisk},
            duration: 3127,
          ),
        );
        await settle(tester);
        h.container.read(liveFoldedProvider.notifier).set(false);
        await settle(tester);
        await _shot(tester, h.app, lang, 'warning');
      });
    });
  }
}
