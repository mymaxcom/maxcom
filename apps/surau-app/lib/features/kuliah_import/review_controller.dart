// The state of the review of one read timetable: the rows with the member's edits, ticks, accepted pictures and chosen
// lecturers. It lives in memory for the job id (a reopened screen finds the edits again) and is rebuilt from the job when
// the app starts afresh. Nothing is sent until [KiReviewController.toConfirm] builds the confirm body from the ticked
// lecture rows.

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../screens/widgets/box_read.dart' show boxJsonProvider;
import '../../content/editors/content_form.dart' show contentPath, parseItems, refName;
import 'cloud_door.dart' show KiDoor;
import 'ki_time.dart';
import 'models.dart';
import 'providers.dart';
import 'repository.dart' show KuliahImportRepository;

// ---- the lecturers already stored ----

/// A stored lecturer as the review needs it: the name behind an id the cloud offers, and whether a picture exists.
class KiStoredLecturer {
  const KiStoredLecturer({required this.id, required this.name, required this.hasPhoto});

  final String id;
  final String name;
  final bool hasPhoto;
}

/// The stored lecturers by id, read from the box's content list (the same list the lecture editor uses).
final kiStoredLecturersProvider = Provider<Map<String, KiStoredLecturer>>((ref) {
  final read = ref.watch(boxJsonProvider(contentPath('penceramah'))).value;
  final out = <String, KiStoredLecturer>{};
  if (read == null) return out;
  for (final x in parseItems(read.value)) {
    final id = x['id'];
    if (id is! String) continue;
    final photo = x['photoAssetId'];
    out[id] = KiStoredLecturer(id: id, name: refName(x), hasPhoto: photo is String && photo.isNotEmpty);
  }
  return out;
});

// ---- flags ----

/// The flags the cloud writes (see core `DraftFlag`).
abstract final class KiFlag {
  static const String lowTopic = 'low_topic';
  static const String lowLecturer = 'low_lecturer';
  static const String nearMatch = 'near_match';
  static const String newLecturer = 'new_lecturer';
  static const String outsideMonth = 'outside_month';
  static const String noPrayerTime = 'no_prayer_time';
  static const String badDate = 'bad_date';
  static const String noLecturer = 'no_lecturer';
  static const String pastDate = 'past_date';
  static const String chooseSlot = 'choose_slot';

  static const Set<String> blocking = {badDate, noLecturer, noPrayerTime};
}

final RegExp _hhmm = RegExp(r'^([01]\d|2[0-3]):([0-5]\d)$');
final RegExp _isoDate = RegExp(r'^\d{4}-\d{2}-\d{2}$');

bool kiValidTime(String v) => _hhmm.hasMatch(v);

/// The cloud refuses a new lecturer whose name has fewer than this many characters (and so the whole save).
const int kiMinNameLength = 3;

/// True when [name] is too short for a new lecturer (counted in characters, as the cloud counts).
bool kiNameTooShort(String name) => name.trim().runes.length < kiMinNameLength;

/// A row with a new lecturer whose name is too short: red, it must be fixed before Teruskan.
bool kiShortNewName(KiRow r) => r.isLecture && r.lecturer.kind == 'new' && kiNameTooShort(r.lecturer.name ?? '');

/// How far from today a date may lie: the cloud refuses a date further away than this.
const int kiDateWindowDays = 400;

/// The first and last day the date picker offers: [kiDateWindowDays] either side of [today].
({DateTime first, DateTime last}) kiDateWindow(DateTime today) {
  final t = DateTime(today.year, today.month, today.day);
  return (
    first: DateTime(t.year, t.month, t.day - kiDateWindowDays),
    last: DateTime(t.year, t.month, t.day + kiDateWindowDays),
  );
}

/// A lecture row that may be opened for editing: every lecture row except an "already there" one, which only a
/// "lain" row can leave (by a different time, see [kiSetTime]).
bool kiCanEdit(KiRow r) => r.isLecture && (r.state != KiRowState.duplicate || r.slot == 'lain');

