import { afterEach, describe, expect, it } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import { migration } from '../src/migrations/036-kuliah-import.ts';
import { globalPerDayFrom } from '../src/kuliahImport/index.ts';
import { SURAU_A, buildRig, png } from './support/kuliahImportRig.ts';
import type { Rig } from './support/kuliahImportRig.ts';
import { TEST_PIN, loginAs } from './authHelpers.ts';

let rig: Rig | null = null;
afterEach(async () => {
  await rig?.close();
  rig = null;
});

const usage = (r: Rig, surau: string, at: string, id: string): void => {
  r.db.prepare('INSERT INTO kuliah_import_usage (surau_id, job_id, at) VALUES (?, ?, ?)').run(surau, id, at);
};

async function useUp(r: Rig, times: number): Promise<void> {
  for (let i = 0; i < times; i++) {
    const up = await r.upload(r.media, png());
    expect(up.status, `file ${i + 1}`).toBe(202);
    await r.call(r.media, 'POST', `/api/kuliah/import/jobs/${up.json.job.id}/cancel`);
  }
}

describe('quota', () => {
  it('create counts usage and refuses the eleventh file of the day with resetAt', async () => {
    rig = await buildRig();
    await useUp(rig, 10);
    const st = await rig.call(rig.media, 'GET', '/api/kuliah/import/state');
    expect(st.json.quota).toMatchObject({ dayUsed: 10, monthUsed: 10 });
    const eleventh = await rig.upload(rig.media, png());
    expect(eleventh.status).toBe(429);
    expect(eleventh.json.code).toBe('limit_day');
    // the surau day ends at midnight in Kuala Lumpur: 16:00 UTC
    expect(eleventh.json.detail.resetAt).toBe('2026-11-27T16:00:00.000Z');
    expect(Number(eleventh.headers['retry-after'])).toBe(12 * 3600);
    // nothing was made for the refused file
    expect(rig.db.prepare("SELECT COUNT(*) AS n FROM kuliah_import_jobs WHERE status = 'queued'").get()!.n).toBe(0);
  });

  it('the month limit refuses the forty first file and names the first of next month', async () => {
    rig = await buildRig();
    for (let i = 0; i < 40; i++) usage(rig, SURAU_A, `2026-11-${String(2 + (i % 20)).padStart(2, '0')}T05:00:00.000Z`, `old${String(i).padStart(17, '0')}`);
    const up = await rig.upload(rig.media, png());
    expect(up.status).toBe(429);
    expect(up.json.code).toBe('limit_month');
    expect(up.json.detail.resetAt).toBe('2026-11-30T16:00:00.000Z');
  });

  it('the day and month windows follow the surau time zone, not UTC', async () => {
    rig = await buildRig();
    // 23:59 on the 26th in Kuala Lumpur is not today; 00:01 on the 27th is
    usage(rig, SURAU_A, '2026-11-26T15:59:00.000Z', 'a'.repeat(20));
    usage(rig, SURAU_A, '2026-11-26T16:01:00.000Z', 'b'.repeat(20));
    const st = await rig.call(rig.media, 'GET', '/api/kuliah/import/state');
    expect(st.json.quota.dayUsed).toBe(1);
    expect(st.json.quota.monthUsed).toBe(2);
  });

  it('the usage of another surau does not count against this one', async () => {
    rig = await buildRig();
    for (let i = 0; i < 10; i++) usage(rig, 'zbravo-surau', '2026-11-27T05:00:00.000Z', `x${String(i).padStart(19, '0')}`);
    expect((await rig.upload(rig.media, png())).status).toBe(202);
  });

  it('the global ceiling refuses with limit_global', async () => {
    rig = await buildRig({ globalPerDay: 2 });
    const third = await loginAs(rig.app, 'media', TEST_PIN, 'zcharlie-surau');
    rig.db.prepare('INSERT OR IGNORE INTO suraus (id, name, created_at, created_by) VALUES (?, ?, ?, ?)').run('zcharlie-surau', 'Surau Contoh C', new Date().toISOString(), 'test');
    expect((await rig.upload(rig.media, png())).status).toBe(202);
    expect((await rig.upload(rig.other, png())).status).toBe(202);
    const over = await rig.upload(third, png());
    expect(over.status).toBe(503);
    expect(over.json.code).toBe('limit_global');
  });

  it('two creates in parallel cannot both pass the per surau limit', async () => {
    rig = await buildRig();
    const both = await Promise.all([rig.upload(rig.media, png(), 'a.png'), rig.upload(rig.media, png(), 'b.png')]);
    expect(both.map((r) => r.status).sort()).toEqual([202, 409]);
    expect(rig.db.prepare('SELECT COUNT(*) AS n FROM kuliah_import_jobs').get()!.n).toBe(1);
    expect(rig.db.prepare('SELECT COUNT(*) AS n FROM kuliah_import_usage').get()!.n).toBe(1);
  });

  it('more than ten waiting jobs turn a new file away with server_busy', async () => {
    rig = await buildRig();
    for (let i = 0; i < 10; i++) {
      const s = `zq${String(i).padStart(2, '0')}-surau`;
      rig.db.prepare('INSERT OR IGNORE INTO suraus (id, name, created_at, created_by) VALUES (?, ?, ?, ?)').run(s, `Surau Contoh ${s}`, new Date().toISOString(), 'test');
      rig.db.prepare(
        "INSERT INTO kuliah_import_jobs (surau_id, id, status, stage, file_name, kind, sha256, bytes, created_by, created_at, updated_at, expires_at) VALUES (?, ?, 'queued', 'received', 'x', 'png', 'h', 1, 'u', ?, ?, ?)",
      ).run(s, `q${String(i).padStart(19, '0')}`, new Date().toISOString(), new Date().toISOString(), '2099-01-01T00:00:00.000Z');
    }
    const up = await rig.upload(rig.media, png());
    expect(up.status).toBe(503);
    expect(up.json.code).toBe('server_busy');
    expect(rig.db.prepare('SELECT COUNT(*) AS n FROM kuliah_import_usage WHERE surau_id = ?').get(SURAU_A)!.n).toBe(0);
  });
});

describe('settings of the cloud', () => {
  it('the daily ceiling comes from the environment, 1 to 5000, else the default of 150', () => {
    expect(globalPerDayFrom({})).toBe(150);
    expect(globalPerDayFrom({ SURAU_KULIAH_IMPORT_DAILY_MAX: '40' })).toBe(40);
    for (const bad of ['0', '5001', 'abc', '-3', '1.5', '', '99999']) expect(globalPerDayFrom({ SURAU_KULIAH_IMPORT_DAILY_MAX: bad })).toBe(150);
  });

  it('migration 036 can run twice and makes the five tables', () => {
    const db = new DatabaseSync(':memory:');
    migration.up(db);
    migration.up(db);
    const names = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name LIKE 'kuliah_import%' OR name = 'kuliah_imports' ORDER BY name").all().map((r) => String(r.name));
    expect(names).toEqual(['kuliah_import_hooks', 'kuliah_import_items', 'kuliah_import_jobs', 'kuliah_import_usage', 'kuliah_imports']);
  });
});
