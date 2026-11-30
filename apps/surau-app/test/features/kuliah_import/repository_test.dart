// The calls of the timetable import: always to the cloud's client with the cloud's token, errors as [KiError] with
// the cloud's code, and the watch loop of a reading job.

import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:surau_app/box/box_client.dart';
import 'package:surau_app/features/kuliah_import/cloud_door.dart';
import 'package:surau_app/features/kuliah_import/models.dart';
import 'package:surau_app/features/kuliah_import/repository.dart';

final Uri _cloud = Uri.parse('https://api.example.test');

class _Cloud implements KiCloud {
  _Cloud(this.client);

  @override
  final BoxClient client;
  @override
  final String token = 'cloud-token';
}

Map<String, Object?> _job(String status, {String id = 'abcde12345abcde12345', Map<String, Object?>? over}) => {
  'id': id,
  'status': status,
  'stage': status == 'ready' ? 'done' : 'reading',
  'fileName': 'jadual.jpg',
  'kind': 'jpeg',
  'bytes': 10,
  'sha256': 'f' * 64,
  'pages': [
    {'width': 100, 'height': 200},
  ],
  'createdAt': '2026-12-01T10:00:00.000Z',
  'createdByName': 'Ustaz Kamal Ariffin',
  'expiresAt': '2026-12-02T10:00:00.000Z',
  ...?over,
};

http.Response _json(Object body, [int status = 200, Map<String, String>? headers]) =>
    http.Response(jsonEncode(body), status, headers: {'content-type': 'application/json', ...?headers});

KuliahImportRepository _repo(Future<http.Response> Function(http.Request) handler, {List<Duration>? waits}) =>
    KuliahImportRepository(
      _Cloud(BoxClient(_cloud, MockClient(handler))),
      pollEvery: const Duration(seconds: 3),
      delay: (d) async => waits?.add(d),
    );

