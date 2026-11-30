// The time of an imported lecture: the same rule and the same vectors as core `lectureTime`.

import 'package:flutter_test/flutter_test.dart';
import 'package:surau_app/features/kuliah_import/ki_time.dart';
import 'package:surau_app/features/kuliah_import/models.dart';

KiDraft _draft({int gap = 15, int round = 5}) => KiDraft(
  month: 12,
  year: 2026,
  heading: 'Jadual Contoh',
  gapMinutes: gap,
  roundMinutes: round,
  rows: const [],
  summary: const KiSummary(found: 0, lectures: 0, notLectures: 0, newLecturers: 0, duplicates: 0, attention: 0, blocked: 0),
  prayerByDate: const {
    '2026-12-03': {'subuh': '05:56', 'zohor': '13:10', 'asar': '16:30', 'maghrib': '19:07', 'isyak': '23:50'},
  },
);

void main() {
  test('rounds 05:56 plus 15 up to 06:15', () => expect(kiLectureTime('05:56', 15, 5), '06:15'));
  test('rounds 19:07 plus 15 up to 19:25', () => expect(kiLectureTime('19:07', 15, 5), '19:25'));
  test('leaves an exact multiple alone', () => expect(kiLectureTime('19:05', 15, 5), '19:20'));
  test('round 0 adds the gap only', () => expect(kiLectureTime('19:07', 15, 0), '19:22'));
  test('round 10 rounds up to the next ten', () => expect(kiLectureTime('19:07', 15, 10), '19:30'));
  test('past 23:59 gives null', () {
    expect(kiLectureTime('23:50', 15, 5), isNull);
    expect(kiLectureTime('23:44', 15, 0), '23:59');
  });
  test('a prayer time that is not HH:mm gives null', () {
    expect(kiLectureTime('7pm', 15, 5), isNull);
    expect(kiLectureTime('25:00', 15, 5), isNull);
  });

  test('kiTimeFor computes from the prayer times of that date', () {
    final d = _draft();
    expect(kiTimeFor(d, '2026-12-03', 'maghrib'), '19:25');
    expect(kiTimeFor(d, '2026-12-03', 'subuh'), '06:15');
  });

  test('kiTimeFor is null for a date with no times, the slot lain, or a time past midnight', () {
    final d = _draft();
    expect(kiTimeFor(d, '2026-12-04', 'maghrib'), isNull);
    expect(kiTimeFor(d, '2026-12-03', 'lain'), isNull);
    expect(kiTimeFor(d, '2026-12-03', 'isyak'), isNull);
    expect(kiTimeFor(d, '2026-12-03', 'unknown'), isNull);
  });

  test('kiTimeFor follows the draft gap and rounding', () {
    expect(kiTimeFor(_draft(gap: 30, round: 0), '2026-12-03', 'maghrib'), '19:37');
  });
}
