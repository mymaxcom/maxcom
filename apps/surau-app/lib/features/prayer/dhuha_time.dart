// The Dhuha time of one day, by the same rule as core's `dhuhaTimeOf`
// (packages/core/src/prayer/dhuha.ts): the day's own time when it is a real
// HH:mm strictly between syuruk and zohor, else syuruk plus the minutes the
// surau set for Dhuha. Derived at use; nothing is written back.

final RegExp _hhmm = RegExp(r'^([01]\d|2[0-3]):([0-5]\d)$');

/// Minutes after syuruk when the box has no value for the surau.
const int dhuhaDefaultMinutesAfterSyuruk = 28;

int _toMin(String t) => int.parse(t.substring(0, 2)) * 60 + int.parse(t.substring(3, 5));

String _toHhmm(int m) =>
    '${(m ~/ 60).toString().padLeft(2, '0')}:${(m % 60).toString().padLeft(2, '0')}';

/// The Dhuha time and whether it was worked out here; null when it cannot be
/// (no readable syuruk or zohor, or the worked-out time would not fall before zohor).
({String time, bool computed})? dhuhaTimeOfDay(
  Map<String, String> times,
  String? sourceDhuha, {
  int minutesAfterSyuruk = dhuhaDefaultMinutesAfterSyuruk,
}) {
  final syuruk = times['syuruk'];
  final zohor = times['zohor'];
  if (syuruk == null || zohor == null || !_hhmm.hasMatch(syuruk) || !_hhmm.hasMatch(zohor)) return null;
  final sy = _toMin(syuruk);
  final zo = _toMin(zohor);
  if (sourceDhuha != null && _hhmm.hasMatch(sourceDhuha)) {
    final d = _toMin(sourceDhuha);
    if (sy < d && d < zo) return (time: sourceDhuha, computed: false);
  }
  final m = minutesAfterSyuruk > 0 ? minutesAfterSyuruk : dhuhaDefaultMinutesAfterSyuruk;
  final c = sy + m;
  if (c >= zo) return null;
  return (time: _toHhmm(c), computed: true);
}

/// `dhuha.minutesAfterSyuruk` out of the box's settings map (feature key to its settings), or the default.
int dhuhaMinutesFromSettings(Object? settings) {
  if (settings is Map) {
    final f = settings['dhuha'];
    if (f is Map) {
      final m = f['minutesAfterSyuruk'];
      if (m is num && m > 0) return m.round();
    }
  }
  return dhuhaDefaultMinutesAfterSyuruk;
}
