import { describe, expect, it } from 'vitest';
import { buildDraft } from '../../src/kuliahImport/index.ts';
import type { DayTimes, DraftInput, ExistingLecture, ExistingLecturer, LecturerMatch, ReaderRow } from '../../src/kuliahImport/index.ts';

const row = (over: Partial<ReaderRow> = {}): ReaderRow => ({
  day: 10, otherMonth: false, isLecture: true, label: 'Kuliah Maghrib', topic: 'Tafsir Surah Al-Mulk', lecturer: 'Ustaz Ahmad bin Ali',
  otherText: null, timeText: null, page: 1, face: null, confidence: 0.95, ...over,
});

const TIMES: DayTimes = { subuh: '05:56', zohor: '13:10', asar: '16:20', maghrib: '19:07', isyak: '20:18' };
const times = (...dates: string[]) => new Map<string, DayTimes>(dates.map((d) => [d, TIMES]));
const ALL_DAYS = times(...Array.from({ length: 30 }, (_, i) => `2026-11-${String(i + 1).padStart(2, '0')}`));

const LECTURERS: ExistingLecturer[] = [
  { id: 'p1', name: 'Ustaz Ahmad bin Ali', hasPhoto: true },
  { id: 'p2', name: 'Ustaz Kamal Ariffin', hasPhoto: false },
  { id: 'p3', name: 'Ustaz Kamal Arif', hasPhoto: false },
];
const matcher = (log?: string[]) => (name: string): LecturerMatch => {
  log?.push(name);
  const hit = LECTURERS.find((l) => l.name.toLowerCase() === name.toLowerCase());
  if (hit) return { kind: 'exact', id: hit.id };
  if (name.toLowerCase().includes('kamal')) return { kind: 'near', ids: ['p2', 'p3'] };
  return { kind: 'none' };
};

const draftOf = (rows: ReaderRow[], over: Partial<DraftInput> = {}) =>
  buildDraft({
    result: { month: 11, year: 2026, heading: 'Jadual November 2026', rows },
    today: '2026-11-01', gapMinutes: 15, roundMinutes: 5, prayerTimes: ALL_DAYS,
    lecturers: LECTURERS, lectures: [], match: matcher(), display: (n) => n.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase()),
    ...over,
  });

