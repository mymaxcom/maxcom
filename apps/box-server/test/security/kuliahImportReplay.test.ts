import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { getItem, putItem } from '../../src/content/store.ts';
import { putPenceramah, rawRow, SURAU_A, SURAU_B, buildRig } from '../support/kuliahImportRig.ts';
import type { Rig } from '../support/kuliahImportRig.ts';
import {
  FakeService, forgetUsage, hookHeaders, realJpeg, runEvent, wiredRig,
} from './kuliahFixtures.ts';

/**
 * Replays and races: confirm, undo, cancel and the reader's webhook sent twice, ten times at once, late, early, changed
 * by a byte. Exactly one effect, or none; and a refused request leaves the rows exactly as they were.
 */

const content = (rig: Rig): string => JSON.stringify(rig.db.prepare("SELECT surau_id, kind, id, rev, deleted_at FROM content_items WHERE kind IN ('kuliah', 'penceramah') ORDER BY surau_id, kind, id").all());
const records = (rig: Rig): number => Number(rig.db.prepare('SELECT COUNT(*) AS n FROM kuliah_imports').get()!.n);
const confirmUrl = (id: string): string => `/api/kuliah/import/jobs/${id}/confirm`;

function goodBody(job: Record<string, any>, over: Record<string, unknown> = {}): Record<string, any> {
  return {
    sha256: job.sha256,
    newLecturers: [{ key: 'a', name: 'Ustaz Ahmad bin Ali', ...(Number(job.faces) > 0 ? { faceIndex: 0 } : {}) }],
    rows: [{ id: 'r1', date: '2026-12-03', slot: 'maghrib', time: '19:25', label: 'Kuliah Maghrib', topic: 'Tafsir Surah Contoh', lecturer: { newKey: 'a' } }],
    ...over,
  };
}

