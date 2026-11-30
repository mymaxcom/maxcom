// The poster pages are asked for by their own 1 based number: the cloud serves `pages/1` to `pages/6` and answers
// `pages/0` with not found, so the first page of every job used to fail to load.

import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:surau_app/box/box_client.dart';
import 'package:surau_app/features/kuliah_import/cloud_door.dart';
import 'package:surau_app/features/kuliah_import/models.dart';
import 'package:surau_app/features/kuliah_import/repository.dart';

import 'review_fixtures.dart';
import 'review_harness.dart';

class _Cloud implements KiCloud {
  _Cloud(this.client);

  @override
  final BoxClient client;
  @override
  final String token = 'cloud-token';
}

KuliahImportRepository _repo(List<String> paths) => KuliahImportRepository(
  _Cloud(
    BoxClient(
      Uri.parse('https://api.example.test'),
      MockClient((r) async {
        paths.add(r.url.path);
        return http.Response.bytes(posterPng(w: 20, h: 14), 200);
      }),
    ),
  ),
);

void main() {
  test('KiPage.index is the page number from 1, as the cloud serves it', () {
    for (final n in [1, 3]) {
      final job = fixtureJob(pageCount: n);
      expect(job.pages.map((p) => p.index).toList(), [for (var i = 1; i <= n; i++) i]);
    }
    // A job as the cloud sends it has no index in its page objects: it comes from the position.
    final raw = KiJob.fromJson(
      jsonDecode(
        jsonEncode({
          'id': 'job0000000000000001',
          'status': 'reading',
          'stage': 'reading',
          'fileName': 'a.pdf',
          'kind': 'pdf',
          'bytes': 10,
          'sha256': 'ab' * 32,
          'pages': [
            {'width': 10, 'height': 20},
            {'width': 10, 'height': 20},
          ],
          'createdAt': '2026-11-27T09:52:00Z',
          'createdByName': 'Encik Rahim',
          'expiresAt': '2026-11-28T09:52:00Z',
        }),
      ) as Map<String, dynamic>,
    );
    expect(raw.pages.map((p) => p.index).toList(), [1, 2]);
  });

  for (final n in [1, 3]) {
    testWidgets('the review asks the cloud for pages/1..$n of a $n page job, never pages/0', (tester) async {
      final paths = <String>[];
      final repo = _repo(paths);
      final job = fixtureJob(id: jobId, pageCount: n);
      await pumpReview(tester, job: job, pageLoader: repo.page);
      for (var i = 1; i < n; i++) {
        await tester.tap(find.byKey(const ValueKey('kimp-poster-next')));
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 100));
      }
      final pages = paths.where((p) => p.contains('/pages/')).toSet().toList()..sort();
      expect(pages, [for (var i = 1; i <= n; i++) '/api/kuliah/import/jobs/$jobId/pages/$i']);
      expect(paths.any((p) => p.endsWith('/pages/0')), isFalse);
    });
  }
}
