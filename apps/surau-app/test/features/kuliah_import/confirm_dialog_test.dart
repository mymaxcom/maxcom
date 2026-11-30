// Confirm: the summary, a double tap, saving, success, a repeated answer, a changed file and a failed save.

import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:surau_app/features/kuliah_import/models.dart';

import 'review_harness.dart';

Finder _k(String key) => find.byKey(ValueKey(key));

Future<ReviewApp> _openConfirm(WidgetTester tester, {FakeKiRepo? repo}) async {
  final app = await pumpReview(tester, repo: repo);
  // Un-tick the red row so Teruskan is on.
  await showRow(tester, _k('kimp-row-tick-r7'));
  await tester.tap(_k('kimp-row-tick-r7'));
  await tester.pump();
  await tester.tap(_k('kimp-continue'));
  await tester.pumpAndSettle();
  expect(_k('kimp-confirm'), findsOneWidget);
  return app;
}

void main() {
  testWidgets('the summary counts what will be saved and skipped', (tester) async {
    final app = await _openConfirm(tester);
    expect(find.text('Simpan kuliah ini?'), findsOneWidget);
    expect(find.descendant(of: _k('kimp-confirm-new'), matching: find.text('5')), findsOneWidget);
    expect(find.descendant(of: _k('kimp-confirm-new'), matching: find.text('1 Dis 2026 hingga 9 Dis 2026')), findsOneWidget);
    expect(find.descendant(of: _k('kimp-confirm-lecturers'), matching: find.text('1')), findsOneWidget);
    expect(find.descendant(of: _k('kimp-confirm-lecturers'), matching: find.text('Ustaz Nazri Othman tanpa gambar')), findsOneWidget);
    expect(find.descendant(of: _k('kimp-confirm-dup'), matching: find.text('1')), findsOneWidget);
    expect(find.descendant(of: _k('kimp-confirm-other'), matching: find.text('1')), findsOneWidget);
    expect(find.text('Satu rekod import dicipta dan boleh dibatalkan kemudian di Rekod import.'), findsOneWidget);
    expect(app.repo.confirmCalls, 0, reason: 'nothing is sent before Simpan');
  });

  testWidgets('Batal closes it and sends nothing', (tester) async {
    final app = await _openConfirm(tester);
    await tester.tap(_k('kimp-confirm-cancel'));
    await tester.pumpAndSettle();
    expect(_k('kimp-confirm'), findsNothing);
    expect(app.repo.confirmCalls, 0);
  });

  testWidgets('confirm is called once on a double tap and success says it will appear on the TV', (tester) async {
    final repo = FakeKiRepo()..confirmGate = Completer<void>();
    final app = await _openConfirm(tester, repo: repo);
    await tester.tap(_k('kimp-confirm-save'));
    await tester.pump();
    expect(_k('kimp-saving'), findsOneWidget);
    expect(find.text('Menyimpan'), findsOneWidget);
    expect(_k('kimp-confirm-save'), findsNothing, reason: 'no button to press twice');
    expect(app.state.saving, isTrue);
    repo.confirmGate!.complete();
    await tester.pumpAndSettle();
    expect(repo.confirmCalls, 1);
    expect(_k('kimp-done'), findsOneWidget);
    expect(find.text('5 kuliah disimpan'), findsOneWidget);
    expect(find.text('Kuliah ini akan dipaparkan di TV dalam masa kira-kira dua minit.'), findsOneWidget);
    expect(app.state.saving, isFalse);
  });

  testWidgets('the body sent holds ticked lecture rows only, one new lecturer once, no picture before Terima gambar', (
    tester,
  ) async {
    final repo = FakeKiRepo();
    await _openConfirm(tester, repo: repo);
    await tester.tap(_k('kimp-confirm-save'));
    await tester.pumpAndSettle();
    final body = repo.lastConfirm!;
    expect(body.rows.map((r) => r.id), ['r1', 'r3', 'r4', 'r5', 'r11']);
    expect(body.newLecturers, hasLength(1));
    expect(body.newLecturers.single.faceIndex, isNull);
    expect(body.sha256, 'ab' * 32);
  });

  testWidgets('a repeated answer is shown as success', (tester) async {
    final repo = FakeKiRepo()
      ..confirmResult = const KiConfirmResult(
        importId: 'imp0000000000000001',
        lectures: 5,
        newLecturers: 1,
        skippedDuplicate: 1,
        dateFrom: '2026-12-01',
        dateTo: '2026-12-09',
        repeated: true,
      );
    await _openConfirm(tester, repo: repo);
    await tester.tap(_k('kimp-confirm-save'));
    await tester.pumpAndSettle();
    expect(_k('kimp-done'), findsOneWidget);
    expect(find.text('5 kuliah disimpan'), findsOneWidget);
  });

  testWidgets('the done dialog leads to the lecture list or the records', (tester) async {
    final app = await _openConfirm(tester);
    await tester.tap(_k('kimp-confirm-save'));
    await tester.pumpAndSettle();
    await tester.tap(_k('kimp-done-records'));
    await tester.pumpAndSettle();
    expect(app.h.location, '/content/kuliah/imports');
  });

  testWidgets('the done dialog opens the lecture list', (tester) async {
    final app = await _openConfirm(tester);
    await tester.tap(_k('kimp-confirm-save'));
    await tester.pumpAndSettle();
    await tester.tap(_k('kimp-done-see'));
    await tester.pumpAndSettle();
    expect(app.h.location, '/content/kuliah');
  });

  testWidgets('sha mismatch reloads the job', (tester) async {
    final repo = FakeKiRepo()..confirmError = const KiError(400, 'sha_mismatch');
    final app = await _openConfirm(tester, repo: repo);
    expect(app.jobReads, hasLength(1));
    await tester.tap(_k('kimp-confirm-save'));
    await tester.pumpAndSettle();
    expect(repo.confirmCalls, 1);
    expect(_k('kimp-confirm'), findsNothing, reason: 'the dialog closes');
    expect(app.jobReads, hasLength(2), reason: 'the cloud is asked for the job again');
  });

  testWidgets('a failed save goes back to the summary with a message and can be tried again', (tester) async {
    final repo = FakeKiRepo()..confirmError = const KiError(500, 'error');
    await _openConfirm(tester, repo: repo);
    await tester.tap(_k('kimp-confirm-save'));
    await tester.pumpAndSettle();
    expect(_k('kimp-confirm-error'), findsOneWidget);
    expect(find.textContaining('Tidak dapat menyimpan sekarang.'), findsOneWidget);
    expect(find.text('Sesuatu tidak kena. Cuba lagi.'), findsNothing);
    expect(find.descendant(of: _k('kimp-confirm-save'), matching: find.text('Cuba lagi')), findsOneWidget);
    repo.confirmError = null;
    await tester.tap(_k('kimp-confirm-save'));
    await tester.pumpAndSettle();
    expect(_k('kimp-done'), findsOneWidget);
    expect(repo.confirmCalls, 2);
  });
}
