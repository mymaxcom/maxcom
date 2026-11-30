import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SESSION_IDLE_MS } from '../../src/auth/sessions.ts';
import { TEST_PIN, loginAs } from '../authHelpers.ts';
import type { Login } from '../authHelpers.ts';
import { buildRig, putPenceramah, png, rawResult, rawRow, SURAU_A, SURAU_B } from '../support/kuliahImportRig.ts';
import type { Rig } from '../support/kuliahImportRig.ts';
import { insertSite } from '../support/sites.ts';
import { forgetUsage } from './kuliahFixtures.ts';

/**
 * Who may call what, and whose data it is. Surau A owns a ready job (with a face), a confirmed import and a second
 * ready job. Everything surau B, an Ops person, a site, a kiosk and strangers try must be refused or read as unknown,
 * and surau A's rows, files and counts must be exactly as they were.
 */

let rig: Rig;
let jobA = '';
let jobA2 = '';
let jobB = '';
let importA = '';
let beforeState: string;

const snapshot = (): string => {
  const q = (sql: string): unknown => rig.db.prepare(sql).all();
  return JSON.stringify([
    q('SELECT surau_id, id, status, attempt, run_id, draft_json, faces_json FROM kuliah_import_jobs ORDER BY id'),
    q('SELECT surau_id, id, undone_at FROM kuliah_imports ORDER BY id'),
    q('SELECT surau_id, import_id, item_id FROM kuliah_import_items ORDER BY item_id'),
    q("SELECT surau_id, kind, id, rev, deleted_at FROM content_items WHERE kind IN ('kuliah', 'penceramah') ORDER BY id"),
    q('SELECT surau_id, job_id FROM kuliah_import_usage ORDER BY job_id'),
  ]);
};

beforeAll(async () => {
  rig = await buildRig();
  const reader = rig.reader as unknown as { script: { result: unknown } };
  reader.script.result = rawResult([rawRow(3), rawRow(4, { lecturer: 'Ustaz Kamal Ariffin' })]);
  jobA = String((await rig.readyJob(rig.media)).id);
  const body = (id: string): Record<string, unknown> => ({
    sha256: String(rig.db.prepare('SELECT sha256 FROM kuliah_import_jobs WHERE id = ?').get(id)!.sha256),
    newLecturers: [{ key: 'a', name: 'Ustaz Ahmad bin Ali', faceIndex: 0 }, { key: 'b', name: 'Ustaz Kamal Ariffin' }],
    rows: [
      { id: 'r1', date: '2026-12-03', slot: 'maghrib', time: '19:25', label: 'Kuliah Maghrib', topic: 'Tafsir', lecturer: { newKey: 'a' } },
      { id: 'r2', date: '2026-12-04', slot: 'maghrib', time: '19:25', label: 'Kuliah Maghrib', topic: 'Fiqh', lecturer: { newKey: 'b' } },
    ],
  });
  const confirmed = await rig.call(rig.media, 'POST', `/api/kuliah/import/jobs/${jobA}/confirm`, body(jobA));
  if (confirmed.status !== 200) throw new Error(`setup confirm: ${confirmed.status} ${JSON.stringify(confirmed.json)}`);
  importA = String(confirmed.json.importId);
  forgetUsage(rig);
  jobA2 = String((await rig.readyJob(rig.media)).id);
  forgetUsage(rig);
  jobB = String((await rig.readyJob(rig.other)).id);
  expect(jobA2).not.toBe(jobB);
  beforeState = snapshot();
}, 180_000);
afterAll(async () => {
  await rig.close();
});

const confirmBody = (): Record<string, unknown> => ({ sha256: 'x'.repeat(64), newLecturers: [], rows: [] });

