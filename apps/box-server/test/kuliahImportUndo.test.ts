import { afterEach, describe, expect, it } from 'vitest';
import { getItem, putItem } from '../src/content/store.ts';
import { SURAU_A, buildRig, putPenceramah, rawRow } from './support/kuliahImportRig.ts';
import type { Rig } from './support/kuliahImportRig.ts';

let rig: Rig | null = null;
afterEach(async () => {
  await rig?.close();
  rig = null;
});

/** A confirmed import: one new lecturer (no picture), two lectures, one of them for the lecturer the store already had. */
async function confirmed(r: Rig): Promise<{ importId: string; lectureIds: string[]; lecturerId: string }> {
  putPenceramah(r, SURAU_A, 'p-ali', 'Ustaz Ahmad bin Ali');
  const job = await r.readyJob(r.media, [rawRow(3, { lecturer: 'Ustaz Nazri Othman', face: null }), rawRow(4, { face: null })]);
  const res = await r.call(r.media, 'POST', `/api/kuliah/import/jobs/${job.id}/confirm`, {
    sha256: job.sha256, newLecturers: [{ key: 'n1', name: 'Ustaz Nazri Othman' }],
    rows: [
      { id: 'r1', date: '2026-12-03', slot: 'maghrib', time: '19:25', label: 'Kuliah Maghrib', topic: 'A', lecturer: { newKey: 'n1' } },
      { id: 'r2', date: '2026-12-04', slot: 'maghrib', time: '19:25', label: 'Kuliah Maghrib', topic: 'B', lecturer: { id: 'p-ali' } },
    ],
  });
  expect(res.status).toBe(200);
  const items = r.db.prepare('SELECT kind, item_id FROM kuliah_import_items WHERE import_id = ?').all(res.json.importId);
  return {
    importId: res.json.importId,
    lectureIds: items.filter((i) => i.kind === 'kuliah').map((i) => String(i.item_id)),
    lecturerId: String(items.find((i) => i.kind === 'penceramah')!.item_id),
  };
}

const undo = (r: Rig, id: string, who = r.media) => r.call(who, 'POST', `/api/kuliah/imports/${id}/undo`);
const live = (r: Rig, kind: 'kuliah' | 'penceramah', id: string): any => getItem(r.db, kind, id, SURAU_A);

