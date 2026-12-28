// "Laman web surau": the five public items, their copy buttons, the item page, the PIN step-up and the states where the
// cloud cannot be used. The cloud is faked to the W1 contract ("Phone to cloud").

import 'dart:async';
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:surau_app/app/app_lang.dart';
import 'package:surau_app/app/providers.dart';
import 'package:surau_app/box/box_client.dart';
import 'package:surau_app/features/kuliah_import/cloud_door.dart';
import 'package:surau_app/features/live/fake_publisher.dart';
import 'package:surau_app/features/live/live_screen.dart' show livePublisherProvider;
import 'package:surau_app/features/public_items/models.dart';
import 'package:surau_app/features/public_items/post_marks.dart' show postMarksDoorProvider;
import 'package:surau_app/features/public_items/providers.dart';
import 'package:surau_app/features/shell/menu.dart';
import 'package:surau_app/features/shell/permissions.dart';
import 'package:surau_app/l10n/generated/s_ar.dart';
import 'package:surau_app/l10n/generated/s_en.dart';
import 'package:surau_app/l10n/generated/s_ms.dart';

import '../shell/harness.dart';

const String _pin = '246810';
final Uri _cloud = Uri.parse('https://api.example.test');
const SessionUser _user = SessionUser(id: 'u1', name: 'Ustaz Ali', roles: ['admin']);

http.Response _j(int status, Map<String, Object?> body) =>
    http.Response.bytes(utf8.encode(jsonEncode(body)), status, headers: {'content-type': 'application/json'});

/// A refusal as the cloud words it.
http.Response _no(int status, String code) => _j(status, {'errors': [code], 'code': code});

/// The items of a cloud from before "Hebahan surau" (post_marks_test.dart has the newer one).
final _five = [for (final i in PublicItem.values) if (i != PublicItem.hebahan) i];

/// A cloud as apps/box-server publicItems/routes.ts answers: five items, a PIN when [lock] is on, addresses only while an item is on.
class _Cloud {
  _Cloud({this.lock = false, Set<String> on = const {}}) {
    for (final item in _five) {
      codes[item.wire] = on.contains(item.wire) ? _code(item.wire) : null;
    }
  }

  bool lock;

  /// How far each item got (`waiting`, `live`, `failed`); null as an older cloud, which does not say.
  final Map<String, String?> states = {};
  final Map<String, String?> codes = {};
  final Map<String, List<String>> sites = {};
  final List<String> calls = [];
  final List<Object?> bodies = [];

  /// Answers this instead of the contract.
  Future<http.Response?> Function(http.Request r)? override;
  int _n = 0;

  String _code(String item) => 'code${_n++}$item';

  Map<String, Object?> view(String item) {
    final code = codes[item];
    return {
      'item': item,
      'on': code != null,
      if (code != null) 'state': ?states[item],
      if (code != null) 'api': 'https://feed.mymaxcom.my/v1/$item/$code.json',
      if (code != null) 'embed': 'https://feed.mymaxcom.my/e/$item/$code',
      'sites': sites[item] ?? const <String>[],
    };
  }

  Future<http.Response> handle(http.Request r) async {
    calls.add('${r.method} ${r.url.path}');
    final body = r.body.isEmpty ? null : jsonDecode(r.body) as Map<String, Object?>;
    bodies.add(body);
    final custom = await override?.call(r);
    if (custom != null) return custom;
    if (r.method == 'GET') return _j(200, {'items': [for (final i in _five) view(i.wire)]});
    if (lock) {
      if (body?['pin'] == null) return _no(400, 'pin_required');
      if (body?['pin'] != _pin) return _no(401, 'wrong_pin');
    }
    final parts = r.url.pathSegments;
    final item = parts[2];
    switch (parts[3]) {
      case 'enable':
        codes[item] ??= _code(item);
      case 'disable':
        codes[item] = null;
      case 'rotate':
        if (codes[item] == null) return _no(409, 'off');
        codes[item] = _code(item);
      case 'sites':
        sites[item] = [for (final s in body!['sites']! as List) s as String];
    }
    return _j(200, view(item));
  }

  KuliahCloudDoor door({bool linked = true, bool reachable = true}) {
    final session = SessionDto(token: 'cloud-token', expiresAt: '', user: _user)
        .issuedBy(_cloud, reachable && linked ? SessionDto.viaCloud : SessionDto.viaBox);
    return KuliahCloudDoor(
      session: () => session,
      clientFor: (base) async => BoxClient(base, MockClient(handle)),
      linked: () async => linked,
      appLockOn: () => false,
      pin: () => null,
      unlockCloud: (_) async => throw const BoxUnreachable('cloud'),
      wake: () async {},
      delay: (_) async {},
    );
  }
}

final List<String> _copied = [];

Future<ShellHarness> _open(
  WidgetTester tester,
  _Cloud cloud, {
  AppLang lang = AppLang.ms,
  KuliahCloudDoor? door,
  String location = '/laman-web',
  MemoryEmbedChoicesStore? choices,
}) async {
  _copied.clear();
  tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(SystemChannels.platform, (call) async {
    if (call.method == 'Clipboard.setData') _copied.add((call.arguments as Map)['text'] as String);
    return null;
  });
  addTearDown(() => tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(SystemChannels.platform, null));
  tester.view.physicalSize = const Size(400, 1600);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  final h = await pumpShell(
    tester,
    roles: const ['admin'],
    overrides: [
      appLangStoreProvider.overrideWithValue(MemoryAppLangStore(lang)),
      livePublisherProvider.overrideWithValue(FakePublisher()),
      publicItemsDoorProvider.overrideWith((ref) => door ?? cloud.door()),
      embedChoicesStoreProvider.overrideWithValue(choices ?? MemoryEmbedChoicesStore()),
    ],
  );
  h.router.go(location);
  await settle(tester);
  return h;
}