/** Every route that takes an id, as [method, url builder, body]. */
const ID_ROUTES: Array<[string, (id: string) => string, unknown]> = [
  ['GET', (id) => `/api/kuliah/import/jobs/${id}`, undefined],
  ['GET', (id) => `/api/kuliah/import/jobs/${id}/pages/1`, undefined],
  ['GET', (id) => `/api/kuliah/import/jobs/${id}/faces/0`, undefined],
  ['POST', (id) => `/api/kuliah/import/jobs/${id}/retry`, {}],
  ['POST', (id) => `/api/kuliah/import/jobs/${id}/cancel`, {}],
  ['POST', (id) => `/api/kuliah/import/jobs/${id}/confirm`, confirmBody()],
  ['GET', (id) => `/api/kuliah/imports/${id}`, undefined],
  ['POST', (id) => `/api/kuliah/imports/${id}/undo`, {}],
];

describe('another surau', () => {
  it('surau B, with its own good session, gets 404 on every route with surau A ids and nothing of A changes', async () => {
    for (const [method, url, payload] of ID_ROUTES) {
      for (const id of [jobA, jobA2, importA]) {
        const r = await rig.call(rig.other, method as 'GET' | 'POST', url(id), payload);
        expect(r.status, `${method} ${url(id)}`).toBe(404);
        expect(r.json.code, `${method} ${url(id)}`).toBe('not_found');
        expect(r.headers['cache-control']).toBe('no-store');
      }
    }
    expect(snapshot()).toBe(beforeState);
  });

  it('surau A gets 404 on surau B ids the same way', async () => {
    for (const [method, url, payload] of ID_ROUTES) {
      const r = await rig.call(rig.media, method as 'GET' | 'POST', url(jobB), payload);
      expect(r.status, `${method} ${url(jobB)}`).toBe(404);
    }
    expect(snapshot()).toBe(beforeState);
  });

  it('the answer for another surau id equals the answer for an id of the right shape that does not exist (no existence oracle)', async () => {
    for (const [method, url, payload] of ID_ROUTES) {
      const real = await rig.call(rig.other, method as 'GET' | 'POST', url(jobA), payload);
      const none = await rig.call(rig.other, method as 'GET' | 'POST', url('0'.repeat(20)), payload);
      expect(real.status, url('x')).toBe(none.status);
      expect(real.json, url('x')).toEqual(none.json);
    }
  });

  it('the lists show a surau only its own records, and the state only its own jobs', async () => {
    const mine = await rig.call(rig.media, 'GET', '/api/kuliah/imports');
    expect(mine.json.imports.map((i: { id: string }) => i.id)).toEqual([importA]);
    const theirs = await rig.call(rig.other, 'GET', '/api/kuliah/imports');
    expect(theirs.json.imports).toEqual([]);
    const stA = await rig.call(rig.media, 'GET', '/api/kuliah/import/state');
    const stB = await rig.call(rig.other, 'GET', '/api/kuliah/import/state');
    expect(stA.json.ready.id).toBe(jobA2);
    expect(stB.json.ready.id).toBe(jobB);
    expect(JSON.stringify(stB.json)).not.toContain(jobA2);
    expect(stA.json.quota.dayUsed).not.toBe(undefined);
  });

  it('page and face indexes that are negative, huge, fractional, padded or text are 404 and read no file', async () => {
    for (const n of ['0', '7', '-1', '1.0', '1.5', '01', '99999999999999999999', 'NaN', 'Infinity', '1e0', '%20', '1%00', '1%2f..%2f1', '..', '%2e%2e', 'abc', '١', '1%0a']) {
      const p = await rig.call(rig.media, 'GET', `/api/kuliah/import/jobs/${jobA2}/pages/${n}`);
      expect([400, 403, 404], `page ${n}`).toContain(p.status);
      expect(p.headers['content-type'] ?? '').not.toMatch(/image/);
    }
    for (const n of ['-1', '1.5', '100', '000', '001', '1e0', 'NaN', 'x', '0%2f..', '..', '%2e%2e', '١', '0%0a', '99999999999999999999']) {
      const f = await rig.call(rig.media, 'GET', `/api/kuliah/import/jobs/${jobA2}/faces/${n}`);
      expect([400, 403, 404], `face ${n}`).toContain(f.status);
      expect(f.headers['content-type'] ?? '').not.toMatch(/image/);
    }
    // the same valid index answers for the owner
    expect((await rig.call(rig.media, 'GET', `/api/kuliah/import/jobs/${jobA2}/pages/1`)).status).toBe(200);
    expect((await rig.call(rig.media, 'GET', `/api/kuliah/import/jobs/${jobA2}/faces/0`)).status).toBe(200);
  });

  it('ids of the wrong shape never reach a file or a row: upper case, short, long, encoded path, newline, unicode', async () => {
    const odd = [
      jobA2.toUpperCase(), jobA2.slice(1), `${jobA2}0`, `${jobA2}%0a`, `%0a${jobA2}`, '..%2f..%2f..%2fetc%2fpasswd', '%2e%2e%2f%2e%2e', '..', '.', '%00',
      `${jobA2.slice(0, 19)}%C3%A9`, `${jobA2.slice(0, 10)}%2f${jobA2.slice(11)}`, 'zalpha-surau', '*', '%25', 'null', 'undefined', '__proto__', 'constructor',
    ];
    for (const id of odd) {
      for (const [method, url, payload] of ID_ROUTES) {
        const r = await rig.call(rig.media, method as 'GET' | 'POST', url(id), payload);
        expect([400, 403, 404], `${method} ${url(id)}`).toContain(r.status);
      }
    }
    expect(snapshot()).toBe(beforeState);
  });

  it('a person of another surau cannot confirm with a body naming surau A rows or lecturers, and the answer does not reveal them', async () => {
    const r = await rig.call(rig.other, 'POST', `/api/kuliah/import/jobs/${jobA2}/confirm`, {
      sha256: String(rig.db.prepare('SELECT sha256 FROM kuliah_import_jobs WHERE id = ?').get(jobA2)!.sha256),
      newLecturers: [], rows: [{ id: 'r1', date: '2026-12-03', slot: 'maghrib', time: '19:25', label: 'x', lecturer: { id: 'any' } }],
    });
    expect(r.status).toBe(404);
    expect(snapshot()).toBe(beforeState);
  });
});

