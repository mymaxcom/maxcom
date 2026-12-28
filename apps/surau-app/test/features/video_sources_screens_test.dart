// The saved video sources on the real settings route over a fake box (Task 11, mockups 1 and 2): the old Kamera luaran
// card on a box without `videoSources`; the list, the pick, the forms of the four kinds, the test results, the detail,
// the refusals; the words and the goldens at the three sizes (plus two Arabic phone goldens).

import 'dart:async';
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/misc.dart' show Override;
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:surau_app/app/app_lang.dart';
import 'package:surau_app/app/providers.dart' show settingsProvider;
import 'package:surau_app/features/live/fake_publisher.dart';
import 'package:surau_app/features/live/live_screen.dart' show livePublisherProvider;
import 'package:surau_app/features/settings_widgets/video_sources/camera_control.dart' show CameraControlSection;

import '../golden_sizes.dart';
import 'fakes.dart';
import 'shell/harness.dart';

const String _dots = '••••••';

Finder k(String key) => find.byKey(ValueKey(key));

Map<String, Object?> _rtsp(String id, String name, {String state = 'ready', bool control = false, bool secret = false}) => {
  'id': id,
  'name': name,
  'kind': 'ipCamera',
  'type': 'rtsp',
  'mode': 'pull',
  'enabled': true,
  'url': 'rtsp://siaran:$_dots@10.168.1.50:554/utama',
  'username': 'siaran',
  'hasPassword': !secret,
  'slot': null,
  'state': state,
  'lastTest': state == 'unknown'
      ? null
      : {'code': state == 'ready' ? 'ok' : 'unreachable', 'ok': state == 'ready', 'at': '2026-12-08T10:00:00.000Z', 'hasAudio': true, 'codecs': ['H264'], 'transport': 'tcp'},
  'control': {'enabled': control, 'protocol': 'http', 'profile': {'preset': 1, 'focus': 'continuous', 'tracking': 'off', 'exposureEv': 0.0}, 'applyOnLive': false},
  if (secret) 'secretNeeded': true,
};

Map<String, Object?> _laptop(String id, String name, {String state = 'waiting', bool secret = false, String type = 'rtmp', String kind = 'laptop'}) => {
  'id': id,
  'name': name,
  'kind': kind,
  'type': type,
  'mode': 'push',
  'enabled': true,
  'url': '',
  'username': null,
  'hasPassword': false,
  'slot': 2,
  'state': state,
  'lastTest': null,
  'control': null,
  if (secret) 'secretNeeded': true,
};

/// What the fake box keeps of the sources and answers, as the real routes do (masked answers, a new key on rotate).
class _Box {
  _Box(this.list);

  List<Map<String, Object?>> list;
  final Set<String> inUse = {};
  List<String> warnings = [];
  final List<http.Request> seen = [];
  int keyNo = 1;
  int nextId = 1;
  Map<String, Object?> testAnswer = {'code': 'ok', 'ok': true, 'at': '2026-12-08T10:05:00.000Z', 'hasAudio': true, 'codecs': ['H264', 'MPEG-4 Audio'], 'transport': 'tcp'};

  Map<String, Object?>? byId(String id) {
    for (final s in list) {
      if (s['id'] == id) return s;
    }
    return null;
  }

  Map<String, Object?> ingestOf(Map<String, Object?> s) {
    final slot = s['slot'];
    if (s['type'] == 'srt') {
      return {
        'type': 'srt',
        'address': 'srt://10.168.1.10:8890',
        'streamId': 'publish:surau-src-$slot:src$slot:key$keyNo',
        'passphrase': 'phrase$keyNo' 'abcdefghij',
      };
    }
    return {'type': 'rtmp', 'address': 'rtmp://10.168.1.10:1935', 'streamKey': 'surau-src-$slot?user=src$slot&pass=KEY$keyNo'};
  }
}

