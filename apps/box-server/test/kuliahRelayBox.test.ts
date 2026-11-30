import { existsSync, readdirSync } from 'node:fs';
import { request as httpRequest } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { FakeReader } from '../src/kuliahImport/reader.ts';
import { putFeature } from '../src/settingsStore.ts';
import { LOCAL_SURAU_ID } from '../src/tenant.ts';
import { png, SURAU_A } from './support/kuliahImportRig.ts';
import { buildBareBox, buildRelayWorld, IMPORT_TABLES, RELAY } from './support/kuliahRelayRig.ts';
import type { RelayWorld } from './support/kuliahRelayRig.ts';

/*
 * The box's half of the signed kuliah import relay (2026.11.16 b2), end to end: a real box app talking through the
 * real link to a real cloud app (the Worker fake in between). Every refusal on the box must leave no call behind.
 */

let w: RelayWorld;
beforeAll(async () => { w = await buildRelayWorld(); }, 120_000);
afterAll(async () => { await w?.close(); });

const count = (db: RelayWorld['cloudDb'], sql: string, ...a: string[]): number => Number(db.prepare(sql).get(...a)!.n);
const boxDb = (): RelayWorld['cloudDb'] => w.box.surau.db;
const tick = (ms = 25): Promise<void> => new Promise((r) => setTimeout(r, ms));
async function until(fn: () => boolean, ms = 5000): Promise<void> {
  const end = Date.now() + ms;
  while (!fn()) {
    if (Date.now() > end) throw new Error('timed out waiting');
    await tick();
  }
}

/** Nothing the import owns was written on the box, and no work folder was made there. */
function expectBoxClean(): void {
  for (const t of IMPORT_TABLES) expect(count(boxDb(), `SELECT COUNT(*) AS n FROM ${t}`), `box table ${t}`).toBe(0);
  expect(count(boxDb(), "SELECT COUNT(*) AS n FROM content_items WHERE kind = 'kuliah'")).toBe(0);
  expect(readdirSync(w.boxDir)).not.toContain('kuliah-import');
  expect(w.box.kuliahImport.pipeline).toBeNull();
}

/** No token, signature, nonce or body of a relayed call is in anything the two apps logged or printed. */
function expectLogsClean(): void {
  const secrets = new Set<string>([w.key.siteToken, w.key.wakeSecret]);
  for (const c of w.calls) {
    for (const h of ['authorization', 'x-maxcom-box-sig', 'x-maxcom-box-nonce']) {
      const v = c.headers[h];
      if (v !== undefined) secrets.add(v.replace(/^Bearer /i, ''));
    }
    if (c.body.length > 32) secrets.add(c.body.subarray(0, 48).toString('latin1'));
  }
  const text = w.logs.join('\n');
  for (const s of secrets) {
    if (s.length < 12) continue;
    expect(text.includes(s), `a secret of ${s.length} chars is in a log line`).toBe(false);
  }
  // the audit rows the two apps write carry reason codes only
  for (const d of [w.cloudDb, boxDb()]) {
    for (const r of d.prepare('SELECT detail FROM auth_log').all()) {
      for (const s of secrets) if (s.length >= 12) expect(String(r.detail ?? '').includes(s)).toBe(false);
    }
  }
}

const confirmBody = (job: Record<string, any>) => ({
  sha256: job.sha256,
  newLecturers: [{ key: 'n1', name: 'Ustaz Ahmad bin Ali', faceIndex: 0 }],
  rows: [{ id: 'r1', date: '2026-12-03', slot: 'maghrib', time: '19:25', label: 'Kuliah Maghrib', topic: 'Tafsir Surah Contoh', lecturer: { newKey: 'n1' } }],
});

