import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { klInstant } from '@surau/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app.ts';
import { sha256hex } from '../src/auth/crypto.ts';
import { deleteItem, putItem } from '../src/content/store.ts';
import { decodeImage, encodePng } from '../src/imageResize.ts';
import { putAsset } from '../src/assets/store.ts';
import { PUBLIC_ITEMS } from '../src/publicItems/documents.ts';
import { createPublicPublisher } from '../src/publicItems/publisher.ts';
import { makeWithin } from '../src/publicItems/makePicture.ts';
import type { MakePicture } from '../src/publicItems/makePicture.ts';
import { putFeature } from '../src/settingsStore.ts';
import { suspendSurau, unsuspendSurau } from '../src/surau/registry.ts';
import { noticePayload } from '../src/sync/liveNoticeBoxLink.ts';
import { revokeSite } from '../src/sync/sites.ts';
import { setOutboxOn } from '../src/sync/workerOutbox.ts';
import { TEST_PIN, loginAs } from './authHelpers.ts';
import type { Login } from './authHelpers.ts';
import { buildCloud } from './support/fakeCloud.ts';
import type { TestCloud } from './support/fakeCloud.ts';
import { insertSite } from './support/sites.ts';
import { ensureSurau } from './support/surauRow.ts';

/** The edge's rules for a published document, copied by hand from the Worker's feed.ts (another repository). */
function edgeAccepts(doc: any): boolean {
  const str = (max: number) => (v: unknown) => typeof v === 'string' && v.length <= max;
  const re = (r: RegExp) => (v: unknown) => typeof v === 'string' && v.length <= 300 && r.test(v);
  const shape = (v: any, need: Record<string, (x: any) => boolean>, may: Record<string, (x: any) => boolean> = {}): boolean =>
    typeof v === 'object' && v !== null && !Array.isArray(v) &&
    Object.keys(need).every((k) => Object.hasOwn(v, k) && need[k]!(v[k])) &&
    Object.keys(v).every((k) => Object.hasOwn(need, k) || (Object.hasOwn(may, k) && may[k]!(v[k])));
  const list = (max: number, each: (x: any) => boolean) => (v: unknown) => Array.isArray(v) && v.length <= max && v.every(each);
  const hhmm = re(/^([01]\d|2[0-3]):[0-5]\d$/);
  const date = (v: unknown) => re(/^\d{4}-\d{2}-\d{2}$/)(v) && new Date(`${v as string}T00:00:00Z`).toJSON()?.slice(0, 10) === v;
  const stamp = (v: unknown) => re(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/)(v) && Number.isFinite(Date.parse(v as string));
  const zone = (v: unknown) => {
    if (typeof v !== 'string' || v === '' || v.length > 64) return false;
    try {
      return new Intl.DateTimeFormat('en', { timeZone: v }) !== null;
    } catch {
      return false;
    }
  };
  const solatDay = (v: unknown) => shape(v, { date, times: (t) => shape(t, { subuh: hhmm, zohor: hhmm, asar: hhmm, maghrib: hhmm, isyak: hhmm }, { imsak: hhmm, syuruk: hhmm }) }, { hijri: str(60) });
  const entry = (v: unknown) => shape(v, { time: str(40), title: str(300) }, { topic: str(300), kitab: str(300), speaker: str(200), photo: re(/^[a-z2-7]{16}$/), slot: (s) => ['subuh', 'zohor', 'asar', 'maghrib', 'isyak', 'lain'].includes(s) });
  const kuliahDay = (v: unknown) => shape(v, { date, kuliah: list(40, entry) });
  const live = (v: any) =>
    v?.live === true
      ? shape(v, { live: (l) => l === true, title: str(300), startedAt: stamp, expiresAt: stamp }, { speaker: str(200), videoId: re(/^[A-Za-z0-9_-]{11}$/), embeddable: (e) => typeof e === 'boolean' })
      : shape(v, { live: (l) => l === false });
  const pid = re(/^[a-z2-7]{16}$/);
  const words = { title: str(300) };
  const extra = { text: str(2000), photo: pid };
  const post = (v: any) =>
    v?.kind === 'pengumuman'
      ? shape(v, { kind: () => true, from: date, to: date, ...words }, extra)
      : v?.kind === 'programKhas'
        ? shape(v, { kind: () => true, from: date, to: date, until: stamp, ...words, date }, { ...extra, time: hhmm })
        : shape(v, { kind: (k) => k === 'poster', photo: pid }, { from: date, to: date, days: list(7, (d) => ['ahad', 'isnin', 'selasa', 'rabu', 'khamis', 'jumaat', 'sabtu'].includes(d)) });
  const data = doc.item === 'hebahan' ? (v: unknown) => shape(v, { posts: list(30, post) }) : doc.item === 'siaran-langsung' ? live : (v: unknown) => shape(v, { days: list(62, String(doc.item).startsWith('solat') ? solatDay : kuliahDay) });
  return (
    Buffer.byteLength(JSON.stringify(doc)) <= 256 * 1024 &&
    shape(doc, {
      v: (x) => x === 1,
      item: (x) => (PUBLIC_ITEMS as readonly string[]).includes(x),
      surau: str(200),
      tz: zone,
      updated: stamp,
      sites: list(10, re(/^https:\/\/[a-z0-9_.-]{1,253}(:\d{1,5})?$/)),
      data,
    })
  );
}

const clouds: TestCloud[] = [];
const extra: Array<() => Promise<void>> = [];
afterEach(async () => {
  vi.restoreAllMocks();
  for (const c of clouds.splice(0)) await c.close();
  for (const c of extra.splice(0)) await c();
});

interface EdgeCall {
  method: string;
  path: string;
  type: string;
  body: Buffer;
}

async function rig() {
  const clock = { t: klInstant('2026-12-24', '10:00').getTime() };
  const edge: EdgeCall[] = [];
  /** What the edge answers for a path: a status, or 'timeout'. */
  const answer: { of: (path: string) => number | 'timeout' } = { of: () => 204 };
  const fetchImpl = (async (input: Parameters<typeof fetch>[0], init?: RequestInit) => {
    const headers = new Headers(init?.headers);
    edge.push({
      method: String(init?.method),
      path: new URL(String(input)).pathname,
      type: headers.get('content-type') ?? '',
      body: Buffer.from((init?.body ?? '') as string | Uint8Array),
    });
    const a = answer.of(new URL(String(input)).pathname);
    if (a === 'timeout') throw new DOMException('timed out', 'TimeoutError');
    return new Response(null, { status: a });
  }) as typeof fetch;
  const options = {
    now: () => new Date(clock.t),
    workerAdmin: { url: 'https://worker.test', token: 't', fetchImpl },
    workerOutbox: { auto: false },
  };
  const cloud = buildCloud('a1b2c3d4e5f60718', options);
  clouds.push(cloud);
  let app = cloud.app;
  const db = app.surau.db;
  ensureSurau(db);
  const admin = await loginAs(app, 'admin');
  const call = (who: Login, method: 'GET' | 'POST' | 'PUT', url: string, payload?: object) =>
    app.inject({ method, url, headers: who.headers, ...(payload ? { payload } : {}) });
  const act = async (item: string, action: 'enable' | 'disable' | 'rotate', who = admin) => {
    const res = await call(who, 'POST', `/api/public-items/${item}/${action}`, { pin: TEST_PIN });
    expect(res.statusCode, res.body).toBe(200);
    return res.json() as { on: boolean; api?: string; embed?: string };
  };
  const codeOf = (api: string | undefined): string => /\/([a-z2-7]{26})\.json$/.exec(api ?? '')![1]!;
  const drain = async (): Promise<EdgeCall[]> => {
    await app.workerOutbox!.drain();
    // the test phones are also told to the edge; only the website items matter here
    return edge.splice(0).filter((c) => c.path.startsWith('/_admin/feed/'));
  };
  const docs = (calls: EdgeCall[]) => calls.filter((c) => c.method === 'PUT' && !c.path.includes('/photo/')).map((c) => {
    const doc = JSON.parse(c.body.toString('utf8')) as { item: string; surau: string; sites: string[]; data: any };
    expect(edgeAccepts(doc), c.body.toString('utf8').slice(0, 600)).toBe(true);
    return doc;
  });
  /** The cloud process stops and starts again on the same folder. */
  const restart = async () => {
    await app.close();
    app = buildApp(join(cloud.dir, 'cloud.db'), { dataDir: cloud.dir, role: 'cloud', boxId: 'a1b2c3d4e5f60718', ...options });
    clouds.splice(clouds.indexOf(cloud), 1);
    const restarted = app;
    extra.push(async () => {
      await restarted.close();
      rmSync(cloud.dir, { recursive: true, force: true });
    });
    return restarted;
  };
  /** The waiting pictures are made (in the real worker thread), then what changed is queued. */
  const pictures = async () => {
    const n = await app.publicPublisher.makePictures();
    app.publicPublisher.sweep();
    return n;
  };
  const stateOf = async (item: string) =>
    ((await call(admin, 'GET', '/api/public-items')).json() as { items: { item: string; state?: string; publishedAt?: string }[] }).items.find((i) => i.item === item)!;
  return { cloud, app, db, clock, admin, call, act, codeOf, drain, docs, edge, answer, pictures, stateOf, restart };
}

const kuliah = (o: Record<string, unknown> = {}) => ({ id: 'k1', date: '2026-12-24', slot: 'maghrib', time: '19:30', label: 'Kuliah Maghrib', penceramahId: 'p1', status: 'aktif', ...o });

function seed(r: Awaited<ReturnType<typeof rig>>, surauId = 'sdm', photoAssetId?: string): void {
  putItem(r.db, 'penceramah', { id: 'p1', name: 'Contoh', title: 'Ustaz', phone: '+60120000001', ...(photoAssetId ? { photoAssetId } : {}) }, 'local', undefined, surauId);
  putItem(r.db, 'kuliah', kuliah({ topic: 'Adab' }), 'local', undefined, surauId);
  putItem(r.db, 'kuliah', kuliah({ id: 'k2', time: '05:45', slot: 'subuh', label: 'Dibatalkan', status: 'batal' }), 'local', undefined, surauId);
}

describe('surau website items: codes', () => {
  it('each item has its own code; turning one off or changing it leaves the others', async () => {
    const r = await rig();
    const codes = new Map<string, string>();
    for (const item of PUBLIC_ITEMS) {
      const v = await r.act(item, 'enable');
      codes.set(item, r.codeOf(v.api));
      expect(v.embed).toBe(`https://feed.mymaxcom.my/e/${item}/${codes.get(item)}`);
    }
    expect(new Set(codes.values()).size).toBe(PUBLIC_ITEMS.length);
    const hashOf = (item: string) => sha256hex(`${item}:${codes.get(item)}`);
    const first = await r.drain();
    expect(first.map((c) => c.path).sort()).toEqual(PUBLIC_ITEMS.map((i) => `/_admin/feed/${hashOf(i)}`).sort());
    // a second enable keeps the address
    expect(r.codeOf((await r.act('solat-bulan', 'enable')).api)).toBe(codes.get('solat-bulan'));

    const off = await r.act('solat-bulan', 'disable');
    expect(off).toMatchObject({ on: false });
    expect(off.api).toBeUndefined();
    const rotated = await r.act('kuliah-bulan', 'rotate');
    expect(r.codeOf(rotated.api)).not.toBe(codes.get('kuliah-bulan'));
    const sent = await r.drain();
    expect(sent.filter((c) => c.method === 'DELETE').map((c) => c.path).sort()).toEqual([`/_admin/feed/${hashOf('solat-bulan')}`, `/_admin/feed/${hashOf('kuliah-bulan')}`].sort());
    expect(sent.filter((c) => c.method === 'PUT').map((c) => c.path)).toEqual([`/_admin/feed/${sha256hex(`kuliah-bulan:${r.codeOf(rotated.api)}`)}`]);
    // turning it on again gives a new address
    expect(r.codeOf((await r.act('solat-bulan', 'enable')).api)).not.toBe(codes.get('solat-bulan'));
    const list = (await r.call(r.admin, 'GET', '/api/public-items')).json() as { items: { item: string; api?: string; publishedAt?: string }[] };
    for (const item of ['solat-hari-ini', 'kuliah-hari-ini', 'siaran-langsung']) {
      const v = list.items.find((i) => i.item === item)!;
      expect(r.codeOf(v.api)).toBe(codes.get(item));
      expect(v.publishedAt).toBeDefined();
    }
  });

  it('a removal replaces a put that was still waiting', async () => {
    const r = await rig();
    await r.act('solat-hari-ini', 'enable');
    await r.act('solat-hari-ini', 'disable');
    expect((await r.drain()).map((c) => c.method)).toEqual(['DELETE']);
  });

  it('the code is sealed, and in no log, audit row or outbox row', async () => {
    const logs: string[] = [];
    for (const k of ['log', 'error', 'warn'] as const) vi.spyOn(console, k).mockImplementation((...a) => void logs.push(a.join(' ')));
    const r = await rig();
    const code = r.codeOf((await r.act('kuliah-bulan', 'enable')).api);
    const dump = (t: string) => JSON.stringify(r.db.prepare(`SELECT * FROM ${t}`).all());
    for (const t of ['public_items', 'change_log', 'worker_outbox', 'auth_log']) expect(dump(t), t).not.toContain(code);
    expect(logs.join('\n')).not.toContain(code);
    expect(r.db.prepare("SELECT entity_id, after_json, actor FROM change_log WHERE entity = 'public-items'").all()).toEqual([
      { entity_id: 'kuliah-bulan', after_json: '{"event":"enable"}', actor: `user:${r.admin.userId}` },
    ]);
  });
});

