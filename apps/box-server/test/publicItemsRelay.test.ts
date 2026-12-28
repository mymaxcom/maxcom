import { randomBytes } from 'node:crypto';
import { request } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { ROUTE_PERMISSIONS } from '../src/auth/authz.ts';
import { hashPin, pinPepperOf } from '../src/auth/crypto.ts';
import type { JsonWebKey } from '../src/auth/crypto.ts';
import { putItem } from '../src/content/store.ts';
import { signRelay } from '../src/kuliahImport/relaySign.ts';
import { isPublicRelayPath, PUBLIC_RELAY_PREFIX } from '../src/publicItems/relayPaths.ts';
import { putFeature } from '../src/settingsStore.ts';
import { generateSyncKeyPair } from '../src/sync/syncKey.ts';
import { setOutboxOn } from '../src/sync/workerOutbox.ts';
import { LOCAL_SURAU_ID } from '../src/tenant.ts';
import { TEST_PIN } from './authHelpers.ts';
import type { Login } from './authHelpers.ts';
import { SURAU_A, SURAU_B } from './support/kuliahImportRig.ts';
import { buildBareBox, buildRelayWorld, HDR_SIG } from './support/kuliahRelayRig.ts';
import type { RelayWorld, WireCall } from './support/kuliahRelayRig.ts';

/*
 * "Laman web surau" through the box: a web page of the box (an iPad) may not call the cloud itself, so the box carries
 * its calls there, signed. A real box app and a real cloud app, the Worker fake in between.
 */

type Method = 'GET' | 'POST' | 'PUT';
const ROUTES: Array<[Method, string]> = [
  ['GET', '/api/public-items'],
  ['POST', '/api/public-items/solat-bulan/enable'],
  ['POST', '/api/public-items/solat-bulan/disable'],
  ['POST', '/api/public-items/solat-bulan/rotate'],
  ['PUT', '/api/public-items/solat-bulan/sites'],
  ['GET', '/api/public-posts'],
  ['PUT', '/api/public-posts/pengumuman/n1'],
];

let w: RelayWorld;
beforeAll(async () => {
  w = await buildRelayWorld();
  setOutboxOn(w.cloudDb, true);
  for (const id of ['n1', 'n2']) {
    putItem(w.cloudDb, 'pengumuman', { id, title: 'Gotong-royong', body: 'Sabtu ini', from: '2026-11-01', to: '2026-12-31', priority: 1 }, 'test', undefined, SURAU_A);
  }
}, 120_000);
afterAll(async () => { await w?.close(); });
afterEach(() => { w.intercept.fn = null; });

const sent = (): WireCall[] => w.calls.filter((c) => c.path.startsWith(PUBLIC_RELAY_PREFIX));
async function asBox(who: Login | null, method: Method, url: string, payload?: object, headers: Record<string, string> = {}) {
  const res = await w.box.inject({
    method, url, headers: { ...(who === null ? {} : who.headers), ...headers }, ...(who === null ? { remoteAddress: '10.168.1.77' } : {}),
    ...(payload === undefined ? {} : { payload }),
  });
  return { status: res.statusCode, json: res.json() as Record<string, any>, headers: res.headers };
}
const bodyFor = (method: Method): object | undefined => (method === 'GET' ? undefined : { pin: TEST_PIN, sites: [], show: true });

