// The Live screen with two pictures (Task 15b, mockups 3C, 3D, 4A to 4E, 5A): the small picture is chosen before the
// start and arranged during the live in one card. Everything about two pictures is hidden unless the Box reports `videoPip`.
// The Box here is a fake gateway that follows the wire shapes of the plan (`picture`, `POST /api/live/picture`).

import 'dart:async';
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:surau_app/box/wire.dart' show LiveNextLiveDto, LivePictureDto, LivePictureRefDto;
import 'package:shared_preferences/shared_preferences.dart';
import 'package:surau_app/app/app_lang.dart';
import 'package:surau_app/app/providers.dart' show settingsProvider;
import 'package:surau_app/features/labels_src.dart';
import 'package:surau_app/features/live/fake_publisher.dart';
import 'package:surau_app/features/live/live_fold.dart';
import 'package:surau_app/features/live/live_controller.dart';
import 'package:surau_app/features/live/live_source.dart';
import 'package:surau_app/features/live/publisher.dart';
import 'package:surau_app/l10n/generated/s.dart';
import 'package:surau_app/features/shell/live_camera_gateway.dart'
    show AudioSourceMix, LiveAudioMix;

import '../../golden_sizes.dart';
import '../fakes.dart';
import '../shell/harness.dart';

Finder k(String key) => find.byKey(ValueKey(key));

class _MemStore implements LiveSourceStore {
  _MemStore({this.mix});

  final LiveAudioMix? mix;

  @override
  Future<({VideoSourceKind video, LiveAudioMix mix, Map<String, int> offsets})?>
  read() async => (
    video: VideoSourceKind.external,
    mix: mix ?? defaultMix(VideoSourceKind.external),
    offsets: const {idDeviceMic: 0, idBoxInput: 0},
  );

  @override
  Future<void> write(VideoSourceKind v, LiveAudioMix m) async {}
}

class _MemSmall implements LiveSmallStore {
  _MemSmall([this.ref, this.corner = 'br']);

  String? ref;
  String corner;

  @override
  Future<({String? ref, String corner})> read() async =>
      (ref: ref, corner: corner);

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

Map<String, Object?> _src(
  String id,
  String name, {
  String kind = 'ipCamera',
  String type = 'rtsp',
  String state = 'ready',
}) => {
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

String _nameOf(String ref) => ref == 'phone'
    ? 'Kamera telefon'
    : (_sources().firstWhere((s) => s['id'] == ref)['name'] as String);

/// The picture status the fake Box reports.
class _Pic {
  String main = _laptop;
  String? small;
  String smallState = 'received';
  String corner = 'br';

  /// Side by side or over the picture; only said by a Box that reports `videoPipSide`.
  String? layout;
  bool show = true;
  bool canPip = true;
  String? pipReason;
  bool preview = false;
  bool phoneTrack = false;

  Map<String, Object?> json() => {
    'main': {'ref': main, 'name': _nameOf(main), 'state': 'received'},
    'small': small == null
        ? null
        : {
            'ref': small,
            'name': _nameOf(small!),
            'state': show ? smallState : 'hidden',
          },
    'corner': corner,
    if (layout != null) 'layout': layout,
    'show': show,
    'canPip': canPip,
    if (pipReason != null) 'pipReason': pipReason,
    'preview': preview,
    if (phoneTrack) 'phoneTrack': true,
    if (phoneTrack)
      'phoneSrt': {
        'host': '10.168.1.2',
        'port': 8890,
        'streamId': 'publish:surau-in:u1:p1',
        'passphrase': 'phrase0123456789',
      },
  };
}

class _T {
  _T(this.h);

  final ShellHarness h;
  final List<Map<String, dynamic>> starts = [];
  final List<Map<String, dynamic>> pictures = [];
  final _Pic pic = _Pic();
  bool liveRunning = false;

  /// false: the live began with the phone's (or iPad's) own camera as the main picture.
  bool pulled = true;

  /// false: another device's live.
  bool mine = true;

  /// The box microphone the Box reports.
  bool boxMic = true;

  /// `nextLive` of the status; null: a Box that does not keep the next live's choices.
  Map<String, Object?>? nextLive;

  /// The publisher of the test (a [FakeAndroidPublisher] when the Android one was asked for).
  late LivePublisher pub;

  /// false: the Box takes a swap but its status shows the old layout for now.
  bool applyPicture = true;

  LiveSourceState get source => h.container.read(liveSourceProvider);
  LiveBoxStatus get box => h.container.read(liveBoxProvider);
}

/// A publisher that cannot send a second picture (the Android app): the plain [LivePublisher] over a [FakePublisher].
class _NoPicturePublisher implements LivePublisher {
  final FakePublisher _p = FakePublisher();

  @override
  Stream<PublisherState> get states => _p.states;
  @override
  PublisherState get current => _p.current;
  @override
  Future<void> prepare(PublisherConfig c) => _p.prepare(c);
  @override
  Future<void> start(PublisherTargets t) => _p.start(t);
  @override
  Future<void> startYoutube(String url) => _p.startYoutube(url);
  @override
  Future<void> stop() => _p.stop();
  @override
  Future<List<String>> sessionRecordings() => _p.sessionRecordings();
  @override
  String? get recordingSessionId => _p.recordingSessionId;
  @override
  Future<void> switchCamera() => _p.switchCamera();
  @override
  void setMuted(bool muted) => _p.setMuted(muted);
  @override
  Widget preview(BuildContext context) => _p.preview(context);
}

Future<_T> _open(
  WidgetTester tester, {
  bool canSendSecond = true,
  bool android = false,
  bool pip = true,
  bool side = false,
  String? pipRefused,
  String savedMain = _laptop,
  GoldenSize size = GoldenSize.phone,
  AppLang? lang,
  LiveSmallStore? smallStore,
  String device = 'phone',
  LiveAudioMix? mix,
  bool boxMic = true,
}) async {
  final LivePublisher pub = android
      ? FakeAndroidPublisher()
      : (canSendSecond ? FakePublisher() : _NoPicturePublisher());
  final h = await pumpShell(
    tester,
    roles: const ['live'],
    size: size,
    health: {
      ...healthyJson,
      'features': [
        ...(healthyJson['features'] as List),
        'videoSources',
        if (pip) 'videoPip',
        if (side) 'videoPipSide',
      ],
      if (pipRefused != null)
        'capability': {
          'level': 'reencode',
          'refused': [
            {'level': 'pip', 'reason': pipRefused},
          ],
        },
    },
    overrides: [
      livePublisherProvider.overrideWithValue(pub),
      liveDeviceKindProvider.overrideWithValue(device),
      liveSourceStoreProvider.overrideWithValue(_MemStore(mix: mix)),
      liveMainRefStoreProvider.overrideWithValue(_MemMain(savedMain)),
      liveSmallStoreProvider.overrideWithValue(smallStore ?? _MemSmall()),
      if (lang != null)
        appLangStoreProvider.overrideWithValue(MemoryAppLangStore(lang)),
    ],
  );
  final t = _T(h)
    ..pub = pub
    ..boxMic = boxMic;
  t.pic.main = savedMain;
  t.pic.canPip = pip;
  if (side) t.pic.layout = 'corner';
  tester.view.physicalSize = const Size(412, 3600) * goldenPixelRatio;
  addTearDown(tester.view.resetPhysicalSize);
  h.settings['liveCamera'] = {
    'enabled': true,
    'name': 'Kamera Mimbar',
    'transport': 'auto',
  };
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
      'profile': {
        'preset': 1,
        'focus': 'continuous',
        'tracking': 'off',
        'exposureEv': 0.0,
      },
    },
  });
  h.handlers['GET /api/live/audio-inputs'] = (r) async => jsonResponse(200, {
    'available': t.boxMic,
    'devices': <Object>[],
    'selected': null,
  });
  h.handlers['GET /api/live/picture/sources'] = (r) async =>
      jsonResponse(200, {'sources': _sources()});
  h.handlers['POST /api/live/start'] = (r) async {
    t.starts.add(jsonDecode(r.body) as Map<String, dynamic>);
    t.liveRunning = true;
    return jsonResponse(200, {
      'session': {'id': 's1'},
      'ingest': {
        'srt': {
          'host': '10.168.1.2',
          'port': 8890,
          'streamId': 'x',
          'passphrase': 'y',
        },
        'picture': {
          'path': 'surau-in',
          'srt': {
            'host': '10.168.1.2',
            'port': 8890,
            'streamId': 'publish:surau-in:s1:q1',
            'passphrase': 'startphrase012345',
          },
        },
      },
    });
  };
  Map<String, Object?> status() => {
    'session': t.liveRunning
        ? {
            'id': 's1',
            'startedBy': 'Ustaz Ali',
            'mine': t.mine,
            'videoPath': t.pulled ? 'box' : 'device',
            'boxPulled': t.pulled,
            'startedBoxPulled': t.pulled,
            'source': device == 'ipad' ? 'web' : 'android',
          }
        : null,
    'video': 'external',
    if (t.liveRunning) 'picture': t.pic.json(),
    'nextLive': ?t.nextLive,
    'warnings': <Object>[],
    'ingest': {'ready': t.liveRunning},
    'relay': {'state': 'off'},
    'youtube': {'signedIn': true, 'state': 'none'},
  };
  h.handlers['GET /api/live/status'] = (r) async => jsonResponse(200, status());
  h.handlers['POST /api/live/picture'] = (r) async {
    final body = jsonDecode(r.body) as Map<String, dynamic>;
    t.pictures.add(body);
    if (!t.applyPicture) return jsonResponse(200, status());
    if (body['swap'] == true && t.pic.small != null) {
      final m = t.pic.main;
      t.pic.main = t.pic.small!;
      t.pic.small = m;
    }
    if (body.containsKey('main')) t.pic.main = body['main'] as String;
    if (body.containsKey('small')) t.pic.small = body['small'] as String?;
    if (body['show'] is bool) t.pic.show = body['show'] as bool;
    if (body['corner'] is String) t.pic.corner = body['corner'] as String;
    if (body['layout'] is String) t.pic.layout = body['layout'] as String;
    return jsonResponse(200, status());
  };
  h.container.invalidate(settingsProvider);
  h.router.go('/live');
  await settle(tester);
  // the row "Gambar utama" is closed until it is opened (revision 3, N3): these tests choose from its list
  if (find
      .byKey(const ValueKey('live-section-video-head'))
      .evaluate()
      .isNotEmpty) {
    await tester.ensureVisible(
      find.byKey(const ValueKey('live-section-video-head')),
    );
    await tester.tap(find.byKey(const ValueKey('live-section-video-head')));
    await settle(tester);
  }
  return t;
}

