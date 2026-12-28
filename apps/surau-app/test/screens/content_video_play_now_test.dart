// "Main sekarang" on a Video item (2026.11.14, W25 item 1): the button in the list and the editor, offered only
// for a box that lists `videoPlayNow` and only on the box's own network (no cloud relay for content actions),
// the refusals in plain words, and goldens in BM, EN and AR.

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:surau_app/app/app_lang.dart';
import 'package:surau_app/app/providers.dart' show isCloudGatewayProvider;
import 'package:surau_app/content/video_services.dart' show videoServicesProvider;
import 'package:surau_app/features/live/fake_publisher.dart';
import 'package:surau_app/features/live/live_screen.dart' show livePublisherProvider;

import '../features/fakes.dart' show jsonResponse;
import '../features/shell/harness.dart';
import '../golden_sizes.dart';
import 'content_video_test.dart' show FakeVideoServices;

const _path = '/api/content/video/vd2/play-now';
Finder get _editorButton => find.byKey(const ValueKey('video-play-now'));
Finder get _rowButton => find.byKey(const ValueKey('play-now-vd2'));

Map<String, Object?> get _withPlayNow => {
  ...healthyJson,
  'features': ['video', 'posterStretch', 'tvLangAr', 'videoAfterPrayer', 'videoPlayNow'],
};

Future<ShellHarness> _open(
  WidgetTester tester,
  String path, {
  Map<String, Object?>? health,
  AppLang lang = AppLang.ms,
  bool cloud = false,
  void Function(ShellHarness h)? prepare,
}) async {
  final h = await pumpShell(
    tester,
    roles: const ['admin'],
    health: health ?? _withPlayNow,
    overrides: [
      videoServicesProvider.overrideWithValue(FakeVideoServices()),
      livePublisherProvider.overrideWithValue(FakePublisher()),
      if (cloud) isCloudGatewayProvider.overrideWithValue(true),
    ],
  );
  prepare?.call(h);
  if (lang != AppLang.ms) await h.container.read(appLangProvider.notifier).set(lang);
  h.router.go(path);
  await settle(tester);
  await pumpAtSize(tester, h.app, GoldenSize.phone);
  return h;
}

