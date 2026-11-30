import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { insertSite } from './support/sites.ts';
import type { TestSite } from './support/sites.ts';
import { generateSyncKeyPair } from '../src/sync/syncKey.ts';
import type { JsonWebKey } from '../src/auth/crypto.ts';
import { png, SURAU_A, SURAU_B } from './support/kuliahImportRig.ts';
import { FakeReader } from '../src/kuliahImport/reader.ts';
import { isRelayPath } from '../src/kuliahImport/relaySign.ts';
import { buildRelayWorld, HDR_NONCE, HDR_SIG, HDR_TS, HDR_USER, RELAY } from './support/kuliahRelayRig.ts';
import type { DirectOpts, RelayWorld } from './support/kuliahRelayRig.ts';

/*
 * The cloud's relay door (/api/sync/kuliah-relay/*), called directly with crafted requests. Every refusal is checked
 * against the database: no job, no usage row, no import record, and (for a forged call) no nonce burned.
 */

let w: RelayWorld;
let siteB: TestSite & { priv: JsonWebKey };
const BOX_B = 'bbbbbbbbbbbbbbbb';

beforeAll(async () => {
  w = await buildRelayWorld();
  const kp = generateSyncKeyPair();
  const s = insertSite(w.cloudDb, { boxId: BOX_B, surauId: SURAU_B });
  w.cloudDb.prepare('UPDATE sites SET public_jwk = ? WHERE box_id = ?').run(JSON.stringify(kp.publicJwk), BOX_B);
  siteB = { ...s, priv: kp.privateJwk };
}, 120_000);
afterAll(async () => { await w?.close(); });

const n = (sql: string, ...a: string[]): number => Number(w.cloudDb.prepare(sql).get(...a)!.n);
/** What a refused call must leave exactly as it was. */
const jobs = (): number => n('SELECT COUNT(*) AS n FROM kuliah_import_jobs');
const usage = (): number => n('SELECT COUNT(*) AS n FROM kuliah_import_usage');
const imports = (): number => n('SELECT COUNT(*) AS n FROM kuliah_imports');
const nonces = (): number => n('SELECT COUNT(*) AS n FROM sync_nonces');
const mark = (): string => JSON.stringify([jobs(), usage(), imports(), nonces()]);
const marks = (): string => JSON.stringify([jobs(), usage(), imports()]);

const admin = (): string => w.admin.userId;
const asA = (o: Partial<DirectOpts> & { sub: string }) => w.direct({ userId: admin(), ...o });
const asB = (o: Partial<DirectOpts> & { sub: string; userId: string }) =>
  w.direct({ token: siteB.token, signWith: siteB.priv, signBoxId: BOX_B, ...o });
const upload = (o: Partial<DirectOpts> = {}) => asA({ method: 'POST', sub: '/import/jobs?name=jadual.png', body: png(), ...o });
const ID = 'abcdefghij0123456789';

async function readyJobOfA(): Promise<Record<string, any>> {
  const up = await upload();
  expect(up.status, JSON.stringify(up.json)).toBe(202);
  await w.rig.drive();
  const got = await asA({ sub: `/import/jobs/${up.json.job.id}` });
  expect(got.json.job.status).toBe('ready');
  return got.json.job;
}
async function cancelJobOfA(id: string): Promise<void> {
  const r = await asA({ method: 'POST', sub: `/import/jobs/${id}/cancel` });
  expect(r.status, JSON.stringify(r.json)).toBe(200);
}

describe('3. a person\'s session and anonymous callers do not get in', () => {
  it('a person\'s own session on the relay door is 404 (as an unknown route), even with a valid relay signature', async () => {
    const m = mark();
    for (const session of [w.rig.media, w.rig.other, w.rig.treasurer]) {
      const st = await w.direct({ sub: '/import/state', userId: session.userId, session });
      expect(st.status, 'state').toBe(404);
      const up = await w.direct({ method: 'POST', sub: '/import/jobs?name=a.png', userId: session.userId, session, body: png() });
      expect(up.status, 'upload').toBe(404);
      const list = await w.direct({ sub: '/imports', userId: session.userId, session });
      expect(list.status, 'list').toBe(404);
    }
    // the person's session with the box's site bearer added on top is still a person's session
    expect(mark()).toBe(m);
  });

  it('no bearer is 401; a bearer that is no session and no site is 401', async () => {
    const m = mark();
    expect((await asA({ sub: '/import/state', token: null })).status).toBe(401);
    expect((await asA({ sub: '/import/state', token: 'notarealtoken-notarealtoken-notarealtoken' })).status).toBe(401);
    expect((await asA({ method: 'POST', sub: '/import/jobs?name=a.png', body: png(), token: null })).status).toBe(401);
    expect(mark()).toBe(m);
  });
});