interface Direct { method?: Method; sub: string; userId?: string; body?: object; nonce?: string; signWith?: JsonWebKey; sign?: Partial<{ method: string; path: string; userId: string; body: Buffer }>; at?: Date; session?: Login; headers?: Record<string, string> }
/** One signed call straight to the cloud, as the box would send it. */
async function direct(o: Direct) {
  const method = o.method ?? 'GET';
  const path = `${PUBLIC_RELAY_PREFIX}${o.sub}`;
  const body = o.body === undefined ? Buffer.alloc(0) : Buffer.from(JSON.stringify(o.body));
  const userId = o.userId ?? w.admin.userId;
  const res = await w.cloud.inject({
    method, url: path, remoteAddress: '203.0.113.9',
    headers: {
      ...signRelay(o.signWith ?? w.key.privateJwk, { method, path, boxId: w.boxId, userId, body, now: o.at ?? new Date(w.clock.ms), nonce: o.nonce ?? randomBytes(24).toString('base64url'), ...o.sign }),
      'x-maxcom-acting-user': userId,
      ...(o.session === undefined ? { authorization: `Bearer ${w.key.siteToken}` } : o.session.headers),
      ...(method === 'GET' ? {} : { 'content-type': 'application/octet-stream' }),
      ...o.headers,
    },
    ...(method === 'GET' ? {} : { payload: body }),
  });
  return { status: res.statusCode, json: res.json() as Record<string, any> };
}
const isOn = (item: string): boolean =>
  typeof w.cloudDb.prepare('SELECT code_hash FROM public_items WHERE surau_id = ? AND item = ?').get(SURAU_A, item)?.code_hash === 'string';
const isMarked = (id: string): boolean =>
  w.cloudDb.prepare("SELECT 1 AS x FROM public_posts WHERE surau_id = ? AND kind = 'pengumuman' AND item_id = ?").get(SURAU_A, id) !== undefined;

