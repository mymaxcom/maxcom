// The Live screen with saved video sources (Task 15a, mockups 3A, 3B, 4F and 5B): the main picture is the phone or one of
// the offered sources before the start, and can be changed during a live the box pulls. An older box keeps today's
// screen and only the old routes. Goldens at the three sizes, plus the Arabic phone.

import 'dart:async';
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart' show ProviderScope;
import 'package:flutter_riverpod/misc.dart' show Override;
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:surau_app/app/app_lang.dart';
import 'package:surau_app/app/providers.dart' show HealthNotifier, healthProvider, settingsProvider;
import 'package:surau_app/features/shell/read_cache.dart' show Read;
import 'package:surau_app/box/wire.dart' show HealthDto, LiveNextLiveDto;
import 'package:surau_app/features/labels_src.dart';
import 'package:surau_app/features/live/live_next.dart';
import 'package:surau_app/features/live/fake_publisher.dart';
import 'package:surau_app/features/live/live_controller.dart';
import 'package:surau_app/features/live/live_source.dart';
import 'package:surau_app/features/live/publisher.dart';
import 'package:surau_app/features/live_setup/live_setup_page.dart' show LiveSetupPage;
import 'package:surau_app/features/shell/live_camera_gateway.dart' show AudioSourceMix, LiveAudioMix;

import '../../golden_sizes.dart';
import '../fakes.dart';
import '../shell/harness.dart';

Finder k(String key) => find.byKey(ValueKey(key));

class _MemStore implements LiveSourceStore {
  _MemStore(this.video, this.mix);

  VideoSourceKind video;
  LiveAudioMix mix;

  @override
  Future<({VideoSourceKind video, LiveAudioMix mix, Map<String, int> offsets})?> read() async =>
      (video: video, mix: mix, offsets: const {idDeviceMic: 0, idBoxInput: 0});

  @override
  Future<void> write(VideoSourceKind v, LiveAudioMix m) async {
    video = v;
    mix = m;
  }
}

class _PathStore implements LiveVideoPathStore {
  _PathStore(this.path);

  String? path;

  @override
  Future<String?> read() async => path;

  @override
  Future<void> write(String p) async => path = p;
}

class _MemMain implements LiveMainRefStore {
  _MemMain([this.ref]);

  String? ref;

  @override
  Future<String?> read() async => ref;

  @override
  Future<void> write(String r) async => ref = r;
}

Map<String, Object?> _src(
  String id,
  String name, {
  String kind = 'ipCamera',
  String type = 'rtsp',
  String state = 'ready',
  bool enabled = true,
}) => {
  'id': id,
  'name': name,
  'kind': kind,
  'type': type,
  'mode': type == 'rtsp' ? 'pull' : 'push',
  'enabled': enabled,
  'url': type == 'rtsp' ? 'rtsp://siaran:••••••@10.168.1.50:554/utama' : '',
  'username': type == 'rtsp' ? 'siaran' : null,
  'hasPassword': type == 'rtsp',
  'slot': type == 'rtsp' ? null : 2,
  'state': state,
  'lastTest': state == 'unknown'
      ? null
      : {'code': state == 'ready' ? 'ok' : 'unreachable', 'ok': state == 'ready', 'hasAudio': true, 'codecs': ['H264'], 'transport': 'tcp'},
  'control': type == 'rtsp'
      ? {'enabled': false, 'protocol': 'http', 'profile': {'preset': 1, 'focus': 'continuous', 'tracking': 'off', 'exposureEv': 0.0}, 'applyOnLive': false}
      : null,
};

const _mimbar = 'smimbar01';
const _dewan = 'sdewan002';
const _laptop = 'slaptop03';
const _serambi = 'sserambi5';
const _stor = 'sstore004';

List<Map<String, Object?>> _sources() => [
  _src(_mimbar, 'Kamera Mimbar'),
  _src(_dewan, 'Kamera Dewan', state: 'unreachable'),
  _src(_laptop, 'Laptop Slaid', kind: 'laptop', type: 'rtmp', state: 'waiting'),
  _src(_serambi, 'Kamera Serambi'),
  _src(_stor, 'Kamera Stor', enabled: false),
];

Map<String, Object?> _picture(String ref, String name, {String state = 'received'}) => {
  'main': {'ref': ref, 'name': name, 'state': state},
  'small': null,
  'corner': 'br',
  'show': false,
  'canPip': false,
  'preview': false,
};

class _T {
  _T(this.h, this.pub, this.main);

  final ShellHarness h;
  final FakePublisher pub;
  final _MemMain main;
  final List<Map<String, dynamic>> starts = [];
  final List<Map<String, dynamic>> pictures = [];
  int pictureStatus = 200;
  Map<String, Object?> pictureError = const {};
  String livePictureRef = _mimbar;
  String livePictureName = 'Kamera Mimbar';
  String livePictureState = 'received';
  bool liveRunning = false;

  LiveSourceState get source => h.container.read(liveSourceProvider);
  LiveBoxStatus get box => h.container.read(liveBoxProvider);
  Iterable<String> get paths => h.box.seen.map((r) => r.url.path);
}

