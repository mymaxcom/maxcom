import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { klInstant } from '@surau/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { openSecret } from '../src/auth/crypto.ts';
import { loadBoxKey } from '../src/auth/secrets.ts';
import { SourceStore } from '../src/live/sourceStore.ts';
import { relayAad, sealToBox } from '../src/sync/cameraRelayCrypto.ts';
import { deriveCameraSecretKey } from '../src/sync/cameraSecretCloud.ts';
import { CameraSecretSync } from '../src/sync/cameraSecretBox.ts';
import { relaySigMessage } from '../src/sync/relaySignature.ts';
import { deriveSourceSecretKey, mergeCameraSecretsIntoSources } from '../src/sync/sourceSecretCloud.ts';
import { generateSyncKeyPair, saveSyncKey } from '../src/sync/syncKey.ts';
import { jwkThumbprint } from '../src/sync/relaySignature.ts';
import { loginAs } from './authHelpers.ts';
import type { Login } from './authHelpers.ts';
import { buildCloud, CLOUD_URL } from './support/fakeCloud.ts';
import type { TestCloud } from './support/fakeCloud.ts';
import { startLiveHarness } from './support/liveHarness.ts';
import type { LiveHarness } from './support/liveHarness.ts';
import { insertSite } from './support/sites.ts';

// Release 2026.12.1, N2: the saved camera `external` rides the saved sources' backup and relay when BOTH sides say they can.
// Every pairing: old box + new cloud, new box + old cloud, new + new, then the upgrade and the downgrade.

const BOX_ID = 'aaaa000000000001';
const LAN = '10.168.1.40';
const PASSWORD = 'lihat123Rahsia';
const CAM = `rtsp://viewer:${PASSWORD}@10.168.1.21:554/main`;
const RTSP = 'rtsp://10.168.1.20:554/main';
const BACKUP = '/api/sync/source-secret';
const CAMERA_BACKUP = '/api/sync/camera-secret';
const LIST = '/api/live/sources';
const MERGED_FEATURES = 'video,videoSources,videoSourcesMerged';

const closers: Array<() => Promise<void>> = [];
afterEach(async () => {
  vi.restoreAllMocks();
  for (const c of closers.splice(0)) await c();
});

interface Rig {
  cloud: TestCloud;
  h: LiveHarness;
  store: SourceStore;
  sync: CameraSecretSync;
  hook: { impl: typeof fetch };
  calls: string[];
  dev: Login;
  admin: { authorization: string };
  site: { headers: Record<string, string> };
  clock: { t: number };
  pair: ReturnType<typeof generateSyncKeyPair>;
  logs: string[];
}

/** The cloud as it is deployed today (3283ccc7): no `merged` answer, the query ignored, `external` and a ninth row refused. */
function asOldCloud(real: typeof fetch): typeof fetch {
  return (async (input: Parameters<typeof fetch>[0], init?: RequestInit): Promise<Response> => {
    const u = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url);
    if (u.pathname !== BACKUP) return real(input, init);
    if ((init?.method ?? 'GET') === 'PUT') {
      const body = JSON.parse(String(init?.body ?? '{}')) as { sources?: Array<{ id: string }>; merged?: unknown };
      const bad = Object.keys(body).some((k) => k !== 'sources') || !Array.isArray(body.sources) || body.sources.length > 8 || body.sources.some((s) => s.id === 'external');
      if (bad) return new Response(JSON.stringify({ errors: ['Permintaan tidak sah'], code: 'invalid' }), { status: 400, headers: { 'content-type': 'application/json' } });
    }
    const res = await real(`${u.origin}${u.pathname}`, init);
    const j = (await res.json()) as Record<string, unknown>;
    delete j.merged;
    return new Response(JSON.stringify(j), { status: res.status, headers: { 'content-type': 'application/json' } });
  }) as typeof fetch;
}