describe('buildDraft', () => {
  it('buildDraft keeps a topic exactly as read', () => {
    const topic = 'TAFSIR  surah al-mulk (Yg ke 3) Kitab Ihya';
    const d = draftOf([row({ topic, lecturer: 'UST FAIZAL  rahman', label: 'KULIAH maghrib' })]);
    expect(d.rows[0]!.topic).toBe(topic);
    expect(d.rows[0]!.lecturerText).toBe('UST FAIZAL  rahman');
    expect(d.rows[0]!.label).toBe('KULIAH maghrib');
  });

  it('buildDraft keeps a lecture cell with no label as a yellow row with choose_slot', () => {
    const d = draftOf([row({ label: '', timeText: null })]);
    const r = d.rows[0]!;
    expect(r.label).toBe('Kuliah');
    expect(r.slot).toBe('lain');
    expect(r.time).toBeNull();
    expect(r.flags).toContain('choose_slot');
    expect(r.flags).not.toContain('no_prayer_time');
    expect(r.state).toBe('attention');
    expect(r.ticked).toBe(false);
  });

  it('buildDraft offers every near candidate the matcher returns', () => {
    const d = draftOf([row({ lecturer: 'Ust Kamal Arif Ariffin' })]);
    const l = d.rows[0]!.lecturer;
    expect(l).toEqual({ kind: 'near', candidates: ['p2', 'p3'], name: 'Ust Kamal Arif Ariffin' });
  });

  it('caps the near candidates at five', () => {
    const d = draftOf([row({ lecturer: 'Kamal' })], { match: () => ({ kind: 'near', ids: ['a', 'b', 'c', 'd', 'e', 'f', 'g'] }) });
    expect(d.rows[0]!.lecturer).toMatchObject({ kind: 'near', candidates: ['a', 'b', 'c', 'd', 'e'] });
  });

  it('buildDraft leaves a near match unchosen', () => {
    const d = draftOf([row({ lecturer: 'Ust Kamal' })]);
    const r = d.rows[0]!;
    expect(r.lecturer.kind).toBe('near');
    expect(r.flags).toContain('near_match');
    expect(r.state).toBe('attention');
    expect(r.ticked).toBe(false);
  });

  it('links an exact match and keeps it ticked', () => {
    const r = draftOf([row()]).rows[0]!;
    expect(r.lecturer).toEqual({ kind: 'existing', id: 'p1' });
    expect(r.state).toBe('ok');
    expect(r.ticked).toBe(true);
    expect(r.flags).toEqual([]);
  });

  it('gives a new lecturer the display form, yellow but ticked', () => {
    const r = draftOf([row({ lecturer: 'USTAZ NAZRI OTHMAN' })]).rows[0]!;
    expect(r.lecturer).toEqual({ kind: 'new', name: 'Ustaz Nazri Othman' });
    expect(r.lecturerText).toBe('USTAZ NAZRI OTHMAN');
    expect(r.flags).toEqual(['new_lecturer']);
    expect(r.state).toBe('attention');
    expect(r.ticked).toBe(true);
  });

  it('matches the same poster name once and gives the same answer on each row', () => {
    const log: string[] = [];
    const d = draftOf([row({ day: 1, lecturer: 'Ust Kamal' }), row({ day: 2, lecturer: 'Ust Kamal' }), row({ day: 3, lecturer: 'Ust Kamal' })], { match: matcher(log) });
    expect(log).toEqual(['Ust Kamal']);
    expect(d.rows.map((r) => r.lecturer)).toEqual([d.rows[0]!.lecturer, d.rows[0]!.lecturer, d.rows[0]!.lecturer]);
  });

  it('blocks a lecture with no lecturer', () => {
    const r = draftOf([row({ lecturer: '' })]).rows[0]!;
    expect(r.lecturer).toEqual({ kind: 'none' });
    expect(r.flags).toContain('no_lecturer');
    expect(r.state).toBe('blocked');
    expect(r.ticked).toBe(true);
  });

  it('buildDraft computes the time from the prayer time of that date', () => {
    const r = draftOf([row({ label: 'Kuliah Maghrib' }), row({ day: 11, label: 'Kuliah Subuh' })]).rows;
    expect(r[0]).toMatchObject({ slot: 'maghrib', time: '19:25', timeSource: 'computed', prayerTime: '19:07' });
    expect(r[1]).toMatchObject({ slot: 'subuh', time: '06:15', timeSource: 'computed', prayerTime: '05:56', date: '2026-11-11' });
  });

  it('uses the gap and rounding of the draft', () => {
    const r = draftOf([row()], { gapMinutes: 20, roundMinutes: 0 }).rows[0]!;
    expect(r.time).toBe('19:27');
  });

  it('takes a time printed on the poster over the computed one', () => {
    const r = draftOf([row({ timeText: '8.30 malam' })]).rows[0]!;
    expect(r).toMatchObject({ time: '20:30', timeSource: 'poster', slot: 'maghrib', prayerTime: null });
  });

  it('takes the slot from the printed time when the label names none', () => {
    const r = draftOf([row({ label: 'Kuliah', timeText: '8.30 malam' })]).rows[0]!;
    expect(r).toMatchObject({ slot: 'isyak', time: '20:30', timeSource: 'poster', state: 'ok' });
  });

  it('buildDraft blocks a row whose date has no prayer time', () => {
    const r = draftOf([row()], { prayerTimes: times('2026-11-11') }).rows[0]!;
    expect(r.time).toBeNull();
    expect(r.timeSource).toBe('missing');
    expect(r.flags).toContain('no_prayer_time');
    expect(r.state).toBe('blocked');
  });

  it('blocks a date that does not exist', () => {
    const r = draftOf([row({ day: 31 })]).rows[0]!;
    expect(r.date).toBeNull();
    expect(r.flags).toContain('bad_date');
    expect(r.state).toBe('blocked');
  });

  it('marks a day of the next month as outside and unticked', () => {
    const d = draftOf([row({ day: 29 }), row({ day: 30 }), row({ day: 1, otherMonth: true })], {
      prayerTimes: new Map([...ALL_DAYS, ['2026-12-01', TIMES]]),
    });
    const r = d.rows[2]!;
    expect(r.outsideMonth).toBe(true);
    expect(r.date).toBe('2026-12-01');
    expect(r.flags).toContain('outside_month');
    expect(r.state).toBe('attention');
    expect(r.ticked).toBe(false);
  });

  it('flags a low confidence row on topic and lecturer', () => {
    const r = draftOf([row({ confidence: 0.5 })]).rows[0]!;
    expect(r.flags).toEqual(expect.arrayContaining(['low_topic', 'low_lecturer']));
    expect(r.state).toBe('attention');
    expect(r.ticked).toBe(true);
  });

  it('flags a date before today and keeps the state', () => {
    const r = draftOf([row({ day: 3 })], { today: '2026-11-20' }).rows[0]!;
    expect(r.flags).toContain('past_date');
    expect(r.state).toBe('ok');
    expect(r.ticked).toBe(true);
  });

  it('buildDraft marks an existing lecture as duplicate and unticks it', () => {
    const lectures: ExistingLecture[] = [{ id: 'k9', date: '2026-11-10', slot: 'maghrib', penceramahId: 'p1' }];
    const r = draftOf([row()], { lectures }).rows[0]!;
    expect(r.duplicateOf).toBe('k9');
    expect(r.state).toBe('duplicate');
    expect(r.ticked).toBe(false);
  });

  it('buildDraft keeps a different lecturer on the same date and slot', () => {
    const lectures: ExistingLecture[] = [{ id: 'k9', date: '2026-11-10', slot: 'maghrib', penceramahId: 'p2' }];
    const r = draftOf([row()], { lectures }).rows[0]!;
    expect(r.duplicateOf).toBeNull();
    expect(r.state).toBe('ok');
    expect(r.ticked).toBe(true);
  });

  it('keeps two rows on one date with different slots', () => {
    const d = draftOf([row({ label: 'Kuliah Subuh' }), row({ label: 'Kuliah Maghrib' })]);
    expect(d.rows.map((r) => r.state)).toEqual(['ok', 'ok']);
  });

  it('marks the second of two draft rows with the same date, slot and lecturer text as duplicate of nothing', () => {
    const d = draftOf([row(), row()]);
    expect(d.rows[0]!.state).toBe('ok');
    expect(d.rows[1]).toMatchObject({ state: 'duplicate', duplicateOf: null, ticked: false });
  });

  // Q8: what counts as a duplicate
  it('does not call a cancelled (batal) lecture a duplicate', () => {
    const lectures: ExistingLecture[] = [{ id: 'k9', date: '2026-11-10', slot: 'maghrib', penceramahId: 'p1', time: '19:25', status: 'batal' }];
    const r = draftOf([row()], { lectures }).rows[0]!;
    expect(r.duplicateOf).toBeNull();
    expect(r.state).toBe('ok');
    expect(draftOf([row()], { lectures: [{ ...lectures[0]!, status: 'aktif' }] }).rows[0]!.state).toBe('duplicate');
  });

  it('tells two "lain" lectures of one lecturer on one day apart by their time', () => {
    const lain = (timeText: string) => row({ label: 'Kuliah', timeText });
    const stored: ExistingLecture[] = [{ id: 'k9', date: '2026-11-10', slot: 'lain', penceramahId: 'p1', time: '10:00', status: 'aktif' }];
    const other = draftOf([lain('11:00')], { lectures: stored }).rows[0]!;
    expect(other).toMatchObject({ slot: 'lain', time: '11:00', duplicateOf: null, state: 'ok', ticked: true });
    const same = draftOf([lain('10:00')], { lectures: stored }).rows[0]!;
    expect(same).toMatchObject({ slot: 'lain', duplicateOf: 'k9', state: 'duplicate' });
  });

  it('keeps two draft rows of one lecturer on one day in "lain" when their times differ, and calls the same time a duplicate', () => {
    const lain = (timeText: string) => row({ label: 'Kuliah', timeText });
    expect(draftOf([lain('10:00'), lain('11:00')]).rows.map((r) => r.state)).toEqual(['ok', 'ok']);
    expect(draftOf([lain('10:00'), lain('10:00')]).rows.map((r) => r.state)).toEqual(['ok', 'duplicate']);
  });

  it('buildDraft never ticks a not lecture row', () => {
    const r = draftOf([row(), row({ day: 11, isLecture: false, label: '', topic: '', lecturer: '', otherText: 'Cuti umum' })]).rows[1]!;
    expect(r).toMatchObject({ state: 'notLecture', ticked: false, otherText: 'Cuti umum', flags: [] });
  });

  it('numbers the rows in reader order and fills the summary', () => {
    const d = draftOf([
      row(), row(), row({ day: 12, lecturer: 'Ustaz Nazri Othman' }), row({ day: 13, lecturer: 'Ustaz Nazri Othman', label: 'Kuliah Subuh' }),
      row({ day: 14, lecturer: '' }), row({ day: 15, isLecture: false }),
    ]);
    expect(d.rows.map((r) => r.id)).toEqual(['r1', 'r2', 'r3', 'r4', 'r5', 'r6']);
    expect(d.summary).toEqual({ found: 6, lectures: 5, notLectures: 1, newLecturers: 1, duplicates: 1, attention: 2, blocked: 1 });
  });

  it('copies the prayer times, month, heading, gap and rounding into the draft', () => {
    const d = draftOf([row()], { gapMinutes: 10, roundMinutes: 10 });
    expect(d).toMatchObject({ month: 11, year: 2026, heading: 'Jadual November 2026', gapMinutes: 10, roundMinutes: 10 });
    expect(d.prayerByDate['2026-11-10']).toEqual(TIMES);
    expect(Object.keys(d.prayerByDate)).toHaveLength(30);
  });

  it('keeps the page, face and confidence and sets no face index', () => {
    const face = { x: 10, y: 20, w: 50, h: 60 };
    const r = draftOf([row({ face, page: 1, confidence: 0.8 })]).rows[0]!;
    expect(r).toMatchObject({ face, page: 1, confidence: 0.8, faceIndex: null });
  });
});
