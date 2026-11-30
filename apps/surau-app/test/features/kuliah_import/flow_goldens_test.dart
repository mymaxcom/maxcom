// Golden screenshots of the timetable import from the lecture list to a failure (mockup screens 1 to 5), at the phone
// and the iPad mini landscape ("laptop") sizes of test/golden_sizes.dart. The names are listed in
// test/support/golden_index.dart and test/goldens/README.md.

import 'dart:async';
import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:surau_app/features/kuliah_import/cloud_door.dart';
import 'package:surau_app/features/kuliah_import/models.dart';
import 'package:surau_app/features/kuliah_import/pick_screen.dart';
import 'package:surau_app/features/kuliah_import/timetable_pick.dart';

import '../../golden_sizes.dart';
import '../shell/harness.dart';
import 'flow_fakes.dart';

const List<GoldenSize> _sizes = [GoldenSize.phone, GoldenSize.ipadMiniLandscape];

Finder _key(String k) => find.byKey(ValueKey(k));

Future<void> _shot(WidgetTester tester, ShellHarness h, String name, GoldenSize size) async {
  await settleImages(tester);
  await expectLater(
    find.byWidget(h.app),
    matchesGoldenFile('${name}_${size.name}.png'),
    reason: '$name at ${size.name}',
  );
}

KiPicked _picture() => KiPicked(
  name: 'jadual-kuliah-disember.jpg',
  bytes: fixturePosterPng(),
  contentType: 'image/jpeg',
  width: 1600,
  height: 1475,
);

/// The pick screen with the gallery answering [answer].
Future<(ShellHarness, FakeKiRepo)> _pickScreen(
  WidgetTester tester,
  GoldenSize size, {
  Object? answer,
  FakeKiRepo? repo,
  String role = 'media',
}) async {
  final r = repo ?? FakeKiRepo(state: kiState(monthUsed: 3, dayUsed: 1));
  final (h, _, _) = await pumpKi(
    tester,
    at: '/content/kuliah',
    roles: [role],
    size: size,
    repo: r,
    extra: [
      kuliahPickProvider.overrideWithValue((source) async => answer),
      kuliahPickSourcesProvider.overrideWithValue(const {KiSource.camera, KiSource.gallery, KiSource.pdf}),
    ],
  );
  h.router.go('/content/kuliah/import');
  await settle(tester);
  return (h, r);
}

Future<(ShellHarness, FakeKiRepo)> _failedJob(
  WidgetTester tester,
  GoldenSize size,
  Map<String, Object?> failure,
) async {
  final repo = FakeKiRepo()..script = [kiJob(status: 'failed', failure: failure)];
  final (h, _, _) = await pumpKi(tester, at: '/content/kuliah/import/$kJobId', size: size, repo: repo);
  return (h, repo);
}

