// The routes of the timetable import: open only to a role that holds both content:write and assets:write, and only
// under the kind `kuliah`.

import 'package:flutter_test/flutter_test.dart';
import 'package:surau_app/app/router.dart';

import 'package:surau_app/features/live/fake_publisher.dart';
import 'package:surau_app/features/live/live_screen.dart' show livePublisherProvider;

import '../shell/harness.dart';

void main() {
  test('route paths', () {
    expect(AppRoutes.kuliahImport, '/content/kuliah/import');
    expect(AppRoutes.kuliahImportJob, '/content/kuliah/import/:jobId');
    expect(AppRoutes.kuliahImportReview, '/content/kuliah/import/:jobId/review');
    expect(AppRoutes.kuliahImportRecords, '/content/kuliah/imports');
  });

  for (final role in ['media', 'admin']) {
    testWidgets('a $role opens the import, a job, its review and the records', (tester) async {
      final h = await pumpShell(
        tester,
        roles: [role],
        overrides: [
          livePublisherProvider.overrideWithValue(FakePublisher()),
        ],
      );
      for (final path in [
        '/content/kuliah/import',
        '/content/kuliah/import/abcde12345abcde12345',
        '/content/kuliah/import/abcde12345abcde12345/review',
        '/content/kuliah/imports',
      ]) {
        h.router.go(path);
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 300));
        expect(h.location, path);
      }
    });
  }

  for (final role in ['ajk', 'treasurer', 'live']) {
    testWidgets('a $role is sent back to the list', (tester) async {
      final h = await pumpShell(tester, roles: [role]);
      h.router.go('/content/kuliah/import');
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 300));
      expect(h.location, isNot('/content/kuliah/import'));
      h.router.go('/content/kuliah/imports');
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 300));
      expect(h.location, isNot('/content/kuliah/imports'));
    });
  }

  testWidgets('another kind has no import page', (tester) async {
    final h = await pumpShell(tester, roles: ['admin']);
    h.router.go('/content/pengumuman/import');
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 300));
    expect(h.location, '/content/kuliah');
  });
}
