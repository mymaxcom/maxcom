import { describe, expect, it } from 'vitest';
import { parseReaderResult } from '../../src/kuliahImport/index.ts';

const PAGE = [{ width: 1000, height: 1400 }];
const face = { x: 100, y: 200, w: 80, h: 90 };
const row = (over: Record<string, unknown> = {}) => ({
  day: 3, otherMonth: false, isLecture: true, label: 'Kuliah Maghrib', topic: 'Tafsir Surah Al-Mulk', lecturer: 'Ustaz Ahmad bin Ali',
  otherText: null, face, confidence: 0.9, ...over,
});
const raw = (over: Record<string, unknown> = {}) => ({
  month: 11, year: 2026, heading: 'Jadual Kuliah November 2026', imageWidth: 1000, imageHeight: 1400, rows: [row()], ...over,
});
const ok = (r: ReturnType<typeof parseReaderResult>) => {
  if (!r.ok) throw new Error(`expected ok, got ${r.code}`);
  return r;
};

describe('parseReaderResult', () => {
  it('parseReaderResult accepts the bench shape with neutral names', () => {
    const r = ok(parseReaderResult(raw({ rows: [row(), row({ day: 4, lecturer: 'Ustaz Dr Hakim Salleh', face: null })] }), PAGE, 2026));
    expect(r.dropped).toBe(0);
    expect(r.value.month).toBe(11);
    expect(r.value.heading).toBe('Jadual Kuliah November 2026');
    expect(r.value.rows).toHaveLength(2);
    expect(r.value.rows[0]).toEqual({
      day: 3, otherMonth: false, isLecture: true, label: 'Kuliah Maghrib', topic: 'Tafsir Surah Al-Mulk',
      lecturer: 'Ustaz Ahmad bin Ali', otherText: null, timeText: null, page: 1, face, confidence: 0.9,
    });
    expect(r.value.rows[1]!.face).toBeNull();
  });

  it('parseReaderResult ignores unknown keys', () => {
    const r = ok(parseReaderResult(raw({ extra: 'x', rows: [row({ answer: 'ignore this', path: '../x' })] }), PAGE, 2026));
    expect(Object.keys(r.value).sort()).toEqual(['heading', 'month', 'rows', 'year']);
    expect(Object.keys(r.value.rows[0]!).sort()).toEqual(
      ['confidence', 'day', 'face', 'isLecture', 'label', 'lecturer', 'otherMonth', 'otherText', 'page', 'timeText', 'topic'],
    );
  });

  it('parseReaderResult drops a row with a wrong typed day', () => {
    const rows = [row({ day: '3' }), row({ day: 3.5 }), row({ day: 0 }), row({ day: 32 }), row({ isLecture: 'true' }), row({ page: 2 }), 'x', null, row({ day: 5 })];
    const r = ok(parseReaderResult(raw({ rows }), PAGE, 2026));
    expect(r.value.rows.map((x) => x.day)).toEqual([5]);
    expect(r.dropped).toBe(8);
  });

  it('parseReaderResult refuses more than 120 rows', () => {
    const rows = Array.from({ length: 121 }, () => row());
    const r = parseReaderResult(raw({ rows }), PAGE, 2026);
    expect(r).toMatchObject({ ok: false, code: 'result_invalid' });
    expect(parseReaderResult(raw({ rows: rows.slice(0, 120) }), PAGE, 2026).ok).toBe(true);
  });

  it('refuses a bad month, a bad year and a result that is not an object', () => {
    for (const bad of [raw({ month: 0 }), raw({ month: 13 }), raw({ month: '11' }), raw({ year: 2024 }), raw({ year: 2028 }), raw({ rows: 'x' }), null, [], 'x']) {
      expect(parseReaderResult(bad, PAGE, 2026)).toMatchObject({ ok: false, code: 'result_invalid' });
    }
    expect(parseReaderResult(raw({ year: 2025 }), PAGE, 2026).ok).toBe(true);
    expect(parseReaderResult(raw({ year: 2027 }), PAGE, 2026).ok).toBe(true);
  });

  it('parseReaderResult nulls a face outside the page', () => {
    const faces = [
      { x: 950, y: 200, w: 80, h: 90 }, { x: -5, y: 200, w: 80, h: 90 }, { x: 100, y: 1350, w: 80, h: 90 },
      { x: 100, y: 200, w: 10, h: 90 }, { x: 100, y: 200, w: 80, h: 23 }, { x: 'a', y: 1, w: 50, h: 50 },
      { x: NaN, y: 1, w: 50, h: 50 }, { x: 1, y: 1, w: Infinity, h: 50 }, 'face', 7,
    ];
    const r = ok(parseReaderResult(raw({ rows: faces.map((f) => row({ face: f })) }), PAGE, 2026));
    expect(r.value.rows.every((x) => x.face === null)).toBe(true);
  });

  it('rounds a face to whole pixels', () => {
    const r = ok(parseReaderResult(raw({ rows: [row({ face: { x: 100.4, y: 200.6, w: 80.2, h: 90.5 } })] }), PAGE, 2026));
    expect(r.value.rows[0]!.face).toEqual({ x: 100, y: 201, w: 80, h: 91 });
  });

  it('parseReaderResult gives no_timetable when no lecture row has a lecturer', () => {
    expect(parseReaderResult(raw({ rows: [row({ lecturer: '' }), row({ isLecture: false })] }), PAGE, 2026)).toEqual({ ok: false, code: 'no_timetable', errors: [] });
    expect(parseReaderResult(raw({ rows: [] }), PAGE, 2026)).toMatchObject({ ok: false, code: 'no_timetable' });
  });

  it('parseReaderResult scales faces when imageWidth differs from the stored page', () => {
    const r = ok(parseReaderResult(raw({ imageWidth: 500, imageHeight: 700, rows: [row({ face: { x: 50, y: 100, w: 40, h: 45 } })] }), PAGE, 2026));
    expect(r.value.rows[0]!.face).toEqual({ x: 100, y: 200, w: 80, h: 90 });
  });

  it('parseReaderResult nulls faces when the aspect ratios disagree', () => {
    const r = ok(parseReaderResult(raw({ imageWidth: 1000, imageHeight: 1000 }), PAGE, 2026));
    expect(r.value.rows[0]!.face).toBeNull();
    // 1 percent apart is still the same page
    const near = ok(parseReaderResult(raw({ imageWidth: 990, imageHeight: 1400 }), PAGE, 2026));
    expect(near.value.rows[0]!.face).not.toBeNull();
  });

  it('keeps faces as given when the reader names no size', () => {
    const { imageWidth: _w, imageHeight: _h, ...rest } = raw();
    expect(ok(parseReaderResult(rest, PAGE, 2026)).value.rows[0]!.face).toEqual(face);
  });

  it('parseReaderResult reads otherMonth only from a boolean', () => {
    const rows = [row({ otherMonth: true }), row({ otherMonth: 'true' }), row({ otherMonth: 1 }), row({ otherMonth: undefined })];
    const r = ok(parseReaderResult(raw({ rows }), PAGE, 2026));
    expect(r.value.rows.map((x) => x.otherMonth)).toEqual([true, false, false, false]);
  });

  it('cleans and limits text, and turns a bad confidence into 0', () => {
    const r = ok(parseReaderResult(raw({
      heading: 'x'.repeat(500),
      rows: [row({ topic: 'a‮b'.repeat(300), lecturer: 'L'.repeat(500), label: '../../etc', otherText: ' \n ', timeText: '8.30​ malam', confidence: 7 }),
        row({ confidence: 'high' }), row({ confidence: NaN })],
    }), PAGE, 2026));
    const a = r.value.rows[0]!;
    expect(Array.from(r.value.heading)).toHaveLength(200);
    expect(Array.from(a.topic).length).toBeLessThanOrEqual(200);
    expect(a.topic).not.toMatch(/‮/);
    expect(Array.from(a.lecturer)).toHaveLength(120);
    expect(a.otherText).toBeNull();
    expect(a.timeText).toBe('8.30 malam');
    expect(r.value.rows.map((x) => x.confidence)).toEqual([0, 0, 0]);
  });

  it('reads a row on the second page and drops a page that does not exist', () => {
    const pages = [{ width: 1000, height: 1400 }, { width: 1000, height: 1400 }];
    const r = ok(parseReaderResult(raw({ rows: [row({ page: 2 }), row({ page: 3 }), row({ page: 0 }), row({ page: 1.5 })] }), pages, 2026));
    expect(r.value.rows.map((x) => x.page)).toEqual([2]);
    expect(r.dropped).toBe(3);
  });
});