Future<void> _poll(WidgetTester tester, _T t) async {
  await (t.h.container.read(liveBoxProvider.notifier) as LiveController)
      .pollOnce();
  await settle(tester);
}

Future<void> _start(WidgetTester tester, _T t) async {
  await tester.tap(k('live-start'));
  await settle(tester);
  await _poll(tester, t);
}

Future<void> _openSmall(WidgetTester tester) async {
  await tester.ensureVisible(k('live-section-small-head'));
  await tester.tap(k('live-section-small-head'));
  await settle(tester);
}

Future<void> scrollTo(
  WidgetTester tester,
  String key, {
  double alignment = 0.02,
}) async {
  final f = k(key);
  // the lazy list may be left below the section by the size before: back to the top first
  for (var i = 0; i < 40 && f.evaluate().isEmpty; i++) {
    await tester.drag(find.byType(ListView).last, const Offset(0, 600));
    await tester.pump();
  }
  for (var i = 0; i < 40 && f.evaluate().isEmpty; i++) {
    await tester.drag(find.byType(ListView).last, const Offset(0, -300));
    await tester.pump();
  }
  expect(f, findsOneWidget, reason: key);
  await Scrollable.ensureVisible(tester.element(f), alignment: alignment);
  await tester.pumpAndSettle();
}

