// A fake repository and a pump for the review, edit, confirm and records screens: the whole app over the fake box, with
// the cloud's job, pictures and records answered from memory. Neutral names only.

import 'dart:async';
import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/misc.dart' show Override;
import 'package:flutter_test/flutter_test.dart';
import 'package:image/image.dart' as img;
import 'package:surau_app/features/kuliah_import/models.dart';
import 'package:surau_app/features/live/fake_publisher.dart';
import 'package:surau_app/features/live/live_screen.dart' show livePublisherProvider;
import 'package:surau_app/features/kuliah_import/poster_view.dart';
import 'package:surau_app/features/kuliah_import/providers.dart';
import 'package:surau_app/features/kuliah_import/records_screen.dart';
import 'package:surau_app/features/kuliah_import/repository.dart';
import 'package:surau_app/features/kuliah_import/review_controller.dart';

import '../../golden_sizes.dart';
import '../shell/harness.dart';
import 'review_fixtures.dart';

const String jobId = 'job0000000000000001';
const String reviewPath = '/content/kuliah/import/$jobId/review';
const String recordsPath = '/content/kuliah/imports';

/// The cloud as the screens see it.
class FakeKiRepo implements KuliahImportRepository {
  int confirmCalls = 0;
  KiConfirm? lastConfirm;
  Object? confirmError;
  Completer<void>? confirmGate;
  KiConfirmResult confirmResult = const KiConfirmResult(
    importId: 'imp0000000000000001',
    lectures: 5,
    newLecturers: 1,
    skippedDuplicate: 1,
    dateFrom: '2026-12-01',
    dateTo: '2026-12-09',
    repeated: false,
  );

  int undoCalls = 0;
  String? undoneId;
  Object? undoError;
  List<KiRecord> records = [];

  @override
  Future<KiConfirmResult> confirm(String jobId, KiConfirm body) async {
    confirmCalls++;
    lastConfirm = body;
    await confirmGate?.future;
    final e = confirmError;
    if (e != null) throw e;
    return confirmResult;
  }

  @override
  Future<List<KiRecord>> imports() async => records;

  @override
  Future<KiUndoResult> undo(String importId) async {
    undoCalls++;
    undoneId = importId;
    final e = undoError;
    if (e != null) throw e;
    records = [
      for (final r in records)
        if (r.id == importId)
          KiRecord(
            id: r.id,
            fileName: r.fileName,
            kind: r.kind,
            lectures: r.lectures,
            newLecturers: r.newLecturers,
            skippedDuplicate: r.skippedDuplicate,
            dateFrom: r.dateFrom,
            dateTo: r.dateTo,
            byName: r.byName,
            createdAt: r.createdAt,
            undoneAt: DateTime.utc(2026, 11, 28, 2),
            undoneByName: 'Encik Rahim',
          )
        else
          r,
    ];
    return const KiUndoResult(lecturesRemoved: 5, lecturersRemoved: 1, lecturersKept: 0);
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => throw UnimplementedError('${invocation.memberName}');
}

/// A calendar like poster, 1000 x 700, so goldens show something under the ring.
Uint8List posterPng({int w = 1000, int h = 700}) {
  final im = img.Image(width: w, height: h);
  img.fill(im, color: img.ColorRgb8(250, 246, 236));
  img.fillRect(im, x1: 0, y1: 0, x2: w, y2: 90, color: img.ColorRgb8(6, 48, 43));
  const cols = 7;
  const rowsN = 5;
  final cw = w ~/ cols;
  final ch = (h - 100) ~/ rowsN;
  for (var r = 0; r < rowsN; r++) {
    for (var c = 0; c < cols; c++) {
      final x = c * cw + 4;
      final y = 100 + r * ch + 4;
      img.drawRect(im, x1: x, y1: y, x2: x + cw - 8, y2: y + ch - 8, color: img.ColorRgb8(150, 170, 165));
      img.fillCircle(im, x: x + cw ~/ 2, y: y + ch ~/ 2 - 8, radius: 22, color: img.ColorRgb8(205, 170, 130));
    }
  }
  return Uint8List.fromList(img.encodePng(im));
}

Uint8List facePng() {
  final im = img.Image(width: 60, height: 90);
  img.fill(im, color: img.ColorRgb8(225, 215, 195));
  img.fillCircle(im, x: 30, y: 40, radius: 22, color: img.ColorRgb8(205, 170, 130));
  img.fillRect(im, x1: 8, y1: 62, x2: 52, y2: 90, color: img.ColorRgb8(45, 55, 85));
  return Uint8List.fromList(img.encodePng(im));
}

Map<String, KiStoredLecturer> storedLecturers() => {
  'p1': const KiStoredLecturer(id: 'p1', name: 'Ustaz Ahmad bin Ali', hasPhoto: false),
  'p2': const KiStoredLecturer(id: 'p2', name: 'Ustaz Kamal Ariffin', hasPhoto: true),
  'p3': const KiStoredLecturer(id: 'p3', name: 'Ustaz Faizal Rahman', hasPhoto: false),
  'p4': const KiStoredLecturer(id: 'p4', name: 'Ustaz Dr Hakim Salleh', hasPhoto: false),
  'p5': const KiStoredLecturer(id: 'p5', name: 'Ustaz Dr Hakim Saleh', hasPhoto: false),
};

class ReviewApp {
  ReviewApp(this.h, this.repo, this.jobReads);