describe('the box carries the website pages', () => {
  it('each route, as the signed-in person, with the box key and never the person\'s token', async () => {
    const n = sent().length;
    const list = await asBox(w.admin, 'GET', '/api/public-items');
    expect(list.status, JSON.stringify(list.json)).toBe(200);
    expect(list.json.items).toHaveLength(6);
    const on = await asBox(w.admin, 'POST', '/api/public-items/solat-bulan/enable', {});
    expect(on.json).toMatchObject({ item: 'solat-bulan', on: true });
    expect(isOn('solat-bulan')).toBe(true);
    const fresh = await asBox(w.admin, 'POST', '/api/public-items/solat-bulan/rotate', {});
    expect(fresh.json.api).not.toBe(on.json.api);
    const sites = await asBox(w.admin, 'PUT', '/api/public-items/solat-bulan/sites', { sites: ['https://Surau.example/'] });
    expect(sites.json.sites).toEqual(['https://surau.example']);
    expect((await asBox(w.admin, 'POST', '/api/public-items/solat-bulan/disable', {})).json.on).toBe(false);
    expect((await asBox(w.admin, 'PUT', '/api/public-posts/pengumuman/n1', { show: true })).json).toMatchObject({ kind: 'pengumuman', id: 'n1', show: true });
    expect((await asBox(w.admin, 'GET', '/api/public-posts')).json).toMatchObject({ posts: [{ kind: 'pengumuman', id: 'n1' }], asleep: false });

    // the cloud wrote down the person, in the surau of the box
    const log = w.cloudDb.prepare("SELECT DISTINCT actor, surau_id FROM change_log WHERE entity IN ('public-items', 'public-posts')").all();
    expect(log).toEqual([{ actor: `user:${w.admin.userId}`, surau_id: SURAU_A }]);
    const calls = sent().slice(n);
    expect(calls).toHaveLength(7);
    for (const c of calls) {
      expect(c.headers.authorization).toBe(`Bearer ${w.key.siteToken}`);
      expect(c.headers['x-maxcom-acting-user']).toBe(w.admin.userId);
      expect(c.redirect).toBe('manual');
      expect(JSON.stringify(c.headers)).not.toContain(w.admin.headers.authorization.replace('Bearer ', ''));
    }
    expect(Number(w.box.surau.db.prepare('SELECT (SELECT COUNT(*) FROM public_items) + (SELECT COUNT(*) FROM public_posts) AS n').get()!.n)).toBe(0);
  }, 30_000);

  it('Media marks posts, but the items are the Pentadbir\'s, on the box and on the cloud', async () => {
    const media = await w.person('media');
    expect((await asBox(media, 'GET', '/api/public-posts')).status).toBe(200);
    const n = w.calls.length;
    for (const [m, u] of ROUTES.filter(([, u]) => u.startsWith('/api/public-items'))) {
      expect((await asBox(media, m, u, bodyFor(m))).status, `${m} ${u}`).toBe(403);
    }
    expect(w.calls.length).toBe(n);
    expect((await direct({ sub: '/public-items', userId: media.userId })).status).toBe(403);
    expect((await direct({ method: 'POST', sub: '/public-items/hebahan/enable', userId: media.userId, body: {} })).status).toBe(403);
    expect(isOn('hebahan')).toBe(false);
  }, 30_000);

  it('nobody without the right gets anything sent: no session, AJK, Bendahari, live, a TV', async () => {
    const people: Array<[string, Login]> = [];
    for (const role of ['ajk', 'treasurer', 'live'] as const) people.push([role, await w.person(role)]);
    const n = w.calls.length;
    for (const [m, u] of ROUTES) {
      expect((await asBox(null, m, u, bodyFor(m))).status, `nobody ${m} ${u}`).toBe(401);
      for (const [role, who] of people) expect((await asBox(who, m, u, bodyFor(m))).status, `${role} ${m} ${u}`).toBe(403);
      // the TV on the box itself is the loopback kiosk
      const tv = await w.box.inject({ method: m, url: u, remoteAddress: '127.0.0.1', ...(m === 'GET' ? {} : { payload: bodyFor(m) }) });
      expect([401, 403], `TV ${m} ${u}`).toContain(tv.statusCode);
    }
    expect(w.calls.length).toBe(n);
  }, 60_000);

  it('no other path, query or id is carried', async () => {
    const n = w.calls.length;
    for (const [m, u] of [
      ['GET', '/api/public-items?x=1'], ['GET', '/api/public-posts?surau=b'], ['PUT', '/api/public-posts/pengumuman/n1?x=1'],
      ['PUT', '/api/public-posts/pengumuman/a%2Fb'], ['PUT', '/api/public-posts/pengumuman/a%20b'], ['PUT', `/api/public-posts/pengumuman/${'a'.repeat(101)}`],
      ['POST', '/api/public-items/solat.bulan/enable'], ['POST', '/api/public-items/solat-bulan/publish'],
      ['GET', '/api/public-items/solat-bulan'], ['GET', '/api/public-posts/pengumuman/n1'],
    ] as Array<[Method, string]>) {
      const res = await w.box.inject({ method: m, url: u, headers: w.admin.headers, ...(m === 'GET' ? {} : { payload: { show: true } }) });
      expect([400, 403, 404, 414], `${m} ${u.slice(0, 60)}`).toContain(res.statusCode);
    }
    expect(w.calls.length).toBe(n);
    for (const p of ['/public-items/x/../y', '/users', '/public-posts/a/b/c', '/public-items/', '/import/state']) expect(isPublicRelayPath(`${PUBLIC_RELAY_PREFIX}${p}`), p).toBe(false);
    // neither door takes the other's paths
    expect(isPublicRelayPath('/api/sync/kuliah-relay/import/state')).toBe(false);
  });

  it('a box that is not linked says so; the cloud\'s own door is not on a box', async () => {
    const bare = await buildBareBox();
    try {
      for (const [m, u] of ROUTES) {
        const res = await bare.box.inject({ method: m, url: u, headers: bare.admin.headers, ...(m === 'GET' ? {} : { payload: bodyFor(m) }) });
        expect([res.statusCode, res.json().code], `${m} ${u}`).toEqual([409, 'cloud_not_linked']);
      }
      expect(bare.calls).toEqual([]);
    } finally {
      await bare.close();
    }
    for (const r of ROUTE_PERMISSIONS.filter((x) => x.sample.startsWith(PUBLIC_RELAY_PREFIX))) {
      expect((await w.box.inject({ method: r.method as Method, url: r.sample, headers: w.admin.headers })).statusCode, r.sample).toBe(404);
    }
  }, 30_000);
});