void main() {
  setUp(() => SharedPreferences.setMockInitialValues({}));

  group('the small picture is remembered', () {
    testWidgets(
      'the small picture and its corner of the last time are back after a restart',
      (tester) async {
        final t = await _open(tester, smallStore: _MemSmall(_mimbar, 'tl'));
        expect(t.source.smallRef, _mimbar);
        expect(t.source.corner, 'tl');
      },
    );

    testWidgets(
      'a small picture that is the main one, or no longer offered, is not brought back',
      (tester) async {
        final same = await _open(
          tester,
          savedMain: _laptop,
          smallStore: _MemSmall(_laptop, 'bl'),
        );
        expect(same.source.smallRef, isNull);
        expect(
          same.source.corner,
          'bl',
          reason: 'the corner is kept whatever the small picture',
        );
      },
    );

    testWidgets('picking and moving write to the store', (tester) async {
      final store = _MemSmall();
      final t = await _open(tester, smallStore: store);
      await _openSmall(tester);
      await tester.tap(k('small-pick-$_mimbar'));
      await settle(tester);
      expect(store.ref, _mimbar);
      await tester.tap(k('corner-tr'));
      await settle(tester);
      expect(store.corner, 'tr');
      expect(t.source.corner, 'tr');
      await tester.tap(k('small-pick-none'));
      await settle(tester);
      expect(store.ref, isNull);
    });
  });

  group('names after a swap', () {
    test(
      'a status that comes back without a name keeps the name the screen had',
      () {
        const prev = LivePictureDto(
          main: LivePictureRefDto(
            ref: 'a',
            name: 'Kamera Mimbar',
            state: 'received',
          ),
          small: LivePictureRefDto(
            ref: 'b',
            name: 'Laptop Slaid',
            state: 'received',
          ),
        );
        const next = LivePictureDto(
          main: LivePictureRefDto(ref: 'b', name: '', state: 'received'),
          small: LivePictureRefDto(ref: 'a', name: '', state: 'received'),
        );
        final kept = pictureKeepingNames(next, prev)!;
        expect(kept.main.name, 'Laptop Slaid');
        expect(kept.small!.name, 'Kamera Mimbar');
        // a name the Box gives wins
        const named = LivePictureDto(
          main: LivePictureRefDto(ref: 'b', name: 'Laptop', state: 'received'),
        );
        expect(pictureKeepingNames(named, prev)!.main.name, 'Laptop');
        expect(pictureKeepingNames(null, prev), isNull);
      },
    );

    test('the bare holder swaps with both names kept', () async {
      final box = LiveBoxNotifier(
        const LiveBoxStatus(
          picture: LivePictureDto(
            main: LivePictureRefDto(
              ref: 'a',
              name: 'Kamera Mimbar',
              state: 'received',
            ),
            small: LivePictureRefDto(
              ref: 'b',
              name: 'Laptop Slaid',
              state: 'received',
            ),
            show: true,
            canPip: true,
          ),
        ),
      );
      final c = ProviderContainer(
        overrides: [liveBoxProvider.overrideWith(() => box)],
      );
      addTearDown(c.dispose);
      await c.read(liveBoxProvider.notifier).changePicture({'swap': true});
      final p = c.read(liveBoxProvider).picture!;
      expect(p.main.name, 'Laptop Slaid');
      expect(p.small!.name, 'Kamera Mimbar');
    });
  });

  group('before the start', () {
    testWidgets(
      'the small picture row says Tiada, and its list greys the main choice',
      (tester) async {
        await _open(tester, savedMain: _laptop);
        expect(k('live-section-small'), findsOneWidget);
        expect(
          find.descendant(
            of: k('live-section-small'),
            matching: find.text('Gambar kecil'),
          ),
          findsOneWidget,
        );
        expect(
          find.descendant(
            of: k('live-section-small'),
            matching: find.text('Tiada'),
          ),
          findsOneWidget,
        );
        await _openSmall(tester);
        expect(k('small-pick-none'), findsOneWidget);
        expect(find.text('Gambar utama sahaja'), findsOneWidget);
        expect(k('small-pick-phone'), findsOneWidget);
        expect(k('small-pick-$_mimbar'), findsOneWidget);
        final main = k('small-pick-$_laptop');
        expect(
          find.descendant(
            of: main,
            matching: find.text('Sudah dipilih sebagai gambar utama'),
          ),
          findsOneWidget,
        );
        expect(
          tester
              .widget<InkWell>(
                find.descendant(of: main, matching: find.byType(InkWell)).first,
              )
              .onTap,
          isNull,
        );
        await tester.tap(main, warnIfMissed: false);
        await settle(tester);
        expect(
          find.byKey(const ValueKey('small-corners')),
          findsNothing,
          reason: 'the main one cannot be the small one',
        );
      },
    );

    testWidgets(
      'an app that cannot send a second picture (Android) does not offer the phone as the small picture',
      (tester) async {
        await _open(tester, savedMain: _laptop, canSendSecond: false);
        await _openSmall(tester);
        expect(k('small-pick-none'), findsOneWidget);
        expect(k('small-pick-$_mimbar'), findsOneWidget);
        expect(k('small-pick-phone'), findsNothing);
      },
    );

    testWidgets('the corner tiles appear only once a small picture is picked', (
      tester,
    ) async {
      final t = await _open(tester);
      await _openSmall(tester);
      expect(k('small-corners'), findsNothing);
      await tester.tap(k('small-pick-$_mimbar'));
      await settle(tester);
      expect(k('small-corners'), findsOneWidget);
      for (final c in ['tl', 'tr', 'bl', 'br']) {
        expect(k('corner-$c'), findsOneWidget);
      }
      expect(find.text('Kedudukan gambar kecil'), findsOneWidget);
      expect(t.source.smallRef, _mimbar);
      await tester.tap(k('small-pick-none'));
      await settle(tester);
      expect(k('small-corners'), findsNothing);
      expect(t.source.smallRef, isNull);
    });

    testWidgets(
      'start sends small with its corner; with none there is no small',
      (tester) async {
        final t = await _open(tester);
        await _openSmall(tester);
        await tester.tap(k('small-pick-$_mimbar'));
        await settle(tester);
        await tester.tap(k('corner-tr'));
        await settle(tester);
        await tester.tap(k('live-start'));
        await settle(tester);
        expect(t.starts.single['small'], {'ref': _mimbar, 'corner': 'tr'});
        t.h.container.dispose();
      },
    );

    testWidgets('no small picture: the start body has no small', (
      tester,
    ) async {
      final t = await _open(tester);
      await tester.tap(k('live-start'));
      await settle(tester);
      expect(t.starts.single.containsKey('small'), isFalse);
      t.h.container.dispose();
    });

    testWidgets(
      'picking the small one as the main picture clears the small one',
      (tester) async {
        final t = await _open(tester);
        await _openSmall(tester);
        await tester.tap(k('small-pick-$_mimbar'));
        await settle(tester);
        await tester.ensureVisible(k('main-pick-$_mimbar'));
        await tester.tap(k('main-pick-$_mimbar'));
        await settle(tester);
        expect(t.source.mainRef, _mimbar);
        expect(t.source.smallRef, isNull);
      },
    );

    testWidgets(
      'no videoPip: one grey row with the reason, no list, no corner tiles',
      (tester) async {
        final t = await _open(
          tester,
          pip: false,
          pipRefused: 'android_no_encoder',
        );
        expect(k('small-unavailable-row'), findsOneWidget);
        expect(find.text('Tidak tersedia pada MAXCOM ini'), findsOneWidget);
        expect(
          find.text('MAXCOM ini memaparkan satu gambar sahaja'),
          findsOneWidget,
        );
        expect(
          find.textContaining('MAXCOM utama surau ini ialah Box Android'),
          findsOneWidget,
        );
        expect(k('live-section-small'), findsNothing);
        expect(k('small-corners'), findsNothing);
        await tester.tap(k('live-start'));
        await settle(tester);
        expect(t.starts.single.containsKey('small'), isFalse);
        t.h.container.dispose();
      },
    );

    testWidgets('no videoPip on a computer: the other body', (tester) async {
      await _open(tester, pip: false, pipRefused: 'box_slow');
      expect(
        find.text('Komputer MAXCOM ini tidak dapat menggabungkan dua gambar.'),
        findsOneWidget,
      );
    });
  });

  group('during the live', () {
    Future<_T> live(
      WidgetTester tester, {
      String? small = _mimbar,
      bool pip = true,
    }) async {
      final t = await _open(
        tester,
        pip: pip,
        pipRefused: pip ? null : 'android_no_encoder',
      );
      t.pic.small = small;
      t.pic.preview = false;
      await _start(tester, t);
      return t;
    }

    testWidgets(
      'one card: main row, swap, small row, the switch and the corners',
      (tester) async {
        final t = await live(tester);
        expect(k('live-picture-card'), findsOneWidget);
        expect(k('live-main-name'), findsOneWidget);
        expect(tester.widget<Text>(k('live-main-name')).data, 'Laptop Slaid');
        expect(tester.widget<Text>(k('live-small-name')).data, 'Kamera Mimbar');
        expect(k('live-swap'), findsOneWidget);
        expect(find.text('Tukar tempat'), findsOneWidget);
        expect(find.text('Tunjukkan gambar kecil'), findsOneWidget);
        expect(
          tester
              .widget<Switch>(
                find.descendant(
                  of: k('live-small-show'),
                  matching: find.byType(Switch),
                ),
              )
              .value,
          isTrue,
        );
        expect(k('live-corners'), findsOneWidget);
        expect(find.text('Disembunyikan'), findsNothing);
        t.h.container.dispose();
      },
    );

    testWidgets(
      'swap, hide and corner each send exactly one request, and no pause text',
      (tester) async {
        final t = await live(tester);
        await tester.tap(k('live-swap'));
        await tester.pump();
        await settle(tester);
        expect(t.pictures, [
          {'swap': true},
        ]);
        t.pictures.clear();
        await tester.tap(
          find.descendant(
            of: k('live-small-show'),
            matching: find.byType(Switch),
          ),
        );
        await settle(tester);
        expect(t.pictures, [
          {'show': false},
        ]);
        expect(find.text('Disembunyikan'), findsOneWidget);
        t.pictures.clear();
        await tester.tap(k('live-corner-tl'));
        await settle(tester);
        expect(t.pictures, [
          {'corner': 'tl'},
        ]);
        expect(find.text('Gambar mungkin terhenti seketika.'), findsNothing);
        t.h.container.dispose();
      },
    );

    testWidgets(
      'Tukar tempat is busy until the status shows the new layout, at most 4 s',
      (tester) async {
        final t = await live(tester);
        t.applyPicture = false;
        await tester.tap(k('live-swap'));
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 100));
        expect(k('live-swap-busy'), findsOneWidget);
        expect(
          tester.widget<ButtonStyleButton>(k('live-swap')).onPressed,
          isNull,
        );
        await tester.tap(k('live-swap'), warnIfMissed: false);
        await tester.pump();
        expect(
          t.pictures,
          hasLength(1),
          reason: 'a busy button sends nothing more',
        );
        // the Box now shows the swapped layout: the button is free again
        t.pic
          ..main = _mimbar
          ..small = _laptop;
        await _poll(tester, t);
        expect(k('live-swap-busy'), findsNothing);
        expect(tester.widget<Text>(k('live-main-name')).data, 'Kamera Mimbar');
        t.h.container.dispose();
      },
    );

    testWidgets(
      'Tukar tempat frees itself after 4 s when the layout never changes',
      (tester) async {
        final t = await live(tester);
        t.applyPicture = false;
        await tester.tap(k('live-swap'));
        await tester.pump(const Duration(seconds: 1));
        expect(k('live-swap-busy'), findsOneWidget);
        await tester.pump(const Duration(seconds: 4));
        await tester.pump();
        expect(k('live-swap-busy'), findsNothing);
        t.h.container.dispose();
      },
    );

    testWidgets(
      'a small picture that is lost shows the banner and keeps the controls',
      (tester) async {
        final t = await live(tester);
        t.pic.smallState = 'lost';
        await _poll(tester, t);
        expect(k('pic-small-lost-banner'), findsOneWidget);
        expect(
          find.text('Gambar kecil terputus, siaran diteruskan'),
          findsOneWidget,
        );
        expect(
          find.text(
            'TV dan YouTube memaparkan gambar utama sahaja. Bunyi tidak terjejas. Kamera Mimbar kembali sendiri apabila bersambung semula.',
          ),
          findsOneWidget,
        );
        expect(
          find.descendant(
            of: k('live-picture-card'),
            matching: find.text('Terputus'),
          ),
          findsOneWidget,
        );
        expect(k('live-swap'), findsOneWidget);
        expect(k('live-corners'), findsOneWidget);
        expect(k('live-small-show'), findsOneWidget);
        t.h.container.dispose();
      },
    );

    testWidgets(
      'no videoPip: the old main card, nothing about a small picture',
      (tester) async {
        final t = await live(tester, small: null, pip: false);
        expect(k('live-main-card'), findsOneWidget);
        expect(k('live-picture-card'), findsNothing);
        expect(k('small-unavailable-row'), findsNothing);
        expect(find.text('Gambar kecil'), findsNothing);
        expect(find.text('Tidak tersedia pada MAXCOM ini'), findsNothing);
        t.h.container.dispose();
      },
    );

    testWidgets('preview false draws the layout and opens no player', (
      tester,
    ) async {
      final t = await live(tester);
      expect(k('pic-layout'), findsOneWidget);
      expect(find.byKey(const ValueKey('pic-layout-small-br')), findsOneWidget);
      t.pic.corner = 'tr';
      await _poll(tester, t);
      expect(find.byKey(const ValueKey('pic-layout-small-tr')), findsOneWidget);
      expect(find.byType(Image), findsNothing);
      t.h.container.dispose();
    });

    testWidgets(
      'with no small picture: Tiada, Pilih, a line of warning, no swap, no corners',
      (tester) async {
        final t = await live(tester, small: null);
        expect(tester.widget<Text>(k('live-small-name')).data, 'Tiada');
        expect(k('live-swap'), findsNothing);
        expect(k('live-corners'), findsNothing);
        expect(k('live-small-show'), findsNothing);
        expect(k('pic-add-warning'), findsOneWidget);
        expect(
          find.text(
            'Gambar dan bunyi terhenti seketika apabila gambar kecil ditambah.',
          ),
          findsOneWidget,
        );
        await tester.tap(k('live-small-choose'));
        await settle(tester);
        await tester.tap(k('small-sheet-pick-$_mimbar'));
        await settle(tester);
        await tester.tap(k('small-sheet-apply'));
        await settle(tester);
        expect(t.pictures, [
          {'small': _mimbar},
        ]);
        expect(k('small-sheet'), findsNothing);
        expect(
          k('pic-add-warning'),
          findsNothing,
          reason: 'the small picture is now on air',
        );
        t.h.container.dispose();
      },
    );

    testWidgets(
      'a live that began with two pictures says nothing when the small one is hidden by Tiada',
      (tester) async {
        final t = await _open(tester);
        t.pic.small = null;
        await _openSmall(tester);
        await tester.tap(k('small-pick-$_mimbar'));
        await settle(tester);
        await tester.tap(k('live-start'));
        await settle(tester);
        t.pic.small = _mimbar;
        await _poll(tester, t);
        await tester.tap(k('live-small-choose'));
        await settle(tester);
        await tester.tap(k('small-sheet-pick-none'));
        await settle(tester);
        await tester.tap(k('small-sheet-apply'));
        await settle(tester);
        expect(t.pictures.last, {'small': null});
        expect(
          k('pic-add-warning'),
          findsNothing,
          reason: 'the encoder is already running: no break to warn of',
        );
        t.h.container.dispose();
      },
    );

    testWidgets('the small sheet greys the main one', (tester) async {
      final t = await live(tester);
      await tester.tap(k('live-small-choose'));
      await settle(tester);
      final main = k('small-sheet-pick-$_laptop');
      expect(
        find.descendant(
          of: main,
          matching: find.text('Sudah dipilih sebagai gambar utama'),
        ),
        findsOneWidget,
      );
      expect(find.text('Pilih gambar kecil'), findsOneWidget);
      t.h.container.dispose();
    });

    testWidgets('the main sheet greys the small one', (tester) async {
      final t = await live(tester);
      await tester.tap(k('live-main-choose'));
      await settle(tester);
      expect(
        find.descendant(
          of: k('main-sheet-pick-$_mimbar'),
          matching: find.text('Sedang digunakan sebagai gambar kecil'),
        ),
        findsOneWidget,
      );
      t.h.container.dispose();
    });
  });

  group('a live that began with the phone camera as the main picture', () {
    Future<_T> phoneMain(
      WidgetTester tester, {
      String device = 'phone',
    }) async {
      final t = await _open(
        tester,
        android: device == 'phone',
        device: device,
        savedMain: 'phone',
      );
      t.pulled = false;
      t.pic.small = _mimbar;
      await _start(tester, t);
      t.h.container.read(liveFoldedProvider.notifier).set(false);
      await settle(tester);
      await scrollTo(tester, 'live-picture-card');
      return t;
    }

    Future<void> tap(WidgetTester tester, Finder f) async {
      await tester.ensureVisible(f);
      await tester.tap(f);
      await settle(tester);
    }

    Finder showSwitch() => find.descendant(
      of: k('live-small-show'),
      matching: find.byType(Switch),
    );

    testWidgets('swap, show and position are sent; the main one has no Pilih', (
      tester,
    ) async {
      final t = await phoneMain(tester);
      expect(k('live-main-choose'), findsNothing);
      await tap(tester, k('live-swap'));
      expect(t.pictures, [
        {'swap': true},
      ]);
      expect(tester.widget<Text>(k('live-main-name')).data, 'Kamera Mimbar');
      expect(tester.widget<Text>(k('live-small-name')).data, 'Kamera telefon');
      expect(k('live-main-choose'), findsNothing);
      t.pictures.clear();
      await tap(tester, showSwitch());
      await tap(tester, k('live-corner-tl'));
      expect(t.pictures, [
        {'show': false},
        {'corner': 'tl'},
      ]);
      t.h.container.dispose();
    });

    testWidgets(
      'Android: the small sheet offers only what the Box takes, the one on air and Tiada',
      (tester) async {
        final t = await phoneMain(tester);
        await tap(tester, k('live-small-choose'));
        expect(k('small-sheet-pick-none'), findsOneWidget);
        expect(k('small-sheet-pick-$_mimbar'), findsOneWidget);
        expect(k('small-sheet-pick-$_laptop'), findsNothing);
        expect(k('small-sheet-pick-phone'), findsNothing);
        await tap(tester, k('small-sheet-pick-none'));
        await tap(tester, k('small-sheet-apply'));
        expect(t.pictures, [
          {'small': null},
        ]);
        expect(
          k('live-small-choose'),
          findsNothing,
          reason: 'the Box takes no new small picture from this live',
        );
        t.h.container.dispose();
      },
    );

    testWidgets('iPad: every saved source may be the small picture', (
      tester,
    ) async {
      final t = await phoneMain(tester, device: 'ipad');
      await tap(tester, k('live-small-choose'));
      expect(k('small-sheet-pick-$_laptop'), findsOneWidget);
      t.h.container.dispose();
    });

    testWidgets('another device\'s such live stays out of reach', (
      tester,
    ) async {
      final t = await _open(tester, android: true, savedMain: _laptop);
      t.pulled = false;
      t.mine = false;
      t.liveRunning = true;
      t.pic.main = 'phone';
      t.pic.small = _mimbar;
      await _poll(tester, t);
      expect(t.box.otherLive, isNotNull, reason: 'the live is seen');
      t.h.container.read(liveFoldedProvider.notifier).set(false);
      await settle(tester);
      // by design this device holds no session of that live, so no picture card is drawn for it at all
      expect(k('live-picture-card'), findsNothing);
      expect(k('live-swap'), findsNothing);
      expect(k('live-small-show'), findsNothing);
      expect(k('live-small-choose'), findsNothing);
      expect(t.pictures, isEmpty);
      t.h.container.dispose();
    });
  });

  group('the phone microphone where the phone sends no sound', () {
    const micOnly = LiveAudioMix(
      camera: AudioSourceMix(enabled: false, volume: 100),
      deviceMic: AudioSourceMix(enabled: true, volume: 100),
      boxInput: AudioSourceMix(enabled: false, volume: 100),
    );

    Future<void> openAudio(WidgetTester tester) async {
      await tester.ensureVisible(k('live-section-audio-head'));
      await tester.tap(k('live-section-audio-head'));
      await settle(tester);
    }

    testWidgets(
      'Android with the Box pulling: greyed with the reason, and the start uses the MAXCOM microphone',
      (tester) async {
        final t = await _open(tester, android: true, mix: micOnly);
        await openAudio(tester);
        expect(
          tester.widget<Text>(k('audio-status-deviceMic')).data,
          'Tidak dihantar apabila MAXCOM mengambil video',
        );
        await t.h.container
            .read(liveSourceProvider.notifier)
            .useOnly(idDeviceMic);
        await settle(tester);
        expect(t.source.mix.deviceMic.enabled, isFalse);
        await _start(tester, t);
        final audio = t.starts.single['audio'] as Map<String, dynamic>;
        expect((audio['deviceMic'] as Map)['enabled'], isFalse);
        expect((audio['boxInput'] as Map)['enabled'], isTrue);
        t.h.container.dispose();
      },
    );

    testWidgets('without a MAXCOM microphone the camera sound is chosen', (
      tester,
    ) async {
      final t = await _open(tester, android: true, mix: micOnly, boxMic: false);
      expect(t.source.mix.deviceMic.enabled, isFalse);
      expect(t.source.mix.camera.enabled, isTrue);
      expect(t.source.mix.camera.volume, 100);
      t.h.container.dispose();
    });

    testWidgets('iPad or web still sends it, so it stays chosen', (
      tester,
    ) async {
      final t = await _open(tester, device: 'ipad', mix: micOnly);
      await openAudio(tester);
      expect(t.source.mix.deviceMic.enabled, isTrue);
      expect(
        find.text('Tidak dihantar apabila MAXCOM mengambil video'),
        findsNothing,
      );
      t.h.container.dispose();
    });
  });

  group('a second tap while a picture sheet is opening', () {
    for (final (name, button, sheet) in [
      ('main', 'live-main-choose', 'main-sheet'),
      ('small', 'live-small-choose', 'small-sheet'),
    ]) {
      testWidgets('opens one $name sheet', (tester) async {
        final t = await _open(tester);
        t.pic.small = _mimbar;
        await _start(tester, t);
        final answer = t.h.handlers['GET /api/live/picture/sources']!;
        final slow = Completer<void>();
        t.h.handlers['GET /api/live/picture/sources'] = (r) async {
          await slow.future;
          return answer(r);
        };
        await tester.ensureVisible(k(button));
        await tester.tap(k(button));
        await tester.pump();
        await tester.tap(k(button));
        await tester.pump();
        slow.complete();
        await settle(tester);
        expect(k(sheet), findsOneWidget);
        // closed, it opens again: the guard was released
        Navigator.of(tester.element(k(sheet))).pop(false);
        await settle(tester);
        expect(k(sheet), findsNothing);
        await tester.tap(k(button));
        await settle(tester);
        expect(k(sheet), findsOneWidget);
        t.h.container.dispose();
      });
    }
  });

  group('a live this Android phone only controls, the next one picked', () {
    testWidgets('with the phone camera keeps the phone microphone', (
      tester,
    ) async {
      final t = await _open(tester, android: true);
      await _start(tester, t);
      expect(t.box.controlOnly, isTrue);
      await t.h.container
          .read(liveSourceProvider.notifier)
          .selectVideo(VideoSourceKind.phone);
      await settle(tester);
      expect(t.source.external, isFalse);
      expect(t.source.mix.deviceMic.enabled, isTrue);
      t.h.container.dispose();
    });
  });

  test('the new texts are in all three languages, without dashes', () {
    final all = <String Function(AppLang)>[
      picSmall,
      picNone,
      picNoneSub,
      picAlreadyMain,
      picCorner,
      picCornerTl,
      picCornerTr,
      picCornerBl,
      picCornerBr,
      picSwap,
      picShowSmall,
      picHidden,
      picSmallLostTitle,
      picOneOnlyTitle,
      picOneOnlyBody,
      picOneOnlyBodyPc,
      picInUseAsSmall,
      picChooseSmallTitle,
      picSmallAddWarning,
    ];
    for (final f in all) {
      final out = {for (final l in AppLang.values) f(l)};
      expect(out, hasLength(3), reason: f(AppLang.en));
      for (final v in out) {
        expect(v.trim(), isNotEmpty);
        expect(v, isNot(contains('—')));
        expect(v, isNot(contains('–')));
      }
    }
    expect(picSmallLostBody(AppLang.en, 'X'), contains('X'));
    expect(picSmallLostBody(AppLang.ms, 'X'), contains('X'));
    expect(picSmallLostBody(AppLang.ar, 'X'), contains('X'));
  });

  group('goldens', () {
    Future<void> shoot(
      WidgetTester tester,
      _T t,
      String name, {
      String? focus,
      List<GoldenSize> sizes = GoldenSize.values,
    }) async {
      for (final size in sizes) {
        await pumpAtSize(tester, t.h.app, size);
        if (focus != null) await scrollTo(tester, focus);
        await expectLater(
          find.byWidget(t.h.app),
          matchesGoldenFile('${name}_${size.name}.png'),
          reason: 'golden $name at ${size.name}',
        );
      }
    }

    testWidgets('live_before_small_list (3C)', (tester) async {
      final t = await _open(tester);
      await _openSmall(tester);
      await tester.tap(k('small-pick-$_mimbar'));
      await settle(tester);
      await shoot(
        tester,
        t,
        'live_before_small_list',
        focus: 'live-section-small',
      );
      t.h.container.dispose();
    });

    testWidgets('live_before_two_ready (3D)', (tester) async {
      final t = await _open(tester);
      await _openSmall(tester);
      await tester.tap(k('small-pick-$_mimbar'));
      await settle(tester);
      await _openSmall(tester);
      await shoot(
        tester,
        t,
        'live_before_two_ready',
        focus: 'live-section-small',
      );
      t.h.container.dispose();
    });

    testWidgets('live_before_small_unavailable (5A)', (tester) async {
      final t = await _open(
        tester,
        pip: false,
        pipRefused: 'android_no_encoder',
      );
      await shoot(
        tester,
        t,
        'live_before_small_unavailable',
        focus: 'small-unavailable-row',
      );
      t.h.container.dispose();
    });

    Future<_T> two(WidgetTester tester, {AppLang? lang}) async {
      final t = await _open(tester, lang: lang);
      t.pic.small = _mimbar;
      await _start(tester, t);
      return t;
    }

    testWidgets('live_during_two (4A)', (tester) async {
      final t = await two(tester);
      await shoot(tester, t, 'live_during_two', focus: 'live-picture-card');
      t.h.container.dispose();
    });

    testWidgets('live_during_two_ar_phone', (tester) async {
      final t = await two(tester, lang: AppLang.ar);
      await shoot(
        tester,
        t,
        'live_during_two_ar',
        focus: 'live-picture-card',
        sizes: const [GoldenSize.phone],
      );
      t.h.container.dispose();
    });

    testWidgets('live_during_swapped (4B)', (tester) async {
      final t = await two(tester);
      t.pic
        ..main = _mimbar
        ..small = _laptop;
      await _poll(tester, t);
      await shoot(tester, t, 'live_during_swapped', focus: 'live-picture-card');
      t.h.container.dispose();
    });

    testWidgets('live_during_small_hidden (4C)', (tester) async {
      final t = await two(tester);
      t.pic.show = false;
      await _poll(tester, t);
      await shoot(
        tester,
        t,
        'live_during_small_hidden',
        focus: 'live-picture-card',
      );
      t.h.container.dispose();
    });

    testWidgets('live_during_small_lost (4D)', (tester) async {
      final t = await two(tester);
      t.pic.smallState = 'lost';
      await _poll(tester, t);
      await shoot(
        tester,
        t,
        'live_during_small_lost',
        focus: 'live-picture-card',
      );
      t.h.container.dispose();
    });

    testWidgets('live_during_corner_tr (4E)', (tester) async {
      final t = await two(tester);
      t.pic.corner = 'tr';
      await _poll(tester, t);
      await shoot(
        tester,
        t,
        'live_during_corner_tr',
        focus: 'live-picture-card',
      );
      t.h.container.dispose();
    });

    testWidgets('live_during_swap_busy', (tester) async {
      final t = await two(tester);
      t.applyPicture = false;
      await pumpAtSize(tester, t.h.app, GoldenSize.phone);
      t.h.container.read(liveFoldedProvider.notifier).set(false);
      await settle(tester);
      await scrollTo(tester, 'live-picture-card');
      await tester.tap(k('live-swap'));
      await tester.pump(const Duration(milliseconds: 200));
      await expectLater(
        find.byWidget(t.h.app),
        matchesGoldenFile('live_during_swap_busy_phone.png'),
      );
      await tester.pump(const Duration(seconds: 5));
      t.h.container.dispose();
    });
  });

  group('the phone camera as a small picture (Android, build 8)', () {
    FakeAndroidPublisher androidPub(_T t) => t.pub as FakeAndroidPublisher;

    testWidgets(
      'the phone row is offered on Android when the Box pulls the picture, and hidden when the phone is the main picture',
      (tester) async {
        await _open(tester, android: true, savedMain: _laptop);
        await _openSmall(tester);
        expect(k('small-pick-phone'), findsOneWidget);
        expect(k('small-pick-$_mimbar'), findsOneWidget);
      },
    );

    testWidgets('the phone is the main picture: no phone row on Android', (
      tester,
    ) async {
      await _open(tester, android: true, savedMain: 'phone');
      await _openSmall(tester);
      expect(k('small-pick-none'), findsOneWidget);
      expect(k('small-pick-phone'), findsNothing);
    });

    testWidgets(
      'a Box without two pictures: the one-picture live of build 7, no tile, no row, no camera opened',
      (tester) async {
        final t = await _open(
          tester,
          android: true,
          pip: false,
          pipRefused: 'android_no_encoder',
        );
        expect(k('small-pick-phone'), findsNothing);
        await _start(tester, t);
        expect(t.box.controlOnly, isTrue);
        expect(k('phone-tile'), findsNothing);
        expect(androidPub(t).phoneCameraCalls, isEmpty);
        expect(androidPub(t).pictureOpens, 0);
        t.h.container.dispose();
      },
    );

    testWidgets(
      'before the phone is a picture the tile shows the camera, "Tidak disiarkan" and the button; the button asks the Box for {small: phone}',
      (tester) async {
        final t = await _open(tester, android: true);
        await _start(tester, t);
        await tester.ensureVisible(k('phone-tile'));
        expect(k('phone-tile'), findsOneWidget);
        expect(find.text('Kamera telefon ini'), findsOneWidget);
        expect(find.text('Tidak disiarkan'), findsOneWidget);
        expect(find.text('Tutup kamera telefon'), findsOneWidget);
        expect(
          tester.widget<Switch>(k('phone-tile-switch')).value,
          isFalse,
          reason: 'the switch starts off: the tile shows the camera',
        );
        expect(androidPub(t).phoneCameraCalls, [true]);
        await tester.ensureVisible(k('phone-tile-make'));
        await tester.tap(k('phone-tile-make'));
        await settle(tester);
        expect(t.pictures.last, {'small': 'phone'});
        t.h.container.dispose();
      },
    );

    testWidgets('the switch lets the camera go and brings it back', (
      tester,
    ) async {
      final t = await _open(tester, android: true);
      await _start(tester, t);
      await tester.ensureVisible(k('phone-tile-switch'));
      await tester.tap(k('phone-tile-switch'));
      await settle(tester);
      expect(find.text('Kamera ditutup'), findsOneWidget);
      expect(androidPub(t).phoneCameraCalls, [true, false]);
      await tester.tap(k('phone-tile-switch'));
      await settle(tester);
      expect(androidPub(t).phoneCameraCalls, [true, false, true]);
      t.h.container.dispose();
    });

    testWidgets(
      'on air the tile wears the red badge, the switch is locked and the camera is left to the picture',
      (tester) async {
        final t = await _open(tester, android: true);
        t.pic.small = 'phone';
        t.pic.phoneTrack = true;
        await _start(tester, t);
        await tester.ensureVisible(k('phone-tile'));
        expect(
          find.descendant(
            of: k('phone-tile-badge'),
            matching: find.text('Gambar kecil, disiarkan'),
          ),
          findsOneWidget,
        );
        expect(tester.widget<Switch>(k('phone-tile-switch')).onChanged, isNull);
        expect(k('phone-tile-takeoff'), findsOneWidget);
        expect(
          androidPub(t).phoneCameraCalls.contains(true),
          isFalse,
          reason: 'the picture track holds the camera, not the preview',
        );
        // after "Tukar tempat" the phone is the main picture
        t.pic.main = 'phone';
        t.pic.small = _laptop;
        await _poll(tester, t);
        expect(find.text('Gambar utama, disiarkan'), findsOneWidget);
        t.h.container.dispose();
      },
    );

    testWidgets(
      'a status with phoneTrack opens the picture track in a Box-pulled live and closes it when the flag goes',
      (tester) async {
        final t = await _open(tester, android: true);
        t.pic.small = 'phone';
        t.pic.phoneTrack = true;
        await _start(tester, t);
        final pub = androidPub(t);
        expect(t.box.controlOnly, isTrue);
        expect(pub.pictureOpens, 1);
        expect(pub.pictureTrackOpen, isTrue);
        expect(
          pub.pictureTargets.last,
          contains('srt://10.168.1.2:8890'),
          reason: 'the status target is used',
        );
        expect(pub.pictureTargets.last, contains('publish%3Asurau-in%3Au1%3Ap1'));
        t.pic.phoneTrack = false;
        t.pic.small = null;
        await _poll(tester, t);
        expect(pub.pictureCloses, 1);
        expect(pub.pictureTrackOpen, isFalse);
        t.h.container.dispose();
      },
    );

    testWidgets(
      'the start answer gives the picture target while the status has none yet',
      (tester) async {
        final t = await _open(tester, android: true);
        t.pic.small = 'phone';
        await _start(tester, t);
        final pub = androidPub(t);
        t.pic.phoneTrack = true;
        // a status that carries the flag but not the target: the start answer's target is used
        final status = t.h.handlers['GET /api/live/status']!;
        t.h.handlers['GET /api/live/status'] = (r) async {
          final res = await status(r);
          final body = jsonDecode(res.body) as Map<String, dynamic>;
          (body['picture'] as Map).remove('phoneSrt');
          return jsonResponse(200, body);
        };
        await _poll(tester, t);
        expect(pub.pictureTargets.last, contains('startphrase012345'));
        t.h.container.dispose();
      },
    );
  });

  group('side by side (N8)', () {
    Map<String, Object?> next({String corner = 'br', String? layout}) => {
      'picture': _laptop,
      'sound': null,
      'tv': true,
      'youtube': true,
      'recording': false,
      'small': _mimbar,
      'corner': corner,
      'layout': ?layout,
    };

    /// Opens the small picture list with "Kamera Mimbar" picked.
    Future<_T> picked(
      WidgetTester tester, {
      bool side = true,
      AppLang? lang,
    }) async {
      final t = await _open(tester, side: side, lang: lang);
      await _openSmall(tester);
      await tester.tap(k('small-pick-$_mimbar'));
      await settle(tester);
      await tester.ensureVisible(k('small-corners'));
      return t;
    }

    Future<void> tapTile(WidgetTester tester, String key) async {
      await tester.ensureVisible(k(key));
      await tester.tap(k(key));
      await settle(tester);
    }

    bool selected(WidgetTester tester, String key) => tester
        .getSemantics(k(key))
        .flagsCollection
        .isSelected
        .toBoolOrNull()!;

    testWidgets(
      'an older Box: the four corners only, and no layout is ever sent',
      (tester) async {
        final t = await picked(tester, side: false);
        t.pic.small = _mimbar;
        expect(k('corner-side-r'), findsNothing);
        expect(k('corner-side-l'), findsNothing);
        await tapTile(tester, 'corner-tl');
        await _start(tester, t);
        expect(t.starts.single['small'], {'ref': _mimbar, 'corner': 'tl'});
        await tester.ensureVisible(k('live-corner-tr'));
        expect(k('live-corner-side-r'), findsNothing);
        await tapTile(tester, 'live-corner-tr');
        expect(t.pictures.single, {'corner': 'tr'});
        t.h.container.dispose();
      },
    );

    testWidgets(
      'before the start: six choices, right keeps the half of the corner and is sent with the start',
      (tester) async {
        final t = await picked(tester);
        for (final x in ['tl', 'tr', 'bl', 'br', 'side-r', 'side-l']) {
          expect(k('corner-$x'), findsOneWidget);
        }
        expect(find.text('Bersebelahan, kecil di kanan'), findsOneWidget);
        expect(find.text('Bersebelahan, kecil di kiri'), findsOneWidget);
        await tapTile(tester, 'corner-tl');
        await tapTile(tester, 'corner-side-r');
        expect(t.source.layout, 'side');
        expect(t.source.corner, 'tr');
        expect(selected(tester, 'corner-side-r'), isTrue);
        expect(selected(tester, 'corner-tr'), isFalse);
        await _start(tester, t);
        expect(t.starts.single['small'], {
          'ref': _mimbar,
          'corner': 'tr',
          'layout': 'side',
        });
        t.h.container.dispose();
      },
    );

    testWidgets('a corner tile goes back over the picture', (tester) async {
      final t = await picked(tester);
      await tapTile(tester, 'corner-side-l');
      expect(t.source.corner, 'bl');
      await tapTile(tester, 'corner-br');
      expect(t.source.layout, 'corner');
      await _start(tester, t);
      expect(t.starts.single['small'], {
        'ref': _mimbar,
        'corner': 'br',
        'layout': 'corner',
      });
      t.h.container.dispose();
    });

    testWidgets(
      'during the live: one request with both fields, swap unchanged, the drawing follows',
      (tester) async {
        final t = await _open(tester, side: true);
        t.pic.small = _mimbar;
        await _start(tester, t);
        await tapTile(tester, 'live-corner-side-l');
        expect(t.pictures, [
          {'corner': 'bl', 'layout': 'side'},
        ]);
        expect(selected(tester, 'live-corner-side-l'), isTrue);
        expect(k('pic-layout-side-l'), findsOneWidget);
        expect(
          find.bySemanticsLabel('Bersebelahan, kecil di kiri'),
          findsWidgets,
        );
        t.pictures.clear();
        await tapTile(tester, 'live-swap');
        expect(t.pictures, [
          {'swap': true},
        ]);
        expect(k('pic-layout-side-l'), findsOneWidget);
        // another phone moves it: this one follows the status
        t.pic.layout = 'corner';
        t.pic.corner = 'tr';
        await _poll(tester, t);
        expect(selected(tester, 'live-corner-tr'), isTrue);
        expect(selected(tester, 'live-corner-side-l'), isFalse);
        expect(k('pic-layout-small-tr'), findsOneWidget);
        t.h.container.dispose();
      },
    );

    testWidgets('Arabic: right and left are the TV\'s sides, never mirrored', (
      tester,
    ) async {
      final t = await picked(tester, lang: AppLang.ar);
      for (final (key, right) in [('side-r', true), ('side-l', false)]) {
        final small = tester.getCenter(k('tile-small-$key'));
        final large = tester.getCenter(k('tile-large-$key'));
        expect(small.dx > large.dx, right, reason: key);
      }
      t.h.container.dispose();
    });

    testWidgets(
      'the Box keeps it: written to the next live, another phone\'s choice followed, a failed save goes back',
      (tester) async {
        final t = await _open(tester, side: true);
        final puts = <Map<String, dynamic>>[];
        var box = next(layout: 'corner');
        var fail = false;
        t.h.handlers['PUT /api/live/next'] = (r) async {
          final body = jsonDecode(r.body) as Map<String, dynamic>;
          puts.add(body);
          if (fail) return jsonResponse(500, {'error': 'x'});
          box = {...box, ...body};
          t.nextLive = box;
          return jsonResponse(200, box);
        };
        Future<void> status(Map<String, Object?> n) {
          t.nextLive = n;
          return _poll(tester, t);
        }

        await status(box);
        await _openSmall(tester);
        await tapTile(tester, 'corner-side-r');
        expect(puts.last, {'small': _mimbar, 'corner': 'br', 'layout': 'side'});
        // another phone
        box = {...box, 'corner': 'tl', 'layout': 'side'};
        await status(box);
        expect(t.source.corner, 'tl');
        expect(selected(tester, 'corner-side-l'), isTrue);
        box = {...box, 'layout': 'corner'};
        await status(box);
        expect(t.source.layout, 'corner');
        expect(selected(tester, 'corner-tl'), isTrue);
        // refused
        fail = true;
        await tapTile(tester, 'corner-side-r');
        expect(t.source.layout, 'corner');
        expect(t.source.corner, 'tl');
        expect(selected(tester, 'corner-tl'), isTrue);
        expect(
          find.text(S.of(tester.element(k('small-corners'))).liveChoiceNotSaved),
          findsOneWidget,
        );
        t.h.container.dispose();
      },
    );

    testWidgets('a Box without side by side is never sent the field on save', (
      tester,
    ) async {
      final t = await _open(tester);
      final puts = <Map<String, dynamic>>[];
      t.h.handlers['PUT /api/live/next'] = (r) async {
        puts.add(jsonDecode(r.body) as Map<String, dynamic>);
        return jsonResponse(200, {...next(), ...puts.last});
      };
      t.nextLive = next();
      await _poll(tester, t);
      await _openSmall(tester);
      await tapTile(tester, 'corner-tl');
      expect(puts.last, {'small': _mimbar, 'corner': 'tl'});
      t.h.container.dispose();
    });

    test('the Box\'s words: old and unknown layout read as over the picture', () {
      expect(LiveNextLiveDto.maybe(next())!.layout, 'corner');
      expect(LiveNextLiveDto.maybe(next(layout: 'grid'))!.layout, 'corner');
      expect(LiveNextLiveDto.maybe(next(layout: 'side'))!.layout, 'side');
      Map<String, Object?> pic(Object? layout) => {
        'main': {'ref': 'phone', 'name': '', 'state': 'received'},
        'layout': ?layout,
      };
      expect(LivePictureDto.maybe(pic(null))!.layout, 'corner');
      expect(LivePictureDto.maybe(pic(7))!.layout, 'corner');
      expect(LivePictureDto.maybe(pic('side'))!.layout, 'side');
    });

    for (final (name, lang) in [
      ('live_before_small_side', null),
      ('live_before_small_side_ar', AppLang.ar),
    ]) {
      testWidgets('$name (N8-6)', (tester) async {
        final t = await picked(tester, lang: lang);
        await tapTile(tester, 'corner-side-r');
        await pumpAtSize(tester, t.h.app, GoldenSize.phone);
        await scrollTo(tester, 'small-corners');
        await expectLater(
          find.byWidget(t.h.app),
          matchesGoldenFile('${name}_phone.png'),
        );
        t.h.container.dispose();
      });
    }
  });
}
