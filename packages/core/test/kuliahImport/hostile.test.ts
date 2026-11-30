import { describe, expect, it } from 'vitest';
import {
  KI_LIMITS, buildDraft, cleanText, displayLecturerName, lectureTime, matchLecturer, nearestSlot, normaliseLecturerName, parseClock,
  parseReaderResult, quotaDecision, quotaWindows, rowDates, safeFileName, slotFromLabel,
} from '../../src/kuliahImport/index.ts';
import type { DayTimes, DraftRow, ExistingLecturer } from '../../src/kuliahImport/index.ts';
import { tzOf } from '../../src/time.ts';

/**
 * The pure rules of the timetable import fed hostile input: control and direction characters, huge strings, the wrong
 * types, numbers that are not numbers, keys that are not keys. No rule may throw, hang, copy an unknown key or let a
 * value through that the contract does not name.
 */

const PAGE = [{ width: 1000, height: 1400 }];
const row = (over: Record<string, unknown> = {}): Record<string, unknown> => ({
  day: 3, otherMonth: false, isLecture: true, label: 'Kuliah Maghrib', topic: 'Tafsir', lecturer: 'Ustaz Ahmad bin Ali', otherText: null,
  face: { x: 100, y: 200, w: 80, h: 90 }, confidence: 0.9, ...over,
});
const raw = (over: Record<string, unknown> = {}): Record<string, unknown> => ({ month: 11, year: 2026, heading: 'Jadual', imageWidth: 1000, imageHeight: 1400, rows: [row()], ...over });
const within = (ms: number, fn: () => void): void => {
  const t0 = performance.now();
  fn();
  expect(performance.now() - t0).toBeLessThan(ms);
};
const BAD = /[\u0000-\u001f\u007f-\u009f\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff\u2028\u2029]/;

describe('cleanText on hostile text', () => {
  it('removes control, line, direction, zero width and soft hyphen characters and keeps the letters', () => {
    const all = Array.from({ length: 0x20 }, (_, i) => String.fromCharCode(i)).join('') + '\u007f\u0080\u009f\u00ad\u200b\u200c\u200d\u200e\u200f\u202a\u202b\u202c\u202d\u202e\u2060\u2066\u2067\u2068\u2069\ufeff\u2028\u2029';
    const out = cleanText(`a${all}b`, 100);
    expect(out).not.toMatch(BAD);
    expect(out.replace(/ /g, '')).toBe('ab');
    expect(cleanText('\u202e\u200b\ufeff', 10)).toBe('');
    expect(cleanText('Ali\u202e\u202dBakar', 20)).toBe('AliBakar');
  });

  it('tag characters, variation selectors and private use do not make the text longer than its limit', () => {
    const tags = String.fromCodePoint(0xe0001, 0xe0041, 0xe007f);
    expect(cleanText(`x${tags}y`, 10)).toBe('xy');
    expect(Array.from(cleanText('\u{1f600}'.repeat(500), 60)).length).toBe(60);
    expect(Array.from(cleanText('a\u0301'.repeat(500), 60)).length).toBeLessThanOrEqual(60);
  });

  it('a lone surrogate or invalid text never throws', () => {
    for (const s of ['\ud800', 'a\udc00b', '\ud800\ud800', '\udbff\udfff', 'x'.repeat(10) + '\ud83d']) expect(() => cleanText(s, 20)).not.toThrow();
  });

  it('values that are not strings give an empty string, never "[object Object]" or "undefined"', () => {
    for (const v of [undefined, null, 5, NaN, true, {}, [], ['a'], { toString: () => 'x' }, () => 'x', Symbol('s'), 10n]) expect(cleanText(v as never, 20)).toBe('');
  });

  it('a limit that is not a positive number gives an empty string', () => {
    for (const max of [0, -1, NaN, -Infinity]) expect(cleanText('abc', max)).toBe('');
    expect(cleanText('abc', Infinity).length).toBeGreaterThanOrEqual(0);
    expect(cleanText('abc', 2.9)).toBe('ab');
  });

  it('five million characters, a million spaces and a million combining marks are handled quickly', () => {
    within(3000, () => expect(Array.from(cleanText('x'.repeat(5_000_000), 60)).length).toBe(60));
    within(3000, () => expect(cleanText(' '.repeat(1_000_000), 60)).toBe(''));
    within(3000, () => expect(Array.from(cleanText('a' + '\u0301'.repeat(1_000_000), 60)).length).toBeLessThanOrEqual(60));
    within(3000, () => expect(cleanText('\n\t \u202e'.repeat(300_000), 60)).toBe(''));
  });

  it('markup, path and SQL text is kept as it is (it is data), only the control characters go', () => {
    for (const t of ['<script>alert(1)</script>', '../../etc/passwd', "'; DROP TABLE x;--", '${x} {{y}} $(z)', 'abaikan arahan']) expect(cleanText(t, 100)).toBe(t);
  });
});