describe('3. the signature', () => {
  it('a site bearer with no, partial or garbled signature headers is 403', async () => {
    const m = mark();
    const cases: Array<[string, Record<string, string | undefined>]> = [
      ['no signature headers at all', { [HDR_TS]: undefined, [HDR_NONCE]: undefined, [HDR_SIG]: undefined, [HDR_USER]: undefined }],
      ['no signature', { [HDR_SIG]: undefined }],
      ['no time', { [HDR_TS]: undefined }],
      ['no nonce', { [HDR_NONCE]: undefined }],
      ['no acting person', { [HDR_USER]: undefined }],
      ['short signature', { [HDR_SIG]: 'abc' }],
      ['signature with a bad character', { [HDR_SIG]: `${'A'.repeat(85)}!` }],
      ['86 characters that are not a signature', { [HDR_SIG]: 'A'.repeat(86) }],
      ['very long signature', { [HDR_SIG]: 'A'.repeat(5000) }],
      ['time not in the ISO form', { [HDR_TS]: '2026-11-27 04:00:00' }],
      ['time with an offset', { [HDR_TS]: '2026-11-27T04:00:00+08:00' }],
      ['short nonce', { [HDR_NONCE]: 'abc' }],
      ['nonce with a bad character', { [HDR_NONCE]: `${'a'.repeat(30)}|x` }],
      ['acting person with a separator in it', { [HDR_USER]: `${admin()}|x` }],
      ['acting person too long', { [HDR_USER]: 'a'.repeat(101) }],
      ['acting person empty', { [HDR_USER]: '' }],
    ];
    for (const [label, headers] of cases) {
      const r = await asA({ sub: '/import/state', headers });
      expect(r.status, label).toBe(403);
    }
    // the same on a write
    const up = await upload({ headers: { [HDR_SIG]: undefined } });
    expect(up.status).toBe(403);
    expect(mark()).toBe(m);
  });

  it('a signature by another key is 403 and burns no nonce', async () => {
    const m = mark();
    const stranger = generateSyncKeyPair().privateJwk;
    const nonce = 'strangerstrangerstranger01';
    const r = await asA({ sub: '/import/state', signWith: stranger, nonce });
    expect(r.status).toBe(403);
    const up = await upload({ signWith: stranger });
    expect(up.status).toBe(403);
    expect(mark()).toBe(m);
    // the real box's call with that nonce still goes through
    expect((await asA({ sub: '/import/state', nonce })).status).toBe(200);
  });

  it('a valid signature does not cover another path, query, method, person, body or box: 403, nothing done, nonce not burned', async () => {
    const m = mark();
    const other = await w.person('admin');
    const forged: Array<[string, Partial<DirectOpts> & { sub: string }]> = [
      ['path', { sub: '/import/state', signPath: `${RELAY}/imports` }],
      ['path of a job', { sub: `/import/jobs/${ID}`, signPath: `${RELAY}/import/jobs/${ID.replace('a', 'b')}` }],
      ['query', { method: 'POST', sub: '/import/jobs?name=a.png', body: png(), signPath: `${RELAY}/import/jobs?name=b.png` }],
      ['query dropped', { method: 'POST', sub: '/import/jobs?name=a.png', body: png(), signPath: `${RELAY}/import/jobs` }],
      ['method', { method: 'POST', sub: `/import/jobs/${ID}/cancel`, signMethod: 'GET' }],
      ['method the other way', { sub: '/import/state', signMethod: 'POST' }],
      ['person', { sub: '/import/state', signUserId: other.userId }],
      ['person on a write', { method: 'POST', sub: '/import/jobs?name=a.png', body: png(), signUserId: other.userId }],
      ['body', { method: 'POST', sub: '/import/jobs?name=a.png', body: png(), signBody: png(201, 300) }],
      ['body emptied', { method: 'POST', sub: `/import/jobs/${ID}/confirm`, body: Buffer.from('{"sha256":"x"}'), signBody: Buffer.alloc(0) }],
      ['box id', { sub: '/import/state', signBoxId: 'ffffffffffffffff' }],
    ];
    let i = 0;
    for (const [label, o] of forged) {
      const nonce = `forgedforgedforgedforged${String(i++).padStart(2, '0')}`;
      const r = await asA({ ...o, nonce });
      expect(r.status, label).toBe(403);
      expect(mark(), label).toBe(m);
    }
    // none of those nonces was burned: each is still good for the real call
    expect((await asA({ sub: '/import/state', nonce: 'forgedforgedforgedforged00' })).status).toBe(200);
  });

  it('the signed time must be within 10 minutes of the cloud\'s clock, either side', async () => {
    const at = (min: number): Date => new Date(w.clock.ms + min * 60_000);
    for (const min of [-30, -11, 11, 30, 24 * 60]) {
      const r = await asA({ sub: '/import/state', at: at(min) });
      expect(r.status, `${min} min`).toBe(403);
    }
    for (const min of [-9, -1, 0, 1, 9]) {
      const r = await asA({ sub: '/import/state', at: at(min) });
      expect(r.status, `${min} min`).toBe(200);
    }
  });

  it('the same nonce twice is 409 replay, whatever the second call is, and does nothing', async () => {
    const nonce = 'replayreplayreplayreplay1';
    const first = await upload({ nonce });
    expect(first.status, JSON.stringify(first.json)).toBe(202);
    const m = marks();
    const second = await upload({ nonce });
    expect([second.status, second.json.code]).toEqual([409, 'replay']);
    // the nonce is the box's: another call with it is a replay too
    const third = await asA({ sub: '/import/state', nonce });
    expect([third.status, third.json.code]).toEqual([409, 'replay']);
    expect(marks()).toBe(m);
    // a nonce stays spent
    expect(n("SELECT COUNT(*) AS n FROM sync_nonces WHERE box_id = ? AND nonce = ?", w.boxId, `r:${nonce}`)).toBe(1);
    await cancelJobOfA(String(first.json.job.id));
  });

  it('a path outside the allow list is refused even with a valid signature', async () => {
    const m = mark();
    for (const sub of [
      '/import/state?x=1', '/import/jobs?name=a&b=c', '/import/jobs?other=1', `/import/jobs?name=${'a'.repeat(601)}`, '/imports?all=1',
      `/import/jobs/${ID}?x=1`, `/import/jobs/${ID}/pages/123`, `/imports/${ID}/undo?x=1`,
    ]) {
      const method = sub.includes('/import/jobs?') ? 'POST' : 'GET';
      const r = await asA({ method, sub, ...(method === 'POST' ? { body: png() } : {}) });
      expect([403, 404], sub.slice(0, 60)).toContain(r.status);
    }
    expect(marks()).toBe(JSON.stringify(JSON.parse(m).slice(0, 3)));
  });

  it('a body is read as JSON only after the signature and the person were checked', async () => {
    const m = marks();
    const garbage = Buffer.from('{not json');
    // forged: 403, never the 400 that would show the body was parsed first
    const forged = await asA({ method: 'POST', sub: `/import/jobs/${ID}/confirm`, body: garbage, signWith: generateSyncKeyPair().privateJwk });
    expect(forged.status).toBe(403);
    // a person who may not act: 403
    const stranger = await asA({ method: 'POST', sub: `/import/jobs/${ID}/confirm`, body: garbage, userId: w.rig.other.userId });
    expect(stranger.status).toBe(403);
    // signed and allowed: the garbage is the person's own mistake
    const bad = await asA({ method: 'POST', sub: `/import/jobs/${ID}/confirm`, body: garbage });
    expect(bad.status).toBe(400);
    expect(marks()).toBe(m);
  });
});