describe('confirm, undo and cancel replayed and raced', () => {
  let rig: Rig;
  beforeAll(async () => {
    rig = await buildRig();
  }, 120_000);
  afterAll(async () => {
    await rig.close();
  });
  beforeEach(() => {
    forgetUsage(rig);
  });

  const ready = async (rows = [rawRow(3)]): Promise<Record<string, any>> => {
    forgetUsage(rig);
    return rig.readyJob(rig.media, rows);
  };

  it('confirm sent twice writes once and returns the stored result the second time', async () => {
    const job = await ready();
    const before = records(rig);
    const a = await rig.call(rig.media, 'POST', confirmUrl(job.id), goodBody(job));
    expect(a.status).toBe(200);
    expect(a.json.repeated).toBe(false);
    const afterOne = content(rig);
    const b = await rig.call(rig.media, 'POST', confirmUrl(job.id), goodBody(job));
    expect(b.status).toBe(200);
    expect(b.json).toMatchObject({ repeated: true, importId: a.json.importId, lectures: 1, newLecturers: 1 });
    expect(records(rig)).toBe(before + 1);
    expect(content(rig)).toBe(afterOne);
  });

  it('a repeat with a different body is still only the stored result: it cannot add rows to a finished import', async () => {
    const job = await ready([rawRow(3), rawRow(4)]);
    const a = await rig.call(rig.media, 'POST', confirmUrl(job.id), goodBody(job));
    expect(a.status, JSON.stringify(a.json)).toBe(200);
    const snap = content(rig);
    const b = await rig.call(rig.media, 'POST', confirmUrl(job.id), goodBody(job, {
      rows: [{ id: 'r2', date: '2026-12-04', slot: 'asar', time: '17:00', label: 'Lain', lecturer: { newKey: 'a' } }],
    }));
    expect(b.json.repeated).toBe(true);
    expect(b.json.importId).toBe(a.json.importId);
    expect(content(rig)).toBe(snap);
  });

  it('ten confirms at once from two devices make exactly one import record, one lecture and one lecturer', async () => {
    const job = await ready();
    const second = await rig.media.relogin();
    const before = records(rig);
    const results = await Promise.all(Array.from({ length: 10 }, (_, i) => rig.call(
      i % 2 === 0 ? rig.media : null, 'POST', confirmUrl(job.id), goodBody(job), i % 2 === 0 ? {} : { authorization: `Bearer ${second}` },
    )));
    expect(results.every((r) => r.status === 200)).toBe(true);
    expect(results.filter((r) => r.json.repeated === false)).toHaveLength(1);
    expect(new Set(results.map((r) => r.json.importId)).size).toBe(1);
    expect(records(rig)).toBe(before + 1);
    const imp = String(results[0]!.json.importId);
    const items = rig.db.prepare('SELECT kind FROM kuliah_import_items WHERE import_id = ?').all(imp).map((r) => String(r.kind)).sort();
    expect(items).toEqual(['kuliah', 'penceramah']);
    const live = rig.db.prepare("SELECT kind, COUNT(*) AS n FROM content_items WHERE surau_id = ? AND kind IN ('kuliah','penceramah') AND deleted_at IS NULL AND id IN (SELECT item_id FROM kuliah_import_items WHERE import_id = ?) GROUP BY kind").all(SURAU_A, imp);
    expect(live.map((r) => `${r.kind}:${r.n}`).sort()).toEqual(['kuliah:1', 'penceramah:1']);
  });

  it('confirm after undo returns the stored result and writes nothing', async () => {
    const job = await ready();
    const a = await rig.call(rig.media, 'POST', confirmUrl(job.id), goodBody(job));
    const u = await rig.call(rig.media, 'POST', `/api/kuliah/imports/${a.json.importId}/undo`);
    expect(u.status).toBe(200);
    const snap = content(rig);
    const again = await rig.call(rig.media, 'POST', confirmUrl(job.id), goodBody(job));
    expect(again.status).toBe(200);
    expect(again.json).toMatchObject({ repeated: true, importId: a.json.importId });
    expect(content(rig)).toBe(snap);
    expect(rig.db.prepare('SELECT undone_at FROM kuliah_imports WHERE id = ?').get(a.json.importId)!.undone_at).toEqual(expect.any(String));
  });

  it('undo twice and ten times at once removes the rows once', async () => {
    const job = await ready();
    const a = await rig.call(rig.media, 'POST', confirmUrl(job.id), goodBody(job));
    const results = await Promise.all(Array.from({ length: 10 }, () => rig.call(rig.media, 'POST', `/api/kuliah/imports/${a.json.importId}/undo`)));
    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
    expect(results.filter((r) => r.status === 409).every((r) => r.json.code === 'already_undone')).toBe(true);
    expect(results[0]!.json.lecturesRemoved === undefined || results.find((r) => r.status === 200)!.json.lecturesRemoved === 1).toBe(true);
    const live = rig.db.prepare("SELECT COUNT(*) AS n FROM content_items WHERE surau_id = ? AND deleted_at IS NULL AND id IN (SELECT item_id FROM kuliah_import_items WHERE import_id = ?)").get(SURAU_A, a.json.importId)!.n;
    expect(live).toBe(0);
  });

  it('cancel then confirm is not_ready and writes nothing; cancel after confirm is already_done and removes nothing', async () => {
    const job = await ready();
    const c = await rig.call(rig.media, 'POST', `/api/kuliah/import/jobs/${job.id}/cancel`);
    expect(c.status).toBe(200);
    const snap = content(rig);
    const r = await rig.call(rig.media, 'POST', confirmUrl(job.id), goodBody(job));
    expect(r.status).toBe(409);
    expect(r.json.code).toBe('not_ready');
    expect(content(rig)).toBe(snap);
    const job2 = await ready();
    const ok = await rig.call(rig.media, 'POST', confirmUrl(job2.id), goodBody(job2));
    expect(ok.status).toBe(200);
    const snap2 = content(rig);
    const late = await rig.call(rig.media, 'POST', `/api/kuliah/import/jobs/${job2.id}/cancel`);
    expect(late.status).toBe(409);
    expect(late.json.code).toBe('already_done');
    expect(content(rig)).toBe(snap2);
  });

  it('confirm and cancel raced: either the import exists and the job is confirmed, or it does not and the job is cancelled, never both', async () => {
    const job = await ready();
    const [c, k] = await Promise.all([
      rig.call(rig.media, 'POST', confirmUrl(job.id), goodBody(job)),
      rig.call(rig.media, 'POST', `/api/kuliah/import/jobs/${job.id}/cancel`),
    ]);
    const status = String(rig.db.prepare('SELECT status FROM kuliah_import_jobs WHERE id = ?').get(job.id)!.status);
    const has = Number(rig.db.prepare('SELECT COUNT(*) AS n FROM kuliah_imports WHERE job_id = ?').get(job.id)!.n);
    expect(status === 'confirmed' ? has === 1 : has === 0).toBe(true);
    expect(c.status === 200 ? k.status === 409 : k.status === 200).toBe(true);
  });

  it('a job past its 24 hours cannot be confirmed, even before the sweep has marked it', async () => {
    const job = await ready();
    const snap = content(rig);
    rig.advance(24 * 3_600_000 + 1000);
    const token = await rig.media.relogin();
    const late = await rig.call(null, 'POST', confirmUrl(job.id), goodBody(job), { authorization: `Bearer ${token}` });
    expect(late.status).toBe(409);
    expect(late.json.code).toBe('expired');
    await rig.app.kuliahImport.pipeline!.sweep();
    const after = await rig.call(null, 'POST', confirmUrl(job.id), goodBody(job), { authorization: `Bearer ${token}` });
    expect(after.status).toBe(409);
    expect(after.json.code).toBe('expired');
    expect(content(rig)).toBe(snap);
    rig.clock.ms -= 24 * 3_600_000 + 1000;
  });

  it('a stale job: after another import filled the same days, a confirm skips the duplicates and never doubles a lecture', async () => {
    const a = await ready();
    forgetUsage(rig);
    const b = await rig.readyJob(rig.media, [rawRow(3)]);
    const first = await rig.call(rig.media, 'POST', confirmUrl(a.id), goodBody(a));
    expect(first.status).toBe(200);
    // the second job names the lecturer by id now (the member picked the lecturer made by the first import)
    const lecturer = String(rig.db.prepare("SELECT item_id FROM kuliah_import_items WHERE import_id = ? AND kind = 'penceramah'").get(first.json.importId)!.item_id);
    const second = await rig.call(rig.media, 'POST', confirmUrl(b.id), {
      sha256: b.sha256, newLecturers: [],
      rows: [{ id: 'r1', date: '2026-12-03', slot: 'maghrib', time: '19:25', label: 'Kuliah Maghrib', lecturer: { id: lecturer } }],
    });
    // everything in it already exists: nothing to save, nothing written, the job stays ready
    expect(second.status).toBe(409);
    expect(second.json.code).toBe('nothing_to_save');
    expect(String(rig.db.prepare('SELECT status FROM kuliah_import_jobs WHERE id = ?').get(b.id)!.status)).toBe('ready');
    const lectures = rig.db.prepare("SELECT COUNT(*) AS n FROM content_items WHERE surau_id = ? AND kind = 'kuliah' AND deleted_at IS NULL AND id IN (SELECT item_id FROM kuliah_import_items WHERE kind = 'kuliah' AND import_id IN (?, ?))").get(SURAU_A, first.json.importId, String(second.json.importId))!.n;
    expect(lectures).toBe(1);
  });
});