describe('surau website items: who may, and where', () => {
  it('needs the Pentadbir and the PIN', async () => {
    const r = await rig();
    putFeature(r.db, 'appLock', { enabled: true }, 'test', undefined, 'sdm');
    const media = await loginAs(r.app, 'media');
    expect((await r.call(media, 'GET', '/api/public-items')).statusCode).toBe(403);
    expect((await r.call(media, 'POST', '/api/public-items/solat-bulan/enable', { pin: TEST_PIN })).statusCode).toBe(403);
    expect([401, 403]).toContain((await r.app.inject({ method: 'GET', url: '/api/public-items' })).statusCode);
    const noPin = await r.call(r.admin, 'POST', '/api/public-items/solat-bulan/enable', {});
    expect([noPin.statusCode, noPin.json().code]).toEqual([400, 'pin_required']);
    const wrong = await r.call(r.admin, 'PUT', '/api/public-items/solat-bulan/sites', { pin: '111222', sites: [] });
    expect([wrong.statusCode, wrong.json().code]).toEqual([401, 'wrong_pin']);
    expect(r.db.prepare('SELECT COUNT(*) AS n FROM public_items').get()!.n).toBe(0);
    expect((await r.call(r.admin, 'POST', '/api/public-items/tabung/enable', { pin: TEST_PIN })).statusCode).toBe(404);
    expect((await r.call(r.admin, 'POST', '/api/public-items/solat-bulan/rotate', { pin: TEST_PIN })).statusCode).toBe(409);
  });

  it('a Box that is not linked says so and writes nothing', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'surau-pubbox-'));
    const box = buildApp(join(dir, 'b.db'), { dataDir: dir });
    extra.push(async () => {
      await box.close();
      rmSync(dir, { recursive: true, force: true });
    });
    const admin = await loginAs(box, 'admin');
    for (const [method, url] of [
      ['GET', '/api/public-items'],
      ['POST', '/api/public-items/solat-bulan/enable'],
      ['PUT', '/api/public-items/solat-bulan/sites'],
      ['GET', '/api/public-posts'],
      ['PUT', '/api/public-posts/pengumuman/n1'],
    ] as const) {
      const res = await box.inject({ method, url, headers: admin.headers, ...(method === 'GET' ? {} : { payload: { pin: TEST_PIN, sites: [], show: true } }) });
      expect([res.statusCode, res.json().code], url).toEqual([409, 'cloud_not_linked']);
    }
    expect(box.surau.db.prepare('SELECT COUNT(*) AS n FROM public_items').get()!.n).toBe(0);
  });

  it('keeps https origins only, and publishes them', async () => {
    const r = await rig();
    await r.act('solat-hari-ini', 'enable');
    await r.drain();
    const put = (sites: unknown) => r.call(r.admin, 'PUT', '/api/public-items/solat-hari-ini/sites', { pin: TEST_PIN, sites });
    for (const bad of [['http://surau.example'], ['https://surau.example/page'], ['https://a;b.example'], ['https://u:p@surau.example'], ['*'], 'x', Array(11).fill('https://surau.example')]) {
      expect((await put(bad)).statusCode, String(bad)).toBe(400);
    }
    const ok = await put(['https://Surau.Example/', 'https://surau.example']);
    expect(ok.json().sites).toEqual(['https://surau.example']);
    expect(r.docs(await r.drain())[0]!.sites).toEqual(['https://surau.example']);
  });

  it('one surau never publishes or lists another', async () => {
    const r = await rig();
    r.db.prepare('INSERT INTO suraus (id, name, created_at, created_by) VALUES (?, ?, ?, ?)').run('other', 'Surau Lain', new Date(r.clock.t).toISOString(), 'test');
    const otherAdmin = await loginAs(r.app, 'admin', TEST_PIN, 'other');
    seed(r);
    const mine = await r.act('kuliah-bulan', 'enable');
    const theirs = await r.act('kuliah-bulan', 'enable', otherAdmin);
    expect(theirs.api).not.toBe(mine.api);
    const sent = await r.drain();
    const other = sent.find((c) => c.path.endsWith(sha256hex(`kuliah-bulan:${r.codeOf(theirs.api)}`)))!;
    expect(other.body.toString()).not.toContain('Adab');
    await r.act('kuliah-bulan', 'disable', otherAdmin);
    expect((await r.drain()).map((c) => c.path)).toEqual([`/_admin/feed/${sha256hex(`kuliah-bulan:${r.codeOf(theirs.api)}`)}`]);
    putItem(r.db, 'kuliah', kuliah({ label: 'Kuliah Baharu' }), 'local', undefined, 'sdm');
    r.app.publicPublisher.sweep();
    expect((await r.drain()).map((c) => c.path)).toEqual([`/_admin/feed/${sha256hex(`kuliah-bulan:${r.codeOf(mine.api)}`)}`]);
  });
});

describe('surau website items: documents', () => {
  it('carries the listed fields only, with a small speaker picture under its own id per item', async () => {
    const r = await rig();
    const png = encodePng({ width: 600, height: 400, data: new Uint8Array(600 * 400 * 4).fill(200) });
    const asset = putAsset(r.db, r.cloud.dir, png, 'image/png', 'test');
    r.db.prepare('INSERT INTO surau_assets (surau_id, asset_id, bytes, created_at) VALUES (?, ?, ?, ?)').run('sdm', asset.id, png.length, new Date(r.clock.t).toISOString());
    seed(r, 'sdm', asset.id);
    await r.act('kuliah-hari-ini', 'enable');
    await r.act('kuliah-bulan', 'enable');
    // the documents do not wait for the picture
    const early = await r.drain();
    expect(early.some((c) => c.path.includes('/photo/'))).toBe(false);
    expect(r.docs(early).map((d) => d.data.days[0].kuliah[0].speaker)).toEqual(['Ustaz Contoh', 'Ustaz Contoh']);
    expect(await r.pictures()).toBe(1);
    const sent = await r.drain();
    const photos = sent.filter((c) => c.path.includes('/photo/'));
    expect(photos).toHaveLength(2);
    for (const p of photos) {
      expect(p.path).toMatch(/^\/_admin\/feed\/[0-9a-f]{64}\/photo\/[a-z2-7]{16}$/);
      expect(p.type).toBe('image/jpeg');
      expect(p.body.subarray(0, 3)).toEqual(Buffer.from([0xff, 0xd8, 0xff]));
      expect(p.body.length).toBeLessThanOrEqual(128 * 1024);
    }
    const pids = photos.map((p) => p.path.split('/').pop()!);
    expect(new Set(pids).size).toBe(2);
    const doc = r.docs(sent).find((d) => d.item === 'kuliah-hari-ini')!;
    expect(Object.keys(doc).sort()).toEqual(['data', 'item', 'sites', 'surau', 'tz', 'updated', 'v']);
    expect(doc.data.days).toEqual([{ date: '2026-12-24', kuliah: [{ time: '19:30', slot: 'maghrib', title: 'Kuliah Maghrib', topic: 'Adab', speaker: 'Ustaz Contoh', photo: expect.any(String) }] }]);
    expect(pids).toContain(doc.data.days[0].kuliah[0].photo);
    const text = sent.filter((c) => !c.path.includes('/photo/')).map((c) => c.body.toString()).join('');
    for (const secret of ['60120000001', 'phone', 'p1', 'k1', asset.id]) expect(text, secret).not.toContain(`"${secret}`);
    expect(text).not.toContain('60120000001');
    expect(text).not.toContain(asset.id);
    // a change publishes the document again, not the picture
    putItem(r.db, 'kuliah', kuliah({ topic: 'Akhlak' }), 'local', undefined, 'sdm');
    expect(r.app.publicPublisher.sweep()).toBe(2);
    expect((await r.drain()).filter((c) => c.path.includes('/photo/'))).toEqual([]);
  });

  it('cuts over-long text to what the edge takes, and still publishes when everything is long', async () => {
    const r = await rig();
    // past the app's own checks, as an old or synced row could be
    putItem(r.db, 'penceramah', { id: 'p1', name: 'Contoh' }, 'local', undefined, 'sdm');
    putItem(r.db, 'kuliah', kuliah(), 'local', undefined, 'sdm');
    const row = r.db.prepare("SELECT json FROM content_items WHERE kind = 'kuliah'").get()!;
    const stored = JSON.parse(String(row.json)) as Record<string, unknown>;
    const long = '\u{1F54C}'.repeat(400);
    const insert = r.db.prepare(
      "INSERT INTO content_items (surau_id, kind, id, json, updated_at, updated_by, deleted_at, rev, edited_at, origin) SELECT surau_id, kind, ?, ?, updated_at, updated_by, NULL, rev, edited_at, origin FROM content_items WHERE kind = 'kuliah' AND id = 'k1'",
    );
    for (let day = 1; day <= 31; day++) {
      for (let n = 0; n < 8; n++) {
        const id = `x${day}-${n}`;
        insert.run(id, JSON.stringify({ ...stored, id, date: `2026-12-${String(day).padStart(2, '0')}`, label: long, topic: long, time: long }));
      }
    }
    await r.act('kuliah-bulan', 'enable');
    const doc = r.docs(await r.drain())[0]!;
    const first = doc.data.days[0].kuliah[0];
    expect(first.title.length).toBeLessThanOrEqual(300);
    expect(first.title.length).toBeGreaterThan(290);
    expect(first.time.length).toBeLessThanOrEqual(40);
    expect(first).not.toHaveProperty('topic');
    expect(doc.data.days.length).toBeGreaterThan(0);
  });

  it('keeps text of exactly the edge’s lengths whole, and cuts one more', async () => {
    for (const over of [0, 1]) {
      const r = await rig();
      // past the app's own checks, as an old or synced row could be
      const set = (kind: string, id: string, patch: Record<string, unknown>) => {
        const row = r.db.prepare('SELECT json FROM content_items WHERE kind = ? AND id = ?').get(kind, id)!;
        r.db.prepare('UPDATE content_items SET json = ? WHERE kind = ? AND id = ?').run(JSON.stringify({ ...JSON.parse(String(row.json)), ...patch }), kind, id);
      };
      seed(r);
      set('penceramah', 'p1', { title: undefined, name: 'n'.repeat(200 + over) });
      set('kuliah', 'k1', { label: 'a'.repeat(300 + over), topic: 'b'.repeat(300 + over), time: 'c'.repeat(40 + over) });
      await r.act('kuliah-bulan', 'enable');
      // docs() checks the edge's rules
      const k = r.docs(await r.drain())[0]!.data.days[0].kuliah[0];
      expect([k.speaker.length, k.title.length, k.topic.length, k.time.length]).toEqual([200, 300, 300, 40]);
    }
  });

  it('publishes 40 kuliah of one day, and leaves out the 41st', async () => {
    const r = await rig();
    seed(r); // one that goes out, one cancelled
    for (let n = 0; n < 40; n++) putItem(r.db, 'kuliah', kuliah({ id: `m${n}` }), 'local', undefined, 'sdm');
    await r.act('kuliah-bulan', 'enable');
    expect(r.docs(await r.drain())[0]!.data.days[0].kuliah).toHaveLength(40);
  });

  it('publishes prayer times for this month and next, and again when a month starts', async () => {
    const r = await rig();
    putFeature(r.db, 'location', { latitude: 3.07, longitude: 101.52 }, 'test', undefined, 'sdm');
    await r.act('solat-bulan', 'enable');
    const days = r.docs(await r.drain())[0]!.data.days as { date: string; hijri: string; times: Record<string, string> }[];
    expect(days.length).toBe(62);
    expect(days.every((d) => d.date >= '2026-12-01' && d.date <= '2027-01-31')).toBe(true);
    expect(r.app.publicPublisher.sweep()).toBe(0);
    r.clock.t = klInstant('2027-01-01', '00:01').getTime();
    expect(r.app.publicPublisher.sweep()).toBe(1);
    expect(r.docs(await r.drain())).toHaveLength(1);
  });

  it('a suspended surau has nothing public until it is back', async () => {
    const r = await rig();
    await r.act('solat-hari-ini', 'enable');
    await r.drain();
    suspendSurau(r.db, 'sdm', 'ujian', 'test');
    r.app.publicPublisher.sweep();
    r.app.publicPublisher.sweep();
    expect((await r.drain()).map((c) => c.method)).toEqual(['DELETE']);
    unsuspendSurau(r.db, 'sdm', 'test');
    r.app.publicPublisher.sweep();
    expect((await r.drain()).map((c) => c.method)).toEqual(['PUT']);
  });

  it('the live item follows the notice; only a public one gives a video id, a private one is not announced', async () => {
    const r = await rig();
    const site = insertSite(r.db, { boxId: 'aaaa000000000001' });
    await r.act('siaran-langsung', 'enable');
    expect(r.docs(await r.drain())[0]!.data).toEqual({ live: false });
    const view = { active: true, videoId: 'dQw4w9WgXcQ', watchUrl: 'x', startedAt: '2026-12-24T01:55:00.000Z', kuliah: { title: 'Kuliah Dhuha', speaker: 'Ustaz Contoh', time: '10:00' }, editedText: 'teks dalaman', editedBy: 'Ahli Contoh', editedAt: '2026-12-24T01:56:00.000Z' };
    const push = async (body: Record<string, unknown>) => {
      const res = await r.app.inject({ method: 'PUT', url: '/api/sync/live-notice', headers: site.headers, payload: noticePayload(body) });
      expect(res.statusCode).toBe(200);
      r.app.publicPublisher.sweep();
      return r.docs(await r.drain())[0]!.data;
    };
    const base = { live: true, title: 'Kuliah Dhuha', speaker: 'Ustaz Contoh', startedAt: view.startedAt, expiresAt: new Date(r.clock.t + 5 * 60_000).toISOString() };
    expect(await push({ ...view, privacy: 'public' })).toEqual({ ...base, videoId: 'dQw4w9WgXcQ' });
    expect(await push({ ...view, privacy: 'unlisted' })).toEqual(base);
    // private, or a box that does not say: not announced at all
    expect(await push({ ...view, privacy: 'private' })).toEqual({ live: false });
    expect(await push({ ...view, privacy: 'public' })).toMatchObject({ live: true });
    expect(await push(view)).toEqual({ live: false });
    // the phones' notice is as before: no privacy in it
    expect((await r.call(r.admin, 'GET', '/api/live/notice')).json()).not.toHaveProperty('privacy');
    expect(await push({ ...view, privacy: 'public' })).toMatchObject({ live: true });
    expect(await push({ active: false })).toEqual({ live: false });
  });
});

/** A cloud with one speaker picture published under `kuliah-bulan`, and helpers to change it. */
async function pictured() {
  const r = await rig();
  const picture = (shade: number): string => {
    const png = encodePng({ width: 40, height: 40, data: new Uint8Array(40 * 40 * 4).fill(shade) });
    const asset = putAsset(r.db, r.cloud.dir, png, 'image/png', 'test');
    r.db.prepare('INSERT OR IGNORE INTO surau_assets (surau_id, asset_id, bytes, created_at) VALUES (?, ?, ?, ?)').run('sdm', asset.id, png.length, 'x');
    return asset.id;
  };
  const speaker = (photoAssetId?: string) => putItem(r.db, 'penceramah', { id: 'p1', name: 'Contoh', ...(photoAssetId ? { photoAssetId } : {}) }, 'local', undefined, 'sdm');
  const lecture = (id: string, date = '2026-12-02') => putItem(r.db, 'kuliah', kuliah({ id, date }), 'local', undefined, 'sdm');
  const first = picture(200);
  speaker(first);
  lecture('k1');
  await r.act('kuliah-bulan', 'enable');
  await r.pictures();
  const sent = await r.drain();
  const pid = sent.find((c) => c.path.includes('/photo/'))!.path.split('/').pop()!;
  const hash = sent.find((c) => !c.path.includes('/photo/'))!.path.split('/')[3]!;
  const photoPath = (p: string) => `/_admin/feed/${hash}/photo/${p}`;
  const docPath = `/_admin/feed/${hash}`;
  const publish = async () => {
    r.app.publicPublisher.sweep();
    return (await r.drain()).map((c) => `${c.method} ${c.path}`);
  };
  return { ...r, picture, speaker, lecture, first, pid, photoPath, docPath, publish };
}

describe('surau website items: a picture no longer used leaves the edge', () => {
  it('removed: deleted after the new document', async () => {
    const r = await pictured();
    r.speaker();
    expect(await r.publish()).toEqual([`PUT ${r.docPath}`, `DELETE ${r.photoPath(r.pid)}`]);
    r.lecture('k2');
    expect(await r.publish()).toEqual([`PUT ${r.docPath}`]);
  });

  it('replaced: the new picture has a new id and the old one is deleted', async () => {
    const r = await pictured();
    r.speaker(r.picture(90));
    // until the new one is made there is none, never the old
    expect(await r.publish()).toEqual([`PUT ${r.docPath}`, `DELETE ${r.photoPath(r.pid)}`]);
    await r.pictures();
    const sent = await r.publish();
    const fresh = sent.find((c) => c.startsWith('PUT') && c.includes('/photo/'))!.split('/').pop()!;
    expect(fresh).not.toBe(r.pid);
    expect(sent).toEqual([`PUT ${r.photoPath(fresh)}`, `PUT ${r.docPath}`]);
  });

  it('speaker deleted: deleted', async () => {
    const r = await pictured();
    expect(deleteItem(r.db, 'penceramah', 'p1', 'local', undefined, 'sdm')).toBe(true);
    expect(await r.publish()).toEqual([`PUT ${r.docPath}`, `DELETE ${r.photoPath(r.pid)}`]);
  });

  it('lecture deleted: kept while another lecture uses it, then deleted', async () => {
    const r = await pictured();
    r.lecture('k2', '2026-12-03');
    await r.publish();
    deleteItem(r.db, 'kuliah', 'k1', 'local', undefined, 'sdm');
    expect(await r.publish()).toEqual([`PUT ${r.docPath}`]);
    deleteItem(r.db, 'kuliah', 'k2', 'local', undefined, 'sdm');
    expect(await r.publish()).toEqual([`PUT ${r.docPath}`, `DELETE ${r.photoPath(r.pid)}`]);
  });

  it('waits until the edge has taken the new document, also across a restart', async () => {
    const r = await pictured();
    r.speaker();
    r.app.publicPublisher.sweep();
    // the document did not go through: its row waits for a later try
    r.db.prepare("UPDATE worker_outbox SET next_at = '9999' WHERE key = ?").run(r.docPath.slice('/_admin/'.length));
    expect(await r.drain()).toEqual([]);
    const app = await r.restart();
    const db = app.surau.db;
    db.prepare("UPDATE worker_outbox SET next_at = ''").run();
    await app.workerOutbox!.drain();
    await app.workerOutbox!.drain();
    expect(r.edge.filter((c) => c.path.startsWith('/_admin/feed/')).map((c) => `${c.method} ${c.path}`)).toEqual([`PUT ${r.docPath}`, `DELETE ${r.photoPath(r.pid)}`]);
  });

  it('remembers what is published across a restart', async () => {
    const r = await pictured();
    const app = await r.restart();
    putItem(app.surau.db, 'penceramah', { id: 'p1', name: 'Contoh' }, 'local', undefined, 'sdm');
    app.publicPublisher.sweep();
    await app.workerOutbox!.drain();
    expect(r.edge.filter((c) => c.path.startsWith('/_admin/feed/')).map((c) => `${c.method} ${c.path}`)).toEqual([`PUT ${r.docPath}`, `DELETE ${r.photoPath(r.pid)}`]);
  });

  it('a put after a waiting delete replaces it: the picture in use is never deleted', async () => {
    const r = await pictured();
    r.speaker();
    r.app.publicPublisher.sweep();
    r.speaker(r.first);
    const sent = await r.publish();
    expect(sent.filter((c) => c.includes('/photo/'))).toEqual([`PUT ${r.photoPath(r.pid)}`]);
    expect(await r.drain()).toEqual([]);
  });
});

