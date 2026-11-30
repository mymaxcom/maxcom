// The timetable import as the cloud sends it (`/api/kuliah/...`). Plain classes read strictly: a key the app does not
// know is ignored, a field of the wrong type throws a [FormatException] (never a silent default for a required field).

import '../../box/box_client.dart' show BoxError;

// ---- strict readers ----

Never _bad(String key, String want) => throw FormatException('$key: $want expected');

Map<String, dynamic> _obj(Object? v, String key) {
  if (v is Map<String, dynamic>) return v;
  if (v is Map) return Map<String, dynamic>.from(v);
  _bad(key, 'object');
}

String _str(Map<String, dynamic> j, String k) {
  final v = j[k];
  if (v is String) return v;
  _bad(k, 'string');
}

String? _strOrNull(Map<String, dynamic> j, String k) {
  final v = j[k];
  if (v == null) return null;
  if (v is String) return v;
  _bad(k, 'string or null');
}

int _int(Map<String, dynamic> j, String k) {
  final v = j[k];
  if (v is int) return v;
  if (v is num && v == v.roundToDouble()) return v.toInt();
  _bad(k, 'integer');
}

int? _intOrNull(Map<String, dynamic> j, String k) {
  if (j[k] == null) return null;
  return _int(j, k);
}

bool _bool(Map<String, dynamic> j, String k) {
  final v = j[k];
  if (v is bool) return v;
  _bad(k, 'boolean');
}

double _double(Map<String, dynamic> j, String k) {
  final v = j[k];
  if (v is num) return v.toDouble();
  _bad(k, 'number');
}

DateTime _time(Map<String, dynamic> j, String k) {
  final v = j[k];
  final t = v is String ? DateTime.tryParse(v) : null;
  if (t == null) _bad(k, 'date and time');
  return t;
}

DateTime? _timeOrNull(Map<String, dynamic> j, String k) {
  if (j[k] == null) return null;
  return _time(j, k);
}

List<Object?> _list(Map<String, dynamic> j, String k) {
  final v = j[k];
  if (v is List) return v;
  _bad(k, 'list');
}

List<String> _strings(Map<String, dynamic> j, String k) {
  final out = <String>[];
  for (final e in _list(j, k)) {
    if (e is! String) _bad(k, 'list of strings');
    out.add(e);
  }
  return out;
}

// ---- state ----

class KiState {
  const KiState({
    required this.enabled,
    required this.pdf,
    required this.imageBytes,
    required this.pdfBytes,
    required this.pdfPages,
    required this.dayUsed,
    required this.dayMax,
    required this.monthUsed,
    required this.monthMax,
    required this.nextDay,
    required this.nextMonth,
    this.active,
    this.ready,
  });

  factory KiState.fromJson(Map<String, dynamic> j) {
    final limits = _obj(j['limits'], 'limits');
    final quota = _obj(j['quota'], 'quota');
    return KiState(
      enabled: _bool(j, 'enabled'),
      pdf: _bool(j, 'pdf'),
      imageBytes: _int(limits, 'imageBytes'),
      pdfBytes: _int(limits, 'pdfBytes'),
      pdfPages: _int(limits, 'pdfPages'),
      dayUsed: _int(quota, 'dayUsed'),
      dayMax: _int(quota, 'dayMax'),
      monthUsed: _int(quota, 'monthUsed'),
      monthMax: _int(quota, 'monthMax'),
      nextDay: _time(quota, 'nextDay'),
      nextMonth: _time(quota, 'nextMonth'),
      active: j['active'] == null ? null : KiJob.fromJson(_obj(j['active'], 'active')),
      ready: j['ready'] == null ? null : KiJob.fromJson(_obj(j['ready'], 'ready')),
    );
  }

  final bool enabled;

  /// False when the cloud cannot take a PDF (the picture and camera stay).
  final bool pdf;
  final int imageBytes;
  final int pdfBytes;
  final int pdfPages;
  final int dayUsed;
  final int dayMax;
  final int monthUsed;
  final int monthMax;
  final DateTime nextDay;
  final DateTime nextMonth;
  final KiJob? active;
  final KiJob? ready;

  int get dayLeft => (dayMax - dayUsed).clamp(0, dayMax);
  int get monthLeft => (monthMax - monthUsed).clamp(0, monthMax);
}

// ---- job ----

enum KiJobStatus { queued, reading, ready, failed, confirmed, cancelled, expired }

