// The pick screen of the timetable import: the sources this phone has, the limits and the balance, a chosen file,
// a file the phone refuses, the upload with its progress, and the hand-over to the job's screen.

import 'dart:async';
import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:surau_app/box/box_client.dart';
import 'package:surau_app/features/kuliah_import/cloud_door.dart';
import 'package:surau_app/features/kuliah_import/models.dart';
import 'package:surau_app/features/kuliah_import/pick_screen.dart';
import 'package:surau_app/features/kuliah_import/repository.dart';
import 'package:surau_app/features/kuliah_import/picture_prep.dart' show kiPictureMaxBytes;
import 'package:surau_app/features/kuliah_import/timetable_pick.dart';

import '../shell/harness.dart';
import 'flow_fakes.dart';

const String _pick = '/content/kuliah/import';

class _Cloud implements KiCloud {
  _Cloud(this.client);

  @override
  final BoxClient client;
  @override
  final String token = 'cloud-token';
}

/// A repository whose warm goes through the real one over a client that answers [handler]; the rest is the fake.
class _WarmOverWire extends FakeKiRepo {
  _WarmOverWire(Future<http.Response> Function(http.Request) handler)
    : _real = KuliahImportRepository(_Cloud(BoxClient(Uri.parse('https://api.example.test'), MockClient(handler))));

  final KuliahImportRepository _real;

  @override
  Future<void> warm() => _real.warm();
}

Finder _key(String k) => find.byKey(ValueKey(k));

KiPicked _jpeg() => KiPicked(
  name: 'jadual-kuliah-disember.jpg',
  bytes: fixturePosterPng(),
  contentType: 'image/jpeg',
  width: 1600,
  height: 1475,
);

KiPicked _pdf() => KiPicked(
  name: 'jadual-kuliah-disember.pdf',
  bytes: Uint8List(1800000),
  contentType: 'application/pdf',
  width: 0,
  height: 0,
);

/// A pick function that answers [answer] and remembers what it was asked.
({KiPickFn fn, List<KiSource> asked}) _picker(Object? answer) {
  final asked = <KiSource>[];
  return (
    fn: (source) async {
      asked.add(source);
      return answer;
    },
    asked: asked,
  );
}

Future<(ShellHarness, FakeDoor, FakeKiRepo)> _open(
  WidgetTester tester, {
  Object? answer,
  Set<KiSource> sources = const {KiSource.camera, KiSource.gallery, KiSource.pdf},
  FakeKiRepo? repo,
  FakeDoor? door,
  List<String> roles = const ['media'],
  KiPickFn? fn,
}) async {
  final p = _picker(answer);
  final out = await pumpKi(
    tester,
    at: '/content/kuliah',
    roles: roles,
    repo: repo,
    door: door,
    extra: [kuliahPickProvider.overrideWithValue(fn ?? p.fn), kuliahPickSourcesProvider.overrideWithValue(sources)],
  );
  out.$1.router.go(_pick);
  await settle(tester);
  return out;
}