describe('surau website items: pictures are made once, away from the requests', () => {
  const PIC = { type: 'image/jpeg', bytes: Buffer.from([0xff, 0xd8, 0xff, 1]) };
  /** A second publisher on the same database whose maker is counted. */
  function counted(r: Awaited<ReturnType<typeof rig>>, answer: () => Promise<typeof PIC | null | 'timeout'> = async () => PIC) {
    const made: { path: string; adjust: unknown }[] = [];
    const make: MakePicture = (path, adjust) => {
      made.push({ path, adjust });
      return { done: answer(), cancel: () => undefined };
    };
    const publisher = createPublicPublisher({ db: r.db, dataDir: r.cloud.dir, sealKey: randomBytes(32), now: () => new Date(r.clock.t), make, pauseMs: 0 });
    return { publisher, made };
  }
  const asset = (r: Awaited<ReturnType<typeof rig>>, shade: number, w = 40, h = 40): string => {
    const png = encodePng({ width: w, height: h, data: new Uint8Array(w * h * 4).fill(shade) });
    const a = putAsset(r.db, r.cloud.dir, png, 'image/png', 'test');
    r.db.prepare('INSERT OR IGNORE INTO surau_assets (surau_id, asset_id, bytes, created_at) VALUES (?, ?, ?, ?)').run('sdm', a.id, png.length, 'x');
    return a.id;
  };
  const talk = (r: Awaited<ReturnType<typeof rig>>, n: number, photoAssetId: unknown) => {
    putItem(r.db, 'penceramah', { id: `p${n}`, name: `Contoh ${n}`, photoAssetId } as never, 'local', undefined, 'sdm');
    putItem(r.db, 'kuliah', kuliah({ id: `k${n}`, penceramahId: `p${n}`, date: `2026-12-0${n}` }), 'local', undefined, 'sdm');
  };

  it('one picture on many kuliah and both items is made once, also after a restart; two at most in a round', async () => {
    const r = await rig();
    const one = asset(r, 10);
    talk(r, 1, one);
    talk(r, 2, one);
    talk(r, 3, asset(r, 20));
    talk(r, 4, asset(r, 30));
    await r.act('kuliah-hari-ini', 'enable');
    await r.act('kuliah-bulan', 'enable');
    const first = counted(r);
    expect(await first.publisher.makePictures()).toBe(2);
    expect(await first.publisher.makePictures()).toBe(1);
    expect(await first.publisher.makePictures()).toBe(0);
    expect(new Set(first.made.map((m) => m.path)).size).toBe(3);
    // another process on the same data
    const again = counted(r);
    putItem(r.db, 'kuliah', kuliah({ id: 'k1', date: '2026-12-01', label: 'Tajuk lain' }), 'local', undefined, 'sdm');
    expect(again.publisher.sweep()).toBe(2);
    expect(await again.publisher.makePictures()).toBe(0);
    expect(r.docs(await r.drain()).at(-1)!.data.days.filter((d: any) => d.kuliah[0].photo !== undefined)).toHaveLength(4);
  });

  it('a picture that cannot be published costs one try, for ever; one that stopped the process too', async () => {
    const r = await rig();
    talk(r, 1, asset(r, 10));
    await r.act('kuliah-bulan', 'enable');
    const bad = counted(r, async () => null);
    expect(await bad.publisher.makePictures()).toBe(0);
    expect(bad.made).toHaveLength(1);
    talk(r, 2, asset(r, 20));
    bad.publisher.sweep();
    // the process dies while the second is being made: its try is already on record
    const dies = counted(r, () => new Promise(() => undefined));
    void dies.publisher.makePictures();
    expect(dies.made).toHaveLength(1);
    const next = counted(r);
    r.db.exec('UPDATE public_items SET dirty = 1');
    next.publisher.sweep();
    expect(await next.publisher.makePictures()).toBe(0);
    expect(next.made).toEqual([]);
    expect(r.docs(await r.drain()).at(-1)!.data.days.every((d: any) => d.kuliah[0].photo === undefined)).toBe(true);
  });

  it('an ordinary stop in the middle leaves the picture for the next start', async () => {
    const r = await rig();
    talk(r, 1, asset(r, 10));
    await r.act('kuliah-bulan', 'enable');
    const stopped = counted(r, () => new Promise(() => undefined));
    void stopped.publisher.makePictures();
    stopped.publisher.stop();
    expect(await counted(r).publisher.makePictures()).toBe(1);
  });

  it('a picture stopped by the time limit is tried once more, later, also after a restart', async () => {
    const r = await rig();
    talk(r, 1, asset(r, 10));
    await r.act('kuliah-bulan', 'enable');
    const slow = () => counted(r, async () => 'timeout');
    const first = slow();
    expect(await first.publisher.makePictures()).toBe(0);
    expect(await first.publisher.makePictures()).toBe(0);
    expect(first.made, 'not at once').toHaveLength(1);
    expect(r.db.prepare('SELECT state FROM public_pictures').get()!.state).toBe('failed');
    r.clock.t += 11 * 60_000;
    const second = slow();
    expect(await second.publisher.makePictures()).toBe(0);
    expect(second.made).toHaveLength(1);
    r.clock.t += 24 * 60 * 60_000;
    expect(await second.publisher.makePictures()).toBe(0);
    expect(second.made, 'once more only').toHaveLength(1);
    // one that is made the second time is as any other
    talk(r, 2, asset(r, 20));
    second.publisher.sweep();
    await second.publisher.makePictures();
    r.clock.t += 11 * 60_000;
    expect(await counted(r).publisher.makePictures()).toBe(1);
    expect(r.db.prepare("SELECT type FROM public_pictures WHERE state = 'ready'").get()!.type).toBe('image/jpeg');
  });

  it('says when the time limit stopped it', async () => {
    const r = await rig();
    asset(r, 10);
    const { done } = makeWithin(1)(join(r.cloud.dir, 'tiada.png'), null, 'poster');
    expect(await done).toBe('timeout');
  });

  it('goes with its source', async () => {
    const r = await rig();
    const id = asset(r, 10);
    talk(r, 1, id);
    await r.act('kuliah-bulan', 'enable');
    await r.pictures();
    const rows = () => Number(r.db.prepare('SELECT COUNT(*) AS n FROM public_pictures').get()!.n);
    expect(rows()).toBe(1);
    r.db.prepare('INSERT INTO surau_assets (surau_id, asset_id, bytes, created_at) VALUES (?, ?, 1, ?)').run('other', id, 'x');
    r.db.prepare("DELETE FROM surau_assets WHERE asset_id = ? AND surau_id = 'other'").run(id);
    expect(rows(), 'another surau still holds it').toBe(1);
    await r.drain();
    r.db.prepare('DELETE FROM surau_assets WHERE asset_id = ?').run(id);
    expect(rows()).toBe(0);
    r.app.publicPublisher.sweep();
    expect((await r.drain()).map((c) => c.method)).toEqual(['PUT', 'DELETE']);
    // the file itself deleted from the store
    talk(r, 2, asset(r, 20));
    r.app.publicPublisher.sweep();
    expect(rows()).toBe(1);
    r.db.exec('DELETE FROM assets');
    expect(rows()).toBe(0);
  });

  it('a cropped picture goes out cropped, and never as the original', async () => {
    const r = await rig();
    // left half black, right half white; the crop keeps the white half
    const data = new Uint8Array(80 * 40 * 4).fill(255);
    for (let y = 0; y < 40; y++) for (let x = 0; x < 40; x++) data.set([0, 0, 0, 255], (y * 80 + x) * 4);
    const png = encodePng({ width: 80, height: 40, data });
    const a = putAsset(r.db, r.cloud.dir, png, 'image/png', 'test');
    r.db.prepare('INSERT INTO surau_assets (surau_id, asset_id, bytes, created_at) VALUES (?, ?, ?, ?)').run('sdm', a.id, png.length, 'x');
    talk(r, 1, { asset: a.id, crop: { x: 0.5, y: 0, w: 0.5, h: 1 } });
    await r.act('kuliah-bulan', 'enable');
    expect(r.docs(await r.drain())[0]!.data.days[0].kuliah[0]).not.toHaveProperty('photo');
    expect(await r.pictures()).toBe(1);
    const photo = (await r.drain()).find((c) => c.path.includes('/photo/'))!;
    const img = decodeImage(photo.body);
    expect(img.data[(Math.floor(img.height / 2) * img.width + 2) * 4]).toBeGreaterThan(240);

    // the crop cannot be made: no picture at all
    const other = asset(r, 90);
    talk(r, 2, { asset: other, rotate: 90 });
    r.app.publicPublisher.sweep();
    expect(await counted(r, async () => null).publisher.makePictures()).toBe(0);
    r.app.publicPublisher.sweep();
    const sent = await r.drain();
    expect(sent.some((c) => c.path.includes('/photo/'))).toBe(false);
    expect(r.docs(sent).at(-1)!.data.days[1].kuliah[0]).not.toHaveProperty('photo');
  });
});

describe('surau website items: what goes out, and when', () => {
  const FEED = '/_admin/feed/';

  it('a change made on the phone publishes that item only', async () => {
    const r = await rig();
    r.db.prepare('INSERT INTO suraus (id, name, created_at, created_by) VALUES (?, ?, ?, ?)').run('other', 'Surau Lain', 'x', 'test');
    const theirs = await r.act('solat-bulan', 'enable', await loginAs(r.app, 'admin', TEST_PIN, 'other'));
    await r.act('solat-hari-ini', 'enable');
    await r.drain();
    r.db.exec('UPDATE public_items SET dirty = 1, doc_hash = NULL');
    const mine = await r.act('kuliah-bulan', 'enable');
    expect((await r.drain()).map((c) => c.path)).toEqual([`${FEED}${sha256hex(`kuliah-bulan:${r.codeOf(mine.api)}`)}`]);
    expect(theirs.on).toBe(true);
    expect(r.app.publicPublisher.sweep()).toBe(2);
  });

  it('a sleeping surau, and one whose every box is revoked, has nothing public until it is back', async () => {
    const r = await rig();
    // a surau that never had a box publishes
    await r.act('solat-hari-ini', 'enable');
    expect((await r.drain()).map((c) => c.method)).toEqual(['PUT']);
    const methods = async () => {
      r.app.publicPublisher.sweep();
      r.app.publicPublisher.sweep();
      return (await r.drain()).map((c) => c.method);
    };
    r.db.prepare("UPDATE suraus SET asleep_at = 'x' WHERE id = 'sdm'").run();
    expect(await methods()).toEqual(['DELETE']);
    r.db.prepare("UPDATE suraus SET asleep_at = NULL WHERE id = 'sdm'").run();
    expect(await methods()).toEqual(['PUT']);

    insertSite(r.db, { boxId: 'aaaa000000000001' });
    insertSite(r.db, { boxId: 'aaaa000000000002' });
    expect(await methods()).toEqual([]);
    const deps = { db: r.db, now: () => new Date(r.clock.t) };
    revokeSite(deps, 'aaaa000000000001');
    expect(await methods()).toEqual([]);
    revokeSite(deps, 'aaaa000000000002');
    expect(await methods()).toEqual(['DELETE']);
    // the Pentadbir's cloud session still turns it off there
    expect((await r.act('solat-hari-ini', 'disable')).on).toBe(false);
    await r.drain();
    await r.act('solat-hari-ini', 'enable');
    expect((await methods()).filter((m) => m === 'PUT')).toEqual([]);
    r.db.prepare("UPDATE sites SET revoked_at = NULL WHERE box_id = 'aaaa000000000002'").run();
    expect(await methods()).toEqual(['PUT']);
  });

  it('removals are kept while the outbox is off, and everything is sent when it is on again', async () => {
    const r = await pictured();
    const solat = await r.act('solat-bulan', 'enable');
    const kept = await r.act('solat-hari-ini', 'enable');
    await r.drain();
    const feed = () => r.db.prepare("SELECT kind FROM worker_outbox WHERE key LIKE 'feed/%' ORDER BY id").all().map((x) => x.kind);
    r.speaker();
    r.app.publicPublisher.sweep();
    expect(feed()).toEqual(['feed_put', 'feed_photo_delete']);
    setOutboxOn(r.db, false);
    expect(feed()).toEqual(['feed_photo_delete']);
    await r.act('solat-bulan', 'disable');
    expect(feed()).toEqual(['feed_photo_delete', 'feed_delete']);
    // off again at the next start: still there
    setOutboxOn(r.db, false);
    setOutboxOn(r.db, true);
    r.app.publicPublisher.sweep();
    const hash = (item: string, v: { api?: string }) => `${FEED}${sha256hex(`${item}:${r.codeOf(v.api)}`)}`;
    // the kept removal goes in the pass after the document's
    const sent = [...(await r.drain()), ...(await r.drain())].map((c) => `${c.method} ${c.path}`);
    expect([...sent].sort()).toEqual([`DELETE ${r.photoPath(r.pid)}`, `DELETE ${hash('solat-bulan', solat)}`, `PUT ${r.docPath}`, `PUT ${hash('solat-hari-ini', kept)}`].sort());
    // an ordinary start with the outbox on sends nothing again
    setOutboxOn(r.db, true);
    expect(r.app.publicPublisher.sweep()).toBe(0);
  });

  it('a picture whose upload was dropped with the outbox, or refused, is sent again', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const r = await pictured();
    const recorded = () => JSON.parse(String(r.db.prepare('SELECT photos FROM public_items').get()!.photos)) as string[];
    const next = r.picture(90);
    r.speaker(next);
    r.app.publicPublisher.sweep();
    await r.pictures(); // its upload waits
    const fresh = recorded()[0]!;
    expect(fresh).not.toBe(r.pid);
    setOutboxOn(r.db, false);
    setOutboxOn(r.db, true);
    expect(recorded()).toEqual([]);
    // the old picture's removal is not lost, and nothing named is taken away before the new document
    expect(await r.drain()).toEqual([]);
    expect([...(await r.publish()), ...(await r.publish())].sort()).toEqual([`PUT ${r.photoPath(fresh)}`, `PUT ${r.docPath}`, `DELETE ${r.photoPath(r.pid)}`].sort());

    r.answer.of = (path) => (path.includes('/photo/') ? 413 : 204);
    r.speaker(r.picture(40));
    await r.pictures();
    await r.pictures();
    await r.drain();
    expect(recorded()).toEqual([]);
    r.answer.of = () => 204;
    r.lecture('k2');
    expect((await r.publish()).filter((c) => c.startsWith('PUT') && c.includes('/photo/'))).toHaveLength(1);
    expect(recorded()).toHaveLength(1);
  });

  it('an item turned off in the middle of a pass is not put back', async () => {
    const r = await rig();
    await r.act('solat-hari-ini', 'enable');
    const second = await r.act('solat-bulan', 'enable');
    const path = `${FEED}${sha256hex(`solat-bulan:${r.codeOf(second.api)}`)}`;
    let done = false;
    r.answer.of = (p) => {
      if (p.startsWith(FEED) && p !== path && !done) {
        done = true;
        r.db.prepare("UPDATE public_items SET code_hash = NULL, code_sealed = NULL WHERE item = 'solat-bulan'").run();
      }
      return 204;
    };
    const sent = [...(await r.drain()), ...(await r.drain())];
    expect(sent.filter((c) => c.path === path).map((c) => c.method)).toEqual(['DELETE']);
  });

  it('a new month sends documents and pictures again, also when nothing changed', async () => {
    const r = await pictured();
    putItem(r.db, 'kuliah', kuliah({ id: 'k9', date: '2027-01-05' }), 'local', undefined, 'sdm');
    await r.publish();
    r.clock.t = klInstant('2027-01-01', '00:01').getTime();
    expect(await r.publish()).toEqual([`PUT ${r.photoPath(r.pid)}`, `PUT ${r.docPath}`]);
    expect(await r.publish()).toEqual([]);
  });

  it('the same document is not sent twice; the month follows the surau time zone', async () => {
    const r = await rig();
    putFeature(r.db, 'location', { latitude: 21.4, longitude: 39.8, timezone: 'Asia/Riyadh' }, 'test', undefined, 'sdm');
    await r.act('solat-bulan', 'enable');
    const doc = r.docs(await r.drain())[0]! as any;
    expect(doc.tz).toBe('Asia/Riyadh');
    r.clock.t += 60_000;
    r.db.exec('UPDATE public_items SET dirty = 1');
    expect(r.app.publicPublisher.sweep()).toBe(0);
    expect(r.db.prepare('SELECT dirty FROM public_items').get()!.dirty).toBe(0);
    // midnight in Kuala Lumpur is still the old month there
    r.clock.t = klInstant('2027-01-01', '00:01').getTime();
    expect(r.app.publicPublisher.sweep()).toBe(0);
    r.clock.t = klInstant('2027-01-01', '05:01').getTime();
    expect(r.app.publicPublisher.sweep()).toBe(1);
    expect(r.docs(await r.drain())[0]!.data.days[0].date).toBe('2027-01-01');
  });

  it('a surau without prayer data still publishes, with no days; its data arriving sends it', async () => {
    const r = await rig();
    r.db.exec("DELETE FROM prayer_days WHERE surau_id = 'sdm'");
    await r.act('solat-bulan', 'enable');
    expect(r.docs(await r.drain())[0]!.data.days).toEqual([]);
    r.db.exec("INSERT INTO change_log (surau_id, at, actor, entity, entity_id) VALUES ('sdm', 'x', 't', 'prayer_days', 'SGR01')");
    expect(r.db.prepare('SELECT dirty FROM public_items').get()!.dirty).toBe(1);
  });

  it('a live that starts, changes privacy or ends is queued with the notice itself', async () => {
    const r = await rig();
    const site = insertSite(r.db, { boxId: 'aaaa000000000001' });
    await r.act('siaran-langsung', 'enable');
    await r.act('solat-hari-ini', 'enable');
    await r.drain();
    r.db.exec("UPDATE public_items SET dirty = 1, doc_hash = NULL WHERE item = 'solat-hari-ini'");
    const push = async (body: object) => {
      expect((await r.app.inject({ method: 'PUT', url: '/api/sync/live-notice', headers: site.headers, payload: body })).statusCode).toBe(200);
      return r.docs(await r.drain()).map((d) => d.data);
    };
    const live = { active: true, videoId: 'dQw4w9WgXcQ', startedAt: '2026-12-24T01:55:00.000Z', privacy: 'public' };
    expect(await push(live)).toMatchObject([{ live: true, videoId: 'dQw4w9WgXcQ' }]);
    // the box's renewal moves the end, so it goes out before the old one passes
    r.clock.t += 2 * 60_000;
    expect(await push(live)).toMatchObject([{ live: true, expiresAt: new Date(r.clock.t + 5 * 60_000).toISOString() }]);
    expect((await push({ ...live, privacy: 'unlisted' }))[0]).not.toHaveProperty('videoId');
    expect(await push({ active: false })).toEqual([{ live: false }]);
    expect(await push(live)).toMatchObject([{ live: true }]);
    expect(await push({ ...live, privacy: 'private' })).toEqual([{ live: false }]);
  });
});