Future<(ShellHarness, _Box)> open(
  WidgetTester tester, {
  List<Map<String, Object?>> sources = const [],
  bool videoSources = true,
  List<Override> overrides = const [],
  GoldenSize size = GoldenSize.phone,
  void Function(_Box box)? onBox,
}) async {
  final box = _Box([...sources]);
  onBox?.call(box);
  final h = await pumpShell(
    tester,
    roles: const ['admin'],
    size: size,
    overrides: overrides,
    health: {
      ...healthyJson,
      'features': [...(healthyJson['features'] as List), if (videoSources) 'videoSources'],
    },
  );
  void register(String id) {
    h.handlers['PUT /api/live/sources/$id'] = (r) async {
      box.seen.add(r);
      final s = box.byId(id);
      if (s == null) return jsonResponse(404, {'errors': ['x'], 'code': 'source_not_found'});
      final b = jsonDecode(r.body) as Map<String, dynamic>;
      if (box.inUse.contains(id) && (b.containsKey('url') && b['url'] != s['url'])) {
        return jsonResponse(409, {'errors': ['x'], 'code': 'source_in_use'});
      }
      for (final e in b.entries) {
        if (e.key == 'password') {
          s['hasPassword'] = (e.value as String).isNotEmpty;
        } else if (e.key == 'url' && s['mode'] == 'pull' && s['type'] == 'rtsp') {
          // the box masks the password it stored
        } else {
          s[e.key] = e.value;
        }
      }
      s.remove('secretNeeded');
      return jsonResponse(200, s);
    };
    h.handlers['DELETE /api/live/sources/$id'] = (r) async {
      box.seen.add(r);
      if (box.inUse.contains(id)) return jsonResponse(409, {'errors': ['x'], 'code': 'source_in_use'});
      box.list.removeWhere((s) => s['id'] == id);
      return http.Response('', 204);
    };
    h.handlers['POST /api/live/sources/$id/test'] = (r) async {
      box.seen.add(r);
      final s = box.byId(id)!;
      if (s['mode'] == 'pull') s['lastTest'] = box.testAnswer;
      return jsonResponse(200, box.testAnswer);
    };
    h.handlers['GET /api/live/sources/$id/ingest'] = (r) async {
      box.seen.add(r);
      return jsonResponse(200, box.ingestOf(box.byId(id)!));
    };
    h.handlers['POST /api/live/sources/$id/key'] = (r) async {
      box.seen.add(r);
      box.keyNo++;
      box.byId(id)!.remove('secretNeeded');
      return jsonResponse(200, box.ingestOf(box.byId(id)!));
    };
    h.handlers['POST /api/live/sources/$id/control/scan'] = (r) async {
      box.seen.add(r);
      final cap = {'protocol': 'http', 'found': ['http'], 'actions': ['preset', 'reset', 'focus', 'tracking', 'exposure'], 'presets': 3, 'power': null, 'model': 'UHD-20X', 'checkedAt': '2026-12-10T01:42:00.000Z'};
      final s = box.byId(id)!;
      if (s['control'] is Map) s['control'] = {...(s['control'] as Map<String, Object?>), 'capability': cap};
      return jsonResponse(200, {'capability': cap});
    };
    h.handlers['PUT /api/live/sources/$id/control'] = (r) async {
      box.seen.add(r);
      final s = box.byId(id)!;
      final b = jsonDecode(r.body) as Map<String, dynamic>;
      s['control'] = {...(s['control'] as Map<String, Object?>), ...b};
      return jsonResponse(200, s);
    };
  }

  for (final s in box.list) {
    register(s['id'] as String);
  }
  h.handlers['GET /api/live/sources'] = (r) async {
    box.seen.add(r);
    return jsonResponse(200, {'sources': box.list, 'max': 8, 'warnings': box.warnings});
  };
  h.handlers['POST /api/live/sources'] = (r) async {
    box.seen.add(r);
    final b = jsonDecode(r.body) as Map<String, dynamic>;
    if (box.list.any((s) => (s['name'] as String).toLowerCase() == (b['name'] as String).toLowerCase())) {
      return jsonResponse(409, {'errors': ['x'], 'code': 'name_taken'});
    }
    final id = 's000000${box.nextId++}x';
    final kind = b['kind'] as String;
    final Map<String, Object?> s = kind == 'ipCamera' || kind == 'srtCamera'
        ? {
            ..._rtsp(id, b['name'] as String, state: 'unknown'),
            'kind': kind,
            'type': b['type'],
            'url': b['type'] == 'rtsp'
                ? ((b['username'] as String? ?? '').isEmpty ? 'rtsp://10.168.1.51:554/utama' : 'rtsp://${b['username']}:$_dots@10.168.1.51:554/utama')
                : b['url'],
            'username': b['username'],
            'hasPassword': (b['password'] as String? ?? '').isNotEmpty,
            'control': kind == 'ipCamera' ? {'enabled': false, 'protocol': 'http'} : null,
          }
        : _laptop(id, b['name'] as String, kind: kind, type: b['type'] as String);
    box.list.add(s);
    register(id);
    return jsonResponse(201, s);
  };
  if (!videoSources) {
    // the old card needs the feature's settings and the old camera route
    h.settings['liveCamera'] = {'enabled': true, 'name': 'Kamera Mimbar', 'transport': 'auto'};
    h.container.invalidate(settingsProvider);
    await settle(tester);
    h.handlers['GET /api/live/camera'] = (r) async => jsonResponse(200, {'configured': false, 'url': '', 'username': null, 'hasPassword': false, 'lastTest': null});
  }
  h.router.go('/settings/liveCamera');
  await settle(tester);
  return (h, box);
}

Future<void> goldens(WidgetTester tester, ShellHarness h, String name, {List<GoldenSize> sizes = GoldenSize.values}) =>
    expectGoldens(tester, h.app, name, sizes: sizes);

Future<void> type(WidgetTester tester, String key, String text) async {
  await reveal(tester, k(key));
  await tester.enterText(k(key), text);
  await tester.pump();
}

Future<void> tapKey(WidgetTester tester, String key) async {
  await reveal(tester, k(key));
  await tester.tap(k(key));
  await settle(tester);
}

String allText(WidgetTester tester) => [
  for (final t in tester.widgetList<Text>(find.byType(Text))) t.data ?? t.textSpan?.toPlainText() ?? '',
  for (final t in tester.widgetList<EditableText>(find.byType(EditableText))) t.controller.text,
].join(' | ');