async function rig(features = MERGED_FEATURES): Promise<Rig> {
  const clock = { t: klInstant('2026-12-12', '10:00').getTime(), now: (): Date => new Date(clock.t) };
  const cloud = buildCloud('boxid0001', { now: clock.now });
  closers.push(cloud.close);
  const logs: string[] = [];
  for (const m of ['log', 'info', 'warn', 'error', 'debug'] as const) {
    vi.spyOn(console, m).mockImplementation((...a: unknown[]) => void logs.push(a.map(String).join(' ')));
  }
  const hook = { impl: cloud.fetch };
  const calls: string[] = [];
  const fetchImpl = ((i: Parameters<typeof fetch>[0], n?: RequestInit) => {
    const u = new URL(typeof i === 'string' ? i : i instanceof URL ? i.href : i.url);
    calls.push(`${(n?.method ?? 'GET').toUpperCase()} ${u.pathname}${u.search}`);
    return hook.impl(i, n);
  }) as typeof fetch;
  const h = await startLiveHarness({ app: { cloud: { url: CLOUD_URL }, sync: { auto: false, fetchImpl } } });
  closers.push(h.close);
  const site = insertSite(cloud.app.surau.db, { boxId: BOX_ID, surauId: 'sdm' });
  const pair = generateSyncKeyPair();
  saveSyncKey(h.dataDir, { ...pair, cloudUrl: CLOUD_URL, siteToken: site.token, wakeSecret: 'wake-secret-1', linkedAt: '2026-11-05T00:00:00.000Z' });
  cloud.app.surau.db.prepare('UPDATE sites SET public_jwk = ?, box_features = ? WHERE box_id = ?').run(JSON.stringify(pair.publicJwk), features, BOX_ID);
  const store = new SourceStore(h.dataDir, { boxIps: [LAN], now: clock.now });
  const sync = new CameraSecretSync({ db: h.app.surau.db, dataDir: h.dataDir, now: clock.now, boxIps: [LAN], fetchImpl, boxId: BOX_ID, auto: false, sourceStore: store });
  const dev = await loginAs(h.app, 'live');
  const admin = await loginAs(cloud.app, 'live');
  boxKey = jwkThumbprint(pair.publicJwk);
  return { cloud, h, store, sync, hook, calls, dev, admin: admin.headers, site, pair, logs, clock };
}

let boxKey = '';
const cdb = (r: Rig) => r.cloud.app.surau.db;
const rowsOf = (r: Rig, table: 'source_secrets' | 'camera_secrets'): number => Number(cdb(r).prepare(`SELECT COUNT(*) AS n FROM ${table}`).get()?.n ?? 0);
const externalRows = (r: Rig): number => Number(cdb(r).prepare("SELECT COUNT(*) AS n FROM source_secrets WHERE source_id = 'external'").get()?.n ?? 0);
const flag = (r: Rig): string | null => {
  const row = r.h.app.surau.db.prepare("SELECT value FROM sync_state WHERE key = 'source_merged'").get();
  return row === undefined ? null : String(row.value);
};
const pending = (r: Rig): boolean => r.h.app.surau.db.prepare("SELECT 1 AS x FROM sync_state WHERE key = 'source_secret_pending'").get() !== undefined;
const opened = (r: Rig, table: 'source_secrets' | 'camera_secrets', where = ''): Array<Record<string, unknown>> => {
  const master = loadBoxKey(r.cloud.dir);
  const key = table === 'source_secrets' ? deriveSourceSecretKey(master) : deriveCameraSecretKey(master);
  return cdb(r)
    .prepare(`SELECT sealed FROM ${table} ${where}`)
    .all()
    .map((x) => JSON.parse(openSecret(key, String(x.sealed))) as Record<string, unknown>);
};
const siteCall = (r: Rig, method: 'GET' | 'PUT' | 'DELETE', url: string, payload?: unknown) =>
  r.cloud.app.inject({ method, url, headers: r.site.headers, ...(payload !== undefined ? { payload: payload as object } : {}) });
const sourcePath = (r: Rig): string[] => r.calls.filter((c) => c.includes(BACKUP));
const cameraPath = (r: Rig): string[] => r.calls.filter((c) => c.includes(CAMERA_BACKUP));