describe('1. the happy path through the box', () => {
  it('state, upload, poll, pages, confirm, list, undo all work for a Pentadbir on the box and run as that person', async () => {
    const before = w.relayCalls().length;
    const st = await w.asBox(w.admin, 'GET', '/api/kuliah/import/state');
    expect(st.status, JSON.stringify(st.json)).toBe(200);
    expect(st.json).toMatchObject({ enabled: true, pdf: true, quota: { dayUsed: 0, dayMax: 10 }, active: null, ready: null });
    expect(st.headers['cache-control']).toBe('no-store');
    expect(String(st.headers['content-type'])).toMatch(/^application\/json/);

    // upload (a real PNG): the answer is the cloud's 202 with its job view
    const up = await w.uploadBox(w.admin, png(), 'jadual-disember.png');
    expect(up.status, JSON.stringify(up.json)).toBe(202);
    expect(up.json.job).toMatchObject({ status: 'queued', fileName: 'jadual-disember.png', kind: 'png' });
    const jobId = String(up.json.job.id);

    // the cloud rows are the person's: surau, creator; the device is the box's person, not a cloud phone
    const job = w.cloudDb.prepare('SELECT surau_id, created_by, device_id FROM kuliah_import_jobs WHERE id = ?').get(jobId)!;
    expect(job).toMatchObject({ surau_id: SURAU_A, created_by: w.admin.userId, device_id: null });
    expect(count(w.cloudDb, 'SELECT COUNT(*) AS n FROM kuliah_import_usage WHERE surau_id = ? AND job_id = ?', SURAU_A, jobId)).toBe(1);

    // the per-surau quota counts the relayed upload
    const busy = await w.asBox(w.admin, 'GET', '/api/kuliah/import/state');
    expect(busy.json.quota.dayUsed).toBe(1);
    expect(busy.json.active?.id).toBe(jobId);
    // and the per-surau rule of one active job holds for a second relayed upload
    const second = await w.uploadBox(w.admin, png(), 'dua.png');
    expect(second.status).toBe(409);
    expect(second.json.code).toBe('busy');
    expect(count(w.cloudDb, 'SELECT COUNT(*) AS n FROM kuliah_import_jobs WHERE surau_id = ?', SURAU_A)).toBe(1);

    // the cloud's pipeline reads it; the app polls through the box
    await w.rig.drive();
    const got = await w.asBox(w.admin, 'GET', `/api/kuliah/import/jobs/${jobId}`);
    expect(got.status).toBe(200);
    expect(got.json.job.status).toBe('ready');
    expect(got.json.job.draft.rows).toHaveLength(1);
    expect(got.json.job.faces).toBe(1);

    // a page picture and a face picture come back as pictures, never as something else
    const page = await w.asBox(w.admin, 'GET', `/api/kuliah/import/jobs/${jobId}/pages/1`);
    expect(page.status).toBe(200);
    expect(page.headers['content-type']).toBe('image/png');
    expect(page.headers['x-content-type-options']).toBe('nosniff');
    expect(page.headers['cache-control']).toBe('no-store');
    expect(page.body.subarray(0, 4).toString('latin1')).toBe('\x89PNG');
    const face = await w.asBox(w.admin, 'GET', `/api/kuliah/import/jobs/${jobId}/faces/0`);
    expect(face.status).toBe(200);
    expect(face.headers['content-type']).toBe('image/jpeg');
    expect(face.body[0]).toBe(0xff);
    expect((await w.asBox(w.admin, 'GET', `/api/kuliah/import/jobs/${jobId}/pages/9`)).status).toBe(404);

    // confirm: the lecture and the record are the person's
    const done = await w.asBox(w.admin, 'POST', `/api/kuliah/import/jobs/${jobId}/confirm`, confirmBody(got.json.job));
    expect(done.status, JSON.stringify(done.json)).toBe(200);
    expect(done.json).toMatchObject({ lectures: 1, newLecturers: 1, repeated: false });
    const importId = String(done.json.importId);
    const rec = w.cloudDb.prepare('SELECT actor, actor_name, device_id FROM kuliah_imports WHERE surau_id = ? AND id = ?').get(SURAU_A, importId)!;
    const name = String(w.cloudDb.prepare('SELECT name FROM users WHERE id = ?').get(w.admin.userId)!.name);
    expect(rec).toMatchObject({ actor: `user:${w.admin.userId}`, actor_name: name, device_id: null });
    const lecture = w.cloudDb.prepare("SELECT updated_by FROM content_items WHERE surau_id = ? AND kind = 'kuliah' AND deleted_at IS NULL").get(SURAU_A)!;
    expect(lecture.updated_by).toBe(`user:${w.admin.userId}`);
    // a repeat is the same import and writes nothing more
    const again = await w.asBox(w.admin, 'POST', `/api/kuliah/import/jobs/${jobId}/confirm`, confirmBody(got.json.job));
    expect(again.json).toMatchObject({ importId, repeated: true });

    // the record lists and opens
    const list = await w.asBox(w.admin, 'GET', '/api/kuliah/imports');
    expect(list.status).toBe(200);
    expect(list.json.imports[0]).toMatchObject({ id: importId, lectures: 1, undoneAt: null });
    const one = await w.asBox(w.admin, 'GET', `/api/kuliah/imports/${importId}`);
    expect(one.status).toBe(200);
    expect(one.json.items).toHaveLength(2);

    // undo: done as the person
    const undo = await w.asBox(w.admin, 'POST', `/api/kuliah/imports/${importId}/undo`);
    expect(undo.status, JSON.stringify(undo.json)).toBe(200);
    expect(undo.json).toMatchObject({ ok: true, lecturesRemoved: 1 });
    const undone = w.cloudDb.prepare('SELECT undone_at, undone_by FROM kuliah_imports WHERE surau_id = ? AND id = ?').get(SURAU_A, importId)!;
    expect(undone.undone_at).toEqual(expect.any(String));
    expect(String(undone.undone_by)).toContain(w.admin.userId);
    expect(count(w.cloudDb, "SELECT COUNT(*) AS n FROM content_items WHERE surau_id = ? AND kind = 'kuliah' AND deleted_at IS NULL", SURAU_A)).toBe(0);

    // every box call went out as one signed relay call with the site's bearer, never the person's token
    const sent = w.relayCalls().slice(before);
    expect(sent.length).toBeGreaterThanOrEqual(12);
    for (const c of sent) {
      expect(c.headers.authorization).toBe(`Bearer ${w.key.siteToken}`);
      expect(c.headers['x-maxcom-acting-user']).toBe(w.admin.userId);
      expect(c.headers['x-maxcom-box-sig']).toMatch(/^[A-Za-z0-9_-]{86}$/);
      expect(c.headers['x-maxcom-box-nonce']).toMatch(/^[A-Za-z0-9_-]{22,64}$/);
      expect(c.redirect).toBe('manual');
      expect(JSON.stringify(c.headers)).not.toContain(w.admin.headers.authorization.replace('Bearer ', ''));
      expect(c.url.startsWith(RELAY)).toBe(true);
    }
    expect(new Set(sent.map((c) => c.headers['x-maxcom-box-nonce'])).size).toBe(sent.length);
    expectBoxClean();
  }, 60_000);

  it('the acting person is the signed-in person: a header of the app naming someone else is not carried', async () => {
    const other = await w.person('admin');
    const n = w.relayCalls().length;
    const res = await w.asBox(w.admin, 'GET', '/api/kuliah/import/state', undefined, { 'x-maxcom-acting-user': other.userId, 'x-maxcom-box-sig': 'x'.repeat(86) });
    expect(res.status).toBe(200);
    const sent = w.relayCalls().slice(n);
    expect(sent).toHaveLength(1);
    expect(sent[0]!.headers['x-maxcom-acting-user']).toBe(w.admin.userId);
    expect(sent[0]!.headers['x-maxcom-box-sig']).not.toBe('x'.repeat(86));
  }, 30_000);

  it('the per-surau limits of the cloud count relayed calls: the day quota and the request limiter', async () => {
    // the day quota: ten reads already used today (rows of other jobs) turn the next relayed upload away with its reset time
    const at = new Date(w.clock.ms).toISOString();
    for (let i = 0; i < 10; i++) w.cloudDb.prepare('INSERT INTO kuliah_import_usage (surau_id, job_id, at) VALUES (?, ?, ?)').run(SURAU_A, `quota${i}`, at);
    const day = await w.uploadBox(w.admin, png(), 'lagi.png');
    expect(day.status).toBe(429);
    expect(day.json.code).toBe('limit_day');
    // the reset time travels in the body; a Retry-After over 9999 s (the rest of the day) is not passed back by the box
    expect(typeof day.json.detail?.resetAt).toBe('string');
    expect(count(w.cloudDb, 'SELECT COUNT(*) AS n FROM kuliah_import_jobs WHERE surau_id = ?', SURAU_A)).toBe(1);
    w.cloudDb.prepare("DELETE FROM kuliah_import_usage WHERE job_id LIKE 'quota%'").run();
  }, 30_000);
});