void main() {
  test('warm posts an empty body to the warm path with the cloud token and swallows every failure', () async {
    for (final answer in <Future<http.Response> Function(http.Request)>[
      (r) async => _json({'ok': true}, 202),
      (r) async => _json({'code': 'not_found'}, 404),
      (r) async => _json({'code': 'busy'}, 409),
      (r) async => _json({'code': 'waking'}, 503, {'retry-after': '5'}),
      (r) async => throw http.ClientException('connection lost'),
    ]) {
      final seen = <http.Request>[];
      final repo = _repo((r) async {
        seen.add(r);
        return answer(r);
      });
      await repo.warm();
      expect(seen, hasLength(1));
      expect(seen.single.method, 'POST');
      expect(seen.single.url.path, '/api/kuliah/import/warm');
      expect(seen.single.headers['authorization'], 'Bearer cloud-token');
    }
  });

  test('repository sends every call to the cloud origin and never to the box', () async {
    final seen = <http.Request>[];
    final repo = _repo((r) async {
      seen.add(r);
      final p = r.url.path;
      if (p.endsWith('/state')) {
        return _json({
          'enabled': true,
          'pdf': true,
          'limits': {'imageBytes': 8388608, 'pdfBytes': 10485760, 'pdfPages': 6},
          'quota': {
            'dayUsed': 0,
            'dayMax': 10,
            'monthUsed': 0,
            'monthMax': 40,
            'nextDay': '2026-12-02T16:00:00.000Z',
            'nextMonth': '2026-12-31T16:00:00.000Z',
          },
          'active': null,
          'ready': null,
        });
      }
      if (p.contains('/pages/') || p.contains('/faces/')) return http.Response.bytes([1, 2, 3], 200);
      if (p.endsWith('/confirm')) {
        return _json({
          'importId': 'i1',
          'lectures': 1,
          'newLecturers': 0,
          'skippedDuplicate': 0,
          'dateFrom': '2026-12-01',
          'dateTo': '2026-12-01',
          'repeated': false,
        });
      }
      if (p.endsWith('/imports')) return _json({'imports': <Object>[]});
      if (p.endsWith('/undo')) {
        return _json({'ok': true, 'lecturesRemoved': 1, 'lecturersRemoved': 0, 'lecturersKept': 0});
      }
      return _json({'job': _job('reading')});
    });
    await repo.state();
    await repo.job('j1');
    expect(await repo.page('j1', 1), Uint8List.fromList([1, 2, 3]));
    expect(await repo.face('j1', 2), Uint8List.fromList([1, 2, 3]));
    await repo.retry('j1');
    await repo.cancel('j1');
    await repo.confirm('j1', const KiConfirm(sha256: 'x', newLecturers: [], rows: []));
    await repo.imports();
    await repo.undo('i1');
    await repo.create(Uint8List.fromList([1, 2]), 'a.jpg', 'image/jpeg');
    expect(seen, hasLength(10));
    for (final r in seen) {
      expect(r.url.origin, _cloud.origin, reason: r.url.toString());
      expect(r.headers['authorization'], 'Bearer cloud-token');
    }
    expect(seen.map((r) => '${r.method} ${r.url.path}').toList(), [
      'GET /api/kuliah/import/state',
      'GET /api/kuliah/import/jobs/j1',
      'GET /api/kuliah/import/jobs/j1/pages/1',
      'GET /api/kuliah/import/jobs/j1/faces/2',
      'POST /api/kuliah/import/jobs/j1/retry',
      'POST /api/kuliah/import/jobs/j1/cancel',
      'POST /api/kuliah/import/jobs/j1/confirm',
      'GET /api/kuliah/imports',
      'POST /api/kuliah/imports/i1/undo',
      'POST /api/kuliah/import/jobs',
    ]);
  });

  test('create posts raw bytes with the name in the query, percent encoded', () async {
    http.Request? got;
    final repo = _repo((r) async {
      got = r;
      return _json({'job': _job('queued')}, 202);
    });
    final bytes = Uint8List.fromList(List.generate(150000, (i) => i % 251));
    final progress = <int>[];
    final job = await repo.create(
      bytes,
      'Jadual Disember (1) & lagi.jpg',
      'image/jpeg',
      onProgress: (s, t) {
        expect(t, bytes.length);
        progress.add(s);
      },
    );
    expect(job.status, KiJobStatus.queued);
    expect(got!.method, 'POST');
    expect(got!.url.path, '/api/kuliah/import/jobs');
    expect(got!.url.query, contains('%20'));
    expect(got!.url.query, contains('%26'));
    expect(got!.url.queryParameters['name'], 'Jadual Disember (1) & lagi.jpg');
    expect(got!.headers['content-type'], 'image/jpeg');
    expect(got!.bodyBytes, bytes);
    expect(progress, isNotEmpty);
    expect(progress.last, bytes.length);
    expect(progress, orderedEquals([...progress]..sort()));
  });

  test('a pdf is posted as application/pdf', () async {
    String? type;
    final repo = _repo((r) async {
      type = r.headers['content-type'];
      return _json({'job': _job('queued')}, 202);
    });
    await repo.create(Uint8List.fromList([37, 80, 68, 70]), 'jadual.pdf', 'application/pdf');
    expect(type, 'application/pdf');
  });

  test('watch stops on ready', () async {
    final seq = [_job('queued'), _job('reading'), _job('ready')];
    var n = 0;
    final waits = <Duration>[];
    final repo = _repo((r) async => _json({'job': seq[n++]}), waits: waits);
    final got = await repo.watch('j1').toList();
    expect(got.map((j) => j.status), [KiJobStatus.queued, KiJobStatus.reading, KiJobStatus.ready]);
    expect(waits, [const Duration(seconds: 3), const Duration(seconds: 3)]);
  });

  for (final end in ['failed', 'cancelled', 'confirmed', 'expired']) {
    test('watch stops on $end', () async {
      final seq = [_job('reading'), _job(end)];
      var n = 0;
      final repo = _repo((r) async => _json({'job': seq[n++]}));
      final got = await repo.watch('j1').toList();
      expect(got.last.status.name, end);
      expect(got, hasLength(2));
      expect(n, 2);
    });
  }

  test('watch waits out a waking answer', () async {
    var n = 0;
    final waits = <Duration>[];
    final repo = _repo((r) async {
      n++;
      if (n == 1) {
        return _json(
          {
            'errors': ['Awan sedang dihidupkan'],
            'code': 'waking',
          },
          503,
          {'retry-after': '7'},
        );
      }
      if (n == 2) return _json({'job': _job('reading')});
      return _json({'job': _job('ready')});
    }, waits: waits);
    final got = await repo.watch('j1').toList();
    expect(got.map((j) => j.status), [KiJobStatus.reading, KiJobStatus.ready]);
    expect(waits.first, const Duration(seconds: 7));
    expect(n, 3);
  });

  test('errors carry the server code and detail', () async {
    final repo = _repo((r) async {
      if (r.url.path.endsWith('/confirm')) {
        return _json({
          'errors': ['Satu lagi sedang dibaca'],
          'code': 'busy',
          'detail': {'jobId': 'zz', 'fileName': 'a.jpg', 'by': 'Ustaz Kamal Ariffin', 'at': '2026-12-01T10:00:00.000Z'},
        }, 409);
      }
      return _json(
        {
          'errors': ['Had harian'],
          'code': 'limit_day',
          'detail': {'resetAt': '2026-12-02T16:00:00.000Z'},
        },
        429,
        {'retry-after': '3600'},
      );
    });
    await expectLater(
      repo.confirm('j1', const KiConfirm(sha256: 'x', newLecturers: [], rows: [])),
      throwsA(
        isA<KiError>()
            .having((e) => e.code, 'code', 'busy')
            .having((e) => e.status, 'status', 409)
            .having((e) => e.detail['jobId'], 'jobId', 'zz'),
      ),
    );
    await expectLater(
      repo.create(Uint8List.fromList([1]), 'a.jpg', 'image/jpeg'),
      throwsA(
        isA<KiError>()
            .having((e) => e.code, 'code', 'limit_day')
            .having((e) => e.detail['resetAt'], 'resetAt', '2026-12-02T16:00:00.000Z')
            .having((e) => e.retryAfterSec, 'retry', 3600),
      ),
    );
  });

  test('create waits out server_busy and sends the same file again', () async {
    var n = 0;
    final waits = <Duration>[];
    final repo = _repo((r) async {
      n++;
      if (n < 3) {
        return _json(
          {
            'errors': ['Sibuk'],
            'code': 'server_busy',
          },
          503,
          {'retry-after': '5'},
        );
      }
      return _json({'job': _job('queued')}, 201);
    }, waits: waits);
    final job = await repo.create(Uint8List.fromList([1, 2]), 'a.jpg', 'image/jpeg');
    expect(job.id, isNotEmpty);
    expect(n, 3);
    expect(waits, [const Duration(seconds: 5), const Duration(seconds: 5)]);
  });

  test('create gives up on server_busy after three tries', () async {
    var n = 0;
    final waits = <Duration>[];
    final repo = _repo((r) async {
      n++;
      return _json(
        {
          'errors': ['Sibuk'],
          'code': 'server_busy',
        },
        503,
        {'retry-after': '5'},
      );
    }, waits: waits);
    await expectLater(
      repo.create(Uint8List.fromList([1]), 'a.jpg', 'image/jpeg'),
      throwsA(isA<KiError>().having((e) => e.code, 'code', 'server_busy').having((e) => e.retryAfterSec, 'retry', 5)),
    );
    expect(n, 3);
    expect(waits, hasLength(2));
  });

  test('the generic rate limit is too_many with its wait (limit codes keep their own, see the errors test)', () async {
    final repo = _repo(
      (r) async => _json(
        {
          'errors': ['Terlalu banyak'],
        },
        429,
        {'retry-after': '12'},
      ),
    );
    await expectLater(
      repo.create(Uint8List.fromList([1]), 'a.jpg', 'image/jpeg'),
      throwsA(isA<KiError>().having((e) => e.code, 'code', 'too_many').having((e) => e.retryAfterSec, 'retry', 12)),
    );
    await expectLater(repo.state(), throwsA(isA<KiError>().having((e) => e.code, 'code', 'too_many')));
  });

  test('a 503 from the cloud edge is waking, a socket error is offline', () async {
    final repo = _repo(
      (r) async => _json(
        {
          'errors': ['x'],
          'code': 'waking',
        },
        503,
        {'retry-after': '12'},
      ),
    );
    await expectLater(
      repo.state(),
      throwsA(isA<KiError>().having((e) => e.code, 'code', 'waking').having((e) => e.retryAfterSec, 'retry', 12)),
    );
    final off = _repo((r) async => throw const SocketException('no route'));
    await expectLater(off.state(), throwsA(isA<KiError>().having((e) => e.code, 'code', 'offline')));
    await expectLater(
      off.create(Uint8List.fromList([1]), 'a.jpg', 'image/jpeg'),
      throwsA(isA<KiError>().having((e) => e.code, 'code', 'offline')),
    );
  });

  test('a session that ended is reported with its own code', () async {
    final repo = _repo(
      (r) async => _json({
        'errors': ['Sesi tamat'],
        'code': 'session_expired',
      }, 401),
    );
    await expectLater(repo.state(), throwsA(isA<KiError>().having((e) => e.status, 'status', 401)));
  });

  test('a malformed answer is an error, not a crash', () async {
    final repo = _repo(
      (r) async => _json({
        'job': {'id': 5},
      }),
    );
    await expectLater(repo.job('j1'), throwsA(isA<KiError>().having((e) => e.code, 'code', 'bad_answer')));
  });
}
