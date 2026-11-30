import { describe, expect, it } from 'vitest';
import { quotaDecision, quotaWindows } from '../../src/kuliahImport/index.ts';

const ok = { enabled: true, activeForSurau: 0, usedToday: 0, usedThisMonth: 0, usedTodayAll: 0, globalPerDay: 150 };

describe('quotaDecision', () => {
  it('quotaDecision order: off, busy, day, month, global', () => {
    const all = { enabled: false, activeForSurau: 1, usedToday: 10, usedThisMonth: 40, usedTodayAll: 150, globalPerDay: 150 };
    expect(quotaDecision(all)).toEqual({ ok: false, code: 'feature_off' });
    expect(quotaDecision({ ...all, enabled: true })).toEqual({ ok: false, code: 'busy' });
    expect(quotaDecision({ ...all, enabled: true, activeForSurau: 0 })).toEqual({ ok: false, code: 'limit_day' });
    expect(quotaDecision({ ...all, enabled: true, activeForSurau: 0, usedToday: 9 })).toEqual({ ok: false, code: 'limit_month' });
    expect(quotaDecision({ ...all, enabled: true, activeForSurau: 0, usedToday: 9, usedThisMonth: 39 })).toEqual({ ok: false, code: 'limit_global' });
  });
  it('allows a surau under every limit', () => {
    expect(quotaDecision(ok)).toEqual({ ok: true });
    expect(quotaDecision({ ...ok, usedToday: 9, usedThisMonth: 39, usedTodayAll: 149 })).toEqual({ ok: true });
  });
});

describe('quotaWindows', () => {
  it('quotaWindows uses the surau time zone at month end', () => {
    // 2026-11-30 17:30 UTC is 2026-12-01 01:30 in Kuala Lumpur.
    const w = quotaWindows(new Date('2026-11-30T17:30:00Z'), 'Asia/Kuala_Lumpur');
    expect(w).toEqual({
      dayStart: '2026-11-30T16:00:00.000Z',
      nextDay: '2026-12-01T16:00:00.000Z',
      monthStart: '2026-11-30T16:00:00.000Z',
      nextMonth: '2026-12-31T16:00:00.000Z',
    });
  });
  it('rolls the year at the end of December', () => {
    const w = quotaWindows(new Date('2026-12-31T04:00:00Z'), 'Asia/Kuala_Lumpur');
    expect(w.nextDay).toBe('2026-12-31T16:00:00.000Z');
    expect(w.nextMonth).toBe('2026-12-31T16:00:00.000Z');
    expect(w.monthStart).toBe('2026-11-30T16:00:00.000Z');
  });
});