/// Opens /live on a box that lists saved sources (or one that does not).
Future<_T> _open(
  WidgetTester tester, {
  bool videoSources = true,
  List<Map<String, Object?>>? sources,
  String? savedMain,
  VideoSourceKind video = VideoSourceKind.external,
  LiveAudioMix? mix,
  String device = 'phone',
  List<String> roles = const ['live'],
  GoldenSize size = GoldenSize.phone,
  List<Override> extra = const [],
  bool boxInput = false,
  bool oldCameraOn = true,
  bool listFails = false,
  Set<String> controlOn = const {},
}) async {
  final pub = FakePublisher();
  final store = _MemStore(video, mix ?? defaultMix(video));
  final main = _MemMain(savedMain);
  final h = await pumpShell(
    tester,
    roles: roles,
    size: size,
    health: {
      ...healthyJson,
      'features': [...(healthyJson['features'] as List), if (videoSources) 'videoSources'],
    },
    overrides: [
      livePublisherProvider.overrideWithValue(pub),
      liveDeviceKindProvider.overrideWithValue(device),
      liveSourceStoreProvider.overrideWithValue(store),
      liveMainRefStoreProvider.overrideWithValue(main),
      ...extra,
    ],
  );
  final t = _T(h, pub, main);
  tester.view.physicalSize = const Size(412, 3600) * goldenPixelRatio;
  addTearDown(tester.view.resetPhysicalSize);
  h.settings['liveCamera'] = {'enabled': oldCameraOn, 'name': 'Kamera Mimbar', 'transport': 'auto'};
  h.handlers['GET /api/live/camera'] = (r) async => jsonResponse(200, {
    'configured': true,
    'url': 'rtsp://10.168.1.50:554/stream1',
    'hasPassword': false,
    'lastTest': {'code': 'ok', 'ok': true, 'hasAudio': true, 'codecs': ['H264']},
    'control': {'enabled': controlOn.contains(legacySourceId), 'protocol': 'http', 'profile': {'preset': 1, 'focus': 'continuous', 'tracking': 'off', 'exposureEv': 0.0}},
  });
  h.handlers['GET /api/live/camera/source'] = (r) async => jsonResponse(200, {'url': 'rtsp://siaran:rahsia@10.168.1.50:554/stream1'});
  h.handlers['GET /api/live/audio-inputs'] = (r) async => jsonResponse(
    200,
    boxInput
        ? {'available': true, 'devices': <Object>[], 'selected': null}
        : {'available': false, 'devices': <Object>[], 'selected': null, 'reason': 'Tiada input audio pada MAXCOM ini'},
  );
  final list = sources ?? _sources();
  // the person who may only run a live reads the trimmed list; the full list is refused to them
  // a holder of live:settings reads the full list, with each source's own control setting
  h.handlers['GET /api/live/sources'] = (r) async => roles.contains('admin')
      ? jsonResponse(200, {
          'sources': [
            for (final x in list)
              {
                ...x,
                if (x['control'] is Map)
                  'control': {...(x['control'] as Map<String, Object?>), 'enabled': controlOn.contains(x['id'])},
              },
          ],
          'max': 8,
        })
      : jsonResponse(403, {'errors': ['x'], 'code': 'forbidden'});
  h.handlers['POST /api/live/sources/:any/control'] = (r) async => jsonResponse(200, {'sent': true, 'confirmed': true});
  h.handlers['GET /api/live/picture/sources'] = (r) async => listFails
      ? jsonResponse(403, {'errors': ['x'], 'code': 'forbidden'})
      : jsonResponse(200, {
          'sources': [
            for (final x in list)
              if (x['enabled'] == true) {for (final f in ['id', 'name', 'kind', 'type', 'mode', 'state']) f: x[f]},
          ],
        });
  for (final x in list) {
    // the address of an RTSP source, for a phone that pulls it itself (live:control)
    h.handlers['GET /api/live/sources/${x['id']}/source'] = (r) async => jsonResponse(200, {'url': 'rtsp://siaran:rahsia@10.168.1.60:554/${x['id']}'});
  }
  h.handlers['POST /api/live/start'] = (r) async {
    t.starts.add(jsonDecode(r.body) as Map<String, dynamic>);
    t.liveRunning = true;
    return jsonResponse(200, {
      'session': {'id': 's1'},
      'ingest': {'srt': {'host': '10.168.1.2', 'port': 8890, 'streamId': 'x', 'passphrase': 'y'}},
    });
  };
  Map<String, Object?> status() => {
    'session': t.liveRunning
        ? {'id': 's1', 'startedBy': 'Ustaz Ali', 'mine': true, 'videoPath': 'box', 'boxPulled': true, 'startedBoxPulled': true, 'source': 'android'}
        : null,
    'video': 'external',
    if (t.liveRunning && videoSources) 'picture': _picture(t.livePictureRef, t.livePictureName, state: t.livePictureState),
    'warnings': <Object>[],
    'ingest': {'ready': t.liveRunning},
    'relay': {'state': 'off'},
    'youtube': {'signedIn': true, 'state': 'none'},
  };
  h.handlers['GET /api/live/status'] = (r) async => jsonResponse(200, status());
  h.handlers['POST /api/live/picture'] = (r) async {
    t.pictures.add(jsonDecode(r.body) as Map<String, dynamic>);
    if (t.pictureStatus != 200) return jsonResponse(t.pictureStatus, t.pictureError);
    final want = t.pictures.last['main'] as String;
    t.livePictureRef = want;
    t.livePictureName = list.firstWhere((s) => s['id'] == want)['name'] as String;
    return jsonResponse(200, status());
  };
  h.container.invalidate(settingsProvider);
  h.router.go('/live');
  await settle(tester);
  // the row "Gambar utama" is closed until it is opened (revision 3, N3): these tests choose from its list
  if (find.byKey(const ValueKey('live-section-video-head')).evaluate().isNotEmpty) {
    await tester.ensureVisible(find.byKey(const ValueKey('live-section-video-head')));
    await tester.tap(find.byKey(const ValueKey('live-section-video-head')));
    await settle(tester);
  }
  return t;
}