describe('what the person is told', () => {
  it('a cloud from before this door: 404 cloud_old, never offline; the import keeps its own answer', async () => {
    // what a cloud without the routes says to a linked box, asked for real
    w.intercept.fn = async (c) => {
      if (!c.path.startsWith(PUBLIC_RELAY_PREFIX)) return undefined;
      const r = await w.cloud.inject({ method: c.method as Method, url: c.url.replace('public-relay', 'not-here-relay'), headers: { authorization: c.headers.authorization! } });
      expect(r.statusCode).toBe(404);
      return new Response(r.body, { status: r.statusCode, headers: { 'content-type': 'application/json' } });
    };
    for (const [m, u] of ROUTES) {
      const r = await asBox(w.admin, m, u, bodyFor(m));
      expect([r.status, r.json.code], `${m} ${u}`).toEqual([404, 'cloud_old']);
    }
    w.intercept.fn = () => new Response('{}', { status: 404 });
    expect((await w.asBox(w.admin, 'GET', '/api/kuliah/import/state')).json.code).toBe('offline');
  });

  it('out of reach, asleep, and a link the cloud no longer takes', async () => {
    w.intercept.fn = () => { throw new TypeError('fetch failed'); };
    let r = await asBox(w.admin, 'GET', '/api/public-items');
    expect([r.status, r.json.code]).toEqual([503, 'offline']);
    w.intercept.fn = () => new Response('sleeping', { status: 503, headers: { 'retry-after': '7' } });
    r = await asBox(w.admin, 'GET', '/api/public-items');
    expect([r.status, r.json.code, r.headers['retry-after']]).toEqual([503, 'waking', '7']);
    w.intercept.fn = () => new Response('{"errors":["x"]}', { status: 401, headers: { 'content-type': 'application/json' } });
    r = await asBox(w.admin, 'GET', '/api/public-items');
    expect([r.status, r.json.code]).toEqual([409, 'cloud_not_linked']);
  });

  it('the PIN is asked, checked and locked by the cloud, and is in no log', async () => {
    const who = await w.person('admin');
    w.cloudDb.prepare('UPDATE users SET pin_hash = ? WHERE id = ?').run(await hashPin('864209', pinPepperOf(w.cloudDb)), who.userId);
    putFeature(w.cloudDb, 'appLock', { enabled: true }, 'test', undefined, SURAU_A);
    try {
      const enable = (pin?: string) => asBox(who, 'POST', '/api/public-items/kuliah-bulan/enable', pin === undefined ? {} : { pin });
      let r = await enable();
      expect([r.status, r.json.code]).toEqual([400, 'pin_required']);
      // 401 with the cloud's own code goes back: it is about the PIN, not about the link or the session
      r = await enable('975318');
      expect([r.status, r.json.code]).toEqual([401, 'wrong_pin']);
      expect(isOn('kuliah-bulan')).toBe(false);
      expect((await enable('864209')).status).toBe(200);
      expect(isOn('kuliah-bulan')).toBe(true);
      const statuses: number[] = [];
      for (let i = 0; i < 6; i++) statuses.push((await enable('975318')).status);
      expect(statuses.at(-1)).not.toBe(401);
      expect([423, 429]).toContain(statuses.at(-1));
      const db = [w.cloudDb, w.box.surau.db].flatMap((d) => [...d.prepare('SELECT * FROM auth_log').all(), ...d.prepare('SELECT * FROM change_log').all()]);
      const written = w.logs.join('\n') + JSON.stringify(db);
      for (const pin of ['864209', '975318']) expect(written).not.toContain(pin);
      expect(sent().every((c) => !c.url.includes('864209') && !JSON.stringify(c.headers).includes('864209'))).toBe(true);
    } finally {
      putFeature(w.cloudDb, 'appLock', { enabled: false }, 'test', undefined, SURAU_A);
    }
  }, 60_000);
});

