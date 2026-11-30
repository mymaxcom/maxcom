/** Contract of the lecture timetable import: limits, the shape the timetable reader returns, and the draft the member checks. */

export const KI_LIMITS = {
  imageBytes: 8 * 1024 * 1024, pdfBytes: 10 * 1024 * 1024, pdfPages: 6, pageMaxSide: 2000,
  resultBytes: 256 * 1024, textLayerChars: 60_000, rows: 120,
  label: 60, topic: 200, lecturer: 120, heading: 200, other: 300, fileName: 120,
  perDay: 10, perMonth: 40, perSurauActive: 1, totalReading: 1, globalPerDay: 150,
  jobTtlMs: 24 * 3_600_000, readTimeoutMs: 180_000, maxRetries: 2, lowConfidence: 0.75,
} as const;

/** Whole pixels on the page image. */
export interface Rect { x: number; y: number; w: number; h: number }
export interface PageSize { width: number; height: number }

/**
 * What the reader writes (result.json), after validation. Raw shape:
 * { month, year, heading, imageWidth, imageHeight, rows: [{ day, otherMonth, isLecture, label, topic, lecturer, otherText, face: {x,y,w,h}, confidence }] }
 * `timeText` and `page` are optional additions (absent: null and 1).
 */
export interface ReaderRow {
  day: number; otherMonth: boolean; isLecture: boolean;
  /** May be ''. */
  label: string;
  topic: string; lecturer: string;
  otherText: string | null; timeText: string | null;
  /** 1 based, default 1. */
  page: number;
  /** Already scaled to the stored page's pixels. */
  face: Rect | null;
  /** 0..1. */
  confidence: number;
}
export interface ReaderResult { month: number; year: number; heading: string; rows: ReaderRow[] }

/** Same values as SolatSlot. */
export type KiSlot = 'subuh' | 'zohor' | 'asar' | 'maghrib' | 'isyak' | 'lain';
export type TimeSource = 'computed' | 'poster' | 'manual' | 'missing';
export type DraftState = 'ok' | 'attention' | 'blocked' | 'duplicate' | 'notLecture';
export type DraftFlag =
  | 'low_topic' | 'low_lecturer' | 'near_match' | 'new_lecturer' | 'outside_month'
  | 'no_prayer_time' | 'bad_date' | 'no_lecturer' | 'past_date' | 'choose_slot';
export type LecturerDraft =
  | { kind: 'existing'; id: string }
  /** `candidates`: existing ids, at most 5, best first; every stored lecturer that near matches is offered. */
  | { kind: 'near'; candidates: string[]; name: string }
  /** `name`: display form, see displayLecturerName. */
  | { kind: 'new'; name: string }
  | { kind: 'none' };

export interface DraftRow {
  /** 'r1', 'r2', ... in reader order; stable for the job. */
  id: string;
  /** YYYY-MM-DD, null when not a real date. */
  date: string | null;
  outsideMonth: boolean;
  isLecture: boolean;
  label: string; slot: KiSlot;
  /** HH:mm. */
  time: string | null;
  timeSource: TimeSource;
  /** The prayer time used when computed. */
  prayerTime: string | null;
  topic: string; lecturerText: string; otherText: string | null;
  lecturer: LecturerDraft;
  page: number; face: Rect | null;
  /** Set by the server when a crop exists. */
  faceIndex: number | null;
  confidence: number;
  /** Id of an existing kuliah. */
  duplicateOf: string | null;
  state: DraftState; flags: DraftFlag[];
  /** Default tick. */
  ticked: boolean;
}
export interface DraftSummary {
  found: number; lectures: number; notLectures: number; newLecturers: number; duplicates: number; attention: number; blocked: number;
}
export type DayTimes = Readonly<Record<'subuh' | 'zohor' | 'asar' | 'maghrib' | 'isyak', string>>;
/** `prayerByDate` holds the times of every date from 3 days before the first row to 40 days after the last, so the app can recompute a time when the member changes a date or a slot. */
export interface Draft {
  month: number; year: number; heading: string; gapMinutes: number; roundMinutes: 0 | 5 | 10;
  rows: DraftRow[]; summary: DraftSummary; prayerByDate: Record<string, DayTimes>;
}

export interface ExistingLecturer { id: string; name: string; hasPhoto: boolean }
/**
 * A lecture the surau holds. `time` (HH:mm) tells two "lain" lectures of one lecturer on one day apart; `status` 'batal'
 * (cancelled) is never a duplicate. Both are optional so older callers keep their meaning.
 */
export interface ExistingLecture { id: string; date: string; slot: KiSlot; penceramahId: string; time?: string; status?: string }

/** The result of matching a poster's lecturer name against the stored lecturers (matcher: names.ts). `ids` best first. */
export type LecturerMatch = { kind: 'exact'; id: string } | { kind: 'near'; ids: string[] } | { kind: 'none' };