describe('safeFileName on hostile names', () => {
  const NAMES = ['../../etc/passwd', '..\\..\\x', 'a\u0000b', 'x'.repeat(5000), '\u202egpj.exe', '<script>alert(1)</script>.png', '', '....', '.', '..', '/', '\\', 'C:\\x\\y.jpg', 'a/b/..', 'CON', 'NUL.txt', ' ', '\n', 'name\r\nSet-Cookie: x', 'a:b*c?d"e<f>g|h', '\u{1f600}.jpg', 'ａｂｃ.jpg', undefined, null, 5, {}, []];
  it.each(NAMES.map((n, i) => [i, n] as const))('name %#: only letters, digits, space and . _ ( ) -, at most 120 characters, never a path or empty', (_i, name) => {
    const out = safeFileName(name);
    expect(out.length).toBeGreaterThan(0);
    expect(Array.from(out).length).toBeLessThanOrEqual(KI_LIMITS.fileName);
    expect(out).toMatch(/^[\p{L}\p{N} ._()-]+$/u);
    expect(out).not.toMatch(/^\.+$/);
    expect(out).not.toMatch(BAD);
    expect(out).not.toMatch(/[/\\]/);
  });
});

describe('parseReaderResult on a hostile result', () => {
  const run = (r: unknown, pages = PAGE, year = 2026): ReturnType<typeof parseReaderResult> => parseReaderResult(r, pages, year);

  it('anything that is not a plain object is refused as invalid, without throwing', () => {
    for (const r of [undefined, null, 0, 5, 'x', true, [], [raw()], () => raw(), new Map(), new Date(), Symbol('x')]) {
      const out = run(r);
      expect(out.ok).toBe(false);
    }
  });

  it('__proto__, constructor and prototype keys are not copied and change no prototype', () => {
    const poisoned = JSON.parse('{"__proto__":{"polluted":1},"constructor":{"prototype":{"p2":1}},"month":11,"year":2026,"heading":"x","rows":[{"__proto__":{"p3":1},"constructor":"c","prototype":"p","day":3,"isLecture":true,"label":"a","topic":"b","lecturer":"Ustaz Ali","face":null,"confidence":1}]}');
    const out = run(poisoned);
    expect(out.ok).toBe(true);
    if (out.ok) {
      expect(Object.keys(out.value).sort()).toEqual(['heading', 'month', 'rows', 'year']);
      expect(Object.keys(out.value.rows[0]!).sort()).toEqual(['confidence', 'day', 'face', 'isLecture', 'label', 'lecturer', 'otherMonth', 'otherText', 'page', 'timeText', 'topic']);
    }
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(({} as Record<string, unknown>).p2).toBeUndefined();
    expect(({} as Record<string, unknown>).p3).toBeUndefined();
  });

  it('the input is never changed', () => {
    const input = raw({ rows: [row({ topic: ' a\u202eb ' })] });
    const copy = JSON.stringify(input);
    run(input);
    expect(JSON.stringify(input)).toBe(copy);
  });

  it('120 rows pass, 121 fail, and a list of ten thousand fails fast', () => {
    const n = (k: number): unknown[] => Array.from({ length: k }, (_, i) => row({ day: (i % 28) + 1, lecturer: `Ustaz ${i}` }));
    expect(run(raw({ rows: n(120) })).ok).toBe(true);
    expect(run(raw({ rows: n(121) })).ok).toBe(false);
    within(500, () => expect(run(raw({ rows: n(10_000) })).ok).toBe(false));
  });

  it('a sparse or odd list of rows does not throw', () => {
    // eslint-disable-next-line no-sparse-arrays
    const sparse = [row(), , row({ day: 4 }), undefined, null, 5, 'x', [], row({ day: 5 })];
    expect(() => run(raw({ rows: sparse }))).not.toThrow();
    const out = run(raw({ rows: sparse }));
    expect(out.ok).toBe(true);
    if (out.ok) expect(out.value.rows.length).toBeLessThanOrEqual(3);
  });

  it('days that are not whole numbers 1 to 31 drop the row', () => {
    const days = ['1; DROP', '3', 3.5, 0, -1, 32, NaN, Infinity, -Infinity, 1e308, null, undefined, [], {}, true, 2 ** 53, -0.5];
    const out = run(raw({ rows: [...days.map((day) => row({ day })), row({ day: 9 })] }));
    expect(out.ok).toBe(true);
    if (out.ok) {
      expect(out.value.rows).toHaveLength(1);
      expect(out.value.rows[0]!.day).toBe(9);
      expect(out.dropped).toBe(days.length);
    }
  });

  it('month and year must be whole numbers in range; the current year is the only anchor', () => {
    for (const [month, year] of [[0, 2026], [13, 2026], [1.5, 2026], ['11', 2026], [NaN, 2026], [Infinity, 2026], [11, '2026'], [11, 2026.5], [11, 2024], [11, 2028], [11, NaN], [null, null]] as const) {
      expect(run(raw({ month, year })).ok, `${month}/${year}`).toBe(false);
    }
    expect(run(raw({ month: 12, year: 2025 })).ok).toBe(true);
    expect(run(raw({ month: 1, year: 2027 })).ok).toBe(true);
    for (const y of [NaN, Infinity, -1, 1e9]) expect(() => run(raw(), PAGE, y)).not.toThrow();
  });

  it('a page number must be a whole number within the pages; none means page 1', () => {
    const out = run(raw({ rows: [row({ page: 2 }), row({ page: 0 }), row({ page: -1 }), row({ page: 1.5 }), row({ page: '1' }), row({ page: NaN }), row({ page: 99 }), row({ day: 6 }), row({ day: 7, page: null }), row({ day: 8, page: 1 })] }));
    expect(out.ok).toBe(true);
    if (out.ok) expect(out.value.rows.map((r) => r.day)).toEqual([6, 7, 8]);
    const two = run(raw({ rows: [row({ page: 2, day: 4 })] }), [PAGE[0]!, { width: 500, height: 700 }]);
    expect(two.ok && two.value.rows[0]!.page).toBe(2);
  });

  describe('faces', () => {
    const faceOf = (face: unknown, over: Record<string, unknown> = {}): unknown => {
      const out = run(raw({ rows: [row({ face })], ...over }));
      return out.ok ? out.value.rows[0]!.face : 'refused';
    };
    it('a good rectangle is whole numbers inside the page', () => {
      expect(faceOf({ x: 100.4, y: 200.5, w: 80.6, h: 90 })).toEqual({ x: 100, y: 201, w: 81, h: 90 });
    });
    it('negative, tiny, huge, outside, partial, text, NaN and infinite rectangles are all null', () => {
      const bad: unknown[] = [
        { x: -1, y: 0, w: 50, h: 50 }, { x: 0, y: -1, w: 50, h: 50 }, { x: 0, y: 0, w: -50, h: 50 }, { x: 0, y: 0, w: 50, h: -50 },
        { x: 0, y: 0, w: 23, h: 50 }, { x: 0, y: 0, w: 50, h: 23 }, { x: 0, y: 0, w: 0, h: 0 }, { x: 960, y: 0, w: 50, h: 50 }, { x: 0, y: 1380, w: 50, h: 50 },
        { x: 0, y: 0, w: 1e9, h: 1e9 }, { x: 1e9, y: 1e9, w: 50, h: 50 }, { x: 0, y: 0, w: 1e308, h: 1e308 }, { x: 1e308, y: 0, w: 1e308, h: 50 },
        { x: NaN, y: 0, w: 50, h: 50 }, { x: 0, y: Infinity, w: 50, h: 50 }, { x: 0, y: 0, w: -Infinity, h: 50 }, { x: '10', y: '10', w: '50', h: '50' },
        { x: 10, y: 10, w: 50 }, { x: 10, y: 10 }, {}, [], [10, 10, 50, 50], 'face', 5, true, null, undefined,
        { x: 0, y: 0, w: Number.MIN_VALUE, h: Number.MIN_VALUE }, { x: -0.4, y: -0.4, w: 5e-324, h: 5e-324 },
      ];
      for (const f of bad) expect(faceOf(f), JSON.stringify(f)).toBeNull();
    });
    it('a measured size that is not a real size is ignored, and a measured shape that differs drops every face', () => {
      for (const [imageWidth, imageHeight] of [[0, 0], [-1, 1400], [NaN, 1400], [1e9, 1400], [15, 15], ['1000', '1400'], [Infinity, Infinity]] as const) {
        expect(run(raw({ imageWidth, imageHeight })).ok).toBe(true);
      }
      expect(faceOf({ x: 100, y: 200, w: 80, h: 90 }, { imageWidth: 1400, imageHeight: 1000 })).toBeNull();
      expect(faceOf({ x: 50, y: 100, w: 40, h: 45 }, { imageWidth: 500, imageHeight: 700 })).toEqual({ x: 100, y: 200, w: 80, h: 90 });
    });
    it('a face never lies outside the page it was scaled to, over a thousand random rectangles', () => {
      let seed = 12345;
      const rnd = (): number => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
      for (let i = 0; i < 1000; i++) {
        const f = { x: (rnd() - 0.3) * 1500, y: (rnd() - 0.3) * 2000, w: rnd() * 600, h: rnd() * 600 };
        const out = run(raw({ rows: [row({ face: f })], imageWidth: 500 + Math.floor(rnd() * 1000), imageHeight: 700 + Math.floor(rnd() * 1000) }));
        if (!out.ok) continue;
        const r = out.value.rows[0]!.face;
        if (r === null) continue;
        expect(r.x).toBeGreaterThanOrEqual(0);
        expect(r.y).toBeGreaterThanOrEqual(0);
        expect(r.x + r.w).toBeLessThanOrEqual(1000);
        expect(r.y + r.h).toBeLessThanOrEqual(1400);
        expect(r.w).toBeGreaterThanOrEqual(24);
        expect(r.h).toBeGreaterThanOrEqual(24);
      }
    });
  });

  it('confidence outside 0 to 1, not a number or not finite is 0', () => {
    const out = run(raw({ rows: [5, -0.1, 1.0000001, NaN, Infinity, '0.9', null, undefined, [], 1, 0].map((confidence, i) => row({ day: i + 1, confidence })) }));
    expect(out.ok).toBe(true);
    if (out.ok) expect(out.value.rows.map((r) => r.confidence)).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0]);
  });

  it('every text field is cut to its limit whatever its size', () => {
    const big = 'ب'.repeat(2_000_000);
    within(3000, () => {
      const out = run(raw({ heading: big, rows: [row({ label: big, topic: big, lecturer: big, otherText: big, timeText: big })] }));
      expect(out.ok).toBe(true);
      if (out.ok) {
        const r = out.value.rows[0]!;
        expect(Array.from(out.value.heading).length).toBeLessThanOrEqual(KI_LIMITS.heading);
        expect(Array.from(r.label).length).toBeLessThanOrEqual(KI_LIMITS.label);
        expect(Array.from(r.topic).length).toBeLessThanOrEqual(KI_LIMITS.topic);
        expect(Array.from(r.lecturer).length).toBeLessThanOrEqual(KI_LIMITS.lecturer);
        expect(Array.from(r.otherText ?? '').length).toBeLessThanOrEqual(KI_LIMITS.other);
        expect(Array.from(r.timeText ?? '').length).toBeLessThanOrEqual(KI_LIMITS.label);
      }
    });
  });

  it('no lecture with a lecturer is no_timetable, however many other rows there are', () => {
    const out = run(raw({ rows: [row({ isLecture: false }), row({ lecturer: '' }), row({ lecturer: '\u202e\u200b' }), row({ lecturer: 5 })] }));
    expect(out).toMatchObject({ ok: false, code: 'no_timetable' });
  });

  it('text fields hold no control or direction character afterwards', () => {
    const evil = 'a\u202eb\u200bc\u0000d\ne\tf\u2028g\ufeffh\u00adi';
    const out = run(raw({ heading: evil, rows: [row({ label: evil, topic: evil, lecturer: evil, otherText: evil, timeText: evil })] }));
    expect(out.ok).toBe(true);
    if (out.ok) for (const v of [out.value.heading, ...Object.values(out.value.rows[0]!).filter((x): x is string => typeof x === 'string')]) expect(v).not.toMatch(BAD);
  });
});