  final ShellHarness h;
  final FakeKiRepo repo;

  /// How many times the cloud was asked for the job.
  final List<int> jobReads;

  ProviderContainer get c => h.container;
  KiReviewState get state => c.read(kiReviewProvider(jobId));
}

/// Opens [path] (the review by default) for a Media person on [size].
Future<ReviewApp> pumpReview(
  WidgetTester tester, {
  KiJob? job,
  FakeKiRepo? repo,
  GoldenSize size = GoldenSize.phone,
  String path = reviewPath,
  List<KiRecord>? records,
  Size? logical,
  List<String> roles = const ['media'],
  List<Override> extra = const [],
  Future<Uint8List> Function(String jobId, int page)? pageLoader,
}) async {
  final fake = repo ?? FakeKiRepo();
  if (records != null) fake.records = records;
  final j = job ?? fixtureJob(id: jobId);
  final reads = <int>[];
  final page = posterPng();
  final face = facePng();
  final h = await pumpShell(
    tester,
    roles: roles,
    size: size,
    overrides: [
      livePublisherProvider.overrideWithValue(FakePublisher()),
      kuliahImportRepositoryProvider.overrideWithValue(fake),
      kuliahReviewJobProvider(jobId).overrideWith((ref) async {
        reads.add(reads.length + 1);
        return j;
      }),
      kuliahImportRecordsProvider.overrideWith((ref) async => fake.imports()),
      kiStoredLecturersProvider.overrideWithValue(storedLecturers()),
      kiPageBytesProvider.overrideWith((ref, key) async => pageLoader == null ? page : pageLoader(key.$1, key.$2)),
      kiFaceBytesProvider.overrideWith((ref, key) async => face),
      ...extra,
    ],
  );
  if (logical != null) {
    tester.view.physicalSize = logical * goldenPixelRatio;
    await tester.pump();
  }
  h.router.go(path);
  await tester.pump();
  await tester.pump(const Duration(milliseconds: 300));
  await settleImages(tester);
  return ReviewApp(h, fake, reads);
}

/// Scrolls the review's rows (up or down) until [finder] is on screen.
Future<void> showRow(WidgetTester tester, Finder finder, {double step = 200}) async {
  final rows = find.descendant(of: find.byKey(const ValueKey('kimp-rows')), matching: find.byType(Scrollable));
  final scrollable = rows.evaluate().isNotEmpty ? rows.first : find.byType(Scrollable).first;
  for (var i = 0; i < 40; i++) {
    if (finder.evaluate().isNotEmpty) {
      final r = tester.getRect(finder.first);
      final view = tester.view.physicalSize / tester.view.devicePixelRatio;
      if (r.top > 100 && r.bottom < view.height - 140) break;
      await tester.drag(scrollable, Offset(0, r.top <= 100 ? step : -step));
    } else {
      await tester.drag(scrollable, Offset(0, -step));
    }
    await tester.pump();
  }
}

KiRecord record(
  String id,
  String file, {
  String kind = 'jpeg',
  int lectures = 37,
  int lecturers = 2,
  DateTime? undoneAt,
}) => KiRecord(
  id: id,
  fileName: file,
  kind: kind,
  lectures: lectures,
  newLecturers: lecturers,
  skippedDuplicate: 3,
  dateFrom: '2026-12-04',
  dateTo: '2027-01-02',
  byName: 'Encik Rahim',
  createdAt: DateTime.utc(2026, 11, 27, 13, 52),
  undoneAt: undoneAt,
);
