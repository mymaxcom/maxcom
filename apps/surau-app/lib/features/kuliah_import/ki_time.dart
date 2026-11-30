// The time of an imported lecture, computed the way the cloud computes it (core `lectureTime`): the prayer time plus
// the gap, rounded UP to the next multiple of the rounding. The app uses it when the member changes a date or a slot.

import 'models.dart';

final RegExp _hhmm = RegExp(r'^([01]\d|2[0-3]):([0-5]\d)$');

/// '05:56', 15, 5 gives '06:15'; '19:07', 15, 5 gives '19:25'; round 0 adds the gap only; past 23:59 gives null.
String? kiLectureTime(String prayerTime, int gapMinutes, int roundMinutes) {
  final m = _hhmm.firstMatch(prayerTime);
  if (m == null) return null;
  var total = int.parse(m.group(1)!) * 60 + int.parse(m.group(2)!) + gapMinutes;
  if (roundMinutes > 0) total = ((total + roundMinutes - 1) ~/ roundMinutes) * roundMinutes;
  if (total < 0 || total >= 24 * 60) return null;
  final h = (total ~/ 60).toString().padLeft(2, '0');
  final mm = (total % 60).toString().padLeft(2, '0');
  return '$h:$mm';
}

/// The time for a row after the member changes its date or slot: from `draft.prayerByDate[date][slot]`; null when the
/// date has no times or the slot is 'lain'.
String? kiTimeFor(KiDraft draft, String date, String slot) {
  if (slot == 'lain') return null;
  final prayer = draft.prayerByDate[date]?[slot];
  if (prayer == null) return null;
  return kiLectureTime(prayer, draft.gapMinutes, draft.roundMinutes);
}
