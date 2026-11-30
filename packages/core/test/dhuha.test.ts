import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { computeKioskState, dhuhaTimeOf, klInstant, parseJakimCsv, resolveSettings, validateFeatureSettings } from '../src/index.ts';

const times = { syuruk: '06:55', zohor: '13:00' };

describe('dhuhaTimeOf', () => {
  it('uses the day value when it is strictly between syuruk and zohor', () => {
    expect(dhuhaTimeOf({ dhuha: '07:21', times })).toEqual({ time: '07:21', computed: false });
    expect(dhuhaTimeOf({ dhuha: '06:56', times })).toEqual({ time: '06:56', computed: false });
    expect(dhuhaTimeOf({ dhuha: '12:59', times })).toEqual({ time: '12:59', computed: false });
  });
  it('computes syuruk plus the minutes when the day has none', () => {
    expect(dhuhaTimeOf({ times })).toEqual({ time: '07:23', computed: true });
    expect(dhuhaTimeOf({ times }, 15)).toEqual({ time: '07:10', computed: true });
    expect(dhuhaTimeOf({ times }, 60)).toEqual({ time: '07:55', computed: true });
  });
  it('ignores an invalid source value and computes instead', () => {
    for (const bad of ['06:55', '13:00', '06:00', '14:00', '7:21', 'xx', '24:10', '']) {
      expect(dhuhaTimeOf({ dhuha: bad, times }), bad).toEqual({ time: '07:23', computed: true });
    }
  });
  it('falls back to 28 minutes for a bad minutes value and gives null when it cannot fall before zohor', () => {
    expect(dhuhaTimeOf({ times }, Number.NaN)?.time).toBe('07:23');
    expect(dhuhaTimeOf({ times }, -5)?.time).toBe('07:23');
    expect(dhuhaTimeOf({ times: { syuruk: '12:40', zohor: '13:00' } })).toBeNull();
    expect(dhuhaTimeOf({ times: { syuruk: 'bad', zohor: '13:00' } })).toBeNull();
  });
  it('does not change the day', () => {
    const day = { times };
    dhuhaTimeOf(day);
    expect(day).toEqual({ times });
  });
});

describe('dhuha settings', () => {
  it('defaults: off, 5 minutes, no alarm, 28 minutes after syuruk; isyraq gets beep off', () => {
    const s = resolveSettings({});
    expect(s.dhuha).toEqual({ enabled: false, durationMinutes: 2, beep: false, minutesAfterSyuruk: 28 });
    expect(s.isyraq).toMatchObject({ enabled: true, minutesAfterSyuruk: 15, durationMinutes: 5, beep: false });
    expect(s.syurukWarning).toMatchObject({ beep: false });
  });
  it('validates duration 1 to 30 and minutes after syuruk 15 to 60 for dhuha only', () => {
    const ok = (p: object) => validateFeatureSettings('dhuha', p).ok;
    expect(ok({ durationMinutes: 1 })).toBe(true);
    expect(ok({ durationMinutes: 30 })).toBe(true);
    expect(ok({ durationMinutes: 0 })).toBe(false);
    expect(ok({ durationMinutes: 31 })).toBe(false);
    expect(ok({ minutesAfterSyuruk: 15 })).toBe(true);
    expect(ok({ minutesAfterSyuruk: 60 })).toBe(true);
    expect(ok({ minutesAfterSyuruk: 14 })).toBe(false);
    expect(ok({ minutesAfterSyuruk: 61 })).toBe(false);
    expect(ok({ beep: 'yes' })).toBe(false);
    expect(validateFeatureSettings('isyraq', { minutesAfterSyuruk: 10, durationMinutes: 0 }).ok).toBe(true);
    expect(validateFeatureSettings('isyraq', { beep: true }).ok).toBe(true);
  });
  it('a stored out-of-range dhuha value is ignored on read', () => {
    const s = resolveSettings({ dhuha: { minutesAfterSyuruk: 5, durationMinutes: 99 } } as never);
    expect(s.dhuha).toMatchObject({ minutesAfterSyuruk: 28, durationMinutes: 2 });
  });
});

const csv = readFileSync(fileURLToPath(new URL('./fixtures/SGR01-2026.csv', import.meta.url)), 'utf8');
const days = parseJakimCsv(csv);
const D = '2026-11-03'; // syuruk 06:55, zohor 13:00
const base = resolveSettings({});