/// True when the member still has to pick the lecturer or the slot of a lecture row (a yellow row that cannot be ticked).
bool kiPending(KiRow r) =>
    r.isLecture &&
    r.state != KiRowState.duplicate &&
    (r.flags.contains(KiFlag.nearMatch) || r.flags.contains(KiFlag.chooseSlot));

/// Name key of a new lecturer: one new lecturer used on many rows is created once.
String kiNameKey(String name) => name.trim().toLowerCase().replaceAll(RegExp(r'\s+'), ' ');

/// The flags, the state and the time source of [r] after an edit. Duplicates and not lecture rows keep their state.
KiRow kiRefresh(KiRow r) {
  if (!r.isLecture || r.state == KiRowState.duplicate) return r;
  final flags = <String>[
    for (final f in r.flags)
      if (!const {
        KiFlag.badDate,
        KiFlag.noLecturer,
        KiFlag.noPrayerTime,
        KiFlag.nearMatch,
        KiFlag.newLecturer,
      }.contains(f))
        f,
  ];
  final date = r.date;
  if (date == null || !_isoDate.hasMatch(date)) flags.add(KiFlag.badDate);
  if (date != null && r.time == null && !flags.contains(KiFlag.chooseSlot)) flags.add(KiFlag.noPrayerTime);
  switch (r.lecturer.kind) {
    case 'none':
      flags.add(KiFlag.noLecturer);
    case 'near':
      flags.add(KiFlag.nearMatch);
    case 'new':
      flags.add(KiFlag.newLecturer);
  }
  final String state;
  if (flags.any(KiFlag.blocking.contains)) {
    state = KiRowState.blocked;
  } else if (flags.any((f) => f != KiFlag.pastDate)) {
    state = KiRowState.attention;
  } else {
    state = KiRowState.ok;
  }
  return r.copyWith(flags: flags, state: state);
}

// ---- edits of one row (pure) ----

/// The time a row takes after a change of date or slot: kept when the member or the poster set it, else computed from
/// the prayer times of the draft (null and `missing` when the date has none).
KiRow _retime(KiDraft d, KiRow r) {
  if (r.timeSource == KiTimeSource.manual || r.timeSource == KiTimeSource.poster) return r;
  final date = r.date;
  final t = date == null ? null : kiTimeFor(d, date, r.slot);
  if (t == null) {
    return r.copyWith(time: null, timeSource: KiTimeSource.missing, prayerTime: null);
  }
  return r.copyWith(time: t, timeSource: KiTimeSource.computed, prayerTime: d.prayerByDate[date]?[r.slot]);
}

KiRow kiSetDate(KiDraft d, KiRow r, String date) {
  final parsed = _isoDate.hasMatch(date) ? DateTime.tryParse(date) : null;
  if (parsed == null) return kiRefresh(r.copyWith(date: null));
  final outside = parsed.month != d.month || parsed.year != d.year;
  final flags = [...r.flags]..remove(KiFlag.outsideMonth);
  if (outside) flags.add(KiFlag.outsideMonth);
  return kiRefresh(_retime(d, r.copyWith(date: date, outsideMonth: outside, flags: flags)));
}

KiRow kiSetSlot(KiDraft d, KiRow r, String slot) {
  final flags = [...r.flags]..remove(KiFlag.chooseSlot);
  return kiRefresh(_retime(d, r.copyWith(slot: slot, flags: flags)));
}

KiRow kiSetLabel(KiRow r, String label) => r.copyWith(label: label.trim().isEmpty ? r.label : label.trim());

/// A time the member typed: it becomes `manual` ("ditetapkan"). An empty text clears it. A text that is not HH:mm is
/// ignored (the field says so).
KiRow kiSetTime(KiRow r, String text) {
  final t = text.trim();
  if (t.isEmpty) return kiRefresh(r.copyWith(time: null, timeSource: KiTimeSource.missing, prayerTime: null));
  if (!kiValidTime(t)) return r;
  if (r.state == KiRowState.duplicate) {
    // Only a "lain" lecture is told apart by its time: the cloud keeps the same lecture twice at two times. A time
    // that differs from the one read frees the row to be saved as a new lecture.
    if (r.slot != 'lain' || t == r.time) return r;
    return kiRefresh(
      r.copyWith(state: KiRowState.ok, duplicateOf: null, time: t, timeSource: KiTimeSource.manual, prayerTime: null),
    );
  }
  return kiRefresh(r.copyWith(time: t, timeSource: KiTimeSource.manual, prayerTime: null));
}