describe('changes arrive in the order they were made', () => {
  it('Ya then Tidak on a slow way: the second is not sent before the first has ended, and wins', async () => {
    const order: string[] = [];
    let open = (): void => undefined;
    const held = new Promise<void>((r) => { open = r; });
    let first = true;
    w.intercept.fn = async (c) => {
      if (c.method !== 'PUT') return undefined;
      order.push('sent');
      if (first) { first = false; await held; }
      return undefined;
    };
    const ya = asBox(w.admin, 'PUT', '/api/public-posts/pengumuman/n2', { show: true }).then((r) => { order.push('ya'); return r; });
    await new Promise((r) => setTimeout(r, 50));
    const tidak = asBox(w.admin, 'PUT', '/api/public-posts/pengumuman/n2', { show: false }).then((r) => { order.push('tidak'); return r; });
    await new Promise((r) => setTimeout(r, 100));
    expect(order).toEqual(['sent']);
    // a page that is only read does not wait
    expect((await asBox(w.admin, 'GET', '/api/public-posts')).status).toBe(200);
    open();
    expect((await ya).json.show).toBe(true);
    expect((await tidak).json.show).toBe(false);
    expect(order.filter((x) => x === 'sent')).toHaveLength(2);
    expect(order.at(-1)).toBe('tidak');
    expect(isMarked('n2')).toBe(false);
  }, 30_000);

  it('a change that fails does not hold up the next one', async () => {
    let n = 0;
    w.intercept.fn = (c) => { if (c.method === 'PUT' && ++n === 1) throw new TypeError('fetch failed'); return undefined; };
    const [a, b] = await Promise.all([
      asBox(w.admin, 'PUT', '/api/public-posts/pengumuman/n2', { show: true }),
      asBox(w.admin, 'PUT', '/api/public-posts/pengumuman/n2', { show: true }),
    ]);
    expect([a.status, b.status]).toEqual([503, 200]);
    expect(isMarked('n2')).toBe(true);
  });
});

describe('the cloud\'s door', () => {
  it('takes only what the box signed: not another body, path, method, person or key, and each call once', async () => {
    const body = { show: true };
    const n1 = '/public-posts/pengumuman/n1';
    const forged: Array<[string, Direct]> = [
      ['body', { method: 'PUT', sub: n1, body: { show: false }, sign: { body: Buffer.from(JSON.stringify(body)) } }],
      ['path', { method: 'PUT', sub: n1, body, sign: { path: `${PUBLIC_RELAY_PREFIX}/public-posts/pengumuman/n2` } }],
      ['method', { sub: '/public-items', sign: { method: 'PUT' } }],
      ['person', { sub: '/public-items', sign: { userId: 'someone-else' } }],
      ['key', { sub: '/public-items', signWith: generateSyncKeyPair().privateJwk }],
      ['time', { sub: '/public-items', at: new Date(w.clock.ms - 3_600_000) }],
      ['signature', { sub: '/public-items', headers: { [HDR_SIG]: 'A'.repeat(86) } }],
      ['query', { sub: '/public-items?x=1' }],
    ];
    for (const [label, o] of forged) expect((await direct(o)).status, label).toBe(403);
    const nonce = randomBytes(24).toString('base64url');
    expect((await direct({ sub: '/public-items', nonce })).status).toBe(200);
    const again = await direct({ sub: '/public-items', nonce });
    expect([again.status, again.json.code]).toEqual([409, 'replay']);
  }, 30_000);

  it('a person\'s own session, or none, does not get in', async () => {
    expect((await direct({ sub: '/public-items', userId: w.rig.media.userId, session: w.rig.media })).status).toBe(404);
    expect((await direct({ sub: '/public-items', headers: { authorization: 'Bearer notarealtoken-notarealtoken-notarealtoken' } })).status).toBe(401);
  });

  it('the cloud\'s own copy of the person decides: a lost role, inactive, another surau, unknown, an ops role alone', async () => {
    const who = await w.person('admin');
    expect((await asBox(who, 'GET', '/api/public-items')).status).toBe(200);
    // still Pentadbir on the box
    w.cloudDb.prepare('UPDATE users SET roles_json = ? WHERE id = ?').run('["media"]', who.userId);
    const lost = await asBox(who, 'GET', '/api/public-items');
    expect([lost.status, lost.json.code]).toEqual([403, 'forbidden']);
    expect((await asBox(who, 'GET', '/api/public-posts')).status).toBe(200);
    w.cloudDb.prepare('UPDATE users SET roles_json = ? WHERE id = ?').run('["superadmin"]', who.userId);
    expect((await asBox(who, 'GET', '/api/public-items')).status).toBe(403);
    w.cloudDb.prepare('UPDATE users SET roles_json = ?, active = 0 WHERE id = ?').run('["admin"]', who.userId);
    expect((await asBox(who, 'GET', '/api/public-items')).status).toBe(403);
    const elsewhere = await w.person('admin', { cloudSurau: SURAU_B });
    expect((await asBox(elsewhere, 'GET', '/api/public-items')).status).toBe(403);
    expect((await asBox(await w.person('admin', { cloudRoles: null }), 'GET', '/api/public-items')).status).toBe(403);
  }, 60_000);

  it('a sleeping surau: read, and said, but not changed', async () => {
    w.cloudDb.prepare("UPDATE suraus SET asleep_at = 'x' WHERE id = ?").run(SURAU_A);
    try {
      expect((await asBox(w.admin, 'GET', '/api/public-posts')).json.asleep).toBe(true);
      const r = await asBox(w.admin, 'PUT', '/api/public-posts/pengumuman/n1', { show: false });
      expect([r.status, r.json.code]).toEqual([409, 'surau_asleep']);
    } finally {
      w.cloudDb.prepare('UPDATE suraus SET asleep_at = NULL WHERE id = ?').run(SURAU_A);
    }
  });

  it('a body that is not JSON is the person\'s mistake, seen only after the signature', async () => {
    const res = await w.box.inject({ method: 'PUT', url: '/api/public-posts/pengumuman/n1', headers: { ...w.admin.headers, 'content-type': 'application/json' }, payload: '{no' });
    expect([res.statusCode, res.json().code]).toEqual([400, 'bad_request']);
  });
});