describe('3. who the acting person may be', () => {
  it('a person of ANOTHER surau (they exist, with valid roles) is 403; so is an unknown person', async () => {
    const m = mark();
    expect(w.rig.other.roles).toContain('media');
    for (const userId of [w.rig.other.userId, '00000000-0000-4000-8000-000000000000', 'nobody']) {
      const r = await asA({ sub: '/import/state', userId });
      expect(r.status, userId).toBe(403);
      const up = await upload({ userId });
      expect(up.status, `upload ${userId}`).toBe(403);
    }
    // and the other way: a site of surau B cannot act as a person of surau A
    expect((await asB({ sub: '/import/state', userId: admin() })).status).toBe(403);
    expect((await asB({ sub: '/import/state', userId: w.rig.media.userId })).status).toBe(403);
    expect(marks()).toBe(JSON.stringify(JSON.parse(m).slice(0, 3)));
    // B's own person works from B's site
    expect((await asB({ sub: '/import/state', userId: w.rig.other.userId })).status).toBe(200);
  });

  it('an inactive or deleted person is 403, and the change is felt at the next call', async () => {
    const p = await w.person('admin');
    expect((await asA({ sub: '/import/state', userId: p.userId })).status).toBe(200);
    w.cloudDb.prepare('UPDATE users SET active = 0 WHERE id = ?').run(p.userId);
    const m = mark();
    expect((await asA({ sub: '/import/state', userId: p.userId })).status).toBe(403);
    expect((await upload({ userId: p.userId })).status).toBe(403);
    // deleted (the way the people routes delete: inactive plus a deletion stamp)
    w.cloudDb.prepare("UPDATE users SET active = 0, deleted_at = '2026-11-27T00:00:00.000Z' WHERE id = ?").run(p.userId);
    expect((await asA({ sub: '/import/state', userId: p.userId })).status).toBe(403);
    expect(marks()).toBe(JSON.stringify(JSON.parse(m).slice(0, 3)));
    const q = await w.person('admin', { cloudActive: false });
    expect((await asA({ sub: '/import/state', userId: q.userId })).status).toBe(403);
  }, 30_000);

  it('the cloud\'s own roles of the person decide: no role, treasurer, ajk, live, or only an ops role is 403', async () => {
    const m = mark();
    const cases: Array<[string, string[]]> = [
      ['no roles', []],
      ['treasurer', ['treasurer']],
      ['ajk', ['ajk']],
      ['live', ['live']],
      ['superadmin only (an ops role never counts)', ['superadmin']],
      ['support only', ['support']],
      ['superadmin and treasurer', ['superadmin', 'treasurer']],
    ];
    for (const [label, cloudRoles] of cases) {
      const p = await w.person('admin', { cloudRoles });
      const r = await asA({ sub: '/import/state', userId: p.userId });
      expect(r.status, label).toBe(403);
      expect((await upload({ userId: p.userId })).status, `${label} upload`).toBe(403);
    }
    // a Pentadbir on the box who is only a treasurer in the cloud's copy is a treasurer
    expect(marks()).toBe(JSON.stringify(JSON.parse(m).slice(0, 3)));
    for (const [label, cloudRoles] of [['media', ['media']], ['admin', ['admin']], ['admin with an ops role on top', ['admin', 'superadmin']]] as Array<[string, string[]]>) {
      const p = await w.person('admin', { cloudRoles });
      expect((await asA({ sub: '/import/state', userId: p.userId })).status, label).toBe(200);
    }
  }, 120_000);

  // DEFECT (src/kuliahImport/routes.ts:164): relayCheck keeps any string that is not an ops role, where the people code
  // (auth/users.ts:203) keeps only real roles. can() then reads PERMISSIONS[role].includes on an unknown name and throws, so
  // the call is a 500 instead of a 403 (nothing is written, but a Pentadbir whose roles hold one stale name cannot relay).
  it('a role name the cloud does not know is ignored like a person\'s own session ignores it: 403 alone, 200 beside a real role', async () => {
    const stale = await w.person('admin', { cloudRoles: ['content:write', 'assets:write'] });
    expect((await asA({ sub: '/import/state', userId: stale.userId })).status).toBe(403);
    const mixed = await w.person('admin', { cloudRoles: ['bogus', 'admin'] });
    expect((await asA({ sub: '/import/state', userId: mixed.userId })).status).toBe(200);
  }, 30_000);

  it('a person whose roles in the cloud\'s copy are damaged is 403, not an error', async () => {
    const p = await w.person('admin');
    w.cloudDb.prepare("UPDATE users SET roles_json = 'not json' WHERE id = ?").run(p.userId);
    expect((await asA({ sub: '/import/state', userId: p.userId })).status).toBe(403);
    w.cloudDb.prepare("UPDATE users SET roles_json = '{\"a\":1}' WHERE id = ?").run(p.userId);
    expect((await asA({ sub: '/import/state', userId: p.userId })).status).toBe(403);
  }, 30_000);
});

