// The gate fixes of the review: a new lecturer needs a name of 3 characters, the date picker keeps to the 400 days the
// cloud accepts, the "picture from" hint shows only where the picture will be saved, and a "lain" row that exists at
// another time can be saved as a new lecture.

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:surau_app/features/kuliah_import/models.dart';
import 'package:surau_app/features/kuliah_import/review_controller.dart';
import 'package:surau_app/features/kuliah_import/row_edit_sheet.dart';

import '../fakes.dart' show fixedNow, fixedToLocal;
import 'review_fixtures.dart';
import 'review_harness.dart';

Finder _k(String key) => find.byKey(ValueKey(key));

KiRow _row(Map<String, Object?> j) => KiRow.fromJson(j);

Map<String, Object?> _lainDuplicate({String? time = '21:00', String id = 'd1'}) => rowJson(
  id,
  date: '2026-12-10',
  label: 'Kuliah',
  slot: 'lain',
  time: time,
  timeSource: 'poster',
  prayerTime: null,
  duplicateOf: 'k9',
  state: 'duplicate',
  ticked: false,
);

Future<(ProviderContainer, KiReviewController)> _open(List<Map<String, Object?>> rows) async {
  final job = fixtureJob(rows: rows);
  final c = ProviderContainer(overrides: [kuliahReviewJobProvider(jobId).overrideWith((ref) async => job)]);
  addTearDown(c.dispose);
  await c.read(kuliahReviewJobProvider(jobId).future);
  return (c, c.read(kiReviewProvider(jobId).notifier));
}

Future<void> _openEditor(WidgetTester tester, List<Map<String, Object?>> rows, String rowId) async {
  await pumpReview(
    tester,
    job: fixtureJob(id: jobId, rows: rows),
    logical: const Size(412, 2200),
  );
  final edit = _k('kimp-row-edit-$rowId');
  await showRow(tester, edit);
  await tester.tap(edit);
  await tester.pumpAndSettle();
  expect(_k('kimp-edit-save'), findsOneWidget);
}

Future<void> _reveal(WidgetTester tester, Finder f) async {
  final scroll = find.descendant(of: find.byType(KiRowEditPage), matching: find.byType(Scrollable)).first;
  await tester.scrollUntilVisible(f, 200, scrollable: scroll);
  await tester.ensureVisible(f);
  await tester.pump();
}