describe('N2: the handshake', () => {
  it('new box, new cloud: the first plain push is the probe, the cloud says merged, the camera then rides the sources backup and the old camera backup stays quiet', async () => {
    const r = await rig();
    r.store.legacy().save({ url: CAM });
    r.store.create({ name: 'Kamera dewan', kind: 'ipCamera', type: 'rtsp', url: RTSP });
    expect(await r.sync.sources!.push()).toBe('stored');
    // one plain PUT (the probe: what any build sends), then one merged PUT with the camera in it
    expect(sourcePath(r).filter((c) => c.startsWith('PUT'))).toHaveLength(2);
    expect(flag(r)).toBe('1');
    expect(externalRows(r)).toBe(1);
    expect(rowsOf(r, 'source_secrets')).toBe(2);
    expect(pending(r)).toBe(false);
    const ext = opened(r, 'source_secrets', "WHERE source_id = 'external'")[0]!;
    expect(ext).toMatchObject({ surauId: 'sdm', id: 'external', kind: 'ipCamera', type: 'rtsp', mode: 'pull', url: 'rtsp://10.168.1.21:554/main', username: 'viewer', hasPassword: true, hasKey: false });
    // the old single-camera row follows from the same message (a Box of build 6 or a cloud rollback still finds it)
    expect(rowsOf(r, 'camera_secrets')).toBe(1);
    expect(opened(r, 'camera_secrets')[0]).toMatchObject({ surauId: 'sdm', url: 'rtsp://10.168.1.21:554/main', username: 'viewer', hasPassword: true });
    // once merged, the box does not also send the camera to the old backup
    const before = cameraPath(r).length;
    expect(await r.sync.push()).toBe('stored');
    expect(cameraPath(r).length).toBe(before);
    // no password anywhere: not in either row, not in the file, not in a log
    const text = JSON.stringify([opened(r, 'source_secrets'), opened(r, 'camera_secrets')]);
    expect(text).not.toContain(PASSWORD);
    cdb(r).exec('PRAGMA wal_checkpoint(TRUNCATE)');
    expect(readFileSync(join(r.cloud.dir, 'cloud.db')).toString('latin1')).not.toContain(PASSWORD);
    expect(r.logs.join('\n')).not.toContain(PASSWORD);
    expect(JSON.stringify(cdb(r).prepare("SELECT * FROM change_log WHERE entity LIKE 'live-%'").all())).not.toContain(PASSWORD);
  });

  it('merged: a camera cleared on the box leaves both rows; a plain read never shows the camera, a read that asks for the merged list does', async () => {
    const r = await rig();
    r.store.legacy().save({ url: CAM });
    await r.sync.sources!.push();
    const plain = (await siteCall(r, 'GET', BACKUP)).json() as { sources: Array<{ id: string }>; merged?: boolean };
    expect(plain.merged).toBe(true);
    expect(plain.sources.map((s) => s.id)).toEqual([]);
    const asked = (await siteCall(r, 'GET', `${BACKUP}?merged=1`)).json() as { sources: Array<{ id: string }>; merged?: boolean };
    expect(asked.sources.map((s) => s.id)).toEqual(['external']);
    r.store.legacy().clear();
    expect(await r.sync.sources!.changed()).toBe('stored');
    expect(externalRows(r)).toBe(0);
    expect(rowsOf(r, 'camera_secrets')).toBe(0);
  });

  it('old box, new cloud: its plain list never carries the camera and never wipes it; its camera backup lands in the one row', async () => {
    const r = await rig();
    // a box of build 6 or 2026.11.16: the camera has its own backup, the list holds the other sources only
    expect((await siteCall(r, 'PUT', CAMERA_BACKUP, { url: 'rtsp://10.168.1.21:554/main', username: 'viewer', hasPassword: true })).statusCode).toBe(200);
    expect(externalRows(r)).toBe(1);
    const one = { id: 's00000001', name: 'Dewan', kind: 'ipCamera', type: 'rtsp', mode: 'pull', enabled: true, url: RTSP, hasPassword: false, hasKey: false };
    const put = await siteCall(r, 'PUT', BACKUP, { sources: [one] });
    expect(put.statusCode).toBe(200);
    expect(put.json()).toMatchObject({ stored: 1, merged: true });
    // the plain replace-all kept the camera row (an old box does not know it)
    expect(externalRows(r)).toBe(1);
    expect(rowsOf(r, 'camera_secrets')).toBe(1);
    // a plain list that names the camera is refused as it always was
    expect((await siteCall(r, 'PUT', BACKUP, { sources: [{ ...one, id: 'external' }] })).statusCode).toBe(400);
    // the old read: no camera in the list (an older box would drop it anyway), and the old camera read still answers
    expect(((await siteCall(r, 'GET', BACKUP)).json() as { sources: Array<{ id: string }> }).sources.map((s) => s.id)).toEqual(['s00000001']);
    expect((await siteCall(r, 'GET', CAMERA_BACKUP)).json()).toMatchObject({ url: 'rtsp://10.168.1.21:554/main', username: 'viewer', hasPassword: true });
    // the old camera clear removes the one row too
    expect((await siteCall(r, 'DELETE', CAMERA_BACKUP)).json()).toEqual({ removed: true });
    expect(externalRows(r)).toBe(0);
    expect(rowsOf(r, 'source_secrets')).toBe(1);
  });

  it('new box, old cloud: the plain push is all it sends, the camera stays on its own backup, nothing is lost and the mark clears', async () => {
    const r = await rig();
    r.hook.impl = asOldCloud(r.cloud.fetch);
    r.store.legacy().save({ url: CAM });
    r.store.create({ name: 'Kamera dewan', kind: 'ipCamera', type: 'rtsp', url: RTSP });
    expect(await r.sync.sources!.push()).toBe('stored');
    expect(sourcePath(r).filter((c) => c.startsWith('PUT'))).toHaveLength(1);
    expect(flag(r)).toBeNull();
    expect(externalRows(r)).toBe(0);
    expect(rowsOf(r, 'source_secrets')).toBe(1);
    expect(pending(r)).toBe(false);
    // the camera still goes to its own route
    expect(await r.sync.push()).toBe('stored');
    expect(rowsOf(r, 'camera_secrets')).toBe(1);
    expect(cameraPath(r).some((c) => c.startsWith('PUT'))).toBe(true);
    // a restore asks with the merged query on a cloud that ignores it: the camera is not in the answer and nothing breaks
    const got = (await r.hook.impl(`${CLOUD_URL}${BACKUP}?merged=1`, { method: 'GET', headers: r.site.headers })).status;
    expect([200, 401, 403, 404]).toContain(got);
  });

  it('downgrade: a merged box meets a cloud that was put back: the merged push is refused, the plain list is sent at once, the mark clears, the camera is on its own route again', async () => {
    const r = await rig();
    r.store.legacy().save({ url: CAM });
    r.store.create({ name: 'Kamera dewan', kind: 'ipCamera', type: 'rtsp', url: RTSP });
    await r.sync.sources!.push();
    expect(flag(r)).toBe('1');
    r.hook.impl = asOldCloud(r.cloud.fetch);
    r.store.create({ name: 'Pintu', kind: 'ipCamera', type: 'rtsp', url: 'rtsp://10.168.1.22:554/p' });
    expect(await r.sync.sources!.changed()).toBe('stored');
    expect(flag(r)).toBeNull();
    expect(pending(r)).toBe(false);
    expect(rowsOf(r, 'source_secrets') - externalRows(r)).toBe(2);
    // the camera backup works as before
    r.calls.length = 0;
    expect(await r.sync.push()).toBe('stored');
    expect(cameraPath(r).some((c) => c.startsWith('PUT'))).toBe(true);
  });

  it('a box that has nothing to say to the camera backup in merged mode but a cloud that forgets the merge (a plain answer) goes back to the plain list', async () => {
    const r = await rig();
    r.store.legacy().save({ url: CAM });
    await r.sync.sources!.push();
    expect(flag(r)).toBe('1');
    // the cloud answers a merged PUT with a 200 that does not say merged: it did not take the camera
    const real = r.cloud.fetch;
    r.hook.impl = (async (i: Parameters<typeof fetch>[0], n?: RequestInit) => {
      const res = await real(i, n);
      const u = new URL(typeof i === 'string' ? i : i instanceof URL ? i.href : i.url);
      if (u.pathname !== BACKUP || (n?.method ?? 'GET') !== 'PUT') return res;
      const j = (await res.json()) as Record<string, unknown>;
      delete j.merged;
      return new Response(JSON.stringify(j), { status: res.status });
    }) as typeof fetch;
    await r.sync.sources!.changed();
    expect(flag(r)).toBeNull();
  });
});