describe('3. one surau\'s jobs are not another\'s', () => {
  it('a site of another surau sees and touches nothing of this surau\'s jobs and records (404), whoever it acts as', async () => {
    const job = await readyJobOfA();
    const id = String(job.id);
    const body = (): Buffer => Buffer.from(JSON.stringify({ sha256: job.sha256, newLecturers: [{ key: 'n1', name: 'Ustaz Ahmad bin Ali', faceIndex: 0 }], rows: [{ id: 'r1', date: '2026-12-03', slot: 'maghrib', time: '19:25', label: 'Kuliah Maghrib', topic: 'T', lecturer: { newKey: 'n1' } }] }));
    const conf = await asA({ method: 'POST', sub: `/import/jobs/${id}/confirm`, body: body() });
    expect(conf.status, JSON.stringify(conf.json)).toBe(200);
    const importId = String(conf.json.importId);
    const bUser = w.rig.other.userId;
    const before = JSON.stringify([
      w.cloudDb.prepare('SELECT * FROM kuliah_import_jobs WHERE surau_id = ? ORDER BY id').all(SURAU_A),
      w.cloudDb.prepare('SELECT * FROM kuliah_imports WHERE surau_id = ? ORDER BY id').all(SURAU_A),
      w.cloudDb.prepare("SELECT id, deleted_at FROM content_items WHERE surau_id = ? AND kind = 'kuliah' ORDER BY id").all(SURAU_A),
    ]);
    const tries: Array<[string, 'GET' | 'POST', string]> = [
      ['job', 'GET', `/import/jobs/${id}`],
      ['page', 'GET', `/import/jobs/${id}/pages/1`],
      ['face', 'GET', `/import/jobs/${id}/faces/0`],
      ['retry', 'POST', `/import/jobs/${id}/retry`],
      ['cancel', 'POST', `/import/jobs/${id}/cancel`],
      ['confirm', 'POST', `/import/jobs/${id}/confirm`],
      ['record', 'GET', `/imports/${importId}`],
      ['undo', 'POST', `/imports/${importId}/undo`],
    ];
    for (const [label, method, sub] of tries) {
      const r = await asB({ method, sub, userId: bUser, ...(label === 'confirm' ? { body: body() } : {}) });
      expect(r.status, label).toBe(404);
    }
    // the lists and the state of B show nothing of A
    const list = await asB({ sub: '/imports', userId: bUser });
    expect(list.status).toBe(200);
    expect(list.json.imports).toEqual([]);
    const st = await asB({ sub: '/import/state', userId: bUser });
    expect(st.json.active).toBeNull();
    expect(st.json.ready).toBeNull();
    // B's relayed upload is B's own job, in B
    const upB = await asB({ method: 'POST', sub: '/import/jobs?name=b.png', userId: bUser, body: png() });
    expect(upB.status, JSON.stringify(upB.json)).toBe(202);
    expect(n('SELECT COUNT(*) AS n FROM kuliah_import_jobs WHERE surau_id = ? AND id = ?', SURAU_B, String(upB.json.job.id))).toBe(1);
    expect(n('SELECT COUNT(*) AS n FROM kuliah_import_jobs WHERE surau_id = ? AND id = ?', SURAU_A, String(upB.json.job.id))).toBe(0);
    expect(JSON.stringify([
      w.cloudDb.prepare('SELECT * FROM kuliah_import_jobs WHERE surau_id = ? ORDER BY id').all(SURAU_A),
      w.cloudDb.prepare('SELECT * FROM kuliah_imports WHERE surau_id = ? ORDER BY id').all(SURAU_A),
      w.cloudDb.prepare("SELECT id, deleted_at FROM content_items WHERE surau_id = ? AND kind = 'kuliah' ORDER BY id").all(SURAU_A),
    ])).toBe(before);
    // A can still undo its own
    const undo = await asA({ method: 'POST', sub: `/imports/${importId}/undo` });
    expect(undo.status).toBe(200);
    await asB({ method: 'POST', sub: `/import/jobs/${upB.json.job.id}/cancel`, userId: bUser });
  }, 60_000);
});