void main() {
  group('N3 new lecturer name', () {
    test('names under 3 characters are too short, counted in characters', () {
      expect(kiNameTooShort(''), isTrue);
      expect(kiNameTooShort('  Ab '), isTrue);
      expect(kiNameTooShort('Abu'), isFalse);
      expect(kiNameTooShort('أحم'), isFalse);
      expect(kiNameTooShort('أح'), isTrue);
    });

    test('a ticked row with a short new name blocks Teruskan and is not sent', () async {
      final rows = [
        rowJson('a', lecturer: {'kind': 'new', 'name': 'Ab'}, state: 'attention', flags: ['new_lecturer']),
        rowJson('b', date: '2026-12-02'),
      ];
      final (c, ctl) = await _open(rows);
      final st = c.read(kiReviewProvider(jobId));
      expect(st.blockedTicked, 1);
      expect(st.canContinue, isFalse);
      expect(st.toSave.map((r) => r.id), ['b']);
      ctl.chooseNew('a', 'Abu');
      final fixed = c.read(kiReviewProvider(jobId));
      expect(fixed.blockedTicked, 0);
      expect(fixed.canContinue, isTrue);
    });

    testWidgets('Simpan waits for 3 characters and the field says why', (tester) async {
      await _openEditor(tester, fixtureRows(), 'r3');
      await _reveal(tester, _k('kimp-new-name'));
      await tester.enterText(_k('kimp-new-name'), 'Ab');
      await tester.pump();
      expect(find.text('Nama penceramah mesti sekurang-kurangnya 3 huruf.'), findsOneWidget);
      expect(tester.widget<FilledButton>(_k('kimp-edit-save')).onPressed, isNull);
      await tester.enterText(_k('kimp-new-name'), 'Abu');
      await tester.pump();
      expect(find.text('Nama penceramah mesti sekurang-kurangnya 3 huruf.'), findsNothing);
      expect(tester.widget<FilledButton>(_k('kimp-edit-save')).onPressed, isNotNull);
    });
  });

  group('N3 date range', () {
    test('the window is 400 days either side of today', () {
      final w = kiDateWindow(DateTime(2026, 11, 4, 22, 30));
      expect(w.first, DateTime(2025, 9, 30));
      expect(w.last, DateTime(2027, 12, 9));
    });

    testWidgets('the picker offers no day beyond it', (tester) async {
      await _openEditor(tester, fixtureRows(), 'r1');
      await tester.tap(_k('kimp-edit-date'));
      await tester.pumpAndSettle();
      final p = tester.widget<CalendarDatePicker>(find.byType(CalendarDatePicker));
      final w = kiDateWindow(fixedToLocal(fixedNow()));
      expect(p.firstDate, w.first);
      expect(p.lastDate, w.last);
      expect(p.lastDate.difference(p.firstDate).inDays, 800);
    });
  });

  group('N3 picture hint', () {
    const face = {'x': 10, 'y': 10, 'w': 40, 'h': 40};

    testWidgets('an existing lecturer shows no "picture from" hint', (tester) async {
      await _openEditor(tester, [rowJson('e1', face: face, faceIndex: 0)], 'e1');
      expect(find.textContaining('Dipotong dari sel'), findsNothing);
    });

    testWidgets('a new lecturer whose picture can be saved shows it', (tester) async {
      final rows = [
        rowJson(
          'n1',
          lecturer: {'kind': 'new', 'name': 'Ustaz Nazri Othman'},
          face: face,
          faceIndex: 0,
          state: 'attention',
          flags: ['new_lecturer'],
        ),
      ];
      await _openEditor(tester, rows, 'n1');
      await _reveal(tester, _k('kimp-face-card'));
      expect(find.textContaining('Dipotong dari sel'), findsOneWidget);
    });
  });

  group('Q8 duplicate at another time', () {
    test('a lain duplicate given a different time is freed to be saved', () {
      final r = _row(_lainDuplicate());
      final same = kiSetTime(r, '21:00');
      expect(same.state, KiRowState.duplicate, reason: 'the same time is the same lecture');
      final other = kiSetTime(r, '20:30');
      expect(other.state, isNot(KiRowState.duplicate));
      expect(other.duplicateOf, isNull);
      expect(other.time, '20:30');
      expect(other.timeSource, KiTimeSource.manual);
    });

    test('a prayer slot duplicate is not freed by a time', () {
      final r = _row(rowJson('p', duplicateOf: 'k1', state: 'duplicate', ticked: false));
      expect(kiSetTime(r, '20:00').state, KiRowState.duplicate);
      expect(kiCanEdit(r), isFalse);
      expect(kiCanEdit(_row(_lainDuplicate())), isTrue);
    });

    test('freeing the row ticks it and it is sent to the cloud', () async {
      final (c, ctl) = await _open([_lainDuplicate()]);
      expect(c.read(kiReviewProvider(jobId)).toSave, isEmpty);
      ctl.setTime('d1', '20:30');
      final st = c.read(kiReviewProvider(jobId));
      expect(st.toSave.map((r) => r.id), ['d1']);
      expect(st.canContinue, isTrue);
      expect(ctl.toConfirm().rows.single.time, '20:30');
    });

    testWidgets('the editor opens on a lain duplicate and saving a new time ticks it', (tester) async {
      await _openEditor(tester, [_lainDuplicate()], 'd1');
      await tester.enterText(_k('kimp-edit-time'), '20:30');
      await tester.pump();
      await tester.tap(_k('kimp-edit-save'));
      await tester.pumpAndSettle();
      final st = ProviderScope.containerOf(tester.element(find.byType(Scaffold).first)).read(kiReviewProvider(jobId));
      final r = st.rowOf('d1')!;
      expect(r.state, isNot(KiRowState.duplicate));
      expect(st.isTicked(r), isTrue);
    });
  });
}
