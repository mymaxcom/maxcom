import type { DatabaseSync } from 'node:sqlite';
import { KI_LIMITS, quotaDecision, quotaWindows } from '@surau/core';
import type { QuotaFacts, QuotaRefusal } from '@surau/core';
import { activeJobOf, countStatus, insertJob, insertUsage, userNameOf } from './store.ts';
import type { FileKind } from './store.ts';

/** More jobs than this waiting at once (all suraus) and a new file is turned away. */
export const MAX_QUEUED_TOTAL = 10;

export interface QuotaView { dayUsed: number; dayMax: number; monthUsed: number; monthMax: number; nextDay: string; nextMonth: string }

const countUsage = (db: DatabaseSync, surauId: string | null, from: string, to: string): number => {
  const r = surauId === null
    ? db.prepare('SELECT COUNT(*) AS n FROM kuliah_import_usage WHERE at >= ? AND at < ?').get(from, to)
    : db.prepare('SELECT COUNT(*) AS n FROM kuliah_import_usage WHERE surau_id = ? AND at >= ? AND at < ?').get(surauId, from, to);
  return Number(r?.n ?? 0);
};

export function quotaView(db: DatabaseSync, surauId: string, now: Date, tz: string): QuotaView {
  const w = quotaWindows(now, tz);
  return {
    dayUsed: countUsage(db, surauId, w.dayStart, w.nextDay), dayMax: KI_LIMITS.perDay,
    monthUsed: countUsage(db, surauId, w.monthStart, w.nextMonth), monthMax: KI_LIMITS.perMonth,
    nextDay: w.nextDay, nextMonth: w.nextMonth,
  };
}

export type AdmitResult =
  | { ok: true }
  | { ok: false; code: QuotaRefusal | 'server_busy'; detail?: Record<string, string | number> };

export interface AdmitInput {
  surauId: string; jobId: string; fileName: string; kind: FileKind; sha256: string; bytes: number;
  createdBy: string; deviceId: string | null; now: Date; tz: string; enabled: boolean; globalPerDay: number;
}

/**
 * The quota check and the insert of the job and its usage row in ONE transaction, so two uploads at the same moment
 * cannot both pass the limit of one surau or the ceiling over all of them. The refusal order is `quotaDecision`'s.
 */
export function admitJob(db: DatabaseSync, i: AdmitInput): AdmitResult {
  db.exec('BEGIN IMMEDIATE');
  try {
    const active = activeJobOf(db, i.surauId);
    const w = quotaWindows(i.now, i.tz);
    const facts: QuotaFacts = {
      enabled: i.enabled,
      activeForSurau: active === null ? 0 : 1,
      usedToday: countUsage(db, i.surauId, w.dayStart, w.nextDay),
      usedThisMonth: countUsage(db, i.surauId, w.monthStart, w.nextMonth),
      usedTodayAll: countUsage(db, null, w.dayStart, w.nextDay),
      globalPerDay: i.globalPerDay,
    };
    const verdict = quotaDecision(facts);
    if (!verdict.ok) {
      db.exec('ROLLBACK');
      if (verdict.code === 'busy' && active !== null) {
        return { ok: false, code: 'busy', detail: { jobId: active.id, fileName: active.fileName, by: userNameOf(db, active.createdBy), at: active.createdAt } };
      }
      if (verdict.code === 'limit_day') return { ok: false, code: 'limit_day', detail: { resetAt: w.nextDay } };
      if (verdict.code === 'limit_month') return { ok: false, code: 'limit_month', detail: { resetAt: w.nextMonth } };
      return { ok: false, code: verdict.code };
    }
    if (countStatus(db, 'queued') >= MAX_QUEUED_TOTAL) {
      db.exec('ROLLBACK');
      return { ok: false, code: 'server_busy' };
    }
    insertJob(db, { surauId: i.surauId, id: i.jobId, fileName: i.fileName, kind: i.kind, sha256: i.sha256, bytes: i.bytes, createdBy: i.createdBy, deviceId: i.deviceId, now: i.now });
    insertUsage(db, i.surauId, i.jobId, i.now);
    db.exec('COMMIT');
    return { ok: true };
  } catch (e) {
    try { db.exec('ROLLBACK'); } catch { /* already closed */ }
    throw e;
  }
}

/** The ceiling over all suraus: `SURAU_KULIAH_IMPORT_DAILY_MAX`, an integer 1..5000, default the contract's. */
export function globalPerDayFrom(env: NodeJS.ProcessEnv): number {
  const raw = (env.SURAU_KULIAH_IMPORT_DAILY_MAX ?? '').trim();
  if (!/^\d{1,4}$/.test(raw)) return KI_LIMITS.globalPerDay;
  const n = Number(raw);
  return n >= 1 && n <= 5000 ? n : KI_LIMITS.globalPerDay;
}