/// Starts the live with the Mula siaran button and reads the first status of the live.
Future<void> _start(WidgetTester tester, _T t) async {
  await tester.tap(k('live-start'));
  await settle(tester);
  await (t.h.container.read(liveBoxProvider.notifier) as LiveController).pollOnce();
  await settle(tester);
}

void main() {
  setUp(() => SharedPreferences.setMockInitialValues({}));

  group('before the start', () {
    testWidgets('a source that starts sending while the page is open turns ready, without reopening', (tester) async {
      final list = _sources();
      final t = await _open(tester, sources: list, savedMain: _laptop);
      final row = find.descendant(of: k('main-pick-$_laptop'), matching: find.text('Menunggu laptop menghantar'));
      expect(row, findsOneWidget);
      list[2]['state'] = 'ready';
      await tester.pump(const Duration(seconds: 11));
      await settle(tester);
      expect(row, findsNothing);
      expect(find.text('Laptop Slaid, sedia'), findsOneWidget);
      // nothing waits any more: the page stops looking
      final reads = t.paths.where((p) => p == '/api/live/picture/sources').length;
      await tester.pump(const Duration(seconds: 30));
      expect(t.paths.where((p) => p == '/api/live/picture/sources').length, reads);
    });

    testWidgets('the list shows the phone and every offered source, with their states', (tester) async {
      await _open(tester, savedMain: _mimbar);
      expect(k('live-section-video-group'), findsOneWidget, reason: '"Sumber video" labels the card');
      expect(find.text('Gambar utama'), findsWidgets);
      expect(k('main-pick-phone'), findsOneWidget);
      for (final id in [_mimbar, _dewan, _laptop, _serambi]) {
        expect(k('main-pick-$id'), findsOneWidget, reason: id);
      }
      expect(find.text('Kamera telefon'), findsOneWidget);
      expect(find.text('Kamera belakang telefon ini'), findsOneWidget);
      Finder inRow(String id, String text) => find.descendant(of: k('main-pick-$id'), matching: find.text(text));
      expect(inRow(_mimbar, 'Sedia'), findsOneWidget);
      expect(inRow(_serambi, 'Sedia'), findsOneWidget);
      expect(inRow(_dewan, 'Tidak dapat dihubungi'), findsOneWidget);
      expect(inRow(_laptop, 'Menunggu laptop menghantar'), findsOneWidget);
      // build 3 (S4): sources are added behind the gear, this list only chooses
      expect(k('main-pick-add'), findsNothing, reason: '"Tambah sumber" is behind the gear');
      // the folded line says the choice and its state, as the mockup does
      expect(find.text('Kamera Mimbar, sedia'), findsOneWidget);
    });

    testWidgets('a person who may only run a live gets the picker and Pilih, and the Live screen never calls /api/live/sources', (tester) async {
      final t = await _open(tester, savedMain: _laptop);
      expect(t.source.sourcesUi, isTrue);
      expect(k('main-pick-$_serambi'), findsOneWidget);
      t.livePictureRef = _laptop;
      t.livePictureName = 'Laptop Slaid';
      await _start(tester, t);
      expect(k('live-main-choose'), findsOneWidget);
      await tester.tap(k('live-main-choose'));
      await settle(tester);
      expect(k('main-sheet'), findsOneWidget);
      expect(t.paths, contains('/api/live/picture/sources'));
      expect(t.paths, isNot(contains('/api/live/sources')), reason: 'the full list is for the source settings page');
      t.h.container.dispose();
    });

    testWidgets('a source that is not offered is absent', (tester) async {
      await _open(tester, savedMain: _mimbar);
      expect(k('main-pick-$_stor'), findsNothing);
      expect(find.text('Kamera Stor'), findsNothing);
    });

    testWidgets('a member without live:settings sees no way to add a source', (tester) async {
      await _open(tester, savedMain: _mimbar, roles: const ['media']);
      expect(k('main-pick-add'), findsNothing);
    });

    testWidgets('a main picture that is no longer offered falls back to the phone', (tester) async {
      final t = await _open(tester, savedMain: _stor);
      expect(t.source.mainRef, phoneRef);
      expect(t.source.video, VideoSourceKind.phone);
    });

    testWidgets('the old remembered choice external is the source external', (tester) async {
      final t = await _open(
        tester,
        sources: [_src('external', 'Kamera Mimbar'), _src(_serambi, 'Kamera Serambi')],
      );
      expect(t.source.mainRef, legacySourceId);
      expect(t.source.video, VideoSourceKind.external);
      expect(t.source.camera.name, 'Kamera Mimbar');
    });

    testWidgets('picking a source selects it, remembers it and moves the picture to the external camera', (tester) async {
      final t = await _open(tester, savedMain: phoneRef, video: VideoSourceKind.phone);
      expect(t.source.video, VideoSourceKind.phone);
      await tester.tap(k('main-pick-$_serambi'));
      await settle(tester);
      expect(t.source.mainRef, _serambi);
      expect(t.source.video, VideoSourceKind.external);
      expect(t.main.ref, _serambi, reason: 'kept under live.mainRef.v1');
      expect(find.text('Kamera Serambi, sedia'), findsOneWidget);
      await tester.tap(k('main-pick-phone'));
      await settle(tester);
      expect(t.source.mainRef, phoneRef);
      expect(t.source.video, VideoSourceKind.phone);
      expect(t.main.ref, phoneRef);
    });

    testWidgets('an unreachable source can be picked and says so', (tester) async {
      final t = await _open(tester, savedMain: _mimbar);
      await tester.tap(k('main-pick-$_dewan'));
      await settle(tester);
      expect(t.source.mainRef, _dewan);
      expect(k('video-unreachable-note'), findsOneWidget);
    });

    testWidgets('choosing sends sourceId at start; a source that is not RTSP is pulled by the box', (tester) async {
      final t = await _open(tester, savedMain: _mimbar);
      await tester.tap(k('main-pick-$_laptop'));
      await settle(tester);
      await tester.tap(k('live-start'));
      await settle(tester);
      expect(t.starts, hasLength(1));
      expect(t.starts.single['sourceId'], _laptop);
      expect(t.starts.single['video'], 'external');
      expect(t.starts.single['videoPath'], 'box', reason: 'an Android phone never pulls an RTMP source');
      expect(t.pub.started, isEmpty);
      t.h.container.dispose();
    });

    testWidgets('an RTSP source may be pulled by the phone itself: its own address route, no videoPath', (tester) async {
      final t = await _open(tester, savedMain: _serambi);
      await tester.tap(k('main-pick-$_mimbar'));
      await settle(tester);
      expect(t.paths, contains('/api/live/sources/$_mimbar/source'), reason: 'the phone reads that source\'s address');
      t.h.box.seen.clear();
      await tester.tap(k('live-start'));
      await settle(tester);
      expect(t.starts.single['sourceId'], _mimbar);
      expect(t.starts.single.containsKey('videoPath'), isFalse);
      expect(t.pub.started, hasLength(1));
      t.h.container.dispose();
    });
  });

  group('an older box', () {
    testWidgets('an old box start has no sourceId and only the old routes are called', (tester) async {
      final t = await _open(tester, videoSources: false);
      expect(k('main-pick-phone'), findsNothing);
      expect(k('video-pick-phone'), findsOneWidget, reason: 'today\'s picker: phone or Kamera luaran');
      expect(k('video-pick-external'), findsOneWidget);
      expect(find.text('Gambar utama'), findsNothing);
      await tester.tap(k('live-start'));
      await settle(tester);
      expect(t.starts.single['video'], 'external');
      expect(t.starts.single.containsKey('sourceId'), isFalse);
      expect(t.paths.where((p) => p.startsWith('/api/live/sources') || p.startsWith('/api/live/picture')), isEmpty);
      expect(t.paths, isNot(contains('/api/live/picture')));
      expect(t.paths, contains('/api/live/camera/source'));
      expect(t.source.sourcesUi, isFalse);
      t.h.container.dispose();
    });

    testWidgets('an old box live shows no main picture card', (tester) async {
      final t = await _open(tester, videoSources: false);
      await _start(tester, t);
      await tester.tap(k('live-expand'));
      await settle(tester);
      expect(k('live-stop'), findsOneWidget, reason: 'the live screen is open');
      expect(k('live-main-card'), findsNothing);
      t.h.container.dispose();
    });
  });

  group('during a live the box pulls', () {
    Future<_T> live(WidgetTester tester, {LiveAudioMix? mix, bool boxInput = false, List<String> roles = const ['live']}) async {
      final t = await _open(tester, savedMain: _laptop, mix: mix, boxInput: boxInput, roles: roles);
      t.livePictureRef = _laptop;
      t.livePictureName = 'Laptop Slaid';
      await _start(tester, t);
      return t;
    }

    testWidgets('the card names the main picture and its state; Pilih opens the sheet with the sources', (tester) async {
      final t = await live(tester);
      expect(k('live-main-card'), findsOneWidget);
      expect(find.text('Laptop Slaid'), findsWidgets);
      expect(find.descendant(of: k('live-main-card'), matching: find.text('Diterima')), findsOneWidget);
      expect(k('live-switch-phone'), findsNothing, reason: 'the old switch row is replaced by the sheet');
      await tester.tap(k('live-main-choose'));
      await settle(tester);
      expect(k('main-sheet'), findsOneWidget);
      expect(find.text('Pilih gambar utama'), findsOneWidget);
      expect(find.text('TV dan YouTube bertukar bersama.'), findsOneWidget, reason: 'the camera sound is on air: it moves too');
      // the one on air, the ready ones, and the two that are not ready (shown, cannot be picked)
      expect(find.text('Sedang digunakan'), findsOneWidget);
      expect(k('main-sheet-pick-$_stor'), findsNothing);
      expect(tester.widget<FilledButton>(k('main-sheet-apply')).onPressed, isNull, reason: 'nothing to change yet');
      await tester.tap(k('main-sheet-pick-$_dewan'));
      await settle(tester);
      expect(tester.widget<FilledButton>(k('main-sheet-apply')).onPressed, isNull, reason: 'an unreachable source is not picked by mistake');
      // the phone is not offered to a phone that only controls
      expect(k('main-sheet-pick-phone'), findsNothing);
      t.h.container.dispose();
    });

    testWidgets('changing main during a live calls the picture route and shows the new name from the next status', (tester) async {
      final t = await live(tester);
      await tester.tap(k('live-main-choose'));
      await settle(tester);
      await tester.tap(k('main-sheet-pick-$_serambi'));
      await settle(tester);
      await tester.tap(k('main-sheet-apply'));
      await settle(tester);
      expect(t.pictures, [
        {'main': _serambi},
      ]);
      expect(k('main-sheet'), findsNothing, reason: 'the sheet closes when the box took it');
      expect(t.box.picture?.main.name, 'Kamera Serambi');
      expect(find.byKey(const ValueKey('live-main-name')), findsOneWidget);
      expect(tester.widget<Text>(k('live-main-name')).data, 'Kamera Serambi');
      // the next status poll says the same
      await (t.h.container.read(liveBoxProvider.notifier) as LiveController).pollOnce();
      await settle(tester);
      expect(tester.widget<Text>(k('live-main-name')).data, 'Kamera Serambi');
      expect(t.source.mainRef, _serambi);
      t.h.container.dispose();
    });

    testWidgets('a refused change shows the box\'s message and keeps the old choice', (tester) async {
      final t = await live(tester);
      t.pictureStatus = 409;
      t.pictureError = {'errors': ['Kamera H.265 tidak boleh ditarik oleh MAXCOM.'], 'code': 'camera_h265'};
      await tester.tap(k('live-main-choose'));
      await settle(tester);
      await tester.tap(k('main-sheet-pick-$_serambi'));
      await settle(tester);
      await tester.tap(k('main-sheet-apply'));
      await settle(tester);
      expect(k('main-sheet'), findsOneWidget, reason: 'the sheet stays open to choose again');
      expect(tester.widget<Text>(k('main-sheet-error')).data, picRefuseH265(AppLang.ms));
      expect(find.text(picRefuseH265(AppLang.ms)), findsOneWidget);
      expect(tester.widget<FilledButton>(k('main-sheet-apply')).onPressed, isNull, reason: 'back on the choice that is on air');
      await tester.tap(k('main-sheet-close'));
      await settle(tester);
      expect(tester.widget<Text>(k('live-main-name')).data, 'Laptop Slaid');
      expect(t.source.mainRef, _laptop);
      t.h.container.dispose();
    });

    testWidgets('[audit 2 M8] from the phone to a saved source, refused by the box: the phone camera is the picture again', (tester) async {
      final t = await _open(tester, video: VideoSourceKind.phone, savedMain: phoneRef);
      await _start(tester, t);
      expect(t.source.video, VideoSourceKind.phone);
      t.pictureStatus = 409;
      t.pictureError = {'errors': ['x'], 'code': 'source_in_use'};
      final out = await t.h.container.read(liveSourceProvider.notifier).changeMainDuringLive(_serambi);
      await settle(tester);
      expect(out.ok, isFalse);
      expect(t.pub.sourceSwitches.first, VideoSourceKind.external, reason: 'the switch was made before the box answered');
      expect(t.pub.sourceSwitches.last, VideoSourceKind.phone, reason: 'the phone sends its camera again');
      expect(t.source.video, VideoSourceKind.phone);
      expect(t.source.mainRef, phoneRef);
      t.h.container.dispose();
    });

    testWidgets('every refusal of the box is worded in the app language', (tester) async {
      for (final l in AppLang.values) {
        for (final code in ['source_not_found', 'camera_off', 'camera_not_set', 'camera_test_busy', 'camera_h265', 'audio_unsupported', 'pip_unavailable', 'source_in_use', 'picture_same', 'mediamtx_down', 'unreachable']) {
          final text = picRefusal(l, code, 'Ayat dari kotak');
          expect(text, isNot('Ayat dari kotak'), reason: '$code in ${l.name}');
          expect(text.trim(), isNotEmpty);
          expect(RegExp('[–—→≈]').hasMatch(text), isFalse, reason: 'no dash, arrow or approx sign in $code');
        }
        expect(picRefusal(l, 'something_new', 'Ayat dari kotak'), 'Ayat dari kotak');
        expect(picRefusal(l, 'something_new'), picRefuseFailed(l));
      }
    });

    testWidgets('the sound note shows when the camera sound is on air in a one-picture live, and not otherwise', (tester) async {
      var t = await live(tester, mix: LiveAudioMix(
        camera: const AudioSourceMix(enabled: true, volume: 100),
        deviceMic: const AudioSourceMix(enabled: false, volume: 100),
        boxInput: const AudioSourceMix(enabled: false, volume: 100),
      ));
      expect(soundOn(t.source.mix), idCamera);
      await tester.tap(k('live-main-choose'));
      await settle(tester);
      expect(k('main-sheet-note'), findsNothing, reason: 'nothing picked yet');
      // the sound moves with the picture: the body must not also say that the sound does not change
      expect(tester.widget<Text>(k('main-sheet-body')).data, 'TV dan YouTube bertukar bersama.');
      expect(find.textContaining('Bunyi tidak berubah'), findsNothing);
      await tester.tap(k('main-sheet-pick-$_serambi'));
      await settle(tester);
      expect(k('main-sheet-note'), findsOneWidget);
      expect(find.text(picMainSoundNote(AppLang.ms, 'Kamera Serambi')), findsOneWidget);
      t.h.container.dispose();
      await tester.pumpWidget(const SizedBox());

      t = await live(
        tester,
        boxInput: true,
        mix: LiveAudioMix(
          camera: const AudioSourceMix(enabled: false, volume: 0),
          deviceMic: const AudioSourceMix(enabled: false, volume: 100),
          boxInput: const AudioSourceMix(enabled: true, volume: 100),
        ),
      );
      await tester.tap(k('live-main-choose'));
      await settle(tester);
      await tester.tap(k('main-sheet-pick-$_serambi'));
      await settle(tester);
      expect(k('main-sheet-note'), findsNothing, reason: 'the box microphone is the sound: it does not move');
      expect(tester.widget<Text>(k('main-sheet-body')).data, 'TV dan YouTube bertukar bersama. Bunyi tidak berubah.');
      t.h.container.dispose();
    });

    testWidgets('the sheet body is worded for both cases in the three languages', (tester) async {
      expect(picChooseMainBodyTogether(AppLang.ms), 'TV dan YouTube bertukar bersama.');
      expect(picChooseMainBodyTogether(AppLang.en), 'The TV and YouTube change together.');
      expect(picChooseMainBodyTogether(AppLang.ar), 'يتغير التلفاز وYouTube معًا.');
      for (final l in AppLang.values) {
        expect(picChooseMainBody(l), startsWith(picChooseMainBodyTogether(l)));
        expect(picChooseMainBody(l).length, greaterThan(picChooseMainBodyTogether(l).length));
      }
    });

    testWidgets('a lost main picture says Terputus', (tester) async {
      final t = await live(tester);
      t.livePictureState = 'lost';
      await (t.h.container.read(liveBoxProvider.notifier) as LiveController).pollOnce();
      await settle(tester);
      expect(find.descendant(of: k('live-main-card'), matching: find.text('Terputus')), findsOneWidget);
      t.h.container.dispose();
    });

    testWidgets('a member who cannot list the sources sees the card but no Pilih, and the old picker before the start', (tester) async {
      final t = await _open(tester, listFails: true);
      expect(t.source.sourcesUi, isFalse);
      expect(k('video-pick-phone'), findsOneWidget);
      expect(k('main-pick-phone'), findsNothing);
      t.livePictureRef = _laptop;
      t.livePictureName = 'Laptop Slaid';
      await _start(tester, t);
      // this phone pulls the camera itself: the live opens folded on the picture, unfolded it shows the card
      await tester.tap(k('live-expand'));
      await settle(tester);
      expect(t.starts.single.containsKey('sourceId'), isFalse);
      expect(k('live-main-card'), findsOneWidget);
      expect(k('live-main-choose'), findsNothing);
      t.h.container.dispose();
    });
  });

  group('camera control row (any saved camera)', () {
    testWidgets('a second saved camera with control on shows the row and sends to its own id', (tester) async {
      final t = await _open(tester, roles: const ['admin'], savedMain: _serambi, controlOn: {_serambi});
      expect(t.source.mainRef, _serambi);
      expect(k('live-camera-control'), findsOneWidget);
      await tester.tap(k('camera-control-toggle'));
      await settle(tester);
      await tester.tap(k('camera-control-preset-2'));
      await settle(tester);
      final calls = t.h.box.seen.where((r) => r.method == 'POST' && r.url.path.endsWith('/control'));
      expect(calls.single.url.path, '/api/live/sources/$_serambi/control');
      expect(jsonDecode(calls.single.body), {'action': 'preset', 'preset': 2});
      t.h.container.dispose();
    });

    testWidgets('a saved camera with control off shows no row', (tester) async {
      final t = await _open(tester, roles: const ['admin'], savedMain: _serambi, controlOn: {_mimbar});
      expect(t.source.mainRef, _serambi);
      expect(k('live-camera-control'), findsNothing);
      t.h.container.dispose();
    });

    testWidgets('a pushed source shows no row', (tester) async {
      final t = await _open(tester, roles: const ['admin'], savedMain: _laptop, controlOn: {_laptop});
      expect(t.source.mainRef, _laptop);
      expect(k('live-camera-control'), findsNothing);
      expect(t.paths, isNot(contains('/api/live/sources')), reason: 'a pushed source is never asked about');
      t.h.container.dispose();
    });

    testWidgets('a member whose list read is refused gets no row', (tester) async {
      final t = await _open(tester, savedMain: _serambi, controlOn: {_serambi});
      expect(k('live-camera-control'), findsNothing);
      t.h.container.dispose();
    });

    testWidgets('the row follows the control setting again after the setup page is closed', (tester) async {
      final on = <String>{_serambi};
      final t = await _open(tester, roles: const ['admin'], savedMain: _serambi, controlOn: on);
      expect(k('live-camera-control'), findsOneWidget);
      await tester.tap(k('live-setup-gear'));
      await settle(tester);
      expect(find.byType(LiveSetupPage), findsOneWidget);
      on.clear(); // control turned off on the setup page
      Navigator.of(tester.element(find.byType(LiveSetupPage))).pop();
      await settle(tester);
      expect(k('live-camera-control'), findsNothing);
      await tester.tap(k('live-setup-gear'));
      await settle(tester);
      on.add(_serambi); // and on again
      Navigator.of(tester.element(find.byType(LiveSetupPage))).pop();
      await settle(tester);
      expect(k('live-camera-control'), findsOneWidget);
      t.h.container.dispose();
    });

    testWidgets('the old camera keeps its row through the old route', (tester) async {
      final t = await _open(
        tester,
        roles: const ['admin'],
        sources: [_src('external', 'Kamera Mimbar'), _src(_serambi, 'Kamera Serambi')],
        controlOn: {'external'},
      );
      expect(t.source.mainRef, legacySourceId);
      expect(k('live-camera-control'), findsOneWidget);
      await tester.tap(k('camera-control-toggle'));
      await settle(tester);
      await tester.tap(k('camera-control-preset-3'));
      await settle(tester);
      final calls = t.h.box.seen.where((r) => r.method == 'POST' && r.url.path.endsWith('/control'));
      expect(calls.single.url.path, '/api/live/camera/control');
      t.h.container.dispose();
    });
  });

  group('goldens', () {
    Future<void> scrollTo(WidgetTester tester, String key, {double alignment = 0.02}) async {
      final f = k(key);
      for (var i = 0; i < 40 && f.evaluate().isEmpty; i++) {
        await tester.drag(find.byType(ListView).first, const Offset(0, -300));
        await tester.pump();
      }
      expect(f, findsOneWidget, reason: key);
      await Scrollable.ensureVisible(tester.element(f), alignment: alignment);
      await tester.pumpAndSettle();
    }

    Future<void> shoot(WidgetTester tester, _T t, String name, {String? focus, List<GoldenSize> sizes = GoldenSize.values}) async {
      for (final size in sizes) {
        await pumpAtSize(tester, t.h.app, size);
        if (focus != null) await scrollTo(tester, focus);
        await expectLater(find.byWidget(t.h.app), matchesGoldenFile('${name}_${size.name}.png'), reason: 'golden $name at ${size.name}');
      }
    }

    testWidgets('live_before_main_list (3B)', (tester) async {
      final t = await _open(tester, savedMain: _mimbar);
      await shoot(tester, t, 'live_before_main_list', focus: 'live-section-video');
      t.h.container.dispose();
    });

    testWidgets('live_before_main_list_ar_phone', (tester) async {
      final t = await _open(
        tester,
        savedMain: _laptop,
        extra: [appLangStoreProvider.overrideWithValue(MemoryAppLangStore(AppLang.ar))],
      );
      await shoot(tester, t, 'live_before_main_list_ar', focus: 'live-section-video', sizes: const [GoldenSize.phone]);
      t.h.container.dispose();
    });

    testWidgets('live_during_one_picture (5B)', (tester) async {
      // the admin chose that MAXCOM pulls the camera: the live opens on the control card, not folded on a picture
      final t = await _open(tester, savedMain: _mimbar, extra: [liveVideoPathStoreProvider.overrideWithValue(_PathStore('box'))]);
      t.livePictureRef = _mimbar;
      await _start(tester, t);
      await shoot(tester, t, 'live_during_one_picture', focus: 'live-main-card', );
      t.h.container.dispose();
    });

    testWidgets('live_during_main_sheet (4F)', (tester) async {
      final t = await _open(
        tester,
        savedMain: _laptop,
        mix: LiveAudioMix(
          camera: const AudioSourceMix(enabled: true, volume: 100),
          deviceMic: const AudioSourceMix(enabled: false, volume: 100),
          boxInput: const AudioSourceMix(enabled: false, volume: 100),
        ),
      );
      t.livePictureRef = _laptop;
      t.livePictureName = 'Laptop Slaid';
      await _start(tester, t);
      for (final size in GoldenSize.values) {
        await pumpAtSize(tester, t.h.app, size);
        await scrollTo(tester, 'live-main-card', alignment: 0.3);
        await tester.tap(k('live-main-choose'));
        await tester.pumpAndSettle();
        await tester.tap(k('main-sheet-pick-$_serambi'));
        await tester.pumpAndSettle();
        await expectLater(find.byWidget(t.h.app), matchesGoldenFile('live_during_main_sheet_${size.name}.png'));
        await tester.tap(k('main-sheet-close'));
        await tester.pumpAndSettle();
      }
      t.h.container.dispose();
    });
  });

  group('B-002: a slow or failed answer never removes "Video diambil oleh"', () {
    Map<String, Object?> listOf(List<String> ids) => {
      'sources': [
        for (final x in _sources())
          if (ids.contains(x['id'])) {for (final f in ['id', 'name', 'kind', 'type', 'mode', 'state']) f: x[f]},
      ],
    };

    testWidgets('a list that fails on reload keeps the list and the choice', (tester) async {
      final t = await _open(tester, savedMain: _mimbar);
      expect(k('video-path-choice'), findsOneWidget);
      t.h.handlers['GET /api/live/picture/sources'] = (r) async => jsonResponse(500, {'errors': ['x']});
      await t.h.container.read(liveSourceProvider.notifier).refresh();
      await settle(tester);
      expect(t.source.sourcesUi, isTrue);
      expect(t.source.mainRef, _mimbar);
      expect(k('video-path-choice'), findsOneWidget);
    });

    testWidgets('a refusal (403) is a real answer: the older layout', (tester) async {
      final t = await _open(tester, savedMain: _mimbar);
      t.h.handlers['GET /api/live/picture/sources'] = (r) async => jsonResponse(403, {'errors': ['x'], 'code': 'forbidden'});
      await t.h.container.read(liveSourceProvider.notifier).refresh();
      expect(t.source.sourcesUi, isFalse);
    });

    testWidgets('the Box\'s health not known yet: the list is asked for, not treated as unsupported', (tester) async {
      final t = await _open(tester, savedMain: _mimbar, videoSources: false, extra: [healthProvider.overrideWith(_UnknownHealth.new)]);
      expect(t.source.sourcesUi, isTrue);
      expect(k('video-path-choice'), findsOneWidget);
    });

    testWidgets('an older reload that answers last does not overwrite a newer one', (tester) async {
      final t = await _open(tester, savedMain: _mimbar);
      final slow = Completer<void>();
      var calls = 0;
      t.h.handlers['GET /api/live/picture/sources'] = (r) async {
        if (++calls == 1) {
          await slow.future;
          return jsonResponse(200, listOf([_mimbar]));
        }
        return jsonResponse(200, listOf([_mimbar, _serambi]));
      };
      final n = t.h.container.read(liveSourceProvider.notifier);
      final first = n.refresh();
      await settle(tester);
      final second = n.refresh();
      await settle(tester);
      slow.complete();
      await settle(tester);
      await Future.wait([first, second]);
      expect(t.source.sources.map((s) => s.id), [_mimbar, _serambi]);
    });

    testWidgets('a choice made while a reload is reading is not undone by it', (tester) async {
      final t = await _open(tester, savedMain: _mimbar);
      final slow = Completer<void>();
      var calls = 0;
      t.h.handlers['GET /api/live/picture/sources'] = (r) async {
        if (++calls == 1) await slow.future;
        return jsonResponse(200, listOf([_mimbar, _serambi]));
      };
      final n = t.h.container.read(liveSourceProvider.notifier);
      final reload = n.refresh();
      await settle(tester);
      n.selectCorner('tl');
      // the switch prepares the engine, which waits for the load: both finish once the list answers
      final choice = n.selectMain(phoneRef);
      await settle(tester);
      slow.complete();
      await settle(tester);
      await Future.wait([reload, choice]);
      expect(t.source.video, VideoSourceKind.phone);
      expect(t.source.corner, 'tl');
    });

    testWidgets('a picture the Box tells while the page is loading is applied after it', (tester) async {
      final slow = Completer<void>();
      final t = await _open(tester, savedMain: _mimbar);
      var calls = 0;
      t.h.handlers['GET /api/live/picture/sources'] = (r) async {
        if (++calls == 1) await slow.future;
        return jsonResponse(200, listOf([_mimbar, _serambi]));
      };
      final container = ProviderScope.containerOf(tester.element(k('live-start')));
      final n = container.read(liveSourceProvider.notifier);
      final reload = n.refresh();
      await settle(tester);
      container.read(liveNextProvider.notifier).fromStatus(const LiveNextLiveDto(picture: _serambi));
      await settle(tester);
      slow.complete();
      await reload;
      await settle(tester);
      expect(t.source.mainRef, _serambi);
    });

    testWidgets('a laptop as the main picture: greyed, taken by MAXCOM', (tester) async {
      await _open(tester, savedMain: _laptop);
      final b = tester.widget<SegmentedButton<String>>(k('video-path-choice'));
      expect(b.selected, {videoPathBox});
      expect(b.onSelectionChanged, isNull);
      expect(find.text('Hanya untuk kamera IP.'), findsOneWidget);
    });

    testWidgets('a slow read keeps the card, a failed one greys it and keeps the choice', (tester) async {
      final t = await _open(tester, savedMain: _mimbar);
      final slow = Completer<void>();
      t.h.handlers['GET /api/live/picture/sources'] = (r) async {
        await slow.future;
        return jsonResponse(500, {'errors': ['x']});
      };
      final reload = t.h.container.read(liveSourceProvider.notifier).refresh();
      await settle(tester);
      expect(k('video-path'), findsOneWidget);
      slow.complete();
      await reload;
      await settle(tester);
      expect(k('video-path'), findsOneWidget);
      expect(find.text('MAXCOM belum menjawab. Pilihan terakhir dikekalkan.'), findsOneWidget);
    });

    testWidgets('a choice the Box does not keep is said', (tester) async {
      final t = await _open(tester, savedMain: _mimbar);
      t.h.container.read(liveNextProvider.notifier).fromStatus(const LiveNextLiveDto(picture: _mimbar));
      t.h.handlers['PUT /api/live/next'] = (r) async => jsonResponse(500, {'errors': ['x']});
      await tester.tap(k('main-pick-$_serambi'));
      await settle(tester);
      expect(find.text('Pilihan ini tidak dapat disimpan pada MAXCOM.'), findsOneWidget);
    });
  });
}

class _UnknownHealth extends HealthNotifier {
  @override
  Future<Read<HealthDto>?> build() async => null;
}