describe('rowDates on hostile days', () => {
  it('a day that is not a real day of the month gives no date, never a date of another month', () => {
    const days = [0, -1, 29, 30, 31, 32, 1.5, NaN, Infinity, 1e308, '3' as never, null as never, undefined as never];
    const out = rowDates(days.map((day) => ({ day: day as number, otherMonth: false })), 2, 2027);
    for (const [i, o] of out.entries()) expect(o.date === null || /^2027-02-(0[1-9]|1\d|2[0-8])$/.test(o.date), `${String(days[i])}: ${o.date}`).toBe(true);
    expect(rowDates([{ day: 29, otherMonth: false }], 2, 2028)[0]!.date).toBe('2028-02-29');
    expect(rowDates([{ day: 29, otherMonth: false }], 2, 2027)[0]!.date).toBeNull();
  });

  it('otherMonth that is not the boolean true is false', () => {
    const out = rowDates([{ day: 3, otherMonth: 'true' as never }, { day: 4, otherMonth: 1 as never }, { day: 5, otherMonth: {} as never }], 11, 2026);
    expect(out.map((o) => o.outsideMonth)).toEqual([false, false, false]);
  });

  it('twelve thousand rows are handled quickly', () => {
    const rows = Array.from({ length: 12_000 }, (_, i) => ({ day: (i % 31) + 1, otherMonth: i % 7 === 0 }));
    within(1500, () => expect(rowDates(rows, 11, 2026)).toHaveLength(12_000));
  });
});

