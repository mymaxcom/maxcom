// Golden screenshots of the review to records screens (mockup screens 6 to 10) at the phone and the wide size.
// Regenerate with `flutter test --update-goldens test/features/kuliah_import/review_goldens_test.dart` and look at them.

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:surau_app/features/kuliah_import/models.dart';

import '../../golden_sizes.dart';
import '../shell/harness.dart';
import 'review_harness.dart';

Finder _k(String key) => find.byKey(ValueKey(key));

const _sizes = [GoldenSize.phone, GoldenSize.ipadMiniLandscape];

Future<void> _golden(WidgetTester tester, ReviewApp app, String name, GoldenSize size) async {
  await settleImages(tester);
  await expectLater(find.byWidget(app.h.app), matchesGoldenFile('kimp_${name}_${size.name}.png'));
}

Future<void> _openEdit(WidgetTester tester, String rowId) async {
  final edit = _k('kimp-row-edit-$rowId');
  await showRow(tester, edit);
  await tester.tap(edit);
  await tester.pumpAndSettle();
}

void main() {
  for (final size in _sizes) {
    testWidgets('golden: review, top ${size.name}', (tester) async {
      final app = await pumpReview(tester, size: size);
      if (size == GoldenSize.ipadMiniLandscape) {
        await showRow(tester, _k('kimp-row-r3'));
        await tester.tap(_k('kimp-row-r3'));
        await tester.pump();
      }
      await _golden(tester, app, 'review', size);
    });

    testWidgets('golden: review, rows with a red row selected ${size.name}', (tester) async {
      final app = await pumpReview(tester, size: size);
      await showRow(tester, _k('kimp-row-r7'));
      if (size == GoldenSize.ipadMiniLandscape) {
        await tester.tap(_k('kimp-row-r7'));
        await tester.pump();
      }
      await _golden(tester, app, 'review_rows', size);
    });

    testWidgets('golden: review, needs attention ${size.name}', (tester) async {
      final app = await pumpReview(tester, size: size);
      await tester.tap(_k('kimp-filter-attention'));
      await tester.pump();
      await showRow(tester, _k('kimp-row-r2'));
      await _golden(tester, app, 'review_attention', size);
    });

    testWidgets('golden: time rule sheet ${size.name}', (tester) async {
      final app = await pumpReview(tester, size: size);
      await _openEdit(tester, 'r1');
      await tester.tap(_k('kimp-time-how'));
      await tester.pumpAndSettle();
      await _golden(tester, app, 'time_how', size);
    });

    testWidgets('golden: confirm summary ${size.name}', (tester) async {
      final app = await pumpReview(tester, size: size);
      await showRow(tester, _k('kimp-row-tick-r7'));
      await tester.tap(_k('kimp-row-tick-r7'));
      await tester.pump();
      await tester.tap(_k('kimp-continue'));
      await tester.pumpAndSettle();
      await _golden(tester, app, 'confirm', size);
    });

    testWidgets('golden: records ${size.name}', (tester) async {
      final app = await pumpReview(
        tester,
        size: size,
        path: recordsPath,
        records: [
          record('imp0000000000000001', 'jadual-kuliah-disember.jpg'),
          record('imp0000000000000002', 'kuliah-bulanan-november.pdf', kind: 'pdf', lectures: 34, lecturers: 1),
          record('imp0000000000000003', 'jadual-oktober.jpg', lectures: 22, lecturers: 0, undoneAt: DateTime.utc(2026, 10, 12, 4)),
        ],
      );
      await _golden(tester, app, 'records', size);
    });
  }

  testWidgets('golden: edit, near match phone', (tester) async {
    final app = await pumpReview(tester, logical: const Size(412, 915));
    await _openEdit(tester, 'r2');
    final scroll = find.descendant(of: find.byType(Scaffold).last, matching: find.byType(Scrollable)).first;
    await tester.drag(scroll, const Offset(0, -420));
    await tester.pump();
    await _golden(tester, app, 'edit_near', GoldenSize.phone);
  });

  testWidgets('golden: edit, new lecturer with face phone', (tester) async {
    final app = await pumpReview(tester, logical: const Size(412, 915));
    await _openEdit(tester, 'r3');
    final scroll = find.descendant(of: find.byType(Scaffold).last, matching: find.byType(Scrollable)).first;
    await tester.drag(scroll, const Offset(0, -700));
    await tester.pump();
    await tester.tap(_k('kimp-face-accept'));
    await tester.pump();
    await _golden(tester, app, 'edit_newface', GoldenSize.phone);
  });

  testWidgets('golden: edit, no prayer time phone', (tester) async {
    final app = await pumpReview(tester, roles: ['admin']);
    await _openEdit(tester, 'r7');
    await _golden(tester, app, 'edit_noprayer', GoldenSize.phone);
  });

  testWidgets('golden: done phone', (tester) async {
    final app = await pumpReview(tester);
    await showRow(tester, _k('kimp-row-tick-r7'));
    await tester.tap(_k('kimp-row-tick-r7'));
    await tester.pump();
    await tester.tap(_k('kimp-continue'));
    await tester.pumpAndSettle();
    await tester.tap(_k('kimp-confirm-save'));
    await tester.pumpAndSettle();
    expect(_k('kimp-done'), findsOneWidget);
    await _golden(tester, app, 'done', GoldenSize.phone);
  });

  testWidgets('golden: undo refused phone', (tester) async {
    final repo = FakeKiRepo()
      ..undoError = const KiError(
        409,
        'undo_blocked',
        detail: {'itemId': 'k-123', 'date': '2026-12-12', 'by': 'Ustaz Ali', 'at': '2026-11-28T10:00:00.000Z'},
      );
    final app = await pumpReview(
      tester,
      path: recordsPath,
      repo: repo,
      records: [record('imp0000000000000001', 'jadual-kuliah-disember.jpg')],
    );
    await tester.tap(_k('kimp-undo-imp0000000000000001'));
    await tester.pumpAndSettle();
    await tester.tap(find.widgetWithText(FilledButton, 'Batalkan import'));
    await tester.pumpAndSettle();
    await _golden(tester, app, 'undo_blocked', GoldenSize.phone);
  });
}
