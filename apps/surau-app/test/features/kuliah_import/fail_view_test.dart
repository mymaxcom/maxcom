// Every failure of the timetable import by the cloud's reason code, from a failed job (the wait screen) and from a
// refused upload (the pick screen).

import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:surau_app/features/kuliah_import/models.dart';
import 'package:surau_app/features/kuliah_import/pick_screen.dart';
import 'package:surau_app/features/kuliah_import/timetable_pick.dart';

import '../shell/harness.dart';
import 'flow_fakes.dart';

const String _job = '/content/kuliah/import/$kJobId';

Finder _key(String k) => find.byKey(ValueKey(k));

/// The wait screen over a job that failed with [code].
Future<(ShellHarness, FakeKiRepo)> _failedJob(
  WidgetTester tester,
  String code, {
  bool retryable = false,
  Map<String, Object?>? detail,
}) async {
  final repo = FakeKiRepo()
    ..script = [
      kiJob(status: 'failed', failure: {'code': code, 'retryable': retryable, 'detail': ?detail}),
    ];
  final (h, _, _) = await pumpKi(tester, at: _job, repo: repo);
  return (h, repo);
}

/// The pick screen after a file was sent and the cloud answered [error].
Future<(ShellHarness, FakeKiRepo)> _refusedUpload(WidgetTester tester, KiError error) async {
  final repo = FakeKiRepo()..createError = error;
  final file = KiPicked(
    name: 'jadual-kuliah-disember.pdf',
    bytes: Uint8List(2000),
    contentType: 'application/pdf',
    width: 0,
    height: 0,
  );
  final (h, _, _) = await pumpKi(
    tester,
    at: '/content/kuliah',
    repo: repo,
    extra: [
      kuliahPickProvider.overrideWithValue((source) async => file),
      kuliahPickSourcesProvider.overrideWithValue(const {KiSource.pdf}),
    ],
  );
  h.router.go('/content/kuliah/import');
  await settle(tester);
  await tapRevealed(tester, _key('kimp-pick-pdf'));
  await tapRevealed(tester, _key('kimp-send'));
  return (h, repo);
}