KiRow kiSetTopic(KiRow r, String topic) {
  final flags = [...r.flags]..remove(KiFlag.lowTopic);
  return kiRefresh(r.copyWith(topic: topic.trim(), flags: flags));
}

KiRow kiChooseExisting(KiRow r, String id) {
  final flags = [...r.flags]..remove(KiFlag.lowLecturer);
  return kiRefresh(
    r.copyWith(
      lecturer: KiLecturer(kind: 'existing', id: id),
      flags: flags,
    ),
  );
}

KiRow kiChooseNew(KiRow r, String name) {
  final flags = [...r.flags]..remove(KiFlag.lowLecturer);
  final clean = name.trim();
  if (clean.isEmpty) {
    return kiRefresh(
      r.copyWith(
        lecturer: const KiLecturer(kind: 'none'),
        flags: flags,
      ),
    );
  }
  return kiRefresh(
    r.copyWith(
      lecturer: KiLecturer(kind: 'new', name: clean),
      flags: flags,
    ),
  );
}

// ---- state ----

enum KiFilter { all, attention, notLecture }

class KiReviewState {
  const KiReviewState({
    required this.job,
    required this.draft,
    required this.rows,
    required this.ticked,
    required this.faces,
    this.filter = KiFilter.all,
    this.selected,
    this.saving = false,
  });

  final KiJob job;
  final KiDraft draft;

  /// The rows with the member's edits, in the cloud's order.
  final List<KiRow> rows;

  /// Ids of the rows the member (or the cloud's default) ticked.
  final Set<String> ticked;

  /// Ids of the rows whose picture the member accepted ("Terima gambar").
  final Set<String> faces;
  final KiFilter filter;

  /// The row outlined on the poster.
  final String? selected;
  final bool saving;

  KiReviewState copyWith({
    List<KiRow>? rows,
    Set<String>? ticked,
    Set<String>? faces,
    KiFilter? filter,
    Object? selected = _unset,
    bool? saving,
  }) => KiReviewState(
    job: job,
    draft: draft,
    rows: rows ?? this.rows,
    ticked: ticked ?? this.ticked,
    faces: faces ?? this.faces,
    filter: filter ?? this.filter,
    selected: identical(selected, _unset) ? this.selected : selected as String?,
    saving: saving ?? this.saving,
  );

  static const Object _unset = Object();

  KiRow? rowOf(String id) {
    for (final r in rows) {
      if (r.id == id) return r;
    }
    return null;
  }

  bool isTicked(KiRow r) => ticked.contains(r.id);

  /// Whether the row may carry a tick at all: not a "not a lecture" row, not one that already exists, and not a row
  /// whose lecturer or slot is still to be chosen.
  bool canTick(KiRow r) => r.isLecture && r.state != KiRowState.duplicate && !kiPending(r);

  /// A ticked row that stops Teruskan: red.
  int get blockedTicked =>
      rows.where((r) => isTicked(r) && canTick(r) && (r.state == KiRowState.blocked || kiShortNewName(r))).length;

  /// The ticked rows that would be saved.
  List<KiRow> get toSave => [
    for (final r in rows)
      if (isTicked(r) &&
          canTick(r) &&
          r.state != KiRowState.blocked &&
          !kiShortNewName(r) &&
          r.date != null &&
          r.time != null)
        r,
  ];

  int get tickedCount => rows.where((r) => isTicked(r) && canTick(r)).length;

  bool get canContinue => !saving && blockedTicked == 0 && toSave.isNotEmpty;