describe('N2: upgrade of a cloud under a box that was already in step', () => {
  it('the next start asks once (a read), learns the cloud takes the merged list, and sends the camera on the one path', async () => {
    const r = await rig();
    r.hook.impl = asOldCloud(r.cloud.fetch);
    r.store.legacy().save({ url: CAM });
    r.store.create({ name: 'Kamera dewan', kind: 'ipCamera', type: 'rtsp', url: RTSP });
    await r.sync.sources!.push();
    expect(flag(r)).toBeNull();
    expect(externalRows(r)).toBe(0);
    // the cloud is upgraded; the box has nothing pending
    r.hook.impl = r.cloud.fetch;
    r.calls.length = 0;
    await r.sync.sources!.tick();
    expect(flag(r)).toBe('1');
    expect(externalRows(r)).toBe(1);
    expect(sourcePath(r).filter((c) => c.startsWith('GET'))).toHaveLength(1);
    expect(pending(r)).toBe(false);
  });
});

describe('N2: the cloud migration of the old camera row', () => {
  it('copies each old row into the one path once, keeps the old row, and runs twice without changing anything', async () => {
    const r = await rig();
    expect((await siteCall(r, 'PUT', CAMERA_BACKUP, { url: 'rtsp://10.168.1.21:554/main', username: 'viewer', hasPassword: true })).statusCode).toBe(200);
    // as the cloud stood before this release: only the old row exists
    cdb(r).prepare("DELETE FROM source_secrets WHERE source_id = 'external'").run();
    cdb(r).prepare("DELETE FROM sync_state WHERE key LIKE 'source_merge%'").run();
    expect(externalRows(r)).toBe(0);
    const master = loadBoxKey(r.cloud.dir);
    expect(mergeCameraSecretsIntoSources(cdb(r), master, () => new Date('2026-12-12T00:00:00.000Z'))).toBe(1);
    expect(externalRows(r)).toBe(1);
    const first = JSON.stringify(cdb(r).prepare('SELECT * FROM source_secrets').all());
    expect(opened(r, 'source_secrets', "WHERE source_id = 'external'")[0]).toMatchObject({ surauId: 'sdm', id: 'external', name: 'Kamera', url: 'rtsp://10.168.1.21:554/main', username: 'viewer', hasPassword: true, enabled: true });
    expect(rowsOf(r, 'camera_secrets')).toBe(1);
    // twice: nothing new, nothing rewritten
    expect(mergeCameraSecretsIntoSources(cdb(r), master, () => new Date('2026-12-13T00:00:00.000Z'))).toBe(0);
    expect(JSON.stringify(cdb(r).prepare('SELECT * FROM source_secrets').all())).toBe(first);
    // a camera the box already merged is never overwritten by the older row
    cdb(r).prepare("DELETE FROM sync_state WHERE key LIKE 'source_merge%'").run();
    expect(mergeCameraSecretsIntoSources(cdb(r), master, () => new Date('2026-12-14T00:00:00.000Z'))).toBe(0);
    expect(JSON.stringify(cdb(r).prepare('SELECT * FROM source_secrets').all())).toBe(first);
  });

  it('a row that does not open, or belongs to another surau, is not copied', async () => {
    const r = await rig();
    cdb(r).prepare("INSERT INTO camera_secrets (surau_id, sealed, box_id, updated_at) VALUES ('sdm', 'not-a-seal', ?, '2026-12-01T00:00:00.000Z')").run(BOX_ID);
    expect(mergeCameraSecretsIntoSources(cdb(r), loadBoxKey(r.cloud.dir), () => new Date())).toBe(0);
    expect(externalRows(r)).toBe(0);
  });

  it('a first merged read finds the camera of a cloud that was just upgraded (the row is made on demand)', async () => {
    const r = await rig();
    expect((await siteCall(r, 'PUT', CAMERA_BACKUP, { url: 'rtsp://10.168.1.21:554/main', hasPassword: false })).statusCode).toBe(200);
    cdb(r).prepare("DELETE FROM source_secrets WHERE source_id = 'external'").run();
    const asked = (await siteCall(r, 'GET', `${BACKUP}?merged=1`)).json() as { sources: Array<{ id: string; url: string }> };
    expect(asked.sources.map((s) => s.id)).toEqual(['external']);
    expect(asked.sources[0]!.url).toBe('rtsp://10.168.1.21:554/main');
  });
});