describe('undo', () => {
  it('undo removes the lectures and an unused new lecturer', async () => {
    rig = await buildRig();
    const imp = await confirmed(rig);
    const res = await undo(rig, imp.importId);
    expect(res.status).toBe(200);
    expect(res.json).toEqual({ ok: true, lecturesRemoved: 2, lecturersRemoved: 1, lecturersKept: 0 });
    for (const id of imp.lectureIds) expect(live(rig, 'kuliah', id)).toBeNull();
    expect(live(rig, 'penceramah', imp.lecturerId)).toBeNull();
    // what was there before the import is untouched
    expect(live(rig, 'penceramah', 'p-ali')).not.toBeNull();
    const rec = await rig.call(rig.media, 'GET', `/api/kuliah/imports/${imp.importId}`);
    expect(rec.json.undoneAt).toEqual(expect.any(String));
    expect(rec.json.undoneByName).toEqual(expect.any(String));
    expect(rec.json.items).toHaveLength(3);
  });

  it('undo keeps a lecturer another lecture now uses', async () => {
    rig = await buildRig();
    const imp = await confirmed(rig);
    putItem(rig.db, 'kuliah', { date: '2026-12-20', slot: 'asar', time: '17:00', label: 'Kuliah Asar', penceramahId: imp.lecturerId, status: 'aktif' }, 'user:test', undefined, SURAU_A);
    const res = await undo(rig, imp.importId);
    expect(res.status).toBe(200);
    expect(res.json).toMatchObject({ lecturesRemoved: 2, lecturersRemoved: 0, lecturersKept: 1 });
    expect(live(rig, 'penceramah', imp.lecturerId)).not.toBeNull();
  });

  it('undo keeps a lecturer that was edited after the import', async () => {
    rig = await buildRig();
    const imp = await confirmed(rig);
    const p = live(rig, 'penceramah', imp.lecturerId)!;
    await new Promise((r) => setTimeout(r, 5));
    putItem(rig.db, 'penceramah', { ...p, title: 'Dr' }, 'user:test', undefined, SURAU_A);
    const res = await undo(rig, imp.importId);
    expect(res.json).toMatchObject({ lecturersRemoved: 0, lecturersKept: 1 });
  });

  it('undo is blocked when a lecture was edited and names it', async () => {
    rig = await buildRig();
    const imp = await confirmed(rig);
    const id = imp.lectureIds.find((i) => live(rig!, 'kuliah', i)!.date === '2026-12-04')!;
    const lecture = live(rig, 'kuliah', id)!;
    await new Promise((r) => setTimeout(r, 5));
    putItem(rig.db, 'kuliah', { ...lecture, topic: 'Diubah dengan tangan' }, `user:${rig.media.userId}`, undefined, SURAU_A);
    const res = await undo(rig, imp.importId);
    expect(res.status).toBe(409);
    expect(res.json.code).toBe('undo_blocked');
    expect(res.json.detail).toMatchObject({ itemId: id, date: '2026-12-04' });
    expect(typeof res.json.detail.by).toBe('string');
    expect(typeof res.json.detail.at).toBe('string');
    // nothing was removed
    for (const i of imp.lectureIds) expect(live(rig, 'kuliah', i)).not.toBeNull();
    expect(live(rig, 'penceramah', imp.lecturerId)).not.toBeNull();
    const rec = await rig.call(rig.media, 'GET', `/api/kuliah/imports/${imp.importId}`);
    expect(rec.json.undoneAt).toBeNull();
  });

  it('undo skips a lecture that was already deleted by hand', async () => {
    rig = await buildRig();
    const imp = await confirmed(rig);
    const { deleteItem } = await import('../src/content/store.ts');
    deleteItem(rig.db, 'kuliah', imp.lectureIds[0]!, 'user:test', undefined, SURAU_A);
    const res = await undo(rig, imp.importId);
    expect(res.status).toBe(200);
    expect(res.json.lecturesRemoved).toBe(1);
  });

  it('undo twice is already_undone', async () => {
    rig = await buildRig();
    const imp = await confirmed(rig);
    expect((await undo(rig, imp.importId)).status).toBe(200);
    const again = await undo(rig, imp.importId);
    expect(again.status).toBe(409);
    expect(again.json.code).toBe('already_undone');
  });

  it("undo of another surau's import is 404 and changes nothing", async () => {
    rig = await buildRig();
    const imp = await confirmed(rig);
    const res = await undo(rig, imp.importId, rig.other);
    expect(res.status).toBe(404);
    expect(res.json.code).toBe('not_found');
    expect((await rig.call(rig.other, 'GET', `/api/kuliah/imports/${imp.importId}`)).status).toBe(404);
    expect((await rig.call(rig.other, 'GET', '/api/kuliah/imports')).json.imports).toEqual([]);
    for (const i of imp.lectureIds) expect(live(rig, 'kuliah', i)).not.toBeNull();
    expect((await undo(rig, 'nope')).status).toBe(404);
  });

  it('undo makes the version move so the screens refresh', async () => {
    rig = await buildRig();
    const imp = await confirmed(rig);
    const before = Number(rig.db.prepare("SELECT value FROM meta WHERE surau_id = ? AND key = 'version'").get(SURAU_A)!.value);
    await undo(rig, imp.importId);
    const after = Number(rig.db.prepare("SELECT value FROM meta WHERE surau_id = ? AND key = 'version'").get(SURAU_A)!.value);
    expect(after).toBeGreaterThan(before);
  });
});