KiJobStatus _status(Map<String, dynamic> j, String k) {
  final v = j[k];
  if (v is String) {
    for (final s in KiJobStatus.values) {
      if (s.name == v) return s;
    }
  }
  _bad(k, 'known status');
}

class KiPage {
  const KiPage(this.width, this.height, {this.index = 1});

  /// [index] is the page's own 1 based number: the cloud serves a page at `pages/<index>` (1..6).
  factory KiPage.fromJson(Map<String, dynamic> j, {int index = 1}) =>
      KiPage(_int(j, 'width'), _int(j, 'height'), index: index);

  /// 1 based, the number the cloud route `pages/<n>` takes.
  final int index;
  final int width;
  final int height;
}

class KiFailure {
  const KiFailure({required this.code, required this.retryable, this.detail = const {}});

  factory KiFailure.fromJson(Map<String, dynamic> j) {
    final d = <String, num>{};
    final raw = j['detail'];
    if (raw is Map) {
      raw.forEach((k, v) {
        if (k is String && v is num) d[k] = v;
      });
    }
    return KiFailure(code: _str(j, 'code'), retryable: _bool(j, 'retryable'), detail: d);
  }

  final String code;
  final bool retryable;
  final Map<String, num> detail;
}

class KiJob {
  const KiJob({
    required this.id,
    required this.status,
    required this.stage,
    required this.fileName,
    required this.kind,
    required this.bytes,
    required this.sha256,
    required this.pages,
    required this.createdAt,
    required this.createdByName,
    required this.expiresAt,
    this.failure,
    this.draft,
    this.faces = 0,
    this.importId,
    this.rowCount,
  });

  factory KiJob.fromJson(Map<String, dynamic> j) {
    final pages = <KiPage>[];
    for (final p in _list(j, 'pages')) {
      pages.add(KiPage.fromJson(_obj(p, 'pages'), index: pages.length + 1));
    }
    return KiJob(
      id: _str(j, 'id'),
      status: _status(j, 'status'),
      stage: _str(j, 'stage'),
      fileName: _str(j, 'fileName'),
      kind: _str(j, 'kind'),
      bytes: _int(j, 'bytes'),
      sha256: _str(j, 'sha256'),
      pages: pages,
      createdAt: _time(j, 'createdAt'),
      createdByName: _str(j, 'createdByName'),
      expiresAt: _time(j, 'expiresAt'),
      failure: j['failure'] == null ? null : KiFailure.fromJson(_obj(j['failure'], 'failure')),
      draft: j['draft'] == null ? null : KiDraft.fromJson(_obj(j['draft'], 'draft')),
      faces: j['faces'] == null ? 0 : _int(j, 'faces'),
      importId: _strOrNull(j, 'importId'),
      rowCount: j['rowCount'] is int ? j['rowCount'] as int : null,
    );
  }

  final String id;
  final KiJobStatus status;

  /// `received`, `pages`, `reading`, `matching` or `done`.
  final String stage;
  final String fileName;

  /// `jpeg`, `png` or `pdf`.
  final String kind;
  final int bytes;
  final String sha256;
  final List<KiPage> pages;
  final DateTime createdAt;
  final String createdByName;
  final DateTime expiresAt;
  final KiFailure? failure;
  final KiDraft? draft;

  /// How many face crops the cloud made: indexes 0 to faces - 1.
  final int faces;
  final String? importId;

  /// Draft row count the cloud sends for a ready job even without the draft.
  final int? rowCount;

  bool get isWorking => status == KiJobStatus.queued || status == KiJobStatus.reading;
}

// ---- draft ----

class KiRect {
  const KiRect(this.x, this.y, this.w, this.h);

  factory KiRect.fromJson(Map<String, dynamic> j) => KiRect(_int(j, 'x'), _int(j, 'y'), _int(j, 'w'), _int(j, 'h'));

  final int x;
  final int y;
  final int w;
  final int h;
}

class KiLecturer {
  const KiLecturer({required this.kind, this.id, this.candidates = const [], this.name});

  factory KiLecturer.fromJson(Map<String, dynamic> j) {
    final kind = _str(j, 'kind');
    if (!const {'existing', 'near', 'new', 'none'}.contains(kind)) _bad('kind', 'known lecturer kind');
    return KiLecturer(
      kind: kind,
      id: _strOrNull(j, 'id'),
      candidates: j['candidates'] == null ? const [] : _strings(j, 'candidates'),
      name: _strOrNull(j, 'name'),
    );
  }

  /// `existing`, `near`, `new` or `none`.
  final String kind;

  /// The stored lecturer, for `existing`.
  final String? id;

