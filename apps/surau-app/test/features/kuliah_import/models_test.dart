// The wire shapes of the timetable import (lane D of the plan), read strictly: unknown keys are ignored, a wrong
// typed field is refused.

import 'package:flutter_test/flutter_test.dart';
import 'package:surau_app/features/kuliah_import/models.dart';

Map<String, Object?> _row(String id, {Map<String, Object?>? over}) => {
  'id': id,
  'date': '2026-12-03',
  'outsideMonth': false,
  'isLecture': true,
  'label': 'Kuliah Maghrib',
  'slot': 'maghrib',
  'time': '19:25',
  'timeSource': 'computed',
  'prayerTime': '19:07',
  'topic': 'Tajuk Contoh',
  'lecturerText': 'Ustaz Ahmad bin Ali',
  'otherText': null,
  'lecturer': {'kind': 'existing', 'id': 'p1'},
  'page': 1,
  'face': {'x': 10, 'y': 20, 'w': 60, 'h': 80},
  'faceIndex': 0,
  'confidence': 0.9,
  'duplicateOf': null,
  'state': 'ok',
  'flags': <String>[],
  'ticked': true,
  ...?over,
};

Map<String, Object?> _job({String status = 'ready', Map<String, Object?>? over}) => {
  'id': 'abcde12345abcde12345',
  'status': status,
  'stage': 'done',
  'fileName': 'jadual.jpg',
  'kind': 'jpeg',
  'bytes': 123456,
  'sha256': 'f' * 64,
  'pages': [
    {'width': 1200, 'height': 1600},
  ],
  'createdAt': '2026-12-01T10:00:00.000Z',
  'createdByName': 'Ustaz Kamal Ariffin',
  'expiresAt': '2026-12-02T10:00:00.000Z',
  'draft': {
    'month': 12,
    'year': 2026,
    'heading': 'Jadual Kuliah Disember 2026',
    'gapMinutes': 15,
    'roundMinutes': 5,
    'rows': [_row('r1'), _row('r2', over: {'state': 'attention', 'flags': ['low_topic'], 'lecturer': {'kind': 'near', 'candidates': ['p2', 'p3'], 'name': 'Ust Nazri'}})],
    'summary': {'found': 2, 'lectures': 2, 'notLectures': 0, 'newLecturers': 0, 'duplicates': 0, 'attention': 1, 'blocked': 0},
    'prayerByDate': {
      '2026-12-03': {'subuh': '05:56', 'zohor': '13:10', 'asar': '16:30', 'maghrib': '19:07', 'isyak': '20:20'},
    },
  },
  'faces': 1,
  ...?over,
};