void main() {
  group('a failed job', () {
    testWidgets('no_timetable lists the usual reasons and offers another file', (tester) async {
      final (h, _) = await _failedJob(tester, 'no_timetable');
      expect(find.text('Tiada jadual kuliah dijumpai'), findsOneWidget);
      expect(find.text('Fail ini tidak mempunyai tarikh dan nama penceramah yang boleh dibaca.'), findsOneWidget);
      expect(find.text('Sebab biasa'), findsOneWidget);
      expect(find.text('Gambar terpotong: seluruh jadual tidak kelihatan.'), findsOneWidget);
      expect(find.text('Jadual ditulis tangan.'), findsOneWidget);
      expect(_key('kimp-retry'), findsNothing, reason: 'the same file would read the same');
      expect(_key('kimp-add-one'), findsOneWidget);
      await tapRevealed(tester, _key('kimp-pick-other'));
      expect(h.location, '/content/kuliah/import');
    });

    testWidgets('not_complete says the file is kept, and retry is the same job', (tester) async {
      final (_, repo) = await _failedJob(tester, 'not_complete', retryable: true);
      expect(find.text('Bacaan tidak selesai'), findsOneWidget);
      expect(find.textContaining('Awan MAXCOM tidak dapat menyiapkan bacaan jadual ini sekarang.'), findsOneWidget);
      expect(find.text('Cuba lagi tidak dikira sebagai fail baharu.'), findsOneWidget);
      await tapRevealed(tester, _key('kimp-retry'));
      expect(repo.retried, [kJobId]);
      expect(repo.created, isEmpty, reason: 'a retry is not a new file');
    });

    testWidgets('pdf_pages names the number of pages and says it was not counted', (tester) async {
      await _failedJob(tester, 'pdf_pages', detail: {'pages': 9, 'max': 6});
      expect(
        find.text(
          'PDF ini ada 9 halaman. Had 6 halaman. Simpan halaman jadual sahaja sebagai PDF baharu, atau ambil gambar jadual.',
        ),
        findsOneWidget,
      );
      expect(find.text('Fail ini tidak dikira dalam baki bulan ini.'), findsOneWidget);
      expect(_key('kimp-pick-other'), findsOneWidget);
    });

    testWidgets('a PDF that cannot be opened is the wrong kind of file', (tester) async {
      await _failedJob(tester, 'pdf_encrypted');
      expect(find.text('Fail ini bukan gambar atau PDF yang boleh dibaca.'), findsOneWidget);
    });

    testWidgets('an unknown code shows Bacaan tidak selesai without the file sentence', (tester) async {
      await _failedJob(tester, 'reader_unavailable');
      expect(find.text('Bacaan tidak selesai'), findsOneWidget);
      expect(find.textContaining('Fail anda masih disimpan'), findsNothing);
      expect(_key('kimp-add-one'), findsOneWidget);
    });
  });

  group('a refused upload', () {
    testWidgets('limit_month gives the day the feature is usable again', (tester) async {
      await _refusedUpload(tester, const KiError(429, 'limit_month', detail: {'resetAt': '2026-11-30T16:00:00.000Z'}));
      expect(find.text('Had bulanan surau ini sudah dicapai'), findsOneWidget);
      expect(
        find.textContaining(
          'Surau ini sudah menghantar 40 fail bulan ini. Import jadual boleh digunakan semula pada 1 Dis 2026,',
        ),
        findsOneWidget,
      );
      expect(_key('kimp-fail-meter'), findsOneWidget);
      expect(_key('kimp-add-one'), findsOneWidget);
      expect(_key('kimp-back'), findsOneWidget);
    });

    testWidgets('limit_day gives the time to try again', (tester) async {
      await _refusedUpload(tester, const KiError(429, 'limit_day', detail: {'resetAt': '2026-11-05T16:00:00.000Z'}));
      expect(find.text('Had harian sudah dicapai'), findsOneWidget);
      expect(
        find.textContaining('Surau ini sudah menghantar 10 fail hari ini. Cuba semula 6 Nov 2026'),
        findsOneWidget,
      );
    });

    testWidgets('busy names who sent the other file and opens it', (tester) async {
      final (h, _) = await _refusedUpload(
        tester,
        KiError(
          409,
          'busy',
          detail: {
            'jobId': kJobId,
            'fileName': 'jadual-disember-v2.jpg',
            'by': 'Encik Rahim',
            'at': '2026-11-04T13:38:00.000Z',
          },
        ),
      );
      expect(find.text('Satu jadual lain sedang dibaca'), findsOneWidget);
      expect(
        find.text(
          'Encik Rahim menghantar jadual-disember-v2.jpg pada 4 Nov 2026, 9:38 malam. Satu jadual dibaca pada satu masa untuk setiap surau.',
        ),
        findsOneWidget,
      );
      await tapRevealed(tester, _key('kimp-busy-open'));
      expect(h.location, _job);
    });

    testWidgets('busy with an odd job id offers no link', (tester) async {
      await _refusedUpload(
        tester,
        const KiError(
          409,
          'busy',
          detail: {'jobId': '../x', 'fileName': 'a.jpg', 'by': 'Encik Rahim', 'at': '2026-11-04T13:38:00.000Z'},
        ),
      );
      expect(_key('kimp-busy-open'), findsNothing);
      expect(_key('kimp-back'), findsOneWidget);
    });

    testWidgets('feature_off says it is down for now and keeps the manual way', (tester) async {
      await _refusedUpload(tester, const KiError(503, 'feature_off'));
      expect(find.text('Import jadual dimatikan sementara'), findsOneWidget);
      expect(
        find.text('MAXCOM sedang menyelenggara bacaan jadual. Kuliah masih boleh ditambah satu per satu.'),
        findsOneWidget,
      );
      expect(_key('kimp-add-one'), findsOneWidget);
    });

    for (final code in ['server_busy', 'limit_global', 'reader_unavailable']) {
      testWidgets('$code says Bacaan tidak selesai and lets the person try again', (tester) async {
        final (_, repo) = await _refusedUpload(tester, KiError(503, code));
        expect(find.text('Bacaan tidak selesai'), findsOneWidget);
        expect(find.textContaining('Fail anda masih disimpan'), findsNothing);
        repo.createError = null;
        repo.script = [kiJob()];
        await tapRevealed(tester, _key('kimp-retry'));
        expect(repo.created, hasLength(2), reason: 'the same file is sent again');
      });
    }

    testWidgets('the generic rate limit says to wait and shows the seconds', (tester) async {
      final (_, repo) = await _refusedUpload(tester, const KiError(429, 'too_many', retryAfterSec: 12));
      expect(find.text('Bacaan tidak selesai'), findsOneWidget);
      expect(find.text('Terlalu banyak percubaan. Tunggu sebentar dan cuba lagi.'), findsOneWidget);
      expect(_key('kimp-wait-seconds'), findsOneWidget);
      expect(find.text('12 saat'), findsOneWidget);
      repo.createError = null;
      repo.script = [kiJob()];
      await tapRevealed(tester, _key('kimp-retry'));
      expect(repo.created, hasLength(2));
    });

    testWidgets('too_large from the cloud says the file is over the limit', (tester) async {
      await _refusedUpload(tester, const KiError(413, 'too_large', detail: {'max': 8388608}));
      expect(find.text('Fail ini melebihi 8 MB.'), findsOneWidget);
    });

    testWidgets('no internet while sending shows the offline view and Cuba lagi sends again', (tester) async {
      final (_, repo) = await _refusedUpload(tester, const KiError.offline());
      expect(find.text('Awan MAXCOM tidak dapat dihubungi'), findsOneWidget);
      repo.createError = null;
      repo.script = [kiJob()];
      await tapRevealed(tester, _key('kimp-retry'));
      expect(repo.created, hasLength(2));
    });
  });
}