  /// Stored lecturer ids the cloud offers for `near`, best first.
  final List<String> candidates;

  /// The poster's name (`near`) or the display name of a new lecturer (`new`).
  final String? name;
}

/// The values of [KiRow.state], [KiRow.timeSource], [KiRow.slot] and the flags, as the cloud writes them.
abstract final class KiRowState {
  static const String ok = 'ok';
  static const String attention = 'attention';
  static const String blocked = 'blocked';
  static const String duplicate = 'duplicate';
  static const String notLecture = 'notLecture';
}

abstract final class KiTimeSource {
  static const String computed = 'computed';
  static const String poster = 'poster';
  static const String manual = 'manual';
  static const String missing = 'missing';
}

const List<String> kiSlots = ['subuh', 'zohor', 'asar', 'maghrib', 'isyak', 'lain'];

const Object _unset = Object();

class KiRow {
  const KiRow({
    required this.id,
    required this.date,
    required this.outsideMonth,
    required this.isLecture,
    required this.label,
    required this.slot,
    required this.time,
    required this.timeSource,
    required this.prayerTime,
    required this.topic,
    required this.lecturerText,
    required this.otherText,
    required this.lecturer,
    required this.page,
    required this.face,
    required this.faceIndex,
    required this.confidence,
    required this.duplicateOf,
    required this.state,
    required this.flags,
    required this.ticked,
  });

  factory KiRow.fromJson(Map<String, dynamic> j) {
    final slot = _str(j, 'slot');
    if (!kiSlots.contains(slot)) _bad('slot', 'known slot');
    return KiRow(
      id: _str(j, 'id'),
      date: _strOrNull(j, 'date'),
      outsideMonth: _bool(j, 'outsideMonth'),
      isLecture: _bool(j, 'isLecture'),
      label: _str(j, 'label'),
      slot: slot,
      time: _strOrNull(j, 'time'),
      timeSource: _str(j, 'timeSource'),
      prayerTime: _strOrNull(j, 'prayerTime'),
      topic: _str(j, 'topic'),
      lecturerText: _str(j, 'lecturerText'),
      otherText: _strOrNull(j, 'otherText'),
      lecturer: KiLecturer.fromJson(_obj(j['lecturer'], 'lecturer')),
      page: _int(j, 'page'),
      face: j['face'] == null ? null : KiRect.fromJson(_obj(j['face'], 'face')),
      faceIndex: _intOrNull(j, 'faceIndex'),
      confidence: _double(j, 'confidence'),
      duplicateOf: _strOrNull(j, 'duplicateOf'),
      state: _str(j, 'state'),
      flags: _strings(j, 'flags'),
      ticked: _bool(j, 'ticked'),
    );
  }

  final String id;

  /// YYYY-MM-DD, null when the poster's day is not a real date.
  final String? date;
  final bool outsideMonth;
  final bool isLecture;
  final String label;

  /// One of [kiSlots].
  final String slot;

  /// HH:mm.
  final String? time;

  /// One of [KiTimeSource].
  final String timeSource;

  /// The prayer time a computed time came from.
  final String? prayerTime;

  /// Exactly as read from the poster.
  final String topic;
  final String lecturerText;
  final String? otherText;
  final KiLecturer lecturer;

  /// 1 based page of the picture or PDF.
  final int page;
  final KiRect? face;
  final int? faceIndex;
  final double confidence;
  final String? duplicateOf;

  /// One of [KiRowState].
  final String state;
  final List<String> flags;

  /// The cloud's default tick.
  final bool ticked;

  /// A new row with the named fields changed. A nullable field given `null` is cleared.
  KiRow copyWith({
    Object? date = _unset,
    bool? outsideMonth,
    bool? isLecture,
    String? label,
    String? slot,
    Object? time = _unset,
    String? timeSource,
    Object? prayerTime = _unset,
    String? topic,
    String? lecturerText,
    Object? otherText = _unset,
    KiLecturer? lecturer,
    int? page,
    Object? face = _unset,
    Object? faceIndex = _unset,
    double? confidence,
    Object? duplicateOf = _unset,
    String? state,
    List<String>? flags,
    bool? ticked,
  }) => KiRow(
    id: id,
    date: identical(date, _unset) ? this.date : date as String?,
    outsideMonth: outsideMonth ?? this.outsideMonth,
    isLecture: isLecture ?? this.isLecture,
    label: label ?? this.label,
    slot: slot ?? this.slot,
    time: identical(time, _unset) ? this.time : time as String?,
    timeSource: timeSource ?? this.timeSource,
    prayerTime: identical(prayerTime, _unset) ? this.prayerTime : prayerTime as String?,
    topic: topic ?? this.topic,
    lecturerText: lecturerText ?? this.lecturerText,
    otherText: identical(otherText, _unset) ? this.otherText : otherText as String?,
    lecturer: lecturer ?? this.lecturer,
    page: page ?? this.page,
    face: identical(face, _unset) ? this.face : face as KiRect?,
    faceIndex: identical(faceIndex, _unset) ? this.faceIndex : faceIndex as int?,
    confidence: confidence ?? this.confidence,
    duplicateOf: identical(duplicateOf, _unset) ? this.duplicateOf : duplicateOf as String?,
    state: state ?? this.state,
    flags: flags ?? this.flags,
    ticked: ticked ?? this.ticked,
  );
}