describe('surau website items: the edge refuses, and what the phone is told', () => {
  it.each([400, 401, 404, 413, 500, 503, 'timeout'] as const)('%s: failed on the phone, the others still go, and it is tried again', async (status) => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const r = await rig();
    const bad = await r.act('solat-hari-ini', 'enable');
    await r.act('solat-bulan', 'enable');
    expect(await r.stateOf('solat-hari-ini')).toMatchObject({ state: 'waiting' });
    expect(await r.stateOf('solat-hari-ini')).not.toHaveProperty('publishedAt');
    const badPath = `/_admin/feed/${sha256hex(`solat-hari-ini:${r.codeOf(bad.api)}`)}`;
    r.answer.of = (path) => (path === badPath ? status : 204);
    insertSite(r.db, { boxId: 'aaaa000000000001' });
    r.db.prepare("INSERT INTO worker_outbox (kind, key, body, created_at) VALUES ('dirty', 'dirty/aaaa000000000001', '{\"seq\":1}', 'x') ON CONFLICT(key) DO NOTHING").run();
    r.edge.length = 0;
    await r.app.workerOutbox!.drain();
    const paths = r.edge.splice(0).map((c) => c.path);
    expect(paths.slice(-2)[0], 'the items go after everything else').toBe(badPath);
    expect(paths).toContain('/_admin/dirty/aaaa000000000001');
    expect(await r.stateOf('solat-hari-ini')).toMatchObject({ state: 'failed' });
    expect(await r.stateOf('solat-hari-ini')).not.toHaveProperty('publishedAt');
    expect(await r.stateOf('solat-bulan')).toMatchObject({ state: 'live', publishedAt: new Date(r.clock.t).toISOString() });
    expect((await r.stateOf('kuliah-bulan')).state).toBeUndefined();
    r.answer.of = () => 204;
    expect(await r.drain()).toEqual([]);
    r.clock.t += 61 * 60_000;
    expect((await r.drain()).map((c) => c.path)).toEqual([badPath]);
    expect(await r.stateOf('solat-hari-ini')).toMatchObject({ state: 'live' });
  });
});

describe('surau website items: limits', () => {
  it('20 changes an hour for a surau; turning off is never refused', async () => {
    const r = await rig();
    await r.act('solat-bulan', 'enable');
    for (let i = 0; i < 19; i++) await r.act('solat-bulan', 'rotate');
    const post = (item: string, action: string) => r.call(r.admin, 'POST', `/api/public-items/${item}/${action}`, { pin: TEST_PIN });
    for (const res of [
      await post('solat-bulan', 'rotate'),
      await post('kuliah-bulan', 'enable'),
      await r.call(r.admin, 'PUT', '/api/public-items/solat-bulan/sites', { pin: TEST_PIN, sites: [] }),
    ]) {
      expect([res.statusCode, res.json().code]).toEqual([429, 'too_many_changes']);
      expect(Number(res.headers['retry-after'])).toBeGreaterThan(0);
    }
    expect((await post('solat-bulan', 'disable')).statusCode).toBe(200);
    // another surau has its own count
    r.db.prepare('INSERT INTO suraus (id, name, created_at, created_by) VALUES (?, ?, ?, ?)').run('other', 'Surau Lain', 'x', 'test');
    await r.act('solat-bulan', 'enable', await loginAs(r.app, 'admin', TEST_PIN, 'other'));
    r.clock.t += 61 * 60_000;
    expect((await post('solat-bulan', 'enable')).statusCode).toBe(200);
  });

  it('wrong PINs count toward the lock of signing in, and a right one clears them', async () => {
    const r = await rig();
    putFeature(r.db, 'appLock', { enabled: true }, 'test', undefined, 'sdm');
    const user = () => r.db.prepare('SELECT pin_fail_count AS n, pin_locked_until AS until, lock_round AS round FROM users WHERE id = ?').get(r.admin.userId)!;
    const wrong = () => r.call(r.admin, 'POST', '/api/public-items/solat-bulan/enable', { pin: '111222' });
    expect((await wrong()).statusCode).toBe(401);
    expect(user().n).toBe(1);
    await r.act('solat-bulan', 'enable');
    expect(user()).toEqual({ n: 0, until: null, round: 0 });
    for (let i = 0; i < 4; i++) expect((await wrong()).json().code).toBe('wrong_pin');
    const locked = await wrong();
    expect([locked.statusCode, locked.json().code]).toEqual([423, 'locked']);
    expect(user()).toEqual({ n: 0, until: new Date(r.clock.t + 15 * 60_000).toISOString(), round: 1 });
    // the lock outlives a restart, also for the right PIN
    const app = await r.restart();
    const right = await app.inject({ method: 'POST', url: '/api/public-items/solat-bulan/rotate', headers: r.admin.headers, payload: { pin: TEST_PIN } });
    expect(right.statusCode).toBe(423);
  });
});

describe('surau website items: posts marked for the website', () => {
  const poster = (o: Record<string, unknown> = {}) => ({ id: 'a1', title: 'Label dalaman', days: ['umum'], order: 1, ...o });
  const mark = (r: Awaited<ReturnType<typeof rig>>, kind: string, id: string, surauId = 'sdm') =>
    r.db.prepare('INSERT INTO public_posts (surau_id, kind, item_id, marked_at) VALUES (?, ?, ?, ?)').run(surauId, kind, id, '2026-12-24T00:00:00Z');
  const picture = (r: Awaited<ReturnType<typeof rig>>, width = 1600, height = 900, shade = 120): string => {
    const png = encodePng({ width, height, data: new Uint8Array(width * height * 4).fill(shade) });
    const a = putAsset(r.db, r.cloud.dir, png, 'image/png', 'test');
    r.db.prepare('INSERT INTO surau_assets (surau_id, asset_id, bytes, created_at) VALUES (?, ?, ?, ?)').run('sdm', a.id, png.length, 'x');
    return a.id;
  };
  const latest = async (r: Awaited<ReturnType<typeof rig>>) => {
    r.app.publicPublisher.sweep();
    return r.docs(await r.drain()).filter((d) => d.item === 'hebahan').at(-1)?.data.posts;
  };

  it('nothing is shown until a post is marked, and only the marked one is', async () => {
    const r = await rig();
    putItem(r.db, 'pengumuman', { id: 'n1', title: 'Gotong-royong', body: 'Baris satu\nBaris dua', from: '2026-12-20', to: '2026-12-30', priority: 1 }, 'local', undefined, 'sdm');
    putItem(r.db, 'pengumuman', { id: 'n2', title: 'Rahsia', body: 'x', from: '2026-12-20', to: '2026-12-30', priority: 3 }, 'local', undefined, 'sdm');
    await r.act('hebahan', 'enable');
    expect(r.docs(await r.drain())[0]!.data).toEqual({ posts: [] });
    mark(r, 'pengumuman', 'n1');
    expect(await latest(r)).toEqual([{ kind: 'pengumuman', from: '2026-12-20', to: '2026-12-30', title: 'Gotong-royong', text: 'Baris satu\nBaris dua' }]);
    r.db.prepare('DELETE FROM public_posts').run();
    expect(await latest(r)).toEqual([]);
  });

  it('announcements, programmes, posters; a cancelled or past one is left out; a poster label never goes out', async () => {
    const r = await rig();
    const pic = picture(r);
    putItem(r.db, 'poster', poster({ assetId: pic, days: ['jumaat', 'ahad'], from: '2026-12-01' }), 'local', undefined, 'sdm');
    putItem(r.db, 'poster', poster({ id: 'a2', assetId: pic, to: '2026-12-23' }), 'local', undefined, 'sdm');
    putItem(r.db, 'programKhas', { id: 'g1', title: 'Israk', at: '2026-12-26T20:00', showFrom: '2026-12-20', showTo: '2026-12-26', status: 'aktif', note: 'Jamuan ringan' }, 'local', undefined, 'sdm');
    putItem(r.db, 'programKhas', { id: 'g2', title: 'Batal', at: '2026-12-26T20:00', showFrom: '2026-12-20', showTo: '2026-12-26', status: 'batal' }, 'local', undefined, 'sdm');
    putItem(r.db, 'programKhas', { id: 'g3', title: 'Jualan', at: '2026-12-27T23:59', showFrom: '2026-12-20', showTo: '2026-12-27', status: 'aktif' }, 'local', undefined, 'sdm');
    putItem(r.db, 'pengumuman', { id: 'n1', title: 'Biasa', body: 'b', from: '2026-12-20', to: '2026-12-30', priority: 1 }, 'local', undefined, 'sdm');
    putItem(r.db, 'pengumuman', { id: 'n2', title: 'Penting', body: 'p', from: '2026-12-21', to: '2026-12-30', priority: 3 }, 'local', undefined, 'sdm');
    for (const [k, i] of [['poster', 'a1'], ['poster', 'a2'], ['programKhas', 'g1'], ['programKhas', 'g2'], ['programKhas', 'g3'], ['pengumuman', 'n1'], ['pengumuman', 'n2']] as const) mark(r, k, i);
    await r.act('hebahan', 'enable');
    // a poster waits for its picture
    expect(r.docs(await r.drain())[0]!.data.posts.map((p: any) => p.title)).toEqual(['Penting', 'Biasa', 'Israk', 'Jualan']);
    expect(await r.pictures()).toBe(1);
    const sent = await r.drain();
    const posts = r.docs(sent).at(-1)!.data.posts;
    expect(posts[2]).toEqual({ kind: 'programKhas', from: '2026-12-20', to: '2026-12-26', until: klInstant('2026-12-26', '20:05').toISOString(), title: 'Israk', date: '2026-12-26', time: '20:00', text: 'Jamuan ringan' });
    expect(posts[3]).not.toHaveProperty('time');
    expect(posts.slice(4)).toEqual([{ kind: 'poster', from: '2026-12-01', days: ['jumaat', 'ahad'], photo: expect.stringMatching(/^[a-z2-7]{16}$/) }]);
    const text = sent.filter((c) => !c.path.includes('/photo/')).map((c) => c.body.toString()).join('');
    for (const secret of ['Label dalaman', pic, 'Batal']) expect(text).not.toContain(secret);
    // large enough to read, small enough for the edge
    const photo = sent.find((c) => c.path.endsWith(posts[4].photo))!;
    expect(photo.body.length).toBeLessThanOrEqual(128 * 1024);
    expect(decodeImage(photo.body).width).toBe(1080);
  });

  it('a changed post is sent again, a changed lecture sends nothing, and a deleted post loses its mark for good', async () => {
    const r = await rig();
    const news = { id: 'n1', title: 'Satu', body: 'x', from: '2026-12-20', to: '2026-12-30', priority: 1 };
    putItem(r.db, 'pengumuman', news, 'local', undefined, 'sdm');
    mark(r, 'pengumuman', 'n1');
    await r.act('hebahan', 'enable');
    await r.drain();
    seed(r);
    expect(r.app.publicPublisher.sweep()).toBe(0);
    putItem(r.db, 'pengumuman', { ...news, title: 'Dua' }, 'local', undefined, 'sdm');
    expect((await latest(r))[0].title).toBe('Dua');
    deleteItem(r.db, 'pengumuman', 'n1', 'local', undefined, 'sdm');
    expect(await latest(r)).toEqual([]);
    expect(r.db.prepare('SELECT COUNT(*) AS n FROM public_posts').get()!.n).toBe(0);
  });

  it("another surau's mark shows nothing here", async () => {
    const r = await rig();
    putItem(r.db, 'pengumuman', { id: 'n1', title: 'Satu', body: 'x', from: '2026-12-20', to: '2026-12-30', priority: 1 }, 'local', undefined, 'sdm');
    mark(r, 'pengumuman', 'n1', 'lain00000000');
    await r.act('hebahan', 'enable');
    expect(r.docs(await r.drain())[0]!.data.posts).toEqual([]);
  });

  it('a speaker picture and a poster of the same file are two pictures', async () => {
    const r = await rig();
    const pic = picture(r, 1200, 1200);
    seed(r, 'sdm', pic);
    putItem(r.db, 'poster', poster({ assetId: pic }), 'local', undefined, 'sdm');
    mark(r, 'poster', 'a1');
    await r.act('hebahan', 'enable');
    await r.act('kuliah-bulan', 'enable');
    expect(await r.pictures()).toBe(2);
    const widths = (await r.drain()).filter((c) => c.path.includes('/photo/')).map((c) => decodeImage(c.body).width);
    expect(widths.sort((a, b) => a - b)).toEqual([512, 1080]);
  });
});

