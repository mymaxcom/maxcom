// Golden screenshots of the main timetable import screens in English and Arabic (the Malay ones are in
// flow_goldens_test.dart and review_goldens_test.dart): pick, waiting, review (phone and wide), the row editor, the
// confirm summary and the records. The Arabic ones are the check of right to left order, of the isolation of dates,
// times and names, and of the mirrored icons. Regenerate with
// `flutter test --update-goldens test/features/kuliah_import/lang_goldens_test.dart` and look at them.

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/misc.dart' show Override;
import 'package:flutter_test/flutter_test.dart';
import 'package:surau_app/app/app_lang.dart';
import 'package:surau_app/features/kuliah_import/pick_screen.dart';
import 'package:surau_app/features/kuliah_import/timetable_pick.dart';

import '../../golden_sizes.dart';
import '../shell/harness.dart';
import 'flow_fakes.dart' as flow;
import 'review_harness.dart';

Finder _k(String key) => find.byKey(ValueKey(key));

const _langs = [AppLang.en, AppLang.ar];

Override _lang(AppLang l) => appLangStoreProvider.overrideWithValue(MemoryAppLangStore(l));

Future<void> _shot(WidgetTester tester, ShellHarness h, String name, AppLang lang, GoldenSize size) async {
  await settleImages(tester);
  await expectLater(find.byWidget(h.app), matchesGoldenFile('kimp_${name}_${lang.code}_${size.name}.png'));
}

Future<void> _openEdit(WidgetTester tester, String rowId) async {
  final edit = _k('kimp-row-edit-$rowId');
  await showRow(tester, edit);
  await tester.tap(edit);
  await tester.pumpAndSettle();
}

void main() {
  for (final lang in _langs) {
    testWidgets('pick ${lang.code}', (tester) async {
      final repo = flow.FakeKiRepo(state: flow.kiState(monthUsed: 3, dayUsed: 1));
      final (h, _, _) = await flow.pumpKi(
        tester,
        at: '/content/kuliah',
        repo: repo,
        extra: [
          _lang(lang),
          kuliahPickProvider.overrideWithValue((source) async => null),
          kuliahPickSourcesProvider.overrideWithValue(const {KiSource.camera, KiSource.gallery, KiSource.pdf}),
        ],
      );
      h.router.go('/content/kuliah/import');
      await settle(tester);
      await _shot(tester, h, 'pick', lang, GoldenSize.phone);
    });

    testWidgets('wait ${lang.code}', (tester) async {
      final repo = flow.FakeKiRepo()..script = [flow.kiJob(status: 'reading', stage: 'reading')];
      final (h, _, _) = await flow.pumpKi(
        tester,
        at: '/content/kuliah/import/${flow.kJobId}',
        repo: repo,
        extra: [_lang(lang)],
      );
      await _shot(tester, h, 'wait', lang, GoldenSize.phone);
    });

    for (final size in [GoldenSize.phone, GoldenSize.ipadMiniLandscape]) {
      testWidgets('review ${lang.code} ${size.name}', (tester) async {
        final app = await pumpReview(tester, size: size, extra: [_lang(lang)]);
        if (size == GoldenSize.ipadMiniLandscape) {
          await showRow(tester, _k('kimp-row-r3'));
          await tester.tap(_k('kimp-row-r3'));
          await tester.pump();
        }
        await _shot(tester, app.h, 'review', lang, size);
      });
    }

    testWidgets('edit ${lang.code}', (tester) async {
      final app = await pumpReview(tester, roles: ['admin'], extra: [_lang(lang)]);
      await _openEdit(tester, 'r7');
      await _shot(tester, app.h, 'edit', lang, GoldenSize.phone);
    });

    testWidgets('confirm ${lang.code}', (tester) async {
      final app = await pumpReview(tester, extra: [_lang(lang)]);
      await showRow(tester, _k('kimp-row-tick-r7'));
      await tester.tap(_k('kimp-row-tick-r7'));
      await tester.pump();
      await tester.tap(_k('kimp-continue'));
      await tester.pumpAndSettle();
      await _shot(tester, app.h, 'confirm', lang, GoldenSize.phone);
    });

    testWidgets('records ${lang.code}', (tester) async {
      final app = await pumpReview(
        tester,
        path: recordsPath,
        extra: [_lang(lang)],
        records: [
          record('imp0000000000000001', 'jadual-kuliah-disember.jpg'),
          record('imp0000000000000002', 'kuliah-bulanan-november.pdf', kind: 'pdf', lectures: 34, lecturers: 1),
          record(
            'imp0000000000000003',
            'jadual-oktober.jpg',
            lectures: 22,
            lecturers: 0,
            undoneAt: DateTime.utc(2026, 10, 12, 4),
          ),
        ],
      );
      await _shot(tester, app.h, 'records', lang, GoldenSize.phone);
    });
  }
}