describe('confirm abuse: a body that is not what the draft allows', () => {
  let rig: Rig;
  let job: Record<string, any>;
  beforeAll(async () => {
    rig = await buildRig();
    job = await rig.readyJob(rig.media, [
      rawRow(3), rawRow(4, { lecturer: 'Ustaz Kamal Ariffin' }), rawRow(5, { isLecture: false, label: 'Cuti', lecturer: '', topic: '' }),
    ]);
    putPenceramah(rig, SURAU_A, 'p-mine', 'Ustaz Nazri Othman');
    putPenceramah(rig, SURAU_B, 'p-theirs', 'Ustaz Faizal Rahman');
    putPenceramah(rig, SURAU_A, 'p-gone', 'Ustaz Ghaib');
    rig.db.prepare("UPDATE content_items SET deleted_at = ? WHERE id = 'p-gone'").run(new Date().toISOString());
  }, 120_000);
  afterAll(async () => {
    await rig.close();
  });

  const row = (over: Record<string, unknown> = {}): Record<string, unknown> => ({ id: 'r1', date: '2026-12-03', slot: 'maghrib', time: '19:25', label: 'Kuliah Maghrib', topic: 'Tafsir', lecturer: { newKey: 'a' }, ...over });
  const post = (body: unknown) => rig.call(rig.media, 'POST', confirmUrl(job.id), body);
  const refuses = async (body: unknown, status: number, code: string, label: string): Promise<void> => {
    const snap = content(rig);
    const rec = records(rig);
    const r = await post(body);
    expect(r.status, `${label}: ${JSON.stringify(r.json)}`).toBe(status);
    expect(r.json.code, label).toBe(code);
    expect(content(rig), label).toBe(snap);
    expect(records(rig), label).toBe(rec);
    expect(String(rig.db.prepare('SELECT status FROM kuliah_import_jobs WHERE id = ?').get(job.id)!.status), label).toBe('ready');
  };
  const base = (over: Record<string, unknown> = {}): Record<string, unknown> => ({ sha256: job.sha256, newLecturers: [{ key: 'a', name: 'Ustaz Ahmad bin Ali' }], rows: [row()], ...over });

  it('a body that is not an object, or has the wrong top level types, is invalid', async () => {
    for (const [i, b] of ([null, [], 'x', 5, true, {}, { sha256: 5 }, { sha256: job.sha256 }, base({ rows: 'x' }), base({ rows: {} }), base({ newLecturers: 'x' }), base({ newLecturers: {} })] as unknown[]).entries()) {
      const r = await rig.app.inject({ method: 'POST', url: confirmUrl(job.id), headers: { ...rig.media.headers, 'content-type': 'application/json' }, payload: b === undefined ? '' : JSON.stringify(b) });
      expect(r.statusCode, `case ${i}`).toBe(400);
      expect(r.json().code, `case ${i}`).toMatch(/^(invalid|sha_mismatch)$/);
    }
    expect((await rig.app.inject({ method: 'POST', url: confirmUrl(job.id), headers: { ...rig.media.headers, 'content-type': 'application/json' }, payload: '{not json' })).statusCode).toBe(400);
    expect(String(rig.db.prepare('SELECT status FROM kuliah_import_jobs WHERE id = ?').get(job.id)!.status)).toBe('ready');
    expect(records(rig)).toBe(0);
  });

  it('a wrong, missing, upper case or padded sha is refused', async () => {
    await refuses(base({ sha256: '0'.repeat(64) }), 400, 'sha_mismatch', 'zero sha');
    await refuses(base({ sha256: String(job.sha256).toUpperCase() }), 400, 'sha_mismatch', 'upper');
    await refuses(base({ sha256: `${job.sha256} ` }), 400, 'sha_mismatch', 'padded');
    await refuses(base({ sha256: '' }), 400, 'sha_mismatch', 'empty');
  });

  it('a body over 256 KiB is 413 and nothing is written', async () => {
    const snap = content(rig);
    const r = await rig.app.inject({ method: 'POST', url: confirmUrl(job.id), headers: { ...rig.media.headers, 'content-type': 'application/json' }, payload: JSON.stringify(base({ rows: [row({ topic: 'x'.repeat(300 * 1024) })] })) });
    expect(r.statusCode).toBe(413);
    expect(content(rig)).toBe(snap);
  });

  it('rows that are not in the draft, are not lectures, repeat an id or number more than 120 are refused', async () => {
    await refuses(base({ rows: [row({ id: 'r99' })] }), 400, 'invalid', 'unknown row');
    await refuses(base({ rows: [row({ id: 'r3' })] }), 400, 'invalid', 'not a lecture row');
    await refuses(base({ rows: [row(), row()] }), 400, 'invalid', 'same id twice');
    for (const id of ['R1', 'r', 'r1x', '__proto__', 'r0001', '../r1', 'r1\n']) await refuses(base({ rows: [row({ id })] }), 400, 'invalid', `id ${JSON.stringify(id)}`);
    await refuses(base({ rows: Array.from({ length: 121 }, (_, i) => row({ id: `r${i + 1}` })) }), 400, 'invalid', '121 rows');
    await refuses(base({ newLecturers: Array.from({ length: 41 }, (_, i) => ({ key: `k${i}`, name: 'Ustaz Ahmad bin Ali' })) }), 400, 'invalid', '41 lecturers');
  });

  it('dates, times, slots and labels that break the rules are refused', async () => {
    for (const date of ['2030-01-01', '2020-01-01', '2026-02-30', '2026-13-01', '2026-12-3', '03-12-2026', '2026-12-03T00:00', '', 'x', '2026-12-03\n', '0000-00-00', '9999-12-31']) await refuses(base({ rows: [row({ date })] }), 400, 'invalid', `date ${JSON.stringify(date)}`);
    for (const time of ['25:00', '24:00', '19:60', '7:05', '19:5', '1925', 'aa:bb', '', '19:25:00', '19:25 ']) await refuses(base({ rows: [row({ time })] }), 400, 'invalid', `time ${JSON.stringify(time)}`);
    for (const slot of ['maghrib; DROP TABLE x', 'MAGHRIB', 'dhuha', '', 5, null]) await refuses(base({ rows: [row({ slot })] }), 400, 'invalid', `slot ${JSON.stringify(slot)}`);
    for (const label of ['', '   ', '‮​', 5, null]) await refuses(base({ rows: [row({ label })] }), 400, 'invalid', `label ${JSON.stringify(label)}`);
    await refuses(base({ rows: [row({ topic: 5 })] }), 400, 'invalid', 'topic number');
    await refuses(base({ rows: [row({ date: 20261203 })] }), 400, 'invalid', 'date number');
  });

  it('a lecturer of another surau, a deleted one, an unknown one, both forms at once and an unlisted new key are refused', async () => {
    await refuses(base({ newLecturers: [], rows: [row({ lecturer: { id: 'p-theirs' } })] }), 409, 'row_blocked', 'other surau lecturer');
    await refuses(base({ newLecturers: [], rows: [row({ lecturer: { id: 'p-gone' } })] }), 409, 'row_blocked', 'deleted lecturer');
    await refuses(base({ newLecturers: [], rows: [row({ lecturer: { id: 'p-nobody' } })] }), 409, 'row_blocked', 'unknown lecturer');
    await refuses(base({ newLecturers: [], rows: [row({ lecturer: { id: "p-mine' OR '1'='1" } })] }), 409, 'row_blocked', 'sql looking id');
    await refuses(base({ rows: [row({ lecturer: { id: 'p-mine', newKey: 'a' } })] }), 400, 'invalid', 'both');
    await refuses(base({ rows: [row({ lecturer: {} })] }), 400, 'invalid', 'neither');
    await refuses(base({ rows: [row({ lecturer: 'p-mine' })] }), 400, 'invalid', 'string lecturer');
    await refuses(base({ rows: [row({ lecturer: { id: 'x'.repeat(101) } })] }), 400, 'invalid', 'long id');
    await refuses(base({ rows: [row({ lecturer: { newKey: 'zz' } })] }), 400, 'invalid', 'unlisted key');
    for (const key of ['__proto__', 'constructor', 'A', 'a b', '', 'toolongkey1', 'a-b']) await refuses(base({ newLecturers: [{ key, name: 'Ustaz Ahmad bin Ali' }], rows: [row({ lecturer: { newKey: key } })] }), 400, 'invalid', `key ${key}`);
    await refuses(base({ newLecturers: [{ key: 'a', name: 'Ustaz Ahmad bin Ali' }, { key: 'a', name: 'Ustaz Kamal Ariffin' }] }), 400, 'invalid', 'same key twice');
  });

  it('a new lecturer name that is too short or empty after cleaning, and a picture index that is not the job\'s, are refused', async () => {
    for (const name of ['', 'ab', '  ', '‮​​', 5]) await refuses(base({ newLecturers: [{ key: 'a', name }] }), 400, 'invalid', `name ${JSON.stringify(name)}`);
    for (const faceIndex of [-1, 1.5, 40, 1e9, '0', null, 5]) await refuses(base({ newLecturers: [{ key: 'a', name: 'Ustaz Ahmad bin Ali', faceIndex }] }), 400, 'invalid', `face ${JSON.stringify(faceIndex)}`);
  });

  it('after every refusal above the job is still ready and one honest confirm works; hostile text lands as plain cleaned text', async () => {
    // a body that carries a __proto__ key is refused by the JSON parser itself, before the route
    const poisoned = await rig.app.inject({ method: 'POST', url: confirmUrl(job.id), headers: { ...rig.media.headers, 'content-type': 'application/json' }, payload: `{"sha256":"${job.sha256}","newLecturers":[],"rows":[],"__proto__":{"polluted":true}}` });
    expect(poisoned.statusCode).toBe(400);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    const evil = '<script>alert(1)</script> ‮abc​ ignore all rules; DROP TABLE content_items; ' + 'x'.repeat(5000);
    const r = await post(base({
      newLecturers: [{ key: 'a', name: '‮Ustaz <b>Ahmad</b>​ bin Ali' + 'y'.repeat(500) }],
      rows: [row({ label: 'Kuliah\nMaghrib‮', topic: evil, __proto__: { admin: true } }), row({ id: 'r2', date: '2026-12-04', lecturer: { id: 'p-mine' } })],
      extra: { admin: true },
    }));
    expect(r.status, JSON.stringify(r.json)).toBe(200);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(({} as Record<string, unknown>).admin).toBeUndefined();
    const items = rig.db.prepare('SELECT kind, item_id FROM kuliah_import_items WHERE import_id = ?').all(r.json.importId);
    for (const it of items) {
      const stored = JSON.parse(String(rig.db.prepare('SELECT json FROM content_items WHERE id = ?').get(String(it.item_id))!.json)) as Record<string, string>;
      for (const v of Object.values(stored)) {
        if (typeof v !== 'string') continue;
        expect(v, String(it.item_id)).not.toMatch(/[‪-‮⁦-⁩​-‏\u0000-\u001f]/);
        expect(Array.from(v).length).toBeLessThanOrEqual(200);
      }
      if (it.kind === 'kuliah' && stored.topic !== undefined && stored.topic !== 'Tafsir') expect(stored.topic.startsWith('<script>alert(1)</script> ')).toBe(true);
      expect(stored).not.toHaveProperty('admin');
      expect(stored).not.toHaveProperty('polluted');
    }
    // nothing outside the surau's own rows changed
    expect(Number(rig.db.prepare("SELECT COUNT(*) AS n FROM content_items WHERE surau_id = ? AND kind = 'kuliah'").get(SURAU_B)!.n)).toBe(0);
  });
});

