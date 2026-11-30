import { rowDates } from './dates.ts';
import { cleanText } from './text.ts';
import { lectureTime, nearestSlot, parseClock, slotFromLabel } from './time.ts';
import { KI_LIMITS } from './types.ts';
import type {
  DayTimes, Draft, DraftFlag, DraftRow, DraftState, DraftSummary, ExistingLecture, ExistingLecturer, KiSlot, LecturerDraft,
  LecturerMatch, ReaderResult, TimeSource,
} from './types.ts';

export interface DraftInput {
  result: ReaderResult; today: string; gapMinutes: number; roundMinutes: 0 | 5 | 10;
  /** By date; copied into Draft.prayerByDate. */
  prayerTimes: ReadonlyMap<string, DayTimes>;
  lecturers: readonly ExistingLecturer[]; lectures: readonly ExistingLecture[];
  /** The name matcher, passed in by the server. */
  match: (posterName: string, existing: readonly ExistingLecturer[]) => LecturerMatch;
  /** The display form of a new lecturer's name, passed in by the server. */
  display: (posterName: string) => string;
}

const BLOCKING: ReadonlySet<DraftFlag> = new Set<DraftFlag>(['bad_date', 'no_lecturer', 'no_prayer_time']);
const TICK_OK: ReadonlySet<DraftFlag> = new Set<DraftFlag>(['low_topic', 'low_lecturer', 'new_lecturer', 'past_date']);

/** The draft the member checks: pure, the server supplies the facts. Nothing the reader printed is corrected. */
export function buildDraft(input: DraftInput): Draft {
  const { result, today, gapMinutes, roundMinutes } = input;
  const dates = rowDates(result.rows, result.month, result.year);
  const matched = new Map<string, LecturerDraft>();
  const lecturerFor = (text: string): LecturerDraft => {
    const hit = matched.get(text);
    if (hit) return hit;
    const m = input.match(text, input.lecturers);
    let out: LecturerDraft;
    if (m.kind === 'exact') out = { kind: 'existing', id: m.id };
    else if (m.kind === 'near' && m.ids.length > 0) out = { kind: 'near', candidates: m.ids.slice(0, 5), name: text };
    else out = { kind: 'new', name: cleanText(input.display(text), KI_LIMITS.lecturer) };
    matched.set(text, out);
    return out;
  };

  const seenKeys = new Set<string>();
  const rows: DraftRow[] = result.rows.map((r, i): DraftRow => {
    const { date, outsideMonth } = dates[i]!;
    const base = {
      id: `r${i + 1}`, date, outsideMonth,
      isLecture: r.isLecture,
      topic: r.topic, lecturerText: r.lecturer, otherText: r.otherText,
      page: r.page, face: r.face, faceIndex: null, confidence: r.confidence,
      duplicateOf: null,
    };
    const label = cleanText(r.label, KI_LIMITS.label) || 'Kuliah';
    if (!r.isLecture) {
      return {
        ...base, label, slot: 'lain', time: null, timeSource: 'missing', prayerTime: null,
        lecturer: { kind: 'none' }, state: 'notLecture', flags: [], ticked: false,
      };
    }

    const flags: DraftFlag[] = [];
    const dayTimes = date ? input.prayerTimes.get(date) ?? null : null;
    const clock = parseClock(r.timeText);
    const slot: KiSlot = slotFromLabel(label) ?? (clock ? nearestSlot(clock, dayTimes) : 'lain');

    let time: string | null = null;
    let timeSource: TimeSource = 'missing';
    let prayerTime: string | null = null;
    if (clock) {
      time = clock;
      timeSource = 'poster';
    } else if (slot === 'lain') {
      flags.push('choose_slot');
    } else if (date !== null) {
      const p = dayTimes ? dayTimes[slot] : undefined;
      const t = p ? lectureTime(p, gapMinutes, roundMinutes) : null;
      if (p && t) {
        time = t;
        timeSource = 'computed';
        prayerTime = p;
      } else {
        flags.push('no_prayer_time');
      }
    }

    if (date === null) flags.push('bad_date');
    if (outsideMonth) flags.push('outside_month');
    if (date !== null && date < today) flags.push('past_date');
    if (r.confidence < KI_LIMITS.lowConfidence) flags.push('low_topic', 'low_lecturer');

    let lecturer: LecturerDraft;
    if (r.lecturer === '') {
      lecturer = { kind: 'none' };
      flags.push('no_lecturer');
    } else {
      lecturer = lecturerFor(r.lecturer);
      if (lecturer.kind === 'near') flags.push('near_match');
      else if (lecturer.kind === 'new') flags.push('new_lecturer');
    }

    let duplicateOf: string | null = null;
    let duplicate = false;
    if (date !== null) {
      if (lecturer.kind === 'existing') {
        const id = lecturer.id;
        // a cancelled lecture is not a duplicate; two "lain" lectures of one lecturer on one day differ by their time
        const hit = input.lectures.find((l) => l.status !== 'batal' && l.date === date && l.slot === slot && l.penceramahId === id
          && (slot !== 'lain' || (l.time !== undefined && l.time === time)));
        if (hit) {
          duplicateOf = hit.id;
          duplicate = true;
        }
      }
      if (r.lecturer !== '') {
        const key = `${date}|${slot}${slot === 'lain' ? `@${time ?? ''}` : ''}|${r.lecturer.toLowerCase()}`;
        if (seenKeys.has(key)) duplicate = true;
        seenKeys.add(key);
      }
    }

    let state: DraftState;
    if (duplicate) state = 'duplicate';
    else if (flags.some((f) => BLOCKING.has(f))) state = 'blocked';
    else if (flags.some((f) => f !== 'past_date')) state = 'attention';
    else state = 'ok';
    const ticked = state === 'ok' || state === 'blocked' || (state === 'attention' && flags.every((f) => TICK_OK.has(f)));

    return { ...base, label, slot, time, timeSource, prayerTime, lecturer, duplicateOf, state, flags, ticked };
  });

  const newNames = new Set<string>();
  for (const r of rows) if (r.isLecture && r.lecturer.kind === 'new') newNames.add(r.lecturer.name.toLowerCase());
  const count = (s: DraftState): number => rows.filter((r) => r.state === s).length;
  const summary: DraftSummary = {
    found: rows.length,
    lectures: rows.filter((r) => r.isLecture).length,
    notLectures: rows.filter((r) => !r.isLecture).length,
    newLecturers: newNames.size,
    duplicates: count('duplicate'),
    attention: count('attention'),
    blocked: count('blocked'),
  };
  const prayerByDate: Record<string, DayTimes> = {};
  for (const [d, t] of input.prayerTimes) prayerByDate[d] = t;
  return { month: result.month, year: result.year, heading: result.heading, gapMinutes, roundMinutes, rows, summary, prayerByDate };
}
