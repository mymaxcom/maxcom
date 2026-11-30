// The wait screen of the timetable import: the cloud being woken, the reading with its four steps, close and cancel,
// the hand-over to the review, and the doors that are shut (not linked, offline, the PIN).

import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:surau_app/features/kuliah_import/cloud_door.dart';
import 'package:surau_app/features/kuliah_import/models.dart';

import '../shell/harness.dart';
import 'flow_fakes.dart';

const String _job = '/content/kuliah/import/$kJobId';

Finder _key(String k) => find.byKey(ValueKey(k));

void main() {
  testWidgets('reading shows the four steps from the stage of the job', (tester) async {
    final repo = FakeKiRepo()..script = [kiJob(status: 'reading', stage: 'reading')];
    await pumpKi(tester, at: _job, repo: repo);
    expect(find.text('Membaca jadual'), findsOneWidget);
    expect(find.text('Biasanya kurang daripada dua minit.'), findsOneWidget);
    expect(_key('kimp-step-1-done'), findsOneWidget);
    expect(_key('kimp-step-2-done'), findsOneWidget);
    expect(_key('kimp-step-3-now'), findsOneWidget);
    expect(_key('kimp-step-4-next'), findsOneWidget);
    expect(find.text('Fail diterima'), findsOneWidget);
    expect(find.text('Memadankan penceramah sedia ada'), findsOneWidget);
    expect(find.textContaining('Anda boleh tutup aplikasi atau skrin ini.'), findsOneWidget);
  });

  testWidgets('the matching stage finishes the third step', (tester) async {
    final repo = FakeKiRepo()..script = [kiJob(status: 'reading', stage: 'matching')];
    await pumpKi(tester, at: _job, repo: repo);
    expect(_key('kimp-step-3-done'), findsOneWidget);
    expect(_key('kimp-step-4-now'), findsOneWidget);
  });

  testWidgets('Tutup leaves the job running and goes back to the list', (tester) async {
    final repo = FakeKiRepo()..script = [kiJob()];
    final (h, _, _) = await pumpKi(tester, at: _job, repo: repo);
    await tapRevealed(tester, _key('kimp-close'));
    expect(h.location, '/content/kuliah');
    expect(repo.cancelled, isEmpty);
  });

  testWidgets('cancel asks the repository once', (tester) async {
    final repo = FakeKiRepo()..script = [kiJob()];
    final (h, _, _) = await pumpKi(tester, at: _job, repo: repo);
    await reveal(tester, _key('kimp-cancel-read'));
    await tester.tap(_key('kimp-cancel-read'));
    await tester.tap(_key('kimp-cancel-read'), warnIfMissed: false);
    await settle(tester);
    expect(repo.cancelled, [kJobId]);
    expect(h.location, '/content/kuliah');
  });

  testWidgets('the wait screen moves to the review when the job turns ready', (tester) async {
    final repo = FakeKiRepo()..useLive = true;
    final (h, _, _) = await pumpKi(tester, at: _job, repo: repo);
    repo.live.add(kiJob(status: 'reading', stage: 'reading'));
    await settle(tester);
    expect(h.location, _job);
    repo.live.add(kiJob(status: 'ready', stage: 'done', rows: 2));
    await settle(tester);
    expect(h.location, '$_job/review');
  });

  testWidgets('a cancelled job from elsewhere sends the person back to the list', (tester) async {
    final repo = FakeKiRepo()..useLive = true;
    final (h, _, _) = await pumpKi(tester, at: _job, repo: repo);
    repo.live.add(kiJob(status: 'cancelled', stage: 'reading'));
    await settle(tester);
    expect(h.location, '/content/kuliah');
  });

  testWidgets('a failed job shows its reason and Cuba lagi retries the same job', (tester) async {
    final repo = FakeKiRepo()
      ..script = [
        kiJob(status: 'failed', failure: {'code': 'not_complete', 'retryable': true}),
      ];
    await pumpKi(tester, at: _job, repo: repo);
    expect(find.text('Bacaan tidak selesai'), findsOneWidget);
    expect(find.textContaining('Fail anda masih disimpan hingga'), findsOneWidget);
    expect(find.text('Cuba lagi tidak dikira sebagai fail baharu.'), findsOneWidget);
    await tester.tap(_key('kimp-retry'));
    await settle(tester);
    expect(repo.retried, [kJobId]);
  });

  testWidgets('the cloud being woken shows its clock, then the screen', (tester) async {
    final door = FakeDoor()..hold = Completer<KiDoor>();
    final repo = FakeKiRepo()..script = [kiJob()];
    await pumpKi(tester, at: _job, door: door, repo: repo);
    expect(find.text('Menyediakan awan MAXCOM'), findsOneWidget);
    expect(_key('kimp-clock'), findsNothing);
    door.waking.add(24);
    await settle(tester);
    await reveal(tester, find.text('0:24'));
    expect(find.text('0:24'), findsOneWidget);
    expect(find.textContaining('Kali pertama hari ini boleh mengambil masa hingga seminit.'), findsOneWidget);
    door.hold!.complete(KiDoor.ready);
    await settle(tester);
    expect(find.text('Membaca jadual'), findsOneWidget);
    expect(_key('kimp-clock'), findsNothing);
  });

  testWidgets('a surau not linked to the cloud never calls the cloud', (tester) async {
    final repo = FakeKiRepo();
    final (_, door, _) = await pumpKi(
      tester,
      at: _job,
      door: FakeDoor(result: KiDoor.notLinked),
      repo: repo,
    );
    expect(find.text('Surau ini belum dipautkan ke awan MAXCOM'), findsOneWidget);
    expect(door.opens, 1);
    expect(repo.stateCalls, 0);
    expect(repo.cancelled, isEmpty);
    // Media: the sentence only
    expect(_key('kimp-nocloud-media'), findsOneWidget);
    expect(_key('kimp-open-sync'), findsNothing);
    expect(find.text('Cara memautkan'), findsNothing);
    expect(_key('kimp-add-one'), findsOneWidget);
  });

  testWidgets('a Pentadbir gets the steps and the way to Tetapan awan', (tester) async {
    final (h, _, _) = await pumpKi(
      tester,
      at: _job,
      roles: const ['admin'],
      door: FakeDoor(result: KiDoor.notLinked),
    );
    expect(find.text('Cara memautkan'), findsOneWidget);
    expect(find.text('Buka Tetapan, Awan.'), findsOneWidget);
    expect(_key('kimp-nocloud-media'), findsNothing);
    await tester.tap(_key('kimp-open-sync'));
    await settle(tester);
    expect(h.location, '/settings/sync');
  });

  testWidgets('offline says so and Cuba lagi opens the door again', (tester) async {
    final door = FakeDoor(result: KiDoor.offline);
    final repo = FakeKiRepo()..script = [kiJob()];
    await pumpKi(tester, at: _job, door: door, repo: repo);
    expect(find.text('Awan MAXCOM tidak dapat dihubungi'), findsOneWidget);
    expect(door.opens, 1);
    door.result = KiDoor.ready;
    await tapRevealed(tester, _key('kimp-retry'));
    expect(door.opens, 2);
    expect(find.text('Membaca jadual'), findsOneWidget);
  });

  testWidgets('the app lock asks for the PIN on a sheet, and a wrong PIN is worded and the sheet stays', (
    tester,
  ) async {
    final door = FakeDoor(result: KiDoor.needsPin, wrongPins: 1);
    final repo = FakeKiRepo()..script = [kiJob()];
    await pumpKi(tester, at: _job, door: door, repo: repo);
    expect(_key('kimp-pin-sheet'), findsOneWidget);
    final sheet = find.descendant(of: _key('kimp-pin-sheet'), matching: find.byType(Text));
    expect(find.descendant(of: _key('kimp-pin-sheet'), matching: find.text('Masukkan PIN')), findsOneWidget);
    expect(sheet, findsWidgets);
    expect(
      find.descendant(
        of: _key('kimp-pin-sheet'),
        matching: find.text('Untuk menghantar jadual ke awan MAXCOM, masukkan PIN aplikasi sekali lagi.'),
      ),
      findsOneWidget,
    );
    await tester.enterText(_key('kimp-pin-field'), '111111');
    await tester.pump();
    await tester.tap(_key('kimp-pin-go'));
    await settle(tester);
    expect(_key('kimp-pin-sheet'), findsOneWidget, reason: 'a wrong PIN keeps the sheet open');
    expect(door.pins, ['111111']);
    await tester.enterText(_key('kimp-pin-field'), '222222');
    await tester.pump();
    await tester.tap(_key('kimp-pin-go'));
    await settle(tester);
    expect(_key('kimp-pin-sheet'), findsNothing);
    expect(door.pins, ['111111', '222222']);
    expect(find.text('Membaca jadual'), findsOneWidget);
  });

  testWidgets('leaving the PIN sheet keeps a way to ask again', (tester) async {
    final door = FakeDoor(result: KiDoor.needsPin);
    await pumpKi(tester, at: _job, door: door, repo: FakeKiRepo()..script = [kiJob()]);
    await tester.tap(_key('kimp-pin-cancel'));
    await settle(tester);
    expect(_key('kimp-pin-sheet'), findsNothing);
    expect(_key('kimp-pin-again'), findsOneWidget);
    await tester.tap(_key('kimp-pin-again'));
    await settle(tester);
    expect(_key('kimp-pin-sheet'), findsOneWidget);
  });

  testWidgets('a retry the cloud rate limits says to wait, with the seconds', (tester) async {
    final repo = FakeKiRepo()
      ..script = [
        kiJob(status: 'failed', failure: {'code': 'not_complete', 'retryable': true}),
      ]
      ..retryError = const KiError(429, 'too_many', retryAfterSec: 9);
    await pumpKi(tester, at: _job, repo: repo);
    await tapRevealed(tester, _key('kimp-retry'));
    expect(find.text('Terlalu banyak percubaan. Tunggu sebentar dan cuba lagi.'), findsOneWidget);
    expect(find.text('9 saat'), findsOneWidget);
  });

  testWidgets('a retry the cloud cannot be reached for says so', (tester) async {
    final repo = FakeKiRepo()
      ..script = [
        kiJob(status: 'failed', failure: {'code': 'not_complete', 'retryable': true}),
      ]
      ..retryError = const KiError.offline();
    await pumpKi(tester, at: _job, repo: repo);
    await tapRevealed(tester, _key('kimp-retry'));
    expect(find.text('Awan MAXCOM tidak dapat dihubungi'), findsOneWidget);
  });

  testWidgets('a job read that fails once reaches the screen and is not retried behind its back', (tester) async {
    final repo = FakeKiRepo()..script = [const KiError(500, 'error')];
    await pumpKi(tester, at: '/content/kuliah/import/abcde12345abcde12345', repo: repo);
    await tester.pump(const Duration(minutes: 2));
    expect(repo.watchCalls, 1);
    expect(_key('kimp-retry'), findsOneWidget);
  });
}