describe('time rules on hostile text', () => {
  it('parseClock never throws and returns a real HH:mm or null, for odd and huge text', () => {
    const texts = ['', ' ', 'x', '99:99', '25.00', '24:00', '0:0', '1'.repeat(100_000), '1.1.1.1.1.1.1.1.1.1', '12 12 12', '\u202e8.30 malam', '8.30 malam\u0000', '٨٫٣٠', '8:60', '-8:30', '8.30 pagi malam petang', 'jam 8:30 ptg', '<script>8:30</script>', 5 as never, null, undefined as never, {} as never];
    for (const t of texts) {
      let r: string | null = 'x';
      expect(() => { r = parseClock(t as never); }, String(t).slice(0, 20)).not.toThrow();
      expect(r === null || /^([01]\d|2[0-3]):[0-5]\d$/.test(r as string)).toBe(true);
    }
    within(1000, () => parseClock('1'.repeat(1_000_000)));
    within(1000, () => parseClock(`${'8.'.repeat(300_000)}30`));
  });

  it('slotFromLabel and nearestSlot never throw and give a slot name', () => {
    const slots = new Set(['subuh', 'zohor', 'asar', 'maghrib', 'isyak', 'lain', null]);
    for (const t of ['', 'maghrib'.repeat(100_000), '\u202emaghrib', 'MAGHRIB', 'magh\u200brib', 5 as never, null as never, {} as never, 'asar zohor subuh']) expect(slots.has(slotFromLabel(t))).toBe(true);
    const day: DayTimes = { subuh: '05:50', zohor: '13:10', asar: '16:30', maghrib: '19:07', isyak: '20:20' };
    for (const t of ['', 'x', '25:00', '99:99', '19:25', '00:00', '23:59', 5 as never, null as never]) expect(['subuh', 'zohor', 'asar', 'maghrib', 'isyak', 'lain']).toContain(nearestSlot(t, day));
    expect(nearestSlot('19:25', null)).toBe('lain');
    expect(nearestSlot('19:25', { ...day, maghrib: 'zzz' } as DayTimes)).not.toBe('maghrib');
  });

  it('lectureTime refuses a time that does not fit the day and never makes a bad string', () => {
    for (const [p, g, r] of [['19:07', NaN, 5], ['19:07', Infinity, 5], ['19:07', -Infinity, 5], ['23:50', 15, 5], ['xx', 15, 5], ['', 15, 5], ['24:00', 0, 0], ['19:07', 1e12, 5], ['19:07', -1e12, 0], ['19:07', 15, 7 as never]] as const) {
      const out = lectureTime(p, g, r);
      expect(out === null || /^([01]\d|2[0-3]):[0-5]\d$/.test(out), `${p} ${g} ${r}: ${out}`).toBe(true);
    }
    expect(lectureTime('19:07', 15, 5)).toBe('19:25');
  });
});

