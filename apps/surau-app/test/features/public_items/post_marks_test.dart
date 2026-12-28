// "Papar di laman web": the row of the poster, programme and announcement editors, the mark sent after the post, the
// globe on the list and the item "Hebahan surau". The cloud is faked to the contract of the release brief.

import 'dart:async';
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/misc.dart' show Override;
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:surau_app/app/app_lang.dart';
import 'package:surau_app/app/providers.dart';
import 'package:surau_app/box/box_client.dart';
import 'package:surau_app/features/kuliah_import/cloud_door.dart';
import 'package:surau_app/features/live/fake_publisher.dart';
import 'package:surau_app/features/live/live_screen.dart' show livePublisherProvider;
import 'package:surau_app/features/public_items/post_marks.dart';
import 'package:surau_app/features/public_items/providers.dart';
import 'package:surau_app/features/unlock/session_keeper.dart';
import 'package:surau_app/l10n/generated/s_ar.dart';
import 'package:surau_app/l10n/generated/s_en.dart';
import 'package:surau_app/l10n/generated/s_ms.dart';

import '../../golden_sizes.dart';
import '../shell/harness.dart';

final Uri _cloudBase = Uri.parse('https://api.example.test');
const SessionUser _user = SessionUser(id: 'u1', name: 'Pentadbir Contoh', roles: ['admin']);
const SessionUser _media = SessionUser(id: 'u2', name: 'Media Contoh', roles: ['media']);

http.Response _j(int status, Map<String, Object?> body) =>
    http.Response.bytes(utf8.encode(jsonEncode(body)), status, headers: {'content-type': 'application/json'});
http.Response _no(int status, String code) => _j(status, {'errors': [code], 'code': code});

class _Cloud {
  _Cloud({Set<String>? marked, this.itemOn = true, this.hebahan = true, this.tokens}) : marked = marked ?? {};

  /// `kind/id`.
  final Set<String> marked;
  bool itemOn;
  bool asleep = false;
  String state = 'live';

  /// False: an older cloud without the item and the posts routes.
  bool hebahan;
  String? pin;
  String? picture;

  /// The tokens it takes; null takes any.
  Set<String>? tokens;

  /// The posts as the cloud holds them; one that is not here is compared with nothing.
  final Map<String, Map<String, Object?>> held = {};

  /// Refusals for the next PUTs, in order.
  final List<http.Response> refuse = [];

  /// The next PUTs are carried out, but their answers are lost.
  int lose = 0;

  /// The next PUTs never arrive.
  int away = 0;

  /// The next GETs of the posts fail.
  int failReads = 0;

  /// The next PUTs, or GETs, wait for these before they are answered; what they answer is fixed when they arrive.
  final List<Completer<void>> holdPuts = [];
  final List<Completer<void>> holdReads = [];

  final List<String> puts = [];
  int wakes = 0;
  final List<Object?> expects = [];
  final List<String?> pins = [];
  final List<Object?> agos = [];
  int reads = 0;

  /// Reads of the WEB API list, which a Media user may not see.
  int itemReads = 0;

  Future<http.Response> handle(http.Request r) async {
    final path = r.url.path;
    if (tokens != null && !tokens!.contains(r.headers['authorization']?.replaceFirst('Bearer ', ''))) {
      return _j(401, {'errors': ['no']});
    }
    if (path == '/api/public-items') {
      itemReads++;
      return _j(200, {
        'items': [
          {'item': 'solat-bulan', 'on': false},
          if (hebahan)
            {
              'item': 'hebahan',
              'on': itemOn,
              if (itemOn) 'api': 'https://feed.example.test/v1/hebahan/x.json',
              if (itemOn) 'embed': 'https://feed.example.test/e/hebahan/x',
              'marked': marked.length,
            },
        ],
      });
    }
    if (!hebahan) return _j(404, {'error': 'not found'});
    if (r.method == 'GET') {
      reads++;
      if (failReads > 0) {
        failReads--;
        throw http.ClientException('lost');
      }
      final answer = _j(200, {
        'posts': [
          for (final k in marked) {'kind': k.split('/').first, 'id': k.split('/').last, 'picture': ?picture},
        ],
        'itemOn': itemOn,
        'asleep': asleep,
        'state': state,
      });
      if (holdReads.isNotEmpty) await holdReads.removeAt(0).future;
      return answer;
    }
    final body = jsonDecode(r.body) as Map<String, Object?>;
    final key = path.substring('/api/public-posts/'.length);
    puts.add('$key ${body['show']}');
    expects.add(body['expect']);
    pins.add(body['pin'] as String?);
    agos.add(body['askedAgo']);
    if (away > 0) {
      away--;
      throw http.ClientException('away');
    }
    if (holdPuts.isNotEmpty) await holdPuts.removeAt(0).future;
    if (refuse.isNotEmpty) return refuse.removeAt(0);
    if (pin != null && body['pin'] == null) return _no(400, 'pin_required');
    if (pin != null && body['pin'] != pin) return _no(401, 'wrong_pin');
    final has = held[key];
    if (body['show'] == true && !marked.contains(key) && has != null && jsonEncode(has) != jsonEncode(body['expect'])) {
      return _no(404, 'not_synced');
    }
    body['show'] == true ? marked.add(key) : marked.remove(key);
    if (lose > 0) {
      lose--;
      throw http.ClientException('lost');
    }
    final parts = key.split('/');
    return _j(200, {'kind': parts[0], 'id': parts[1], 'show': body['show'], 'picture': ?picture});
  }

  KuliahCloudDoor door({bool reachable = true, bool linkedNow = true, String Function()? sessionToken}) {
    final session = SessionDto(token: 'cloud-token', expiresAt: '', user: _user)
        .issuedBy(_cloudBase, reachable && sessionToken == null ? SessionDto.viaCloud : SessionDto.viaBox);
    return KuliahCloudDoor(
      session: () => session,
      clientFor: (base) async => BoxClient(base, MockClient(handle)),
      linked: () async => linkedNow,
      appLockOn: () => false,
      pin: () => null,
      // with [sessionToken]: signed in on the Box, so the door opens a session of its own at the cloud
      unlockCloud: (_) async => sessionToken == null
          ? throw const BoxUnreachable('cloud')
          : SessionDto(token: sessionToken(), expiresAt: '', user: _user).issuedBy(_cloudBase, SessionDto.viaCloud),
      wake: () async => wakes++,
      delay: (_) async {},
    );
  }
}

SessionDto _cloudSession(String token, {SessionUser user = _user}) =>
    SessionDto(token: token, expiresAt: '', user: user).issuedBy(_cloudBase, SessionDto.viaCloud);

/// A keeper whose silent sign-in gives [next]; null: refused, and the session ends.
Override _keeper(SessionDto? Function() next) => sessionKeeperProvider.overrideWith((ref) {
  final keeper = SessionKeeper(
    attempt: ({required boxOnly}) async => next() ?? (throw const NeedsPin()),
    onConnected: (s) => ref.read(sessionProvider.notifier).set(s),
    onRefused: (_) => ref.read(sessionProvider.notifier).clear(),
    onUnavailable: () async {},
  );
  ref.listen(sessionProvider, (_, next) => keeper.follow(next), fireImmediately: true);
  ref.onDispose(keeper.dispose);
  return keeper;
});

/// The app signed in through the cloud with the real door: a session can be renewed, ended or handed over.
class _Live {
  _Live(this.cloud, {this.onExpired, KuliahCloudDoor Function()? door}) {
    h = ShellHarness(
      roles: const ['admin'],
      now: () => clock,
      overrides: [
        if (door != null) postMarksDoorProvider.overrideWith((ref) => door()),
        _keeper(() {
          renewals++;
          return onExpired?.call();
        }),
      ],
    );
    h.handlers['GET /api/public-posts'] = cloud.handle;
    for (final id in ['o1', 'o2']) {
      h.handlers['PUT /api/public-posts/poster/$id'] = cloud.handle;
    }
    signIn(_cloudSession('t1'));
  }

  final _Cloud cloud;
  final SessionDto? Function()? onExpired;
  int renewals = 0;
  late final ShellHarness h;

  /// The wall clock of the app.
  DateTime clock = DateTime(2026, 11, 3, 9);

  void signIn(SessionDto s) => h.container.read(sessionProvider.notifier).set(s);
  PostMarksController get marks => h.container.read(postMarksProvider.notifier);
  PostMarks get state => h.container.read(postMarksProvider);

  /// Stops the keeper's own loop and lets the kept waits run out.
  Future<void> end(WidgetTester tester) async {
    h.container.dispose();
    await tester.pump(const Duration(seconds: 1));
  }
}

Future<ShellHarness> _open(
  WidgetTester tester,
  _Cloud cloud,
  String location, {
  AppLang lang = AppLang.ms,
  List<String> roles = const ['admin'],
  KuliahCloudDoor? door,
  KuliahCloudDoor Function()? doors,
  List<Override> more = const [],
  Size size = const Size(412, 2400),
}) async {
  tester.view.physicalSize = size;
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  final h = await pumpShell(
    tester,
    roles: roles,
    overrides: [
      appLangStoreProvider.overrideWithValue(MemoryAppLangStore(lang)),
      livePublisherProvider.overrideWithValue(FakePublisher()),
      postMarksDoorProvider.overrideWith((ref) => door ?? doors?.call() ?? cloud.door()),
      publicItemsDoorProvider.overrideWith((ref) => door ?? cloud.door()),
      ...more,
    ],
  );
  tester.view.physicalSize = size;
  tester.view.devicePixelRatio = 1;
  h.router.go(location);
  await settle(tester);
  return h;
}

Future<void> _tap(WidgetTester tester, Finder finder) async {
  await reveal(tester, finder);
  await tester.tap(finder.first);
  await settle(tester);
}

Finder _key(String key) => find.byKey(ValueKey(key));
Finder get _save => _key('content-save');

Set<bool> _selected(WidgetTester tester) =>
    tester.widget<SegmentedButton<bool>>(find.byType(SegmentedButton<bool>)).selected;
