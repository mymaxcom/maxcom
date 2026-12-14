// The wording and controls the two screen lanes asked for once they were joined: the add hint, the chosen-file info,
// the refused file, the month time control, the way to the gap setting, the lecturers of the confirm summary, and the
// direction isolation of dates and times in Arabic.

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:surau_app/features/kuliah_import/models.dart';
import 'package:surau_app/features/kuliah_import/pick_screen.dart';
import 'package:surau_app/features/kuliah_import/timetable_pick.dart';

import 'flow_fakes.dart';
import 'review_fixtures.dart';
import 'review_harness.dart';

Finder _k(String key) => find.byKey(ValueKey(key));

void main() {
  testWidgets('the list says one lecture at a time under Tambah kuliah', (tester) async {
    await pumpKi(tester, at: '/content/kuliah');
    expect(find.text('Satu kuliah pada satu masa'), findsOneWidget);
  });

  testWidgets('a refused file is shown with its name, kind and size', (tester) async {
    await pumpKi(
      tester,
      extra: [
        kuliahPickProvider.overrideWithValue(
          (source) async => const KiPickRefused(
            'too_big',
            maxBytes: 10 * 1024 * 1024,
            name: 'jadual-kuliah-2026.pdf',
            bytes: 4400000,
            isPdf: true,
          ),
        ),
        kuliahPickSourcesProvider.overrideWithValue(const {KiSource.pdf}),
      ],
    );
    await tapRevealed(tester, _k('kimp-pick-pdf'));
    expect(_k('kimp-refused-file'), findsOneWidget);
    expect(find.text('jadual-kuliah-2026.pdf'), findsOneWidget);
    expect(find.text('PDF, 4.2 MB'), findsOneWidget);
    expect(find.text('Fail PDF ini melebihi 10 MB.'), findsOneWidget);
  });

  testWidgets('week headers are numbered and the ticked count has its own words', (tester) async {
    await pumpReview(tester);
    expect(find.text('Semak jadual kuliah'), findsOneWidget);
    expect(find.textContaining('kuliah ditanda'), findsOneWidget);
    expect(find.textContaining('Minggu 1:'), findsOneWidget);
  });

  testWidgets('the time rule sheet has Tukar jarak, which opens the lecture card settings', (tester) async {
    final app = await pumpReview(tester, logical: const Size(412, 2200), roles: const ['admin']);
    final edit = _k('kimp-row-edit-r1');
    await showRow(tester, edit);
    await tester.tap(edit);
    await tester.pumpAndSettle();
    await tester.tap(_k('kimp-time-how'));
    await tester.pumpAndSettle();
    expect(find.text('Tukar jarak'), findsOneWidget);
    await tester.tap(_k('kimp-how-gap-change'));
    await tester.pumpAndSettle();
    expect(app.h.router.routerDelegate.currentConfiguration.last.matchedLocation, '/settings/kuliahCard');
  });

  group('the same time for the rows of a month with no prayer times', () {
    Future<ReviewApp> open(WidgetTester tester) async {
      final rows = [
        ...fixtureRows(),
        rowJson(
          'r12',
          date: '2027-01-02',
          slot: 'subuh',
          label: 'Kuliah Subuh',
          time: null,
          timeSource: 'missing',
          prayerTime: null,
          state: 'blocked',
          flags: ['outside_month', 'no_prayer_time'],
        ),
      ];
      final app = await pumpReview(
        tester,
        logical: const Size(412, 2200),
        job: fixtureJob(id: jobId, rows: rows),
      );
      final edit = _k('kimp-row-edit-r7');
      await showRow(tester, edit);
      await tester.tap(edit);
      await tester.pumpAndSettle();
      return app;
    }

    testWidgets('the control names the rows and the month, and is off until chosen', (tester) async {
      await open(tester);
      expect(find.text('Masa (wajib)'), findsOneWidget);
      expect(find.text('Gunakan masa ini untuk 2 baris Januari'), findsOneWidget);
      expect(tester.widget<Switch>(_k('kimp-use-time-month')).value, isFalse);
      expect(find.text('Simpan masa'), findsOneWidget);
    });

    testWidgets('switched on, the time goes to the other rows of the month', (tester) async {
      final app = await open(tester);
      await tester.enterText(_k('kimp-edit-time'), '19:30');
      await tester.pump();
      expect(find.text('Gunakan masa ini untuk 2 baris Januari'), findsOneWidget, reason: 'it stays while typing');
      await tester.ensureVisible(_k('kimp-use-time-month'));
      await tester.tap(_k('kimp-use-time-month'));
      await tester.pump();
      await tester.tap(_k('kimp-edit-save'));
      await tester.pumpAndSettle();
      expect(app.state.rowOf('r7')!.time, '19:30');
      final other = app.state.rowOf('r12')!;
      expect(other.time, '19:30');
      expect(other.timeSource, KiTimeSource.manual);
    });

    testWidgets('left off, only this row gets the time', (tester) async {
      final app = await open(tester);
      await tester.enterText(_k('kimp-edit-time'), '19:30');
      await tester.pump();
      await tester.tap(_k('kimp-edit-save'));
      await tester.pumpAndSettle();
      expect(app.state.rowOf('r7')!.time, '19:30');
      expect(app.state.rowOf('r12')!.time, isNull);
    });
  });

  testWidgets('the row editor names the poster text', (tester) async {
    await pumpReview(tester, logical: const Size(412, 2200));
    final edit = _k('kimp-row-edit-r1');
    await showRow(tester, edit);
    await tester.tap(edit);
    await tester.pumpAndSettle();
    expect(find.text('Dari poster'), findsOneWidget);
    expect(find.text('Nama di poster: Ust Ahmad Ali'), findsOneWidget);
    expect(find.text('Masa'), findsWidgets);
  });
}