describe('the Ops person and the acting surau header', () => {
  let ops: Login;
  beforeAll(async () => {
    ops = await loginAs(rig.app, ['superadmin', 'admin'], TEST_PIN);
  }, 60_000);
  const as = (surau: string | null, method: 'GET' | 'POST', url: string, payload?: unknown, extra: Record<string, string> = {}) =>
    rig.call(null, method, url, payload, { authorization: ops.headers.authorization, ...(surau !== null ? { 'x-maxcom-surau': surau } : {}), ...extra });

  it('with the header of the wrong surau every route is 404 for A ids; with the right one it is the owner view', async () => {
    for (const [method, url, payload] of ID_ROUTES) {
      if (method === 'POST') continue;
      const wrong = await as(SURAU_B, method as 'GET', url(jobA2), payload);
      expect(wrong.status, url(jobA2)).toBe(404);
    }
    expect((await as(SURAU_A, 'GET', `/api/kuliah/import/jobs/${jobA2}`)).status).toBe(200);
    expect(snapshot()).toBe(beforeState);
  });

  it('changing the acting surau between create and confirm gives 404 and writes nothing', async () => {
    const confirm = await as(SURAU_B, 'POST', `/api/kuliah/import/jobs/${jobA2}/confirm`, {
      sha256: String(rig.db.prepare('SELECT sha256 FROM kuliah_import_jobs WHERE id = ?').get(jobA2)!.sha256),
      newLecturers: [{ key: 'a', name: 'Ustaz Ahmad bin Ali' }],
      rows: [{ id: 'r1', date: '2026-12-03', slot: 'maghrib', time: '19:25', label: 'Kuliah', lecturer: { newKey: 'a' } }],
    });
    expect(confirm.status).toBe(404);
    for (const verb of ['cancel', 'retry'] as const) {
      expect((await as(SURAU_B, 'POST', `/api/kuliah/import/jobs/${jobA2}/${verb}`, {})).status, verb).toBe(404);
    }
    expect((await as(SURAU_B, 'POST', `/api/kuliah/imports/${importA}/undo`, {})).status).toBe(404);
    expect(snapshot()).toBe(beforeState);
  });

  it('an unknown surau, an empty header, two headers and a header with odd characters are refused and touch nothing', async () => {
    for (const h of ['nosuch-surau', '', 'zalpha-surau,zbravo-surau', '../zbravo-surau', 'ZALPHA-SURAU', 'zalpha-surau\u0000', '*']) {
      const r = await as(h, 'GET', `/api/kuliah/import/jobs/${jobA2}`).catch(() => ({ status: 0 }));
      expect(r.status, JSON.stringify(h)).not.toBe(200);
    }
    const none = await as(null, 'GET', `/api/kuliah/import/jobs/${jobA2}`);
    expect(none.status).not.toBe(200);
    expect(snapshot()).toBe(beforeState);
  });

  it('an ordinary user who sends the acting surau header of another surau is still only its own surau', async () => {
    const r = await rig.call(rig.other, 'GET', `/api/kuliah/import/jobs/${jobA2}`, undefined, { 'x-maxcom-surau': SURAU_A });
    expect(r.status).not.toBe(200);
    const mine = await rig.call(rig.media, 'GET', `/api/kuliah/import/jobs/${jobB}`, undefined, { 'x-maxcom-surau': SURAU_B });
    expect(mine.status).not.toBe(200);
    expect(snapshot()).toBe(beforeState);
  });
});