bool _enabled(WidgetTester tester) =>
    tester.widget<SegmentedButton<bool>>(find.byType(SegmentedButton<bool>)).onSelectionChanged != null;

/// The content PUTs the box received.
List<Map<String, Object?>> _watchPosts(ShellHarness h, {int status = 200}) {
  final sent = <Map<String, Object?>>[];
  h.handlers['PUT /api/content/poster/o1'] = (r) async {
    sent.add(jsonDecode(r.body) as Map<String, Object?>);
    return _j(status, status == 200 ? {'ok': true} : {'errors': ['no']});
  };
  return sent;
}

Future<void> _end(WidgetTester tester) async {
  await tester.pumpWidget(const SizedBox());
  await tester.pump(const Duration(minutes: 6)); // the retries, the look at a picture and the kept PIN
}

const _editor = '/content/poster/o1';

void main() {
  testWidgets('Tidak at first; an untouched row sends nothing', (tester) async {
    final cloud = _Cloud();
    final h = await _open(tester, cloud, _editor);
    final sent = _watchPosts(h);
    await reveal(tester, _key('post-web'));
    expect(_selected(tester), {false});
    expect(_key('post-web-edits'), findsNothing);
    await _tap(tester, _save);
    expect(sent, hasLength(1));
    expect(cloud.puts, isEmpty);
    await _end(tester);
  });

  testWidgets('Ya: the post first, without the mark in it, then the mark', (tester) async {
    final cloud = _Cloud();
    final h = await _open(tester, cloud, _editor);
    final order = <String>[];
    h.handlers['PUT /api/content/poster/o1'] = (r) async {
      order.add('post');
      expect(cloud.puts, isEmpty);
      expect((jsonDecode(r.body) as Map).keys, isNot(anyElement(anyOf('show', 'web', 'marked'))));
      return _j(200, {'ok': true});
    };
    await _tap(tester, _key('post-web-yes'));
    expect(_key('post-web-edits'), findsOneWidget);
    await _tap(tester, _save);
    expect(order, ['post']);
    expect(cloud.puts, ['poster/o1 true']);
    expect(h.location, '/content/poster');
    expect(_key('web-globe-o1'), findsOneWidget);
    expect(_key('web-globe-o2'), findsNothing);
    await _end(tester);
  });

  testWidgets('a marked post shows Ya, and Tidak removes the mark', (tester) async {
    final cloud = _Cloud(marked: {'poster/o1'});
    final h = await _open(tester, cloud, _editor);
    _watchPosts(h);
    await reveal(tester, _key('post-web'));
    expect(_selected(tester), {true});
    await _tap(tester, _key('post-web-no'));
    await _tap(tester, _save);
    expect(cloud.puts, ['poster/o1 false']);
    await _end(tester);
  });

  testWidgets('a post that is not saved gets no mark', (tester) async {
    final cloud = _Cloud();
    final h = await _open(tester, cloud, _editor);
    _watchPosts(h, status: 400);
    await _tap(tester, _key('post-web-yes'));
    await _tap(tester, _save);
    expect(cloud.puts, isEmpty);
    expect(h.location, _editor);
    await _end(tester);
  });

  testWidgets('not at the cloud yet: a quiet notice, tried again until it is', (tester) async {
    final cloud = _Cloud()..refuse.addAll([_no(404, 'not_synced'), _no(404, 'not_synced')]);
    final h = await _open(tester, cloud, _editor);
    _watchPosts(h);
    await _tap(tester, _key('post-web-yes'));
    await _tap(tester, _save);
    expect(h.location, '/content/poster');
    expect(find.textContaining('Pilihan untuk laman web masih dihantar'), findsOneWidget);
    for (var i = 0; i < 4; i++) {
      await tester.pump(const Duration(seconds: 5));
      await settle(tester);
    }
    expect(cloud.puts, hasLength(3));
    expect(cloud.marked, {'poster/o1'});
    expect(find.textContaining('belum dipaparkan'), findsNothing);
    await _end(tester);
  });

  testWidgets('still not there after 3 minutes: says so and how to try again', (tester) async {
    final cloud = _Cloud()..refuse.addAll([for (var i = 0; i < 40; i++) _no(404, 'not_synced')]);
    final h = await _open(tester, cloud, _editor);
    final sent = _watchPosts(h);
    await _tap(tester, _key('post-web-yes'));
    await _tap(tester, _save);
    for (var i = 0; i < 6; i++) {
      await tester.pump(const Duration(seconds: 5));
    }
    expect(cloud.puts, hasLength(7), reason: 'every 5 seconds at first');
    for (var i = 0; i < 14; i++) {
      await tester.pump(const Duration(seconds: 10));
    }
    expect(find.textContaining('Buka hebahan ini semula, pilih Ya'), findsNothing);
    await tester.pump(const Duration(seconds: 10));
    await settle(tester);
    expect(find.textContaining('Buka hebahan ini semula, pilih Ya'), findsOneWidget);
    expect(cloud.puts, hasLength(22));
    await tester.pump(const Duration(seconds: 60));
    expect(cloud.puts, hasLength(22));
    expect(sent, hasLength(1), reason: 'the post itself was saved once');
    await _end(tester);
  });

  testWidgets('30 posts already: says which to do, no second try', (tester) async {
    final cloud = _Cloud()..refuse.add(_no(409, 'too_many_posts'));
    final h = await _open(tester, cloud, _editor);
    _watchPosts(h);
    await _tap(tester, _key('post-web-yes'));
    await _tap(tester, _save);
    expect(find.textContaining('Sudah ada 30 hebahan'), findsOneWidget);
    await tester.pump(const Duration(seconds: 20));
    expect(cloud.puts, hasLength(1));
    await _end(tester);
  });

  testWidgets('the cloud asks for the PIN', (tester) async {
    final cloud = _Cloud()..pin = '246810';
    final h = await _open(tester, cloud, _editor);
    _watchPosts(h);
    await _tap(tester, _key('post-web-yes'));
    await _tap(tester, _save);
    await tester.enterText(_key('link-pin-field'), '246810');
    await tester.pump();
    await tester.tap(_key('link-pin-go'));
    await settle(tester);
    expect(cloud.marked, {'poster/o1'});
    expect(h.location, '/content/poster');
    await _end(tester);
  });

  testWidgets('a failed picture is said; unknown and waiting say nothing', (tester) async {
    for (final picture in [null, 'waiting', 'ready', 'failed']) {
      final cloud = _Cloud(marked: {'poster/o1'})..picture = picture;
      await _open(tester, cloud, _editor);
      await reveal(tester, _key('post-web'));
      expect(_key('post-web-picture'), picture == 'failed' ? findsOneWidget : findsNothing, reason: '$picture');
      if (picture == 'failed') {
        expect(find.textContaining('Cuba JPG atau PNG yang lebih kecil'), findsOneWidget);
        expect(find.textContaining('Poster tanpa gambarnya'), findsOneWidget);
      }
      await _end(tester);
    }
  });

  testWidgets('Hebahan surau off: Ya is allowed, with the note', (tester) async {
    await _open(tester, _Cloud(itemOn: false), _editor);
    await _tap(tester, _key('post-web-yes'));
    expect(_key('post-web-off'), findsOneWidget);
    await _end(tester);
  });

  testWidgets('programme and announcement have the row; other kinds do not', (tester) async {
    final h = await _open(tester, _Cloud(), '/content/programKhas/g1');
    await reveal(tester, _key('post-web'));
    h.router.go('/content/pengumuman/a1');
    await settle(tester);
    await reveal(tester, _key('post-web'));
    h.router.go('/content/kuliah/new');
    await settle(tester);
    expect(_key('post-web'), findsNothing);
    await _end(tester);
  });

  testWidgets('Pentadbir and Media have the row and the globe; the other roles have neither', (tester) async {
    for (final role in ['admin', 'media', 'treasurer', 'ajk', 'live', 'support']) {
      final cloud = _Cloud(marked: {'poster/o1'}, itemOn: false);
      final h = await _open(tester, cloud, '/content/poster', roles: [role]);
      final may = role == 'admin' || role == 'media';
      expect(_key('web-globe-o1'), may ? findsOneWidget : findsNothing, reason: role);
      h.router.go(_editor);
      await settle(tester);
      expect(_key('post-web'), may ? findsOneWidget : findsNothing, reason: role);
      if (may) {
        await reveal(tester, _key('post-web-off'));
        expect(find.textContaining('selepas Pentadbir menghidupkan'), role == 'media' ? findsOneWidget : findsNothing);
      } else {
        expect(cloud.reads, 0, reason: role);
      }
      expect(cloud.itemReads, 0, reason: 'only the WEB API page reads the items');
      await _end(tester);
    }
  });

  testWidgets('an older cloud: greyed with the reason, nothing selected, the post still saves', (tester) async {
    final cloud = _Cloud(hebahan: false);
    final h = await _open(tester, cloud, _editor);
    final sent = _watchPosts(h);
    await reveal(tester, _key('post-web'));
    expect(_enabled(tester), isFalse);
    expect(_selected(tester), isEmpty);
    expect(find.textContaining('belum menyokong'), findsOneWidget);
    await _tap(tester, _save);
    expect(sent, hasLength(1));
    expect(cloud.puts, isEmpty);
    await _end(tester);
  });

  testWidgets('offline: greyed, with another try; the list shows no globe', (tester) async {
    final cloud = _Cloud(marked: {'poster/o1'});
    final h = await _open(tester, cloud, _editor, door: cloud.door(reachable: false));
    await reveal(tester, _key('post-web'));
    expect(_enabled(tester), isFalse);
    expect(_selected(tester), isEmpty);
    expect(_key('post-web-retry'), findsOneWidget);
    h.router.go('/content/poster');
    await settle(tester);
    expect(_key('web-globe-o1'), findsNothing);
    await _end(tester);
  });

  testWidgets('the list asks quietly and marks the marked', (tester) async {
    await _open(tester, _Cloud(marked: {'poster/o1'}), '/content/poster');
    expect(_key('web-globe-o1'), findsOneWidget);
    expect(_key('web-globe-o2'), findsNothing);
    await _end(tester);
  });

  testWidgets('WEB API: Hebahan surau with its count, only from a cloud that lists it', (tester) async {
    await _open(tester, _Cloud(marked: {'poster/o1', 'poster/o2'}), '/laman-web');
    expect(find.text('Hebahan surau'), findsOneWidget);
    expect(find.text('Awam, 2 hebahan semasa dan akan datang'), findsOneWidget);
    expect(_key('web-copy-api-hebahan'), findsOneWidget);
    expect(_key('web-copy-embed-hebahan'), findsOneWidget);
    await _tap(tester, _key('web-open-hebahan'));
    expect(tester.widget<SelectableText>(_key('web-embed-text')).data, contains('height="520"'));
    await _end(tester);

    await _open(tester, _Cloud(hebahan: false), '/laman-web');
    expect(find.text('Hebahan surau'), findsNothing);
    await _end(tester);
  });

  testWidgets('the mark carries the post as it was saved; Tidak carries none', (tester) async {
    final cloud = _Cloud();
    final h = await _open(tester, cloud, _editor);
    final sent = _watchPosts(h);
    await _tap(tester, _key('post-web-yes'));
    await _tap(tester, _save);
    expect(cloud.expects.single, sent.single);
    h.router.go(_editor);
    await settle(tester);
    await _tap(tester, _key('post-web-no'));
    await _tap(tester, _save);
    expect(cloud.puts.last, 'poster/o1 false');
    expect(cloud.expects.last, isNull);
    await _end(tester);
  });

  testWidgets('what the cloud compares is exactly what was saved, for every kind, with and without the optional fields', (
    tester,
  ) async {
    const adjusted = {
      'asset': fixtureAssetPoster,
      'crop': {'x': 0.1, 'y': 0.1, 'w': 0.8, 'h': 0.8},
    };
    final posts = <(String, Map<String, Object?>)>[
      ('poster', {'title': 'Poster Contoh', 'assetId': fixtureAssetPoster, 'days': ['umum'], 'order': 1}),
      (
        'poster',
        {
          'title': 'Poster Contoh', 'assetId': adjusted, 'stretch': false, 'days': ['jumaat'], //
          'from': '2026-11-01', 'to': '2026-12-30', 'order': 2,
        },
      ),
      ('programKhas', {'title': 'Program Contoh', 'at': '2026-11-20T20:30', 'showFrom': '2026-11-10', 'showTo': '2026-11-20', 'status': 'aktif'}),
      (
        'programKhas',
        {
          'title': 'Program Contoh', 'at': '2026-11-20T20:30', 'showFrom': '2026-11-10', 'showTo': '2026-11-20', //
          'status': 'aktif', 'note': 'Jamuan disediakan', 'assetId': fixtureAssetPoster,
        },
      ),
      ('pengumuman', {'title': 'Hebahan Contoh', 'body': 'Isi', 'from': '2026-11-01', 'to': '2026-12-30', 'priority': 1}),
      (
        'pengumuman',
        {
          'title': 'Hebahan Contoh', 'body': 'Isi', 'from': '2026-11-01', 'to': '2026-12-30', 'priority': 2, //
          'pictureAssetId': adjusted,
        },
      ),
    ];
    for (final (kind, post) in posts) {
      final cloud = _Cloud();
      final h = await _open(tester, cloud, '/content');
      h.content[kind] = [
        {'id': 'x1', 'updatedAt': '2026-11-03T09:00:00.000Z', 'updatedBy': 'user:u1', ...post},
      ];
      Object? saved;
      h.handlers['PUT /api/content/$kind/x1'] = (r) async {
        saved = jsonDecode(r.body);
        return _j(200, {'ok': true});
      };
      h.router.go('/content/$kind/x1');
      await settle(tester);
      await _tap(tester, _key('post-web-yes'));
      await _tap(tester, _save);
      expect(saved, post, reason: 'no stamp and nothing of the mark: $kind');
      expect(cloud.expects.single, saved, reason: kind);
      await _end(tester);
    }
  });

  testWidgets('the cloud holds an older version: nothing goes public until it has the saved one', (tester) async {
    final cloud = _Cloud()..held['poster/o1'] = {'title': 'lama'};
    final h = await _open(tester, cloud, _editor);
    final sent = _watchPosts(h);
    await _tap(tester, _key('post-web-yes'));
    await _tap(tester, _save);
    await tester.pump(const Duration(seconds: 5));
    await settle(tester);
    expect(cloud.marked, isEmpty);
    cloud.held['poster/o1'] = sent.single;
    await tester.pump(const Duration(seconds: 5));
    await settle(tester);
    expect(cloud.marked, {'poster/o1'});
    expect(_key('web-globe-o1'), findsOneWidget);
    await _end(tester);
  });

  testWidgets('a Ya still tried shows as Ya; saving again sends the new version, and Tidak ends it', (tester) async {
    final cloud = _Cloud()..held['poster/o1'] = {'title': 'lama'};
    final h = await _open(tester, cloud, _editor);
    _watchPosts(h);
    await _tap(tester, _key('post-web-yes'));
    await _tap(tester, _save);

    h.router.go(_editor);
    await settle(tester);
    await reveal(tester, _key('post-web'));
    expect(_selected(tester), {true});
    expect(_key('post-web-waiting'), findsOneWidget);
    await tester.enterText(_key('field-title'), 'Tajuk baharu');
    await _tap(tester, _save);
    expect(cloud.puts, ['poster/o1 true', 'poster/o1 true']);
    expect((cloud.expects.last! as Map)['title'], 'Tajuk baharu');

    h.router.go(_editor);
    await settle(tester);
    await _tap(tester, _key('post-web-no'));
    await _tap(tester, _save);
    expect(cloud.puts.last, 'poster/o1 false');
    cloud.held.clear();
    final count = cloud.puts.length;
    await tester.pump(const Duration(minutes: 4));
    expect(cloud.puts, hasLength(count), reason: 'the Ya is not tried any more');
    expect(cloud.marked, isEmpty);
    await _end(tester);
  });

  testWidgets('Tidak: off the website first, then the post; a failed one still saves and says so', (tester) async {
    for (final fails in [false, true]) {
      final cloud = _Cloud(marked: {'poster/o1'});
      if (fails) cloud.refuse.add(_no(429, 'too_many_changes'));
      final h = await _open(tester, cloud, _editor);
      var saved = 0;
      h.handlers['PUT /api/content/poster/o1'] = (r) async {
        saved++;
        expect(cloud.puts, ['poster/o1 false']);
        return _j(200, {'ok': true});
      };
      await _tap(tester, _key('post-web-no'));
      await _tap(tester, _save);
      expect(saved, 1);
      expect(find.textContaining('masih dipaparkan di laman web'), fails ? findsOneWidget : findsNothing);
      await _end(tester);
    }
  });

  testWidgets('a lost answer: the marks are read once, and what they say is what is told', (tester) async {
    Future<_Cloud> save(void Function(_Cloud) set, {bool lost = false}) async {
      final cloud = _Cloud();
      final h = await _open(tester, cloud, _editor);
      _watchPosts(h);
      await _tap(tester, _key('post-web-yes'));
      set(cloud);
      cloud.reads = 0;
      await _tap(tester, _save);
      expect(cloud.puts, hasLength(1));
      expect(cloud.reads, lost ? 2 : 1, reason: 'the client itself asks a lost read once more');
      return cloud;
    }

    await save((c) => c.lose = 1);
    expect(find.textContaining('Disimpan, tetapi'), findsNothing);
    expect(_key('web-globe-o1'), findsOneWidget);
    await _end(tester);

    // nothing arrived: said as still on its way, and tried again
    await save((c) => c.away = 1);
    expect(find.textContaining('masih dihantar'), findsOneWidget);
    await _end(tester);

    await save((c) => c.refuse.add(_j(500, {'errors': ['x']})));
    expect(find.textContaining('belum dipaparkan di laman web'), findsOneWidget);
    await _end(tester);

    await save((c) {
      c.lose = 1;
      c.failReads = 2;
    }, lost: true);
    expect(find.textContaining('masih dihantar'), findsOneWidget);
    expect(find.textContaining('belum dipaparkan'), findsNothing);
    await _end(tester);
  });

  testWidgets('a choice whose marks are not known any more at Simpan is never silent', (tester) async {
    for (final show in [true, false]) {
      final cloud = _Cloud(marked: {if (!show) 'poster/o1'});
      final h = await _open(tester, cloud, _editor);
      final sent = _watchPosts(h);
      await _tap(tester, _key(show ? 'post-web-yes' : 'post-web-no'));
      cloud.failReads = 2;
      await h.container.read(postMarksProvider.notifier).load();
      await settle(tester);
      await _tap(tester, _save);
      expect(sent, hasLength(1));
      expect(cloud.puts, isEmpty);
      expect(find.textContaining(show ? 'belum dipaparkan di laman web' : 'masih dipaparkan di laman web'), findsOneWidget);
      await _end(tester);
    }
  });

  testWidgets('a sleeping surau: greyed with the reason', (tester) async {
    await _open(tester, _Cloud(marked: {'poster/o1'})..asleep = true, _editor);
    await reveal(tester, _key('post-web-reason'));
    expect(_enabled(tester), isFalse);
    expect(find.textContaining('mengikut Box utama lain'), findsOneWidget);
    await _end(tester);
  });

  testWidgets('the website has not taken the latest change: said in the row', (tester) async {
    for (final state in ['live', 'waiting', 'off', 'failed']) {
      await _open(tester, _Cloud()..state = state, _editor);
      await reveal(tester, _key('post-web'));
      expect(_key('post-web-late'), state == 'failed' ? findsOneWidget : findsNothing, reason: state);
      await _end(tester);
    }
  });

  testWidgets('a waiting picture is looked at once more; a failed one gets a warning globe', (tester) async {
    final cloud = _Cloud()..picture = 'waiting';
    final h = await _open(tester, cloud, _editor);
    _watchPosts(h);
    await _tap(tester, _key('post-web-yes'));
    await _tap(tester, _save);
    expect(_key('web-globe-o1'), findsOneWidget);
    final reads = cloud.reads;
    cloud.picture = 'failed';
    await tester.pump(const Duration(seconds: 60));
    expect(cloud.reads, reads);
    await tester.pump(const Duration(seconds: 11));
    await settle(tester);
    expect(cloud.reads, reads + 1);
    expect(_key('web-globe-o1'), findsNothing);
    expect(tester.widget<Icon>(_key('web-globe-failed-o1')).semanticLabel, contains('Gambar ini tidak dapat'));
    await tester.pump(const Duration(minutes: 5));
    expect(cloud.reads, reads + 1);
    await _end(tester);
  });

  testWidgets('deleting a marked post: off the website first; a failure is told and it is deleted all the same', (tester) async {
    for (final inEditor in [true, false]) {
      for (final code in ['', 'surau_asleep', 'unknown']) {
        final cloud = _Cloud(marked: {'poster/o1'});
        final h = await _open(tester, cloud, inEditor ? _editor : '/content/poster');
        if (code == 'surau_asleep') cloud.refuse.add(_no(409, code));
        if (code == 'unknown') {
          cloud
            ..lose = 1
            ..failReads = 2;
        }
        var deleted = 0;
        h.handlers['DELETE /api/content/poster/o1'] = (r) async {
          deleted++;
          expect(cloud.puts, ['poster/o1 false']);
          return _j(200, {'ok': true});
        };
        await _tap(tester, inEditor ? find.text('Padam') : _key('delete-o1'));
        await tester.tap(find.text('Padam').last);
        await settle(tester);
        await settle(tester);
        expect(deleted, 1, reason: '$inEditor $code');
        expect(find.textContaining('masih dipaparkan di laman web sehingga'), code == 'surau_asleep' ? findsOneWidget : findsNothing);
        expect(find.textContaining('masih dalam proses dikeluarkan'), code == 'unknown' ? findsOneWidget : findsNothing);
        if (code == 'unknown') {
          await tester.pump(const Duration(seconds: 5));
          await settle(tester);
          expect(find.textContaining('sudah tidak dipaparkan di laman web'), findsOneWidget);
        }
        await _end(tester);
      }
    }
  });

  testWidgets('deleting a post that is not marked asks the cloud nothing', (tester) async {
    final cloud = _Cloud(marked: {'poster/o2'});
    final h = await _open(tester, cloud, '/content/poster');
    h.handlers['DELETE /api/content/poster/o1'] = (r) async => _j(200, {'ok': true});
    await _tap(tester, _key('delete-o1'));
    await tester.tap(find.text('Padam').last);
    await settle(tester);
    expect(cloud.puts, isEmpty);
    await _end(tester);
  });

  testWidgets('the PIN is kept for 5 minutes after its last use', (tester) async {
    final cloud = _Cloud()..pin = '246810';
    final live = _Live(cloud);
    await live.marks.load();
    Future<String?> put(bool show, [String? pin]) => live.marks.send(live.marks.begin('poster', 'o1', show), pin: pin);
    expect(await put(true), 'pin_required');
    expect(await put(true, '246810'), isNull);
    await tester.pump(const Duration(minutes: 4));
    expect(await put(false), isNull);
    await tester.pump(const Duration(minutes: 4));
    expect(await put(true), isNull);
    await tester.pump(const Duration(minutes: 5, seconds: 1));
    expect(await put(false), 'pin_required');
    await live.end(tester);
  });

  testWidgets('401 with a cloud session: renewed, the new token is used, for reading and for the mark', (tester) async {
    final cloud = _Cloud()..tokens = {'t2'};
    var n = 1;
    final live = _Live(cloud, onExpired: () => _cloudSession('t${++n}'));
    await live.marks.load();
    expect(live.state.known, isTrue);
    expect(live.renewals, 1);
    cloud.tokens = {'t3'};
    expect(await live.marks.send(live.marks.begin('poster', 'o1', true)), isNull);
    expect(cloud.marked, {'poster/o1'});
    expect(live.renewals, 2);
    await live.end(tester);
  });

  testWidgets('401 with the door\'s own session (on the surau network): the door signs in anew', (tester) async {
    final cloud = _Cloud()..tokens = {'own-1'};
    var unlocks = 0;
    final h = await _open(tester, cloud, _editor, doors: () => cloud.door(sessionToken: () => 'own-${++unlocks}'));
    _watchPosts(h);
    await _tap(tester, _key('post-web-yes'));
    cloud.tokens = {'own-2'};
    await _tap(tester, _save);
    expect(cloud.marked, {'poster/o1'});
    expect(unlocks, 2);
    expect(find.textContaining('Disimpan, tetapi'), findsNothing);
    await _end(tester);
  });

  testWidgets('a cloud that refuses every session: it ends, and says why', (tester) async {
    final cloud = _Cloud()..tokens = {};
    var n = 1;
    final live = _Live(cloud, onExpired: () => _cloudSession('t${++n}'));
    await live.marks.load();
    expect(live.state.phase, PublicPhase.offline);
    expect(live.renewals, 1);
    expect(await live.marks.send(live.marks.begin('poster', 'o1', true)), 'session');
    expect(live.renewals, lessThan(4));
    await live.end(tester);
  });

  testWidgets('a renewed session of the same person carries the retry over', (tester) async {
    final cloud = _Cloud()..refuse.add(_no(404, 'not_synced'));
    final live = _Live(cloud);
    await live.marks.load();
    final job = live.marks.begin('poster', 'o1', true);
    expect(await live.marks.send(job), 'not_synced');
    String? end = 'running';
    unawaited(live.marks.retry(job).then((v) => end = v));
    await tester.pump(const Duration(seconds: 2));
    cloud.tokens = {'t2'};
    live.signIn(_cloudSession('t2'));
    expect(live.state.isWaiting('poster', 'o1'), isTrue);
    await tester.pump(const Duration(seconds: 3));
    await tester.pump();
    expect(end, isNull);
    expect(cloud.marked, {'poster/o1'});
    await live.end(tester);
  });

  testWidgets('another person, or none: the retry ends and is told, nothing is sent for them', (tester) async {
    for (final next in [null, _cloudSession('t2', user: const SessionUser(id: 'u2', name: 'Media Contoh', roles: ['media']))]) {
      final cloud = _Cloud()..refuse.add(_no(404, 'not_synced'));
      final live = _Live(cloud);
      await live.marks.load();
      final job = live.marks.begin('poster', 'o1', true);
      await live.marks.send(job);
      String? end = 'running';
      unawaited(live.marks.retry(job).then((v) => end = v));
      next == null ? live.h.container.read(sessionProvider.notifier).clear() : live.signIn(next);
      expect(live.state.isWaiting('poster', 'o1'), isFalse);
      await tester.pump(const Duration(seconds: 5));
      await tester.pump();
      expect(end, 'session');
      expect(cloud.puts, hasLength(1));
      expect(cloud.marked, isEmpty);
      await live.end(tester);
    }
  });

  testWidgets('a retry ended by a session change is said on the screen', (tester) async {
    final cloud = _Cloud()..refuse.add(_no(404, 'not_synced'));
    final h = await _open(tester, cloud, _editor);
    _watchPosts(h);
    await _tap(tester, _key('post-web-yes'));
    await _tap(tester, _save);
    h.container
        .read(sessionProvider.notifier)
        .set(const SessionDto(token: 'x', expiresAt: '', user: SessionUser(id: 'u9', name: 'Media Contoh', roles: ['media'])));
    await tester.pump(const Duration(seconds: 5));
    await settle(tester);
    expect(find.textContaining('Sesi awan MAXCOM tamat sebelum ia selesai'), findsOneWidget);
    expect(cloud.puts, hasLength(1));
    await _end(tester);
  });

  testWidgets('a load from before a session change is dropped; the row asks again', (tester) async {
    final cloud = _Cloud(marked: {'poster/o1'});
    final late = Completer<void>();
    cloud.holdReads.addAll([late]);
    final live = _Live(cloud);
    final first = live.marks.load();
    await tester.pump();
    live.signIn(_cloudSession('t2', user: const SessionUser(id: 'u2', name: 'Media Contoh', roles: ['media'])));
    late.complete();
    await first;
    expect(live.state.phase, isNull);
    await live.end(tester);

    final slow = Completer<void>();
    final other = _Cloud(marked: {'poster/o1'})..holdReads.addAll([slow, slow]); // the list and the row
    final h = await _open(tester, other, _editor, doors: other.door);
    await reveal(tester, _key('post-web'));
    expect(_selected(tester), isEmpty);
    other.marked.clear();
    h.container.invalidate(postMarksDoorProvider);
    await settle(tester);
    slow.complete();
    await settle(tester);
    await settle(tester);
    expect(other.reads, greaterThan(1));
    expect(_selected(tester), {false}, reason: 'the new answer, not the dropped one');
    await _end(tester);
  });

  testWidgets('a mark that is done makes an older load void', (tester) async {
    final cloud = _Cloud();
    final live = _Live(cloud);
    await live.marks.load();
    final late = Completer<void>();
    cloud.holdReads.add(late);
    final load = live.marks.load(quiet: true);
    await tester.pump();
    expect(await live.marks.send(live.marks.begin('poster', 'o1', true)), isNull);
    late.complete();
    await load;
    expect(live.state.isMarked('poster', 'o1'), isTrue);
    await live.end(tester);
  });

  testWidgets('the calls of one post go one after the other; a later Tidak wins over a Ya on its way', (tester) async {
    final cloud = _Cloud();
    final live = _Live(cloud);
    await live.marks.load();
    final late = Completer<void>();
    cloud.holdPuts.add(late);
    final yes = live.marks.send(live.marks.begin('poster', 'o1', true));
    await tester.pump();
    final skipped = live.marks.send(live.marks.begin('poster', 'o1', true));
    final no = live.marks.send(live.marks.begin('poster', 'o1', false));
    final other = live.marks.send(live.marks.begin('poster', 'o2', true));
    expect(await other, isNull, reason: 'another post does not wait');
    expect(cloud.puts, ['poster/o1 true', 'poster/o2 true']);
    late.complete();
    expect(await yes, isNull);
    expect(await skipped, PostMarksController.replaced);
    expect(await no, isNull);
    expect(cloud.puts, ['poster/o1 true', 'poster/o2 true', 'poster/o1 false']);
    expect(cloud.marked, {'poster/o2'});
    expect(live.state.isMarked('poster', 'o1'), isFalse);

    // the same while a retry is on its way
    cloud.refuse.add(_no(404, 'not_synced'));
    final job = live.marks.begin('poster', 'o1', true);
    expect(await live.marks.send(job), 'not_synced');
    final slow = Completer<void>();
    cloud.holdPuts.add(slow);
    String? end = 'running';
    unawaited(live.marks.retry(job).then((v) => end = v));
    await tester.pump(const Duration(seconds: 5));
    final last = live.marks.send(live.marks.begin('poster', 'o1', false));
    slow.complete();
    expect(await last, isNull);
    await tester.pump();
    expect(end, PostMarksController.replaced);
    expect(cloud.marked, {'poster/o2'});
    await tester.pump(const Duration(minutes: 4));
    expect(cloud.marked, {'poster/o2'});
    await live.end(tester);
  });

  testWidgets('a Ya on its way: Tidak from a new editor goes out and wins', (tester) async {
    for (final slowPost in [false, true]) {
      final cloud = _Cloud();
      final h = await _open(tester, cloud, _editor);
      final late = Completer<void>();
      // slow is either the mark at the cloud, or the post itself just before it
      if (!slowPost) cloud.holdPuts.add(late);
      var posts = 0;
      h.handlers['PUT /api/content/poster/o1'] = (r) async {
        if (slowPost && ++posts == 1) await late.future;
        return _j(200, {'ok': true});
      };
      await _tap(tester, _key('post-web-yes'));
      await _tap(tester, _save);
      h.router.go('/content/poster');
      await settle(tester);
      h.router.go(_editor);
      await settle(tester);
      await reveal(tester, _key('post-web'));
      expect(_selected(tester), {true}, reason: 'what was asked for last');
      await _tap(tester, _key('post-web-no'));
      await _tap(tester, _save);
      late.complete();
      await settle(tester);
      await settle(tester);
      expect(cloud.puts.last, 'poster/o1 false');
      expect(cloud.marked, isEmpty);
      await _end(tester);
      expect(cloud.marked, isEmpty);
    }
  });

  testWidgets('a Ya on its way: deleting from the list or the editor takes it off', (tester) async {
    for (final inEditor in [true, false]) {
      final cloud = _Cloud();
      final h = await _open(tester, cloud, _editor);
      _watchPosts(h);
      h.handlers['DELETE /api/content/poster/o1'] = (r) async => _j(200, {'ok': true});
      final late = Completer<void>();
      cloud.holdPuts.add(late);
      await _tap(tester, _key('post-web-yes'));
      await _tap(tester, _save);
      h.router.go('/content/poster');
      await settle(tester);
      if (inEditor) {
        h.router.go(_editor);
        await settle(tester);
      }
      await _tap(tester, inEditor ? find.text('Padam') : _key('delete-o1'));
      await tester.tap(find.text('Padam').last);
      await settle(tester);
      late.complete();
      await settle(tester);
      await settle(tester);
      expect(cloud.puts, ['poster/o1 true', 'poster/o1 false'], reason: '$inEditor');
      expect(cloud.marked, isEmpty);
      await _end(tester);
    }
  });

  testWidgets('a Ya on its way: saving again sends the new version', (tester) async {
    final cloud = _Cloud()..held['poster/o1'] = {'title': 'lama'};
    final h = await _open(tester, cloud, _editor);
    _watchPosts(h);
    final late = Completer<void>();
    cloud.holdPuts.add(late);
    await _tap(tester, _key('post-web-yes'));
    await _tap(tester, _save);
    h.router.go('/content/poster');
    await settle(tester);
    h.router.go(_editor);
    await settle(tester);
    await reveal(tester, _key('field-title'));
    await tester.enterText(_key('field-title'), 'Tajuk baharu');
    await _tap(tester, _save);
    late.complete();
    await settle(tester);
    await settle(tester);
    expect(cloud.puts, ['poster/o1 true', 'poster/o1 true']);
    expect((cloud.expects.last! as Map)['title'], 'Tajuk baharu');
    await _end(tester);
  });

  testWidgets('a choice is pending from the start to its end, and nothing stays pending after any end', (tester) async {
    final cloud = _Cloud();
    final live = _Live(cloud);
    await live.marks.load();
    bool pending() => live.state.isWaiting('poster', 'o1');
    Future<String?> run(bool show, void Function() set) async {
      set();
      final late = Completer<void>();
      cloud.holdPuts.add(late);
      final end = live.marks.send(live.marks.begin('poster', 'o1', show));
      await tester.pump();
      expect(pending(), isTrue);
      expect(live.state.wants('poster', 'o1'), show);
      late.complete();
      return end;
    }

    expect(await run(true, () {}), isNull);
    expect(pending(), isFalse);
    expect(await run(false, () {}), isNull);
    expect(pending(), isFalse);
    expect(await run(true, () => cloud.refuse.add(_no(409, 'too_many_posts'))), 'too_many_posts');
    expect(pending(), isFalse);
    expect(await run(true, () => cloud.refuse.add(_j(500, {'errors': ['x']}))), 'failed');
    expect(pending(), isFalse);
    expect(
      await run(true, () {
        cloud
          ..refuse.add(http.Response('not json', 200))
          ..failReads = 2;
      }),
      'unknown',
    );
    expect(pending(), isTrue, reason: 'still to be tried');
    live.marks.drop(live.marks.begin('poster', 'o1', false));
    expect(pending(), isTrue);
    expect(await run(false, () {}), isNull);
    expect(pending(), isFalse);

    // replaced
    final slow = Completer<void>();
    cloud.holdPuts.add(slow);
    final first = live.marks.send(live.marks.begin('poster', 'o1', true));
    await tester.pump();
    final second = live.marks.send(live.marks.begin('poster', 'o1', true));
    final third = live.marks.send(live.marks.begin('poster', 'o1', false));
    expect(live.state.wants('poster', 'o1'), isFalse);
    slow.complete();
    await Future.wait([first, second, third]);
    expect(await second, PostMarksController.replaced);
    expect(pending(), isFalse);

    // the session changes under the call; coming back shows nothing pending
    final held = Completer<void>();
    cloud
      ..holdPuts.add(held)
      ..refuse.add(_j(401, {'errors': ['x']}));
    final sent = live.marks.send(live.marks.begin('poster', 'o1', true));
    await tester.pump();
    live.signIn(_cloudSession('t2', user: _media));
    expect(pending(), isFalse);
    held.complete();
    expect(await sent, 'session');
    live.signIn(_cloudSession('t3'));
    expect(pending(), isFalse);
    await live.end(tester);
  });

  testWidgets('not_synced after a PIN: the first retry has the PIN', (tester) async {
    final cloud = _Cloud()
      ..pin = '246810'
      ..held['poster/o1'] = {'title': 'lama'};
    final live = _Live(cloud);
    await live.marks.load();
    final job = live.marks.begin('poster', 'o1', true, expect: {'title': 'baharu'});
    expect(await live.marks.send(job, pin: '246810'), 'not_synced');
    cloud.held['poster/o1'] = {'title': 'baharu'};
    String? end = 'running';
    unawaited(live.marks.retry(job).then((v) => end = v));
    await tester.pump(const Duration(seconds: 5));
    await tester.pump();
    expect(end, isNull);
    expect(cloud.marked, {'poster/o1'});
    await live.end(tester);
  });

  testWidgets('the kept PIN is for its own person, and gone when the session ends', (tester) async {
    for (final ends in [true, false]) {
      final cloud = _Cloud()..pin = '246810';
      final live = _Live(cloud);
      await live.marks.load();
      expect(await live.marks.send(live.marks.begin('poster', 'o1', true), pin: '246810'), isNull);
      // nothing watches the marks here
      if (ends) {
        live.h.container.read(sessionProvider.notifier).clear();
        live.signIn(_cloudSession('t2'));
      } else {
        live.signIn(_cloudSession('t2', user: _media));
      }
      expect(await live.marks.send(live.marks.begin('poster', 'o1', false)), 'pin_required', reason: 'ended: $ends');
      expect(cloud.pins.last, isNull);
      await live.end(tester);
    }
  });

  testWidgets('a PIN typed for a sign-in that ends under another person is not kept', (tester) async {
    final cloud = _Cloud()..pin = '246810';
    final unlock = Completer<void>();
    final live = _Live(
      cloud,
      door: () => KuliahCloudDoor(
        session: () => null,
        clientFor: (base) async => BoxClient(base, MockClient(cloud.handle)),
        linked: () async => true,
        appLockOn: () => false,
        pin: () => null,
        unlockCloud: (_) async {
          await unlock.future;
          return _cloudSession('own');
        },
        wake: () async {},
        delay: (_) async {},
      ),
    );
    final done = live.marks.signIn('246810');
    await tester.pump();
    live.signIn(_cloudSession('t2', user: _media));
    unlock.complete();
    await done;
    expect(await live.marks.send(live.marks.begin('poster', 'o1', true)), 'pin_required');
    expect(cloud.pins.last, isNull);
    await live.end(tester);
  });

  testWidgets('deleting while the marks are not known: told, unless nothing can be public', (tester) async {
    Future<void> check(String why, _Cloud cloud, bool told, {KuliahCloudDoor? door, bool itemOffBefore = false}) async {
      final h = await _open(tester, cloud, itemOffBefore ? _editor : '/content/poster', door: door);
      if (itemOffBefore) {
        cloud.failReads = 2;
        await h.container.read(postMarksProvider.notifier).load();
        h.router.go('/content/poster');
        await settle(tester);
      }
      expect(h.container.read(postMarksProvider).known, isFalse, reason: why);
      var deleted = 0;
      h.handlers['DELETE /api/content/poster/o1'] = (r) async {
        deleted++;
        return _j(200, {'ok': true});
      };
      await _tap(tester, _key('delete-o1'));
      await tester.tap(find.text('Padam').last);
      await settle(tester);
      await settle(tester);
      expect(deleted, 1, reason: why);
      expect(cloud.puts, isEmpty, reason: why);
      expect(find.textContaining('tidak pasti sama ada ia sudah hilang'), told ? findsOneWidget : findsNothing, reason: why);
      await _end(tester);
    }

    final linked = _Cloud();
    await check('linked, not asked', linked, true, door: linked.door(reachable: false));
    final alone = _Cloud();
    await check('no cloud link', alone, false, door: alone.door(reachable: false, linkedNow: false));
    await check('item known to be off', _Cloud(itemOn: false), false, itemOffBefore: true);
    await check('item known to be on', _Cloud(), true, itemOffBefore: true);
  });

  testWidgets('Tidak was sent and the save fails: both are told', (tester) async {
    for (final (set, words) in <(void Function(_Cloud), String)>[
      ((_) {}, 'sudah tidak dipaparkan di laman web'),
      ((c) => c.refuse.add(_no(409, 'surau_asleep')), 'masih dipaparkan di laman web'),
    ]) {
      final cloud = _Cloud(marked: {'poster/o1'});
      set(cloud);
      final h = await _open(tester, cloud, _editor);
      _watchPosts(h, status: 400);
      await _tap(tester, _key('post-web-no'));
      await _tap(tester, _save);
      expect(h.location, _editor);
      expect(cloud.puts, ['poster/o1 false']);
      expect(find.textContaining(words), findsOneWidget);
      expect(find.textContaining('Disimpan'), findsNothing);
      await _end(tester);
    }
  });

  testWidgets('WEB API: a renewed cloud session is used at once; a cloud that refuses them all ends it', (tester) async {
    for (final works in [true, false]) {
      final cloud = _Cloud()..tokens = {if (works) 't2'};
      var n = 1;
      final live = _Live(cloud, onExpired: () => _cloudSession('t${++n}'));
      live.h.handlers['GET /api/public-items'] = cloud.handle;
      final sub = live.h.container.listen(publicItemsProvider, (_, _) {});
      for (var i = 0; i < 30; i++) {
        await tester.pump(const Duration(milliseconds: 10));
      }
      expect(sub.read().phase, works ? PublicPhase.ready : PublicPhase.offline);
      expect(live.renewals, 1);
      await live.end(tester);
    }
  });

  test('the limit of changes reads right for items and posts', () {
    expect(SMs().webTooManyChanges, isNot(contains('maklumat')));
    expect(SEn().webTooManyChanges, isNot(contains('items')));
    expect(SAr().webTooManyChanges, isNot(contains('المعلومات')));
  });

  testWidgets('Tidak or Padam while the session changes: saved with the session of now, or told', (tester) async {
    for (final delete in [false, true]) {
      for (final how in ['renewed', 'refused', 'other', 'other, left']) {
        final why = '$how, delete: $delete';
        final cloud = _Cloud(marked: {'poster/o1'});
        final h = await _open(tester, cloud, '/content/poster', more: [_keeper(() => null)]);
        h.container.read(sessionProvider.notifier).set(_cloudSession('t1'));
        await settle(tester);
        final tokens = <String?>[];
        for (final method in ['PUT', 'DELETE']) {
          h.handlers['$method /api/content/poster/o1'] = (r) async {
            tokens.add(r.headers['authorization']);
            return _j(200, {'ok': true});
          };
        }
        h.router.go(_editor);
        await settle(tester);
        if (!delete) await _tap(tester, _key('post-web-no'));
        final late = Completer<void>();
        cloud.holdPuts.add(late);
        if (how == 'refused') cloud.refuse.addAll([_j(401, {'errors': ['x']}), _j(401, {'errors': ['x']})]);
        await _tap(tester, delete ? find.text('Padam') : _save);
        if (delete) {
          await tester.tap(find.text('Padam').last);
          await settle(tester);
        }
        expect(cloud.puts, ['poster/o1 false'], reason: why);
        if (how == 'other, left') {
          h.router.go('/content');
          await settle(tester);
        }
        if (how == 'renewed') h.container.read(sessionProvider.notifier).set(_cloudSession('t2'));
        if (how.startsWith('other')) h.container.read(sessionProvider.notifier).set(_cloudSession('t2', user: _media));
        late.complete();
        await settle(tester);
        await settle(tester);
        if (how.startsWith('other')) {
          expect(tokens, isEmpty, reason: 'never saved in the name of another person');
          expect(find.textContaining(delete ? 'tidak dipadam' : 'tidak disimpan'), findsWidgets, reason: why);
        } else {
          expect(tokens, ['Bearer ${how == 'renewed' ? 't2' : 't1'}'], reason: why);
        }
        if (how == 'refused') {
          await tester.pump(const Duration(seconds: 5));
          await settle(tester);
          expect(h.container.read(sessionProvider), isNull, reason: 'renewed only after the post was saved');
        }
        await _end(tester);
      }
    }
  });

  testWidgets('Padam in the list with a session of someone else: not deleted, and told', (tester) async {
    final cloud = _Cloud(marked: {'poster/o1'});
    final h = await _open(tester, cloud, '/content/poster');
    var deleted = 0;
    h.handlers['DELETE /api/content/poster/o1'] = (r) async {
      deleted++;
      return _j(200, {'ok': true});
    };
    final late = Completer<void>();
    cloud.holdPuts.add(late);
    await _tap(tester, _key('delete-o1'));
    await tester.tap(find.text('Padam').last);
    await settle(tester);
    h.container.read(sessionProvider.notifier).set(_cloudSession('t2', user: _media));
    late.complete();
    await settle(tester);
    await settle(tester);
    expect(deleted, 0);
    expect(find.textContaining('tidak dipadam'), findsOneWidget);
    await _end(tester);
  });

  testWidgets('the save fails after the editor was left: it is told', (tester) async {
    final cloud = _Cloud();
    final h = await _open(tester, cloud, _editor);
    final late = Completer<void>();
    h.handlers['PUT /api/content/poster/o1'] = (r) async {
      await late.future;
      return _j(400, {'errors': ['no']});
    };
    await _tap(tester, _key('post-web-yes'));
    await _tap(tester, _save);
    h.router.go('/content');
    await settle(tester);
    late.complete();
    await settle(tester);
    await settle(tester);
    expect(find.textContaining('tidak disimpan'), findsOneWidget);
    expect(cloud.puts, isEmpty);
    expect(h.container.read(postMarksProvider).isWaiting('poster', 'o1'), isFalse);
    await _end(tester);
  });

  testWidgets('a cloud that hangs holds a save or a deletion for 8 seconds at most; the rest goes on and is told', (tester) async {
    for (final what in ['yes', 'no', 'delete', 'list']) {
      final cloud = _Cloud(marked: {if (what != 'yes') 'poster/o1'});
      final h = await _open(tester, cloud, what == 'list' ? '/content/poster' : _editor);
      var stored = 0;
      for (final method in ['PUT', 'DELETE']) {
        h.handlers['$method /api/content/poster/o1'] = (r) async {
          stored++;
          return _j(200, {'ok': true});
        };
      }
      final late = Completer<void>();
      cloud.holdPuts.add(late);
      if (what == 'yes' || what == 'no') {
        await _tap(tester, _key('post-web-$what'));
        await _tap(tester, _save);
      } else {
        await _tap(tester, what == 'list' ? _key('delete-o1') : find.text('Padam'));
        await tester.tap(find.text('Padam').last);
        await settle(tester);
      }
      expect(cloud.puts, hasLength(1), reason: what);
      expect(
        find.textContaining(what == 'yes' ? 'Menghantar pilihan laman web' : 'Mengeluarkan hebahan ini daripada laman web'),
        findsOneWidget,
        reason: what,
      );
      await tester.pump(const Duration(seconds: 6));
      expect(stored, what == 'yes' ? 1 : 0, reason: what);
      if (what != 'list') expect(h.location, _editor);
      await tester.pump(const Duration(seconds: 2, milliseconds: 100));
      await settle(tester);
      expect(stored, 1, reason: what);
      expect(h.location, '/content/poster', reason: what);
      expect(find.textContaining('Biarkan aplikasi ini terbuka'), findsOneWidget, reason: what);
      late.complete();
      await settle(tester);
      await settle(tester);
      expect(cloud.marked, what == 'yes' ? {'poster/o1'} : isEmpty);
      expect(
        find.textContaining(what == 'yes' ? 'sudah ditandakan untuk laman web' : 'sudah tidak dipaparkan di laman web'),
        findsOneWidget,
        reason: what,
      );
      await _end(tester);
    }
  });

  testWidgets('a cloud out of reach is tried again, for Ya and for Tidak', (tester) async {
    for (final show in [true, false]) {
      final cloud = _Cloud(marked: {if (!show) 'poster/o1'});
      final h = await _open(tester, cloud, _editor);
      final sent = _watchPosts(h);
      await _tap(tester, _key(show ? 'post-web-yes' : 'post-web-no'));
      cloud
        ..away = 2
        ..failReads = 2;
      await _tap(tester, _save);
      expect(sent, hasLength(1));
      expect(h.location, '/content/poster');
      for (var i = 0; i < 2; i++) {
        await tester.pump(const Duration(seconds: 5));
        await settle(tester);
      }
      expect(cloud.puts, hasLength(3));
      expect(cloud.marked, show ? {'poster/o1'} : isEmpty);
      await _end(tester);
    }
  });

  group('through the box', () {
    /// Signed in at the box, which carries the calls to [cloud]; this device cannot call the cloud itself.
    KuliahCloudDoor boxDoor(Future<http.Response> Function(http.Request) box, {bool signedIn = true, void Function()? onWake}) {
      final lan = Uri.parse('https://192.0.2.10:8443');
      final client = BoxClient(lan, MockClient(box));
      return KuliahCloudDoor(
          session: () => const SessionDto(token: 'box-token', expiresAt: '', user: _user).issuedBy(lan, SessionDto.viaBox),
          clientFor: (_) async => throw StateError('the cloud is not called from here'),
          linked: () async => true,
          appLockOn: () => false,
          pin: () => null,
          unlockCloud: (_) async => throw const BoxUnreachable('CORS'),
          wake: () async => onWake?.call(),
          boxSession: () => signedIn ? (client: client, token: 'box-token') : null,
          delay: (_) async {},
        )
        ..boxProbe = '/api/public-posts'
        ..inBrowser = true;
    }

    testWidgets('Ya then Tidak at once on a slow way: the last choice wins', (tester) async {
      final cloud = _Cloud(tokens: {'box-token'});
      final live = _Live(cloud, door: () => boxDoor(cloud.handle));
      await live.marks.load();
      expect(live.state.phase, PublicPhase.ready);
      final slow = Completer<void>();
      cloud.holdPuts.add(slow);
      final yes = live.marks.send(live.marks.begin('poster', 'o1', true));
      await tester.pump();
      final no = live.marks.send(live.marks.begin('poster', 'o1', false));
      await tester.pump();
      expect(cloud.puts, ['poster/o1 true']);
      slow.complete();
      await yes;
      expect(await no, isNull);
      expect(cloud.puts, ['poster/o1 true', 'poster/o1 false']);
      expect(cloud.marked, isEmpty);
      await live.end(tester);
    });

    testWidgets('a cloud from before the relay, and a page with no way: greyed with the true reason', (tester) async {
      for (final (door, words) in [
        (boxDoor((_) async => _no(404, 'cloud_old')), 'awan surau ini belum menyokongnya'),
        (boxDoor((_) async => _no(500, 'x'), signedIn: false), 'Peranti ini tidak dapat menghubungi awan MAXCOM terus.'),
        (boxDoor((_) async => _no(403, 'forbidden')), 'Semak peranan anda'),
      ]) {
        await _open(tester, _Cloud(), _editor, door: door);
        await reveal(tester, _key('post-web'));
        expect(_enabled(tester), isFalse);
        expect(find.textContaining(words), findsOneWidget);
        expect(find.textContaining('internet'), findsNothing);
        await _end(tester);
      }
    });

    testWidgets('what the box says about the way: waiting, out of reach, not linked', (tester) async {
      final cloud = _Cloud();
      var wakes = 0;
      final live = _Live(cloud, door: () => boxDoor(cloud.handle, onWake: () => wakes++));
      await live.marks.load();
      for (final (answer, told) in [
        (_no(503, 'waking'), 'waking'),
        (_no(503, 'server_busy'), 'waking'),
        (_no(503, 'offline'), 'offline'),
        (_no(409, 'cloud_not_linked'), 'not_linked'),
      ]) {
        cloud.refuse.add(answer);
        expect(await live.marks.send(live.marks.begin('poster', 'o1', true)), told);
      }
      expect(wakes, 0, reason: 'the box wakes the cloud itself');
      expect(cloud.marked, isEmpty);
      await live.end(tester);
    });
  });

  testWidgets('a sleeping cloud (503) is woken and tried again, for 3 minutes at most', (tester) async {
    final cloud = _Cloud()..refuse.add(http.Response('', 503));
    final h = await _open(tester, cloud, _editor);
    _watchPosts(h);
    await _tap(tester, _key('post-web-yes'));
    await _tap(tester, _save);
    expect(cloud.wakes, 1);
    await tester.pump(const Duration(seconds: 5));
    await settle(tester);
    expect(cloud.marked, {'poster/o1'});
    await _end(tester);

    final asleep = _Cloud()..refuse.addAll([for (var i = 0; i < 60; i++) http.Response('', 503)]);
    final g = await _open(tester, asleep, _editor);
    _watchPosts(g);
    await _tap(tester, _key('post-web-yes'));
    await _tap(tester, _save);
    var told = false;
    for (var i = 0; i < 40; i++) {
      await tester.pump(const Duration(seconds: 5));
      told |= find.textContaining('belum dipaparkan di laman web').evaluate().isNotEmpty;
    }
    expect(told, isTrue);
    final tries = asleep.puts.length;
    expect(tries, lessThan(23));
    await tester.pump(const Duration(minutes: 5));
    expect(asleep.puts, hasLength(tries));
    await _end(tester);
  });

  test('the words exist in the three languages, without dashes or arrows', () {
    final bad = RegExp('[\u2013\u2014\u2192\u2248]');
    List<String> words(dynamic s) => [
      s.webPublicShown(2) as String, s.postWebEdits as String, s.postWebFull as String, s.postWebItemOffAsk as String,
      s.postWebLate as String, s.postWebWaitingRow as String, s.postWebSession as String, s.postWebOpenAgain as String,
      s.postWebUnknown as String, s.postWebDeletedShown as String, s.postWebDeletedUnknown as String,
      s.webTooManyChanges as String, s.postWebWaiting as String, s.postWebWaitingNo as String, s.postWebWaitingDeleted as String,
      s.postWebSending as String, s.postWebRemoving as String, s.postWebOnNow as String, s.postWebOffNow as String,
      s.postWebStillOn as String, s.postWebMaybeOn as String, s.contentSessionChanged as String,
      s.contentNotSaved('Poster', '') as String, s.contentNotDeleted('Poster', '') as String,
    ];
    final ms = words(SMs());
    final en = words(SEn());
    final ar = words(SAr());
    for (final t in [...ms, ...en, ...ar]) {
      expect(bad.hasMatch(t), isFalse, reason: t);
    }
    for (var i = 0; i < ms.length; i++) {
      expect({ms[i], en[i], ar[i]}, hasLength(3));
      expect(ms[i].contains('MAXCOM'), ar[i].contains('MAXCOM'), reason: ms[i]);
      expect(ms[i], isNot(matches(RegExp(r'\bpos\b|\bpost\b'))));
    }
  });

  testWidgets('no overflow: narrow, tablet, large text, Arabic', (tester) async {
    addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
    // The bottom bar of the shell overflows at twice the text size on a narrow phone, with or without this feature.
    final overflows = <String>[];
    final report = FlutterError.onError;
    FlutterError.onError = (details) {
      if (!details.toString().contains('lib/app/shell.dart')) overflows.add('$details');
    };
    addTearDown(() => FlutterError.onError = report);
    for (final lang in AppLang.values) {
      for (final scale in [1.0, 2.0]) {
        for (final size in const [Size(360, 740), Size(412, 915), Size(800, 1280), Size(1133, 744)]) {
          tester.platformDispatcher.textScaleFactorTestValue = scale;
          final cloud = _Cloud(marked: {'poster/o1'}, itemOn: false)..picture = 'failed';
          final h = await _open(tester, cloud, _editor, lang: lang, size: size);
          await reveal(tester, _key('post-web-picture'));
          h.router.go('/content/poster');
          await settle(tester);
          expect(overflows, isEmpty, reason: '$lang $scale $size');
          await _end(tester);
        }
      }
    }
    FlutterError.onError = report;
  });

  for (final lang in [AppLang.ms, AppLang.ar]) {
    testWidgets('golden: the row, ${lang.name}', (tester) async {
      await _open(tester, _Cloud(), _editor, lang: lang);
      for (final size in [GoldenSize.phone, GoldenSize.ipadMiniLandscape]) {
        tester.view.physicalSize = size.size * goldenPixelRatio;
        tester.view.devicePixelRatio = goldenPixelRatio;
        await settle(tester);
        await reveal(tester, _key('post-web'));
        if (_selected(tester).contains(false)) await _tap(tester, _key('post-web-yes'));
        await reveal(tester, _key('post-web'));
        await expectLater(_key('post-web'), matchesGoldenFile('post_web_row_${lang.name}_${size.name}.png'));
      }
      await _end(tester);
    });
  }

  testWidgets('golden: the item Hebahan surau', (tester) async {
    await _open(tester, _Cloud(marked: {'poster/o1', 'poster/o2', 'pengumuman/a1'}), '/laman-web');
    tester.view.physicalSize = GoldenSize.phone.size * goldenPixelRatio;
    tester.view.devicePixelRatio = goldenPixelRatio;
    await settle(tester);
    await reveal(tester, _key('web-copy-embed-hebahan'));
    final card = find.ancestor(of: _key('web-open-hebahan'), matching: find.byType(Card));
    await expectLater(card, matchesGoldenFile('web_api_hebahan_phone.png'));
    await _end(tester);
  });

  testWidgets('a PIN typed for a choice is used again when that send did not get through', (tester) async {
    final cloud = _Cloud()
      ..pin = '246810'
      ..away = 1;
    final live = _Live(cloud);
    await live.marks.load();
    final job = live.marks.begin('poster', 'o1', true);
    expect(await live.marks.send(job, pin: '246810'), 'offline');
    String? end = 'running';
    unawaited(live.marks.retry(job, atOnce: true).then((v) => end = v));
    await tester.pump(const Duration(seconds: 1));
    await tester.pump();
    expect(end, isNull);
    expect(cloud.marked, {'poster/o1'});
    await tester.pump(const Duration(minutes: 5, seconds: 1));
    expect(await live.marks.send(live.marks.begin('poster', 'o1', false)), 'pin_required', reason: 'gone with the job');
    await live.end(tester);
  });

  testWidgets('after a send that may have got through, a refusal is told as unknown', (tester) async {
    for (final refusal in ['pin_required', 'too_many_changes']) {
      final cloud = _Cloud()
        ..away = 1
        ..failReads = 2;
      final live = _Live(cloud);
      await live.marks.load();
      cloud.failReads = 2;
      final job = live.marks.begin('poster', 'o1', true);
      expect(await live.marks.send(job), 'unknown');
      cloud.refuse.add(_no(409, refusal));
      String? end = 'running';
      unawaited(live.marks.retry(job, atOnce: true).then((v) => end = v));
      await tester.pump(const Duration(seconds: 1));
      await tester.pump();
      expect(end, 'unknown', reason: refusal);
      await live.end(tester);
    }
  });

  testWidgets('two refused sessions at once: both wait for the one renewal', (tester) async {
    final cloud = _Cloud()..tokens = {'t1'};
    final live = _Live(cloud, onExpired: () => _cloudSession('t2'));
    await live.marks.load();
    cloud.tokens = {'t2'};
    final both = Future.wait([
      live.marks.send(live.marks.begin('poster', 'o1', true)),
      live.marks.send(live.marks.begin('poster', 'o2', true)),
    ]);
    expect(await both, [null, null]);
    expect(live.renewals, 1);
    await live.end(tester);
  });

  testWidgets('a mark says how long ago it was chosen; changed_since is final and reads the marks again', (tester) async {
    final cloud = _Cloud()..refuse.add(_no(404, 'not_synced'));
    final live = _Live(cloud);
    await live.marks.load();
    final job = live.marks.begin('poster', 'o1', true);
    await live.marks.send(job);
    await tester.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 30)));
    cloud.refuse.add(_no(409, 'changed_since'));
    final reads = cloud.reads;
    expect(await live.marks.send(job), 'changed_since');
    await tester.pump();
    expect(cloud.agos.first, isA<int>());
    expect(cloud.agos.last! as int, greaterThanOrEqualTo(25));
    expect(cloud.reads, greaterThan(reads));
    expect(PostMarksController.triesAgain('changed_since'), isFalse);
    await live.end(tester);
  });

  testWidgets('changed_since after Simpan: told to open the post again', (tester) async {
    final cloud = _Cloud()..refuse.add(_no(409, 'changed_since'));
    final h = await _open(tester, cloud, _editor);
    _watchPosts(h);
    await _tap(tester, _key('post-web-yes'));
    await _tap(tester, _save);
    expect(find.text(SMs().postWebOpenAgain), findsOneWidget);
    await tester.pump(const Duration(seconds: 20));
    expect(cloud.puts, hasLength(1));
    await _end(tester);
  });

  testWidgets('a PIN asked for after the wait: the message opens the PIN sheet and sends again', (tester) async {
    final answer = Completer<void>();
    final cloud = _Cloud()
      ..pin = '246810'
      ..holdPuts.add(answer);
    final h = await _open(tester, cloud, _editor);
    _watchPosts(h);
    await _tap(tester, _key('post-web-yes'));
    await _tap(tester, _save);
    await tester.pump(const Duration(seconds: 9));
    await settle(tester);
    expect(h.location, '/content/poster');
    answer.complete();
    await settle(tester);
    await tester.tap(find.text(SMs().actionContinue));
    await settle(tester);
    await tester.enterText(_key('link-pin-field'), '246810');
    await tester.pump();
    await tester.tap(_key('link-pin-go'));
    await settle(tester);
    expect(cloud.marked, {'poster/o1'});
    expect(_key('link-pin-sheet'), findsNothing);
    expect(find.text(SMs().postWebOnNow), findsOneWidget);
    await _end(tester);
  });

  testWidgets('Tidak not confirmed and the post changed: asked before it is saved', (tester) async {
    final cloud = _Cloud(marked: {'poster/o1'})..refuse.addAll([_no(429, 'too_many_changes'), _no(429, 'too_many_changes')]);
    final h = await _open(tester, cloud, _editor);
    final sent = _watchPosts(h);
    await _tap(tester, _key('post-web-no'));
    await tester.enterText(_key('field-title'), 'Tajuk baharu');
    await _tap(tester, _save);
    expect(find.text(SMs().postWebKeptBody), findsOneWidget);
    await _tap(tester, _key('post-web-back'));
    expect(sent, isEmpty);
    expect(h.location, _editor);
    expect(find.text('Tajuk baharu'), findsOneWidget);
    await _tap(tester, _save);
    await _tap(tester, _key('post-web-save-anyway'));
    expect(sent.single['title'], 'Tajuk baharu');
    expect(h.location, '/content/poster');
    await _end(tester);
  });

  testWidgets('Tidak with no answer in time: Kembali lets the removal go on and tells its result', (tester) async {
    final answer = Completer<void>();
    final cloud = _Cloud(marked: {'poster/o1'})..holdPuts.add(answer);
    final h = await _open(tester, cloud, _editor);
    final sent = _watchPosts(h);
    await _tap(tester, _key('post-web-no'));
    await tester.enterText(_key('field-title'), 'Tajuk baharu');
    await _tap(tester, _save);
    await tester.pump(const Duration(seconds: 9));
    await settle(tester);
    await _tap(tester, _key('post-web-back'));
    answer.complete();
    await settle(tester);
    expect(find.text(SMs().postWebOffNow), findsOneWidget);
    expect(sent, isEmpty);
    expect(cloud.marked, isEmpty);
    await _end(tester);
  });

  testWidgets('the age of a choice follows the wall clock; a Ya older than an hour is not sent by any path', (tester) async {
    final cloud = _Cloud()..pin = '246810';
    final live = _Live(cloud);
    await live.marks.load();
    final old = live.marks.begin('poster', 'o1', true);
    expect(await live.marks.send(old), 'pin_required');
    live.clock = live.clock.add(const Duration(minutes: 10));
    expect(await live.marks.send(old, pin: '000000'), 'wrong_pin');
    expect(cloud.agos.last! as int, greaterThanOrEqualTo(600000), reason: 'the phone slept');
    live.clock = live.clock.add(const Duration(hours: 1));
    final puts = cloud.puts.length;
    expect(await live.marks.send(old, pin: '246810'), 'changed_since');
    String? end = 'running';
    unawaited(live.marks.retry(old, atOnce: true).then((v) => end = v));
    await tester.pump(const Duration(seconds: 1));
    expect(end, 'changed_since');
    expect(cloud.puts, hasLength(puts));
    expect(cloud.marked, isEmpty);

    // a "Tidak" is always sent, with the most the cloud takes
    final off = live.marks.begin('poster', 'o1', false);
    live.clock = live.clock.add(const Duration(hours: 3));
    expect(await live.marks.send(off, pin: '246810'), isNull);
    expect(cloud.agos.last, 3600000);
    // a clock set back does not make the age negative
    final back = live.marks.begin('poster', 'o2', true);
    live.clock = live.clock.subtract(const Duration(days: 1));
    expect(await live.marks.send(back), isNull);
    expect(cloud.agos.last! as int, greaterThanOrEqualTo(0));
    await live.end(tester);
  });

  testWidgets('no try begins once 3 minutes have passed on the wall clock', (tester) async {
    final cloud = _Cloud()..refuse.addAll([for (var i = 0; i < 40; i++) _no(404, 'not_synced')]);
    final live = _Live(cloud);
    await live.marks.load();
    String? end = 'running';
    unawaited(live.marks.retry(live.marks.begin('poster', 'o1', true)).then((v) => end = v));
    await tester.pump(const Duration(seconds: 5));
    await tester.pump();
    expect(cloud.puts, hasLength(1));
    live.clock = live.clock.add(const Duration(minutes: 4));
    await tester.pump(const Duration(seconds: 5));
    await tester.pump();
    expect(cloud.puts, hasLength(1));
    expect(end, 'not_synced');
    await live.end(tester);
  });

  testWidgets('after an unsure send, a refusal for the PIN says cannot tell and still offers the PIN', (tester) async {
    final cloud = _Cloud()..pin = '246810';
    final h = await _open(tester, cloud, _editor);
    _watchPosts(h);
    await _tap(tester, _key('post-web-yes'));
    cloud
      ..away = 1
      ..failReads = 2;
    await _tap(tester, _save);
    await tester.pump(const Duration(seconds: 5));
    await settle(tester);
    expect(find.text(SMs().postWebUnknown), findsOneWidget);
    await tester.tap(find.text(SMs().actionContinue));
    await settle(tester);
    await tester.enterText(_key('link-pin-field'), '246810');
    await tester.pump();
    await tester.tap(_key('link-pin-go'));
    await settle(tester);
    expect(cloud.marked, {'poster/o1'});
    await _end(tester);
  });

  testWidgets('the form left while the website still had the post: nothing is saved, and it is said', (tester) async {
    final answer = Completer<void>();
    final cloud = _Cloud(marked: {'poster/o1'})..holdPuts.add(answer);
    final h = await _open(tester, cloud, _editor);
    final sent = _watchPosts(h);
    await _tap(tester, _key('post-web-no'));
    await tester.enterText(_key('field-title'), 'Tajuk baharu');
    await _tap(tester, _save);
    h.router.go('/content/poster');
    await settle(tester);
    await tester.pump(const Duration(seconds: 9));
    await settle(tester);
    expect(sent, isEmpty);
    expect(find.textContaining(SMs().postWebStillOn), findsOneWidget);
    answer.complete();
    await settle(tester);
    expect(find.text(SMs().postWebOffNow), findsOneWidget);
    expect(sent, isEmpty);
    await _end(tester);
  });

  testWidgets('a mark is waited for longer than the Box waits for the cloud', (tester) async {
    final cloud = _Cloud()..holdPuts.add(Completer<void>());
    final live = _Live(cloud);
    await live.marks.load();
    final done = <String?>[];
    final held = cloud.holdPuts.first;
    unawaited(live.marks.send(live.marks.begin('poster', 'o1', true)).then(done.add));
    await tester.pump(const Duration(seconds: 24));
    expect(done, isEmpty);
    held.complete();
    await settle(tester);
    expect(done, [null]);
    await live.end(tester);
  });

  testWidgets('a session that ends while the question is open saves nothing', (tester) async {
    final cloud = _Cloud(marked: {'poster/o1'})..refuse.add(_no(429, 'too_many_changes'));
    final h = await _open(tester, cloud, _editor);
    final sent = _watchPosts(h);
    await _tap(tester, _key('post-web-no'));
    await tester.enterText(_key('field-title'), 'Tajuk baharu');
    await _tap(tester, _save);
    expect(find.text(SMs().postWebKeptBody), findsOneWidget);
    h.container.read(sessionProvider.notifier).clear();
    await settle(tester);
    expect(find.text(SMs().postWebKeptBody), findsNothing);
    expect(sent, isEmpty);
    expect(find.textContaining(SMs().contentSessionChanged), findsOneWidget);
    await _end(tester);
  });
}