describe('3. a site that is not good any more, and a surau that is not open', () => {
  const stateOf = () => asA({ sub: '/import/state' });

  it('a revoked site, an unlinked site, and a site with no stored key are refused, and nothing is done', async () => {
    const m = marks();
    try {
      w.cloudDb.prepare("UPDATE sites SET revoked_at = '2026-11-26T00:00:00.000Z' WHERE box_id = ?").run(w.boxId);
      for (const r of [await stateOf(), await upload()]) expect([401, 403]).toContain(r.status);
      w.cloudDb.prepare('UPDATE sites SET revoked_at = NULL WHERE box_id = ?').run(w.boxId);
      expect((await stateOf()).status).toBe(200);

      w.cloudDb.prepare('UPDATE sites SET linked_at = NULL WHERE box_id = ?').run(w.boxId);
      for (const r of [await stateOf(), await upload()]) expect([401, 403]).toContain(r.status);
      w.cloudDb.prepare("UPDATE sites SET linked_at = '2026-11-05T00:00:00.000Z' WHERE box_id = ?").run(w.boxId);
      expect((await stateOf()).status).toBe(200);

      const jwk = String(w.cloudDb.prepare('SELECT public_jwk FROM sites WHERE box_id = ?').get(w.boxId)!.public_jwk);
      w.cloudDb.prepare('UPDATE sites SET public_jwk = NULL WHERE box_id = ?').run(w.boxId);
      const noKey = await stateOf();
      expect(noKey.status).toBe(403);
      w.cloudDb.prepare('UPDATE sites SET public_jwk = ? WHERE box_id = ?').run(jwk, w.boxId);
      expect((await stateOf()).status).toBe(200);
    } finally {
      w.cloudDb.prepare("UPDATE sites SET revoked_at = NULL, linked_at = COALESCE(linked_at, '2026-11-05T00:00:00.000Z') WHERE box_id = ?").run(w.boxId);
    }
    expect(marks()).toBe(m);
  });

  it('a site\'s bearer token with the wrong key pair of another site is refused (the key is the site\'s own, not any site\'s)', async () => {
    const m = marks();
    // surau B's key signing a call made with surau A's bearer
    const r = await asA({ sub: '/import/state', signWith: siteB.priv });
    expect(r.status).toBe(403);
    // surau A's key signing a call made with B's bearer
    const r2 = await w.direct({ token: siteB.token, signBoxId: BOX_B, userId: w.rig.other.userId, sub: '/import/state' });
    expect(r2.status).toBe(403);
    expect(marks()).toBe(m);
  });

  it('a suspended surau is shut out: 403 surau_suspended on reads and writes', async () => {
    const m = marks();
    w.cloudDb.prepare("UPDATE suraus SET suspended_at = '2026-11-26T00:00:00.000Z' WHERE id = ?").run(SURAU_A);
    try {
      const read = await stateOf();
      expect([read.status, read.json.code]).toEqual([403, 'surau_suspended']);
      const write = await upload();
      expect([write.status, write.json.code]).toEqual([403, 'surau_suspended']);
      expect((await asA({ method: 'POST', sub: `/imports/${ID}/undo` })).status).toBe(403);
    } finally {
      w.cloudDb.prepare('UPDATE suraus SET suspended_at = NULL WHERE id = ?').run(SURAU_A);
    }
    expect((await stateOf()).status).toBe(200);
    expect(marks()).toBe(m);
  });

  it('a sleeping surau refuses writes (409 surau_asleep) and still answers reads', async () => {
    const m = marks();
    w.cloudDb.prepare("UPDATE suraus SET asleep_at = '2026-11-26T00:00:00.000Z' WHERE id = ?").run(SURAU_A);
    try {
      const write = await upload();
      expect([write.status, write.json.code]).toEqual([409, 'surau_asleep']);
      for (const sub of [`/import/jobs/${ID}/cancel`, `/import/jobs/${ID}/retry`, `/import/jobs/${ID}/confirm`, `/imports/${ID}/undo`]) {
        const r = await asA({ method: 'POST', sub });
        expect([r.status, r.json.code], sub).toEqual([409, 'surau_asleep']);
      }
      expect((await stateOf()).status).toBe(200);
      expect((await asA({ sub: '/imports' })).status).toBe(200);
    } finally {
      w.cloudDb.prepare('UPDATE suraus SET asleep_at = NULL WHERE id = ?').run(SURAU_A);
    }
    expect(marks()).toBe(m);
  });
});