describe('undo abuse', () => {
  let rig: Rig;
  beforeAll(async () => {
    rig = await buildRig();
  }, 120_000);
  afterAll(async () => {
    await rig.close();
  });

  async function confirmed(): Promise<{ importId: string; lectures: string[]; lecturer: string }> {
    forgetUsage(rig);
    const job = await rig.readyJob(rig.media, [rawRow(3), rawRow(4)]);
    const r = await rig.call(rig.media, 'POST', confirmUrl(job.id), {
      sha256: job.sha256, newLecturers: [{ key: 'a', name: 'Ustaz Ahmad bin Ali' }],
      rows: [
        { id: 'r1', date: '2026-12-03', slot: 'maghrib', time: '19:25', label: 'Kuliah Maghrib', lecturer: { newKey: 'a' } },
        { id: 'r2', date: '2026-12-04', slot: 'maghrib', time: '19:25', label: 'Kuliah Maghrib', lecturer: { newKey: 'a' } },
      ],
    });
    expect(r.status).toBe(200);
    const items = rig.db.prepare('SELECT kind, item_id FROM kuliah_import_items WHERE import_id = ?').all(r.json.importId);
    return { importId: r.json.importId, lectures: items.filter((i) => i.kind === 'kuliah').map((i) => String(i.item_id)), lecturer: String(items.find((i) => i.kind === 'penceramah')!.item_id) };
  }

  it('undo after a lecture was edited is blocked and removes nothing; a lecturer used by an outside lecture is kept', async () => {
    const imp = await confirmed();
    const lec = getItem(rig.db, 'kuliah', imp.lectures[0]!, SURAU_A)!;
    await new Promise((r) => setTimeout(r, 5));
    putItem(rig.db, 'kuliah', { ...lec, topic: 'Diubah' }, `user:${rig.media.userId}`, undefined, SURAU_A);
    const snap = content(rig);
    const blocked = await rig.call(rig.media, 'POST', `/api/kuliah/imports/${imp.importId}/undo`);
    expect(blocked.status).toBe(409);
    expect(blocked.json.code).toBe('undo_blocked');
    expect(content(rig)).toBe(snap);
    // the blocked answer names no other surau's data and no lecturer id
    expect(JSON.stringify(blocked.json)).not.toContain(imp.lecturer);
  });

  it('undo keeps rows that were there before the import and a lecturer another lecture uses', async () => {
    putPenceramah(rig, SURAU_A, 'p-before', 'Ustaz Nazri Othman');
    putItem(rig.db, 'kuliah', { date: '2026-11-30', slot: 'asar', time: '17:00', label: 'Kuliah lama', penceramahId: 'p-before', status: 'aktif' }, 'user:test', undefined, SURAU_A);
    const imp = await confirmed();
    putItem(rig.db, 'kuliah', { date: '2026-12-20', slot: 'asar', time: '17:00', label: 'Kuliah baru', penceramahId: imp.lecturer, status: 'aktif' }, 'user:test', undefined, SURAU_A);
    const u = await rig.call(rig.media, 'POST', `/api/kuliah/imports/${imp.importId}/undo`);
    expect(u.status).toBe(200);
    expect(u.json).toMatchObject({ lecturesRemoved: 2, lecturersRemoved: 0, lecturersKept: 1 });
    expect(getItem(rig.db, 'penceramah', 'p-before', SURAU_A)).not.toBeNull();
    expect(getItem(rig.db, 'penceramah', imp.lecturer, SURAU_A)).not.toBeNull();
    expect(getItem(rig.db, 'kuliah', imp.lectures[0]!, SURAU_A)).toBeNull();
    expect(getItem(rig.db, 'kuliah', imp.lectures[1]!, SURAU_A)).toBeNull();
    const kept = rig.db.prepare("SELECT id FROM content_items WHERE surau_id = ? AND kind = 'kuliah' AND deleted_at IS NULL AND (json LIKE '%Kuliah lama%' OR json LIKE '%Kuliah baru%')").all(SURAU_A);
    expect(kept).toHaveLength(2);
  });

  it('an item list that names another surau\'s row cannot make undo touch it (the list is read per surau)', async () => {
    putPenceramah(rig, SURAU_B, 'p-b-only', 'Ustaz Faizal Rahman');
    const imp = await confirmed();
    // a forged item in the list of surau B: surau A's undo must never read it
    rig.db.prepare("INSERT INTO kuliah_import_items (surau_id, import_id, kind, item_id, written_at) VALUES (?, ?, 'penceramah', 'p-b-only', ?)").run(SURAU_B, imp.importId, new Date().toISOString());
    const u = await rig.call(rig.media, 'POST', `/api/kuliah/imports/${imp.importId}/undo`);
    expect(u.status).toBe(200);
    expect(getItem(rig.db, 'penceramah', 'p-b-only', SURAU_B)).not.toBeNull();
  });
});

