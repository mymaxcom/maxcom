// The review screen: the rows, the filters, the yellow and red rows, the poster with its ring, and Teruskan.

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:surau_app/features/kuliah_import/models.dart';

import '../../golden_sizes.dart';
import 'review_fixtures.dart';
import 'review_harness.dart';

Finder _tick(String id) => find.byKey(ValueKey('kimp-row-tick-$id'));
bool _ticked(WidgetTester t, String id) => t.widget<Checkbox>(_tick(id)).value == true;

void main() {
  testWidgets('the summary line and the weeks show', (tester) async {
    await pumpReview(tester);
    expect(find.text('11 baris dijumpai: 10 kuliah dan 1 bukan kuliah.'), findsOneWidget);
    expect(find.textContaining('memerlukan perhatian'), findsOneWidget);
    expect(find.byKey(const ValueKey('kimp-week-2026-11-30')), findsNothing, reason: 'clipped to the poster dates');
    // The first week runs from the first date of the poster to its Sunday.
    expect(find.text('Minggu 1: 1 Dis hingga 6 Dis'), findsOneWidget);
  });

  testWidgets('a ticked red row disables Teruskan and shows the count', (tester) async {
    await pumpReview(tester);
    expect(find.text('Betulkan atau nyahtanda 1 baris merah dahulu'), findsOneWidget);
    final button = tester.widget<FilledButton>(find.byKey(const ValueKey('kimp-continue')));
    expect(button.onPressed, isNull);
  });

  testWidgets('unticking the red row enables it', (tester) async {
    await pumpReview(tester);
    await showRow(tester, _tick('r7'));
    await tester.tap(_tick('r7'));
    await tester.pump();
    expect(find.textContaining('baris merah'), findsNothing);
    final button = tester.widget<FilledButton>(find.byKey(const ValueKey('kimp-continue')));
    expect(button.onPressed, isNotNull);
  });

  testWidgets('outside month rows arrive unticked and yellow, duplicates unticked and say Sudah ada', (tester) async {
    await pumpReview(tester);
    await showRow(tester, _tick('r8'));
    expect(_ticked(tester, 'r8'), isFalse);
    expect(find.text('Tarikh ini mungkin bukan dalam bulan jadual ini. Semak tarikh sebelum menanda.'), findsWidgets);
    await showRow(tester, _tick('r9'));
    expect(_ticked(tester, 'r9'), isFalse);
    expect(tester.widget<Checkbox>(_tick('r9')).onChanged, isNull, reason: 'a duplicate cannot be ticked');
    expect(find.text('Sudah ada dalam jadual. Tidak diimport.'), findsOneWidget);
  });

  testWidgets('not lecture rows cannot be ticked and live under their own filter', (tester) async {
    await pumpReview(tester);
    await tester.tap(find.byKey(const ValueKey('kimp-filter-notLecture')));
    await tester.pump();
    expect(find.byKey(const ValueKey('kimp-row-r10')), findsOneWidget);
    expect(find.byKey(const ValueKey('kimp-row-r1')), findsNothing);
    expect(tester.widget<Checkbox>(_tick('r10')).onChanged, isNull);
    expect(find.text('Bukan kuliah. Tidak disimpan.'), findsOneWidget);
  });

  testWidgets('the needs attention filter lists yellow and red rows only', (tester) async {
    await pumpReview(tester);
    await tester.tap(find.byKey(const ValueKey('kimp-filter-attention')));
    await tester.pump();
    expect(find.byKey(const ValueKey('kimp-row-r1')), findsNothing);
    expect(find.byKey(const ValueKey('kimp-row-r2')), findsOneWidget);
  });

  testWidgets('computed times are marked dikira and a near match row says to choose', (tester) async {
    await pumpReview(tester);
    expect(find.text('dikira'), findsWidgets);
    expect(find.text('Pilih penceramah yang dimaksudkan.'), findsOneWidget);
    expect(find.text('Kurang pasti'), findsWidgets);
  });

  testWidgets('on a phone the poster is above the rows; a tap on a row opens its editor', (tester) async {
    await pumpReview(tester);
    final poster = tester.getTopLeft(find.byKey(const ValueKey('kimp-poster')));
    final row = tester.getTopLeft(find.byKey(const ValueKey('kimp-filter-all')));
    expect(poster.dy, lessThan(row.dy));
    expect(poster.dx, lessThanOrEqualTo(row.dx));
    await showRow(tester, find.byKey(const ValueKey('kimp-row-r1')));
    await tester.tap(find.byKey(const ValueKey('kimp-row-r1')));
    await tester.pumpAndSettle();
    expect(find.byKey(const ValueKey('kimp-edit-save')), findsOneWidget);
  });

  testWidgets('on a wide screen the poster is beside the rows and a selected row is ringed at its face', (
    tester,
  ) async {
    await pumpReview(tester, size: GoldenSize.ipadMiniLandscape);
    final poster = tester.getTopLeft(find.byKey(const ValueKey('kimp-poster')));
    final row = tester.getTopLeft(find.byKey(const ValueKey('kimp-row-r1')));
    expect(poster.dx, lessThan(row.dx));
    expect(find.byKey(const ValueKey('kimp-poster-ring')), findsNothing);

    // r3 has a face rectangle: (120, 80, 60, 90) on a 1000 x 700 page.
    await showRow(tester, find.byKey(const ValueKey('kimp-row-r3')));
    await tester.tap(find.byKey(const ValueKey('kimp-row-r3')));
    await tester.pump();
    expect(
      find.byKey(const ValueKey('kimp-edit-save')),
      findsNothing,
      reason: 'a wide screen selects, it does not open',
    );
    final ring = find.byKey(const ValueKey('kimp-poster-ring'));
    expect(ring, findsOneWidget);
    final image = tester.getRect(find.byKey(const ValueKey('kimp-poster-image')));
    final r = tester.getRect(ring);
    final scale = image.width / 1000;
    expect(r.left - image.left, closeTo(120 * scale - 3, 0.6));
    expect(r.top - image.top, closeTo(80 * scale - 3, 0.6));
    expect(r.width, closeTo(60 * scale + 6, 0.6));
    expect(r.height, closeTo(90 * scale + 6, 0.6));

    // A row with no face rectangle draws no ring.
    await tester.tap(find.byKey(const ValueKey('kimp-row-r1')));
    await tester.pump();
    expect(find.byKey(const ValueKey('kimp-poster-ring')), findsNothing);
  });

  testWidgets('the zoom opens the poster larger', (tester) async {
    await pumpReview(tester);
    await tester.tap(find.byKey(const ValueKey('kimp-poster-zoom')));
    await tester.pumpAndSettle();
    expect(find.byKey(const ValueKey('kimp-zoom-close')), findsOneWidget);
  });

  testWidgets('a job that is not ready sends the person to the wait screen', (tester) async {
    final j = KiJob.fromJson({
      'id': jobId,
      'status': 'reading',
      'stage': 'reading',
      'fileName': 'jadual.jpg',
      'kind': 'jpeg',
      'bytes': 10,
      'sha256': 'ab' * 32,
      'pages': <Object?>[],
      'createdAt': '2026-11-27T09:52:00Z',
      'createdByName': 'Encik Rahim',
      'expiresAt': '2026-11-28T09:52:00Z',
    });
    final app = await pumpReview(tester, job: j);
    expect(app.h.location, '/content/kuliah/import/$jobId');
  });

  testWidgets('a draft without red rows can continue', (tester) async {
    final rows = [rowJson('r1'), rowJson('r2', date: '2026-12-02')];
    await pumpReview(
      tester,
      job: fixtureJob(id: jobId, rows: rows),
    );
    final button = tester.widget<FilledButton>(find.byKey(const ValueKey('kimp-continue')));
    expect(button.onPressed, isNotNull);
    expect(find.text('2 kuliah ditanda'), findsOneWidget);
  });
}