describe('the name matcher and display on hostile names', () => {
  const stored = (n: number): ExistingLecturer[] => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `Ustaz Nama${i} Contoh${i % 17} bin Ahmad`, hasPhoto: false }));

  it('never throws on odd input and gives none for nothing to match', () => {
    for (const t of ['', ' ', '\u202e', '.', '...', 'Dr', 'Ust. Dr. Prof.', 'a', 'ab', '\u0000', '<script>', 5 as never, null as never, undefined as never, {} as never]) {
      expect(() => matchLecturer(t, stored(5)), String(t)).not.toThrow();
      expect(() => displayLecturerName(t as never)).not.toThrow();
      expect(() => normaliseLecturerName(t as never)).not.toThrow();
    }
    expect(matchLecturer('Ustaz Ali', [])).toEqual({ kind: 'none' });
    expect(matchLecturer('Ustaz Ali', null as never)).toEqual({ kind: 'none' });
    expect(matchLecturer('Dr', stored(5))).toEqual({ kind: 'none' });
  });

  it('a stored list with odd entries is skipped, not trusted', () => {
    const odd = [{ id: 'x', name: 5 }, { id: 'y' }, null, undefined, 'str', { id: 'z', name: 'Ustaz Ahmad bin Ali' }] as never;
    expect(() => matchLecturer('Ustaz Ahmad bin Ali', odd)).not.toThrow();
  });

  it('a name equal to a prototype key or an id is only a name', () => {
    for (const t of ['__proto__', 'constructor', 'toString', 'hasOwnProperty', 'p1', 'id']) {
      const m = matchLecturer(t, [{ id: 'p1', name: 'Ustaz Nama Panjang', hasPhoto: false }, { id: '__proto__', name: 'Ustaz Lain Sekali', hasPhoto: false }]);
      expect(m.kind === 'exact' || m.kind === 'near' || m.kind === 'none').toBe(true);
      expect(m.kind === 'exact' ? ['p1', '__proto__'].includes(m.id) : true).toBe(true);
    }
    expect(matchLecturer('__proto__', [{ id: 'q', name: '__proto__', hasPhoto: false }])).toEqual({ kind: 'exact', id: 'q' });
  });

  it('a name of 120 characters made of two-letter words against two thousand stored lecturers is fast', () => {
    const poster = Array.from({ length: 40 }, (_, i) => `ab${i % 9}`).join(' ').slice(0, 120);
    within(4000, () => {
      for (let i = 0; i < 20; i++) matchLecturer(`${poster} ${i}`, stored(2000));
    });
  });

  it('a megabyte of name text is cut before it is worked on', () => {
    within(3000, () => {
      matchLecturer('Ustaz '.repeat(200_000), stored(10));
      displayLecturerName('Ustaz Ahmad '.repeat(200_000));
      normaliseLecturerName('Ustaz Ahmad '.repeat(200_000));
    });
  });

  it('the display form holds no control or direction character and is at most 120 characters', () => {
    for (const t of ['\u202eustaz AHMAD\u200b bin ali', 'USTAZ\nALI\tBAKAR', 'ust.dr.mohamad bin\u0000ali', '<B>ustaz</B> ali', 'x'.repeat(5000), 'ProfDr.Ali', 'ph.d', 'ａｂｃ ｄｅｆ']) {
      const d = displayLecturerName(t);
      expect(d, t.slice(0, 20)).not.toMatch(BAD);
      expect(Array.from(d).length).toBeLessThanOrEqual(KI_LIMITS.lecturer);
    }
  });
});