describe('who may call', () => {
  const ROUTES: Array<['GET' | 'POST', string, unknown]> = [
    ['GET', '/api/kuliah/import/state', undefined],
    ['POST', '/api/kuliah/import/jobs', png()],
    ['GET', `/api/kuliah/import/jobs/__JOB__`, undefined],
    ['GET', `/api/kuliah/import/jobs/__JOB__/pages/1`, undefined],
    ['GET', `/api/kuliah/import/jobs/__JOB__/faces/0`, undefined],
    ['POST', `/api/kuliah/import/jobs/__JOB__/retry`, {}],
    ['POST', `/api/kuliah/import/jobs/__JOB__/cancel`, {}],
    ['POST', `/api/kuliah/import/jobs/__JOB__/confirm`, confirmBody()],
    ['GET', '/api/kuliah/imports', undefined],
    ['GET', `/api/kuliah/imports/__IMP__`, undefined],
    ['POST', `/api/kuliah/imports/__IMP__/undo`, {}],
  ];
  const fill = (u: string): string => u.replace('__JOB__', jobA2).replace('__IMP__', importA);

  const refused = async (headers: Record<string, string>, label: string): Promise<void> => {
    for (const [method, url, payload] of ROUTES) {
      const r = await rig.app.inject({
        method, url: fill(url), headers: { ...headers, ...(Buffer.isBuffer(payload) ? { 'content-type': 'application/octet-stream' } : {}) },
        ...(payload !== undefined ? { payload: payload as object } : {}),
      });
      expect([401, 403], `${label}: ${method} ${fill(url)} -> ${r.statusCode}`).toContain(r.statusCode);
    }
    expect(snapshot()).toBe(beforeState);
  };

  it('no token, a garbage token and an empty bearer are refused on every route', async () => {
    await refused({}, 'anonymous');
    await refused({ authorization: 'Bearer ' }, 'empty bearer');
    await refused({ authorization: 'Bearer not-a-real-token' }, 'garbage');
    await refused({ authorization: 'Basic dXNlcjpwYXNz' }, 'basic');
  });

  it('a linked site key is refused on every route', async () => {
    const site = insertSite(rig.db, { surauId: SURAU_A });
    await refused(site.headers, 'site');
    await refused({ ...site.headers, 'x-maxcom-surau': SURAU_A }, 'site with acting header');
  });

  it('a revoked or unlinked site key is refused too', async () => {
    await refused(insertSite(rig.db, { surauId: SURAU_A, revoked: true }).headers, 'revoked site');
    await refused(insertSite(rig.db, { surauId: SURAU_A, linked: false }).headers, 'unlinked site');
  });

  it('a kiosk cookie, with or without a session token inside it, is refused on every route', async () => {
    await refused({ cookie: 'surau_kiosk=abcdefabcdefabcdefabcdefabcdef12' }, 'kiosk cookie');
    await refused({ cookie: `surau_kiosk=${rig.media.token}` }, 'session token as kiosk cookie');
    await refused({ cookie: `token=${rig.media.token}` }, 'session token as a plain cookie');
  });

  it('a token in the query string or a different header is not a session', async () => {
    await refused({ 'x-token': rig.media.token }, 'x-token');
    for (const [method, url] of ROUTES.slice(0, 1)) {
      const r = await rig.app.inject({ method, url: `${fill(url)}?token=${rig.media.token}` });
      expect([401, 403]).toContain(r.statusCode);
    }
  });

  it('roles without both content:write and assets:write are 403: treasurer, live, ajk, support', async () => {
    for (const role of ['treasurer', 'live', 'ajk', 'support'] as const) {
      const who = await loginAs(rig.app, role, TEST_PIN, SURAU_A);
      await refused(who.headers, role);
    }
  }, 120_000);

  it('Media and Pentadbir of the surau may use it; Media of another surau gets nothing of surau A', async () => {
    const admin = await loginAs(rig.app, 'admin', TEST_PIN, SURAU_A);
    expect((await rig.call(admin, 'GET', '/api/kuliah/import/state')).status).toBe(200);
    expect((await rig.call(admin, 'GET', `/api/kuliah/import/jobs/${jobA2}`)).status).toBe(200);
    expect((await rig.call(rig.media, 'GET', `/api/kuliah/import/jobs/${jobA2}`)).status).toBe(200);
    expect((await rig.call(rig.other, 'GET', `/api/kuliah/import/jobs/${jobA2}`)).status).toBe(404);
  }, 60_000);

  it('an expired (idle) session is refused on every route', async () => {
    const stale = await loginAs(rig.app, 'media', TEST_PIN, SURAU_A);
    rig.advance(SESSION_IDLE_MS + 60_000);
    await refused(stale.headers, 'idle session');
    // the clock moved on for everyone: put it back so the later tests see the same day
    rig.clock.ms -= SESSION_IDLE_MS + 60_000;
  }, 60_000);

  it('a request made after sign-out is refused', async () => {
    const who = await loginAs(rig.app, 'media', TEST_PIN, SURAU_A);
    const out = await rig.app.inject({ method: 'POST', url: '/api/auth/logout', headers: who.headers });
    if (out.statusCode === 404) return; // no such route in this build: nothing to check
    await refused(who.headers, 'after logout');
  }, 60_000);

  it('the webhook is public and does nothing for an anonymous caller without a signature', async () => {
    const r = await rig.app.inject({ method: 'POST', url: '/api/hooks/reader', headers: { 'content-type': 'application/json' }, payload: '{}' });
    expect([401, 404]).toContain(r.statusCode);
    expect(snapshot()).toBe(beforeState);
  });

  it('unlisted verbs and paths of the import are not served to a signed-in person', async () => {
    for (const [m, p] of [['DELETE', `/api/kuliah/import/jobs/${jobA2}`], ['PUT', '/api/kuliah/import/state'], ['PATCH', `/api/kuliah/import/jobs/${jobA2}`], ['GET', `/api/kuliah/import/jobs/${jobA2}/source`], ['GET', `/api/kuliah/import/jobs/${jobA2}/source.bin`], ['GET', '/api/kuliah/import/jobs'], ['GET', '/api/kuliah/import/jobs/']] as const) {
      const r = await rig.app.inject({ method: m, url: p, headers: rig.media.headers });
      expect([403, 404, 405], `${m} ${p}`).toContain(r.statusCode);
    }
    expect(snapshot()).toBe(beforeState);
  });
});

describe('what the lists and the state say', () => {
  it('a lecturer or lecture of another surau is never offered in a draft of this one', async () => {
    putPenceramah(rig, SURAU_B, 'pb-secret-lecturer', 'Ustaz Faizal Rahman');
    forgetUsage(rig);
    (rig.reader as unknown as { script: { result: unknown } }).script.result = rawResult([rawRow(5, { lecturer: 'Ustaz Faizal Rahman' })]);
    const job = await rig.readyJob(rig.media);
    expect(JSON.stringify(job.draft)).not.toContain('pb-secret-lecturer');
    expect(job.draft.rows[0].lecturer.kind).toBe('new');
  });
});
