/**
 * Kewangan with full flexibility: a person who may write finance is never stopped by a workflow rule.
 * Every newly allowed action is checked against the sum of the entries: tabung balances, month totals, the TV card,
 * the monthly report and its PDF. A closed month's saved report is never rewritten.
 */
import { afterEach, describe, expect, it } from 'vitest';
import type { DatabaseSync } from 'node:sqlite';
import { klInstant } from '@surau/core';
import { openDb } from '../src/db.ts';
import { createUser } from '../src/auth/users.ts';
import { putItem } from '../src/content/store.ts';
import { getSettings, putFeature } from '../src/settingsStore.ts';
import { buildTabung } from '../src/finance/tabung.ts';
import { renderReportPdf } from '../src/finance/pdf.ts';
import { freezeReport, reportFor } from '../src/finance/report.ts';
import {
  appendEntry, ensureSeeded, fundBalance, getEntry, listFunds, listMonths, listPerihal, monthReportJson, putFundIn, putMonthIn, putPerihalIn,
} from '../src/finance/store.ts';

const dbs: DatabaseSync[] = [];
afterEach(() => { for (const d of dbs.splice(0)) d.close(); });

const NOW = klInstant('2026-11-10', '10:00');
const box = { surauId: 'sdm', now: NOW, role: 'box' as const };
const SURAU = { name: 'Surau Contoh', kind: 'surau' };

function setup() {
  const db = openDb(':memory:');
  dbs.push(db);
  putFeature(db, 'finance', { enabled: true }, 'test', undefined, 'sdm');
  putFeature(db, 'tabungCard', { enabled: true }, 'test', undefined, 'sdm');
  ensureSeeded(db, 'test', NOW, 'sdm');
  const funds = listFunds(db, undefined, 'sdm');
  const per = listPerihal(db, undefined, 'sdm');
  const u1 = createUser(db, { name: 'Bendahari', roles: ['treasurer'] }, 'test', 'sdm').id;
  const u2 = createUser(db, { name: 'Pengerusi', roles: ['admin'] }, 'test', 'sdm').id;
  const ctx = { ...box, freeze: (ym: string) => freezeReport(db, ym, NOW, 'box', 'sdm') };
  return {
    db, ctx, fundA: funds[0]!.id, fundB: funds[1]!.id, u1, u2,
    perIn: per.find((p) => p.direction === 'in')!.id, perOut: per.find((p) => p.label === 'Utiliti')!.id,
    perPen: per.find((p) => p.system === 'penceramah')!.id,
  };
}
type S = ReturnType<typeof setup>;

const cash = (s: S, id: string, amountSen: number, extra: Record<string, unknown> = {}) => ({
  id, kind: 'in', entryDate: '2026-11-06', fundId: s.fundA, perihalId: s.perIn, amountSen, method: 'tunai',
  counters: [{ userId: s.u1 }, { userId: s.u2 }], ...extra,
});
const pay = (s: S, id: string, amountSen: number, extra: Record<string, unknown> = {}) => ({
  id, kind: 'out', entryDate: '2026-11-07', fundId: s.fundA, perihalId: s.perOut, amountSen, method: 'bank', reference: 'FPX1', payee: 'TNB', ...extra,
});
const adj = (s: S, id: string, correctsId: string, extra: Record<string, unknown> = {}) => ({
  id, kind: 'adjust', entryDate: '2026-11-10', fundId: s.fundA, correctsId, correctionKind: 'amount', amountSen: 90000,
  reason: 'Salah taip jumlah: 900', ...extra,
});

/** The PDF as plain text (the file has uncompressed streams). */
const pdfText = (db: DatabaseSync, ym: string, closed?: { at: string; by: string }): string =>
  renderReportPdf(reportFor(db, ym, NOW, 'box', 'sdm'), SURAU, closed).toString('latin1');
const rm = (sen: number): string => {
  const abs = Math.abs(sen);
  const body = `RM ${String(Math.floor(abs / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${String(abs % 100).padStart(2, '0')}`;
  return sen < 0 ? `\\(${body}\\)` : body;
};