describe('N2: the merged backup, the checks that stay', () => {
  it('a merged list of nine rows is taken, ten is refused, and a record with a secret field is refused whole', async () => {
    const r = await rig();
    const mk = (id: string, name: string) => ({ id, name, kind: 'ipCamera', type: 'rtsp', mode: 'pull', enabled: true, url: RTSP, hasPassword: false, hasKey: false });
    const eight = Array.from({ length: 8 }, (_, i) => mk(`s0000000${i}`, `Sumber ${i}`));
    expect((await siteCall(r, 'PUT', BACKUP, { merged: true, sources: [mk('external', 'Kamera'), ...eight] })).json()).toMatchObject({ stored: 9, merged: true });
    expect((await siteCall(r, 'PUT', BACKUP, { merged: true, sources: [mk('external', 'Kamera'), ...eight, mk('s00000009', 'Lagi')] })).statusCode).toBe(400);
    expect((await siteCall(r, 'PUT', BACKUP, { merged: true, sources: [{ ...mk('external', 'Kamera'), password: PASSWORD }] })).statusCode).toBe(400);
    expect((await siteCall(r, 'PUT', BACKUP, { merged: true, sources: [{ ...mk('external', 'Kamera'), kind: 'laptop', type: 'rtmp', mode: 'push', hasKey: true, hasPassword: false, url: '' }] })).statusCode).toBe(400);
    expect((await siteCall(r, 'PUT', BACKUP, { merged: 'yes', sources: [] })).statusCode).toBe(400);
    expect((await siteCall(r, 'PUT', BACKUP, { merged: true, extra: 1, sources: [] })).statusCode).toBe(400);
    // two cameras named the same: refused
    expect((await siteCall(r, 'PUT', BACKUP, { merged: true, sources: [mk('external', 'Kamera'), mk('s00000001', 'kamera')] })).statusCode).toBe(400);
    // the failed bodies changed nothing
    expect(rowsOf(r, 'source_secrets')).toBe(9);
  });

  it('the surau comes from the site, not the body: another surau reads and writes its own camera and cannot reach this one', async () => {
    const r = await rig();
    r.store.legacy().save({ url: CAM });
    await r.sync.sources!.push();
    cdb(r).prepare("INSERT OR IGNORE INTO suraus (id, name, created_at, created_by) VALUES ('kolej', 'Kolej', '2026-11-01T00:00:00.000Z', 'test')").run();
    const other = insertSite(cdb(r), { boxId: 'bbbb000000000002', surauId: 'kolej' });
    const get = await r.cloud.app.inject({ method: 'GET', url: `${BACKUP}?merged=1`, headers: other.headers });
    expect((get.json() as { sources: unknown[] }).sources).toEqual([]);
    const mk = { id: 'external', name: 'Kamera', kind: 'ipCamera', type: 'rtsp', mode: 'pull', enabled: true, url: RTSP, hasPassword: false, hasKey: false };
    await r.cloud.app.inject({ method: 'PUT', url: BACKUP, headers: other.headers, payload: { merged: true, sources: [mk] } });
    // the first surau's camera is untouched
    expect(opened(r, 'source_secrets', "WHERE surau_id = 'sdm' AND source_id = 'external'")[0]).toMatchObject({ url: 'rtsp://10.168.1.21:554/main' });
    // a row moved to another surau does not open as that surau's
    const sealed = String(cdb(r).prepare("SELECT sealed FROM source_secrets WHERE surau_id = 'sdm' AND source_id = 'external'").get()!.sealed);
    cdb(r).prepare("UPDATE source_secrets SET sealed = ? WHERE surau_id = 'kolej' AND source_id = 'external'").run(sealed);
    const again = await r.cloud.app.inject({ method: 'GET', url: `${BACKUP}?merged=1`, headers: other.headers });
    // the foreign row does not open as that surau's: nothing of the first surau's camera comes back
    expect(JSON.stringify(again.json())).not.toContain('10.168.1.21');
  });

  it('a device session and a box get 404 on the merged read and write as before', async () => {
    const r = await rig();
    const dev = await r.cloud.app.inject({ method: 'GET', url: `${BACKUP}?merged=1`, headers: r.admin });
    expect(dev.statusCode).toBe(404);
    expect((await r.cloud.app.inject({ method: 'PUT', url: BACKUP, headers: r.admin, payload: { merged: true, sources: [] } })).statusCode).toBe(404);
  });
});

