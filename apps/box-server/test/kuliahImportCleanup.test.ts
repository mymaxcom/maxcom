import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { applyReset } from '../src/sync/surauReset.ts';
import { SURAU_A, SURAU_B, buildRig, rawRow } from './support/kuliahImportRig.ts';
import type { Rig } from './support/kuliahImportRig.ts';
import { TEST_PIN, loginAs } from './authHelpers.ts';

let rig: Rig | null = null;
afterEach(async () => {
  await rig?.close();
  rig = null;
});

const n = (r: Rig, sql: string, ...a: any[]): number => Number(r.db.prepare(sql).get(...a)!.n);

/** A job, a usage row, an import record and a work folder for one surau (made straight in the tables). */
function seed(r: Rig, surau: string): string {
  const id = `${surau.replace(/[^a-z0-9]/g, '').slice(0, 10).padEnd(10, 'x')}0123456789`;
  const at = new Date().toISOString();
  r.db.prepare(
    "INSERT INTO kuliah_import_jobs (surau_id, id, status, stage, file_name, kind, sha256, bytes, created_by, created_at, updated_at, expires_at) VALUES (?, ?, 'ready', 'done', 'x', 'png', 'h', 1, 'u', ?, ?, ?)",
  ).run(surau, id, at, at, '2099-01-01T00:00:00.000Z');
  r.db.prepare('INSERT INTO kuliah_import_usage (surau_id, job_id, at) VALUES (?, ?, ?)').run(surau, id, at);
  r.db.prepare(
    "INSERT INTO kuliah_imports (surau_id, id, job_id, file_name, sha256, lectures, new_lecturers, skipped_duplicate, date_from, date_to, actor, actor_name, created_at) VALUES (?, ?, ?, 'x', 'h', 1, 0, 0, '2026-12-01', '2026-12-01', 'user:u', 'U', ?)",
  ).run(surau, `i${id.slice(1)}`, id, at);
  r.db.prepare('INSERT INTO kuliah_import_items (surau_id, import_id, kind, item_id, written_at) VALUES (?, ?, ?, ?, ?)').run(surau, `i${id.slice(1)}`, 'kuliah', 'k1', at);
  const dir = join(rig!.dir, 'kuliah-import', surau, id);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'source.bin'), 'x');
  return dir;
}

describe('clean-up', () => {
  it("applyReset clears the surau's jobs, usage, imports and files and leaves other suraus alone", async () => {
    rig = await buildRig();
    await rig.readyJob(rig.media, [rawRow(3)]);
    const dirA = seed(rig, SURAU_A);
    const dirB = seed(rig, SURAU_B);
    expect(n(rig, 'SELECT COUNT(*) AS n FROM kuliah_import_usage WHERE surau_id = ?', SURAU_A)).toBe(2);
    applyReset(rig.db, {
      surauId: SURAU_A, boxId: 'a1a1a1a1a1a1a1a1', now: new Date(rig.clock.ms), dataDir: rig.dir,
      body: { linkId: 'l'.repeat(16), reason: 'restore', entries: [], assets: [] },
    });
    for (const t of ['kuliah_import_jobs', 'kuliah_import_usage', 'kuliah_imports', 'kuliah_import_items']) {
      expect(n(rig, `SELECT COUNT(*) AS n FROM ${t} WHERE surau_id = ?`, SURAU_A), t).toBe(0);
      expect(n(rig, `SELECT COUNT(*) AS n FROM ${t} WHERE surau_id = ?`, SURAU_B), t).toBe(1);
    }
    expect(existsSync(dirA)).toBe(false);
    expect(existsSync(join(rig.dir, 'kuliah-import', SURAU_A))).toBe(false);
    expect(existsSync(dirB)).toBe(true);
  });

  it('deleting an empty surau removes its import rows and its work folder, never another surau', async () => {
    rig = await buildRig();
    const ops = await loginAs(rig.app, ['superadmin', 'admin'], TEST_PIN);
    const gone = 'zgone-surau';
    rig.db.prepare('INSERT INTO suraus (id, name, created_at, created_by) VALUES (?, ?, ?, ?)').run(gone, 'Surau Contoh Hilang', new Date().toISOString(), 'test');
    const dir = seed(rig, gone);
    const keep = seed(rig, SURAU_B);
    const res = await rig.call(null, 'DELETE', `/api/fleet/suraus/${gone}`, undefined, ops.headers);
    expect(res.status).toBe(200);
    expect(n(rig, 'SELECT COUNT(*) AS n FROM kuliah_import_jobs WHERE surau_id = ?', gone)).toBe(0);
    expect(n(rig, 'SELECT COUNT(*) AS n FROM kuliah_import_usage WHERE surau_id = ?', gone)).toBe(0);
    expect(n(rig, 'SELECT COUNT(*) AS n FROM kuliah_imports WHERE surau_id = ?', gone)).toBe(0);
    expect(existsSync(dir)).toBe(false);
    expect(existsSync(keep)).toBe(true);
    expect(n(rig, 'SELECT COUNT(*) AS n FROM kuliah_import_jobs WHERE surau_id = ?', SURAU_B)).toBe(1);
  });
});
