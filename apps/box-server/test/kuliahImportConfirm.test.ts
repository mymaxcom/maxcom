import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { putItem } from '../src/content/store.ts';
import { SURAU_A, SURAU_B, buildRig, png, putPenceramah, rawRow } from './support/kuliahImportRig.ts';
import type { Rig } from './support/kuliahImportRig.ts';
import { TEST_PIN, loginAs } from './authHelpers.ts';

let rig: Rig | null = null;
afterEach(async () => {
  await rig?.close();
  rig = null;
});

type Job = Record<string, any>;

/** A ready job of two rows: a lecturer the store does not know (with a face) and the one it does. */
async function twoRowJob(r: Rig): Promise<Job> {
  putPenceramah(r, SURAU_A, 'p-ali', 'Ustaz Ahmad bin Ali', 'b'.repeat(64));
  return r.readyJob(r.media, [rawRow(3, { lecturer: 'Ustaz Nazri Othman', topic: 'Tafsir A' }), rawRow(4, { topic: 'Fiqh B' })]);
}

function bodyOf(job: Job, over: Record<string, any> = {}): Record<string, any> {
  return {
    sha256: job.sha256,
    newLecturers: [{ key: 'n1', name: 'Ustaz Nazri Othman', faceIndex: 0 }],
    rows: [
      { id: 'r1', date: '2026-12-03', slot: 'maghrib', time: '19:25', label: 'Kuliah Maghrib', topic: 'Tafsir A', lecturer: { newKey: 'n1' } },
      { id: 'r2', date: '2026-12-04', slot: 'maghrib', time: '19:25', label: 'Kuliah Maghrib', topic: 'Fiqh B', lecturer: { id: 'p-ali' } },
    ],
    ...over,
  };
}

const confirm = (r: Rig, job: Job, body: unknown, who = r.media) => r.call(who, 'POST', `/api/kuliah/import/jobs/${job.id}/confirm`, body);
const count = (r: Rig, sql: string, ...a: any[]): number => Number(r.db.prepare(sql).get(...a)!.n);
const kuliahCount = (r: Rig, surau = SURAU_A): number => count(r, "SELECT COUNT(*) AS n FROM content_items WHERE surau_id = ? AND kind = 'kuliah' AND deleted_at IS NULL", surau);

