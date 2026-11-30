// The review state of a read timetable: ticks, edits, and the confirm body it builds.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:surau_app/features/kuliah_import/models.dart';
import 'package:surau_app/features/kuliah_import/review_controller.dart';

import 'review_fixtures.dart';

const String _id = 'job0000000000000001';

Future<(ProviderContainer, KiReviewController)> _open({List<Map<String, Object?>>? rows}) async {
  final job = fixtureJob(rows: rows);
  final c = ProviderContainer(overrides: [kuliahReviewJobProvider(_id).overrideWith((ref) async => job)]);
  addTearDown(c.dispose);
  await c.read(kuliahReviewJobProvider(_id).future);
  return (c, c.read(kiReviewProvider(_id).notifier));
}

KiReviewState _st(ProviderContainer c) => c.read(kiReviewProvider(_id));

void main() {
  test('toConfirm sends only ticked lecture rows', () async {
    final (c, ctl) = await _open();
    final body = ctl.toConfirm();
    final ids = body.rows.map((r) => r.id).toList();
    // ticked and saveable: r1, r3, r4, r5, r11. Not r7 (blocked), r9 (duplicate), r10 (not a lecture), r2, r6, r8 (unticked).
    expect(ids, ['r1', 'r3', 'r4', 'r5', 'r11']);
    expect(body.sha256, 'ab' * 32);
    expect(_st(c).tickedCount, greaterThan(0));
  });

  test('one new lecturer on three rows is sent once', () async {
    final (_, ctl) = await _open();
    final body = ctl.toConfirm();
    expect(body.newLecturers, hasLength(1));
    expect(body.newLecturers.single.key, 'n1');
    final newRows = body.rows.where((r) => r.newKey != null).toList();
    expect(newRows, hasLength(3));
    expect(newRows.every((r) => r.newKey == 'n1'), isTrue);
  });

  test('a near match row cannot be confirmed until chosen', () async {
    final (c, ctl) = await _open();
    ctl.toggleTick('r2');
    expect(_st(c).ticked.contains('r2'), isFalse, reason: 'a pending row takes no tick');
    expect(ctl.toConfirm().rows.any((r) => r.id == 'r2'), isFalse);
    ctl.chooseExisting('r2', 'p2');
    expect(_st(c).ticked.contains('r2'), isTrue, reason: 'choosing ticks it');
    final row = ctl.toConfirm().rows.singleWhere((r) => r.id == 'r2');
    expect(row.lecturerId, 'p2');
    expect(_st(c).rowOf('r2')!.state, KiRowState.ok);
  });

  test('choosing a new lecturer for a near match row sends it as new', () async {
    final (_, ctl) = await _open();
    ctl.chooseNew('r2', 'Ustaz Dr Hakim Salleh');
    final body = ctl.toConfirm();
    expect(body.rows.singleWhere((r) => r.id == 'r2').newKey, isNotNull);
    expect(body.newLecturers.map((n) => n.name), contains('Ustaz Dr Hakim Salleh'));
  });

  test('a ticked red row disables Teruskan and counts it', () async {
    final (c, _) = await _open();
    expect(_st(c).blockedTicked, 1);
    expect(_st(c).canContinue, isFalse);
  });

  test('unticking the red row enables it', () async {
    final (c, ctl) = await _open();
    ctl.toggleTick('r7');
    expect(_st(c).blockedTicked, 0);
    expect(_st(c).canContinue, isTrue);
  });

  test('a face is sent only after Terima gambar', () async {
    final (_, ctl) = await _open();
    expect(ctl.toConfirm().newLecturers.single.faceIndex, isNull);
    ctl.acceptFace('r3', true);
    expect(ctl.toConfirm().newLecturers.single.faceIndex, 0);
    ctl.acceptFace('r3', false);
    expect(ctl.toConfirm().newLecturers.single.faceIndex, isNull);
  });

  test('a face is not accepted for an existing lecturer', () async {
    final (c, ctl) = await _open();
    ctl.acceptFace('r1', true);
    expect(_st(c).faces, isEmpty);
  });

  test('editing the time marks it ditetapkan', () async {
    final (c, ctl) = await _open();
    ctl.setTime('r1', '20:00');
    final r = _st(c).rowOf('r1')!;
    expect(r.time, '20:00');
    expect(r.timeSource, KiTimeSource.manual);
    expect(r.prayerTime, isNull);
  });

  test('a time that is not HH:mm is ignored', () async {
    final (c, ctl) = await _open();
    ctl.setTime('r1', '25:99');
    expect(_st(c).rowOf('r1')!.time, '19:25');
  });

  test('filling a missing time makes a red row ok', () async {
    final (c, ctl) = await _open();
    expect(_st(c).rowOf('r7')!.state, KiRowState.blocked);
    ctl.setTime('r7', '19:30');
    final r = _st(c).rowOf('r7')!;
    expect(r.state, KiRowState.attention, reason: 'still in the next month: yellow, no longer red');
    expect(r.flags, isNot(contains('no_prayer_time')));
    expect(_st(c).blockedTicked, 0);
  });

  test('choosing Maghrib on a choose_slot row computes the time from prayerByDate', () async {
    final (c, ctl) = await _open();
    expect(_st(c).rowOf('r6')!.flags, contains('choose_slot'));
    ctl.setSlot('r6', 'maghrib');
    final r = _st(c).rowOf('r6')!;
    expect(r.time, '19:25');
    expect(r.timeSource, KiTimeSource.computed);
    expect(r.prayerTime, '19:07');
    expect(r.flags, isNot(contains('choose_slot')));
    expect(r.state, KiRowState.ok);
    expect(_st(c).ticked, contains('r6'));
  });

  test('choosing Lain on a choose_slot row asks for a time', () async {
    final (c, ctl) = await _open();
    ctl.setSlot('r6', 'lain');
    final r = _st(c).rowOf('r6')!;
    expect(r.time, isNull);
    expect(r.state, KiRowState.blocked);
  });

  test('changing the date recomputes a computed time and keeps a manual one', () async {
    final (c, ctl) = await _open();
    ctl.setSlot('r1', 'subuh');
    expect(_st(c).rowOf('r1')!.time, '06:15');
    ctl.setDate('r1', '2026-12-10');
    expect(_st(c).rowOf('r1')!.time, '06:15');
    ctl.setTime('r1', '07:00');
    ctl.setDate('r1', '2026-12-11');
    final r = _st(c).rowOf('r1')!;
    expect(r.time, '07:00');
    expect(r.timeSource, KiTimeSource.manual);
  });

  test('a date with no prayer times makes a computed row red', () async {
    final (c, ctl) = await _open();
    ctl.setDate('r1', '2027-01-05');
    final r = _st(c).rowOf('r1')!;
    expect(r.time, isNull);
    expect(r.timeSource, KiTimeSource.missing);
    expect(r.state, KiRowState.blocked);
    expect(r.flags, containsAll(['no_prayer_time', 'outside_month']));
  });

  test('five near candidates are all kept in the order the cloud ranked them', () async {
    final (c, _) = await _open();
    expect(_st(c).rowOf('r2')!.lecturer.candidates, ['p1', 'p2', 'p3', 'p4', 'p5']);
  });

  test('outside month rows start unticked and yellow', () async {
    final (c, _) = await _open();
    final r = _st(c).rowOf('r8')!;
    expect(_st(c).isTicked(r), isFalse);
    expect(r.state, KiRowState.attention);
    expect(r.flags, contains('outside_month'));
  });

  test('duplicate rows start unticked and cannot be ticked', () async {
    final (c, ctl) = await _open();
    expect(_st(c).ticked, isNot(contains('r9')));
    ctl.toggleTick('r9');
    expect(_st(c).ticked, isNot(contains('r9')));
  });

  test('not lecture rows cannot be ticked', () async {
    final (c, ctl) = await _open();
    ctl.toggleTick('r10');
    expect(_st(c).ticked, isNot(contains('r10')));
  });

  test('retyping the topic clears the low confidence flag and keeps the text as typed', () async {
    final (c, ctl) = await _open();
    ctl.setTopic('r11', 'Adab dalam Islam');
    final r = _st(c).rowOf('r11')!;
    expect(r.topic, 'Adab dalam Islam');
    expect(r.flags, isNot(contains('low_topic')));
    expect(r.flags, contains('low_lecturer'));
  });

  test('the same time for every row of a month without prayer times', () async {
    final (c, ctl) = await _open();
    ctl.setTimeForMissing('2027-01', '19:30');
    final r = _st(c).rowOf('r7')!;
    expect(r.time, '19:30');
    expect(r.timeSource, KiTimeSource.manual);
  });

  test('filters list the rows they name', () async {
    final (c, ctl) = await _open();
    expect(_st(c).visible, hasLength(_st(c).countAll));
    ctl.setFilter(KiFilter.notLecture);
    expect(_st(c).visible.map((r) => r.id), ['r10']);
    ctl.setFilter(KiFilter.attention);
    expect(_st(c).visible.every((r) => r.state == 'attention' || r.state == 'blocked'), isTrue);
  });

  test('names are keyed by the normalised name', () {
    expect(kiNameKey('  Ustaz  Nazri   Othman '), 'ustaz nazri othman');
  });
}