void main() {
  testWidgets('opening the screen starts the reader once, and nothing else is asked of it', (tester) async {
    final (_, _, repo) = await _open(tester);
    expect(repo.warmCalls, 1);
    expect(repo.stateCalls, 1);
  });

  for (final failure in <String, Future<http.Response> Function(http.Request)>{
    'a 404 from an older box': (r) async => http.Response('{"code":"not_found"}', 404, headers: {'content-type': 'application/json'}),
    'a lost connection': (r) async => throw http.ClientException('connection lost'),
  }.entries) {
    testWidgets('a failing warm (${failure.key}) shows nothing and the screen still loads', (tester) async {
      final seen = <String>[];
      final repo = _WarmOverWire((r) async {
        seen.add('${r.method} ${r.url.path}');
        return failure.value(r);
      });
      await _open(tester, repo: repo);
      expect(seen, ['POST /api/kuliah/import/warm']);
      expect(repo.stateCalls, 1);
      expect(find.text('SASARAN IMPORT'), findsOneWidget);
      expect(find.byType(SnackBar), findsNothing);
      expect(tester.takeException(), isNull);
    });
  }

  testWidgets('the screen shows the target, the steps, the three sources, the limits, the balance and the privacy line', (
    tester,
  ) async {
    await _open(tester);
    expect(find.text('SASARAN IMPORT'), findsOneWidget);
    expect(find.text('Kandungan, Kuliah'), findsOneWidget);
    expect(_key('kimp-steps-0'), findsOneWidget);
    expect(find.text('1. Pilih fail'), findsOneWidget);
    expect(find.text('Baca jadual secara automatik'), findsOneWidget);
    expect(_key('kimp-pick-camera'), findsOneWidget);
    expect(_key('kimp-pick-gallery'), findsOneWidget);
    expect(_key('kimp-pick-pdf'), findsOneWidget);
    expect(find.text('Ambil gambar'), findsOneWidget);
    expect(find.text('Pilih dari galeri'), findsOneWidget);
    expect(find.text('Pilih fail PDF'), findsOneWidget);
    await reveal(tester, _key('kimp-privacy'));
    expect(find.text('Gambar JPEG, PNG atau WebP, hingga 8 MB.'), findsOneWidget);
    expect(find.text('PDF hingga 10 MB dan 6 halaman.'), findsOneWidget);
    expect(find.text('37 daripada 40 fail bulan ini'), findsOneWidget, reason: 'the balance is always shown');
    expect(find.text('9 daripada 10 fail hari ini'), findsOneWidget);
    expect(
      find.text(
        'Fail dihantar ke awan MAXCOM untuk dibaca secara automatik. Fail dipadam sebaik sahaja anda mengesahkannya, atau selepas 24 jam.',
      ),
      findsOneWidget,
    );
  });

  testWidgets('a source this phone does not have is not shown', (tester) async {
    await _open(tester, sources: const {KiSource.gallery});
    expect(_key('kimp-pick-gallery'), findsOneWidget);
    expect(_key('kimp-pick-camera'), findsNothing);
    expect(_key('kimp-pick-pdf'), findsNothing);
  });

  testWidgets('no PDF button when the cloud cannot take a PDF now', (tester) async {
    await _open(tester, repo: FakeKiRepo(state: kiState(pdf: false)));
    expect(_key('kimp-pick-pdf'), findsNothing);
    expect(_key('kimp-pick-gallery'), findsOneWidget);
  });

  testWidgets('a chosen picture is shown with Muat naik dan baca, and nothing is sent before', (tester) async {
    final repo = FakeKiRepo();
    await _open(tester, answer: _jpeg(), repo: repo);
    await tapRevealed(tester, _key('kimp-pick-gallery'));
    expect(_key('kimp-chosen'), findsOneWidget);
    expect(find.text('jadual-kuliah-disember.jpg'), findsOneWidget);
    expect(find.textContaining('Gambar,'), findsOneWidget);
    expect(find.textContaining('1600 x 1475'), findsOneWidget);
    expect(_key('kimp-preview'), findsOneWidget);
    expect(find.text('Muat naik dan baca'), findsOneWidget);
    expect(repo.created, isEmpty);
  });

  testWidgets('Pilih fail lain goes back to the sources', (tester) async {
    await _open(tester, answer: _jpeg());
    await tapRevealed(tester, _key('kimp-pick-gallery'));
    await tapRevealed(tester, _key('kimp-choose-other'));
    expect(_key('kimp-chosen'), findsNothing);
    expect(_key('kimp-pick-gallery'), findsOneWidget);
  });

  testWidgets('backing out of the picker changes nothing', (tester) async {
    await _open(tester, answer: null);
    await tapRevealed(tester, _key('kimp-pick-camera'));
    expect(_key('kimp-chosen'), findsNothing);
    expect(_key('kimp-pick-camera'), findsOneWidget);
  });

  testWidgets('a picture over the limit says so and that it is not counted', (tester) async {
    final repo = FakeKiRepo();
    await _open(tester, answer: const KiPickRefused('too_big', maxBytes: kiPictureMaxBytes), repo: repo);
    await tapRevealed(tester, _key('kimp-pick-gallery'));
    expect(find.text('Fail ini melebihi 8 MB.'), findsOneWidget);
    expect(find.text('Fail ini tidak dikira dalam baki bulan ini.'), findsOneWidget);
    expect(repo.created, isEmpty);
    await tapRevealed(tester, _key('kimp-pick-other'));
    expect(_key('kimp-pick-gallery'), findsOneWidget);
  });

  testWidgets('a PDF over its limit has its own sentence', (tester) async {
    await _open(tester, answer: const KiPickRefused('too_big', maxBytes: kiPdfMaxBytes));
    await tapRevealed(tester, _key('kimp-pick-pdf'));
    expect(find.text('Fail PDF ini melebihi 10 MB.'), findsOneWidget);
  });

  testWidgets('a file that is neither picture nor PDF is refused on the phone', (tester) async {
    await _open(tester, answer: const KiPickRefused('wrong_type'));
    await tapRevealed(tester, _key('kimp-pick-gallery'));
    expect(find.text('Fail ini bukan gambar atau PDF yang boleh dibaca.'), findsOneWidget);
  });

  testWidgets('sending uploads the file with its name and type, shows progress, then opens the job', (tester) async {
    final repo = FakeKiRepo()..createGate = Completer<void>();
    final (h, _, _) = await _open(tester, answer: _pdf(), repo: repo);
    await tapRevealed(tester, _key('kimp-pick-pdf'));
    await tapRevealed(tester, _key('kimp-send'));
    expect(repo.created, [('jadual-kuliah-disember.pdf', 'application/pdf', 1800000)]);
    expect(find.text('Memuat naik jadual'), findsOneWidget);
    expect(find.text('jadual-kuliah-disember.pdf'), findsOneWidget);
    expect(find.textContaining('daripada 1.7 MB'), findsOneWidget);
    expect(_key('kimp-upload-bar'), findsOneWidget);
    repo.createGate!.complete();
    repo.script = [kiJob(status: 'reading', stage: 'reading')];
    await settle(tester);
    expect(h.location, '/content/kuliah/import/$kJobId');
    expect(find.text('Membaca jadual'), findsOneWidget);
  });

  testWidgets('a second tap on Muat naik dan baca does not send the file twice', (tester) async {
    final repo = FakeKiRepo()..createGate = Completer<void>();
    await _open(tester, answer: _pdf(), repo: repo);
    await tapRevealed(tester, _key('kimp-pick-pdf'));
    await reveal(tester, _key('kimp-send'));
    await tester.tap(_key('kimp-send'));
    await tester.pump();
    expect(_key('kimp-send'), findsNothing);
    expect(repo.created, hasLength(1));
    repo.createGate!.complete();
    repo.script = [kiJob()];
    await settle(tester);
  });

  testWidgets('cancel while uploading leaves, and stops the reading once the job exists', (tester) async {
    final repo = FakeKiRepo()..createGate = Completer<void>();
    final (h, _, _) = await _open(tester, answer: _pdf(), repo: repo);
    await tapRevealed(tester, _key('kimp-pick-pdf'));
    await tapRevealed(tester, _key('kimp-send'));
    await tapRevealed(tester, _key('kimp-cancel-read'));
    expect(h.location, '/content/kuliah');
    repo.createGate!.complete();
    await settle(tester);
    expect(repo.cancelled, [kJobId]);
    expect(h.location, '/content/kuliah', reason: 'the job screen is not opened after a cancel');
  });

  testWidgets('Tutup while uploading leaves and lets the upload finish', (tester) async {
    final repo = FakeKiRepo()..createGate = Completer<void>();
    final (h, _, _) = await _open(tester, answer: _pdf(), repo: repo);
    await tapRevealed(tester, _key('kimp-pick-pdf'));
    await tapRevealed(tester, _key('kimp-send'));
    await tapRevealed(tester, _key('kimp-close'));
    expect(h.location, '/content/kuliah');
    repo.createGate!.complete();
    await settle(tester);
    expect(repo.cancelled, isEmpty);
  });

  testWidgets('a surau not linked to the cloud never calls the cloud', (tester) async {
    final repo = FakeKiRepo();
    final p = _picker(_jpeg());
    await _open(tester, door: FakeDoor(result: KiDoor.notLinked), repo: repo, fn: p.fn);
    expect(find.text('Surau ini belum dipautkan ke awan MAXCOM'), findsOneWidget);
    expect(repo.stateCalls, 0);
    expect(repo.created, isEmpty);
    expect(p.asked, isEmpty);
    expect(_key('kimp-pick-gallery'), findsNothing);
  });

  testWidgets('a switched-off feature shows the maintenance view and no sources', (tester) async {
    await _open(tester, repo: FakeKiRepo(state: kiState(enabled: false)));
    expect(find.text('Import jadual dimatikan sementara'), findsOneWidget);
    expect(_key('kimp-pick-gallery'), findsNothing);
  });

  testWidgets('a timetable already being read shows who sent it, and opens it', (tester) async {
    final active = kiJob(by: 'Encik Rahim', file: 'jadual-disember-v2.jpg');
    final repo = FakeKiRepo(state: kiState(active: active))..script = [active];
    final (h, _, _) = await _open(tester, repo: repo);
    expect(find.text('Satu jadual lain sedang dibaca'), findsOneWidget);
    expect(find.textContaining('Encik Rahim menghantar jadual-disember-v2.jpg pada'), findsOneWidget);
    await tapRevealed(tester, _key('kimp-busy-open'));
    expect(h.location, '/content/kuliah/import/$kJobId');
  });

  testWidgets('a timetable waiting for review is offered above the sources and opens the review', (tester) async {
    final ready = kiJob(status: 'ready', stage: 'done', rows: 4, countOnly: true);
    final (h, _, _) = await _open(tester, repo: FakeKiRepo(state: kiState(ready: ready)));
    expect(_key('kimp-strip-ready'), findsOneWidget);
    expect(find.textContaining('4 baris menunggu semakan'), findsOneWidget);
    expect(_key('kimp-pick-gallery'), findsOneWidget);
    await tapRevealed(tester, _key('kimp-strip-ready-open'));
    expect(h.location, '/content/kuliah/import/$kJobId/review');
  });

  testWidgets('the cloud out of reach while loading the balance shows the offline view', (tester) async {
    final repo = FakeKiRepo()..stateError = const KiError.offline();
    await _open(tester, repo: repo);
    expect(find.text('Awan MAXCOM tidak dapat dihubungi'), findsOneWidget);
    repo.stateError = null;
    await tapRevealed(tester, _key('kimp-retry'));
    expect(_key('kimp-pick-gallery'), findsOneWidget);
  });
}