/** Every figure in sight is the sum of the entries: balances, the month report (rows and totals), the PDF and the TV card. */
function agree(s: S, ym: string, expected: Record<string, number>): void {
  const total = Object.values(expected).reduce((a, n) => a + n, 0);
  for (const [id, sen] of Object.entries(expected)) expect(fundBalance(s.db, id, 'sdm'), `balance ${id}`).toBe(sen);
  const rep = reportFor(s.db, ym, NOW, 'box', 'sdm');
  expect(rep.totals.closingSen).toBe(total);
  for (const row of rep.funds) {
    expect(row.openingSen + row.inSen - row.outSen + row.correctionsSen).toBe(row.closingSen);
    if (expected[row.fundId] !== undefined) expect(row.closingSen).toBe(expected[row.fundId]);
  }
  expect(rep.totals.openingSen + rep.totals.inSen - rep.totals.outSen + rep.totals.correctionsSen).toBe(rep.totals.closingSen);
  expect(pdfText(s.db, ym)).toContain(`(${rm(total)})`);
  const card = buildTabung(s.db, NOW, getSettings(s.db, 'sdm'), 'sdm')!;
  for (const row of card.rows) if (expected[row.id] !== undefined) expect(row.valueSen, `TV ${row.name}`).toBe(expected[row.id]);
}

describe('a tabung', () => {
  it('is archived at any balance, still takes entries and corrections, and may go below zero', () => {
    const s = setup();
    appendEntry(s.db, cash(s, 'e1', 100000), 'test', box);
    appendEntry(s.db, cash(s, 'e2', 50000, { fundId: s.fundB }), 'test', box);
    const a = listFunds(s.db, undefined, 'sdm')[0]!;
    putFundIn(s.db, a.id, { name: a.name, public: true, jumaat: true, sortOrder: 1, archivedAt: '2026-11-10T02:00:00.000Z' }, 'test', undefined, 'sdm');
    expect(listFunds(s.db, undefined, 'sdm').map((f) => f.id)).not.toContain(s.fundA);
    agree(s, '2026-11', { [s.fundA]: 100000, [s.fundB]: 50000 });
    // an entry, a payment far above the balance (it goes below zero) and a correction, all in the archived tabung
    appendEntry(s.db, cash(s, 'e3', 2500), 'test', box);
    appendEntry(s.db, pay(s, 'e4', 200000), 'test', box);
    agree(s, '2026-11', { [s.fundA]: -97500, [s.fundB]: 50000 });
    appendEntry(s.db, adj(s, 'c1', 'e3', { amountSen: 3000, reason: 'Salah kira jumlah: 30' }), 'test', box);
    agree(s, '2026-11', { [s.fundA]: -97000, [s.fundB]: 50000 });
    appendEntry(s.db, adj(s, 'c2', 'e3', { correctionKind: 'void', amountSen: 0, reason: 'Batal kerana pendua' }), 'test', box, { editedAt: '2026-11-10T09:59:00.000Z' });
    agree(s, '2026-11', { [s.fundA]: -100000, [s.fundB]: 50000 });
    // a negative balance reads in brackets in the report and PDF, and the TV card carries the real figure
    expect(pdfText(s.db, '2026-11')).toContain('(\\(RM 1,000.00\\))');
    // money moves into and out of the archived tabung
    appendEntry(s.db, adj(s, 'c3', 'e2', { fundId: s.fundB, correctionKind: 'fund', toFundId: s.fundA, amountSen: 0, reason: 'Salah tabung: pindah' }), 'test', box);
    agree(s, '2026-11', { [s.fundA]: -50000, [s.fundB]: 0 });
    appendEntry(s.db, adj(s, 'c4', 'e1', { correctionKind: 'fund', toFundId: s.fundB, amountSen: 0, reason: 'Salah tabung: pindah' }), 'test', box);
    agree(s, '2026-11', { [s.fundA]: -150000, [s.fundB]: 100000 });
  });

  it('a perihal that is archived still takes an entry', () => {
    const s = setup();
    putPerihalIn(s.db, s.perIn, { direction: 'in', label: 'Lama', sortOrder: 1, archivedAt: '2026-11-10T02:00:00.000Z' }, 'test', undefined, undefined, 'sdm');
    appendEntry(s.db, cash(s, 'e1', 4000), 'test', box);
    agree(s, '2026-11', { [s.fundA]: 4000, [s.fundB]: 0 });
  });
});