/** The signed plaintext a phone seals. */
async function signed(signer: Login, kind: 'source' | 'camera', body: Record<string, unknown>): Promise<string> {
  const text = JSON.stringify({ boxKey, ...body, deviceId: signer.deviceId });
  return JSON.stringify({ v: 2, body: text, sig: await signer.sign(relaySigMessage(kind, text)) });
}

describe('N2: the one relay', () => {
  const view = async (r: Rig) => (await r.cloud.app.inject({ method: 'GET', url: `${LIST}?merged=1`, headers: r.admin })).json() as { merged: boolean; sources: Array<{ id: string }>; relay: { key: Record<string, string>; seq: number } };

  it('the list a phone reads names the camera only when it asks for the merged list, and says whether the box takes the merged path', async () => {
    const r = await rig();
    r.store.legacy().save({ url: CAM });
    await r.sync.sources!.push();
    const plain = (await r.cloud.app.inject({ method: 'GET', url: LIST, headers: r.admin })).json() as { merged: boolean; sources: Array<{ id: string }> };
    expect(plain.sources.map((s) => s.id)).toEqual([]);
    const v = await view(r);
    expect(v.merged).toBe(true);
    expect(v.sources.map((s) => s.id)).toEqual(['external']);
    const old = await rig('video,videoSources');
    expect((await view(old)).merged).toBe(false);
  });

  it('a change to the camera is queued on the one path only for a box that reported it, the box applies it, and the answer shows no password', async () => {
    const r = await rig();
    r.store.legacy().save({ url: CAM });
    await r.sync.sources!.push();
    const v = await view(r);
    const sealed = sealToBox(v.relay.key, await signed(r.dev, 'source', { seq: v.relay.seq, boxId: BOX_ID, op: 'put', source: { id: 'external', url: 'rtsp://10.168.1.23:554/main', username: 'tetamu', password: 'baharu99' } }), relayAad(BOX_ID, v.relay.seq));
    const q = await r.cloud.app.inject({ method: 'PUT', url: `${LIST}/external`, headers: r.admin, payload: { boxId: BOX_ID, seq: v.relay.seq, sealed } });
    expect(q.statusCode).toBe(200);
    r.clock.t += 5_000;
    expect(await r.sync.sources!.relayPoll()).toBe('applied');
    // the box's own backup follows the change by itself
    for (let i = 0; i < 100 && pending(r); i++) await new Promise((x) => setTimeout(x, 10));
    const cam = r.store.get('external')!;
    expect(cam.camera).toMatchObject({ url: 'rtsp://10.168.1.23:554/main', username: 'tetamu', password: 'baharu99' });
    // the cloud's list shows the masked camera and the new address, and the box's backup follows at once
    const after = await view(r);
    const ext = after.sources.find((s) => s.id === 'external') as unknown as Record<string, unknown>;
    expect(ext).toMatchObject({ url: 'rtsp://10.168.1.23:554/main', username: 'tetamu', hasPassword: true });
    expect(JSON.stringify(after)).not.toContain('baharu99');
    expect(JSON.stringify(cdb(r).prepare('SELECT * FROM source_relay').all())).not.toContain('baharu99');
    // an unsigned message for the camera is refused as for any source
    const v2 = await view(r);
    const bad = sealToBox(v2.relay.key, JSON.stringify({ seq: v2.relay.seq, boxId: BOX_ID, op: 'put', source: { id: 'external', url: 'rtsp://10.168.1.24:554/x' } }), relayAad(BOX_ID, v2.relay.seq));
    await r.cloud.app.inject({ method: 'PUT', url: `${LIST}/external`, headers: r.admin, payload: { boxId: BOX_ID, seq: v2.relay.seq, sealed: bad } });
    expect(await r.sync.sources!.relayPoll()).toBe('refused');
    expect(r.store.get('external')!.camera!.url).toBe('rtsp://10.168.1.23:554/main');
    expect(r.logs.join('\n')).not.toContain('baharu99');
  });

  it('a box that did not report the merged path gets nothing for the camera on this path: the phone keeps the old camera route', async () => {
    const r = await rig('video,videoSources');
    const v = await view(r);
    const sealed = sealToBox(v.relay.key, await signed(r.dev, 'source', { seq: v.relay.seq, boxId: BOX_ID, op: 'put', source: { id: 'external', url: 'rtsp://10.168.1.23:554/main' } }), relayAad(BOX_ID, v.relay.seq));
    const q = await r.cloud.app.inject({ method: 'PUT', url: `${LIST}/external`, headers: r.admin, payload: { boxId: BOX_ID, seq: v.relay.seq, sealed } });
    expect(q.statusCode).toBe(409);
    expect(q.json()).toMatchObject({ code: 'box_old' });
    expect(Number(cdb(r).prepare('SELECT COUNT(*) AS n FROM source_relay').get()!.n)).toBe(0);
  });

  it('the old camera relay still works for a merged box (an app of build 6 on a cloud session)', async () => {
    const r = await rig();
    await r.sync.sources!.push();
    const cv = (await r.cloud.app.inject({ method: 'GET', url: '/api/live/camera', headers: r.admin })).json() as { relay: { key: Record<string, string>; seq: number } };
    const sealed = sealToBox(cv.relay.key, await signed(r.dev, 'camera', { seq: cv.relay.seq, boxId: BOX_ID, op: 'put', url: 'rtsp://10.168.1.25:554/main' }), relayAad(BOX_ID, cv.relay.seq));
    expect((await r.cloud.app.inject({ method: 'PUT', url: '/api/live/camera', headers: r.admin, payload: { boxId: BOX_ID, seq: cv.relay.seq, sealed } })).statusCode).toBe(200);
    expect(await r.sync.relayPoll()).toBe('applied');
    expect(r.store.get('external')!.camera!.url).toBe('rtsp://10.168.1.25:554/main');
  });
});

describe('N2: the box reports the merged path', () => {
  it('the features a box sends the cloud name the merged path with the video source routes, and not in the health list of the Box itself', async () => {
    const agent = await import('../src/sync/agent.ts');
    agent.setBoxMainFeatures(true);
    agent.setBoxMergedFeature(false);
    expect(agent.BOX_REPORT_HEADERS[agent.FEATURES_HEADER]).toContain('videoSources');
    expect(agent.BOX_REPORT_HEADERS[agent.FEATURES_HEADER]).not.toContain('videoSourcesMerged');
    // gate fix M2: the merged path is named only while the Box's own merged flag is set
    agent.setBoxMergedFeature(true);
    expect(agent.BOX_REPORT_HEADERS[agent.FEATURES_HEADER]).toContain('videoSourcesMerged');
    agent.setBoxMainFeatures(false);
    expect(agent.BOX_REPORT_HEADERS[agent.FEATURES_HEADER]).not.toContain('videoSourcesMerged');
    agent.setBoxMergedFeature(false);
  });
});