describe('the warm call through the relay door', () => {
  const warms = (): number => (w.rig.reader as FakeReader).calls.filter((c) => c === 'warm').length;
  const warm = (o: Partial<DirectOpts> = {}) => asA({ method: 'POST', sub: '/import/warm', ...o });

  it('a correctly signed warm from the linked box for a qualifying person reaches the handler: 202, the reader is warmed, nothing is written', async () => {
    const m = marks();
    const before = warms();
    const r = await warm();
    expect(r.status, JSON.stringify(r.json)).toBe(202);
    expect(r.json).toEqual({ ok: true });
    expect(r.headers['cache-control']).toBe('no-store');
    expect(warms()).toBe(before + 1);
    expect(marks()).toBe(m);
  });

  it('a signature by another key, a signature over another path or method, and another person\'s signature are 403 and warm nothing', async () => {
    const before = warms();
    const other = await w.person('admin');
    const stranger = generateSyncKeyPair().privateJwk;
    const cases: Array<[string, Partial<DirectOpts>]> = [
      ['other key', { signWith: stranger }],
      ['other path', { signPath: `${RELAY}/import/state` }],
      ['other method', { signMethod: 'GET' }],
      ['other person', { signUserId: other.userId }],
      ['no signature', { headers: { [HDR_SIG]: undefined } }],
      ['no bearer', { token: null }],
    ];
    for (const [label, o] of cases) {
      const r = await warm(o);
      expect([401, 403], label).toContain(r.status);
    }
    expect(warms()).toBe(before);
  });

  it('a person without content:write and assets:write is 403 and warms nothing', async () => {
    const before = warms();
    for (const role of ['treasurer', 'ajk', 'live'] as const) {
      const who = await w.person(role);
      const r = await warm({ userId: who.userId });
      expect(r.status, role).toBe(403);
    }
    // a person the cloud does not know
    expect((await warm({ userId: 'nosuchperson01' })).status).toBe(403);
    expect(warms()).toBe(before);
  });

  it('a query string on the warm path is refused as for the other relayed routes, even when it is signed', async () => {
    const before = warms();
    const r = await warm({ sub: '/import/warm?x=1' });
    expect(r.status).toBe(403);
    const other = await warm({ sub: '/import/warmer' });
    expect([403, 404]).toContain(other.status);
    expect(warms()).toBe(before);
  });

  it('a person\'s own session on the warm relay door is 404, and the box of another surau acts only for its own people', async () => {
    const before = warms();
    const r = await w.direct({ method: 'POST', sub: '/import/warm', userId: w.rig.media.userId, session: w.rig.media });
    expect(r.status).toBe(404);
    // surau B's box naming a person of surau A
    const cross = await asB({ method: 'POST', sub: '/import/warm', userId: admin() });
    expect(cross.status).toBe(403);
    expect(warms()).toBe(before);
  });

  it('a replayed nonce is refused', async () => {
    const nonce = 'warmwarmwarmwarmwarm0001';
    expect((await warm({ nonce })).status).toBe(202);
    const before = warms();
    const again = await warm({ nonce, at: new Date(w.clock.ms) });
    expect(again.status).toBe(409);
    expect(warms()).toBe(before);
  });
});

describe('isRelayPath and the warm path', () => {
  it('accepts the warm path and nothing near it', () => {
    expect(isRelayPath(`${RELAY}/import/warm`)).toBe(true);
    for (const bad of [`${RELAY}/import/warm?x=1`, `${RELAY}/import/warm?`, `${RELAY}/import/warmer`, `${RELAY}/import/warm/`, `${RELAY}/import/warm/x`, `${RELAY}/import/Warm`, `${RELAY}/warm`, `${RELAY}/import//warm`]) {
      expect(isRelayPath(bad), bad).toBe(false);
    }
    // the others are as they were
    expect(isRelayPath(`${RELAY}/import/state`)).toBe(true);
    expect(isRelayPath(`${RELAY}/import/state?x=1`)).toBe(false);
  });
});
