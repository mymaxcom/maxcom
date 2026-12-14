import { mkdirSync, readFileSync, renameSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { CAMERA_PASSWORD_MASK, klInstant } from '@surau/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SourceStore } from '../src/live/sourceStore.ts';
import { relayAad, sealToBox, SEALED_RE } from '../src/sync/cameraRelayCrypto.ts';
import { CameraSecretSync } from '../src/sync/cameraSecretBox.ts';
import { SOURCE_RELAY_PLAIN_MAX } from '../src/sync/sourceRelayCloud.ts';
import { setOutboxOn } from '../src/sync/workerOutbox.ts';
import { generateSyncKeyPair, saveSyncKey } from '../src/sync/syncKey.ts';
import { jwkThumbprint, relaySigMessage } from '../src/sync/relaySignature.ts';
import { loginAs } from './authHelpers.ts';
import type { Login } from './authHelpers.ts';
import { buildCloud, CLOUD_URL } from './support/fakeCloud.ts';
import type { TestCloud } from './support/fakeCloud.ts';
import { startLiveHarness } from './support/liveHarness.ts';
import type { LiveHarness } from './support/liveHarness.ts';
import { insertSite } from './support/sites.ts';
import type { TestSite } from './support/sites.ts';

const PASSWORD = 'jauh123Rahsia';
const BOX_ID = 'aaaa000000000001';
const LAN = '10.168.1.40';
const RTSP = 'rtsp://10.168.1.20:554/main';
const LIST = '/api/live/sources';
const RELAY = '/api/sync/source-relay';

const closers: Array<() => Promise<void>> = [];
afterEach(async () => {
  vi.restoreAllMocks();
  for (const c of closers.splice(0)) await c();
});

interface Rig {
  cloud: TestCloud;
  h: LiveHarness;
  site: TestSite;
  store: SourceStore;
  sync: CameraSecretSync;
  hook: { impl: typeof fetch };
  clock: { t: number; now: () => Date };
  use: Set<string>;
  publicJwk: Record<string, unknown>;
  logs: string[];
  admin: { authorization: string };
  /** What the box was told about its sources (the slot of a push source that was removed, else `all`). */
  changed: Array<number | 'all'>;
  /** The phone on the box that signs the relayed changes (live:settings). */
  dev: Login;
}

async function rig(): Promise<Rig> {
  const clock = { t: klInstant('2026-12-08', '10:00').getTime(), now: (): Date => new Date(clock.t) };
  const cloud = buildCloud('boxid0001', { now: clock.now });
  closers.push(cloud.close);
  const logs: string[] = [];
  for (const m of ['log', 'info', 'warn', 'error', 'debug'] as const) {
    vi.spyOn(console, m).mockImplementation((...a: unknown[]) => void logs.push(a.map(String).join(' ')));
  }
  const hook = { impl: cloud.fetch };
  const fetchImpl = ((i: Parameters<typeof fetch>[0], n?: RequestInit) => hook.impl(i, n)) as typeof fetch;
  const h = await startLiveHarness({ app: { cloud: { url: CLOUD_URL }, sync: { auto: false, fetchImpl } } });
  closers.push(h.close);
  const site = insertSite(cloud.app.surau.db, { boxId: BOX_ID, surauId: 'sdm' });
  const pair = generateSyncKeyPair();
  saveSyncKey(h.dataDir, { ...pair, cloudUrl: CLOUD_URL, siteToken: site.token, wakeSecret: 'wake-secret-1', linkedAt: '2026-11-05T00:00:00.000Z' });
  cloud.app.surau.db.prepare('UPDATE sites SET public_jwk = ?, box_features = ? WHERE box_id = ?').run(JSON.stringify(pair.publicJwk), 'video,videoSources', BOX_ID);
  const store = new SourceStore(h.dataDir, { boxIps: [LAN], now: clock.now });
  const use = new Set<string>();
  const changed: Array<number | 'all'> = [];
  const sync = new CameraSecretSync({ db: h.app.surau.db, dataDir: h.dataDir, now: clock.now, boxIps: [LAN], fetchImpl, boxId: BOX_ID, auto: false, sourceStore: store, sourceInUse: (id) => use.has(id), onSourcesChanged: (slot) => void changed.push(slot ?? 'all') });
  const admin = await loginAs(cloud.app, 'live');
  const dev = await loginAs(h.app, 'live');
  return { cloud, h, site, store, sync, hook, clock, use, publicJwk: pair.publicJwk as Record<string, unknown>, logs, admin: admin.headers, changed, dev };
}

/** The plaintext a phone seals: the change signed with its device key (`relaySignature.ts`). */
async function signedPlain(r: Rig, change: Record<string, unknown>): Promise<string> {
  const body = JSON.stringify({ ...change, boxKey: jwkThumbprint(r.publicJwk as never), deviceId: r.dev.deviceId });
  return JSON.stringify({ v: 2, body, sig: await r.dev.sign(relaySigMessage('source', body)) });
}

const cloudDb = (r: Rig) => r.cloud.app.surau.db;
const view = async (r: Rig) => (await r.cloud.app.inject({ method: 'GET', url: LIST, headers: r.admin })).json() as {
  sources: Array<Record<string, unknown>>;
  pending: boolean;
  failure: { code: string } | null;
  relay: { boxId: string; key: Record<string, string>; seq: number } | null;
};

/** What the phone does: reads the number and the box key, seals one source change, sends it. */
async function phone(r: Rig, op: 'put' | 'delete', source: Record<string, unknown>, over: { boxId?: string; seq?: number; id?: string } = {}) {
  const v = await view(r);
  const seq = over.seq ?? v.relay!.seq;
  const boxId = over.boxId ?? v.relay!.boxId;
  const sealed = sealToBox(v.relay!.key, await signedPlain(r, { seq, boxId, op, source }), relayAad(boxId, seq));
  const id = over.id ?? (typeof source.id === 'string' ? source.id : undefined);
  const method = op === 'delete' ? 'DELETE' : id === undefined ? 'POST' : 'PUT';
  const url = id === undefined ? LIST : `${LIST}/${id}`;
  const res = await r.cloud.app.inject({ method, url, headers: r.admin, payload: { boxId, seq, sealed } });
  return { res, sealed, seq };
}

const rtsp = (name: string, host = 20): Record<string, unknown> => ({ name, kind: 'ipCamera', type: 'rtsp', url: `rtsp://10.168.1.${host}:554/main`, username: 'viewer', password: PASSWORD });

describe('a source changed from anywhere (sealed relay, one source per message)', () => {
  it('a message for one source is applied; two sources need two messages; the cloud cannot read them', async () => {
    const r = await rig();
    const first = await view(r);
    expect(first).toMatchObject({ sources: [], pending: false, relay: { boxId: BOX_ID, seq: 1 } });

    const a = await phone(r, 'put', rtsp('Dewan'));
    expect(a.res.statusCode).toBe(200);
    expect(a.res.json()).toMatchObject({ pending: true });
    for (const text of [a.res.body, JSON.stringify(cloudDb(r).prepare('SELECT * FROM source_relay').all()), JSON.stringify(cloudDb(r).prepare('SELECT * FROM change_log').all())]) {
      for (const secret of [PASSWORD, 'viewer', '10.168.1.20']) expect(text).not.toContain(secret);
    }
    cloudDb(r).exec('PRAGMA wal_checkpoint(TRUNCATE)');
    expect(readFileSync(join(r.cloud.dir, 'cloud.db')).toString('latin1')).not.toContain(PASSWORD);
    const b = await phone(r, 'put', rtsp('Pentas', 21));
    expect(b.res.statusCode).toBe(200);
    expect(b.seq).toBe(2);

    expect(r.store.list()).toHaveLength(0);
    // one poll applies one message
    expect(await r.sync.sources!.relayPoll()).toBe('applied');
    expect(r.store.list().map((s) => s.name)).toEqual(['Dewan']);
    expect(await r.sync.sources!.relayPoll()).toBe('applied');
    expect(r.store.list().map((s) => s.name).sort()).toEqual(['Dewan', 'Pentas']);
    expect(r.store.list()[0]!.camera).toMatchObject({ url: RTSP, username: 'viewer', password: PASSWORD });
    expect(await r.sync.sources!.relayPoll()).toBe('none');
    // the phone sees them, masked, nothing pending
    const after = await view(r);
    expect(after.pending).toBe(false);
    expect(after.failure).toBeNull();
    expect(after.sources.map((s) => s.name).sort()).toEqual(['Dewan', 'Pentas']);
    expect(after.sources.find((x) => x.name === 'Dewan')).toMatchObject({ kind: 'ipCamera', type: 'rtsp', hasPassword: true, username: 'viewer', url: RTSP });
    expect(JSON.stringify(after)).not.toContain(PASSWORD);
    expect(r.logs.join('\n')).not.toContain(PASSWORD);
    // a later change names the source by id and changes only what it says
    const id = String(after.sources.find((s) => s.name === 'Dewan')!.id);
    expect((await phone(r, 'put', { id, name: 'Dewan utama' })).res.statusCode).toBe(200);
    expect(await r.sync.sources!.relayPoll()).toBe('applied');
    expect(r.store.get(id)).toMatchObject({ name: 'Dewan utama' });
    expect(r.store.get(id)!.camera).toMatchObject({ url: RTSP, password: PASSWORD });
  });

  it('a push source made through the relay gets its key on the box; the cloud and the phone never see it', async () => {
    const r = await rig();
    await phone(r, 'put', { name: 'Riba', kind: 'laptop', type: 'rtmp' });
    expect(await r.sync.sources!.relayPoll()).toBe('applied');
    const rec = r.store.list()[0]!;
    expect(rec).toMatchObject({ kind: 'laptop', mode: 'push' });
    expect(rec.key).toMatch(/^[A-Za-z0-9]{24}$/);
    await vi.waitFor(async () => expect((await view(r)).sources[0]).toMatchObject({ hasKey: true }));
    const v = await view(r);
    for (const text of [JSON.stringify(v), JSON.stringify(cloudDb(r).prepare('SELECT * FROM source_relay').all()), JSON.stringify(cloudDb(r).prepare('SELECT * FROM source_secrets').all()), r.logs.join('\n')]) {
      expect(text).not.toContain(rec.key!);
    }
    expect(JSON.stringify(v.sources[0])).not.toMatch(/"key"|passphrase|streamId/);
  });

  it('a text over the cap is refused by the cloud, and the longest name and address fit', async () => {
    const r = await rig();
    // the longest name (40 characters of three bytes each) and the longest address, with the longest login
    const longName = 'ก'.repeat(40);
    const longUrl = `rtsp://10.168.1.20:554/${'a'.repeat(400 - 'rtsp://10.168.1.20:554/'.length)}`;
    expect(longUrl).toHaveLength(400);
    const source = { id: 's1a2b3c4d', name: longName, kind: 'ipCamera', type: 'rtsp', url: longUrl, username: 'u'.repeat(128), password: 'p'.repeat(128), enabled: true };
    const plain = JSON.stringify({ seq: 1234567, boxId: BOX_ID, op: 'put', source });
    expect(Buffer.byteLength(plain)).toBeLessThanOrEqual(SOURCE_RELAY_PLAIN_MAX);
    const v = await view(r);
    const sealed = sealToBox(v.relay!.key, plain, relayAad(BOX_ID, 1));
    expect(sealed).toMatch(SEALED_RE);
    const ok = await r.cloud.app.inject({ method: 'PUT', url: `${LIST}/s1a2b3c4d`, headers: r.admin, payload: { boxId: BOX_ID, seq: 1, sealed } });
    expect(ok.statusCode).toBe(200);
    // one more byte than the cap allows
    const over = sealToBox(v.relay!.key, 'x'.repeat(SOURCE_RELAY_PLAIN_MAX + 1), relayAad(BOX_ID, 2));
    expect(over).not.toMatch(SEALED_RE);
    const refused = await r.cloud.app.inject({ method: 'PUT', url: `${LIST}/s1a2b3c4e`, headers: r.admin, payload: { boxId: BOX_ID, seq: 2, sealed: over } });
    expect(refused.statusCode).toBe(400);
    expect(Number(cloudDb(r).prepare('SELECT COUNT(*) AS n FROM source_relay').get()!.n)).toBe(1);
  });

  it('a change for a source that a live uses is refused as in_use and nothing changes; a rename is allowed', async () => {
    const r = await rig();
    const rec = r.store.create({ name: 'Dewan', kind: 'ipCamera', type: 'rtsp', url: RTSP, username: 'viewer', password: PASSWORD });
    const push = r.store.create({ name: 'Riba', kind: 'laptop', type: 'rtmp' });
    r.use.add(rec.id);
    r.use.add(push.id);
    await r.sync.sources!.push();
    const before = JSON.stringify(r.store.list());

    // a new address
    await phone(r, 'put', { id: rec.id, url: 'rtsp://10.168.1.77:554/baru' });
    expect(await r.sync.sources!.relayPoll()).toBe('refused');
    expect(JSON.stringify(r.store.list())).toBe(before);
    expect(await view(r)).toMatchObject({ pending: false, failure: { code: 'in_use' } });
    // a delete
    await phone(r, 'delete', { id: rec.id });
    expect(await r.sync.sources!.relayPoll()).toBe('refused');
    expect(r.store.get(rec.id)).not.toBeNull();
    expect(await view(r)).toMatchObject({ failure: { code: 'in_use' } });
    // a new login
    await phone(r, 'put', { id: rec.id, password: 'lain123456' });
    expect(await r.sync.sources!.relayPoll()).toBe('refused');
    expect(r.store.get(rec.id)!.camera?.password).toBe(PASSWORD);
    // a push source in use: no delete either
    await phone(r, 'delete', { id: push.id });
    expect(await r.sync.sources!.relayPoll()).toBe('refused');
    expect(r.store.get(push.id)!.key).toBe(push.key);
    // a push source in use is not switched off either: that would kick its sender and cut the picture of the live
    await phone(r, 'put', { id: push.id, enabled: false });
    expect(await r.sync.sources!.relayPoll()).toBe('refused');
    expect(r.store.get(push.id)!.enabled).toBe(true);
    expect(await view(r)).toMatchObject({ failure: { code: 'in_use' } });
    // name and "Tawarkan" may change
    await phone(r, 'put', { id: rec.id, name: 'Dewan baru', enabled: false });
    expect(await r.sync.sources!.relayPoll()).toBe('applied');
    expect(r.store.get(rec.id)).toMatchObject({ name: 'Dewan baru', enabled: false });
    expect(r.store.get(rec.id)!.camera).toMatchObject({ url: RTSP, password: PASSWORD });
    // when the live is over the same address change goes through
    r.use.clear();
    // another host: the password is typed again (a password left out never follows to another host)
    await phone(r, 'put', { id: rec.id, url: 'rtsp://10.168.1.77:554/baru' });
    expect(await r.sync.sources!.relayPoll()).toBe('refused');
    expect(r.store.get(rec.id)!.camera?.url).toBe(RTSP);
    await phone(r, 'put', { id: rec.id, url: 'rtsp://10.168.1.77:554/baru', username: 'viewer', password: 'lain123456' });
    expect(await r.sync.sources!.relayPoll()).toBe('applied');
    expect(r.store.get(rec.id)!.camera?.url).toBe('rtsp://10.168.1.77:554/baru');
  });

  it('a delete is sealed too and removes the source; the cloud list follows', async () => {
    const r = await rig();
    const rec = r.store.create({ name: 'Dewan', kind: 'ipCamera', type: 'rtsp', url: RTSP });
    await r.sync.sources!.push();
    expect((await view(r)).sources.map((s) => s.id)).toEqual([rec.id]);
    // a delete without a seal is not accepted
    const bare = await r.cloud.app.inject({ method: 'DELETE', url: `${LIST}/${rec.id}`, headers: r.admin, payload: {} });
    expect(bare.statusCode).toBe(400);
    expect((await phone(r, 'delete', { id: rec.id })).res.statusCode).toBe(200);
    expect(await r.sync.sources!.relayPoll()).toBe('applied');
    expect(r.store.list()).toHaveLength(0);
    await vi.waitFor(async () => expect((await view(r)).sources).toEqual([]));
  });

  it('the box applies a number once: a played-back value, an older number and a seal for another number do nothing', async () => {
    const r = await rig();
    const one = await phone(r, 'put', rtsp('Satu', 21));
    expect(await r.sync.sources!.relayPoll()).toBe('applied');
    await phone(r, 'put', rtsp('Dua', 22));
    expect(await r.sync.sources!.relayPoll()).toBe('applied');
    expect(r.store.list()).toHaveLength(2);

    const db = cloudDb(r);
    // the cloud puts number 1 back as waiting: answered as stale, nothing applied
    db.prepare("UPDATE source_relay SET seq = 1, sealed = ?, state = 'pending' WHERE source_id = 'new2'").run(one.sealed);
    expect(await r.sync.sources!.relayPoll()).toBe('refused');
    expect(db.prepare("SELECT state, code FROM source_relay WHERE source_id = 'new2'").get()).toMatchObject({ state: 'failed', code: 'stale' });
    expect(r.store.list()).toHaveLength(2);
    // the number already applied is answered again, and still changes nothing
    db.prepare("UPDATE source_relay SET seq = 2, sealed = ?, state = 'pending' WHERE source_id = 'new2'").run(one.sealed);
    expect(await r.sync.sources!.relayPoll()).toBe('applied');
    expect(r.store.list()).toHaveLength(2);
    // a higher number carrying the value sealed for number 1 does not open
    db.prepare("UPDATE source_relay SET seq = 3, sealed = ?, state = 'pending' WHERE source_id = 'new2'").run(one.sealed);
    expect(await r.sync.sources!.relayPoll()).toBe('refused');
    expect(db.prepare("SELECT code FROM source_relay WHERE source_id = 'new2'").get()).toMatchObject({ code: 'unreadable' });
    expect(r.store.list()).toHaveLength(2);
  });

  it('the cloud cannot point a sealed change at another source, nor at the saved camera', async () => {
    const r = await rig();
    const a = r.store.create({ name: 'Satu', kind: 'ipCamera', type: 'rtsp', url: RTSP });
    const b = r.store.create({ name: 'Dua', kind: 'ipCamera', type: 'rtsp', url: 'rtsp://10.168.1.21:554/main' });
    // the phone seals a rename of `a`; the cloud files it under `b`
    await phone(r, 'put', { id: a.id, name: 'Dinamakan' }, { id: b.id });
    expect(await r.sync.sources!.relayPoll()).toBe('refused');
    expect(r.store.get(a.id)!.name).toBe('Satu');
    expect(r.store.get(b.id)!.name).toBe('Dua');
    // a delete filed under another id
    await phone(r, 'delete', { id: a.id }, { id: b.id });
    expect(await r.sync.sources!.relayPoll()).toBe('refused');
    expect(r.store.list()).toHaveLength(2);
    // the saved camera belongs to the old route: a sealed message that names it is refused by the box even if the cloud files it
    r.store.legacy().save({ url: 'rtsp://10.168.1.50:554/x' });
    const v = await view(r);
    for (const op of ['put', 'delete'] as const) {
      const seq = v.relay!.seq + (op === 'put' ? 0 : 1);
      const sealed = sealToBox(v.relay!.key, await signedPlain(r, { seq, boxId: BOX_ID, op, source: { id: 'external', name: 'Lain' } }), relayAad(BOX_ID, seq));
      cloudDb(r).prepare("INSERT INTO source_relay (surau_id, source_id, seq, op, sealed, box_id, state, queued_at) VALUES ('sdm', 'external', ?, ?, ?, ?, 'pending', 'x') ON CONFLICT(surau_id, source_id) DO UPDATE SET seq = excluded.seq, op = excluded.op, sealed = excluded.sealed, state = 'pending'").run(seq, op, sealed, BOX_ID);
      expect(await r.sync.sources!.relayPoll()).toBe('refused');
    }
    expect(r.store.get('external')).not.toBeNull();
    expect(r.store.get('external')!.name).not.toBe('Lain');
  });

  it('a box refusal comes back as a short fixed code', async () => {
    const r = await rig();
    await phone(r, 'put', { name: 'Salah', kind: 'ipCamera', type: 'rtsp', url: 'rtsp://8.8.8.8:554/x' });
    expect(await r.sync.sources!.relayPoll()).toBe('refused');
    expect(await view(r)).toMatchObject({ failure: { code: 'bad_address' }, pending: false });
    r.store.create({ name: 'Ada', kind: 'ipCamera', type: 'rtsp', url: RTSP });
    await phone(r, 'put', { name: 'ada', kind: 'ipCamera', type: 'rtsp', url: 'rtsp://10.168.1.25:554/x' });
    expect(await r.sync.sources!.relayPoll()).toBe('refused');
    expect(await view(r)).toMatchObject({ failure: { code: 'name_taken' } });
    await phone(r, 'put', { id: 's00000000', name: 'x' }, { id: 's00000000' });
    expect(await r.sync.sources!.relayPoll()).toBe('refused');
    expect(await view(r)).toMatchObject({ failure: { code: 'not_found' } });
    // a value the box cannot open
    const v = await view(r);
    await r.cloud.app.inject({ method: 'POST', url: LIST, headers: r.admin, payload: { boxId: BOX_ID, seq: v.relay!.seq, sealed: sealToBox(generateSyncKeyPair().publicJwk, '{}', relayAad(BOX_ID, v.relay!.seq)) } });
    expect(await r.sync.sources!.relayPoll()).toBe('refused');
    expect(await view(r)).toMatchObject({ failure: { code: 'unreadable' } });
  });

  it('a stale number or another box is refused by the cloud', async () => {
    const r = await rig();
    const one = await phone(r, 'put', rtsp('Satu'));
    expect(one.res.statusCode).toBe(200);
    const again = await r.cloud.app.inject({ method: 'POST', url: LIST, headers: r.admin, payload: { boxId: BOX_ID, seq: 1, sealed: one.sealed } });
    expect(again.statusCode).toBe(409);
    expect(again.json().code).toBe('stale');
    const other = await phone(r, 'put', rtsp('Dua', 21), { boxId: 'bbbb000000000002', seq: 2 });
    expect(other.res.statusCode).toBe(409);
    for (const bad of [{}, { boxId: BOX_ID, seq: 2, sealed: 'x' }, { boxId: BOX_ID, seq: 2, sealed: one.sealed, extra: 1 }, { boxId: BOX_ID, seq: '2', sealed: one.sealed }]) {
      expect((await r.cloud.app.inject({ method: 'POST', url: LIST, headers: r.admin, payload: bad })).statusCode).toBe(400);
    }
    expect((await r.cloud.app.inject({ method: 'PUT', url: `${LIST}/external`, headers: r.admin, payload: { boxId: BOX_ID, seq: 2, sealed: one.sealed } })).statusCode).toBe(409);
    expect((await r.cloud.app.inject({ method: 'PUT', url: `${LIST}/nonsense`, headers: r.admin, payload: { boxId: BOX_ID, seq: 2, sealed: one.sealed } })).statusCode).toBe(400);
    expect(await r.sync.sources!.relayPoll()).toBe('applied');
  });

  it('another surau cannot reach it: its box sees nothing, its person has no box to seal to', async () => {
    const r = await rig();
    const db = cloudDb(r);
    db.prepare("INSERT OR IGNORE INTO suraus (id, name, created_at, created_by) VALUES ('kolej', 'Kolej', '2026-11-01T00:00:00.000Z', 'test')").run();
    const k = insertSite(db, { boxId: 'bbbb000000000002', surauId: 'kolej' });
    await phone(r, 'put', rtsp('Satu'));
    expect((await r.cloud.app.inject({ method: 'GET', url: RELAY, headers: k.headers })).statusCode).toBe(404);
    const ack = await r.cloud.app.inject({ method: 'POST', url: `${RELAY}/ack`, headers: k.headers, payload: { seq: 1, ok: false, code: 'error' } });
    expect(ack.json()).toEqual({ acknowledged: false });
    expect((await view(r)).pending).toBe(true);
    const other = await loginAs(r.cloud.app, 'live', undefined, 'kolej');
    const theirs = await r.cloud.app.inject({ method: 'GET', url: LIST, headers: other.headers });
    expect(theirs.json()).toMatchObject({ sources: [], pending: false, relay: null });
    const sealed = sealToBox(r.publicJwk as never, '{}', relayAad(BOX_ID, 1));
    const sent = await r.cloud.app.inject({ method: 'POST', url: LIST, headers: other.headers, payload: { boxId: BOX_ID, seq: 1, sealed } });
    expect(sent.statusCode).toBe(409);
    expect(sent.json().code).toBe('no_box');
    // a person and a call with no login on the box's routes; the box this change is not for
    expect((await r.cloud.app.inject({ method: 'GET', url: RELAY, headers: r.admin })).statusCode).toBe(404);
    expect([401, 403]).toContain((await r.cloud.app.inject({ method: 'GET', url: RELAY })).statusCode);
    const second = insertSite(db, { boxId: 'cccc000000000003', surauId: 'sdm' });
    expect((await r.cloud.app.inject({ method: 'GET', url: RELAY, headers: second.headers })).statusCode).toBe(404);
    // a box answers its own routes (the cloud has the queue)
    const onBox = await loginAs(r.h.app, 'live');
    expect((await r.h.app.inject({ method: 'GET', url: RELAY, headers: onBox.headers, remoteAddress: LAN })).statusCode).toBe(404);
  });

  it('an old cloud (404 on the relay) is asked again only after hours, and the camera relay is not disturbed', async () => {
    const r = await rig();
    const seen: string[] = [];
    r.hook.impl = (async (i: Parameters<typeof fetch>[0], n?: RequestInit) => {
      const path = new URL(String(i)).pathname;
      seen.push(path);
      if (path.startsWith('/api/sync/source-')) return new Response(JSON.stringify({ message: 'Route not found', statusCode: 404 }), { status: 404, headers: { 'content-type': 'application/json' } });
      return r.cloud.fetch(i, n);
    }) as typeof fetch;
    expect(await r.sync.sources!.relayPoll()).toBe('unsupported');
    expect(await r.sync.sources!.relayPoll()).toBe('skipped');
    expect(seen.filter((p) => p === RELAY)).toHaveLength(1);
    // the camera's own poll is as before (nothing waits)
    expect(await r.sync.relayPoll()).toBe('none');
    expect(seen).toContain('/api/sync/camera-relay');
    r.hook.impl = r.cloud.fetch;
    r.clock.t += 7 * 3_600_000;
    expect(await r.sync.sources!.relayPoll()).toBe('none');
  });

  it('the camera poll also looks for a waiting source change, in the same round', async () => {
    const r = await rig();
    await phone(r, 'put', rtsp('Satu'));
    await r.sync.relayPoll();
    expect(r.store.list().map((s) => s.name)).toEqual(['Satu']);
  });

  it('the Worker mark stays while either relay still waits for the box, and is cleared when neither does', async () => {
    const r = await rig();
    setOutboxOn(cloudDb(r), true);
    const markRow = () => cloudDb(r).prepare("SELECT kind FROM worker_outbox WHERE key = ?").get(`camera/${BOX_ID}`) as { kind: string } | undefined;
    await phone(r, 'put', rtsp('Satu'));
    expect(markRow()).toMatchObject({ kind: 'camera_put' });
    // a camera answer arrives while the source change still waits: the mark stays
    const { enqueueCameraMark } = await import('../src/sync/workerOutbox.ts');
    cloudDb(r).exec('BEGIN');
    enqueueCameraMark(cloudDb(r), BOX_ID, false, r.clock.now());
    cloudDb(r).exec('COMMIT');
    expect(markRow()).toMatchObject({ kind: 'camera_put' });
    expect(await r.sync.sources!.relayPoll()).toBe('applied');
    expect(markRow()).toMatchObject({ kind: 'camera_delete' });
  });
});

describe('audit 1: the cloud route reaches the page, and the box ingest learns of a relayed change', () => {
  const healthOf = async (r: Rig): Promise<string[]> => (await r.cloud.app.inject({ method: 'GET', url: '/api/health', headers: r.admin })).json().features as string[];

  it('H1: the cloud lists videoSources for a surau whose linked main box reported it, and for no other', async () => {
    const r = await rig();
    expect(await healthOf(r)).toContain('videoSources');
    // the same rule as the relay: the list the phone reads says the box can apply a change
    expect((await view(r)) as Record<string, unknown>).toMatchObject({ boxHasSources: true });
    // an older box (it never reported the feature) is not listed, and the relay says box_old
    cloudDb(r).prepare('UPDATE sites SET box_features = ? WHERE box_id = ?').run('video,posterStretch', BOX_ID);
    expect(await healthOf(r)).not.toContain('videoSources');
    expect((await view(r)) as Record<string, unknown>).toMatchObject({ boxHasSources: false });
    // a box that never reported at all
    cloudDb(r).prepare('UPDATE sites SET box_features = NULL WHERE box_id = ?').run();
    expect(await healthOf(r)).not.toContain('videoSources');
    // a revoked site does not count
    cloudDb(r).prepare('UPDATE sites SET box_features = ?, revoked_at = ? WHERE box_id = ?').run('video,videoSources', '2026-12-01T00:00:00.000Z', BOX_ID);
    expect(await healthOf(r)).not.toContain('videoSources');
  });

  it('H1: the anonymous answer for the named box lists it too; a surau with no linked box and the neutral answer do not', async () => {
    const r = await rig();
    const anon = await r.cloud.app.inject({ method: 'GET', url: '/api/health', headers: { 'x-maxcom-box': BOX_ID } });
    expect(anon.json().features).toContain('videoSources');
    const neutral = await r.cloud.app.inject({ method: 'GET', url: '/api/health' });
    expect(neutral.json().features).not.toContain('videoSources');
  });

  it('M1: a source made, changed and deleted through the relay tells the box ingest, with the slot of a deleted push source', async () => {
    const r = await rig();
    await phone(r, 'put', { name: 'Riba', kind: 'laptop', type: 'rtmp' });
    expect(await r.sync.sources!.relayPoll()).toBe('applied');
    expect(r.changed).toEqual(['all']);
    const rec = r.store.list()[0]!;
    expect(rec.slot).toBeGreaterThanOrEqual(1);
    await phone(r, 'put', { id: rec.id, enabled: false });
    expect(await r.sync.sources!.relayPoll()).toBe('applied');
    expect(r.changed).toEqual(['all', 'all']);
    await phone(r, 'delete', { id: rec.id });
    expect(await r.sync.sources!.relayPoll()).toBe('applied');
    expect(r.changed).toEqual(['all', 'all', rec.slot]);
    // a refused change tells nobody
    const again = r.store.create({ name: 'Kamera', kind: 'ipCamera', type: 'rtsp', url: RTSP, username: 'viewer', password: PASSWORD });
    r.use.add(again.id);
    r.changed.length = 0;
    await phone(r, 'delete', { id: again.id });
    expect(await r.sync.sources!.relayPoll()).toBe('refused');
    expect(r.changed).toEqual([]);
  });

  it('M1: sources restored from the cloud tell the box ingest once', async () => {
    const r = await rig();
    r.store.create({ name: 'Riba', kind: 'laptop', type: 'rtmp' });
    expect(await r.sync.sources!.push()).toBe('stored');
    // a replaced box: an empty store asks the cloud
    const fresh = new SourceStore(join(r.h.dataDir, 'second'), { boxIps: [LAN], now: r.clock.now });
    const changed: Array<number | 'all'> = [];
    const second = new CameraSecretSync({ db: r.h.app.surau.db, dataDir: r.h.dataDir, now: r.clock.now, boxIps: [LAN], fetchImpl: r.hook.impl, boxId: BOX_ID, auto: false, sourceStore: fresh, onSourcesChanged: (slot) => void changed.push(slot ?? 'all') });
    r.h.app.surau.db.prepare("DELETE FROM sync_state WHERE key LIKE 'source_secret%'").run();
    expect(await second.sources!.restore()).toBe('restored');
    expect(fresh.list()).toHaveLength(1);
    expect(changed).toEqual(['all']);
  });
});

describe('gate fixes: a transient store error, a replayed create, the shown values', () => {
  it('A2: a store that cannot be read now leaves the number unused, and the same message applies later', async () => {
    const r = await rig();
    await phone(r, 'put', rtsp('Dewan'));
    const list = join(r.h.dataDir, 'secret', 'live-sources.json');
    r.store.create({ name: 'Lain', kind: 'laptop', type: 'rtmp' });
    renameSync(list, `${list}.bak`);
    mkdirSync(list);
    expect(await r.sync.sources!.relayPoll()).toBe('failed');
    rmSync(list, { recursive: true });
    renameSync(`${list}.bak`, list);
    // the number was not spent: the same message is applied now
    expect(await r.sync.sources!.relayPoll()).toBe('applied');
    expect(r.store.list().map((s) => s.name).sort()).toEqual(['Dewan', 'Lain']);
  });

  it('A2: a create that is played again after the source exists answers ok and makes no second source', async () => {
    const r = await rig();
    const one = await phone(r, 'put', rtsp('Dewan'));
    expect(await r.sync.sources!.relayPoll()).toBe('applied');
    // the process was stopped after the store was written and before the number was kept
    cloudDb(r).prepare("UPDATE source_relay SET seq = 2, sealed = ?, state = 'pending' WHERE source_id = 'new1'").run(
      sealToBox((await view(r)).relay!.key, await signedPlain(r, { seq: 2, boxId: BOX_ID, op: 'put', source: rtsp('Dewan') }), relayAad(BOX_ID, 2)),
    );
    expect(one.seq).toBe(1);
    expect(await r.sync.sources!.relayPoll()).toBe('applied');
    expect(r.store.list()).toHaveLength(1);
  });

  it('X22: the whole form of a source in use, with nothing changed, is accepted', async () => {
    const r = await rig();
    const rec = r.store.create({ name: 'Dewan', kind: 'ipCamera', type: 'rtsp', url: RTSP, username: 'viewer', password: PASSWORD });
    r.use.add(rec.id);
    await r.sync.sources!.push();
    await phone(r, 'put', { id: rec.id, name: 'Dewan utama', url: RTSP, username: 'viewer', password: CAMERA_PASSWORD_MASK });
    expect(await r.sync.sources!.relayPoll()).toBe('applied');
    expect(r.store.get(rec.id)).toMatchObject({ name: 'Dewan utama' });
    expect(r.store.get(rec.id)!.camera).toMatchObject({ url: RTSP, username: 'viewer', password: PASSWORD });
    // the stored values typed back are no change either; a different password is
    await phone(r, 'put', { id: rec.id, url: RTSP, username: 'viewer', password: PASSWORD });
    expect(await r.sync.sources!.relayPoll()).toBe('applied');
    await phone(r, 'put', { id: rec.id, url: RTSP, username: 'viewer', password: 'lain123456' });
    expect(await r.sync.sources!.relayPoll()).toBe('refused');
    expect(r.store.get(rec.id)!.camera?.password).toBe(PASSWORD);
  });
});