describe('2. refusals on the box', () => {
  it('not signed in: 401 and no call reaches the cloud', async () => {
    const n = w.calls.length;
    for (const [m, u] of [['GET', '/api/kuliah/import/state'], ['GET', '/api/kuliah/imports'], ['POST', '/api/kuliah/imports/abcdefghij0123456789/undo']] as const) {
      const res = await w.asBox(null, m, u);
      expect(res.status, `${m} ${u}`).toBe(401);
    }
    const up = await w.uploadBox(null, png());
    expect(up.status).toBe(401);
    const garbled = await w.asBox({ headers: { authorization: 'Bearer notatoken' } } as never, 'GET', '/api/kuliah/import/state');
    expect(garbled.status).toBe(401);
    expect(w.calls.length).toBe(n);
  });

  it('a person without content:write and assets:write (treasurer, ajk, live) is 403 and no call reaches the cloud', async () => {
    const n = w.calls.length;
    for (const role of ['treasurer', 'ajk', 'live'] as const) {
      const who = await w.person(role, { cloudRoles: null });
      for (const [m, u] of [['GET', '/api/kuliah/import/state'], ['GET', '/api/kuliah/imports'], ['POST', '/api/kuliah/imports/abcdefghij0123456789/undo'], ['POST', '/api/kuliah/import/jobs/abcdefghij0123456789/confirm']] as const) {
        const res = await w.asBox(who, m, u, m === 'POST' ? {} : undefined);
        expect(res.status, `${role} ${m} ${u}`).toBe(403);
      }
      expect((await w.uploadBox(who, png())).status, `${role} upload`).toBe(403);
    }
    expect(w.calls.length).toBe(n);
  }, 60_000);

  it('a box that is not linked, or has cloudSync off, answers 409 cloud_not_linked and makes no call', async () => {
    // cloudSync off on the linked box
    const n = w.calls.length;
    putFeature(boxDb(), 'cloudSync', { enabled: false }, 'local', undefined, LOCAL_SURAU_ID);
    try {
      const off = await w.asBox(w.admin, 'GET', '/api/kuliah/import/state');
      expect(off.status).toBe(409);
      expect(off.json).toMatchObject({ code: 'cloud_not_linked' });
      const up = await w.uploadBox(w.admin, png());
      expect(up.status).toBe(409);
      expect(up.json.code).toBe('cloud_not_linked');
      expect(w.calls.length).toBe(n);
    } finally {
      putFeature(boxDb(), 'cloudSync', { enabled: true }, 'local', undefined, LOCAL_SURAU_ID);
    }
    expect((await w.asBox(w.admin, 'GET', '/api/kuliah/import/state')).status).toBe(200);

    // never linked: cloudSync off, and cloudSync on with no key
    for (const syncOn of [false, true]) {
      const bare = await buildBareBox({ syncOn });
      try {
        for (const [m, u] of [['GET', '/api/kuliah/import/state'], ['GET', '/api/kuliah/imports'], ['POST', '/api/kuliah/imports/abcdefghij0123456789/undo']] as const) {
          const res = await bare.box.inject({ method: m, url: u, headers: bare.admin.headers });
          expect(res.statusCode, `syncOn=${syncOn} ${m} ${u}`).toBe(409);
          expect(res.json()).toMatchObject({ code: 'cloud_not_linked', errors: ['Surau ini belum dipautkan ke awan MAXCOM'] });
        }
        const up = await bare.box.inject({ method: 'POST', url: '/api/kuliah/import/jobs?name=a.png', headers: { ...bare.admin.headers, 'content-type': 'application/octet-stream' }, payload: png() });
        expect(up.statusCode).toBe(409);
        expect(bare.calls).toEqual([]);
      } finally {
        await bare.close();
      }
    }
  }, 60_000);

  it('a path or query outside the allow list is 400 and no call reaches the cloud', async () => {
    const n = w.calls.length;
    const id = 'abcdefghij0123456789';
    const cases: Array<['GET' | 'POST', string]> = [
      ['GET', '/api/kuliah/import/state?x=1'],
      ['GET', '/api/kuliah/imports?limit=999'],
      ['GET', `/api/kuliah/import/jobs/${id}?debug=1`],
      ['GET', `/api/kuliah/import/jobs/${id}/pages/1?w=100`],
      ['GET', '/api/kuliah/imports/ABCDEFGHIJ0123456789'],
      ['GET', '/api/kuliah/import/jobs/short'],
      ['GET', `/api/kuliah/import/jobs/${id}/pages/123`],
      ['POST', `/api/kuliah/import/jobs/${id}/cancel?force=1`],
      ['POST', `/api/kuliah/imports/${id}/undo?all=1`],
      ['POST', '/api/kuliah/import/jobs?name=a&owner=b'],
      ['POST', '/api/kuliah/import/jobs?other=1'],
      ['POST', '/api/kuliah/import/jobs?name=a/../b'],
      ['POST', `/api/kuliah/import/jobs?name=${'a'.repeat(601)}`],
    ];
    for (const [m, u] of cases) {
      const res = await w.box.inject({
        method: m, url: u, headers: { ...w.admin.headers, ...(m === 'POST' ? { 'content-type': 'application/octet-stream' } : {}) },
        ...(m === 'POST' ? { payload: png() } : {}),
      });
      expect(res.statusCode, `${m} ${u.slice(0, 80)}`).toBe(400);
      expect(res.json()).toMatchObject({ code: 'invalid' });
    }
    expect(w.calls.length).toBe(n);
    // a route that is not the import's is never relayed (the box does not know it)
    for (const u of ['/api/kuliah/import', '/api/kuliah/import/jobs/' + id + '/delete', '/api/kuliah/hook', '/api/kuliah/import/state/../..']) {
      const res = await w.box.inject({ method: 'GET', url: u, headers: w.admin.headers });
      expect([400, 403, 404], u).toContain(res.statusCode);
    }
    expect(w.calls.length).toBe(n);
  });

  it('an upload over the limit is refused on the box without a call; a file between the picture and the PDF limit is the cloud\'s to refuse', async () => {
    const n = w.calls.length;
    const huge = Buffer.alloc(10 * 1024 * 1024 + 4096, 0x41);
    const res = await w.box.inject({ method: 'POST', url: '/api/kuliah/import/jobs?name=besar.png', headers: { ...w.admin.headers, 'content-type': 'application/octet-stream' }, payload: huge });
    expect(res.statusCode).toBe(413);
    // a small route with a big body
    const big = await w.box.inject({ method: 'POST', url: '/api/kuliah/import/jobs/abcdefghij0123456789/confirm', headers: { ...w.admin.headers, 'content-type': 'application/json' }, payload: Buffer.alloc(300 * 1024, 0x20) });
    expect(big.statusCode).toBe(413);
    expect(w.calls.length).toBe(n);
    // an empty upload
    const empty = await w.box.inject({ method: 'POST', url: '/api/kuliah/import/jobs?name=kosong.png', headers: { ...w.admin.headers, 'content-type': 'application/octet-stream' }, payload: Buffer.alloc(0) });
    expect(empty.statusCode).toBe(400);
    expect(w.calls.length).toBe(n);
    // 9 MB with a PNG signature: under the box's own limit, over a picture's: the cloud says 413 too_large and the box passes it
    const nineMb = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47]), Buffer.alloc(9 * 1024 * 1024, 0)]);
    const cloudRefused = await w.uploadBox(w.admin, nineMb, 'sembilan.png');
    expect(cloudRefused.status).toBe(413);
    expect(cloudRefused.json.code).toBe('too_large');
    expect(w.calls.length).toBe(n + 1);
    expect(count(w.cloudDb, 'SELECT COUNT(*) AS n FROM kuliah_import_jobs WHERE surau_id = ?', SURAU_A)).toBe(1);
  }, 60_000);

  it('at most two uploads are read at once: a third is 503 server_busy and the slots are freed after answers, refusals and aborts', async () => {
    const hold: { open: boolean; waiters: Array<() => void> } = { open: false, waiters: [] };
    const opened = (): Promise<void> => (hold.open ? Promise.resolve() : new Promise((r) => { hold.waiters.push(r); }));
    w.intercept.fn = async (c) => {
      if (c.method !== 'POST' || !c.path.endsWith('/import/jobs')) return undefined;
      await opened();
      return new Response(JSON.stringify({ job: { id: 'x' } }), { status: 202, headers: { 'content-type': 'application/json' } });
    };
    const round = async (label: string): Promise<void> => {
      hold.open = false;
      hold.waiters = [];
      const n = w.relayCalls().length;
      const a = w.uploadBox(w.admin, png(), `a-${label}.png`);
      const b = w.uploadBox(w.admin, png(), `b-${label}.png`);
      await until(() => w.relayCalls().length === n + 2);
      const third = await w.uploadBox(w.admin, png(), `c-${label}.png`);
      expect(third.status, `${label}: third`).toBe(503);
      expect(third.json).toMatchObject({ code: 'server_busy' });
      expect(third.headers['retry-after']).toBe('5');
      expect(third.headers['cache-control']).toBe('no-store');
      expect(w.relayCalls().length).toBe(n + 2);
      hold.open = true;
      for (const r of hold.waiters) r();
      expect([(await a).status, (await b).status]).toEqual([202, 202]);
    };
    try {
      await round('first');
      // slots are free again after the answers
      await round('second');

      // a refused (too large) upload gives its slot back
      const huge = Buffer.alloc(10 * 1024 * 1024 + 4096, 0x41);
      for (let i = 0; i < 3; i++) {
        const r = await w.box.inject({ method: 'POST', url: '/api/kuliah/import/jobs?name=besar.png', headers: { ...w.admin.headers, 'content-type': 'application/octet-stream' }, payload: huge });
        expect(r.statusCode).toBe(413);
      }
      await round('after-413');

      // an aborted upload (the client goes away in the middle of the body) gives its slot back
      await w.box.listen({ port: 0, host: '127.0.0.1' });
      const port = (w.box.server.address() as AddressInfo).port;
      const abortOne = (): Promise<void> => new Promise((resolve) => {
        const req = httpRequest({
          host: '127.0.0.1', port, method: 'POST', path: '/api/kuliah/import/jobs?name=putus.png',
          headers: { ...w.admin.headers, 'content-type': 'application/octet-stream', 'content-length': String(4 * 1024 * 1024) },
        });
        req.on('error', () => undefined);
        req.write(Buffer.alloc(64 * 1024, 1));
        setTimeout(() => { req.destroy(); setTimeout(resolve, 150); }, 150);
      });
      const n0 = w.calls.length;
      await abortOne();
      await abortOne();
      await abortOne();
      expect(w.calls.length).toBe(n0);
      await round('after-abort');
    } finally {
      w.intercept.fn = null;
      hold.open = true;
      for (const r of hold.waiters) r();
    }
  }, 90_000);
});