describe('confirm', () => {
  it('confirm writes lecturers, pictures and lectures and one record', async () => {
    rig = await buildRig();
    const job = await twoRowJob(rig);
    expect(job.faces).toBe(1);
    const res = await confirm(rig, job, bodyOf(job));
    expect(res.status).toBe(200);
    expect(res.json).toMatchObject({ lectures: 2, newLecturers: 1, skippedDuplicate: 0, dateFrom: '2026-12-03', dateTo: '2026-12-04', repeated: false });
    const lecturers = rig.db.prepare("SELECT json FROM content_items WHERE surau_id = ? AND kind = 'penceramah' AND id <> 'p-ali'").all(SURAU_A).map((r) => JSON.parse(String(r.json)));
    expect(lecturers).toHaveLength(1);
    expect(lecturers[0].name).toBe('Ustaz Nazri Othman');
    expect(lecturers[0].photoAssetId).toMatch(/^[0-9a-f]{64}$/);
    // the picture belongs to this surau
    expect(count(rig, 'SELECT COUNT(*) AS n FROM surau_assets WHERE surau_id = ? AND asset_id = ?', SURAU_A, lecturers[0].photoAssetId)).toBe(1);
    const lectures = rig.db.prepare("SELECT json FROM content_items WHERE surau_id = ? AND kind = 'kuliah'").all(SURAU_A).map((r) => JSON.parse(String(r.json)));
    expect(lectures).toHaveLength(2);
    expect(lectures.map((l: any) => l.topic).sort()).toEqual(['Fiqh B', 'Tafsir A']);
    expect(lectures.every((l: any) => l.status === 'aktif')).toBe(true);
    expect(lectures.find((l: any) => l.topic === 'Tafsir A').penceramahId).toBe(lecturers[0].id);
    expect(count(rig, 'SELECT COUNT(*) AS n FROM kuliah_imports WHERE surau_id = ?', SURAU_A)).toBe(1);
    expect(count(rig, 'SELECT COUNT(*) AS n FROM kuliah_import_items WHERE surau_id = ?', SURAU_A)).toBe(3);
    const done = await rig.call(rig.media, 'GET', `/api/kuliah/import/jobs/${job.id}`);
    expect(done.json.job).toMatchObject({ status: 'confirmed', importId: res.json.importId });
    expect(done.json.job.draft).toBeUndefined();
    // the record lists
    const list = await rig.call(rig.media, 'GET', '/api/kuliah/imports');
    expect(list.json.imports[0]).toMatchObject({ id: res.json.importId, lectures: 2, newLecturers: 1, kind: 'png', undoneAt: null });
  });

  it('confirm deletes the uploaded file', async () => {
    rig = await buildRig();
    const job = await twoRowJob(rig);
    const dir = join(rig.dir, 'kuliah-import', SURAU_A, job.id);
    expect(existsSync(dir)).toBe(true);
    expect((await confirm(rig, job, bodyOf(job))).status).toBe(200);
    expect(existsSync(dir)).toBe(false);
  });

  it('confirm repeated returns the same import and writes nothing', async () => {
    rig = await buildRig();
    const job = await twoRowJob(rig);
    const first = await confirm(rig, job, bodyOf(job));
    const logBefore = count(rig, 'SELECT COUNT(*) AS n FROM change_log');
    const again = await confirm(rig, job, bodyOf(job));
    expect(again.status).toBe(200);
    expect(again.json).toMatchObject({ importId: first.json.importId, lectures: 2, newLecturers: 1, repeated: true });
    expect(count(rig, 'SELECT COUNT(*) AS n FROM change_log')).toBe(logBefore);
    expect(kuliahCount(rig)).toBe(2);
    expect(count(rig, 'SELECT COUNT(*) AS n FROM kuliah_imports')).toBe(1);
  });

  it('confirm from two requests at once gives one import', async () => {
    rig = await buildRig();
    const job = await twoRowJob(rig);
    const [a, b] = await Promise.all([confirm(rig, job, bodyOf(job)), confirm(rig, job, bodyOf(job))]);
    expect([a.status, b.status]).toEqual([200, 200]);
    expect([a.json.repeated, b.json.repeated].sort()).toEqual([false, true]);
    expect(a.json.importId).toBe(b.json.importId);
    expect(count(rig, 'SELECT COUNT(*) AS n FROM kuliah_imports')).toBe(1);
    expect(kuliahCount(rig)).toBe(2);
    expect(count(rig, "SELECT COUNT(*) AS n FROM content_items WHERE kind = 'penceramah' AND surau_id = ?", SURAU_A)).toBe(2);
  });

  it('confirm refuses a changed hash', async () => {
    rig = await buildRig();
    const job = await twoRowJob(rig);
    const res = await confirm(rig, job, bodyOf(job, { sha256: 'f'.repeat(64) }));
    expect(res.status).toBe(400);
    expect(res.json.code).toBe('sha_mismatch');
    expect(kuliahCount(rig)).toBe(0);
  });

  it('confirm refuses a row id that is not in the draft', async () => {
    rig = await buildRig();
    const job = await twoRowJob(rig);
    const body = bodyOf(job);
    body.rows[1].id = 'r9';
    const res = await confirm(rig, job, body);
    expect(res.status).toBe(400);
    expect(res.json).toMatchObject({ code: 'invalid', detail: { row: 'r9' } });
    expect(kuliahCount(rig)).toBe(0);
  });

  it('confirm refuses a not lecture row', async () => {
    rig = await buildRig();
    putPenceramah(rig, SURAU_A, 'p-ali', 'Ustaz Ahmad bin Ali');
    const job = await rig.readyJob(rig.media, [rawRow(3), rawRow(4, { isLecture: false, label: 'Cuti', lecturer: '', topic: '' })]);
    const body = bodyOf(job, { newLecturers: [] });
    body.rows = [{ id: 'r2', date: '2026-12-04', slot: 'lain', time: '10:00', label: 'Cuti', lecturer: { id: 'p-ali' } }];
    const res = await confirm(rig, job, body);
    expect(res.status).toBe(400);
    expect(res.json.code).toBe('invalid');
    expect(kuliahCount(rig)).toBe(0);
  });

  it('confirm refuses a lecturer id of another surau', async () => {
    rig = await buildRig();
    const job = await twoRowJob(rig);
    putPenceramah(rig, SURAU_B, 'p-secret', 'Ustaz Rahsia Surau B');
    const body = bodyOf(job);
    body.rows[1].lecturer = { id: 'p-secret' };
    const res = await confirm(rig, job, body);
    expect(res.status).toBe(409);
    expect(res.json).toMatchObject({ code: 'row_blocked', detail: { row: 'r2' } });
    expect(JSON.stringify(res.json)).not.toContain('Rahsia');
    expect(kuliahCount(rig)).toBe(0);
    expect(kuliahCount(rig, SURAU_B)).toBe(0);
  });

  it('confirm refuses a lecturer that is not a live one, and a newKey the body does not list', async () => {
    rig = await buildRig();
    const job = await twoRowJob(rig);
    const body = bodyOf(job);
    body.rows[1].lecturer = { id: 'nobody' };
    expect((await confirm(rig, job, body)).status).toBe(409);
    const b2 = bodyOf(job);
    b2.rows[0].lecturer = { newKey: 'zz' };
    const res = await confirm(rig, job, b2);
    expect(res.status).toBe(400);
    expect(res.json.detail).toMatchObject({ row: 'r1', field: 'lecturer' });
  });

  it('confirm cleans direction control characters from a typed topic', async () => {
    rig = await buildRig();
    const job = await twoRowJob(rig);
    const body = bodyOf(job);
    body.rows[0].topic = '‮Tafsir​  A\u0007\n';
    body.rows[0].label = '  Kuliah‮ Maghrib ';
    body.newLecturers[0].name = '‮ Ustaz   Nazri Othman';
    expect((await confirm(rig, job, body)).status).toBe(200);
    const k = rig.db.prepare("SELECT json FROM content_items WHERE kind = 'kuliah' AND json LIKE '%Tafsir%'").get()!;
    const item = JSON.parse(String(k.json));
    expect(item.topic).toBe('Tafsir A');
    expect(item.label).toBe('Kuliah Maghrib');
    const p = rig.db.prepare("SELECT json FROM content_items WHERE kind = 'penceramah' AND json LIKE '%Nazri%'").get()!;
    expect(JSON.parse(String(p.json)).name).toBe('Ustaz Nazri Othman');
  });

  it('confirm rejects dates far from today, bad times, empty labels and a short new name', async () => {
    rig = await buildRig();
    const job = await twoRowJob(rig);
    const cases: Array<[string, (b: any) => void]> = [
      ['date', (b) => { b.rows[0].date = '2028-03-01'; }],
      ['date', (b) => { b.rows[0].date = '2026-02-30'; }],
      ['time', (b) => { b.rows[0].time = '25:00'; }],
      ['slot', (b) => { b.rows[0].slot = 'dhuha'; }],
      ['label', (b) => { b.rows[0].label = '‮  '; }],
      ['name', (b) => { b.newLecturers[0].name = 'Us'; }],
      ['faceIndex', (b) => { b.newLecturers[0].faceIndex = 5; }],
    ];
    for (const [field, mutate] of cases) {
      const body = bodyOf(job);
      mutate(body);
      const res = await confirm(rig, job, body);
      expect(res.status, field).toBe(400);
      expect(res.json.code, field).toBe('invalid');
      expect(res.json.detail.field, field).toBe(field);
    }
    expect(kuliahCount(rig)).toBe(0);
    // too many rows, wrong types and extra keys
    expect((await confirm(rig, job, bodyOf(job, { rows: Array.from({ length: 121 }, (_, i) => ({ id: `r${i}` })) }))).status).toBe(400);
    expect([400, 415]).toContain((await confirm(rig, job, 'text')).status);
    expect((await confirm(rig, job, bodyOf(job, { newLecturers: 'x' }))).status).toBe(400);
  });

  it('confirm ignores a new lecturer no row uses and keys that are not in the body', async () => {
    rig = await buildRig();
    const job = await twoRowJob(rig);
    const body = bodyOf(job);
    body.newLecturers.push({ key: 'n2', name: 'Ustaz Tidak Digunakan' });
    body.rows[0].admin = true;
    const res = await confirm(rig, job, body);
    expect(res.status).toBe(200);
    expect(res.json.newLecturers).toBe(1);
    expect(count(rig, "SELECT COUNT(*) AS n FROM content_items WHERE kind = 'penceramah' AND json LIKE '%Tidak Digunakan%'")).toBe(0);
  });

  it('confirm skips a lecture that was added by hand meanwhile', async () => {
    rig = await buildRig();
    const job = await twoRowJob(rig);
    putItem(rig.db, 'kuliah', { date: '2026-12-04', slot: 'maghrib', time: '19:30', label: 'Kuliah Maghrib', penceramahId: 'p-ali', status: 'aktif' }, 'user:test', undefined, SURAU_A);
    const res = await confirm(rig, job, bodyOf(job));
    expect(res.status).toBe(200);
    expect(res.json).toMatchObject({ lectures: 1, skippedDuplicate: 1, dateFrom: '2026-12-03', dateTo: '2026-12-03' });
    expect(kuliahCount(rig)).toBe(2);
  });

  it('confirm skips a row repeated inside the list, and answers nothing_to_save when nothing is left', async () => {
    rig = await buildRig();
    const job = await twoRowJob(rig);
    putItem(rig.db, 'kuliah', { date: '2026-12-04', slot: 'maghrib', time: '19:30', label: 'Kuliah', penceramahId: 'p-ali', status: 'aktif' }, 'user:test', undefined, SURAU_A);
    const only = bodyOf(job, { newLecturers: [] });
    only.rows = [only.rows[1]];
    const none = await confirm(rig, job, only);
    expect(none.status).toBe(409);
    expect(none.json.code).toBe('nothing_to_save');
    const twice = bodyOf(job);
    twice.rows = [twice.rows[0], { ...twice.rows[0], id: 'r2', topic: 'Sama' }];
    const res = await confirm(rig, job, twice);
    expect(res.json).toMatchObject({ lectures: 1, skippedDuplicate: 1 });
  });

  it('two lectures on one date and slot with different lecturers are both kept', async () => {
    rig = await buildRig();
    const job = await twoRowJob(rig);
    const body = bodyOf(job);
    body.rows[1].date = '2026-12-03';
    const res = await confirm(rig, job, body);
    expect(res.json).toMatchObject({ lectures: 2, skippedDuplicate: 0 });
  });

  it('confirm rolls back everything when one item fails', async () => {
    rig = await buildRig();
    const job = await twoRowJob(rig);
    rig.db.exec("CREATE TRIGGER boom BEFORE INSERT ON content_items WHEN NEW.kind = 'kuliah' AND NEW.json LIKE '%BOOM%' BEGIN SELECT RAISE(ABORT, 'boom'); END;");
    const body = bodyOf(job);
    body.rows[1].topic = 'BOOM';
    const res = await confirm(rig, job, body);
    expect(res.status).toBe(500);
    expect(kuliahCount(rig)).toBe(0);
    expect(count(rig, "SELECT COUNT(*) AS n FROM content_items WHERE kind = 'penceramah' AND surau_id = ?", SURAU_A)).toBe(1);
    expect(count(rig, 'SELECT COUNT(*) AS n FROM kuliah_imports')).toBe(0);
    expect(count(rig, 'SELECT COUNT(*) AS n FROM kuliah_import_items')).toBe(0);
    expect(count(rig, 'SELECT COUNT(*) AS n FROM surau_assets WHERE surau_id = ?', SURAU_A)).toBe(0);
    // the job is still ready and its files are still there: the member can try again
    rig.db.exec('DROP TRIGGER boom');
    expect((await confirm(rig, job, bodyOf(job))).status).toBe(200);
  });

  it('a full surau answers 413 storage_full and writes nothing', async () => {
    rig = await buildRig();
    const job = await twoRowJob(rig);
    rig.db.prepare('UPDATE suraus SET storage_limit_bytes = 10 WHERE id = ?').run(SURAU_A);
    const res = await confirm(rig, job, bodyOf(job));
    expect(res.status).toBe(413);
    expect(res.json.code).toBe('storage_full');
    expect(kuliahCount(rig)).toBe(0);
    expect(count(rig, 'SELECT COUNT(*) AS n FROM kuliah_imports')).toBe(0);
  });

  it('confirm of a job that is not ready or has run out of time is refused', async () => {
    rig = await buildRig();
    const job = await twoRowJob(rig);
    rig.advance(24 * 3_600_000 + 1000);
    // the session has gone with the clock: use a new one for the same surau
    const later = await loginAs(rig.app, 'media', TEST_PIN, SURAU_A);
    const late = await confirm(rig, job, bodyOf(job), later);
    expect(late.status).toBe(409);
    expect(late.json.code).toBe('expired');
    const fresh = await rig.upload(later, png());
    expect(fresh.status).toBe(202);
    const early = await confirm(rig, { id: fresh.json.job.id }, bodyOf(job, { sha256: fresh.json.job.sha256 }), later);
    expect(early.status).toBe(409);
    expect(early.json.code).toBe('not_ready');
  });

  it('the written lectures appear in the sync feed as content:kuliah', async () => {
    rig = await buildRig();
    const job = await twoRowJob(rig);
    await confirm(rig, job, bodyOf(job));
    const entities = rig.db.prepare("SELECT entity, COUNT(*) AS n FROM change_log WHERE surau_id = ? AND entity LIKE 'content:%' GROUP BY entity").all(SURAU_A)
      .map((r) => `${String(r.entity)}=${Number(r.n)}`).sort();
    expect(entities).toContain('content:kuliah=2');
    expect(entities).toContain('content:penceramah=1');
    // and nothing of the import tables is fed
    expect(count(rig, "SELECT COUNT(*) AS n FROM change_log WHERE entity LIKE 'kuliah%' OR entity LIKE '%import%'")).toBe(0);
  });
});