describe('surau website items: the mark "Papar di laman web"', () => {
  type Rig = Awaited<ReturnType<typeof rig>>;
  const news = (id: string, title = 'Gotong-royong') => ({ id, title, body: 'x', from: '2026-12-20', to: '2026-12-30', priority: 1 });
  const put = (r: Rig, id: string, surauId = 'sdm') => putItem(r.db, 'pengumuman', news(id), 'local', undefined, surauId);
  const set = (r: Rig, path: string, payload: object = { show: true, pin: TEST_PIN }, who = r.admin) => r.call(who, 'PUT', `/api/public-posts/${path}`, payload);
  const read = async (r: Rig, who = r.admin) => (await r.call(who, 'GET', '/api/public-posts')).json() as Record<string, unknown>;
  const list = async (r: Rig, who = r.admin) => ({ posts: (await read(r, who)).posts });
  const marked = async (r: Rig, who = r.admin) =>
    ((await r.call(who, 'GET', '/api/public-items')).json() as { items: { item: string; marked?: number }[] }).items.find((i) => i.item === 'hebahan')!.marked;
  const rows = (r: Rig) => r.db.prepare('SELECT surau_id, kind, item_id FROM public_posts ORDER BY surau_id, kind, item_id').all();
  const hold = (r: Rig, shade: number, surauId = 'sdm'): string => {
    const png = encodePng({ width: 40, height: 40, data: new Uint8Array(40 * 40 * 4).fill(shade) });
    const a = putAsset(r.db, r.cloud.dir, png, 'image/png', 'test');
    r.db.prepare('INSERT OR IGNORE INTO surau_assets (surau_id, asset_id, bytes, created_at) VALUES (?, ?, ?, ?)').run(surauId, a.id, png.length, 'x');
    return a.id;
  };
  const audits = (r: Rig) => r.db.prepare("SELECT surau_id, entity_id, after_json, actor FROM change_log WHERE entity = 'public-posts' ORDER BY id").all();
  const other = async (r: Rig) => {
    r.db.prepare('INSERT INTO suraus (id, name, created_at, created_by) VALUES (?, ?, ?, ?)').run('other', 'Surau Lain', 'x', 'test');
    return loginAs(r.app, 'admin', TEST_PIN, 'other');
  };

  it('Ya and Tidak: listed, counted, audited and published at once', async () => {
    const r = await rig();
    put(r, 'n1');
    putItem(r.db, 'poster', { id: 'A1', title: 'Label', days: ['umum'], order: 1, assetId: hold(r, 10) }, 'local', undefined, 'sdm');
    putItem(r.db, 'programKhas', { id: 'g1', title: 'Israk', at: '2026-12-26T20:00', showFrom: '2026-12-20', showTo: '2026-12-26', status: 'aktif' }, 'local', undefined, 'sdm');
    await r.act('hebahan', 'enable');
    await r.drain();
    expect(await list(r)).toEqual({ posts: [] });
    expect(await marked(r)).toBe(0);
    const yes = await set(r, 'pengumuman/n1');
    expect([yes.statusCode, yes.json(), yes.headers['cache-control']]).toEqual([200, { kind: 'pengumuman', id: 'n1', show: true, picture: 'none' }, 'no-store']);
    // no sweep: the route publishes
    expect(r.docs(await r.drain())[0]!.data.posts.map((p: any) => p.title)).toEqual(['Gotong-royong']);
    expect((await set(r, 'poster/A1')).statusCode).toBe(200);
    expect((await set(r, 'programKhas/g1')).statusCode).toBe(200);
    const got = await r.call(r.admin, 'GET', '/api/public-posts');
    expect(got.headers['cache-control']).toBe('no-store');
    expect(got.json()).toEqual({ posts: [{ kind: 'pengumuman', id: 'n1', picture: 'none' }, { kind: 'poster', id: 'A1', picture: 'waiting' }, { kind: 'programKhas', id: 'g1', picture: 'none' }], itemOn: true, asleep: false, state: 'waiting' });
    expect(await marked(r)).toBe(3);
    await r.drain();
    const no = await set(r, 'pengumuman/n1', { show: false, pin: TEST_PIN });
    expect([no.statusCode, no.json()]).toEqual([200, { kind: 'pengumuman', id: 'n1', show: false }]);
    expect(r.docs(await r.drain())[0]!.data.posts.map((p: any) => p.title)).toEqual(['Israk']);
    const actor = `user:${r.admin.userId}`;
    expect(audits(r)).toEqual([
      { surau_id: 'sdm', entity_id: 'pengumuman/n1', after_json: '{"event":"show"}', actor },
      { surau_id: 'sdm', entity_id: 'poster/A1', after_json: '{"event":"show"}', actor },
      { surau_id: 'sdm', entity_id: 'programKhas/g1', after_json: '{"event":"show"}', actor },
      { surau_id: 'sdm', entity_id: 'pengumuman/n1', after_json: '{"event":"hide"}', actor },
    ]);
    // only the hebahan row has the count
    const items = (await r.call(r.admin, 'GET', '/api/public-items')).json().items as object[];
    expect(items.filter((i) => 'marked' in i)).toHaveLength(1);
  });

  it('allowed while the item is off: nothing goes out until it is on', async () => {
    const r = await rig();
    put(r, 'n1');
    expect((await set(r, 'pengumuman/n1')).statusCode).toBe(200);
    r.app.publicPublisher.sweep();
    expect(await r.drain()).toEqual([]);
    expect(await marked(r)).toBe(1);
    await r.act('hebahan', 'enable');
    expect(r.docs(await r.drain())[0]!.data.posts).toHaveLength(1);
  });

  it('refuses other kinds, a show that is not a boolean, and a post that is not here', async () => {
    const r = await rig();
    seed(r);
    put(r, 'n1');
    put(r, 'n2');
    deleteItem(r.db, 'pengumuman', 'n2', 'local', undefined, 'sdm');
    const answer = async (path: string, payload?: object) => {
      const res = await set(r, path, payload);
      return [res.statusCode, res.json().code];
    };
    for (const kind of ['kuliah', 'penceramah', 'Poster', 'constructor']) expect(await answer(`${kind}/k1`), kind).toEqual([404, 'not_found']);
    for (const show of ['true', 1, 0, null, undefined, [true]]) expect(await answer('pengumuman/n1', { show, pin: TEST_PIN }), String(show)).toEqual([400, 'bad_request']);
    // never here, deleted, of another kind, in other letters
    for (const path of ['pengumuman/tiada', 'pengumuman/n2', 'poster/n1', 'pengumuman/N1', 'pengumuman/n1%20']) expect(await answer(path), path).toEqual([404, 'not_synced']);
    for (const path of ['pengumuman/n1%2Fx', 'pengumuman/..', 'pengumuman/n1/x']) expect([400, 403, 404], path).toContain((await set(r, path)).statusCode);
    // Tidak always succeeds, and changes nothing here
    for (const path of ['pengumuman/tiada', 'pengumuman/n2', 'pengumuman/n1']) expect((await set(r, path, { show: false, pin: TEST_PIN })).statusCode, path).toBe(200);
    expect(rows(r)).toEqual([]);
    expect(audits(r)).toEqual([]);
  });

  it('is for whoever may edit posts, and asks the PIN before anything is told about the post', async () => {
    const r = await rig();
    put(r, 'n1');
    putFeature(r.db, 'appLock', { enabled: true }, 'test', undefined, 'sdm');
    for (const role of ['treasurer', 'live', 'ajk', 'support'] as const) {
      const who = await loginAs(r.app, role);
      for (const url of ['/api/public-posts', '/api/public-items']) expect((await r.call(who, 'GET', url)).statusCode, role).toBe(403);
      for (const show of [true, false]) expect((await set(r, 'pengumuman/n1', { show, pin: TEST_PIN }, who)).statusCode, role).toBe(403);
    }
    expect([401, 403]).toContain((await r.app.inject({ method: 'GET', url: '/api/public-posts' })).statusCode);
    expect([401, 403]).toContain((await r.app.inject({ method: 'PUT', url: '/api/public-posts/pengumuman/n1', payload: { show: true, pin: TEST_PIN } })).statusCode);
    for (const id of ['n1', 'tiada']) {
      for (const show of [true, false, 'x']) {
        const none = await set(r, `pengumuman/${id}`, { show });
        expect([none.statusCode, none.json().code]).toEqual([400, 'pin_required']);
      }
    }
    for (const show of [true, false]) {
      const wrong = await set(r, 'pengumuman/n1', { show, pin: '111222' });
      expect([wrong.statusCode, wrong.json().code]).toEqual([401, 'wrong_pin']);
    }
    expect(r.db.prepare('SELECT pin_fail_count AS n FROM users WHERE id = ?').get(r.admin.userId)!.n).toBe(2);
    expect(rows(r)).toEqual([]);
    expect((await set(r, 'pengumuman/n1')).statusCode).toBe(200);
  });

  it('Media marks, unmarks and reads what the row needs, but never the item, its code or its address', async () => {
    const r = await rig();
    put(r, 'n1');
    const media = await loginAs(r.app, 'media');
    expect(await read(r, media)).toEqual({ posts: [], itemOn: false, asleep: false, state: 'off' });
    const on = await r.act('hebahan', 'enable');
    await r.drain();
    const yes = await set(r, 'pengumuman/n1', undefined, media);
    expect([yes.statusCode, yes.json()]).toEqual([200, { kind: 'pengumuman', id: 'n1', show: true, picture: 'none' }]);
    expect(audits(r).at(-1)).toMatchObject({ entity_id: 'pengumuman/n1', actor: `user:${media.userId}` });
    expect(await read(r, media)).toMatchObject({ itemOn: true, state: 'waiting' });
    expect(r.docs(await r.drain())[0]!.data.posts).toHaveLength(1);
    const got = await r.call(media, 'GET', '/api/public-posts');
    expect(got.json()).toEqual({ posts: [{ kind: 'pengumuman', id: 'n1', picture: 'none' }], itemOn: true, asleep: false, state: 'live' });
    expect(got.body).not.toContain(r.codeOf(on.api));
    expect((await set(r, 'pengumuman/n1', { show: false, pin: TEST_PIN }, media)).statusCode).toBe(200);
    // the menu WEB API stays the Pentadbir's
    expect((await r.call(media, 'GET', '/api/public-items')).statusCode).toBe(403);
    for (const action of ['enable', 'disable', 'rotate']) expect((await r.call(media, 'POST', `/api/public-items/hebahan/${action}`, { pin: TEST_PIN })).statusCode, action).toBe(403);
    expect((await r.call(media, 'PUT', '/api/public-items/hebahan/sites', { pin: TEST_PIN, sites: [] })).statusCode).toBe(403);
    // the person's own PIN rule
    putFeature(r.db, 'appLock', { enabled: true }, 'test', undefined, 'sdm');
    const none = await set(r, 'pengumuman/n1', { show: true }, media);
    expect(none.json().code ?? none.statusCode).toBe('pin_required');
  });

  it('with `expect`, marks only the version the person saved', async () => {
    const r = await rig();
    await r.act('hebahan', 'enable');
    await r.drain();
    const old = { ...news('n1', 'Lama'), pictureAssetId: hold(r, 10) };
    putItem(r.db, 'pengumuman', old, 'local', undefined, 'sdm');
    const saved = { ...old, title: 'Baharu' };
    const expecting = async (expected: unknown, path = 'pengumuman/n1') => {
      const res = await set(r, path, { show: true, pin: TEST_PIN, expect: expected });
      return [res.statusCode, res.json().code ?? 'ok'];
    };
    r.app.publicPublisher.sweep();
    await r.drain();
    const before = r.db.prepare('SELECT COUNT(*) AS n FROM change_log').get()!.n;
    const { pictureAssetId: _p, ...without } = old;
    const wrong: unknown[] = [saved, without, { ...old, priority: 2 }, { ...old, pictureAssetId: { asset: old.pictureAssetId, rotate: 90 } }, { ...old, id: 'n2' }];
    const invalid: unknown[] = [null, 'x', 5, [], {}, { ...old, title: 5 }, { ...old, extra: 1 }];
    // more often than the hourly limit: none of it is counted
    for (const e of [...wrong, ...invalid, ...Array.from({ length: 60 }, () => saved)]) expect(await expecting(e), JSON.stringify(e)).toEqual([404, 'not_synced']);
    expect(rows(r)).toEqual([]);
    r.app.publicPublisher.sweep();
    expect(await r.drain()).toEqual([]);
    expect(r.db.prepare('SELECT COUNT(*) AS n FROM change_log').get()!.n).toBe(before);
    // the cloud receives it: other key order, spaces the save trims, and a stamp make no difference
    putItem(r.db, 'pengumuman', saved, 'local', undefined, 'sdm');
    const turned = Object.fromEntries(Object.entries({ ...saved, title: ' Baharu ', updatedAt: 'x', updatedBy: 'y' }).reverse());
    expect(await expecting(turned)).toEqual([200, 'ok']);
    expect(r.docs(await r.drain()).at(-1)!.data.posts.map((p: any) => p.title)).toEqual(['Baharu']);
    // marked already: a plain repeat, whatever it says
    expect(await expecting({ ...saved, title: 'Lagi' })).toEqual([200, 'ok']);
    expect(await expecting(null)).toEqual([200, 'ok']);
    expect(await expecting(saved, 'pengumuman/tiada')).toEqual([404, 'not_synced']);
    // Tidak never waits for a version
    expect((await set(r, 'pengumuman/n1', { show: false, pin: TEST_PIN, expect: 'x' })).statusCode).toBe(200);
    // a poster and a programme are cleaned the same way
    const poster = { id: 'a1', title: 'Label', days: ['umum'], order: 1, assetId: { asset: hold(r, 20), crop: { x: 0, y: 0, w: 0.5, h: 1 } } };
    const programme = { id: 'g1', title: 'Israk', at: '2026-12-26T20:00', showFrom: '2026-12-20', showTo: '2026-12-26', status: 'aktif' };
    putItem(r.db, 'poster', poster, 'local', undefined, 'sdm');
    putItem(r.db, 'programKhas', programme, 'local', undefined, 'sdm');
    expect(await expecting({ ...poster, assetId: poster.assetId.asset }, 'poster/a1')).toEqual([404, 'not_synced']);
    expect(await expecting(poster, 'poster/a1')).toEqual([200, 'ok']);
    expect(await expecting({ ...programme, status: 'batal' }, 'programKhas/g1')).toEqual([404, 'not_synced']);
    expect(await expecting(programme, 'programKhas/g1')).toEqual([200, 'ok']);
  });

  it('tells when the website has not taken the latest: failed from the first try, and the old one is kept on trying', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const r = await rig();
    const state = async () => (await read(r)).state;
    put(r, 'n1');
    put(r, 'n2');
    await set(r, 'pengumuman/n1');
    expect(await state()).toBe('off');
    await r.act('hebahan', 'enable');
    expect(await state()).toBe('waiting');
    await r.drain();
    expect(await state()).toBe('live');
    r.answer.of = () => 'timeout';
    expect((await set(r, 'pengumuman/n1', { show: false, pin: TEST_PIN })).statusCode).toBe(200);
    expect(await state()).toBe('waiting');
    // not withdrawn: the same document again and again
    for (let i = 0; i < 12; i++) {
      expect((await r.drain()).map((c) => c.method)).toEqual(['PUT']);
      expect(await state()).toBe('failed');
      r.clock.t += 11 * 60_000;
    }
    r.answer.of = () => 204;
    expect(r.docs(await r.drain())[0]!.data.posts).toEqual([]);
    expect(await state()).toBe('live');
    // refused for good, and the withdrawal does not get through either: still failed when a new document is in line
    await set(r, 'pengumuman/n2');
    r.answer.of = () => (r.edge.at(-1)!.method === 'DELETE' ? 503 : 400);
    await r.drain();
    await r.drain();
    put(r, 'n1');
    await set(r, 'pengumuman/n1');
    expect(await state()).toBe('failed');
  });

  it("another surau's post answers as a missing one, and its marks are neither seen nor removed", async () => {
    const r = await rig();
    const them = await other(r);
    put(r, 'theirs', 'other');
    put(r, 'both');
    put(r, 'both', 'other');
    const missing = await set(r, 'pengumuman/tiada');
    const foreign = await set(r, 'pengumuman/theirs');
    expect([foreign.statusCode, foreign.body]).toEqual([missing.statusCode, missing.body]);
    for (const id of ['theirs', 'both']) expect((await set(r, `pengumuman/${id}`, undefined, them)).statusCode).toBe(200);
    // also once it is marked there
    expect((await set(r, 'pengumuman/theirs')).body).toBe(missing.body);
    expect(await list(r)).toEqual({ posts: [] });
    expect(await marked(r)).toBe(0);
    for (const id of ['theirs', 'both']) expect((await set(r, `pengumuman/${id}`, { show: false, pin: TEST_PIN })).statusCode).toBe(200);
    expect(await list(r, them)).toEqual({ posts: [{ kind: 'pengumuman', id: 'both', picture: 'none' }, { kind: 'pengumuman', id: 'theirs', picture: 'none' }] });
    expect(audits(r).map((a) => a.surau_id)).toEqual(['other', 'other']);
    // the same id in both: each its own
    expect((await set(r, 'pengumuman/both')).statusCode).toBe(200);
    expect((await set(r, 'pengumuman/both', { show: false, pin: TEST_PIN }, them)).statusCode).toBe(200);
    expect(rows(r)).toEqual([
      { surau_id: 'other', kind: 'pengumuman', item_id: 'theirs' },
      { surau_id: 'sdm', kind: 'pengumuman', item_id: 'both' },
    ]);
  });

  it('a mark left on a deleted post is neither listed nor counted', async () => {
    const r = await rig();
    put(r, 'n1');
    await set(r, 'pengumuman/n1');
    deleteItem(r.db, 'pengumuman', 'n1', 'local', undefined, 'sdm');
    r.db.prepare("INSERT INTO public_posts (surau_id, kind, item_id, marked_at) VALUES ('sdm', 'pengumuman', 'n1', 'x')").run();
    expect(await list(r)).toEqual({ posts: [] });
    expect(await marked(r)).toBe(0);
  });

  it('60 marks an hour, apart from the 20 changes of the items; Tidak, a repeat and a refusal are not counted', async () => {
    const r = await rig();
    put(r, 'n0');
    put(r, 'n1');
    await r.act('hebahan', 'enable');
    for (let i = 0; i < 19; i++) await r.act('solat-bulan', i === 0 ? 'enable' : 'rotate');
    expect((await r.call(r.admin, 'POST', '/api/public-items/hebahan/rotate', { pin: TEST_PIN })).statusCode).toBe(429);
    expect((await set(r, 'pengumuman/n0')).statusCode).toBe(200);
    await r.drain();
    const before = audits(r).length;
    for (let i = 0; i < 70; i++) {
      expect((await set(r, 'pengumuman/n0')).statusCode).toBe(200);
      expect((await set(r, 'pengumuman/tiada')).statusCode).toBe(404);
      expect((await set(r, 'pengumuman/n1', { show: false, pin: TEST_PIN })).statusCode).toBe(200);
    }
    expect(audits(r)).toHaveLength(before);
    expect(await r.drain()).toEqual([]);
    const two = await loginAs(r.app, 'media');
    for (let i = 0; i < 59; i++) {
      expect((await set(r, 'pengumuman/n1', undefined, i % 2 ? r.admin : two)).statusCode).toBe(200);
      expect((await set(r, 'pengumuman/n1', { show: false, pin: TEST_PIN })).statusCode).toBe(200);
    }
    const over = await set(r, 'pengumuman/n1');
    expect([over.statusCode, over.json().code]).toEqual([429, 'too_many_changes']);
    expect(Number(over.headers['retry-after'])).toBeGreaterThan(0);
    // what is shown already stays Ya, and can always be taken away
    expect((await set(r, 'pengumuman/n0')).statusCode).toBe(200);
    expect((await set(r, 'pengumuman/n0', { show: false, pin: TEST_PIN })).statusCode).toBe(200);
    // the items are not held back by the marks
    r.clock.t += 25 * 60 * 60_000;
    const nextDay = await loginAs(r.app, 'admin');
    const nextTwo = await loginAs(r.app, 'media');
    for (let i = 0; i < 60; i++) {
      expect((await set(r, 'pengumuman/n1', undefined, i % 2 ? nextTwo : nextDay)).statusCode).toBe(200);
      await set(r, 'pengumuman/n1', { show: false, pin: TEST_PIN }, nextDay);
    }
    expect((await set(r, 'pengumuman/n1', undefined, nextDay)).statusCode).toBe(429);
    await r.act('hebahan', 'rotate', nextDay);
  });

  it('100 new marks a day; a mark can always be taken away', async () => {
    const r = await rig();
    put(r, 'n0');
    put(r, 'n1');
    expect((await set(r, 'pengumuman/n0')).statusCode).toBe(200);
    const two = await loginAs(r.app, 'media');
    let three = two;
    for (let i = 1; i < 100; i++) {
      if (i === 60) r.clock.t += 61 * 60_000;
      if (i === 80) three = await loginAs(r.app, 'media');
      expect((await set(r, 'pengumuman/n1', undefined, i < 50 ? r.admin : i < 80 ? two : three)).statusCode).toBe(200);
      expect((await set(r, 'pengumuman/n1', { show: false, pin: TEST_PIN })).statusCode).toBe(200);
    }
    r.clock.t += 61 * 60_000;
    const over = await set(r, 'pengumuman/n1', undefined, await loginAs(r.app, 'admin'));
    expect([over.statusCode, over.json().code]).toEqual([429, 'too_many_changes']);
    expect(Number(over.headers['retry-after'])).toBeGreaterThan(20 * 3600);
    expect((await set(r, 'pengumuman/n0', { show: false, pin: TEST_PIN })).statusCode).toBe(200);
    r.clock.t += 22 * 60 * 60_000;
    expect((await set(r, 'pengumuman/n1', undefined, await loginAs(r.app, 'admin'))).statusCode).toBe(200);
  });

  it('50 new marks a day for one person; a refusal takes no slot of the other limits', async () => {
    const r = await rig();
    put(r, 'n1');
    const two = await loginAs(r.app, 'media');
    const cycle = async (who: typeof r.admin) => {
      const res = await set(r, 'pengumuman/n1', undefined, who);
      await set(r, 'pengumuman/n1', { show: false, pin: TEST_PIN }, who);
      return res.statusCode;
    };
    for (let i = 0; i < 50; i++) expect(await cycle(r.admin)).toBe(200);
    for (let i = 0; i < 20; i++) expect(await cycle(r.admin)).toBe(429);
    // the surau still has 10 left this hour and 50 left today
    for (let i = 0; i < 10; i++) expect(await cycle(two)).toBe(200);
    r.clock.t += 61 * 60_000;
    // the surau's last 20 are kept from those who marked earlier today
    for (let i = 0; i < 20; i++) expect(await cycle(two)).toBe(200);
    expect(await cycle(two)).toBe(429);
    const three = await loginAs(r.app, 'media');
    for (let i = 0; i < 20; i++) expect(await cycle(three)).toBe(200);
    expect(await cycle(three)).toBe(429);
  });

  it('a delayed retry does not undo what another person chose after it was asked', async () => {
    const r = await rig();
    put(r, 'n1');
    const media = await loginAs(r.app, 'media');
    const ask = (show: boolean, askedAgo?: unknown, who = r.admin) => set(r, 'pengumuman/n1', { show, pin: TEST_PIN, ...(askedAgo === undefined ? {} : { askedAgo }) }, who);
    const on = () => rows(r).length === 1;
    // another person marked it 30 s ago: a removal asked a minute ago is too old
    await ask(true, undefined, media);
    r.clock.t += 30_000;
    const late = await ask(false, 60_000);
    expect([late.statusCode, late.json().code]).toEqual([409, 'changed_since']);
    expect(on()).toBe(true);
    // the same state is a plain repeat, and a removal asked after their change goes through
    expect((await ask(true, 60_000)).statusCode).toBe(200);
    expect((await ask(false, 10_000)).statusCode).toBe(200);
    expect(on()).toBe(false);
    // the other way round
    await ask(true, undefined, media);
    await ask(false, undefined, media);
    r.clock.t += 30_000;
    expect((await ask(true, 60_000)).statusCode).toBe(409);
    expect(on()).toBe(false);
    expect((await ask(true)).statusCode).toBe(200);
    // one's own changes never refuse
    expect((await ask(false, 3_600_000, r.admin)).statusCode).toBe(409);
    r.clock.t += 3_600_000;
    expect((await ask(false, 3_600_000)).statusCode).toBe(200);
    expect((await ask(true, 3_600_000)).statusCode).toBe(200);
    for (const bad of [-1, 1.5, '5', 3_600_001, null]) expect((await ask(false, bad)).statusCode, String(bad)).toBe(400);
    expect(on()).toBe(true);
    expect((await set(r, 'pengumuman/n1', { show: false, pin: 'x', askedAgo: 1 })).json().code).not.toBe('changed_since');
  });

  it('the last 20 marks of a day are kept for a person who has used none that day', async () => {
    const r = await rig();
    put(r, 'n1');
    const two = await loginAs(r.app, 'media');
    const cycle = async (who: typeof r.admin) => {
      const res = await set(r, 'pengumuman/n1', undefined, who);
      await set(r, 'pengumuman/n1', { show: false, pin: TEST_PIN }, who);
      return res;
    };
    for (let i = 0; i < 50; i++) expect((await cycle(r.admin)).statusCode).toBe(200);
    // past the hour's limit of 60
    r.clock.t += 61 * 60_000;
    for (let i = 0; i < 30; i++) expect((await cycle(two)).statusCode).toBe(200);
    r.clock.t += 61 * 60_000;
    const over = await cycle(two);
    expect([over.statusCode, over.json().code]).toEqual([429, 'too_many_changes']);
    expect(Number(over.headers['retry-after'])).toBeGreaterThan(20 * 3600);
    // one who has marked nothing today has the kept ones, all 20 of them
    const three = await loginAs(r.app, 'media');
    for (let i = 0; i < 20; i++) expect((await cycle(three)).statusCode, `kept ${i}`).toBe(200);
    expect((await cycle(await loginAs(r.app, 'media'))).statusCode).toBe(429);
    // the next day the first marks are free again
    r.clock.t += 24 * 60 * 60_000;
    expect((await cycle(await loginAs(r.app, 'media'))).statusCode).toBe(200);
  });

  const noes = (r: Rig): number => Number(r.db.prepare('SELECT COUNT(*) AS n FROM public_post_noes').get()!.n);

  it('a Tidak on a post that is not marked is remembered: an older Ya is refused, a newer one works', async () => {
    const r = await rig();
    put(r, 'n1');
    const media = await loginAs(r.app, 'media');
    const ask = (id: string, show: boolean, askedAgo?: number, who = r.admin) => set(r, `pengumuman/${id}`, { show, pin: TEST_PIN, ...(askedAgo === undefined ? {} : { askedAgo }) }, who);
    expect((await ask('n1', false, 1_000)).statusCode).toBe(200);
    // also of a post that has not arrived yet: its Ya is still being resent
    expect((await ask('lewat', false, 0)).statusCode).toBe(200);
    r.clock.t += 5_000;
    for (const who of [r.admin, media]) {
      for (const id of ['n1', 'lewat']) {
        const late = await ask(id, true, 60_000, who);
        expect([late.statusCode, late.json().code], id).toEqual([409, 'changed_since']);
      }
    }
    expect(rows(r)).toEqual([]);
    expect(audits(r)).toEqual([]);
    // a Tidak that arrives late does not move the time back
    expect((await ask('n1', false, 3_600_000)).statusCode).toBe(200);
    expect((await ask('n1', true, 60_000)).statusCode).toBe(409);
    // asked after the Tidak
    expect((await ask('n1', true, 1_000)).statusCode).toBe(200);
    expect(rows(r)).toHaveLength(1);
    // another surau has its own
    r.db.prepare('INSERT INTO suraus (id, name, created_at, created_by) VALUES (?, ?, ?, ?)').run('other', 'Surau Lain', 'x', 'test');
    put(r, 'lewat', 'other');
    expect((await ask('lewat', true, 60_000, await loginAs(r.app, 'admin', TEST_PIN, 'other'))).statusCode).toBe(200);
  });

  it('a Tidak on a marked post is remembered too: an older Ya is refused, and quick taps still end as the last one', async () => {
    const r = await rig();
    put(r, 'n1');
    put(r, 'n2');
    const media = await loginAs(r.app, 'media');
    const ask = (id: string, show: boolean, askedAgo?: number, who = r.admin) => set(r, `pengumuman/${id}`, { show, pin: TEST_PIN, ...(askedAgo === undefined ? {} : { askedAgo }) }, who);
    expect((await ask('n1', true)).statusCode).toBe(200);
    r.clock.t += 10_000;
    expect((await ask('n1', false)).statusCode).toBe(200);
    r.clock.t += 5_000;
    // a Ya asked before that Tidak, by the same person or another one, resent now
    for (const who of [r.admin, media]) {
      const late = await ask('n1', true, 8_000, who);
      expect([late.statusCode, late.json().code]).toEqual([409, 'changed_since']);
    }
    expect(rows(r)).toEqual([]);
    expect((await ask('n1', true, 1_000)).statusCode).toBe(200);
    // Ya, Tidak, Ya by one person a second apart: each waits for the one before, and says so
    expect((await ask('n2', true, 0)).statusCode).toBe(200);
    r.clock.t += 1_000;
    expect((await ask('n2', false, 0)).statusCode).toBe(200);
    r.clock.t += 1_000;
    expect((await ask('n2', true, 900)).statusCode).toBe(200);
    expect(rows(r)).toHaveLength(2);
  });

  it('a remembered Tidak goes after 48 hours, and a surau keeps at most 200', async () => {
    const r = await rig();
    for (let i = 0; i < 205; i++) {
      r.clock.t += 1;
      expect((await set(r, `pengumuman/p${i}`, { show: false, pin: TEST_PIN })).statusCode).toBe(200);
    }
    expect(noes(r)).toBe(200);
    expect(r.db.prepare("SELECT COUNT(*) AS n FROM public_post_noes WHERE item_id IN ('p0', 'p4')").get()!.n).toBe(0);
    r.clock.t += 47 * 60 * 60_000;
    r.app.publicPublisher.sweep();
    expect(noes(r)).toBe(200);
    r.clock.t += 2 * 60 * 60_000;
    r.app.publicPublisher.sweep();
    expect(noes(r)).toBe(0);
  });

  it('a sleeping surau is refused as for the items', async () => {
    const r = await rig();
    put(r, 'n1');
    r.db.prepare("UPDATE suraus SET asleep_at = 'x' WHERE id = 'sdm'").run();
    // reads still answer, as they do for the items
    for (const url of ['/api/public-items', '/api/public-posts']) expect((await r.call(r.admin, 'GET', url)).statusCode, url).toBe(200);
    const items = await r.call(r.admin, 'POST', '/api/public-items/hebahan/enable', { pin: TEST_PIN });
    expect([items.statusCode, items.json().code]).toEqual([409, 'surau_asleep']);
    for (const res of [await set(r, 'pengumuman/n1'), await set(r, 'pengumuman/n1', { show: false, pin: TEST_PIN })]) {
      expect([res.statusCode, res.body]).toEqual([items.statusCode, items.body]);
    }
    expect(rows(r)).toEqual([]);
    expect(await read(r)).toEqual({ posts: [], itemOn: false, asleep: true, state: 'off' });
    r.db.prepare("UPDATE suraus SET asleep_at = NULL WHERE id = 'sdm'").run();
    expect(await read(r)).toMatchObject({ asleep: false });
  });
});

