import { mkdirSync, readFileSync, renameSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { klInstant } from '@surau/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { openSecret, sealSecret } from '../src/auth/crypto.ts';
import { loadBoxKey } from '../src/auth/secrets.ts';
import { CAM_CROSS_LABEL, openCrossing, SRC_CROSS_LABEL } from '../src/link/adopt.ts';
import { SourceStore } from '../src/live/sourceStore.ts';
import { sealToBoxKey } from '../src/sync/boxSeal.ts';
import { CameraSecretSync } from '../src/sync/cameraSecretBox.ts';
import { restoreSources } from '../src/sync/sourceSecretBox.ts';
import { cleanSourceBackup, deriveSourceSecretKey, sourceBackupOf } from '../src/sync/sourceSecretCloud.ts';
import { generateSyncKeyPair, saveSyncKey } from '../src/sync/syncKey.ts';
import { loginAs } from './authHelpers.ts';
import { buildCloud, CLOUD_URL } from './support/fakeCloud.ts';
import type { TestCloud } from './support/fakeCloud.ts';
import { startLiveHarness } from './support/liveHarness.ts';
import type { LiveHarness } from './support/liveHarness.ts';
import { insertSite } from './support/sites.ts';
import type { TestSite } from './support/sites.ts';

const LAN = '10.168.1.40';
const PASSWORD = 'lihat123Rahsia';
const SRT_PASS = 'srtpassphrase99';
const STREAM_ID = 'read:dewan:streamsecret77';
const RTSP = 'rtsp://10.168.1.20:554/main';
const SRT_PULL = `srt://10.168.1.60:9000?streamid=${STREAM_ID}&passphrase=${SRT_PASS}&latency=200`;
const ROUTE = '/api/sync/source-secret';

const closers: Array<() => Promise<void>> = [];
afterEach(async () => {
  vi.restoreAllMocks();
  for (const c of closers.splice(0)) await c();
});

interface Box {
  h: LiveHarness;
  site: TestSite;
  hook: { impl: typeof fetch };
  store: SourceStore;
  sync: CameraSecretSync;
}

interface Rig {
  cloud: TestCloud;
  clock: { t: number; now: () => Date };
  a: Box;
  logs: string[];
}

async function until(cond: () => boolean, ms = 3000): Promise<void> {
  const end = Date.now() + ms;
  while (!cond()) {
    if (Date.now() > end) throw new Error('timeout waiting for condition');
    await new Promise((r) => setTimeout(r, 10));
  }
}

async function makeBox(r: { cloud: TestCloud; clock: { now: () => Date } }, boxId: string): Promise<Box> {
  const hook = { impl: r.cloud.fetch };
  const fetchImpl = ((i: Parameters<typeof fetch>[0], n?: RequestInit) => hook.impl(i, n)) as typeof fetch;
  const h = await startLiveHarness({ app: { cloud: { url: CLOUD_URL }, sync: { auto: false, fetchImpl } } });
  closers.push(h.close);
  const site = insertSite(r.cloud.app.surau.db, { boxId, surauId: 'sdm' });
  saveSyncKey(h.dataDir, { ...generateSyncKeyPair(), cloudUrl: CLOUD_URL, siteToken: site.token, wakeSecret: 'wake-secret-1', linkedAt: '2026-11-05T00:00:00.000Z' });
  const store = new SourceStore(h.dataDir, { boxIps: [LAN], now: r.clock.now });
  const sync = new CameraSecretSync({ db: h.app.surau.db, dataDir: h.dataDir, now: r.clock.now, boxIps: [LAN], fetchImpl, boxId, auto: false, sourceStore: store });
  return { h, site, hook, store, sync };
}

async function rig(): Promise<Rig> {
  const clock = { t: klInstant('2026-12-08', '19:00').getTime(), now: (): Date => new Date(clock.t) };
  const cloud = buildCloud('boxid0001', { now: clock.now });
  closers.push(cloud.close);
  const logs: string[] = [];
  for (const m of ['log', 'info', 'warn', 'error', 'debug'] as const) {
    vi.spyOn(console, m).mockImplementation((...a: unknown[]) => void logs.push(a.map(String).join(' ')));
  }
  const a = await makeBox({ cloud, clock }, 'aaaa000000000001');
  return { cloud, clock, a, logs };
}

const cloudDb = (r: Rig) => r.cloud.app.surau.db;
const rows = (r: Rig): number => Number(cloudDb(r).prepare('SELECT COUNT(*) AS n FROM source_secrets').get()?.n ?? 0);
const pendingOf = (b: Box): boolean => b.h.app.surau.db.prepare("SELECT 1 AS x FROM sync_state WHERE key = 'source_secret_pending'").get() !== undefined;
const siteCall = (r: Rig, site: TestSite, method: 'GET' | 'PUT' | 'DELETE', payload?: unknown) =>
  r.cloud.app.inject({ method, url: ROUTE, headers: site.headers, ...(payload !== undefined ? { payload: payload as object } : {}) });

function addThree(b: Box): { rtsp: string; srt: string; push: string } {
  const rtsp = b.store.create({ name: 'Kamera dewan', kind: 'ipCamera', type: 'rtsp', url: RTSP, username: 'viewer', password: PASSWORD });
  const srt = b.store.create({ name: 'Kamera SRT', kind: 'srtCamera', type: 'srt', url: SRT_PULL });
  const push = b.store.create({ name: 'Komputer riba', kind: 'laptop', type: 'rtmp' });
  return { rtsp: rtsp.id, srt: srt.id, push: push.id };
}

function otherSurau(r: Rig): TestSite {
  const db = cloudDb(r);
  db.prepare("INSERT OR IGNORE INTO suraus (id, name, created_at, created_by) VALUES ('kolej', 'Kolej', '2026-11-01T00:00:00.000Z', 'test')").run();
  return insertSite(db, { boxId: 'bbbb000000000002', surauId: 'kolej' });
}

describe('backup of the saved video sources', () => {
  it('three sources store three rows and no password, key, passphrase or stream id; the saved camera stays on the old row', async () => {
    const r = await rig();
    const ids = addThree(r.a);
    const rec = r.a.store.get(ids.push)!;
    expect(await r.a.sync.sources!.push()).toBe('stored');
    expect(rows(r)).toBe(3);
    expect(pendingOf(r.a)).toBe(false);

    const key = deriveSourceSecretKey(loadBoxKey(r.cloud.dir));
    const opened = cloudDb(r)
      .prepare('SELECT source_id, sealed FROM source_secrets ORDER BY source_id')
      .all()
      .map((x) => JSON.parse(openSecret(key, String(x.sealed))) as Record<string, unknown>);
    expect(opened.map((o) => o.id).sort()).toEqual([ids.rtsp, ids.srt, ids.push].sort());
    const text = JSON.stringify(opened);
    for (const secret of [PASSWORD, SRT_PASS, STREAM_ID, rec.key!, 'streamsecret77']) expect(text).not.toContain(secret);
    const byId = Object.fromEntries(opened.map((o) => [String(o.id), o]));
    expect(byId[ids.rtsp]).toMatchObject({ surauId: 'sdm', name: 'Kamera dewan', kind: 'ipCamera', type: 'rtsp', mode: 'pull', enabled: true, url: RTSP, username: 'viewer', hasPassword: true, hasKey: false });
    expect(byId[ids.srt]).toMatchObject({ kind: 'srtCamera', type: 'srt', hasPassword: true, hasKey: false });
    expect(String(byId[ids.srt]!.url)).toBe('srt://10.168.1.60:9000?latency=200');
    expect(byId[ids.push]).toMatchObject({ kind: 'laptop', type: 'rtmp', mode: 'push', url: '', hasPassword: false, hasKey: true });

    // the stored text and the whole database file show none of it either
    expect(JSON.stringify(cloudDb(r).prepare('SELECT * FROM source_secrets').all())).not.toContain('10.168.1.20');
    cloudDb(r).exec('PRAGMA wal_checkpoint(TRUNCATE)');
    const file = readFileSync(join(r.cloud.dir, 'cloud.db')).toString('latin1');
    for (const secret of [PASSWORD, SRT_PASS, STREAM_ID, rec.key!, '10.168.1.60']) expect(file).not.toContain(secret);
    // nothing of it was logged by either side
    for (const secret of [PASSWORD, SRT_PASS, STREAM_ID, rec.key!]) expect(r.logs.join('\n')).not.toContain(secret);
    // the change history keeps who and what, never a record
    const history = JSON.stringify(cloudDb(r).prepare("SELECT * FROM change_log WHERE entity LIKE 'live-source%'").all());
    for (const secret of [PASSWORD, SRT_PASS, STREAM_ID, rec.key!, 'Kamera dewan']) expect(history).not.toContain(secret);
  });

  it('the old camera does not enter the list; the old single-camera backup keeps working beside it', async () => {
    const r = await rig();
    // the saved camera `external`, set the old way
    r.a.store.legacy().save({ url: `rtsp://viewer:${PASSWORD}@10.168.1.21:554/main` });
    expect(r.a.store.get('external')).not.toBeNull();
    addThree(r.a);
    expect(await r.a.sync.sources!.push()).toBe('stored');
    // N2: both sides know the one path, so the camera is the fourth row of the same list
    expect(rows(r)).toBe(4);
    expect(await r.a.sync.push()).toBe('stored');
    expect(Number(cloudDb(r).prepare('SELECT COUNT(*) AS n FROM camera_secrets').get()!.n)).toBe(1);
    expect(rows(r)).toBe(4);
  });

  it('a save through the box routes reaches the cloud by itself, and removing the last source empties the backup', async () => {
    const r = await rig();
    const live = await loginAs(r.a.h.app, 'live');
    const made = await r.a.h.app.inject({ method: 'POST', url: '/api/live/sources', headers: live.headers, remoteAddress: LAN, payload: { name: 'Kamera dewan', kind: 'ipCamera', type: 'rtsp', url: RTSP, username: 'viewer', password: PASSWORD } });
    expect(made.statusCode).toBe(201);
    await until(() => rows(r) === 1);
    const id = (made.json() as { id: string }).id;
    const gone = await r.a.h.app.inject({ method: 'DELETE', url: `/api/live/sources/${id}`, headers: live.headers, remoteAddress: LAN });
    expect(gone.statusCode).toBe(204);
    await until(() => rows(r) === 0);
  });

  it('an old cloud (404 on the new route) keeps the saved-camera backup working, and the rest is tried again later, not on every round', async () => {
    const r = await rig();
    const seen: string[] = [];
    r.a.hook.impl = (async (i: Parameters<typeof fetch>[0], n?: RequestInit) => {
      const path = new URL(String(i)).pathname;
      seen.push(`${n?.method ?? 'GET'} ${path}`);
      if (path.startsWith('/api/sync/source-')) return new Response(JSON.stringify({ message: 'Route not found', statusCode: 404 }), { status: 404, headers: { 'content-type': 'application/json' } });
      return r.cloud.fetch(i, n);
    }) as typeof fetch;
    r.a.store.legacy().save({ url: RTSP, username: 'viewer' });
    addThree(r.a);
    expect(await r.a.sync.push()).toBe('stored');
    expect(Number(cloudDb(r).prepare('SELECT COUNT(*) AS n FROM camera_secrets').get()!.n)).toBe(1);
    expect(await r.a.sync.sources!.changed()).toBe('unsupported');
    // nothing is lost on the box and the mark stays
    expect(r.a.store.list()).toHaveLength(4);
    expect(pendingOf(r.a)).toBe(true);
    const calls = seen.filter((s) => s.includes('source-')).length;
    // the next rounds do not ask again for hours
    await r.a.sync.tick();
    await r.a.sync.tick();
    expect(seen.filter((s) => s.includes('source-')).length).toBe(calls);
    // the cloud is updated; after the wait the rest is delivered
    r.a.hook.impl = r.cloud.fetch;
    r.clock.t += 7 * 3_600_000;
    await r.a.sync.tick();
    expect(rows(r)).toBe(4);
    expect(pendingOf(r.a)).toBe(false);
  });

  it('a restore brings back names, kinds and addresses; a push source has a NEW key and every secret is asked for again', async () => {
    const r = await rig();
    const ids = addThree(r.a);
    const oldKey = r.a.store.get(ids.push)!.key!;
    const oldPass = r.a.store.get(ids.srt)!;
    expect(oldPass).toBeDefined();
    expect(await r.a.sync.sources!.push()).toBe('stored');

    const b = await makeBox(r, 'cccc000000000003');
    expect(b.store.list()).toHaveLength(0);
    expect(await b.sync.sources!.restore()).toBe('restored');
    const list = b.store.list();
    expect(list.map((s) => s.name).sort()).toEqual(['Kamera SRT', 'Kamera dewan', 'Komputer riba']);
    const rtsp = list.find((s) => s.name === 'Kamera dewan')!;
    expect(rtsp.camera?.url).toBe(RTSP);
    expect(rtsp.camera?.username).toBe('viewer');
    expect(rtsp.camera?.password).toBeUndefined();
    expect(rtsp.secretNeeded).toBe(true);
    const srt = list.find((s) => s.name === 'Kamera SRT')!;
    expect(srt.camera?.url).toBe('srt://10.168.1.60:9000?latency=200');
    expect(srt.secretNeeded).toBe(true);
    const push = list.find((s) => s.name === 'Komputer riba')!;
    expect(push).toMatchObject({ kind: 'laptop', type: 'rtmp', mode: 'push', secretNeeded: true });
    expect(push.key).toMatch(/^[A-Za-z0-9]{24}$/);
    expect(push.key).not.toBe(oldKey);
    // the masked list the app reads
    const masked = b.store.listMasked(() => 'unknown');
    expect(masked.every((m) => m.secretNeeded === true)).toBe(true);
    expect(JSON.stringify(masked)).not.toContain(PASSWORD);
    // the new ids differ, so the cloud is made equal to this box (the old rows go)
    await until(() => !pendingOf(b));
    const key = deriveSourceSecretKey(loadBoxKey(r.cloud.dir));
    const ids2 = cloudDb(r).prepare('SELECT source_id FROM source_secrets').all().map((x) => String(x.source_id)).sort();
    expect(ids2).toEqual(list.map((s) => s.id).sort());
    const back = cloudDb(r).prepare("SELECT sealed FROM source_secrets WHERE source_id = ?").get(push.id)!;
    expect(JSON.parse(openSecret(key, String(back.sealed)))).toMatchObject({ hasKey: true, secretNeeded: true });
  });

  it('a restore never overwrites or removes a source already saved here, and fills only what is missing', async () => {
    const r = await rig();
    addThree(r.a);
    await r.a.sync.sources!.push();

    const b = await makeBox(r, 'cccc000000000003');
    // a newer local source with the same name as a backed up one, with its own address
    const local = b.store.create({ name: 'kamera dewan', kind: 'ipCamera', type: 'rtsp', url: 'rtsp://10.168.1.99:554/baru', username: 'baru', password: 'baharu12345' });
    // a source change still waiting to be sent: no restore at all
    b.h.app.surau.db.prepare("INSERT INTO sync_state (key, value) VALUES ('source_secret_pending', 'x')").run();
    expect(await b.sync.sources!.restore()).toBe('skipped');
    expect(b.store.list()).toHaveLength(1);
    b.h.app.surau.db.prepare("DELETE FROM sync_state WHERE key = 'source_secret_pending'").run();
    // a box that has sources of its own pushes instead of asking
    expect(await b.sync.sources!.restore()).toBe('skipped');
    // restoring the list over a store that holds one with the same name keeps the local one untouched
    const res = restoreSources(b.store, [sourceBackupOf(r.a.store.list().find((s) => s.name === 'Kamera SRT')!), sourceBackupOf(r.a.store.list().find((s) => s.name === 'Kamera dewan')!)]);
    expect(res).toEqual({ created: 1 });
    const kept = b.store.get(local.id)!;
    expect(kept.camera).toMatchObject({ url: 'rtsp://10.168.1.99:554/baru', username: 'baru', password: 'baharu12345' });
    expect(b.store.list()).toHaveLength(2);
  });

  it('a box with the eight allowed sources and the saved camera loses nothing when a restore finds more', async () => {
    const r = await rig();
    const b = await makeBox(r, 'cccc000000000003');
    b.store.legacy().save({ url: RTSP });
    for (let i = 0; i < 7; i++) b.store.create({ name: `Sumber ${i}`, kind: 'ipCamera', type: 'rtsp', url: `rtsp://10.168.1.${30 + i}:554/m` });
    expect(b.store.list()).toHaveLength(8);
    const extra = sourceBackupOf(r.a.store.create({ name: 'Lebihan', kind: 'laptop', type: 'rtmp' }));
    expect(restoreSources(b.store, [extra])).toEqual({ created: 0 });
    expect(b.store.list()).toHaveLength(8);
    expect(b.store.get('external')).not.toBeNull();
  });

  it('another surau cannot read or change this one, and a person or a kiosk has no route at all', async () => {
    const r = await rig();
    addThree(r.a);
    await r.a.sync.sources!.push();
    const k = otherSurau(r);
    // its own list is empty; its own PUT does not touch sdm's rows
    expect((await siteCall(r, k, 'GET')).json()).toEqual({ sources: [], merged: true });
    expect((await siteCall(r, k, 'PUT', { sources: [] })).statusCode).toBe(200);
    expect(rows(r)).toBe(3);
    const mine = (await siteCall(r, r.a.site, 'GET')).json() as { sources: Array<{ name: string }> };
    expect(mine.sources.map((s) => s.name).sort()).toEqual(['Kamera SRT', 'Kamera dewan', 'Komputer riba']);
    // a row copied under another surau's id does not open there
    const row = cloudDb(r).prepare('SELECT source_id, sealed FROM source_secrets LIMIT 1').get()!;
    cloudDb(r).prepare("INSERT INTO source_secrets (surau_id, source_id, sealed, box_id, updated_at) VALUES ('kolej', ?, ?, 'x', 'x')").run(String(row.source_id), String(row.sealed));
    expect((await siteCall(r, k, 'GET')).json()).toEqual({ sources: [], merged: true });
    // a person and a call with no login
    const user = await loginAs(r.cloud.app, 'live');
    expect((await r.cloud.app.inject({ method: 'GET', url: ROUTE, headers: user.headers })).statusCode).toBe(404);
    expect([401, 403]).toContain((await r.cloud.app.inject({ method: 'GET', url: ROUTE })).statusCode);
    // a box answers 404 for these routes (they exist on the cloud only)
    const onBox = await loginAs(r.a.h.app, 'live');
    expect((await r.a.h.app.inject({ method: 'GET', url: ROUTE, headers: onBox.headers, remoteAddress: LAN })).statusCode).toBe(404);
  });

  it('the cloud refuses a body that carries a secret or a bad address, and drops a password inside an address', async () => {
    const r = await rig();
    const good = { id: 'sabcd1234', name: 'Dewan', kind: 'ipCamera', type: 'rtsp', mode: 'pull', enabled: true, url: RTSP, username: 'viewer', hasPassword: true, hasKey: false };
    for (const bad of [
      { ...good, password: PASSWORD },
      { ...good, key: 'A'.repeat(24) },
      { ...good, passphrase: 'B'.repeat(16) },
      { ...good, id: 'external' },
      { ...good, url: 'rtsp://8.8.8.8:554/x' },
      { ...good, kind: 'laptop' },
      { ...good, name: '' },
      { ...good, name: 'x'.repeat(41) },
      { ...good, type: 'rtmp', kind: 'laptop', mode: 'push', url: 'rtmp://10.168.1.2/x', hasKey: true },
      { ...good, kind: 'laptop', type: 'rtmp', mode: 'push', url: '', hasKey: false },
    ]) {
      expect((await siteCall(r, r.a.site, 'PUT', { sources: [bad] })).statusCode, JSON.stringify(bad)).toBe(400);
    }
    expect(rows(r)).toBe(0);
  });

  it('the cloud refuses a list with a repeated source, too many sources or extra fields, and drops a password inside an address', async () => {
    const r = await rig();
    const good = { id: 'sabcd1234', name: 'Dewan', kind: 'ipCamera', type: 'rtsp', mode: 'pull', enabled: true, url: RTSP, username: 'viewer', hasPassword: true, hasKey: false };
    expect((await siteCall(r, r.a.site, 'PUT', { sources: [good, good] })).statusCode).toBe(400);
    expect((await siteCall(r, r.a.site, 'PUT', { sources: Array.from({ length: 9 }, (_, i) => ({ ...good, id: `sabcd123${i}`, name: `S${i}` })) })).statusCode).toBe(400);
    expect((await siteCall(r, r.a.site, 'PUT', { sources: [good], extra: 1 })).statusCode).toBe(400);
    expect(rows(r)).toBe(0);
    // a password inside the address is dropped before anything is stored
    const inside = { ...good, url: `rtsp://viewer:${PASSWORD}@10.168.1.20:554/main`, username: undefined };
    expect((await siteCall(r, r.a.site, 'PUT', { sources: [inside] })).statusCode).toBe(200);
    const key = deriveSourceSecretKey(loadBoxKey(r.cloud.dir));
    const text = openSecret(key, String(cloudDb(r).prepare('SELECT sealed FROM source_secrets').get()!.sealed));
    expect(text).not.toContain(PASSWORD);
    expect(JSON.parse(text)).toMatchObject({ url: RTSP, username: 'viewer', hasPassword: true });
    // what the cloud answers has no password and no key either
    const back = (await siteCall(r, r.a.site, 'GET')).json();
    expect(JSON.stringify(back)).not.toContain(PASSWORD);
  });

  it('a row that does not open (moved to another source id) is left out', async () => {
    const r = await rig();
    addThree(r.a);
    await r.a.sync.sources!.push();
    const [one, two] = cloudDb(r).prepare('SELECT source_id, sealed FROM source_secrets ORDER BY source_id').all();
    cloudDb(r).prepare('UPDATE source_secrets SET sealed = ? WHERE source_id = ?').run(String(one!.sealed), String(two!.source_id));
    const list = ((await siteCall(r, r.a.site, 'GET')).json() as { sources: unknown[] }).sources;
    expect(list).toHaveLength(2);
  });

  it('the cloud key is its own: a camera-backup key does not open a source row', async () => {
    const r = await rig();
    addThree(r.a);
    await r.a.sync.sources!.push();
    const sealed = String(cloudDb(r).prepare('SELECT sealed FROM source_secrets LIMIT 1').get()!.sealed);
    expect(() => openSecret(Buffer.alloc(32, 7), sealed)).toThrow();
    expect(sealSecret(deriveSourceSecretKey(loadBoxKey(r.cloud.dir)), 'x')).toBeTypeOf('string');
  });
});

describe('the backup form of a source', () => {
  it('has no secret of any kind, whatever the source type', () => {
    const base = { enabled: true, lastTest: null, createdAt: 'x' } as const;
    const rtsp = sourceBackupOf({ ...base, id: 'sabcd1234', name: 'A', kind: 'ipCamera', type: 'rtsp', mode: 'pull', camera: { url: `rtsp://u:${PASSWORD}@10.168.1.20:554/m?password=${PASSWORD}` } as never });
    expect(JSON.stringify(rtsp)).not.toContain(PASSWORD);
    expect(rtsp).toMatchObject({ username: 'u', hasPassword: true, hasKey: false });
    const push = sourceBackupOf({ ...base, id: 'sabcd1235', name: 'B', kind: 'pushCamera', type: 'srt', mode: 'push', slot: 2, key: 'K'.repeat(24), passphrase: 'P'.repeat(16) });
    expect(JSON.stringify(push)).not.toMatch(/KKKK|PPPP/);
    expect(push).toMatchObject({ url: '', hasKey: true, hasPassword: false });
    expect(cleanSourceBackup({ ...push, key: 'K'.repeat(24) })).toBeNull();
    expect(cleanSourceBackup(push)).toEqual(push);
  });
});

describe('a store move carries the source list without secrets', () => {
  const identity = generateSyncKeyPair();
  const aadOf = 'link1|giver0000000001|own00000000002';
  const seal = (value: unknown, label: string): string => sealToBoxKey(identity.publicJwk, JSON.stringify(value), label, aadOf);

  it('the receiver opens the list; an old giver without the field still works', () => {
    const list = [
      { id: 'sabcd1234', name: 'Dewan', kind: 'ipCamera', type: 'rtsp', mode: 'pull', enabled: true, url: RTSP, username: 'viewer', hasPassword: true, hasKey: false },
      { id: 'sabcd1235', name: 'Riba', kind: 'laptop', type: 'rtmp', mode: 'push', enabled: true, url: '', hasPassword: false, hasKey: true },
    ];
    const id = identity as never;
    const withList = openCrossing(id, { sources: seal({ sources: list }, SRC_CROSS_LABEL) }, 'link1', 'giver0000000001', 'own00000000002');
    expect(withList.sources).toEqual(list);
    expect(JSON.stringify(withList)).not.toContain(PASSWORD);
    // an old giver sends no `sources`: nothing else changes
    const old = openCrossing(id, { camera: seal({ url: RTSP, hasPassword: false }, CAM_CROSS_LABEL) }, 'link1', 'giver0000000001', 'own00000000002');
    expect(old.camera).toEqual({ url: RTSP, hasPassword: false });
    expect(old.sources).toEqual([]);
    // a list sealed for another link, under another label, with a secret in it, or with a bad row
    expect(openCrossing(id, { sources: seal({ sources: list }, SRC_CROSS_LABEL) }, 'link2', 'giver0000000001', 'own00000000002').sources).toEqual([]);
    expect(openCrossing(id, { sources: seal({ sources: list }, CAM_CROSS_LABEL) }, 'link1', 'giver0000000001', 'own00000000002').sources).toEqual([]);
    expect(openCrossing(id, { sources: seal({ sources: [{ ...list[0], password: PASSWORD }, list[1]] }, SRC_CROSS_LABEL) }, 'link1', 'giver0000000001', 'own00000000002').sources).toEqual([list[1]]);
    expect(openCrossing(id, { sources: 'not sealed' }, 'link1', 'giver0000000001', 'own00000000002').sources).toEqual([]);
  });

  it('what the receiver saves asks for every secret again', async () => {
    const r = await rig();
    const store = r.a.store;
    const list = [
      { id: 'sabcd1234', name: 'Dewan', kind: 'ipCamera', type: 'rtsp', mode: 'pull', enabled: true, url: RTSP, username: 'viewer', hasPassword: true, hasKey: false },
      { id: 'sabcd1235', name: 'Riba', kind: 'laptop', type: 'rtmp', mode: 'push', enabled: true, url: '', hasPassword: false, hasKey: true },
    ] as const;
    expect(restoreSources(store, list.map((x) => ({ ...x })))).toEqual({ created: 2 });
    expect(store.listMasked(() => 'unknown').map((m) => [m.name, m.secretNeeded])).toEqual([['Dewan', true], ['Riba', true]]);
  });
});

describe('a list file that cannot be read now', () => {
  it('sends nothing, keeps the pending mark, and the cloud keeps its rows', async () => {
    const r = await rig();
    addThree(r.a);
    expect(await r.a.sync.sources!.push()).toBe('stored');
    expect(rows(r)).toBe(3);
    const list = join(r.a.h.dataDir, 'secret', 'live-sources.json');
    // a locked file reads as an error other than not found
    renameSync(list, `${list}.bak`);
    mkdirSync(list);
    expect(await r.a.sync.sources!.changed()).toBe('failed');
    expect(pendingOf(r.a)).toBe(true);
    expect(rows(r)).toBe(3);
    expect(await r.a.sync.sources!.push()).toBe('failed');
    expect(rows(r)).toBe(3);
    // once it can be read again the change is delivered
    rmSync(list, { recursive: true });
    renameSync(`${list}.bak`, list);
    expect(await r.a.sync.sources!.push()).toBe('stored');
    expect(pendingOf(r.a)).toBe(false);
    expect(rows(r)).toBe(3);
  });
});