  int get countAll => rows.where((r) => r.isLecture).length;
  int get countAttention =>
      rows.where((r) => r.isLecture && (r.state == KiRowState.attention || r.state == KiRowState.blocked)).length;
  int get countNotLecture => rows.where((r) => !r.isLecture).length;
  int get countDuplicates => rows.where((r) => r.state == KiRowState.duplicate).length;

  /// Distinct new lecturers among the lecture rows that would be saved.
  int get newLecturerCount => {
    for (final r in toSave)
      if (r.lecturer.kind == 'new') kiNameKey(r.lecturer.name ?? ''),
  }.length;

  List<KiRow> get visible => switch (filter) {
    KiFilter.all => [
      for (final r in rows)
        if (r.isLecture) r,
    ],
    KiFilter.attention => [
      for (final r in rows)
        if (r.isLecture && (r.state == KiRowState.attention || r.state == KiRowState.blocked)) r,
    ],
    KiFilter.notLecture => [
      for (final r in rows)
        if (!r.isLecture) r,
    ],
  };
}

/// What [KiReviewController.toConfirm] asks the cloud to save, with the picture choices made.
class KiReviewController extends Notifier<KiReviewState> {
  KiReviewController(this.jobId);

  final String jobId;

  @override
  KiReviewState build() {
    final job = ref.watch(kuliahReviewJobProvider(jobId)).requireValue;
    final draft = job.draft;
    if (draft == null) throw StateError('the job has no draft');
    return KiReviewState(
      job: job,
      draft: draft,
      rows: draft.rows,
      ticked: {
        for (final r in draft.rows)
          if (r.ticked && r.isLecture && r.state != KiRowState.duplicate) r.id,
      },
      faces: const {},
    );
  }

  void setFilter(KiFilter f) => state = state.copyWith(filter: f);

  void select(String? id) => state = state.copyWith(selected: id);

  void toggleTick(String id) {
    final r = state.rowOf(id);
    if (r == null || !state.canTick(r)) return;
    final t = {...state.ticked};
    if (!t.remove(id)) t.add(id);
    state = state.copyWith(ticked: t);
  }

  /// Replaces a row by [edited] (made with the `kiSet...` functions), keeps the tick sensible and records the picture
  /// choice. A row whose pending choice (lecturer or slot) was just made is ticked, unless it lies in the next month.
  void commit(KiRow edited, {bool? faceAccepted}) {
    final before = state.rowOf(edited.id);
    if (before == null) return;
    final rows = [for (final r in state.rows) r.id == edited.id ? edited : r];
    final ticked = {...state.ticked};
    if (kiPending(before) && !kiPending(edited) && !edited.flags.contains(KiFlag.outsideMonth) && edited.isLecture) {
      ticked.add(edited.id);
    }
    // A "lain" row freed from "already there" by a different time is ticked, as a choice just made.
    if (before.state == KiRowState.duplicate && edited.state != KiRowState.duplicate && edited.isLecture) {
      ticked.add(edited.id);
    }
    if (!state.copyWith(rows: rows).canTick(edited)) ticked.remove(edited.id);
    final faces = {...state.faces};
    if (faceAccepted != null) faceAccepted ? faces.add(edited.id) : faces.remove(edited.id);
    if (edited.lecturer.kind != 'new') faces.remove(edited.id);
    state = state.copyWith(rows: rows, ticked: ticked, faces: faces);
  }

  // Field level edits, each one a [commit] of the matching pure function.
  void setDate(String id, String date) => _edit(id, (d, r) => kiSetDate(d, r, date));
  void setSlot(String id, String slot) => _edit(id, (d, r) => kiSetSlot(d, r, slot));
  void setLabel(String id, String label) => _edit(id, (d, r) => kiSetLabel(r, label));
  void setTime(String id, String text) => _edit(id, (d, r) => kiSetTime(r, text));
  void setTopic(String id, String topic) => _edit(id, (d, r) => kiSetTopic(r, topic));
  void chooseExisting(String id, String lecturerId) => _edit(id, (d, r) => kiChooseExisting(r, lecturerId));
  void chooseNew(String id, String name) => _edit(id, (d, r) => kiChooseNew(r, name));