void main() {
  test('KiJob.fromJson reads a ready job with a draft', () {
    final j = KiJob.fromJson(_job());
    expect(j.status, KiJobStatus.ready);
    expect(j.pages.single.width, 1200);
    expect(j.createdAt.isUtc, isTrue);
    expect(j.faces, 1);
    final d = j.draft!;
    expect(d.rows, hasLength(2));
    expect(d.rows[0].lecturer.kind, 'existing');
    expect(d.rows[0].lecturer.id, 'p1');
    expect(d.rows[0].face!.w, 60);
    expect(d.rows[1].lecturer.candidates, ['p2', 'p3']);
    expect(d.rows[1].flags, ['low_topic']);
    expect(d.summary.attention, 1);
    expect(d.prayerByDate['2026-12-03']!['maghrib'], '19:07');
    expect(d.roundMinutes, 5);
  });

  test('fromJson ignores unknown keys and refuses a wrong typed status', () {
    final j = KiJob.fromJson(_job(over: {'surprise': {'a': 1}}));
    expect(j.fileName, 'jadual.jpg');
    expect(() => KiJob.fromJson(_job(status: 'dancing')), throwsFormatException);
    expect(() => KiJob.fromJson(_job(over: {'status': 3})), throwsFormatException);
    expect(() => KiJob.fromJson(_job(over: {'bytes': '12'})), throwsFormatException);
    expect(() => KiJob.fromJson(_job(over: {'pages': 'x'})), throwsFormatException);
  });

  test('a failed job carries its failure with a numeric detail', () {
    final j = KiJob.fromJson(_job(status: 'failed', over: {
      'draft': null,
      'failure': {'code': 'pdf_pages', 'retryable': false, 'detail': {'pages': 7}},
    }));
    expect(j.draft, isNull);
    expect(j.failure!.code, 'pdf_pages');
    expect(j.failure!.retryable, isFalse);
    expect(j.failure!.detail['pages'], 7);
  });

  test('KiState reads the quota and the two jobs', () {
    final s = KiState.fromJson({
      'enabled': true,
      'pdf': true,
      'limits': {'imageBytes': 8388608, 'pdfBytes': 10485760, 'pdfPages': 6},
      'quota': {
        'dayUsed': 1,
        'dayMax': 10,
        'monthUsed': 4,
        'monthMax': 40,
        'nextDay': '2026-12-02T16:00:00.000Z',
        'nextMonth': '2026-12-31T16:00:00.000Z',
      },
      'active': null,
      'ready': _job(),
    });
    expect(s.enabled, isTrue);
    expect(s.imageBytes, 8388608);
    expect(s.monthMax, 40);
    expect(s.nextMonth.month, 12);
    expect(s.active, isNull);
    expect(s.ready!.id, 'abcde12345abcde12345');
  });

  test('KiRow.copyWith changes only what it is given, and can clear a nullable', () {
    final r = KiRow.fromJson(_row('r1'));
    final c = r.copyWith(time: '20:00', timeSource: 'manual');
    expect(c.time, '20:00');
    expect(c.timeSource, 'manual');
    expect(c.label, r.label);
    expect(c.lecturer.id, 'p1');
    final cleared = r.copyWith(time: null);
    expect(cleared.time, isNull);
    expect(r.copyWith().time, '19:25');
  });

  test('KiConfirm writes the shape the server reads', () {
    final body = KiConfirm(
      sha256: 'a' * 64,
      newLecturers: [KiNewLecturer(key: 'n1', name: 'Ustaz Faizal Rahman', faceIndex: 0)],
      rows: [
        KiConfirmRow(id: 'r1', date: '2026-12-03', slot: 'maghrib', time: '19:25', label: 'Kuliah Maghrib', topic: 'T', lecturerId: 'p1'),
        KiConfirmRow(id: 'r2', date: '2026-12-04', slot: 'subuh', time: '06:15', label: 'Kuliah Subuh', newKey: 'n1'),
      ],
    ).toJson();
    expect(body['sha256'], 'a' * 64);
    final nl = (body['newLecturers'] as List).single as Map;
    expect(nl, {'key': 'n1', 'name': 'Ustaz Faizal Rahman', 'faceIndex': 0});
    final rows = body['rows'] as List;
    expect((rows[0] as Map)['lecturer'], {'id': 'p1'});
    expect((rows[0] as Map)['topic'], 'T');
    expect((rows[1] as Map)['lecturer'], {'newKey': 'n1'});
    expect((rows[1] as Map).containsKey('topic'), isFalse);
  });

  test('records and results read', () {
    final r = KiRecord.fromJson({
      'id': 'i1',
      'fileName': 'jadual.pdf',
      'kind': 'pdf',
      'lectures': 12,
      'newLecturers': 2,
      'skippedDuplicate': 1,
      'dateFrom': '2026-12-01',
      'dateTo': '2026-12-31',
      'byName': 'Ustaz Kamal Ariffin',
      'createdAt': '2026-12-01T10:00:00.000Z',
      'undoneAt': null,
      'undoneByName': null,
    });
    expect(r.lectures, 12);
    expect(r.undoneAt, isNull);
    final u = KiUndoResult.fromJson({'ok': true, 'lecturesRemoved': 12, 'lecturersRemoved': 1, 'lecturersKept': 1});
    expect(u.lecturersKept, 1);
    final c = KiConfirmResult.fromJson({'importId': 'i1', 'lectures': 12, 'newLecturers': 2, 'skippedDuplicate': 1, 'dateFrom': '2026-12-01', 'dateTo': '2026-12-31', 'repeated': true});
    expect(c.repeated, isTrue);
  });
}