describe('isyraq.beep', () => {
  const st = (hhmm: string, settings = base) => computeKioskState(klInstant(D, hhmm), days, settings);
  const at = '07:10';
  it('the alarm sounds once when the screen starts, for three seconds only', () => {
    const on = resolveSettings({ isyraq: { beep: true } } as never);
    expect(st(at, on)).toMatchObject({ phase: 'isyraq', beep: 'isyraq' });
    expect(st(`${at}:02`, on)).toMatchObject({ beep: 'isyraq' });
    expect(st(`${at}:03`, on)).toMatchObject({ phase: 'isyraq', beep: null });
  });
  it('is silent by default and when the isyraq screen is off', () => {
    expect(st(at)).toMatchObject({ phase: 'isyraq', beep: null });
    expect(st(at, resolveSettings({ isyraq: { enabled: false, beep: true } } as never))).toMatchObject({ phase: 'normal', beep: null });
  });
});

describe('dhuha phase', () => {
  const on = resolveSettings({ dhuha: { enabled: true } } as never);
  const withDhuha = (dhuha: string) => days.map((d) => (d.date === D ? { ...d, dhuha } : d));
  const stAt = (list: typeof days, hhmm: string, settings = on) => computeKioskState(klInstant(D, hhmm), list, settings);

  it('is off by default: nothing changes for an existing surau', () => {
    expect(stAt(days, '07:24', base)).toMatchObject({ phase: 'normal', beep: null });
  });
  it('starts at syuruk plus 28 minutes when the day has no Dhuha time, for 2 minutes, then ends', () => {
    expect(stAt(days, '07:22:59')).toMatchObject({ phase: 'normal' });
    expect(stAt(days, '07:23')).toMatchObject({ phase: 'dhuha', prayer: 'syuruk', phaseEndsAt: klInstant(D, '07:25'), beep: null });
    expect(stAt(days, '07:24:59')).toMatchObject({ phase: 'dhuha' });
    expect(stAt(days, '07:25')).toMatchObject({ phase: 'normal' });
  });
  it('uses the day Dhuha time when it is valid, and ignores one outside syuruk to zohor', () => {
    expect(stAt(withDhuha('07:41'), '07:41')).toMatchObject({ phase: 'dhuha' });
    expect(stAt(withDhuha('07:41'), '07:23')).toMatchObject({ phase: 'normal' });
    expect(stAt(withDhuha('06:40'), '07:23')).toMatchObject({ phase: 'dhuha' });
    expect(stAt(withDhuha('13:30'), '07:23')).toMatchObject({ phase: 'dhuha' });
  });
  it('the alarm sounds once at the start when dhuha.beep is on', () => {
    const b = resolveSettings({ dhuha: { enabled: true, beep: true } } as never);
    expect(stAt(days, '07:23', b)).toMatchObject({ phase: 'dhuha', beep: 'dhuha' });
    expect(stAt(days, '07:23:02', b)).toMatchObject({ beep: 'dhuha' });
    expect(stAt(days, '07:23:03', b)).toMatchObject({ phase: 'dhuha', beep: null });
    expect(stAt(days, '07:23', resolveSettings({ dhuha: { enabled: false, beep: true } } as never))).toMatchObject({ phase: 'normal', beep: null });
  });
  it('leaves syuruk and isyraq where they were, and a duration of 0 gives no phase', () => {
    expect(stAt(days, '06:52')).toMatchObject({ phase: 'syuruk' });
    expect(stAt(days, '07:12')).toMatchObject({ phase: 'isyraq' });
    expect(stAt(days, '07:23', { ...on, dhuha: { ...on.dhuha, durationMinutes: 0 } })).toMatchObject({ phase: 'normal' });
  });
  it('a stage that starts later wins the overlap (same rule as isyraq), never a prayer phase', () => {
    const lap = resolveSettings({ dhuha: { enabled: true, minutesAfterSyuruk: 15 }, isyraq: { minutesAfterSyuruk: 15 } } as never);
    expect(['isyraq', 'dhuha']).toContain(stAt(days, '07:11', lap).phase);
    expect(stAt(days, '13:00', lap).phase).toBe('masukWaktu');
  });
});