class KiSummary {
  const KiSummary({
    required this.found,
    required this.lectures,
    required this.notLectures,
    required this.newLecturers,
    required this.duplicates,
    required this.attention,
    required this.blocked,
  });

  factory KiSummary.fromJson(Map<String, dynamic> j) => KiSummary(
    found: _int(j, 'found'),
    lectures: _int(j, 'lectures'),
    notLectures: _int(j, 'notLectures'),
    newLecturers: _int(j, 'newLecturers'),
    duplicates: _int(j, 'duplicates'),
    attention: _int(j, 'attention'),
    blocked: _int(j, 'blocked'),
  );

  final int found;
  final int lectures;
  final int notLectures;
  final int newLecturers;
  final int duplicates;
  final int attention;
  final int blocked;
}

class KiDraft {
  const KiDraft({
    required this.month,
    required this.year,
    required this.heading,
    required this.gapMinutes,
    required this.roundMinutes,
    required this.rows,
    required this.summary,
    this.prayerByDate = const {},
  });

  factory KiDraft.fromJson(Map<String, dynamic> j) {
    final rows = <KiRow>[];
    for (final r in _list(j, 'rows')) {
      rows.add(KiRow.fromJson(_obj(r, 'rows')));
    }
    final prayer = <String, Map<String, String>>{};
    final raw = j['prayerByDate'];
    if (raw != null) {
      for (final e in _obj(raw, 'prayerByDate').entries) {
        final day = <String, String>{};
        _obj(e.value, 'prayerByDate').forEach((k, v) {
          if (v is String) day[k] = v;
        });
        prayer[e.key] = day;
      }
    }
    return KiDraft(
      month: _int(j, 'month'),
      year: _int(j, 'year'),
      heading: _str(j, 'heading'),
      gapMinutes: _int(j, 'gapMinutes'),
      roundMinutes: _int(j, 'roundMinutes'),
      rows: rows,
      summary: KiSummary.fromJson(_obj(j['summary'], 'summary')),
      prayerByDate: prayer,
    );
  }

  final int month;
  final int year;
  final String heading;
  final int gapMinutes;

  /// 0, 5 or 10.
  final int roundMinutes;
  final List<KiRow> rows;
  final KiSummary summary;

  /// The five prayer times of every date from 3 days before the first row to 40 days after the last, so a time can
  /// be recomputed when the member changes a date or a slot.
  final Map<String, Map<String, String>> prayerByDate;
}

// ---- confirm ----

class KiNewLecturer {
  const KiNewLecturer({required this.key, required this.name, this.faceIndex});

  /// `[a-z0-9]{1,8}`, made on the device.
  final String key;
  final String name;

  /// An accepted face crop of the job.
  final int? faceIndex;

  Map<String, Object?> toJson() => {'key': key, 'name': name, if (faceIndex != null) 'faceIndex': faceIndex};
}

class KiConfirmRow {
  const KiConfirmRow({
    required this.id,
    required this.date,
    required this.slot,
    required this.time,
    required this.label,
    this.topic,
    this.lecturerId,
    this.newKey,
  }) : assert((lecturerId == null) != (newKey == null), 'exactly one of lecturerId or newKey');

  final String id;
  final String date;
  final String slot;
  final String time;
  final String label;
  final String? topic;

  /// A stored lecturer, or ...
  final String? lecturerId;

  /// ... the key of one of [KiConfirm.newLecturers].
  final String? newKey;

  Map<String, Object?> toJson() => {
    'id': id,
    'date': date,
    'slot': slot,
    'time': time,
    'label': label,
    if (topic != null) 'topic': topic,
    'lecturer': lecturerId != null ? {'id': lecturerId} : {'newKey': newKey},
  };
}