Future<void> _close(WidgetTester tester) async {
  await tester.pumpWidget(const SizedBox());
  await tester.pump(const Duration(seconds: 10));
}

Future<void> _tap(WidgetTester tester, String key) async {
  final finder = find.byKey(ValueKey(key));
  await tester.ensureVisible(finder);
  await tester.pump();
  await tester.tap(finder);
  await settle(tester);
}

Switch _switch(WidgetTester tester, PublicItem item) =>
    tester.widget<Switch>(find.byKey(ValueKey('web-switch-${item.wire}')));

void main() {
  group('embed code', () {
    test('each height holds the built card at 360 and 800 px', () {
      String code(PublicItem item, {bool calendar = false}) =>
          embedCode(item, 'https://x.test/e/a/b', EmbedChoices(lang: AppLang.ms, view: calendar ? EmbedView.kalendar : EmbedView.jadual), title: 't');
      expect(code(PublicItem.solatToday), contains('height="340"'));
      expect(code(PublicItem.solatMonth), contains('height="1600"'));
      expect(code(PublicItem.kuliahToday), contains('height="360"'));
      expect(code(PublicItem.kuliahMonth), contains('height="700"'));
      expect(code(PublicItem.kuliahMonth, calendar: true), contains('height="1560" loading="lazy" style="height:clamp(720px,118vw,1560px);border:0"'));
      expect(code(PublicItem.kuliahMonth), contains('style="border:0"'));
      expect(code(PublicItem.live), contains('height="650"'));
      expect(code(PublicItem.hebahan), contains('height="520"'));
    });

    test('fits the frame to its card, from the card\'s own address only; hebahan keeps its height', () {
      String code(PublicItem item) =>
          embedCode(item, 'https://feed.mymaxcom.my/e/a/b', const EmbedChoices(lang: AppLang.ms), title: 't');
      for (final item in PublicItem.values) {
        final fits = item != PublicItem.hebahan;
        expect(code(item).contains('<script>'), fits, reason: item.wire);
        expect(code(item).contains("e.origin!=='https://feed.mymaxcom.my'"), fits, reason: item.wire);
      }
      // the whole script: the card (infra/worker, feedCard.ts) speaks and hears these exact words
      expect(
        code(PublicItem.kuliahToday).split('</iframe>').last,
        "<script>addEventListener('message',function(e){var h=e.data&&e.data.type==='maxcom-height'?e.data.height:0;"
        "if(e.origin!=='https://feed.mymaxcom.my'||typeof h!=='number'||!(h>=40&&h<=20000))return;"
        "document.querySelectorAll('iframe').forEach(function(f){"
        "if(f.contentWindow===e.source)f.style.height=Math.ceil(h)+'px'})});"
        "document.querySelectorAll('iframe').forEach(function(f){"
        "if(f.src.indexOf('https://feed.mymaxcom.my/')===0)f.contentWindow.postMessage('maxcom-height?','*')})</script>",
      );

      // an address that is not a plain website never reaches the script; the frame stays, with its fixed height
      for (final odd in ["https://a'+alert(1)+'b/e/x", 'https://', 'https://a.test', 'https://a.test@b/e', 'http://a.test/e', '</script>']) {
        final pasted = embedCode(PublicItem.kuliahToday, odd, const EmbedChoices(lang: AppLang.ms), title: 't');
        expect(pasted, isNot(contains('<script>')), reason: odd);
        expect(pasted, endsWith('></iframe>'), reason: odd);
      }
    });

    test('escapes attributes, carries the choices, and only the live card may go full screen', () {
      final code = embedCode(
        PublicItem.kuliahMonth,
        'https://feed.mymaxcom.my/e/kuliah-bulan/abc',
        const EmbedChoices(lang: AppLang.en, dark: true, view: EmbedView.kalendar),
        title: 'A "b" <c>',
      );
      expect(code, startsWith('<iframe src="https://feed.mymaxcom.my/e/kuliah-bulan/abc?lang=en&amp;theme=dark&amp;view=kalendar" '));
      expect(code, contains('title="A &quot;b&quot; &lt;c&gt;"'));
      expect(code, contains('width="100%" height="1560" loading="lazy" style="height:clamp(720px,118vw,1560px);border:0"'));
      expect(code, isNot(contains('allowfullscreen')));

      final live = embedCode(PublicItem.live, 'https://x.test/e/siaran-langsung/abc', const EmbedChoices(lang: AppLang.ms), title: 't');
      expect(live, contains('?lang=ms&amp;theme=light" '));
      expect(live, contains('allow="fullscreen; encrypted-media; picture-in-picture" allowfullscreen></iframe><script>'));
      expect(live, isNot(contains('view=')));
    });

    test('allowed websites: what people paste becomes a lower-case https origin', () {
      expect(
        readSites('https://WWW.Contoh.example/jadual?bulan=1#atas\n contoh.example. \n\nwww.contoh.example').sites,
        ['https://www.contoh.example', 'https://contoh.example'],
      );
      expect(readSites('').sites, isEmpty);
      expect(readSites('HTTP://contoh.example').notHttps, 'HTTP://contoh.example');
      expect(readSites('localhost').unclear, 'localhost');
      expect(readSites('surau contoh').unclear, 'surau contoh');
      expect(readSites('ali@contoh.example').unclear, 'ali@contoh.example');
      final many = readSites(List.generate(11, (i) => 'a$i.example').join('\n'));
      expect(many.sites, isNull);
      expect(many.tooMany, isTrue);
    });
  });

  test('only a Pentadbir has the menu entry and may open the page', () {
    bool has(String role) => menuFor({role}, FeatureFlags.defaults).any((i) => i.entry == MenuEntry.web);
    expect(has('admin'), isTrue);
    for (final role in ['treasurer', 'media', 'ajk']) {
      expect(has(role), isFalse, reason: role);
      expect(routeAllowed('/laman-web/solat-bulan', {role}, FeatureFlags.defaults), isFalse, reason: role);
    }
    expect(routeAllowed('/laman-web/solat-bulan', {'admin'}, FeatureFlags.defaults), isTrue);
  });

  testWidgets('five items, all off, no copy buttons', (tester) async {
    final cloud = _Cloud();
    await _open(tester, cloud);
    for (final item in _five) {
      expect(_switch(tester, item).value, isFalse);
      expect(find.byKey(ValueKey('web-copy-api-${item.wire}')), findsNothing);
    }
    expect(find.text('Tidak dikongsi'), findsNWidgets(5));
    expect(cloud.calls, ['GET /api/public-items']);
    await _close(tester);
  });

  testWidgets('turning on says it is public, asks the PIN once a visit, and each button copies only its item', (tester) async {
    final cloud = _Cloud(lock: true);
    await _open(tester, cloud);

    await _tap(tester, 'web-switch-kuliah-hari-ini');
    expect(find.textContaining('Sesiapa yang mempunyai alamat ini boleh membacanya'), findsOneWidget);
    expect(find.textContaining('Nama dan gambar penceramah akan menjadi awam'), findsOneWidget);
    await _tap(tester, 'web-confirm-go');

    // a wrong PIN keeps the sheet open and the switch off
    await tester.enterText(find.byKey(const ValueKey('link-pin-field')), '111111');
    await tester.pump();
    await _tap(tester, 'link-pin-go');
    expect(find.text('PIN salah. Cuba lagi.'), findsOneWidget);
    expect(_switch(tester, PublicItem.kuliahToday).value, isFalse);

    await tester.enterText(find.byKey(const ValueKey('link-pin-field')), _pin);
    await tester.pump();
    await _tap(tester, 'link-pin-go');
    expect(find.byKey(const ValueKey('link-pin-sheet')), findsNothing);
    expect(_switch(tester, PublicItem.kuliahToday).value, isTrue);
    expect(find.text('Awam'), findsOneWidget);

    // the second change of the visit does not ask again
    await _tap(tester, 'web-switch-siaran-langsung');
    expect(find.textContaining('Unlisted'), findsNothing);
    await _tap(tester, 'web-confirm-go');
    expect(find.byKey(const ValueKey('link-pin-sheet')), findsNothing);
    expect(_switch(tester, PublicItem.live).value, isTrue);

    await _tap(tester, 'web-copy-api-kuliah-hari-ini');
    expect(_copied.last, 'https://feed.mymaxcom.my/v1/kuliah-hari-ini/${cloud.codes['kuliah-hari-ini']}.json');
    expect(find.text('API Kuliah hari ini disalin.'), findsOneWidget);

    await _tap(tester, 'web-copy-embed-siaran-langsung');
    expect(_copied.last, contains('/e/siaran-langsung/${cloud.codes['siaran-langsung']}?lang=ms&amp;theme=light'));
    expect(_copied.last, isNot(contains('kuliah-hari-ini')));
    await _close(tester);
  });

  testWidgets('turning off and a new address ask first and touch only that item', (tester) async {
    final cloud = _Cloud(on: {'solat-hari-ini', 'solat-bulan'});
    final other = cloud.codes['solat-bulan'];
    await _open(tester, cloud);

    await _tap(tester, 'web-switch-solat-hari-ini');
    expect(find.textContaining('tidak lagi menerimanya'), findsOneWidget);
    await _tap(tester, 'web-confirm-cancel');
    expect(_switch(tester, PublicItem.solatToday).value, isTrue);
    expect(cloud.calls.where((c) => c.startsWith('POST')), isEmpty);

    await _tap(tester, 'web-switch-solat-hari-ini');
    await _tap(tester, 'web-confirm-go');
    expect(find.byKey(const ValueKey('link-pin-sheet')), findsNothing, reason: 'the cloud asked for no PIN');
    expect(_switch(tester, PublicItem.solatToday).value, isFalse);
    expect(_switch(tester, PublicItem.solatMonth).value, isTrue);

    await _tap(tester, 'web-open-solat-bulan');
    await _tap(tester, 'web-rotate');
    await _tap(tester, 'web-confirm-go');
    expect(cloud.codes['solat-bulan'], isNot(other));
    expect(find.textContaining(cloud.codes['solat-bulan']!), findsWidgets);
    expect(cloud.calls.where((c) => c.startsWith('POST')), [
      'POST /api/public-items/solat-hari-ini/disable',
      'POST /api/public-items/solat-bulan/rotate',
    ]);
    await _close(tester);
  });

  testWidgets('both warnings name Hari ini di surau for the two items it is made from, and only for them', (tester) async {
    await _open(tester, _Cloud(on: {'solat-hari-ini', 'solat-bulan'}));
    for (final (wire, named) in [('solat-hari-ini', true), ('solat-bulan', false)]) {
      final words = find.textContaining('Hari ini di surau menggunakan');
      await _tap(tester, 'web-switch-$wire');
      expect(words, named ? findsOneWidget : findsNothing);
      await _tap(tester, 'web-confirm-cancel');
      await _tap(tester, 'web-open-$wire');
      await _tap(tester, 'web-rotate');
      expect(words, named ? findsOneWidget : findsNothing);
      await _tap(tester, 'web-confirm-cancel');
      Navigator.of(tester.element(find.byKey(const ValueKey('web-rotate')))).maybePop();
      await settle(tester);
    }
    await _close(tester);
  });

  testWidgets('a failed change leaves the switch where it really is', (tester) async {
    final cloud = _Cloud();
    cloud.override = (r) async => r.method == 'GET' ? null : _no(409, 'unavailable');
    await _open(tester, cloud);
    await _tap(tester, 'web-switch-solat-bulan');
    await _tap(tester, 'web-confirm-go');
    expect(_switch(tester, PublicItem.solatMonth).value, isFalse);
    expect(find.textContaining('Perkongsian laman web belum tersedia'), findsOneWidget);
    await _close(tester);
  });

  testWidgets('says what waits and what has not arrived, still copies, and follows the cloud until it is there', (tester) async {
    final cloud = _Cloud(on: {'solat-bulan', 'kuliah-bulan', 'solat-hari-ini'})
      ..states.addAll({'solat-bulan': 'waiting', 'kuliah-bulan': 'failed', 'solat-hari-ini': 'live'});
    final h = await _open(tester, cloud);
    expect(find.text('Menunggu dihantar'), findsOneWidget);
    expect(find.text('Belum sampai ke laman web. MAXCOM akan cuba lagi.'), findsOneWidget);
    expect(find.text('Awam'), findsOneWidget);
    await _tap(tester, 'web-copy-api-kuliah-bulan');
    expect(_copied.last, contains(cloud.codes['kuliah-bulan']!));

    cloud.states.addAll({'solat-bulan': 'live', 'kuliah-bulan': 'live'});
    await tester.pump(const Duration(seconds: 5));
    await settle(tester);
    expect(find.text('Awam'), findsNWidgets(3));
    final calls = cloud.calls.length;
    await tester.pump(const Duration(seconds: 30));
    expect(cloud.calls.length, calls, reason: 'nothing waits any more');

    cloud.states['kuliah-bulan'] = 'failed';
    h.router.go('/laman-web/kuliah-bulan');
    await settle(tester);
    await _tap(tester, 'web-rotate');
    await _tap(tester, 'web-confirm-go');
    // the button was scrolled to: back to the top of the page
    await tester.drag(find.byKey(const ValueKey('web-copy-api')), const Offset(0, 600));
    await settle(tester);
    expect(find.byKey(const ValueKey('web-state')), findsOneWidget);
    expect(find.text('Belum sampai ke laman web. MAXCOM akan cuba lagi.'), findsOneWidget);
    expect(find.byKey(const ValueKey('web-copy-api')), findsOneWidget);

    // leaving the page ends the looking
    h.router.go('/');
    await settle(tester);
    final left = cloud.calls.length;
    await tester.pump(const Duration(seconds: 11));
    expect(cloud.calls.length, left);
    await _close(tester);
  });

  testWidgets('a sleeping surau and too many changes have their own words', (tester) async {
    final cloud = _Cloud();
    var code = 'surau_asleep';
    cloud.override = (r) async => r.method == 'GET' ? null : _no(code == 'surau_asleep' ? 409 : 429, code);
    await _open(tester, cloud);
    await _tap(tester, 'web-switch-solat-bulan');
    await _tap(tester, 'web-confirm-go');
    expect(find.textContaining('mengikut Box utama lain'), findsOneWidget);
    code = 'too_many_changes';
    await _tap(tester, 'web-switch-solat-bulan');
    await _tap(tester, 'web-confirm-go');
    expect(find.textContaining('Terlalu banyak perubahan'), findsOneWidget);
    await _close(tester);
  });

  testWidgets('the live item says which lives show the video', (tester) async {
    await _open(tester, _Cloud(on: {'siaran-langsung'}), location: '/laman-web/siaran-langsung');
    expect(find.text('Hanya siaran Awam memaparkan video, dan siaran Peribadi tidak dipaparkan.'), findsOneWidget);
    await _close(tester);
  });

  testWidgets('a new address for an item turned off elsewhere: says so and shows it off', (tester) async {
    final cloud = _Cloud(on: {'solat-bulan'});
    await _open(tester, cloud, location: '/laman-web/solat-bulan');
    cloud.codes['solat-bulan'] = null;
    await _tap(tester, 'web-rotate');
    await _tap(tester, 'web-confirm-go');
    expect(find.text('Maklumat ini sudah dimatikan.'), findsOneWidget);
    expect(find.byKey(const ValueKey('web-api-text')), findsNothing);
    await _close(tester);
  });

  testWidgets('the item page: choices change the embed text only, are remembered, and drive the list button', (tester) async {
    final cloud = _Cloud(on: {'kuliah-bulan'});
    final store = MemoryEmbedChoicesStore();
    final h = await _open(tester, cloud, location: '/laman-web/kuliah-bulan', choices: store);
    String text(String key) => tester.widget<SelectableText>(find.byKey(ValueKey(key))).data!;

    final api = text('web-api-text');
    expect(text('web-embed-text'), contains('?lang=ms&amp;theme=light&amp;view=jadual'));
    expect(tester.widget<SelectableText>(find.byKey(const ValueKey('web-embed-text'))).textDirection, TextDirection.ltr);

    await tester.tap(find.text('Kalendar'));
    await settle(tester);
    await tester.tap(find.text('English'));
    await settle(tester);
    await tester.tap(find.text('Gelap'));
    await settle(tester);
    expect(text('web-embed-text'), contains('?lang=en&amp;theme=dark&amp;view=kalendar'));
    expect(text('web-api-text'), api);
    expect(store.values.keys, ['kuliah-bulan']);

    await _tap(tester, 'web-preview');
    expect(h.opener.opened.last.toString(), 'https://feed.mymaxcom.my/e/kuliah-bulan/${cloud.codes['kuliah-bulan']}?lang=en&theme=dark&view=kalendar');

    h.router.go('/laman-web');
    await settle(tester);
    await _tap(tester, 'web-copy-embed-kuliah-bulan');
    expect(_copied.last, contains('?lang=en&amp;theme=dark&amp;view=kalendar'));
    await _close(tester);
  });

  testWidgets('a view choice only for the monthly kuliah', (tester) async {
    await _open(tester, _Cloud(on: {'solat-bulan'}), location: '/laman-web/solat-bulan');
    expect(find.text('Paparan'), findsNothing);
    expect(find.text('Bahasa'), findsOneWidget);
    await _close(tester);
  });

  testWidgets('allowed websites are checked and saved', (tester) async {
    final cloud = _Cloud(on: {'solat-bulan'});
    await _open(tester, cloud, location: '/laman-web/solat-bulan');
    await _tap(tester, 'web-sites');
    await tester.enterText(find.byKey(const ValueKey('web-sites-field')), 'http://contoh.example');
    await _tap(tester, 'web-sites-save');
    expect(find.text('Laman web mesti bermula dengan https: http://contoh.example'), findsOneWidget);
    expect(cloud.calls.where((c) => c.startsWith('PUT')), isEmpty);

    await tester.enterText(find.byKey(const ValueKey('web-sites-field')), 'https://WWW.contoh.example/jadual');
    await _tap(tester, 'web-sites-save');
    expect(cloud.sites['solat-bulan'], ['https://www.contoh.example']);
    expect(find.text('https://www.contoh.example'), findsOneWidget);
    await _close(tester);
  });

  testWidgets('an older cloud: says the cloud needs an update', (tester) async {
    final cloud = _Cloud()..override = (r) async => _j(404, {'error': 'not found'});
    await _open(tester, cloud);
    expect(find.byKey(const ValueKey('web-old-cloud')), findsOneWidget);
    expect(find.byType(Switch), findsNothing);
    await _close(tester);
  });

  group('through the box', () {
    final lan = Uri.parse('https://192.0.2.10:8443');

    /// Signed in at the box; [box] answers there. The cloud itself is out of reach of this device.
    KuliahCloudDoor boxDoor(Future<http.Response> Function(http.Request) box, {bool web = true, bool signedIn = true, List<String>? tokens}) {
      final client = BoxClient(
        lan,
        MockClient((r) {
          tokens?.add(r.headers['authorization'] ?? '');
          return box(r);
        }),
      );
      return KuliahCloudDoor(
          session: () => const SessionDto(token: 'box-token', expiresAt: '', user: _user).issuedBy(lan, SessionDto.viaBox),
          clientFor: (_) async => throw StateError('the cloud is not called from here'),
          linked: () async => true,
          appLockOn: () => false,
          pin: () => null,
          unlockCloud: (_) async => throw const BoxUnreachable('CORS'),
          wake: () async {},
          boxSession: () => signedIn ? (client: client, token: 'box-token') : null,
          delay: (_) async {},
        )
        ..boxProbe = '/api/public-items'
        ..inBrowser = web;
    }

    /// Nothing on the page blames the internet.
    void noInternetTalk() {
      expect(find.byKey(const ValueKey('web-offline')), findsNothing);
      expect(find.textContaining('internet'), findsNothing);
    }

    testWidgets('a web page of the box shows and changes the items with the box session only', (tester) async {
      final cloud = _Cloud();
      final tokens = <String>[];
      await _open(tester, cloud, door: boxDoor(cloud.handle, tokens: tokens));
      await _tap(tester, 'web-switch-solat-bulan');
      await _tap(tester, 'web-confirm-go');
      expect(_switch(tester, PublicItem.solatMonth).value, isTrue);
      expect(cloud.calls, contains('POST /api/public-items/solat-bulan/enable'));
      expect(tokens.toSet(), {'Bearer box-token'});
      await _close(tester);
    });

    testWidgets('a cloud from before the relay: an update is needed, and what to use meanwhile', (tester) async {
      await _open(tester, _Cloud(), door: boxDoor((_) async => _no(404, 'cloud_old')));
      expect(find.text('Awan MAXCOM perlu dikemas kini'), findsOneWidget);
      expect(find.textContaining('Guna aplikasi Android MAXCOM buat sementara.'), findsOneWidget);
      noInternetTalk();
      await _close(tester);
    });

    testWidgets('a web page that can only call the cloud itself says that this device cannot', (tester) async {
      await _open(tester, _Cloud(), door: boxDoor((_) async => _no(500, 'x'), signedIn: false));
      expect(find.byKey(const ValueKey('web-blocked')), findsOneWidget);
      expect(
        find.text('Peranti ini tidak dapat menghubungi awan MAXCOM terus. Guna aplikasi Android MAXCOM buat sementara.'),
        findsOneWidget,
      );
      noInternetTalk();
      await _close(tester);
    });

    testWidgets('a role the cloud no longer knows is a refusal; a box that cannot reach the cloud is offline', (tester) async {
      await _open(tester, _Cloud(), door: boxDoor((_) async => _no(403, 'forbidden')));
      expect(find.byKey(const ValueKey('web-refused')), findsOneWidget);
      noInternetTalk();
      await _close(tester);
      await _open(tester, _Cloud(), door: boxDoor((_) async => _no(503, 'offline')));
      expect(find.byKey(const ValueKey('web-offline')), findsOneWidget);
      await _close(tester);
    });

    testWidgets('the box loses the cloud during a change: said as not reachable', (tester) async {
      final cloud = _Cloud();
      await _open(tester, cloud, door: boxDoor(cloud.handle));
      cloud.override = (r) async => r.method == 'POST' ? _no(503, 'offline') : null;
      await _tap(tester, 'web-switch-solat-bulan');
      await _tap(tester, 'web-confirm-go');
      expect(find.text('Awan MAXCOM tidak dapat dihubungi. Cuba lagi.'), findsOneWidget);
      expect(_switch(tester, PublicItem.solatMonth).value, isFalse);
      await _close(tester);
    });

    testWidgets('the real door of the page and of the marks asks the box where the app is signed in', (tester) async {
      final h = await pumpShell(tester, roles: const ['admin'], overrides: [
        livePublisherProvider.overrideWithValue(FakePublisher()),
        webPageProvider.overrideWithValue(true),
      ]);
      h.container.read(sessionProvider.notifier).set(
        const SessionDto(token: 'box-token', expiresAt: '', user: _user).issuedBy(h.container.read(enrolledBoxProvider)!.box, SessionDto.viaBox),
      );
      await settle(tester);
      final asked = <String>[];
      for (final path in ['/api/public-items', '/api/public-posts']) {
        h.handlers['GET $path'] = (r) async {
          asked.add('$path ${r.headers['authorization']}');
          return _j(200, {'items': <Object>[], 'posts': <Object>[]});
        };
      }
      final items = h.container.listen(publicItemsDoorProvider, (_, _) {}).read()!;
      final marks = h.container.read(postMarksDoorProvider)!;
      for (final door in [items, marks]) {
        expect(await door.open(), KiDoor.ready);
        expect(door.onBox, isTrue);
        expect(door.inBrowser, isTrue);
        expect(door.directWhenBoxCannot, isTrue);
      }
      expect(asked, ['/api/public-items Bearer box-token', '/api/public-posts Bearer box-token']);
      await _close(tester);
    });
  });

  testWidgets('a change is waited for longer than the Box waits for the cloud', (tester) async {
    final cloud = _Cloud();
    final h = await _open(tester, cloud);
    cloud.override = (r) async {
      // the Box answers within 25 s
      if (r.method != 'GET') await Future<void>.delayed(const Duration(seconds: 24));
      return null;
    };
    final controller = h.container.read(publicItemsProvider.notifier);
    for (final change in [
      () => controller.setOn(PublicItem.live, true),
      () => controller.setSites(PublicItem.live, const ['https://surau.example']),
    ]) {
      final done = <String?>[];
      unawaited(change().then(done.add));
      await tester.pump(const Duration(seconds: 23));
      expect(done, isEmpty);
      await tester.pump(const Duration(seconds: 2));
      await settle(tester);
      expect(done, [null]);
    }
    await _close(tester);
  });

  test('the new words exist in the three languages, without dashes or Indonesian', () {
    List<String> words(dynamic s) => [
      s.webOldRelayBody as String, s.webBlockedTitle as String, s.webBlockedBody as String, s.webRefusedTitle as String,
      s.webRefusedBody as String, s.netWayChecking as String, s.netWayDirect as String, s.netWayBox as String, s.netWayNone as String, s.netWayUntested as String,
    ];
    final all = [words(SMs()), words(SEn()), words(SAr())];
    for (var i = 0; i < all.first.length; i++) {
      final said = {for (final w in all) w[i]};
      expect(said, hasLength(3));
      for (final t in said) {
        expect(t, isNot(matches(RegExp('[\u2013\u2014]'))));
      }
      expect({for (final t in said) t.contains('MAXCOM')}, hasLength(1), reason: all.first[i]);
    }
  });

  testWidgets('not linked to the cloud', (tester) async {
    final cloud = _Cloud();
    await _open(tester, cloud, door: cloud.door(linked: false));
    expect(find.byKey(const ValueKey('web-no-cloud')), findsOneWidget);
    expect(find.byType(Switch), findsNothing);
    expect(cloud.calls, isEmpty);
    await _close(tester);
  });

  testWidgets('offline: says so and offers another try', (tester) async {
    final cloud = _Cloud();
    await _open(tester, cloud, door: cloud.door(reachable: false));
    expect(find.byKey(const ValueKey('web-offline')), findsOneWidget);
    expect(find.byType(Switch), findsNothing);
    await _close(tester);
  });

  testWidgets('Arabic: the addresses stay left to right', (tester) async {
    await _open(tester, _Cloud(on: {'solat-bulan'}), lang: AppLang.ar, location: '/laman-web/solat-bulan');
    expect(tester.widget<SelectableText>(find.byKey(const ValueKey('web-api-text'))).textDirection, TextDirection.ltr);
    expect(tester.widget<SelectableText>(find.byKey(const ValueKey('web-embed-text'))).data, contains('?lang=ar&amp;'));
    await _close(tester);
  });

  group('home page sections', () {
    final a = 'a' * 26;
    final b = 'b' * 26;
    const origin = 'https://feed.mymaxcom.my';
    final solat = '$origin/e/solat-hari-ini/$a';
    final kuliah = '$origin/e/kuliah-hari-ini/$b';

    String frame(String src, String title, int height, {String style = ''}) =>
        '<iframe src="$src" title="$title" width="100%" height="$height" loading="lazy" style="${style}border:0"></iframe>';
    String script(PublicItem item, String embed) =>
        embedCode(item, embed, const EmbedChoices(lang: AppLang.ms), title: 't').split('</iframe>').last;

    test('choices kept on phones are still read, and the new views are kept', () {
      EmbedChoices read(String kept) => EmbedChoices.decode(kept, fallback: AppLang.ms);
      expect(read('en|dark|jadual').view, EmbedView.jadual);
      expect(read('en|dark|kalendar').view, EmbedView.kalendar);
      expect(read('en|dark|kalendar').encode(), 'en|dark|kalendar');
      expect(read('ar|light|kotak').view, EmbedView.kotak);
      expect(read('ar|light|seterusnya').view, EmbedView.seterusnya);
      expect(read('en|dark|lain').view, EmbedView.jadual);
    });

    test('table and calendar codes are byte for byte as before; the list of today is unchanged', () {
      final month = '$origin/e/kuliah-bulan/$a';
      expect(
        embedCode(PublicItem.kuliahMonth, month, const EmbedChoices(lang: AppLang.ms), title: 't'),
        frame('$month?lang=ms&amp;theme=light&amp;view=jadual', 't', 700) + script(PublicItem.kuliahMonth, month),
      );
      expect(
        embedCode(PublicItem.kuliahMonth, month, const EmbedChoices(lang: AppLang.ms, view: EmbedView.kalendar), title: 't'),
        frame('$month?lang=ms&amp;theme=light&amp;view=kalendar', 't', 1560, style: 'height:clamp(720px,118vw,1560px);') +
            script(PublicItem.kuliahMonth, month),
      );
      expect(
        embedCode(PublicItem.solatToday, solat, const EmbedChoices(lang: AppLang.ms), title: 't'),
        frame('$solat?lang=ms&amp;theme=light', 't', 340) + script(PublicItem.solatToday, solat),
      );
    });

    test('the green box of today and the next kuliah', () {
      const box = EmbedChoices(lang: AppLang.ms, view: EmbedView.kotak);
      expect(cardAddress(PublicItem.solatToday, solat, box), '$solat?lang=ms&theme=light&view=kotak');
      expect(
        embedCode(PublicItem.solatToday, solat, box, title: 't'),
        frame('$solat?lang=ms&amp;theme=light&amp;view=kotak', 't', 260) + script(PublicItem.solatToday, solat),
      );
      final month = '$origin/e/kuliah-bulan/$a';
      const next = EmbedChoices(lang: AppLang.en, dark: true, view: EmbedView.seterusnya);
      expect(
        embedCode(PublicItem.kuliahMonth, month, next, title: 't'),
        frame('$month?lang=en&amp;theme=dark&amp;view=seterusnya', 't', 370) + script(PublicItem.kuliahMonth, month),
      );
      expect(script(PublicItem.kuliahMonth, month), startsWith('<script>'));
      // a view another item does not have is left out
      expect(cardAddress(PublicItem.solatMonth, 'x', box), 'x?lang=ms&theme=light');
      expect(cardAddress(PublicItem.solatToday, 'x', next), 'x?lang=en&theme=dark');
    });

    test('hari ini: one address from the two codes, and its code', () {
      final address = hariIniAddress(solat, kuliah)!;
      expect(address, '$origin/e/hari-ini/$a.$b');
      expect(hariIniCardAddress(address, AppLang.ms), '$origin/e/hari-ini/$a.$b?lang=ms');
      expect(
        hariIniEmbedCode(address, AppLang.ms, title: 'Hari ini di surau'),
        frame('$origin/e/hari-ini/$a.$b?lang=ms', 'Hari ini di surau', 500) + script(PublicItem.solatToday, solat),
      );
      expect(hariIniAddress('https://x.test:8443/e/solat-hari-ini/$a', 'https://x.test:8443/e/kuliah-hari-ini/$b'),
          'https://x.test:8443/e/hari-ini/$a.$b');
    });

    test('hari ini: no address unless both are plain addresses of their own card on one origin', () {
      final odd = <String?>[
        null,
        'https://other.test/e/kuliah-hari-ini/$b',
        'https://feed.mymaxcom.my:444/e/kuliah-hari-ini/$b',
        'http://feed.mymaxcom.my/e/kuliah-hari-ini/$b',
        'https://u@feed.mymaxcom.my/e/kuliah-hari-ini/$b',
        '$origin/e/kuliah-bulan/$b',
        '$origin/v1/kuliah-hari-ini/$b.json',
        '$kuliah?x=1',
        '$kuliah/',
        '$kuliah\n',
        '$origin/e/kuliah-hari-ini/short',
        "$origin/e/kuliah-hari-ini/${'b' * 25}'",
      ];
      for (final address in odd) {
        expect(hariIniAddress(solat, address), isNull, reason: '$address');
      }
      expect(hariIniAddress(kuliah, solat), isNull);
      expect(hariIniAddress(null, kuliah), isNull);
    });
  });

  _Cloud both({Set<String> on = const {'solat-hari-ini', 'kuliah-hari-ini'}}) {
    final cloud = _Cloud(on: on);
    for (final (item, letter) in [('solat-hari-ini', 'a'), ('kuliah-hari-ini', 'b')]) {
      if (on.contains(item)) cloud.codes[item] = letter * 26;
    }
    return cloud;
  }

  testWidgets('hari ini: a row without a switch; its page copies, previews and keeps the language', (tester) async {
    final store = MemoryEmbedChoicesStore();
    final h = await _open(tester, both(), choices: store);
    final row = find.byKey(const ValueKey('web-open-hari-ini'));
    expect(find.descendant(of: row, matching: find.byType(Switch)), findsNothing);
    expect(find.descendant(of: row, matching: find.byIcon(Icons.chevron_right_rounded)), findsOneWidget);
    expect(find.text('Kod sematan. Guna waktu solat hari ini dan kuliah hari ini, kedua-duanya mesti dihidupkan.'), findsOneWidget);
    expect(tester.getTopLeft(row).dy, lessThan(tester.getTopLeft(find.byKey(const ValueKey('web-open-solat-hari-ini'))).dy));

    await _tap(tester, 'web-open-hari-ini');
    final address = 'https://feed.mymaxcom.my/e/hari-ini/${'a' * 26}.${'b' * 26}';
    String code() => tester.widget<SelectableText>(find.byKey(const ValueKey('web-embed-text'))).data!;
    expect(code(), contains('src="$address?lang=ms"'));
    for (final absent in ['API', 'Rupa', 'Paparan', 'Laman web yang dibenarkan']) {
      expect(find.text(absent), findsNothing, reason: absent);
    }
    expect(find.byType(Switch), findsNothing);

    await tester.tap(find.text('English'));
    await settle(tester);
    expect(code(), contains('src="$address?lang=en" title="Today at the surau"'));
    expect(store.values, {'hari-ini': 'en|light|jadual'});
    await _tap(tester, 'web-copy-embed');
    expect(_copied.last, code());
    await _tap(tester, 'web-preview');
    expect(h.opener.opened.last.toString(), '$address?lang=en');

    await tester.tap(find.byType(BackButton));
    await settle(tester);
    expect(row, findsOneWidget);
    await _close(tester);
  });

  testWidgets('hari ini: says which item to turn on', (tester) async {
    for (final (on, names) in [
      (<String>{'solat-hari-ini'}, ['Kuliah hari ini']),
      (<String>{'kuliah-hari-ini'}, ['Waktu solat hari ini']),
      (<String>{}, ['Waktu solat hari ini', 'Kuliah hari ini']),
    ]) {
      await _open(tester, both(on: on));
      await _tap(tester, 'web-open-hari-ini');
      for (final name in names) {
        expect(find.text('Hidupkan $name dahulu.'), findsOneWidget);
      }
      expect(find.textContaining(RegExp(r'^Hidupkan .* dahulu\.$')), findsNWidgets(names.length));
      expect(find.byKey(const ValueKey('web-embed-text')), findsNothing);
      expect(find.byKey(const ValueKey('web-copy-embed')), findsNothing);
      await _close(tester);
    }
  });

  testWidgets('hari ini: no code for a missing address or two origins', (tester) async {
    for (final (embed, words) in [
      (null, 'Alamat Kuliah hari ini tidak dapat dipaparkan. Tukar alamatnya.'),
      ('https://other.test/e/kuliah-hari-ini/${'b' * 26}', 'Kedua-dua alamat tidak sepadan. Tukar kedua-duanya untuk mendapat yang baharu.'),
    ]) {
      final cloud = both();
      cloud.override = (r) async => r.method != 'GET'
          ? null
          : _j(200, {
              'items': [
                cloud.view('solat-hari-ini'),
                {...cloud.view('kuliah-hari-ini'), 'embed': embed},
              ],
            });
      await _open(tester, cloud);
      await _tap(tester, 'web-open-hari-ini');
      expect(find.text(words), findsOneWidget);
      expect(find.byKey(const ValueKey('web-embed-text')), findsNothing);
      await _close(tester);
    }
  });

  testWidgets('the new views on the item pages', (tester) async {
    await _open(tester, _Cloud(on: {'solat-hari-ini', 'kuliah-bulan'}), location: '/laman-web/solat-hari-ini');
    String code() => tester.widget<SelectableText>(find.byKey(const ValueKey('web-embed-text'))).data!;
    expect(code(), contains('?lang=ms&amp;theme=light"'));
    await tester.tap(find.text('Kad hijau'));
    await settle(tester);
    expect(code(), contains('?lang=ms&amp;theme=light&amp;view=kotak" '));
    expect(code(), contains('height="260"'));
    expect(find.text('Rupa'), findsNothing);
    await tester.tap(find.text('Senarai'));
    await settle(tester);
    expect(code(), isNot(contains('view=')));
    await _close(tester);

    await _open(tester, _Cloud(on: {'kuliah-bulan'}), location: '/laman-web/kuliah-bulan');
    await tester.tap(find.text('Seterusnya'));
    await settle(tester);
    expect(code(), contains('&amp;view=seterusnya'));
    expect(code(), contains('height="370"'));
    expect(find.text('Rupa'), findsOneWidget);
    await _close(tester);
  });

  testWidgets('no overflow at 320 px, three languages, normal and large text', (tester) async {
    addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
    // The shell's bottom bar and the dashboard overflow with large text on a narrow phone, with or without this page.
    final overflows = <String>[];
    final report = FlutterError.onError;
    FlutterError.onError = (details) {
      final words = '$details';
      if (!words.contains('lib/app/shell.dart') && !words.contains('lib/features/shell/')) { overflows.add(words); }
    };
    addTearDown(() => FlutterError.onError = report);
    for (final lang in AppLang.values) {
      for (final scale in [1.0, 2.0]) {
        tester.platformDispatcher.textScaleFactorTestValue = scale;
        final h = await _open(tester, both(on: {'solat-hari-ini', 'kuliah-hari-ini', 'kuliah-bulan'}), lang: lang);
        tester.view.physicalSize = const Size(320, 640);
        await settle(tester);
        for (final path in ['/laman-web/solat-hari-ini', '/laman-web/kuliah-bulan', '/laman-web']) {
          h.router.go(path);
          await settle(tester);
          for (var i = 0; i < 12; i++) {
            await tester.drag(find.byType(ListView).first, const Offset(0, -300));
            await tester.pump();
          }
          expect(overflows, isEmpty, reason: '$lang $scale $path');
          await tester.drag(find.byType(ListView).first, const Offset(0, 6000));
          await settle(tester);
        }
        // a fresh page, at its top
        h.router.go('/');
        await settle(tester);
        h.router.go('/laman-web');
        await settle(tester);
        await tester.dragUntilVisible(
            find.byKey(const ValueKey('web-open-hari-ini')), find.byType(ListView).first, const Offset(0, -100));
        await _tap(tester, 'web-open-hari-ini');
        expect(find.byKey(const ValueKey('page-back')), findsNothing, reason: 'the page on top has the usual Back');
        await tester.drag(find.byType(ListView).last, const Offset(0, -900));
        await settle(tester);
        expect(overflows, isEmpty, reason: '$lang $scale hari ini');
        await _close(tester);
      }
    }
    FlutterError.onError = report;
  });
}