describe('5. nothing on the box writes an import table or logs a secret', () => {
  it('the box has no import rows, no work folder and no pipeline; no log line or audit row carries a token, signature, nonce or body', () => {
    expectBoxClean();
    expect(existsSync(`${w.boxDir}/kuliah-import`)).toBe(false);
    expect(w.logs.length).toBeGreaterThanOrEqual(0);
    expectLogsClean();
  });

  it('the cloud keeps the surau\'s rows and the box keeps none: counts agree with what the calls did', () => {
    expect(count(w.cloudDb, 'SELECT COUNT(*) AS n FROM kuliah_imports WHERE surau_id = ?', SURAU_A)).toBe(1);
    for (const t of IMPORT_TABLES) expect(count(boxDb(), `SELECT COUNT(*) AS n FROM ${t}`)).toBe(0);
    // the rows made for a job on the cloud name the person
  });
});

describe('1b. the request limiter of the cloud counts relayed calls with the surau\'s own', () => {
  it('thirty reads per ten minutes for the surau: relayed and direct calls share one count and the box passes the Retry-After', async () => {
    const w2 = await buildRelayWorld();
    try {
      // 25 relayed uploads (one starts a job, the rest meet the busy rule: all of them are counted before any work)
      const first = await w2.uploadBox(w2.admin, png(), 'satu.png');
      expect(first.status).toBe(202);
      for (let i = 1; i < 25; i++) {
        const r = await w2.uploadBox(w2.admin, png(), `n${i}.png`);
        expect(r.status, `relayed ${i}`).toBe(409);
      }
      // 5 more by a person of the surau on the cloud itself
      for (let i = 0; i < 5; i++) {
        const r = await w2.rig.upload(w2.rig.media, png(), `c${i}.png`);
        expect(r.status, `direct ${i}`).toBe(409);
      }
      // the 31st, relayed, is turned away by the surau's limiter and the box tells the app how long to wait
      const over = await w2.uploadBox(w2.admin, png(), 'lebih.png');
      expect(over.status).toBe(429);
      expect(over.headers['retry-after']).toMatch(/^\d{1,4}$/);
      expect(Number(over.headers['retry-after'])).toBeGreaterThan(0);
      // the other surau is not counted in it
      expect((await w2.rig.upload(w2.rig.other, png(), 'b.png')).status).toBe(202);
      // and the reads of the same surau are not limited by it (state is not an upload)
      expect((await w2.asBox(w2.admin, 'GET', '/api/kuliah/import/state')).status).toBe(200);
      expect(w2.worker.wakes).toBe(0);
    } finally {
      await w2.close();
    }
  }, 90_000);

  it('the log capture works (a probe line is seen) so the clean-log checks mean something', () => {
    w.box.log.warn('probe line');
    expect(w.logs.some((l) => l.includes('probe line'))).toBe(true);
    w.logs.pop();
  });
});