  void _edit(String id, KiRow Function(KiDraft, KiRow) f) {
    final r = state.rowOf(id);
    if (r != null) commit(f(state.draft, r));
  }

  void acceptFace(String id, bool accepted) {
    final r = state.rowOf(id);
    if (r == null || r.faceIndex == null || r.lecturer.kind != 'new') return;
    final faces = {...state.faces};
    accepted ? faces.add(id) : faces.remove(id);
    state = state.copyWith(faces: faces);
  }

  /// Sets one time on every row of [yearMonth] ('2027-01') that has no prayer time, as `manual` ("ditetapkan").
  void setTimeForMissing(String yearMonth, String time) {
    if (!kiValidTime(time)) return;
    final rows = [
      for (final r in state.rows)
        if (r.isLecture &&
            r.state != KiRowState.duplicate &&
            r.time == null &&
            r.date != null &&
            r.date!.startsWith(yearMonth) &&
            !r.flags.contains(KiFlag.chooseSlot))
          kiSetTime(r, time)
        else
          r,
    ];
    state = state.copyWith(rows: rows);
  }

  void setSaving(bool v) => state = state.copyWith(saving: v);

  /// The confirm body: ticked lecture rows only. A new lecturer used on many rows is created once, keyed `n1`, `n2`, ...
  /// by the normalised name; its picture is sent only when the member accepted one.
  KiConfirm toConfirm() {
    final keys = <String, String>{};
    final names = <String, String>{};
    final faceIdx = <String, int>{};
    final rows = <KiConfirmRow>[];
    for (final r in state.toSave) {
      String? newKey;
      String? lecturerId;
      if (r.lecturer.kind == 'existing') {
        lecturerId = r.lecturer.id;
      } else if (r.lecturer.kind == 'new') {
        final name = (r.lecturer.name ?? '').trim();
        final nk = kiNameKey(name);
        newKey = keys.putIfAbsent(nk, () => 'n${keys.length + 1}');
        names.putIfAbsent(newKey, () => name);
        if (state.faces.contains(r.id) && r.faceIndex != null) faceIdx.putIfAbsent(newKey, () => r.faceIndex!);
      }
      if (lecturerId == null && newKey == null) continue;
      rows.add(
        KiConfirmRow(
          id: r.id,
          date: r.date!,
          slot: r.slot,
          time: r.time!,
          label: r.label,
          topic: r.topic.isEmpty ? null : r.topic,
          lecturerId: lecturerId,
          newKey: newKey,
        ),
      );
    }
    return KiConfirm(
      sha256: state.job.sha256,
      newLecturers: [
        for (final e in names.entries) KiNewLecturer(key: e.key, name: e.value, faceIndex: faceIdx[e.key]),
      ],
      rows: rows,
    );
  }
}

/// The repository once the door to the cloud is open (it is opened here when it is not: the review and the records can
/// be reached from the list strip or a link with the door still closed).
Future<KuliahImportRepository> kuliahDoorOpen(Ref ref) async {
  final door = ref.watch(kuliahCloudDoorProvider);
  final repo = ref.watch(kuliahImportRepositoryProvider);
  if (door == null || repo == null) throw const KiError.offline();
  if (!door.isOpen) {
    final r = await door.open();
    if (r != KiDoor.ready) throw const KiError.offline();
  }
  return repo;
}

/// The job of a review, read once from the cloud.
final kuliahReviewJobProvider = FutureProvider.autoDispose.family<KiJob, String>(retry: (_, _) => null, (
  ref,
  id,
) async {
  final repo = await kuliahDoorOpen(ref);
  return repo.job(id);
});

/// The review state of a job, kept for the whole run of the app (not auto disposed) so a reopened review finds the
/// member's edits. Read it only after [kuliahReviewJobProvider] has a value.
final kiReviewProvider = NotifierProvider.family<KiReviewController, KiReviewState, String>(KiReviewController.new);

/// Whether an error is a refusal the review treats as "the file changed": reload the job.
bool kiIsShaMismatch(Object e) => e is KiError && e.code == 'sha_mismatch';