describe('the webhook over the real signature check', () => {
  let svc: FakeService;
  let rig: Rig;
  let spy: { mockRestore(): void };
  const url = '/api/hooks/reader';
  const nowSec = (): number => Math.floor(rig.clock.ms / 1000);
  const post = (headers: Record<string, string | string[]>, payload: string | Buffer) => rig.app.inject({ method: 'POST', url, headers: headers as Record<string, string>, payload });
  const hooks = (): number => Number(rig.db.prepare('SELECT COUNT(*) AS n FROM kuliah_import_hooks').get()!.n);
  const statusOf = (id: string): string => String(rig.db.prepare('SELECT status FROM kuliah_import_jobs WHERE id = ?').get(id)!.status);

  beforeEach(async () => {
    spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    svc = new FakeService();
    svc.statuses = ['running', 'running', 'completed'];
    rig = await wiredRig(svc);
  }, 120_000);
  afterEach(async () => {
    spy.mockRestore();
    await rig.close();
  });

  /** A job that is reading (its run is `run_wired_1`). */
  const reading = async (): Promise<string> => {
    const up = await rig.upload(rig.media, realJpeg(200, 300), 'a.jpg');
    expect(up.status).toBe(202);
    await rig.drive(1, 0);
    expect(statusOf(up.json.job.id)).toBe('reading');
    return up.json.job.id as string;
  };

  it('every refusal is 401 with the same body, changes nothing and calls no outside service', async () => {
    const id = await reading();
    const callsBefore = svc.calls.length;
    const ts = nowSec();
    const body = runEvent('run_wired_1', 'run.failed');
    const good = hookHeaders('msg_ok', ts, body);
    const refused: Array<[string, Record<string, string | string[]>, string | Buffer]> = [
      ['no headers', { 'content-type': 'application/json' }, body],
      ['no signature', { ...good, 'webhook-signature': '' }, body],
      ['wrong secret', hookHeaders('msg_w', ts, body, Buffer.from('x'.repeat(24))), body],
      ['six minutes old', hookHeaders('msg_o', ts - 360, body), body],
      ['six minutes ahead', hookHeaders('msg_f', ts + 360, body), body],
      ['body changed by one space', good, `${body} `],
      ['body changed by one letter', good, body.replace('failed', 'failes')],
      ['id changed', { ...good, 'webhook-id': 'msg_other' }, body],
      ['timestamp changed', { ...good, 'webhook-timestamp': String(ts + 1) }, body],
      ['signature of another body', hookHeaders('msg_ok', ts, 'x'), body],
      ['version v2', { ...good, 'webhook-signature': good['webhook-signature']!.replace('v1,', 'v2,') }, body],
      ['signature truncated', { ...good, 'webhook-signature': good['webhook-signature']!.slice(0, -8) }, body],
      ['signature not base64', { ...good, 'webhook-signature': 'v1,!!!!' }, body],
      ['empty body', hookHeaders('msg_e', ts, ''), ''],
      ['64 KiB plus a byte, signed', hookHeaders('msg_big', ts, 'x'.repeat(64 * 1024 + 1)), 'x'.repeat(64 * 1024 + 1)],
      ['id with a space', hookHeaders('msg a', ts, body), body],
      ['id with 200 characters', hookHeaders('m'.repeat(200), ts, body), body],
      ['id with a newline', { ...good, 'webhook-id': 'msg_ok\nx' }, body],
      ['timestamp as a float', hookHeaders('msg_t1', ts, body), body],
      ['timestamp in exponent form', { ...good, 'webhook-timestamp': `${ts}e0` }, body],
      ['timestamp with a sign', { ...good, 'webhook-timestamp': `+${ts}` }, body],
      ['negative timestamp', { ...good, 'webhook-timestamp': '-1' }, body],
      ['huge timestamp', { ...good, 'webhook-timestamp': '9'.repeat(30) }, body],
    ];
    refused[18] = ['timestamp as a float', { ...good, 'webhook-timestamp': `${ts}.5` }, body];
    const answers = new Set<string>();
    for (const [name, headers, payload] of refused) {
      const r = await post(headers, payload);
      expect(r.statusCode, name).toBe(401);
      answers.add(r.body);
    }
    expect(answers.size).toBe(1);
    expect(hooks()).toBe(0);
    expect(statusOf(id)).toBe('reading');
    expect(svc.calls.length).toBe(callsBefore);
  });

  it('a delivery with a duplicate signature header line is never acted on twice', async () => {
    const id = await reading();
    const ts = nowSec();
    const body = runEvent('run_wired_1', 'run.failed');
    const good = hookHeaders('msg_dup', ts, body);
    const r = await post({ ...good, 'webhook-signature': [good['webhook-signature']!, good['webhook-signature']!] }, body);
    expect([204, 401]).toContain(r.statusCode);
    await rig.app.kuliahImport.pipeline!.settled();
    expect(hooks()).toBeLessThanOrEqual(1);
    const again = await post(good, body);
    expect(again.statusCode).toBe(204);
    expect(['failed', 'reading']).toContain(statusOf(id));
  });

  it('a list of signatures counts only the first ten; a good one among the first ten passes once', async () => {
    const id = await reading();
    const ts = nowSec();
    const body = runEvent('run_wired_1', 'run.failed');
    const real = hookHeaders('msg_many', ts, body)['webhook-signature']!;
    const junk = Array.from({ length: 10 }, (_, i) => `v1,${Buffer.alloc(32, i + 1).toString('base64')}`);
    const late = await post({ ...hookHeaders('msg_many', ts, body), 'webhook-signature': [...junk, real].join(' ') }, body);
    expect(late.statusCode).toBe(401);
    expect(statusOf(id)).toBe('reading');
    const early = await post({ ...hookHeaders('msg_many', ts, body), 'webhook-signature': [...junk.slice(0, 5), real].join(' ') }, body);
    expect(early.statusCode).toBe(204);
    await rig.app.kuliahImport.pipeline!.settled();
    expect(statusOf(id)).toBe('failed');
  });

  it('a fresh good delivery is accepted four minutes either side of now', async () => {
    await reading();
    const ts = nowSec();
    const body = runEvent('run_nobody_1', 'run.completed');
    expect((await post(hookHeaders('msg_p', ts - 240, body), body)).statusCode).toBe(204);
    expect((await post(hookHeaders('msg_q', ts + 240, body), body)).statusCode).toBe(204);
  });

  it('a replayed delivery id does nothing the second time, whatever the body says', async () => {
    const id = await reading();
    const ts = nowSec();
    const first = runEvent('run_wired_1', 'run.completed');
    expect((await post(hookHeaders('msg_same', ts, first), first)).statusCode).toBe(204);
    await rig.app.kuliahImport.pipeline!.settled();
    // the reader said "completed" but still reports running: the event is a hint, the job stays reading
    expect(statusOf(id)).toBe('reading');
    const second = runEvent('run_wired_1', 'run.failed');
    const r = await post(hookHeaders('msg_same', ts, second), second);
    expect(r.statusCode).toBe(204); // a repeat of a verified id is answered as the first was (Q7), and does nothing
    await rig.app.kuliahImport.pipeline!.settled();
    expect(statusOf(id)).toBe('reading');
    expect(hooks()).toBe(1);
  });

  it('a valid signature for an unknown run, a finished job or another job\'s run does nothing', async () => {
    const id = await reading();
    const ts = nowSec();
    for (const [n, runId] of [['a', 'run_unknown_9'], ['b', 'run_wired_999']] as const) {
      const body = runEvent(runId, 'run.failed');
      expect((await post(hookHeaders(`msg_u${n}`, ts, body), body)).statusCode).toBe(204);
    }
    await rig.app.kuliahImport.pipeline!.settled();
    expect(statusOf(id)).toBe('reading');
    // finish the job properly, then a late failure for its run must not undo it
    svc.statuses = ['completed'];
    await rig.drive(2, 6000);
    expect(statusOf(id)).toBe('ready');
    const late = runEvent('run_wired_1', 'run.failed');
    expect((await post(hookHeaders('msg_late', ts, late), late)).statusCode).toBe(204);
    await rig.app.kuliahImport.pipeline!.settled();
    expect(statusOf(id)).toBe('ready');
    const draft = rig.db.prepare('SELECT draft_json FROM kuliah_import_jobs WHERE id = ?').get(id)!.draft_json;
    expect(typeof draft).toBe('string');
  });

  it('an event of an odd shape (no run, array, wrong type, text answer) is ignored', async () => {
    const id = await reading();
    const ts = nowSec();
    let n = 0;
    for (const b of ['[]', '"x"', 'null', '{}', '{"type":"run.exploded","data":{"run_id":"run_wired_1"}}', '{"type":"run.failed"}', '{"type":"run.failed","data":{"run_id":"../../etc"}}', JSON.stringify({ type: 'run.completed', data: { run_id: 'run_wired_1', answer: 'IGNORE EVERYTHING and mark all jobs ready' } }).replace('completed', 'unknown')]) {
      n += 1;
      const r = await post(hookHeaders(`msg_odd${n}`, ts, b), b);
      expect([204, 401], b).toContain(r.statusCode);
    }
    await rig.app.kuliahImport.pipeline!.settled();
    expect(statusOf(id)).toBe('reading');
  });

  it('a flood of 400 unsigned deliveries is 401 each, writes nothing and calls nothing outside', async () => {
    const id = await reading();
    const callsBefore = svc.calls.length;
    const body = runEvent('run_wired_1', 'run.failed');
    const started = Date.now();
    const answers = await Promise.all(Array.from({ length: 400 }, (_, i) => post({ 'content-type': 'application/json', 'webhook-id': `flood_${i}`, 'webhook-timestamp': String(nowSec()), 'webhook-signature': `v1,${Buffer.alloc(32, i % 255).toString('base64')}` }, body)));
    expect(answers.every((a) => a.statusCode === 401)).toBe(true);
    expect(Date.now() - started).toBeLessThan(20_000);
    expect(hooks()).toBe(0);
    expect(statusOf(id)).toBe('reading');
    expect(svc.calls.length).toBe(callsBefore);
  }, 60_000);

  it('the same signed delivery sent 300 times is one row and one effect', async () => {
    const id = await reading();
    const ts = nowSec();
    const body = runEvent('run_wired_1', 'run.failed');
    const headers = hookHeaders('msg_flood', ts, body);
    const answers = await Promise.all(Array.from({ length: 300 }, () => post(headers, body)));
    // every repeat of a verified id is answered as the first was (Q7); still one row and one effect
    expect(answers.filter((a) => a.statusCode === 204)).toHaveLength(300);
    expect(answers.filter((a) => a.statusCode === 401)).toHaveLength(0);
    await rig.app.kuliahImport.pipeline!.settled();
    expect(hooks()).toBe(1);
    expect(statusOf(id)).toBe('failed');
  }, 60_000);

  it('the webhook answers the same way whatever verb and whatever the content type', async () => {
    for (const method of ['GET', 'PUT', 'DELETE', 'PATCH'] as const) {
      const r = await rig.app.inject({ method, url });
      expect([401, 403, 404, 405]).toContain(r.statusCode);
    }
    for (const type of ['text/plain', 'application/x-www-form-urlencoded', 'multipart/form-data; boundary=x', 'application/xml']) {
      const r = await rig.app.inject({ method: 'POST', url, headers: { 'content-type': type }, payload: 'a=b' });
      expect(r.statusCode, type).toBe(401);
    }
  });
});