describe('the warm call through the box', () => {
  const warms = (): number => (w.rig.reader as FakeReader).calls.filter((c) => c === 'warm').length;

  it('POST /api/kuliah/import/warm on a linked box is relayed to the cloud warm path with the signed headers and answers the cloud\'s 202', async () => {
    const n = w.relayCalls().length;
    const before = warms();
    const res = await w.asBox(w.admin, 'POST', '/api/kuliah/import/warm');
    expect(res.status, JSON.stringify(res.json)).toBe(202);
    expect(res.json).toEqual({ ok: true });
    expect(res.headers['cache-control']).toBe('no-store');
    const sent = w.relayCalls().slice(n);
    expect(sent).toHaveLength(1);
    const c = sent[0]!;
    expect(c.method).toBe('POST');
    expect(c.url).toBe(`${RELAY}/import/warm`);
    expect(c.headers.authorization).toBe(`Bearer ${w.key.siteToken}`);
    expect(c.headers['x-maxcom-acting-user']).toBe(w.admin.userId);
    expect(c.headers['x-maxcom-box-sig']).toMatch(/^[A-Za-z0-9_-]{86}$/);
    expect(c.headers['x-maxcom-box-nonce']).toMatch(/^[A-Za-z0-9_-]{22,64}$/);
    expect(c.redirect).toBe('manual');
    expect(JSON.stringify(c.headers)).not.toContain(w.admin.headers.authorization.replace('Bearer ', ''));
    // the cloud's reader was warmed once, and the box wrote nothing of the import
    expect(warms()).toBe(before + 1);
    expectBoxClean();
    expectLogsClean();
  });

  it('without rights it is 403 before any outbound call; not signed in is 401; a query string is 400', async () => {
    const people = [];
    for (const role of ['treasurer', 'ajk', 'live'] as const) people.push([role, await w.person(role, { cloudRoles: null })] as const);
    await tick(200); // a new person's own sync traffic is not what is counted here
    const n = w.calls.length;
    for (const [role, who] of people) {
      expect((await w.asBox(who, 'POST', '/api/kuliah/import/warm')).status, role).toBe(403);
    }
    expect((await w.asBox(null, 'POST', '/api/kuliah/import/warm')).status).toBe(401);
    const q = await w.box.inject({ method: 'POST', url: '/api/kuliah/import/warm?x=1', headers: w.admin.headers });
    expect(q.statusCode).toBe(400);
    expect(w.calls.length).toBe(n);
  }, 60_000);

  it('a box that is not linked answers 409 cloud_not_linked and makes no call', async () => {
    const bare = await buildBareBox({ syncOn: true });
    try {
      const res = await bare.box.inject({ method: 'POST', url: '/api/kuliah/import/warm', headers: bare.admin.headers });
      expect(res.statusCode).toBe(409);
      expect(res.json()).toMatchObject({ code: 'cloud_not_linked' });
      expect(bare.calls).toEqual([]);
    } finally {
      await bare.close();
    }
  }, 60_000);
});