Future<(ShellHarness, FakeKiRepo)> _refused(WidgetTester tester, GoldenSize size, KiError error) async {
  final repo = FakeKiRepo(state: kiState(monthUsed: 40, dayUsed: 10))..createError = error;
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
    size: size,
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
  for (final size in _sizes) {
    group(size.name, () {
      // ---- screen 1: the lecture list ----
      testWidgets('kimp_entry_list', (tester) async {
        final (h, _, _) = await pumpKi(tester, at: '/content/kuliah', size: size);
        await _shot(tester, h, 'kimp_entry_list', size);
      });

      testWidgets('kimp_entry_ready', (tester) async {
        final ready = kiJob(status: 'ready', stage: 'done', rows: 42, file: 'jadual-kuliah-disember.jpg');
        final (h, _, _) = await pumpKi(
          tester,
          at: '/content/kuliah',
          size: size,
          listState: kiState(ready: ready),
        );
        await _shot(tester, h, 'kimp_entry_ready', size);
      });

      testWidgets('kimp_entry_reading', (tester) async {
        final active = kiJob(status: 'reading', file: 'jadual-kuliah-disember.jpg');
        final (h, _, _) = await pumpKi(
          tester,
          at: '/content/kuliah',
          size: size,
          listState: kiState(active: active),
        );
        await _shot(tester, h, 'kimp_entry_reading', size);
      });

      // ---- screen 2: pick a file ----
      testWidgets('kimp_pick', (tester) async {
        final (h, _) = await _pickScreen(tester, size);
        await _shot(tester, h, 'kimp_pick', size);
      });

      testWidgets('kimp_pick_bottom', (tester) async {
        final (h, _) = await _pickScreen(tester, size);
        await reveal(tester, _key('kimp-privacy'));
        for (var i = 0; i < 4; i++) {
          await tester.drag(find.byType(ListView).first, const Offset(0, -400));
          await tester.pump();
        }
        await settle(tester);
        await _shot(tester, h, 'kimp_pick_bottom', size);
      });

      testWidgets('kimp_pick_chosen', (tester) async {
        final (h, _) = await _pickScreen(tester, size, answer: _picture());
        await tapRevealed(tester, _key('kimp-pick-gallery'));
        await _shot(tester, h, 'kimp_pick_chosen', size);
      });

      testWidgets('kimp_pick_toobig', (tester) async {
        final (h, _) = await _pickScreen(
          tester,
          size,
          answer: const KiPickRefused(
            'too_big',
            maxBytes: kiPdfMaxBytes,
            name: 'jadual-kuliah-2026-penuh.pdf',
            bytes: 11 * 1024 * 1024,
            isPdf: true,
          ),
        );
        await tapRevealed(tester, _key('kimp-pick-pdf'));
        await _shot(tester, h, 'kimp_pick_toobig', size);
      });

      // ---- screen 3: no cloud ----
      testWidgets('kimp_nocloud_admin', (tester) async {
        final (h, _, _) = await pumpKi(
          tester,
          size: size,
          roles: const ['admin'],
          door: FakeDoor(result: KiDoor.notLinked),
        );
        await _shot(tester, h, 'kimp_nocloud_admin', size);
      });

      testWidgets('kimp_nocloud_media', (tester) async {
        final (h, _, _) = await pumpKi(
          tester,
          size: size,
          door: FakeDoor(result: KiDoor.notLinked),
        );
        await _shot(tester, h, 'kimp_nocloud_media', size);
      });

      testWidgets('kimp_offline', (tester) async {
        final (h, _, _) = await pumpKi(
          tester,
          size: size,
          door: FakeDoor(result: KiDoor.offline),
        );
        await _shot(tester, h, 'kimp_offline', size);
      });

      // ---- screen 4: waiting ----
      testWidgets('kimp_wait_upload', (tester) async {
        final repo = FakeKiRepo(state: kiState())..createGate = Completer<void>();
        final file = KiPicked(
          name: 'jadual-kuliah-disember.jpg',
          bytes: Uint8List(1800000),
          contentType: 'image/jpeg',
          width: 1600,
          height: 1475,
        );
        final (h, _, _) = await pumpKi(
          tester,
          at: '/content/kuliah',
          size: size,
          repo: repo,
          extra: [
            kuliahPickProvider.overrideWithValue((source) async => file),
            kuliahPickSourcesProvider.overrideWithValue(const {KiSource.gallery}),
          ],
        );
        h.router.go('/content/kuliah/import');
        await settle(tester);
        await tapRevealed(tester, _key('kimp-pick-gallery'));
        await tapRevealed(tester, _key('kimp-send'));
        await _shot(tester, h, 'kimp_wait_upload', size);
        repo.createGate!.complete();
        repo.script = [kiJob()];
        await settle(tester);
      });

      testWidgets('kimp_wait_cold', (tester) async {
        final door = FakeDoor()..hold = Completer<KiDoor>();
        final (h, _, _) = await pumpKi(
          tester,
          at: '/content/kuliah/import/$kJobId',
          size: size,
          door: door,
          repo: FakeKiRepo()..script = [kiJob()],
        );
        door.waking.add(24);
        await settle(tester);
        await _shot(tester, h, 'kimp_wait_cold', size);
        door.hold!.complete(KiDoor.ready);
        await settle(tester);
      });

      testWidgets('kimp_wait_reading', (tester) async {
        final (h, _, _) = await pumpKi(
          tester,
          at: '/content/kuliah/import/$kJobId',
          size: size,
          repo: FakeKiRepo()..script = [kiJob(status: 'reading', stage: 'reading')],
        );
        await _shot(tester, h, 'kimp_wait_reading', size);
      });

      // ---- screen 5: failures ----
      testWidgets('kimp_fail_none', (tester) async {
        final (h, _) = await _failedJob(tester, size, {'code': 'no_timetable', 'retryable': false});
        await _shot(tester, h, 'kimp_fail_none', size);
      });

      testWidgets('kimp_fail_retry', (tester) async {
        final (h, _) = await _failedJob(tester, size, {'code': 'not_complete', 'retryable': true});
        await _shot(tester, h, 'kimp_fail_retry', size);
      });

      testWidgets('kimp_fail_limit_month', (tester) async {
        final (h, _) = await _refused(
          tester,
          size,
          const KiError(429, 'limit_month', detail: {'resetAt': '2026-11-30T16:00:00.000Z'}),
        );
        await _shot(tester, h, 'kimp_fail_limit_month', size);
      });

      testWidgets('kimp_fail_limit_day', (tester) async {
        final (h, _) = await _refused(
          tester,
          size,
          const KiError(429, 'limit_day', detail: {'resetAt': '2026-11-05T16:00:00.000Z'}),
        );
        await _shot(tester, h, 'kimp_fail_limit_day', size);
      });

      testWidgets('kimp_fail_busy', (tester) async {
        final (h, _) = await _refused(
          tester,
          size,
          const KiError(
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
        await _shot(tester, h, 'kimp_fail_busy', size);
      });

      testWidgets('kimp_fail_off', (tester) async {
        final (h, _) = await _refused(tester, size, const KiError(503, 'feature_off'));
        await _shot(tester, h, 'kimp_fail_off', size);
      });
    });
  }
}