describe('surau website items: hebahan when the edge or a picture says no, and which posts go out', () => {
  type Rig = Awaited<ReturnType<typeof rig>>;
  const news = (o: Record<string, unknown> = {}) => ({ id: 'n1', title: 'Satu', body: 'x', from: '2026-12-20', to: '2026-12-30', priority: 1, ...o });
  const poster = (o: Record<string, unknown> = {}) => ({ id: 'a1', title: 'Label', days: ['umum'], order: 1, ...o });
  const save = (r: Rig, kind: 'pengumuman' | 'poster' | 'programKhas', item: { id: string }, surauId = 'sdm') => {
    putItem(r.db, kind, item, 'local', undefined, surauId);
    r.db.prepare('INSERT OR IGNORE INTO public_posts (surau_id, kind, item_id, marked_at) VALUES (?, ?, ?, ?)').run(surauId, kind, item.id, 'x');
  };
  const hold = (r: Rig, shade: number, surauId = 'sdm'): string => {
    const png = encodePng({ width: 40, height: 40, data: new Uint8Array(40 * 40 * 4).fill(shade) });
    const a = putAsset(r.db, r.cloud.dir, png, 'image/png', 'test');
    r.db.prepare('INSERT OR IGNORE INTO surau_assets (surau_id, asset_id, bytes, created_at) VALUES (?, ?, ?, ?)').run(surauId, a.id, png.length, 'x');
    return a.id;
  };
  const latest = async (r: Rig) => {
    r.app.publicPublisher.sweep();
    return r.docs(await r.drain()).at(-1)?.data.posts;
  };

  it('text full of half characters still fits and publishes', async () => {
    const r = await rig();
    for (let i = 0; i < 30; i++) save(r, 'pengumuman', news({ id: `n${i}` }));
    // past the app's own checks, as an old or synced row could be
    for (const row of r.db.prepare("SELECT id, json FROM content_items WHERE kind = 'pengumuman'").all()) {
      r.db.prepare("UPDATE content_items SET json = ? WHERE kind = 'pengumuman' AND id = ?").run(JSON.stringify({ ...JSON.parse(String(row.json)), title: 'A\ud800B', body: `${'\ud83d'.repeat(5000)}baik \u{1F54C}` }), String(row.id));
    }
    await r.act('hebahan', 'enable');
    const posts = r.docs(await r.drain())[0]!.data.posts;
    expect(posts).toHaveLength(30);
    expect(posts[0]).toMatchObject({ title: 'AB', text: 'baik \u{1F54C}' });
  });

  it('a refused document takes the old one down; it is made again, pictures too, when tried later', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const r = await rig();
    save(r, 'pengumuman', news());
    save(r, 'poster', poster({ assetId: hold(r, 10) }));
    const on = await r.act('hebahan', 'enable');
    await r.pictures();
    await r.drain();
    const doc = `/_admin/feed/${sha256hex(`hebahan:${r.codeOf(on.api)}`)}`;
    const said = (calls: EdgeCall[]) => calls.map((c) => `${c.method} ${c.path.replace(/[a-z2-7]{16}$/, 'PID')}`);
    r.answer.of = (path) => (path === doc ? 413 : 204);
    // the delete of the old document goes through
    const real = r.answer.of;
    r.answer.of = (path) => (path === doc && r.edge.at(-1)!.method === 'DELETE' ? 204 : real(path));
    r.db.prepare("DELETE FROM public_posts WHERE kind = 'pengumuman'").run();
    r.app.publicPublisher.sweep();
    const sent = [...(await r.drain()), ...(await r.drain())];
    expect(said(sent)).toEqual([`PUT ${doc}`, `DELETE ${doc}`]);
    const state = await r.stateOf('hebahan');
    expect(state).toMatchObject({ state: 'failed' });
    expect(state).not.toHaveProperty('publishedAt');
    // nothing is sent again until it is due, also when another sweep runs
    r.app.publicPublisher.sweep();
    expect(await r.drain()).toEqual([]);
    r.answer.of = () => 204;
    r.clock.t += 61 * 60_000;
    expect(await r.drain()).toEqual([]);
    r.app.publicPublisher.sweep();
    expect(said([...(await r.drain()), ...(await r.drain())]).sort()).toEqual([`PUT ${doc}`, `PUT ${doc}/photo/PID`].sort());
    expect(await r.stateOf('hebahan')).toMatchObject({ state: 'live' });
  });

  it('while the withdrawal waits, no newer picture or document overtakes it; a restart loses nothing', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const r = await rig();
    save(r, 'pengumuman', news());
    const on = await r.act('hebahan', 'enable');
    await r.drain();
    const doc = `/_admin/feed/${sha256hex(`hebahan:${r.codeOf(on.api)}`)}`;
    r.answer.of = (path) => (path !== doc ? 204 : r.edge.at(-1)!.method === 'DELETE' ? 503 : 400);
    save(r, 'pengumuman', news({ title: 'Dua' }));
    r.app.publicPublisher.sweep();
    await r.drain();
    expect((await r.drain()).map((c) => c.method)).toEqual(['DELETE']);
    r.answer.of = () => 204;
    save(r, 'poster', poster({ assetId: hold(r, 10) }));
    await r.app.publicPublisher.makePictures();
    r.app.publicPublisher.sweep();
    await r.app.publicPublisher.makePictures();
    r.app.publicPublisher.sweep();
    expect(await r.drain()).toEqual([]);
    const app = await r.restart();
    r.clock.t += 60_000;
    app.publicPublisher.sweep();
    r.edge.length = 0;
    await app.workerOutbox!.drain();
    await app.workerOutbox!.drain();
    const calls = r.edge.filter((c) => c.path.startsWith('/_admin/feed/'));
    expect(calls[0]!.method).toBe('DELETE');
    expect(calls.slice(1).map((c) => c.method)).toEqual(['PUT', 'PUT']);
    expect(app.surau.db.prepare("SELECT COUNT(*) AS n FROM worker_outbox WHERE key LIKE 'feed/%'").get()!.n).toBe(0);
  });

  it('the other items keep their last document when a new one is refused', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const r = await rig();
    seed(r);
    await r.act('kuliah-bulan', 'enable');
    await r.drain();
    r.answer.of = () => 413;
    putItem(r.db, 'kuliah', kuliah({ label: 'Lain' }), 'local', undefined, 'sdm');
    r.app.publicPublisher.sweep();
    expect([...(await r.drain()), ...(await r.drain())].map((c) => c.method)).toEqual(['PUT']);
    expect(await r.stateOf('kuliah-bulan')).toMatchObject({ state: 'failed', publishedAt: expect.any(String) });
  });

  it('at most 30 marks at the write; a deleted post makes room, and one marked already is not refused', async () => {
    const r = await rig();
    for (let i = 0; i < 30; i++) save(r, 'pengumuman', news({ id: `n${i}` }));
    putItem(r.db, 'pengumuman', news({ id: 'more' }), 'local', undefined, 'sdm');
    const set = (id: string) => r.call(r.admin, 'PUT', `/api/public-posts/pengumuman/${id}`, { show: true, pin: TEST_PIN });
    const over = await set('more');
    expect([over.statusCode, over.json().code]).toEqual([409, 'too_many_posts']);
    expect(r.db.prepare('SELECT COUNT(*) AS n FROM public_posts').get()!.n).toBe(30);
    expect((await set('n3')).statusCode).toBe(200);
    deleteItem(r.db, 'pengumuman', 'n0', 'local', undefined, 'sdm');
    expect((await set('more')).statusCode).toBe(200);
  });

  it('counts the posts that can still show only; every mark stays listed', async () => {
    const r = await rig();
    const items = async () => (await r.call(r.admin, 'GET', '/api/public-items')).json().items.find((i: { item: string }) => i.item === 'hebahan').marked;
    const programme = (o: object) => ({ id: 'g1', title: 'Program', at: '2026-12-26T20:00', showFrom: '2026-12-20', showTo: '2026-12-26', status: 'aktif', ...o }) as never;
    // ended, cancelled, over since this morning, and a weekday that never comes
    for (let i = 0; i < 29; i++) save(r, 'pengumuman', news({ id: `old${i}`, to: '2026-12-23' }));
    save(r, 'programKhas', programme({ id: 'g1', status: 'batal' }));
    save(r, 'programKhas', programme({ id: 'g2', at: '2026-12-24T08:00', showTo: '2026-12-24' }));
    save(r, 'poster', poster({ id: 'never', days: ['rabu'], to: '2026-12-26', assetId: hold(r, 1) }));
    expect(await items()).toBe(0);
    // today and later
    save(r, 'pengumuman', news({ id: 'now' }));
    save(r, 'pengumuman', news({ id: 'later', from: '2027-01-05', to: '2027-01-06' }));
    expect(await items()).toBe(2);
    expect((await r.call(r.admin, 'GET', '/api/public-posts')).json().posts).toHaveLength(34);
    putItem(r.db, 'pengumuman', news({ id: 'more' }), 'local', undefined, 'sdm');
    expect((await r.call(r.admin, 'PUT', '/api/public-posts/pengumuman/more', { show: true, pin: TEST_PIN })).statusCode).toBe(200);
    expect(await items()).toBe(3);
  });

  it('edits of marked posts go out once in 2 minutes; what takes a post away, and a mark, go at once', async () => {
    const r = await rig();
    const sweep = async () => {
      r.app.publicPublisher.sweep();
      return r.docs(await r.drain()).map((d) => d.data.posts.map((p: any) => p.title));
    };
    const edit = (o: object) => putItem(r.db, 'pengumuman', news(o as never), 'local', undefined, 'sdm');
    const mark = (id: string, show: boolean) => r.call(r.admin, 'PUT', `/api/public-posts/pengumuman/${id}`, { show, pin: TEST_PIN });
    save(r, 'pengumuman', news());
    save(r, 'pengumuman', news({ id: 'n2', title: 'Lain' }));
    save(r, 'pengumuman', news({ id: 'n3', title: 'Tiga' }));
    await r.act('hebahan', 'enable');
    await r.drain();
    // the first edit goes with the next sweep, the ones after it wait together
    edit({ title: 'A' });
    expect(await sweep()).toEqual([['A', 'Lain', 'Tiga']]);
    for (const title of ['B', 'C']) {
      edit({ title });
      r.clock.t += 30_000;
      expect(await sweep()).toEqual([]);
    }
    r.clock.t += 60_000;
    expect(await sweep()).toEqual([['C', 'Lain', 'Tiga']]);
    // a waiting edit goes with a mark that is taken away or set
    edit({ title: 'D' });
    expect(await sweep()).toEqual([]);
    expect((await mark('n2', false)).statusCode).toBe(200);
    expect(await sweep()).toEqual([['D', 'Tiga']]);
    expect((await mark('n2', true)).statusCode).toBe(200);
    expect(await sweep()).toEqual([['D', 'Lain', 'Tiga']]);
    // deleted; ended by an edit: at once. Put back by an edit: that waits
    deleteItem(r.db, 'pengumuman', 'n3', 'local', undefined, 'sdm');
    expect(await sweep()).toEqual([['D', 'Lain']]);
    edit({ title: 'D', to: '2026-12-23' });
    expect(await sweep()).toEqual([['Lain']]);
    edit({ title: 'D' });
    expect(await sweep()).toEqual([]);
    // the allowed websites and a new code never wait
    await r.call(r.admin, 'PUT', '/api/public-items/hebahan/sites', { pin: TEST_PIN, sites: ['https://surau.example'] });
    expect(r.docs(await r.drain()).map((d) => d.sites)).toEqual([['https://surau.example']]);
    edit({ title: 'E' });
    expect(await sweep()).toEqual([]);
    await r.act('hebahan', 'rotate');
    expect(r.docs(await r.drain())).toHaveLength(1);
  });

  it('an edit that takes something off the page of today does not wait: a later first day, a removed or replaced picture', async () => {
    const r = await rig();
    const sweep = async () => {
      r.app.publicPublisher.sweep();
      return r.docs(await r.drain()).length;
    };
    const edit = (o: object) => putItem(r.db, 'pengumuman', news(o as never), 'local', undefined, 'sdm');
    const [one, two] = [hold(r, 10), hold(r, 11)];
    save(r, 'pengumuman', news({ pictureAssetId: one }));
    save(r, 'poster', poster({ days: ['khamis', 'jumaat'], assetId: hold(r, 20) }));
    await r.act('hebahan', 'enable');
    await r.pictures();
    await r.drain();
    edit({ title: 'A', pictureAssetId: one });
    expect(await sweep()).toBe(1);
    edit({ title: 'B', pictureAssetId: one });
    expect(await sweep(), 'an ordinary edit waits').toBe(0);
    edit({ title: 'B', pictureAssetId: two });
    expect(await sweep(), 'its picture is replaced, the new one is not made yet').toBe(1);
    expect(await r.pictures()).toBe(1);
    await r.drain();
    edit({ title: 'B' });
    expect(await sweep(), 'its picture is removed').toBe(1);
    edit({ title: 'B', from: '2026-12-26' });
    expect(await sweep(), 'its first day moves past today').toBe(1);
    edit({ title: 'B', from: '2026-12-28' });
    expect(await sweep(), 'it was not on the page of today').toBe(0);
    // 24 Dec 2026 is a Thursday
    putItem(r.db, 'poster', poster({ days: ['jumaat'], assetId: hold(r, 20) }), 'local', undefined, 'sdm');
    expect(await sweep(), 'its weekday of today is taken away').toBe(1);
  });

  it('a dropped picture skips the wait 5 times in 10 minutes, then waits like an edit; a removed post never waits', async () => {
    const r = await rig();
    const sweep = async () => {
      r.app.publicPublisher.sweep();
      return r.docs(await r.drain()).length;
    };
    const edit = (o: object) => putItem(r.db, 'pengumuman', news(o as never), 'local', undefined, 'sdm');
    const [one, two] = [hold(r, 10), hold(r, 11)];
    save(r, 'pengumuman', news({ pictureAssetId: one }));
    save(r, 'pengumuman', news({ id: 'n2', title: 'Lain' }));
    await r.act('hebahan', 'enable');
    await r.pictures();
    edit({ title: 'A', pictureAssetId: two });
    await sweep();
    await r.pictures();
    await r.drain();
    r.clock.t += 11 * 60_000;
    let i = 0;
    const change = async () => {
      r.clock.t += 1_000;
      edit({ title: 'A', pictureAssetId: i++ % 2 === 0 ? one : two });
      return sweep();
    };
    const sent: number[] = [];
    for (let n = 0; n < 7; n++) sent.push(await change());
    // the first is past the 2 minutes anyway; five more go at once
    expect(sent).toEqual([1, 1, 1, 1, 1, 1, 0]);
    r.clock.t += 2 * 60_000;
    expect(await sweep(), 'it goes like an edit').toBe(1);
    expect(await change()).toBe(0);
    deleteItem(r.db, 'pengumuman', 'n2', 'local', undefined, 'sdm');
    expect(await sweep(), 'a removed post never waits').toBe(1);
  });

  it("a speaker's picture that is ready does not hurry a waiting edit of the posts", async () => {
    const r = await rig();
    const sweep = async () => {
      r.app.publicPublisher.sweep();
      return r.docs(await r.drain()).filter((d) => d.item === 'hebahan').length;
    };
    const edit = (title: string) => putItem(r.db, 'pengumuman', news({ title }), 'local', undefined, 'sdm');
    save(r, 'pengumuman', news());
    await r.act('hebahan', 'enable');
    await r.act('kuliah-bulan', 'enable');
    putItem(r.db, 'penceramah', { id: 'p1', name: 'Contoh', photoAssetId: hold(r, 30) } as never, 'local', undefined, 'sdm');
    putItem(r.db, 'kuliah', kuliah({ id: 'k1', penceramahId: 'p1', date: '2026-12-25' }), 'local', undefined, 'sdm');
    await sweep();
    edit('A');
    expect(await sweep()).toBe(1);
    edit('B');
    expect(await r.app.publicPublisher.makePictures()).toBe(1);
    expect(await sweep()).toBe(0);
  });

  it('an edit that waits is told as waiting, not live', async () => {
    const r = await rig();
    const state = async () => (await r.call(r.admin, 'GET', '/api/public-posts')).json().state;
    const edit = (title: string) => putItem(r.db, 'pengumuman', news({ title }), 'local', undefined, 'sdm');
    save(r, 'pengumuman', news());
    await r.act('hebahan', 'enable');
    await r.drain();
    edit('A');
    expect(await state()).toBe('waiting');
    r.app.publicPublisher.sweep();
    await r.drain();
    expect(await state()).toBe('live');
    edit('B');
    r.app.publicPublisher.sweep();
    expect(await r.drain()).toEqual([]);
    expect(await state()).toBe('waiting');
    r.clock.t += 121_000;
    r.app.publicPublisher.sweep();
    r.answer.of = () => 'timeout';
    await r.drain();
    edit('C');
    expect(await state(), 'a failure is still told').toBe('failed');
  });

  it('a new picture of a marked poster does not wait for the 2 minutes', async () => {
    const r = await rig();
    save(r, 'poster', poster({ assetId: hold(r, 10) }));
    await r.act('hebahan', 'enable');
    await r.pictures();
    await r.drain();
    putItem(r.db, 'poster', poster({ assetId: hold(r, 20) }), 'local', undefined, 'sdm');
    expect(await latest(r)).toEqual([]);
    expect(await r.pictures()).toBe(1);
    expect(r.docs(await r.drain()).at(-1)!.data.posts).toHaveLength(1);
  });

  it('past 30 marks: those of today, then the soonest, in display order; only they ask for a picture', async () => {
    const r = await rig();
    // 28 to come later and 4 of today; the important future ones sort first on the page
    for (let i = 0; i < 28; i++) {
      const day = String(1 + i).padStart(2, '0');
      save(r, 'pengumuman', news({ id: `f${i}`, title: `Akan ${i}`, priority: 3, from: `2027-01-${day}`, to: '2027-02-20', pictureAssetId: hold(r, i + 1) }));
    }
    save(r, 'pengumuman', news({ id: 'now', title: 'Kini' }));
    save(r, 'programKhas', { id: 'g1', title: 'Program', at: '2026-12-26T20:00', showFrom: '2026-12-20', showTo: '2026-12-26', status: 'aktif' } as never);
    // 24 Dec 2026 is a Thursday: one poster of today, one of Friday, one whose weekday never comes
    save(r, 'poster', poster({ id: 'today', days: ['khamis'], assetId: hold(r, 100) }));
    save(r, 'poster', poster({ id: 'fri', order: 2, days: ['jumaat'], assetId: hold(r, 101) }));
    save(r, 'poster', poster({ id: 'never', order: 3, days: ['rabu'], to: '2026-12-26', assetId: hold(r, 102) }));
    await r.act('hebahan', 'enable');
    // as if all were made (making 28 of them takes half a minute)
    r.db.prepare("UPDATE public_pictures SET state = 'ready', type = 'image/jpeg', bytes = ?").run(Buffer.from([0xff, 0xd8, 0xff]));
    r.db.exec('UPDATE public_items SET dirty = 1');
    const posts = await latest(r);
    expect(posts).toHaveLength(30);
    expect(posts.map((p: any) => p.title ?? p.days[0])).toEqual([...Array.from({ length: 26 }, (_, i) => `Akan ${i}`), 'Kini', 'Program', 'khamis', 'jumaat']);
    expect(r.db.prepare('SELECT COUNT(*) AS n FROM public_pictures').get()!.n).toBe(28);
  });

  /** The photos sent to the edge, and the posts of the last document. */
  const sendPosts = async (r: Rig) => {
    r.app.publicPublisher.sweep();
    const calls = await r.drain();
    return { photos: calls.filter((c) => c.method === 'PUT' && c.path.includes('/photo/')).length, posts: r.docs(calls).at(-1)?.data.posts as { title?: string; photo?: string }[] | undefined };
  };

  it('a brand new picture each time: at most 5 in 10 minutes go out, and the newest goes afterwards', async () => {
    const r = await rig();
    const edit = (o: object) => putItem(r.db, 'pengumuman', news(o as never), 'local', undefined, 'sdm');
    save(r, 'pengumuman', news());
    save(r, 'pengumuman', news({ id: 'n2', title: 'Lain' }));
    await r.act('hebahan', 'enable');
    await sendPosts(r);
    let photos = 0;
    for (let i = 0; i < 8; i++) {
      r.clock.t += 1_000;
      edit({ title: `T${i}`, pictureAssetId: hold(r, 10 + i) });
      photos += (await sendPosts(r)).photos;
      await r.app.publicPublisher.makePictures();
      photos += (await sendPosts(r)).photos;
    }
    expect(photos).toBe(5);
    expect((await r.call(r.admin, 'GET', '/api/public-posts')).json()).toMatchObject({ state: 'waiting', posts: [{ id: 'n1', picture: 'waiting' }, { id: 'n2' }] });
    // taking a post off is not held by the picture that waits
    deleteItem(r.db, 'pengumuman', 'n2', 'local', undefined, 'sdm');
    const removed = await sendPosts(r);
    expect(removed.posts!.map((p) => p.title)).toEqual(['T7']);
    expect(removed.photos).toBe(0);
    r.clock.t += 10 * 60_000;
    const later = await sendPosts(r);
    expect([later.photos, later.posts![0]!.title, typeof later.posts![0]!.photo]).toEqual([1, 'T7', 'string']);
    expect((await r.call(r.admin, 'GET', '/api/public-posts')).json()).toMatchObject({ state: 'live', posts: [{ id: 'n1', picture: 'ready' }] });
  });

  it('pictures that are ready already count the same; one sent before is not new', async () => {
    const r = await rig();
    // marked after the item was turned on: not part of its first fill
    await r.act('hebahan', 'enable');
    for (let i = 0; i < 7; i++) save(r, 'poster', poster({ id: `a${i}`, order: i, assetId: hold(r, 10 + i) }));
    r.app.publicPublisher.sweep();
    await r.drain();
    // all made before any is sent
    r.db.prepare("UPDATE public_pictures SET state = 'ready', type = 'image/jpeg', bytes = ?").run(Buffer.from([0xff, 0xd8, 0xff]));
    r.db.exec('UPDATE public_items SET dirty = 1');
    expect((await sendPosts(r)).photos).toBe(5);
    r.clock.t += 10 * 60_000;
    const rest = await sendPosts(r);
    expect([rest.photos, rest.posts!.length]).toEqual([2, 7]);
    // a new address sends the same seven again, at once
    await r.act('hebahan', 'rotate');
    expect((await sendPosts(r)).photos).toBe(7);
  });

  it('turning the item on sends the pictures of the posts marked then without the limit, once in 24 hours', async () => {
    const r = await rig();
    const post = (i: number, shade: number) => news({ id: `n${i}`, title: `T${i}`, from: '2026-12-20', to: '2027-02-20', pictureAssetId: hold(r, shade) });
    for (let i = 0; i < 28; i++) save(r, 'pengumuman', post(i, 1 + i));
    /** As if the waiting ones were made, then what goes to the edge. */
    const made = async () => {
      r.app.publicPublisher.sweep();
      r.db.prepare("UPDATE public_pictures SET state = 'ready', type = 'image/jpeg', bytes = ? WHERE state = 'waiting'").run(Buffer.from([0xff, 0xd8, 0xff]));
      // past the 2 minutes an edit may wait
      r.clock.t += 3 * 60_000;
      r.db.exec('UPDATE public_items SET dirty = 1');
      return (await sendPosts(r)).photos;
    };
    const renew = (first: number) => {
      for (let i = 0; i < 8; i++) putItem(r.db, 'pengumuman', post(i, first + i), 'local', undefined, 'sdm');
    };
    await r.act('hebahan', 'enable');
    await r.drain();
    // made over several sweeps: each goes as soon as it is ready
    expect(await r.app.publicPublisher.makePictures()).toBe(2);
    expect((await sendPosts(r)).photos).toBe(2);
    expect(await made()).toBe(26);

    renew(40);
    expect(await made()).toBe(5);
    r.clock.t += 10 * 60_000;
    expect(await made()).toBe(3);

    // off and on again: the 20 sent before go at once, the 8 new ones follow the limit
    r.clock.t += 10 * 60_000;
    await r.act('hebahan', 'disable');
    await r.drain();
    renew(60);
    await r.act('hebahan', 'enable');
    await r.drain();
    expect(await made()).toBe(5);
    r.clock.t += 10 * 60_000;
    expect(await made()).toBe(3);

    // a day later there is a free fill again
    r.clock.t += 24 * 3_600_000;
    const later = await loginAs(r.app, 'admin');
    await r.act('hebahan', 'disable', later);
    await r.drain();
    renew(80);
    await r.act('hebahan', 'enable', later);
    await r.drain();
    // the 20 sent before went with the turning on: all 8 new ones are free
    expect(await made()).toBe(8);
  });

  it('pictures are made for the suraus in turn', async () => {
    const r = await rig();
    r.db.prepare('INSERT INTO suraus (id, name, created_at, created_by) VALUES (?, ?, ?, ?)').run('other', 'Surau Lain', 'x', 'test');
    const them = await loginAs(r.app, 'admin', TEST_PIN, 'other');
    for (let i = 0; i < 6; i++) save(r, 'poster', poster({ id: `a${i}`, assetId: hold(r, i + 1) }));
    save(r, 'poster', poster({ id: 'b0', assetId: hold(r, 200, 'other') }), 'other');
    await r.act('hebahan', 'enable');
    await r.act('hebahan', 'enable', them);
    expect(await r.app.publicPublisher.makePictures()).toBe(2);
    const list = (await r.call(them, 'GET', '/api/public-posts')).json();
    expect(list.posts).toEqual([{ kind: 'poster', id: 'b0', picture: 'ready' }]);
  });

  it('tells what became of the picture', async () => {
    const r = await rig();
    const answer = async (id: string) => (await r.call(r.admin, 'PUT', `/api/public-posts/poster/${id}`, { show: true, pin: TEST_PIN })).json().picture;
    const pictures = async () => ((await r.call(r.admin, 'GET', '/api/public-posts')).json().posts as { id: string; picture: string }[]).map((p) => `${p.id} ${p.picture}`).sort();
    putItem(r.db, 'poster', poster({ assetId: hold(r, 10) }), 'local', undefined, 'sdm');
    putItem(r.db, 'poster', poster({ id: 'a2', assetId: { asset: hold(r, 20), rotate: 90 } }), 'local', undefined, 'sdm');
    save(r, 'pengumuman', news());
    expect(await answer('a1')).toBe('waiting');
    await r.act('hebahan', 'enable');
    expect(await answer('a2')).toBe('waiting');
    await r.app.publicPublisher.makePictures();
    // one that could not be made
    r.db.prepare("UPDATE public_pictures SET state = 'failed' WHERE adjust IS NOT NULL").run();
    expect(await pictures()).toEqual(['a1 ready', 'a2 failed', 'n1 none']);
    // stopped by the time limit: still waiting for its second try, failed after that one
    r.db.prepare("UPDATE public_pictures SET type = 'timeout 2026-12-24T00:00:00.000Z' WHERE adjust IS NOT NULL").run();
    expect(await pictures()).toEqual(['a1 ready', 'a2 waiting', 'n1 none']);
    r.db.prepare("UPDATE public_pictures SET type = 'again' WHERE adjust IS NOT NULL").run();
    expect(await pictures()).toEqual(['a1 ready', 'a2 failed', 'n1 none']);
    expect([await answer('a1'), await answer('a2')]).toEqual(['ready', 'failed']);
    const off = await r.call(r.admin, 'PUT', '/api/public-posts/poster/a1', { show: false, pin: TEST_PIN });
    expect(off.json()).toEqual({ kind: 'poster', id: 'a1', show: false });
    await r.act('hebahan', 'disable');
    expect(await pictures()).toEqual(['a2 waiting', 'n1 none']);
  });

  it('a surau in another time zone: the end of a programme, today and its weekday are its own', async () => {
    const r = await rig();
    putFeature(r.db, 'location', { latitude: 21.4, longitude: 39.8, timezone: 'Asia/Riyadh' }, 'test', undefined, 'sdm');
    save(r, 'programKhas', { id: 'g1', title: 'Program', at: '2026-12-24T21:00', showFrom: '2026-12-20', showTo: '2026-12-24', status: 'aktif' } as never);
    save(r, 'poster', poster({ days: ['khamis'], from: '2026-12-24', to: '2026-12-24', assetId: hold(r, 10) }));
    await r.act('hebahan', 'enable');
    // Friday 01:00 in Kuala Lumpur is still Thursday 20:00 there
    r.clock.t = klInstant('2026-12-25', '01:00').getTime();
    await r.app.publicPublisher.makePictures();
    const posts = await latest(r);
    expect(posts).toHaveLength(2);
    expect(posts[0].until).toBe('2026-12-24T18:05:00.000Z');
    expect(posts[1].days).toEqual(['khamis']);
  });

  it('a changed hideAfterMinutes moves the end of a programme', async () => {
    const r = await rig();
    save(r, 'programKhas', { id: 'g1', title: 'Program', at: '2026-12-24T09:30', showFrom: '2026-12-20', showTo: '2026-12-24', status: 'aktif' } as never);
    await r.act('hebahan', 'enable');
    // 10:00 now: over with the usual 5 minutes
    expect(await latest(r)).toEqual([]);
    putFeature(r.db, 'programKhas', { hideAfterMinutes: 60 }, 'test', undefined, 'sdm');
    expect((await latest(r))[0].until).toBe(klInstant('2026-12-24', '10:30').toISOString());
  });

  it('the mark alone decides: shown also when the feature is off on the TV', async () => {
    const r = await rig();
    putFeature(r.db, 'pengumuman', { enabled: false }, 'test', undefined, 'sdm');
    save(r, 'pengumuman', news());
    await r.act('hebahan', 'enable');
    expect(r.docs(await r.drain())[0]!.data.posts).toHaveLength(1);
  });
});