describe('a closed month', () => {
  it('takes an entry and a correction, marks them as added after closing, and its saved report never changes', () => {
    const s = setup();
    appendEntry(s.db, cash(s, 'e1', 100000, { entryDate: '2026-10-30' }), 'test', box);
    putMonthIn(s.db, '2026-10', { status: 'closed' }, 'test', s.ctx);
    const saved = monthReportJson(s.db, '2026-10', 'sdm');
    const before = reportFor(s.db, '2026-10', NOW, 'box', 'sdm');
    expect(before.lateEntries).toBeUndefined();
    appendEntry(s.db, cash(s, 'e2', 2500, { entryDate: '2026-10-31' }), 'test', box);
    appendEntry(s.db, adj(s, 'c1', 'e1', { entryDate: '2026-10-31' }), 'test', box);
    // the saved report is byte for byte what it was; the late list sits beside it
    expect(monthReportJson(s.db, '2026-10', 'sdm')).toBe(saved);
    const after = reportFor(s.db, '2026-10', NOW, 'box', 'sdm');
    expect(after.lateEntries).toEqual(['e2', 'c1']);
    expect({ ...after, lateEntries: undefined }).toEqual({ ...before, lateEntries: undefined });
    expect(after.totals.closingSen).toBe(100000);
    expect(listMonths(s.db, 'sdm').find((m) => m.ym === '2026-10')!.lateEntries).toEqual(['e2', 'c1']);
    // the live figures include them: October's saved close plus the late entries is what November opens with
    expect(fundBalance(s.db, s.fundA, 'sdm')).toBe(92500);
    const nov = reportFor(s.db, '2026-11', NOW, 'box', 'sdm');
    expect(nov.totals.openingSen).toBe(100000 + 2500 - 10000);
    agree(s, '2026-11', { [s.fundA]: 92500, [s.fundB]: 0 });
    // the PDF of the closed month says so
    const text = pdfText(s.db, '2026-10', { at: '2026-11-02T01:00:00.000Z', by: 'Pn Rohani' });
    expect(text).toContain('selepas bulan ini dimuktamadkan');
    expect(text).toContain('(RM 1,000.00)');
    expect(text).not.toContain('(RM 925.00)');
    // closing again takes a new picture that holds everything, and the late list starts over
    putMonthIn(s.db, '2026-10', { status: 'open' }, 'test', s.ctx);
    expect(reportFor(s.db, '2026-10', NOW, 'box', 'sdm').lateEntries).toBeUndefined();
    putMonthIn(s.db, '2026-10', { status: 'closed' }, 'test', s.ctx);
    const again = reportFor(s.db, '2026-10', NOW, 'box', 'sdm');
    expect(again.totals.closingSen).toBe(92500);
    expect(again.lateEntries).toBeUndefined();
  });

  it('months close and reopen in any order, and an earlier month takes entries while a later one is closed', () => {
    const s = setup();
    appendEntry(s.db, cash(s, 'e1', 100000, { entryDate: '2026-10-30' }), 'test', box);
    appendEntry(s.db, cash(s, 'e2', 100, { entryDate: '2026-11-02' }), 'test', box);
    expect(putMonthIn(s.db, '2026-11', { status: 'closed' }, 'test', s.ctx).status).toBe('closed');
    const novSaved = monthReportJson(s.db, '2026-11', 'sdm');
    expect(putMonthIn(s.db, '2026-10', { status: 'closed' }, 'test', s.ctx).status).toBe('closed');
    expect(putMonthIn(s.db, '2026-10', { status: 'open' }, 'test', s.ctx).status).toBe('open');
    appendEntry(s.db, cash(s, 'e3', 700, { entryDate: '2026-10-31' }), 'test', box);
    // November's saved report is untouched but says an October entry came later (its opening moved)
    expect(monthReportJson(s.db, '2026-11', 'sdm')).toBe(novSaved);
    expect(reportFor(s.db, '2026-11', NOW, 'box', 'sdm').lateEntries).toEqual(['e3']);
    expect(reportFor(s.db, '2026-11', NOW, 'box', 'sdm').totals.closingSen).toBe(100100);
    expect(listMonths(s.db, 'sdm').map((m) => [m.status, m.lateEntries])).toEqual([['open', undefined], ['closed', ['e3']]]);
    expect(reportFor(s.db, '2026-10', NOW, 'box', 'sdm').totals.closingSen).toBe(100700);
    expect(fundBalance(s.db, s.fundA, 'sdm')).toBe(100800);
    // reopened, November shows the real figures again
    putMonthIn(s.db, '2026-11', { status: 'open' }, 'test', s.ctx);
    agree(s, '2026-11', { [s.fundA]: 100800, [s.fundB]: 0 });
  });
});

