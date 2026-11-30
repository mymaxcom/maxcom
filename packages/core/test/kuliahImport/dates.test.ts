import { describe, expect, it } from 'vitest';
import { rowDates } from '../../src/kuliahImport/index.ts';

const rows = (...days: number[]) => days.map((day) => ({ day, otherMonth: false }));

describe('rowDates', () => {
  it('rowDates keeps a reader marked 30 in the heading month and flags it', () => {
    const r = rowDates([{ day: 30, otherMonth: true }, { day: 1, otherMonth: false }, { day: 2, otherMonth: false }], 11, 2026);
    expect(r[0]).toEqual({ date: '2026-11-30', outsideMonth: true });
    expect(r[1]).toEqual({ date: '2026-11-01', outsideMonth: false });
    expect(r[2]).toEqual({ date: '2026-11-02', outsideMonth: false });
  });
  it('rowDates keeps a day 30 placed in the first row in the heading month', () => {
    const r = rowDates([{ day: 30, otherMonth: false }, ...rows(1, 2, 3)], 12, 2026);
    expect(r.map((x) => x.date)).toEqual(['2026-12-30', '2026-12-01', '2026-12-02', '2026-12-03']);
    expect(r.every((x) => !x.outsideMonth)).toBe(true);
  });
  it('rowDates reads a second 1 and 2 after the 31st as the next month', () => {
    const r = rowDates(rows(1, 2, 29, 30, 31, 1, 2), 12, 2026);
    expect(r[5]).toEqual({ date: '2027-01-01', outsideMonth: true });
    expect(r[6]).toEqual({ date: '2027-01-02', outsideMonth: true });
    expect(r[4]).toEqual({ date: '2026-12-31', outsideMonth: false });
  });
  it('reads a marked 1 after the last days as the next month', () => {
    const r = rowDates([...rows(29, 30), { day: 1, otherMonth: true }], 11, 2026);
    expect(r[2]).toEqual({ date: '2026-12-01', outsideMonth: true });
  });
  it('rowDates keeps the two halves of a weekend on one date', () => {
    const r = rowDates(rows(5, 6, 6, 7), 11, 2026);
    expect(r.map((x) => x.date)).toEqual(['2026-11-05', '2026-11-06', '2026-11-06', '2026-11-07']);
  });
  it('keeps two halves of a day in the next month together', () => {
    const r = rowDates(rows(1, 29, 30, 1, 1), 11, 2026);
    expect(r[3]!.date).toBe('2026-12-01');
    expect(r[4]!.date).toBe('2026-12-01');
  });
  it('rowDates gives null for 31 in a 30 day month', () => {
    const r = rowDates(rows(30, 31), 11, 2026);
    expect(r[0]!.date).toBe('2026-11-30');
    expect(r[1]).toEqual({ date: null, outsideMonth: false });
  });
  it('handles February of a leap year', () => {
    const r = rowDates(rows(29, 30), 2, 2028);
    expect(r[0]!.date).toBe('2028-02-29');
    expect(r[1]!.date).toBeNull();
  });
});