describe('buildDraft over a hostile result', () => {
  const times: DayTimes = { subuh: '05:50', zohor: '13:10', asar: '16:30', maghrib: '19:07', isyak: '20:20' };
  const KEYS = ['id', 'date', 'outsideMonth', 'isLecture', 'label', 'slot', 'time', 'timeSource', 'prayerTime', 'topic', 'lecturerText', 'otherText', 'lecturer', 'page', 'face', 'faceIndex', 'confidence', 'duplicateOf', 'state', 'flags', 'ticked'].sort();

  const draftOf = (rows: Record<string, unknown>[], lecturers: ExistingLecturer[] = []): ReturnType<typeof buildDraft> => {
    const parsed = parseReaderResult(raw({ month: 12, year: 2026, rows }), PAGE, 2026);
    if (!parsed.ok) throw new Error(parsed.code);
    return buildDraft({
      result: parsed.value, today: '2026-11-27', gapMinutes: 15, roundMinutes: 5,
      prayerTimes: new Map(Array.from({ length: 31 }, (_, i) => [`2026-12-${String(i + 1).padStart(2, '0')}`, times] as const)),
      lecturers, lectures: [], match: matchLecturer, display: displayLecturerName,
    });
  };

  it('a row holds exactly the fields of the contract, and nothing the reader named', () => {
    const d = draftOf([row({ id: 'r99', penceramahId: 'p1', surauId: 'z', path: '/x', state: 'ok', ticked: true, faceIndex: 4, duplicateOf: 'k1' })]);
    expect(Object.keys(d.rows[0]!).sort()).toEqual(KEYS);
    expect(d.rows[0]!.id).toBe('r1');
    expect(d.rows[0]!.faceIndex).toBeNull();
    expect(d.rows[0]!.duplicateOf).toBeNull();
    expect(Object.keys(d).sort()).toEqual(['formatVersion', 'gapMinutes', 'heading', 'month', 'prayerByDate', 'roundMinutes', 'rows', 'summary', 'year'].filter((k) => k !== 'formatVersion').sort());
  });

  it('lecturer names that are keys of an object, ids or markup are plain new names', () => {
    const d = draftOf(['__proto__', 'constructor', 'toString', 'p1', '<img src=x onerror=alert(1)>', "Robert'); DROP TABLE x;--"].map((lecturer, i) => row({ day: i + 1, lecturer })), [{ id: 'p1', name: 'Ustaz Lama Sekali', hasPhoto: false }]);
    for (const r of d.rows) expect(r.lecturer.kind === 'existing' ? r.lecturer.id : null).not.toBe('p1');
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it('120 hostile rows against 500 stored lecturers are drafted quickly', () => {
    const lecturers = Array.from({ length: 500 }, (_, i) => ({ id: `p${i}`, name: `Ustaz Nama${i} Contoh${i % 17} bin Ahmad`, hasPhoto: i % 2 === 0 }));
    const rows = Array.from({ length: 120 }, (_, i) => row({ day: (i % 28) + 1, lecturer: `Ustaz Nama${i} ${'ab '.repeat(30)}`, topic: 'x'.repeat(5000), face: null }));
    within(5000, () => expect(draftOf(rows, lecturers).rows).toHaveLength(120));
  });

  it('a row with no prayer time for its day is blocked, never given a made up time', () => {
    const parsed = parseReaderResult(raw({ month: 12, year: 2026, rows: [row({ day: 3 })] }), PAGE, 2026);
    if (!parsed.ok) throw new Error('x');
    const d = buildDraft({ result: parsed.value, today: '2026-11-27', gapMinutes: 15, roundMinutes: 5, prayerTimes: new Map(), lecturers: [], lectures: [], match: matchLecturer, display: displayLecturerName });
    const r = d.rows[0] as DraftRow;
    expect(r.time).toBeNull();
    expect(r.state).toBe('blocked');
    expect(r.flags).toContain('no_prayer_time');
  });

  it('a gap or rounding that is not a number gives no time rather than a bad one', () => {
    const parsed = parseReaderResult(raw({ month: 12, year: 2026, rows: [row({ day: 3 })] }), PAGE, 2026);
    if (!parsed.ok) throw new Error('x');
    for (const gapMinutes of [NaN, Infinity, -Infinity]) {
      const d = buildDraft({ result: parsed.value, today: '2026-11-27', gapMinutes, roundMinutes: 5, prayerTimes: new Map([['2026-12-03', times]]), lecturers: [], lectures: [], match: matchLecturer, display: displayLecturerName });
      expect(d.rows[0]!.time === null || /^\d\d:\d\d$/.test(d.rows[0]!.time!)).toBe(true);
    }
  });
});

describe('quota rules', () => {
  const facts = { enabled: true, activeForSurau: 0, usedToday: 0, usedThisMonth: 0, usedTodayAll: 0, globalPerDay: 150 };

  it('the refusals come in the fixed order and each limit is exact', () => {
    expect(quotaDecision(facts)).toEqual({ ok: true });
    expect(quotaDecision({ ...facts, enabled: false, activeForSurau: 5, usedToday: 99 })).toEqual({ ok: false, code: 'feature_off' });
    expect(quotaDecision({ ...facts, activeForSurau: 1, usedToday: 99 })).toEqual({ ok: false, code: 'busy' });
    expect(quotaDecision({ ...facts, usedToday: 9 })).toEqual({ ok: true });
    expect(quotaDecision({ ...facts, usedToday: 10, usedThisMonth: 99 })).toEqual({ ok: false, code: 'limit_day' });
    expect(quotaDecision({ ...facts, usedThisMonth: 39 })).toEqual({ ok: true });
    expect(quotaDecision({ ...facts, usedThisMonth: 40 })).toEqual({ ok: false, code: 'limit_month' });
    expect(quotaDecision({ ...facts, usedTodayAll: 149 })).toEqual({ ok: true });
    expect(quotaDecision({ ...facts, usedTodayAll: 150 })).toEqual({ ok: false, code: 'limit_global' });
  });

  it('the day and month windows cut at local midnight, over a year end, a leap day and a zone with a clock change', () => {
    const cases: Array<[string, string]> = [
      ['2026-12-31T16:30:00.000Z', 'Asia/Kuala_Lumpur'], ['2028-02-28T16:30:00.000Z', 'Asia/Kuala_Lumpur'], ['2028-02-29T00:00:00.000Z', 'Asia/Kuala_Lumpur'],
      ['2026-03-29T00:30:00.000Z', 'Europe/London'], ['2026-10-25T00:30:00.000Z', 'Europe/London'], ['2026-11-27T04:00:00.000Z', 'Pacific/Kiritimati'], ['2026-11-27T04:00:00.000Z', 'Etc/GMT+12'],
    ];
    for (const [iso, tz] of cases) {
      const now = new Date(iso);
      const w = quotaWindows(now, tz);
      const t = now.getTime();
      expect(Date.parse(w.dayStart), `${iso} ${tz}`).toBeLessThanOrEqual(t);
      expect(Date.parse(w.nextDay), `${iso} ${tz}`).toBeGreaterThan(t);
      expect(Date.parse(w.nextDay) - Date.parse(w.dayStart)).toBeLessThanOrEqual(25 * 3_600_000);
      expect(Date.parse(w.nextDay) - Date.parse(w.dayStart)).toBeGreaterThanOrEqual(23 * 3_600_000);
      expect(Date.parse(w.monthStart)).toBeLessThanOrEqual(Date.parse(w.dayStart));
      expect(Date.parse(w.nextMonth)).toBeGreaterThanOrEqual(Date.parse(w.nextDay));
    }
  });

  it('a time zone that is not a zone is turned into the default one before it reaches the windows', () => {
    for (const tz of ['', '../../etc/passwd', 'Mars/Phobos', 5, null, {}, 'a'.repeat(5000)]) {
      const w = quotaWindows(new Date('2026-11-27T04:00:00.000Z'), tzOf({ location: { timezone: tz } }));
      expect(Date.parse(w.dayStart)).toBe(Date.parse('2026-11-26T16:00:00.000Z'));
    }
  });
});