describe('a correction', () => {
  it('may be dated before its original and still adds up in the month it applies', () => {
    const s = setup();
    appendEntry(s.db, cash(s, 'e1', 100000, { entryDate: '2026-11-06' }), 'test', box);
    appendEntry(s.db, adj(s, 'c1', 'e1', { entryDate: '2026-11-05' }), 'test', box);
    agree(s, '2026-11', { [s.fundA]: 90000, [s.fundB]: 0 });
    const rep = reportFor(s.db, '2026-11', NOW, 'box', 'sdm');
    expect(rep.corrections.map((c) => [c.id, c.deltaSen])).toEqual([['c1', -10000]]);
    expect(rep.funds[0]).toMatchObject({ openingSen: 0, inSen: 100000, correctionsSen: -10000, closingSen: 90000 });
  });

  it('dated in the month before an original of the next month, it is listed once, in the original month', () => {
    const s = setup();
    appendEntry(s.db, cash(s, 'e1', 100000, { entryDate: '2026-11-02' }), 'test', box);
    appendEntry(s.db, adj(s, 'c1', 'e1', { entryDate: '2026-10-31' }), 'test', box);
    expect(reportFor(s.db, '2026-10', NOW, 'box', 'sdm').corrections).toEqual([]);
    expect(reportFor(s.db, '2026-10', NOW, 'box', 'sdm').totals.closingSen).toBe(0);
    expect(reportFor(s.db, '2026-11', NOW, 'box', 'sdm').corrections.map((c) => [c.id, c.date, c.deltaSen])).toEqual([['c1', '2026-11-02', -10000]]);
    agree(s, '2026-11', { [s.fundA]: 90000, [s.fundB]: 0 });
  });
});

describe('opening balances', () => {
  it('can be moved to another tabung, and a second one in a tabung is kept and counted', () => {
    const s = setup();
    putFeature(s.db, 'finance', { startedOn: '2026-11-01' }, 'test', undefined, 'sdm');
    const open = (id: string, fundId: string, amountSen: number) => ({ id, kind: 'opening', entryDate: '2026-11-01', fundId, amountSen });
    appendEntry(s.db, open('o1', s.fundA, 90000), 'test', box);
    appendEntry(s.db, open('o2', s.fundA, 10000), 'test', box);
    agree(s, '2026-11', { [s.fundA]: 100000, [s.fundB]: 0 });
    expect(reportFor(s.db, '2026-11', NOW, 'box', 'sdm').totals.openingSen).toBe(100000);
    appendEntry(s.db, adj(s, 'c1', 'o1', { correctionKind: 'fund', toFundId: s.fundB, amountSen: 0, reason: 'Salah tabung: pindah' }), 'test', box);
    agree(s, '2026-11', { [s.fundA]: 10000, [s.fundB]: 90000 });
    // a cancelled second opening still leaves the total right
    appendEntry(s.db, adj(s, 'c2', 'o2', { correctionKind: 'void', amountSen: 0, reason: 'Batal kerana pendua' }), 'test', box);
    agree(s, '2026-11', { [s.fundA]: 0, [s.fundB]: 90000 });
  });
});

describe('a penceramah payment', () => {
  function kuliahOn(db: DatabaseSync, date: string): string {
    const p = putItem(db, 'penceramah', { name: 'Ustaz Ahmad' }, 'local', undefined, 'sdm');
    return putItem(db, 'kuliah', { date, slot: 'maghrib', time: '19:15', label: 'Kuliah Maghrib', penceramahId: p.item.id, status: 'aktif' }, 'local', undefined, 'sdm').item.id;
  }
  const penPay = (s: S, id: string, extra: Record<string, unknown> = {}) => ({
    id, kind: 'out', entryDate: '2026-11-10', fundId: s.fundA, perihalId: s.perPen, amountSen: 15000, method: 'tunai', ...extra,
  });

  it('needs no kuliah, and may name one that is still to come', () => {
    const s = setup();
    appendEntry(s.db, cash(s, 'e1', 100000), 'test', box);
    const none = appendEntry(s.db, penPay(s, 'p1'), 'test', box);
    expect(none.kuliahId).toBeNull();
    expect(none.penceramahName).toBeNull();
    const k = kuliahOn(s.db, '2026-11-11');
    const future = appendEntry(s.db, penPay(s, 'p2', { kuliahId: k }), 'test', box);
    expect(future.kuliahId).toBe(k);
    expect(future.penceramahName).toBe('Ustaz Ahmad');
    expect(getEntry(s.db, 'p1', 'sdm')!.effective.effAmountSen).toBe(15000);
    agree(s, '2026-11', { [s.fundA]: 70000, [s.fundB]: 0 });
    const out = reportFor(s.db, '2026-11', NOW, 'box', 'sdm').outByPerihal;
    expect(out.reduce((a, g) => a + g.totalSen, 0)).toBe(30000);
  });
});