final _three = [
  _rtsp('external', 'Kamera Mimbar'),
  _rtsp('s0000002x', 'Kamera Dewan', state: 'unreachable'),
  _laptop('s0000003x', 'Laptop Slaid'),
];

List<Override> arabic() => [
  appLangStoreProvider.overrideWithValue(MemoryAppLangStore(AppLang.ar)),
  livePublisherProvider.overrideWithValue(FakePublisher()),
];

void main() {
  // the day of the fixtures' checkedAt: later, the "Disemak" line adds the date and the goldens differ
  setUp(() => CameraControlSection.clock = () => DateTime.parse('2026-12-10T01:42:00.000Z').toLocal());
  tearDown(() => CameraControlSection.clock = DateTime.now);

  group('the entry', () {
    testWidgets('an old box shows its camera read-only (the old card is gone) and no list', (tester) async {
      final (h, box) = await open(tester, videoSources: false);
      expect(k('camera-card'), findsNothing);
      expect(k('src-legacy'), findsOneWidget);
      expect(k('src-list'), findsNothing);
      expect(box.seen.where((r) => r.url.path == '/api/live/sources'), isEmpty, reason: 'only the old routes are called');
      expect(h.box.seen.any((r) => r.url.path.startsWith('/api/live/sources')), isFalse);
    });

    testWidgets('a box with videoSources shows the new page, not the old card', (tester) async {
      await open(tester, sources: _three);
      expect(k('src-list'), findsOneWidget);
      expect(k('camera-card'), findsNothing);
      expect(find.text('Sumber video'), findsWidgets);
    });
  });

  group('mockup 1: the list', () {
    testWidgets('the list shows name, kind line and state', (tester) async {
      final (h, _) = await open(tester, sources: _three);
      expect(find.text('Kamera Mimbar'), findsOneWidget);
      expect(find.text('Kamera IP atau CCTV, RTSP'), findsNWidgets(2));
      expect(find.text('Laptop atau komputer, RTMP'), findsOneWidget);
      expect(find.text('Sedia'), findsOneWidget);
      expect(find.text('Tidak dapat dihubungi'), findsOneWidget);
      expect(find.text('Menunggu laptop menghantar'), findsOneWidget);
      expect(find.text('3 daripada 8 sumber digunakan.'), findsOneWidget);
      expect(find.textContaining('Internet tidak diperlukan'), findsOneWidget);
      await goldens(tester, h, 'sources_list');
    });

    testWidgets('the Box\'s two laptop warnings are said in plain words, beside the wrong-key line', (tester) async {
      final (h, _) = await open(tester, sources: _three, onBox: (b) => b.warnings = ['ingest_wrong_key', 'rtmp_after_live', 'rtmp_port_blocked']);
      expect(k('src-wrong-key'), findsOneWidget);
      expect(k('src-rtmp-port-blocked'), findsOneWidget);
      expect(find.text('Laptop belum dapat menyambung ke MAXCOM. Jalankan Semak MAXCOM pada komputer MAXCOM.'), findsOneWidget);
      expect(k('src-rtmp-after-live'), findsOneWidget);
      expect(find.text('Sumber laptop ini boleh menghantar selepas siaran tamat.'), findsOneWidget);
      await h.container.read(appLangProvider.notifier).set(AppLang.en);
      await settle(tester);
      expect(find.text('This laptop source can send once the live has ended.'), findsOneWidget);
    });

    testWidgets('no warning: none of the three lines', (tester) async {
      await open(tester, sources: _three);
      expect(k('src-wrong-key'), findsNothing);
      expect(k('src-rtmp-port-blocked'), findsNothing);
      expect(k('src-rtmp-after-live'), findsNothing);
    });

    testWidgets('nothing saved yet', (tester) async {
      final (h, _) = await open(tester);
      expect(find.text('Belum ada sumber video'), findsOneWidget);
      expect(tester.widget<FilledButton>(find.ancestor(of: find.text('Tambah sumber'), matching: find.byType(FilledButton))).enabled, isTrue);
      await goldens(tester, h, 'sources_list_empty');
    });

    testWidgets('8 sources disable the add button and say why', (tester) async {
      final (h, _) = await open(tester, sources: [for (var i = 0; i < 8; i++) _rtsp('s000000${i}x', 'Kamera ${i + 1}')]);
      final add = tester.widget<OutlinedButton>(k('src-add'));
      expect(add.onPressed, isNull);
      expect(find.text('Lapan sumber sudah disimpan. Padam satu untuk menambah yang baharu.'), findsOneWidget);
      await goldens(tester, h, 'sources_list_full');
    });

    testWidgets('secretNeeded: a push source says the key was remade, a pull source says type the password again', (tester) async {
      await open(tester, sources: [_rtsp('s0000001x', 'Kamera Dewan', secret: true), _laptop('s0000002x', 'Laptop Slaid', secret: true)]);
      expect(find.text('Kunci baharu dibuat. Salin semula ke laptop atau kamera.'), findsOneWidget);
      expect(find.text('Kata laluan kamera perlu ditaip semula.'), findsOneWidget);
    });

    testWidgets('Arabic, right to left (phone)', (tester) async {
      final (h, _) = await open(tester, sources: _three, overrides: arabic());
      expect(find.text('مصادر الفيديو'), findsWidgets);
      expect(find.text('جاهز'), findsOneWidget);
      await goldens(tester, h, 'sources_list_ar', sizes: const [GoldenSize.phone]);
    });
  });

  group('mockup 2: add a source', () {
    testWidgets('the pick lists four kinds, NDI is absent', (tester) async {
      final (h, _) = await open(tester);
      await tapKey(tester, 'src-add');
      await tapKey(tester, 'src-find-manual');
      expect(find.text('Apa yang anda ada?'), findsOneWidget);
      for (final x in ['Kamera IP atau CCTV', 'Laptop atau komputer', 'Kamera yang boleh menghantar siaran', 'Kamera yang memberi alamat SRT']) {
        expect(find.text(x), findsOneWidget);
      }
      expect(find.text('Kamera rangkaian NDI'), findsNothing);
      expect(k('src-pick-ndi'), findsNothing);
      expect(find.text('Akan datang'), findsNothing);
      await goldens(tester, h, 'source_pick');
    });

    testWidgets('saving is allowed before a test: one POST, no test call', (tester) async {
      final (h, box) = await open(tester);
      await tapKey(tester, 'src-add');
      await tapKey(tester, 'src-find-manual');
      await tapKey(tester, 'src-pick-ipCamera');
      await type(tester, 'src-name', 'Kamera Dewan');
      await type(tester, 'src-url', 'rtsp://10.168.1.51:554/utama');
      await type(tester, 'src-username', 'siaran');
      await type(tester, 'src-password', 'rahsia2026');
      await goldens(tester, h, 'source_form_rtsp_new');
      await tapKey(tester, 'src-save');
      final posts = box.seen.where((r) => r.method == 'POST' && !r.url.path.endsWith('/scan')).toList();
      expect(posts.map((r) => r.url.path), ['/api/live/sources']);
      // build 2: the saved camera is looked at right after it is saved (the box does not scan by itself)
      expect(box.seen.where((r) => r.url.path.endsWith('/control/scan')).length, 1);
      expect(jsonDecode(posts.single.body), {'name': 'Kamera Dewan', 'kind': 'ipCamera', 'type': 'rtsp', 'url': 'rtsp://10.168.1.51:554/utama', 'username': 'siaran', 'password': 'rahsia2026'});
      expect(box.seen.any((r) => r.url.path.endsWith('/test')), isFalse);
      expect(k('src-list'), findsOneWidget, reason: 'back on the list');
      expect(find.text('Kamera Dewan'), findsOneWidget);
      expect(allText(tester), isNot(contains('rahsia2026')), reason: 'the password is not shown again');
    });

    testWidgets('a bad address says why before it is sent; the same name twice is refused', (tester) async {
      final (_, box) = await open(tester, sources: [_rtsp('external', 'Kamera Mimbar')]);
      await tapKey(tester, 'src-add');
      await tapKey(tester, 'src-find-manual');
      await tapKey(tester, 'src-pick-ipCamera');
      await type(tester, 'src-name', 'kamera mimbar');
      await type(tester, 'src-url', 'rtsp://8.8.8.8/x');
      expect(find.byKey(const ValueKey('src-url')), findsOneWidget);
      expect(tester.widget<FilledButton>(k('src-save')).onPressed, isNull, reason: 'a public address cannot be saved');
      await type(tester, 'src-url', 'rtsp://10.168.1.51:554/utama');
      await tapKey(tester, 'src-save');
      expect(find.text('Nama ini sudah digunakan.'), findsOneWidget);
      expect(box.seen.where((r) => r.method == 'POST'), isEmpty, reason: 'refused on the phone before it is sent');
    });

    testWidgets('a failed test on a new camera saves it, tests it and says why', (tester) async {
      final (h, box) = await open(tester);
      box.testAnswer = {'code': 'unreachable', 'ok': false, 'at': 'x', 'hasAudio': null, 'codecs': <String>[], 'transport': null};
      await tapKey(tester, 'src-add');
      await tapKey(tester, 'src-find-manual');
      await tapKey(tester, 'src-pick-ipCamera');
      await type(tester, 'src-name', 'Kamera Dewan');
      await type(tester, 'src-url', 'rtsp://10.168.1.51:554/utama');
      await tapKey(tester, 'src-test');
      expect(box.seen.map((r) => '${r.method} ${r.url.path}').where((x) => x.startsWith('POST')), ['POST /api/live/sources', 'POST /api/live/sources/s0000001x/control/scan', 'POST /api/live/sources/s0000001x/test']);
      expect(find.text('Gagal: kamera tidak dapat dihubungi'), findsOneWidget);
      expect(find.textContaining('10.168.1.51'), findsWidgets);
      await goldens(tester, h, 'source_form_rtsp_test_failed');
    });

    testWidgets('a laptop: save, then the address and key are shown to copy, and copying says Disalin', (tester) async {
      final (h, box) = await open(tester);
      final clip = <String>[];
      tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(SystemChannels.platform, (call) async {
        if (call.method == 'Clipboard.setData') clip.add((call.arguments as Map)['text'] as String);
        return null;
      });
      addTearDown(() => tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(SystemChannels.platform, null));
      await tapKey(tester, 'src-add');
      await tapKey(tester, 'src-find-manual');
      await tapKey(tester, 'src-pick-laptop');
      await type(tester, 'src-name', 'Laptop Slaid');
      expect(k('src-save-first'), findsOneWidget, reason: 'no address before it is saved');
      await goldens(tester, h, 'source_form_laptop_new');
      await tapKey(tester, 'src-save');
      expect(find.text('Disimpan'), findsOneWidget, reason: 'the save is confirmed');
      expect(find.text('rtmp://10.168.1.10:1935'), findsOneWidget);
      expect(find.textContaining('pass=KEY1'), findsOneWidget);
      expect(find.text('Menunggu gambar dari laptop'), findsOneWidget);
      expect(find.textContaining('Kunci ini untuk Laptop Slaid sahaja.'), findsOneWidget);
      await tester.tap(k('src-copy-key-copy'));
      await tester.pump();
      expect(clip, ['surau-src-2?user=src2&pass=KEY1']);
      expect(find.text('Disalin'), findsOneWidget);
      await tester.pump(const Duration(seconds: 5));
      await settle(tester);
      expect(box.seen.any((r) => r.url.path.endsWith('/ingest')), isTrue);
      await goldens(tester, h, 'source_form_laptop_waiting');
    });

    testWidgets('a camera that sends, SRT first: address, stream id and password to copy', (tester) async {
      final (h, _) = await open(tester);
      await tapKey(tester, 'src-add');
      await tapKey(tester, 'src-find-manual');
      await tapKey(tester, 'src-pick-pushCamera');
      await type(tester, 'src-name', 'Kamera Serambi');
      expect(find.text('Menu kamera menyebut'), findsOneWidget);
      expect(find.text('Jika kedua-duanya ada, pilih SRT.'), findsOneWidget);
      await tapKey(tester, 'src-save');
      expect(find.text('srt://10.168.1.10:8890'), findsOneWidget);
      expect(find.textContaining('publish:surau-src-2:src2:key1'), findsOneWidget);
      expect(k('src-copy-passphrase-value'), findsOneWidget);
      expect(find.text('Menunggu gambar dari kamera'), findsOneWidget);
      await tester.pump(const Duration(seconds: 5));
      await settle(tester);
      await goldens(tester, h, 'source_form_push_srt');
    });

    testWidgets('a camera that sends, RTMP chosen', (tester) async {
      final (h, box) = await open(tester);
      await tapKey(tester, 'src-add');
      await tapKey(tester, 'src-find-manual');
      await tapKey(tester, 'src-pick-pushCamera');
      await type(tester, 'src-name', 'Kamera Serambi');
      await tester.tap(find.descendant(of: k('src-type'), matching: find.text('RTMP')));
      await settle(tester);
      await tapKey(tester, 'src-save');
      expect(jsonDecode(box.seen.firstWhere((r) => r.method == 'POST').body), {'name': 'Kamera Serambi', 'kind': 'pushCamera', 'type': 'rtmp'});
      expect(find.text('rtmp://10.168.1.10:1935'), findsOneWidget);
      final chooser = tester.widget<SegmentedButton<String>>(k('src-type'));
      expect(chooser.selected, {'rtmp'}, reason: 'the chosen type stays chosen');
      expect(chooser.onSelectionChanged, isNull, reason: 'and locked');
      await tester.pump(const Duration(seconds: 5));
      await settle(tester);
      await goldens(tester, h, 'source_form_push_rtmp');
    });

    testWidgets('a camera that gives an SRT address', (tester) async {
      final (h, box) = await open(tester);
      await tapKey(tester, 'src-add');
      await tapKey(tester, 'src-find-manual');
      await tapKey(tester, 'src-pick-srtCamera');
      await type(tester, 'src-name', 'Kamera Luar');
      await type(tester, 'src-url', 'srt://10.168.1.60:9000?mode=listener');
      expect(find.textContaining('Alamat SRT tidak sah'), findsOneWidget);
      expect(tester.widget<FilledButton>(k('src-save')).onPressed, isNull);
      await type(tester, 'src-url', 'srt://10.168.1.60:9000?latency=200');
      expect(find.textContaining('Alamat SRT tidak sah'), findsNothing);
      await goldens(tester, h, 'source_form_srt_pull');
      await tapKey(tester, 'src-save');
      expect(find.text('Disimpan'), findsOneWidget, reason: 'the save is confirmed');
      expect(jsonDecode(box.seen.firstWhere((r) => r.method == 'POST').body), {'name': 'Kamera Luar', 'kind': 'srtCamera', 'type': 'srt', 'url': 'srt://10.168.1.60:9000?latency=200'});
    });

    testWidgets('Arabic, right to left: a new laptop (phone)', (tester) async {
      final (h, _) = await open(tester, overrides: arabic());
      await tapKey(tester, 'src-add');
      await tapKey(tester, 'src-find-manual');
      await tapKey(tester, 'src-pick-laptop');
      await type(tester, 'src-name', 'Laptop Slaid');
      await goldens(tester, h, 'source_form_laptop_new_ar', sizes: const [GoldenSize.phone]);
    });
  });

  group('mockup 1C: one source', () {
    testWidgets('a saved camera: switch, form, control switch, delete', (tester) async {
      final (h, box) = await open(tester, sources: _three);
      await tapKey(tester, 'src-row-external');
      expect(find.text('Tawarkan sumber ini'), findsOneWidget);
      expect(find.text('Padam sumber ini'), findsOneWidget);
      await tapKey(tester, 'src-identity-head');
      expect(tester.widget<TextField>(k('src-url')).controller!.text, 'rtsp://siaran:$_dots@10.168.1.50:554/utama');
      expect(find.text('Benarkan kawalan kamera'), findsOneWidget);
      await tapKey(tester, 'camera-control-switch');
      expect(jsonDecode(box.seen.firstWhere((r) => r.url.path.endsWith('/control')).body), {'enabled': true});
      await goldens(tester, h, 'source_detail_rtsp');
    });

    testWidgets('a saved camera\'s page is in the order people use it: test, control, then name, address and password with the protocol one level down (S3)', (tester) async {
      await open(tester, sources: [_rtsp('external', 'Kamera Mimbar', control: true)]);
      await tapKey(tester, 'src-row-external');
      final test = tester.getTopLeft(k('src-test')).dy;
      await reveal(tester, k('camera-control-switch'));
      expect(k('src-identity-head'), findsOneWidget);
      expect(find.text('Nama, alamat dan kata laluan'), findsOneWidget);
      expect(find.text('Juga protokol rangkaian'), findsOneWidget);
      expect(k('src-url'), findsNothing, reason: 'closed: the fields are one level down');
      expect(k('camera-transport-card'), findsNothing, reason: 'the protocol is inside the fold');
      final control = tester.getTopLeft(k('camera-control-switch')).dy;
      final head = tester.getTopLeft(k('src-identity-head')).dy;
      expect(control, greaterThan(test - 4000), reason: 'both are on the page');
      await tapKey(tester, 'src-identity-head');
      expect(k('src-url'), findsOneWidget);
      expect(k('camera-transport-card'), findsOneWidget);
      expect(tester.getTopLeft(k('src-identity-head')).dy, head, reason: 'the fold opens below its head');
      expect(tester.getTopLeft(k('src-test')).dy, lessThan(tester.getTopLeft(k('camera-control-switch')).dy), reason: 'the test comes before the control');
      expect(tester.getTopLeft(k('camera-control-switch')).dy, lessThan(tester.getTopLeft(k('src-identity-head')).dy), reason: 'the control comes before the identity');
      expect(tester.getTopLeft(k('src-identity-head')).dy, lessThan(tester.getTopLeft(k('src-url')).dy));
      expect(tester.getTopLeft(k('src-url')).dy, lessThan(tester.getTopLeft(k('camera-transport-card')).dy));
    });

    testWidgets('a new source keeps the form as it was: name, address, login, test', (tester) async {
      await open(tester);
      await tapKey(tester, 'src-add');
      await tapKey(tester, 'src-find-manual');
      await tapKey(tester, 'src-pick-ipCamera');
      expect(k('src-identity-head'), findsNothing);
      expect(k('src-url'), findsOneWidget);
    });

    testWidgets('the control section: the profile shows for an rtsp source with control allowed, and saves to the per-source route', (tester) async {
      final (h, box) = await open(tester, sources: [_rtsp('external', 'Kamera Mimbar', control: true)]);
      await tapKey(tester, 'src-row-external');
      await reveal(tester, k('camera-profile'));
      expect(k('camera-control-switch'), findsOneWidget);
      expect(find.text('Benarkan kawalan kamera'), findsOneWidget);
      for (final key in ['camera-profile-preset', 'camera-profile-focus', 'camera-profile-tracking', 'camera-profile-ev', 'camera-profile-on-live']) {
        expect(k(key), findsOneWidget, reason: key);
      }
      await goldens(tester, h, 'source_control', sizes: const [GoldenSize.phone]);
      final path = '/api/live/sources/external/control';
      // each change sends the same body the old card sends: the whole profile (or the one flag), to this source
      await tester.tap(find.descendant(of: k('camera-profile-preset'), matching: find.text('2')));
      await settle(tester);
      await tapKey(tester, 'camera-profile-brighter');
      await tapKey(tester, 'camera-profile-on-live');
      final puts = box.seen.where((r) => r.method == 'PUT' && r.url.path == path).map((r) => jsonDecode(r.body) as Map<String, dynamic>).toList();
      expect(puts, [
        {'profile': {'preset': 2, 'focus': 'continuous', 'tracking': 'off', 'exposureEv': 0.0}},
        {'profile': {'preset': 2, 'focus': 'continuous', 'tracking': 'off', 'exposureEv': 0.5}},
        {'applyOnLive': true},
      ]);
      expect(box.seen.any((r) => r.url.path == '/api/live/camera/control'), isFalse, reason: 'never the old route');
    });

    testWidgets('no profile while control is off; no control section at all for an SRT or an RTMP source', (tester) async {
      final srt = {..._rtsp('s0000004x', 'Kamera Luar', state: 'unknown'), 'kind': 'srtCamera', 'type': 'srt', 'url': 'srt://10.168.1.60:9000', 'username': null, 'hasPassword': false, 'control': null};
      await open(tester, sources: [_rtsp('external', 'Kamera Mimbar'), srt, _laptop('s0000003x', 'Laptop Slaid')]);
      await tapKey(tester, 'src-row-external');
      expect(k('camera-control-switch'), findsOneWidget);
      expect(k('camera-profile'), findsNothing, reason: 'off: no profile');
      await tester.tap(find.byType(BackButton));
      await settle(tester);
      await tapKey(tester, 'src-row-s0000004x');
      expect(k('camera-control-switch'), findsNothing);
      expect(k('camera-profile'), findsNothing);
      await tester.tap(find.byType(BackButton));
      await settle(tester);
      await tapKey(tester, 'src-row-s0000003x');
      expect(k('camera-control-switch'), findsNothing);
      expect(k('camera-profile'), findsNothing);
    });

    testWidgets('the offer switch saves at once', (tester) async {
      final (_, box) = await open(tester, sources: _three);
      await tapKey(tester, 'src-row-external');
      await tapKey(tester, 'src-offer-switch');
      final put = box.seen.firstWhere((r) => r.method == 'PUT');
      expect(put.url.path, '/api/live/sources/external');
      expect(jsonDecode(put.body), {'enabled': false});
    });

    testWidgets('a refused delete (source_in_use) shows srcInUse and keeps the row', (tester) async {
      final (h, box) = await open(tester, sources: _three);
      box.inUse.add('s0000002x');
      await tapKey(tester, 'src-row-s0000002x');
      await tapKey(tester, 'src-delete');
      expect(find.text('Padam sumber ini?'), findsOneWidget, reason: 'asks first');
      await tester.tap(find.widgetWithText(FilledButton, 'Padam'));
      await settle(tester);
      expect(find.text('Sumber ini sedang digunakan dalam siaran. Hentikan siaran dahulu.'), findsOneWidget);
      expect(find.text('Sumber ini sedang digunakan dalam siaran. Hentikan siaran dahulu.'), findsOneWidget, reason: 'said once');
      expect(box.list.any((s) => s['id'] == 's0000002x'), isTrue);
      await reveal(tester, k('src-delete-error'));
      await goldens(tester, h, 'source_detail_in_use');
      await tester.tap(find.byType(BackButton));
      await settle(tester);
      expect(k('src-row-s0000002x'), findsOneWidget, reason: 'the row is still in the list');
    });

    testWidgets('a delete that goes through removes the row', (tester) async {
      final (_, box) = await open(tester, sources: _three);
      await tapKey(tester, 'src-row-s0000002x');
      await tapKey(tester, 'src-delete');
      await tester.tap(find.widgetWithText(FilledButton, 'Padam'));
      await settle(tester);
      expect(box.list.length, 2);
      expect(k('src-row-s0000002x'), findsNothing);
      expect(find.text('2 daripada 8 sumber digunakan.'), findsOneWidget);
    });

    testWidgets('a laptop that is saved: test passed says picture and sound (or no sound, and that it is fine)', (tester) async {
      final (h, box) = await open(tester, sources: [_laptop('s0000003x', 'Laptop Slaid')]);
      box.testAnswer = {'code': 'ok', 'ok': true, 'at': 'x', 'hasAudio': false, 'codecs': ['H264'], 'transport': null};
      await tapKey(tester, 'src-row-s0000003x');
      await tapKey(tester, 'src-test');
      expect(find.text('Berjaya. MAXCOM menerima gambar dari Laptop Slaid.'), findsOneWidget);
      expect(find.text('Ada gambar'), findsOneWidget);
      expect(find.text('Tiada bunyi'), findsOneWidget);
      expect(k('src-no-sound-note'), findsOneWidget);
      await goldens(tester, h, 'source_form_laptop_test_ok');
    });

    testWidgets('a laptop that is saved: test failed lists what to check', (tester) async {
      final (h, box) = await open(tester, sources: [_laptop('s0000003x', 'Laptop Slaid')]);
      box.testAnswer = {'code': 'unreachable', 'ok': false, 'at': 'x', 'hasAudio': null, 'codecs': <String>[], 'transport': null};
      await tapKey(tester, 'src-row-s0000003x');
      await tapKey(tester, 'src-test');
      expect(find.text('Gagal: belum ada gambar dari Laptop Slaid'), findsOneWidget);
      expect(find.text('Semak pada laptop:'), findsOneWidget);
      expect(find.text('Aplikasi siaran sudah mula menghantar.'), findsOneWidget);
      expect(k('src-show-key'), findsOneWidget, reason: 'the address and key stay behind one tap');
      expect(find.textContaining('pass=KEY'), findsNothing);
      await goldens(tester, h, 'source_form_laptop_test_failed');
    });

    testWidgets('rotating asks first, then shows the new values', (tester) async {
      final (_, box) = await open(tester, sources: [_laptop('s0000003x', 'Laptop Slaid')]);
      await tapKey(tester, 'src-row-s0000003x');
      await tapKey(tester, 'src-show-key');
      expect(find.textContaining('pass=KEY1'), findsOneWidget);
      await tapKey(tester, 'src-new-key');
      expect(find.text('Kunci lama akan berhenti berfungsi serta-merta. Teruskan?'), findsOneWidget);
      expect(box.seen.where((r) => r.url.path.endsWith('/key')), isEmpty, reason: 'nothing happens before the answer');
      // Batal: nothing changes
      await tester.tap(find.text('Batal'));
      await settle(tester);
      expect(box.seen.where((r) => r.url.path.endsWith('/key')), isEmpty);
      await tapKey(tester, 'src-new-key');
      await tester.tap(find.widgetWithText(FilledButton, 'Buat kunci baharu'));
      await settle(tester);
      expect(box.seen.where((r) => r.url.path.endsWith('/key')).length, 1);
      expect(find.textContaining('pass=KEY2'), findsOneWidget);
      expect(find.textContaining('pass=KEY1'), findsNothing);
      expect(find.text('Kunci baharu dibuat. Salin semula ke laptop atau kamera.'), findsOneWidget);
    });

    testWidgets('a rotate refused because a live holds the source says so and keeps the old key', (tester) async {
      final (h, _) = await open(tester, sources: [_laptop('s0000003x', 'Laptop Slaid')]);
      h.handlers['POST /api/live/sources/s0000003x/key'] = (r) async => jsonResponse(409, {'errors': ['x'], 'code': 'source_in_use'});
      await tapKey(tester, 'src-row-s0000003x');
      await tapKey(tester, 'src-show-key');
      await tapKey(tester, 'src-new-key');
      await tester.tap(find.widgetWithText(FilledButton, 'Buat kunci baharu'));
      await settle(tester);
      expect(find.text('Sumber ini sedang digunakan dalam siaran. Hentikan siaran dahulu.'), findsOneWidget);
      expect(find.textContaining('pass=KEY1'), findsOneWidget);
    });

    testWidgets('a saved source that needs its password again says so in the form', (tester) async {
      await open(tester, sources: [_rtsp('s0000001x', 'Kamera Dewan', secret: true)]);
      await tapKey(tester, 'src-row-s0000001x');
      expect(k('src-secret-needed'), findsOneWidget);
    });
  });
  group('[C5] the open list reads itself again', () {
    int gets(_Box box) => box.seen.where((r) => r.method == 'GET' && r.url.path == '/api/live/sources').length;

    Future<void> wait(WidgetTester tester, [int seconds = 10]) async {
      await tester.pump(Duration(seconds: seconds));
      await settle(tester);
    }

    testWidgets('[C5] asks again after 10 s and shows the new state', (tester) async {
      final (_, box) = await open(tester, sources: [_rtsp('s0000001x', 'Kamera Dewan')]);
      final before = gets(box);
      box.list = [_rtsp('s0000001x', 'Kamera Baharu')];
      await wait(tester);
      expect(gets(box), before + 1);
      expect(find.text('Kamera Baharu'), findsOneWidget);
      await wait(tester);
      expect(gets(box), before + 2);
    });

    testWidgets('[C5] does not ask while a page of the list is open over it, or while the app is in the background', (tester) async {
      final (_, box) = await open(tester, sources: [_rtsp('s0000001x', 'Kamera Dewan')]);
      await tapKey(tester, 'src-row-s0000001x');
      var before = gets(box);
      await wait(tester, 30);
      expect(gets(box), before);
      await tester.tap(find.byType(BackButton));
      await settle(tester);
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.inactive);
      addTearDown(() => tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed));
      before = gets(box);
      await wait(tester, 30);
      expect(gets(box), before);
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
      await wait(tester);
      expect(gets(box), greaterThan(before));
    });

    testWidgets('[C5] does not ask after the page is closed', (tester) async {
      final (h, box) = await open(tester, sources: [_rtsp('s0000001x', 'Kamera Dewan')]);
      h.router.go('/settings');
      await settle(tester);
      final before = gets(box);
      await wait(tester, 30);
      expect(gets(box), before);
    });

    testWidgets('[C5] one request at a time, and a failure keeps the shown list and says nothing', (tester) async {
      final (h, box) = await open(tester, sources: [_rtsp('s0000001x', 'Kamera Dewan')]);
      final answer = Completer<http.Response>();
      var asked = 0;
      h.handlers['GET /api/live/sources'] = (r) {
        asked++;
        return answer.future;
      };
      await tester.pump(const Duration(seconds: 10));
      await tester.pump(const Duration(seconds: 10));
      expect(asked, 1);
      final shown = allText(tester);
      answer.complete(jsonResponse(500, {'errors': ['x']}));
      await settle(tester);
      expect(allText(tester), shown);
      expect(find.text('Kamera Dewan'), findsOneWidget);
      expect(gets(box), 1);
    });
  });
}
