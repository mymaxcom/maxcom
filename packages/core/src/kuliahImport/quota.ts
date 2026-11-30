import { dateOf, instantOf } from '../time.ts';
import { KI_LIMITS } from './types.ts';

export type QuotaRefusal = 'feature_off' | 'busy' | 'limit_day' | 'limit_month' | 'limit_global';
export interface QuotaFacts {
  enabled: boolean; activeForSurau: number; usedToday: number; usedThisMonth: number; usedTodayAll: number; globalPerDay: number;
}

/** Refusals in a fixed order: switch off, a job already active, day, month, then the ceiling over all suraus. */
export function quotaDecision(f: QuotaFacts): { ok: true } | { ok: false; code: QuotaRefusal } {
  if (!f.enabled) return { ok: false, code: 'feature_off' };
  if (f.activeForSurau >= KI_LIMITS.perSurauActive) return { ok: false, code: 'busy' };
  if (f.usedToday >= KI_LIMITS.perDay) return { ok: false, code: 'limit_day' };
  if (f.usedThisMonth >= KI_LIMITS.perMonth) return { ok: false, code: 'limit_month' };
  if (f.usedTodayAll >= f.globalPerDay) return { ok: false, code: 'limit_global' };
  return { ok: true };
}

const pad = (n: number): string => String(n).padStart(2, '0');

/** Day and month windows in the surau's time zone, as ISO instants. */
export function quotaWindows(now: Date, tz: string): { dayStart: string; nextDay: string; monthStart: string; nextMonth: string } {
  const today = dateOf(now, tz);
  const [y, m, d] = today.split('-').map(Number) as [number, number, number];
  const next = new Date(Date.UTC(y, m - 1, d + 1));
  const nextDate = `${next.getUTCFullYear().toString().padStart(4, '0')}-${pad(next.getUTCMonth() + 1)}-${pad(next.getUTCDate())}`;
  const firstOfMonth = `${String(y).padStart(4, '0')}-${pad(m)}-01`;
  const nm = new Date(Date.UTC(y, m, 1));
  const firstOfNext = `${String(nm.getUTCFullYear()).padStart(4, '0')}-${pad(nm.getUTCMonth() + 1)}-01`;
  const at = (date: string): string => instantOf(date, '00:00', tz).toISOString();
  return { dayStart: at(today), nextDay: at(nextDate), monthStart: at(firstOfMonth), nextMonth: at(firstOfNext) };
}