class KiConfirm {
  const KiConfirm({required this.sha256, required this.newLecturers, required this.rows});

  /// The job's hash, as shown.
  final String sha256;
  final List<KiNewLecturer> newLecturers;
  final List<KiConfirmRow> rows;

  Map<String, Object?> toJson() => {
    'sha256': sha256,
    'newLecturers': [for (final n in newLecturers) n.toJson()],
    'rows': [for (final r in rows) r.toJson()],
  };
}

class KiConfirmResult {
  const KiConfirmResult({
    required this.importId,
    required this.lectures,
    required this.newLecturers,
    required this.skippedDuplicate,
    required this.dateFrom,
    required this.dateTo,
    required this.repeated,
  });

  factory KiConfirmResult.fromJson(Map<String, dynamic> j) => KiConfirmResult(
    importId: _str(j, 'importId'),
    lectures: _int(j, 'lectures'),
    newLecturers: _int(j, 'newLecturers'),
    skippedDuplicate: _int(j, 'skippedDuplicate'),
    dateFrom: _str(j, 'dateFrom'),
    dateTo: _str(j, 'dateTo'),
    repeated: _bool(j, 'repeated'),
  );

  final String importId;
  final int lectures;
  final int newLecturers;
  final int skippedDuplicate;
  final String dateFrom;
  final String dateTo;

  /// The answer to a repeated confirm: nothing was written the second time.
  final bool repeated;
}

// ---- records ----

class KiRecord {
  const KiRecord({
    required this.id,
    required this.fileName,
    required this.kind,
    required this.lectures,
    required this.newLecturers,
    required this.skippedDuplicate,
    required this.dateFrom,
    required this.dateTo,
    required this.byName,
    required this.createdAt,
    this.undoneAt,
    this.undoneByName,
  });

  factory KiRecord.fromJson(Map<String, dynamic> j) => KiRecord(
    id: _str(j, 'id'),
    fileName: _str(j, 'fileName'),
    kind: _str(j, 'kind'),
    lectures: _int(j, 'lectures'),
    newLecturers: _int(j, 'newLecturers'),
    skippedDuplicate: _int(j, 'skippedDuplicate'),
    dateFrom: _str(j, 'dateFrom'),
    dateTo: _str(j, 'dateTo'),
    byName: _str(j, 'byName'),
    createdAt: _time(j, 'createdAt'),
    undoneAt: _timeOrNull(j, 'undoneAt'),
    undoneByName: _strOrNull(j, 'undoneByName'),
  );

  final String id;
  final String fileName;
  final String kind;
  final int lectures;
  final int newLecturers;
  final int skippedDuplicate;
  final String dateFrom;
  final String dateTo;
  final String byName;
  final DateTime createdAt;
  final DateTime? undoneAt;
  final String? undoneByName;

  bool get undone => undoneAt != null;
}

class KiUndoResult {
  const KiUndoResult({required this.lecturesRemoved, required this.lecturersRemoved, required this.lecturersKept});

  factory KiUndoResult.fromJson(Map<String, dynamic> j) => KiUndoResult(
    lecturesRemoved: _int(j, 'lecturesRemoved'),
    lecturersRemoved: _int(j, 'lecturersRemoved'),
    lecturersKept: _int(j, 'lecturersKept'),
  );

  final int lecturesRemoved;
  final int lecturersRemoved;
  final int lecturersKept;
}

// ---- error ----

/// A refusal or a failure of one call of the import, with the cloud's reason code. Screens branch on [code], never on
/// the wording. `offline` (no internet or the cloud cannot be reached) and `waking` (the cloud is starting, ask again
/// after [retryAfterSec]) are made by the repository; every other code is the cloud's own (`busy`, `limit_day`,
/// `limit_month`, `too_large`, `undo_blocked`, `sha_mismatch`, ...).
class KiError implements Exception {
  const KiError(this.status, this.code, {this.detail = const {}, this.retryAfterSec});

  factory KiError.fromBox(BoxError e) => KiError(
    e.status,
    e.code ?? (e.status == 503 ? 'unavailable' : 'error'),
    detail: Map<String, Object?>.from(e.detail),
    retryAfterSec: e.retryAfterSec,
  );

  const KiError.offline() : this(0, 'offline');

  const KiError.waking({int? retryAfterSec}) : this(503, 'waking', retryAfterSec: retryAfterSec);

  final int status;
  final String code;
  final Map<String, Object?> detail;
  final int? retryAfterSec;

  @override
  String toString() => 'KiError($status, $code)';
}