void main() {
  testWidgets('the editor of a saved video has the button; pressing it posts play-now and says it plays', (tester) async {
    final h = await _open(tester, '/content/video/vd2', prepare: (h) => h.handlers['POST $_path'] = (r) async => jsonResponse(200, {'startsAt': '2026-11-21T10:00:00Z'}));
    await reveal(tester, _editorButton);
    expect(find.text('Mainkan sekarang'), findsOneWidget);
    await tester.tap(_editorButton);
    await settle(tester);
    expect(h.box.seen.where((r) => r.method == 'POST' && r.url.path == _path), hasLength(1));
    expect(find.text('Video dimainkan di skrin TV sekarang.'), findsOneWidget);
  });

  testWidgets('the list row has a play button for each video', (tester) async {
    final h = await _open(tester, '/content/video', prepare: (h) => h.handlers['POST $_path'] = (r) async => jsonResponse(200, {'startsAt': 'x'}));
    expect(_rowButton, findsOneWidget);
    await tester.tap(_rowButton);
    await settle(tester);
    expect(h.box.seen.any((r) => r.method == 'POST' && r.url.path == _path), isTrue);
  });

  testWidgets('a prayer phase and a live on the TV are refused in plain words', (tester) async {
    await _open(
      tester,
      '/content/video/vd2',
      prepare: (h) => h.handlers['POST $_path'] = (r) async => jsonResponse(409, {'errors': ['x'], 'code': 'prayer_phase'}),
    );
    await reveal(tester, _editorButton);
    await tester.tap(_editorButton);
    await settle(tester);
    expect(find.text('Tidak boleh dimainkan semasa skrin waktu solat, syuruk, isyraq atau dhuha dipaparkan.'), findsOneWidget);
  });

  testWidgets('a live on the TV: its own sentence', (tester) async {
    await _open(
      tester,
      '/content/video/vd2',
      prepare: (h) => h.handlers['POST $_path'] = (r) async => jsonResponse(409, {'errors': ['x'], 'code': 'live_running'}),
    );
    await reveal(tester, _editorButton);
    await tester.tap(_editorButton);
    await settle(tester);
    expect(find.text('Siaran langsung sedang berjalan di skrin TV.'), findsOneWidget);
  });

  testWidgets('a box without videoPlayNow is not offered the button', (tester) async {
    await _open(tester, '/content/video/vd2', health: {...healthyJson}); // features of 2026.11.13
    expect(_editorButton, findsNothing);
    expect(find.byIcon(Icons.play_circle_outline_rounded), findsNothing);
  });

  testWidgets('O4: through the cloud the button stays, greyed, with the words why', (tester) async {
    await _open(tester, '/content/video/vd2', cloud: true);
    await reveal(tester, _editorButton);
    expect(tester.widget<OutlinedButton>(_editorButton).onPressed, isNull);
    expect(find.text('Perlu rangkaian surau'), findsOneWidget);
  });

  testWidgets('a new, unsaved video has no play button', (tester) async {
    await _open(tester, '/content/video/new');
    expect(_editorButton, findsNothing);
  });

  group('stop', () {
    const stopPath = '$_path/stop';
    Map<String, Object?> withStop() => {
      ...healthyJson,
      'features': ['video', 'videoPlayNow', 'videoPlayNowStop'],
    };
    void serve(ShellHarness h, String? Function() playing) {
      h.handlers['GET /api/content/play-now'] = (r) async => jsonResponse(200, {
        'playing': playing() == null ? null : {'itemId': playing(), 'startedAt': 'x'},
      });
    }

    testWidgets('the row of the playing video says so and its button stops it', (tester) async {
      String? on = 'vd2';
      final h = await _open(tester, '/content/video', health: withStop(), prepare: (h) {
        serve(h, () => on);
        h.handlers['POST $stopPath'] = (r) async {
          on = null;
          return jsonResponse(200, {'stopped': true});
        };
      });
      expect(find.text('Sedang dimainkan di TV'), findsOneWidget);
      expect(find.descendant(of: _rowButton, matching: find.byIcon(Icons.stop_circle_outlined)), findsOneWidget);
      expect(tester.widget<IconButton>(_rowButton).tooltip, 'Hentikan');
      await tester.tap(_rowButton);
      await settle(tester);
      expect(h.box.seen.where((r) => r.method == 'POST' && r.url.path == stopPath), hasLength(1));
      expect(find.text('Sedang dimainkan di TV'), findsNothing);
      expect(tester.widget<IconButton>(_rowButton).tooltip, 'Mainkan sekarang');
    });

    testWidgets('pressing play turns the editor button into Hentikan; it turns back once the video ends', (tester) async {
      String? on;
      final h = await _open(tester, '/content/video/vd2', health: withStop(), prepare: (h) {
        serve(h, () => on);
        h.handlers['POST $_path'] = (r) async {
          on = 'vd2';
          return jsonResponse(200, {'startsAt': 'x'});
        };
      });
      await reveal(tester, _editorButton);
      expect(find.text('Mainkan sekarang'), findsOneWidget);
      await tester.tap(_editorButton);
      await settle(tester);
      expect(find.descendant(of: _editorButton, matching: find.text('Hentikan')), findsOneWidget);
      on = null; // the TV finished it
      await tester.pump(const Duration(seconds: 10));
      await settle(tester);
      expect(find.text('Mainkan sekarang'), findsOneWidget);
      expect(h.box.seen.where((r) => r.url.path == '/api/content/play-now').length, lessThan(5));
    });

    testWidgets('a video another phone starts and stops shows by itself; nothing is asked while the app is away', (tester) async {
      String? on;
      final h = await _open(tester, '/content/video', health: withStop(), prepare: (h) => serve(h, () => on));
      int asks() => h.box.seen.where((r) => r.url.path == '/api/content/play-now').length;
      expect(find.text('Sedang dimainkan di TV'), findsNothing);
      on = 'vd2';
      await tester.pump(const Duration(seconds: 10));
      await settle(tester);
      expect(find.text('Sedang dimainkan di TV'), findsOneWidget);
      on = null;
      await tester.pump(const Duration(seconds: 10));
      await settle(tester);
      expect(find.text('Sedang dimainkan di TV'), findsNothing);
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.inactive);
      final before = asks();
      await tester.pump(const Duration(seconds: 30));
      expect(asks(), before);
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
      await tester.pump(const Duration(seconds: 10));
      await settle(tester);
      expect(asks(), greaterThan(before));
    });

    testWidgets('one missed answer keeps Hentikan; only an answer that nothing plays takes it away', (tester) async {
      String? on = 'vd2';
      var down = false;
      final h = await _open(tester, '/content/video', health: withStop(), prepare: (h) => h.handlers['GET /api/content/play-now'] = (r) async {
        if (down) return jsonResponse(500, {'errors': ['x']});
        return jsonResponse(200, {'playing': on == null ? null : {'itemId': on, 'startedAt': 'x'}});
      });
      expect(tester.widget<IconButton>(_rowButton).tooltip, 'Hentikan');
      down = true;
      final asked = h.box.seen.where((r) => r.url.path == '/api/content/play-now').length;
      await tester.pump(const Duration(seconds: 10));
      await settle(tester);
      expect(h.box.seen.where((r) => r.url.path == '/api/content/play-now').length, greaterThan(asked));
      expect(tester.widget<IconButton>(_rowButton).tooltip, 'Hentikan');
      down = false;
      on = null;
      await tester.pump(const Duration(seconds: 10));
      await settle(tester);
      expect(tester.widget<IconButton>(_rowButton).tooltip, 'Mainkan sekarang');
    });

    testWidgets('a box without videoPlayNowStop keeps the play button and is not asked', (tester) async {
      final h = await _open(tester, '/content/video', prepare: (h) => serve(h, () => 'vd2'));
      expect(find.text('Sedang dimainkan di TV'), findsNothing);
      expect(tester.widget<IconButton>(_rowButton).tooltip, 'Mainkan sekarang');
      expect(h.box.seen.any((r) => r.url.path == '/api/content/play-now'), isFalse);
    });
  });

  group('goldens', () {
    for (final (name, lang, label) in [
      ('bm', AppLang.ms, 'Mainkan sekarang'),
      ('en', AppLang.en, 'Play now'),
      ('ar', AppLang.ar, 'تشغيل الآن'),
    ]) {
      testWidgets('the video editor with the play now button, $name', (tester) async {
        final h = await _open(tester, '/content/video/vd2', lang: lang);
        await reveal(tester, _editorButton);
        await tester.ensureVisible(_editorButton);
        await settle(tester);
        expect(find.text(label), findsOneWidget);
        await expectLater(find.byWidget(h.app), matchesGoldenFile('video_play_now_$name.png'));
      });
    }

    testWidgets('the video list with the play now button', (tester) async {
      final h = await _open(tester, '/content/video');
      expect(_rowButton, findsOneWidget);
      await expectLater(find.byWidget(h.app), matchesGoldenFile('video_play_now_list_bm.png'));
    });
  });
}