it('sync off on the box: not linked, nothing sent', async () => {
  const n = w.calls.length;
  putFeature(w.box.surau.db, 'cloudSync', { enabled: false }, 'local', undefined, LOCAL_SURAU_ID);
  try {
    expect((await asBox(w.admin, 'GET', '/api/public-items')).json.code).toBe('cloud_not_linked');
    expect(w.calls.length).toBe(n);
  } finally {
    putFeature(w.box.surau.db, 'cloudSync', { enabled: true }, 'local', undefined, LOCAL_SURAU_ID);
  }
});

describe('a change that waits in the box\'s line', () => {
  const N1 = '/api/public-posts/pengumuman/n1';
  const pause = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
  const puts = (): WireCall[] => sent().filter((c) => c.method === 'PUT');
  /** Holds the first change on its way until `open`. */
  function holdFirst(): () => void {
    let open = (): void => undefined;
    const held = new Promise<void>((r) => { open = r; });
    let first = true;
    w.intercept.fn = async (c) => {
      if (c.method === 'PUT' && first) { first = false; await held; }
      return undefined;
    };
    return open;
  }
  /** Time goes by for the box's line without the test waiting for it. */
  function skew(): { by: (ms: number) => void; end: () => void } {
    const real = performance.now.bind(performance);
    let shift = 0;
    const spy = vi.spyOn(performance, 'now').mockImplementation(() => real() + shift);
    return { by: (ms) => { shift += ms; }, end: () => spy.mockRestore() };
  }

  it('says how much longer ago it was asked, and changes nothing else', async () => {
    const open = holdFirst();
    const n = puts().length;
    const first = asBox(w.admin, 'PUT', '/api/public-posts/pengumuman/n2', { show: false });
    await pause(50);
    const second = asBox(w.admin, 'PUT', N1, { show: true, askedAgo: 1000 });
    const third = asBox(w.admin, 'PUT', N1, { show: false });
    await pause(300);
    open();
    for (const r of [await first, await second, await third]) expect(r.status, JSON.stringify(r.json)).toBe(200);
    const [, b, c] = puts().slice(n).map((x) => x.body.toString('utf8'));
    const body = JSON.parse(b!) as { show: boolean; askedAgo: number };
    expect(Object.keys(body)).toEqual(['show', 'askedAgo']);
    expect(body.show).toBe(true);
    expect(body.askedAgo).toBeGreaterThanOrEqual(1250);
    expect(body.askedAgo).toBeLessThan(6000);
    expect(c).toBe('{"show":false}');
  }, 30_000);

  it('is not sent when its time is used up: the app waits longer than the box', async () => {
    const open = holdFirst();
    const time = skew();
    try {
      const n = puts().length;
      const first = asBox(w.admin, 'PUT', N1, { show: false });
      await pause(50);
      const second = asBox(w.admin, 'PUT', N1, { show: true });
      await pause(50);
      time.by(24_000);
      open();
      await first;
      const r = await second;
      expect([r.status, r.json.code]).toEqual([503, 'server_busy']);
      expect(puts().length).toBe(n + 1);
    } finally {
      time.end();
    }
  }, 30_000);

  it('3 website changes at once; a page still opens meanwhile, and the import keeps its own', async () => {
    const open = holdFirst();
    const held = [0, 1, 2].map(() => asBox(w.admin, 'PUT', N1, { show: false }));
    await pause(100);
    const more = await asBox(w.admin, 'PUT', N1, { show: false });
    expect([more.status, more.json.code]).toEqual([503, 'server_busy']);
    expect((await asBox(w.admin, 'GET', '/api/public-posts')).status).toBe(200);
    expect((await w.asBox(w.admin, 'GET', '/api/kuliah/import/state')).status).toBe(200);
    open();
    for (const r of held) expect((await r).status).toBe(200);
    expect((await asBox(w.admin, 'GET', '/api/public-posts')).status).toBe(200);
  }, 30_000);

  it('is checked again before it goes: a session that ended, a role that was taken away', async () => {
    for (const [sql, value, status] of [
      ['UPDATE sessions SET revoked_at = ? WHERE user_id = ?', 'x', 401],
      ['UPDATE users SET roles_json = ? WHERE id = ?', '["ajk"]', 403],
    ] as const) {
      const who = await w.person('admin');
      const open = holdFirst();
      const n = puts().length;
      const first = asBox(w.admin, 'PUT', N1, { show: false });
      await pause(50);
      const second = asBox(who, 'PUT', N1, { show: false });
      await pause(100);
      w.box.surau.db.prepare(sql).run(value, who.userId);
      open();
      await first;
      expect((await second).status, sql).toBe(status);
      expect(puts().length).toBe(n + 1);
    }
  }, 60_000);

  it('is not sent when the connection closed meanwhile, and gives its place back', async () => {
    await w.box.listen({ port: 0, host: '127.0.0.1' });
    const port = (w.box.server.address() as AddressInfo).port;
    const call = () => {
      const req = request({
        host: '127.0.0.1', port, method: 'PUT', path: N1, agent: false,
        headers: { ...w.admin.headers, 'content-type': 'application/json' },
      });
      req.on('error', () => undefined);
      req.end(JSON.stringify({ show: true }));
      return req;
    };
    const open = holdFirst();
    const n = puts().length;
    const first = asBox(w.admin, 'PUT', N1, { show: false });
    await pause(50);
    const gone = [call(), call()];
    await pause(200);
    for (const req of gone) req.destroy();
    await pause(200);
    open();
    await first;
    await pause(300);
    expect(puts().length).toBe(n + 1);
    // both places are free again
    const again = holdFirst();
    const three = [0, 1, 2].map(() => asBox(w.admin, 'PUT', N1, { show: false }));
    await pause(100);
    again();
    for (const r of three) expect((await r).status).toBe(200);
  }, 30_000);
});
