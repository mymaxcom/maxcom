// The records of earlier imports: the list, the undo confirmation, a refused undo with its reason, the result.

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:surau_app/features/kuliah_import/models.dart';

import 'review_harness.dart';

Finder _k(String key) => find.byKey(ValueKey(key));

List<KiRecord> _records() => [
  record('imp0000000000000001', 'jadual-kuliah-disember.jpg'),
  record('imp0000000000000002', 'kuliah-bulanan-november.pdf', kind: 'pdf', lectures: 34, lecturers: 1),
  record('imp0000000000000003', 'jadual-oktober.jpg', lectures: 22, lecturers: 0, undoneAt: DateTime.utc(2026, 10, 12, 4)),
];

void main() {
  testWidgets('the list shows counts, range, by, when and the status of each import', (tester) async {
    await pumpReview(tester, path: recordsPath, records: _records());
    expect(find.text('Rekod import'), findsWidgets);
    expect(find.textContaining('Setiap import jadual kuliah untuk surau ini sahaja.'), findsOneWidget);
    expect(find.text('jadual-kuliah-disember.jpg'), findsOneWidget);
    expect(find.text('Aktif'), findsWidgets);
    expect(find.textContaining('Dibatalkan 12 Okt 2026'), findsOneWidget);
    expect(find.text('4 Dis 2026 hingga 2 Jan 2027'), findsWidgets);
    expect(find.text('Encik Rahim'), findsWidgets);
    expect(find.text('Batalkan import'), findsNWidgets(2), reason: 'an undone import has no button');
  });

  testWidgets('undo asks first, then calls the repository and shows the result', (tester) async {
    final app = await pumpReview(tester, path: recordsPath, records: _records());
    await tester.tap(_k('kimp-undo-imp0000000000000001'));
    await tester.pumpAndSettle();
    expect(find.text('Batalkan import?'), findsOneWidget);
    expect(find.text('37 kuliah dari jadual-kuliah-disember.jpg dibuang dari jadual dan TV.'), findsOneWidget);
    expect(find.textContaining('Kuliah yang ada sebelum import ini tidak disentuh.'), findsOneWidget);
    expect(app.repo.undoCalls, 0);
    await tester.tap(find.widgetWithText(FilledButton, 'Batalkan import'));
    await tester.pumpAndSettle();
    expect(app.repo.undoCalls, 1);
    expect(app.repo.undoneId, 'imp0000000000000001');
    expect(find.text('Import dibatalkan. 5 kuliah dan 1 penceramah dibuang.'), findsOneWidget);
    expect(_k('kimp-undo-imp0000000000000001'), findsNothing, reason: 'the record now says undone');
  });

  testWidgets('backing out of the confirmation undoes nothing', (tester) async {
    final app = await pumpReview(tester, path: recordsPath, records: _records());
    await tester.tap(_k('kimp-undo-imp0000000000000001'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Batal'));
    await tester.pumpAndSettle();
    expect(app.repo.undoCalls, 0);
  });

  testWidgets('a refused undo names the lecture, who changed it and when, and offers to open it', (tester) async {
    final repo = FakeKiRepo()
      ..undoError = const KiError(
        409,
        'undo_blocked',
        detail: {'itemId': 'k-123', 'date': '2026-12-12', 'by': 'Ustaz Ali', 'at': '2026-11-28T10:00:00.000Z'},
      );
    final app = await pumpReview(tester, path: recordsPath, records: _records(), repo: repo);
    await tester.tap(_k('kimp-undo-imp0000000000000001'));
    await tester.pumpAndSettle();
    await tester.tap(find.widgetWithText(FilledButton, 'Batalkan import'));
    await tester.pumpAndSettle();
    expect(find.text('Tidak boleh dibatalkan lagi'), findsOneWidget);
    expect(find.textContaining('kuliah 12 Dis 2026 telah dibetulkan oleh Ustaz Ali pada 28 Nov 2026'), findsOneWidget);
    expect(find.textContaining('Kuliah lain dari import ini kekal.'), findsOneWidget);
    expect(find.text('Buka kuliah 12 Dis 2026'), findsOneWidget);
    // The record is unchanged.
    expect(_k('kimp-undo-imp0000000000000001'), findsOneWidget);
    await tester.tap(_k('kimp-undo-blocked-open'));
    await tester.pumpAndSettle();
    expect(app.h.location, '/content/kuliah/k-123');
  });

  testWidgets('Faham closes the refusal', (tester) async {
    final repo = FakeKiRepo()
      ..undoError = const KiError(409, 'undo_blocked', detail: {'itemId': 'k-123', 'date': '2026-12-12', 'by': 'Ustaz Ali', 'at': '2026-11-28T10:00:00.000Z'});
    await pumpReview(tester, path: recordsPath, records: _records(), repo: repo);
    await tester.tap(_k('kimp-undo-imp0000000000000001'));
    await tester.pumpAndSettle();
    await tester.tap(find.widgetWithText(FilledButton, 'Batalkan import'));
    await tester.pumpAndSettle();
    await tester.tap(_k('kimp-undo-blocked-ok'));
    await tester.pumpAndSettle();
    expect(_k('kimp-undo-blocked'), findsNothing);
  });

  testWidgets('a failure to reach the cloud shows a calm message and keeps the record', (tester) async {
    final repo = FakeKiRepo()..undoError = const KiError.offline();
    await pumpReview(tester, path: recordsPath, records: _records(), repo: repo);
    await tester.tap(_k('kimp-undo-imp0000000000000001'));
    await tester.pumpAndSettle();
    await tester.tap(find.widgetWithText(FilledButton, 'Batalkan import'));
    await tester.pumpAndSettle();
    expect(_k('kimp-undo-failed'), findsOneWidget);
    expect(find.text('Import belum dibatalkan'), findsOneWidget);
    expect(find.text('Tidak dapat membatalkan import sekarang. Semak sambungan internet dan cuba lagi.'), findsOneWidget);
    expect(find.text('Sesuatu tidak kena. Cuba lagi.'), findsNothing);
    // Cuba lagi asks again without the confirm; it goes through once the cloud answers.
    repo.undoError = null;
    await tester.tap(_k('kimp-undo-failed-retry'));
    await tester.pumpAndSettle();
    expect(_k('kimp-undo-failed'), findsNothing);
    expect(repo.undoCalls, 2);
  });
}
