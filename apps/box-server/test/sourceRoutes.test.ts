import { afterEach, describe, expect, it } from 'vitest';
import Fastify from 'fastify';
import type { FastifyInstance } from 'fastify';
import { CAMERA_PASSWORD_MASK } from '@surau/core';
import { createLimiters } from '../src/auth/authz.ts';
import { CameraTester } from '../src/live/camera.ts';
import type { MediamtxLogTail } from '../src/live/camera.ts';
import { registerSourceRoutes } from '../src/live/sourceRoutes.ts';
import { SourceIngest } from '../src/live/sourceIngest.ts';
import { SourceStore } from '../src/live/sourceStore.ts';
import { SourceTester, srtFailureReason } from '../src/live/sourceTest.ts';
import { LOCAL_SURAU_ID } from '../src/tenant.ts';
import { loginAs } from './authHelpers.ts';
import { changeLogText, startBody, startLiveHarness } from './support/liveHarness.ts';
import type { LiveHarness } from './support/liveHarness.ts';

const LAN = '10.168.1.40';
const RTSP = 'rtsp://viewer:lihat123@10.168.1.20:554/main';
const SRT_PULL = 'srt://10.168.1.60:9000?passphrase=pullphrase12345';

const harnesses: LiveHarness[] = [];
const minis: FastifyInstance[] = [];
afterEach(async () => {
  for (const h of harnesses.splice(0)) await h.close();
  for (const m of minis.splice(0)) await m.close();
});
async function make(): Promise<LiveHarness> {
  const h = await startLiveHarness();
  harnesses.push(h);
  return h;
}

/* ---------------------------------------------------------------- the routes on a small app: real store, scripted media server */

interface MiniOptions {
  /** The surau address the inbound manager reports ('' for a box with no single address). */
  address?: string;
  inUse?: (id: string) => boolean;
  live?: boolean;
  wrongKey?: boolean;
  /** The listener change waits for the live to end. */
  owed?: boolean;
  /** The state the RTMP firewall rule is in. */
  rtmpRule?: 'ok' | 'missing' | 'wrong' | 'unknown';
  /** How the scripted media server answers a pull on the spare path. */
  pull?: 'ok' | 'rejected' | 'none';
  /** Whether a push slot has a picture. */
  slotReady?: boolean;
}

async function mini(h: LiveHarness, o: MiniOptions = {}) {
  const store = new SourceStore(h.dataDir, { boxIps: [LAN] });
  const calls: string[] = [];
  const patches: Array<{ name: string; patch: Record<string, unknown> }> = [];
  const lines: string[] = [];
  let ready = false;
  const api = {
    async pathsPatch(name: string, patch: Record<string, unknown>): Promise<void> {
      patches.push({ name, patch });
      ready = false;
      if (patch.source !== 'publisher') {
        if ((o.pull ?? 'ok') === 'ok') ready = true;
        else if (o.pull === 'rejected') lines.push('out 2026/12/08 17:55:56 ERR [path surau-uji] [SRT source] connection rejected: REJECT (vi)');
      }
    },
    async pathGet(name: string) {
      if (name.startsWith('surau-src-')) return { ready: o.slotReady === true, source: null, readers: 0, bytesReceived: 0, tracks: o.slotReady === true ? ['H264', 'MPEG-4 Audio'] : [] };
      return { ready, source: ready ? { type: 'srtSource', id: '' } : null, readers: 0, bytesReceived: 0, tracks: ready ? ['H264', 'MPEG-4 Audio'] : [] };
    },
  };
  const log: MediamtxLogTail = { mark: () => lines.length, since: (m) => lines.slice(m) };
  const now = (): Date => new Date('2026-12-08T08:00:00Z');
  const sourceTester = new SourceTester({ api: () => api, log, readyTimeoutMs: 60, pollMs: 1, now });
  const tester = new CameraTester({ api: () => api, log, readyTimeoutMs: 60, pollMs: 1, now });
  const real = new SourceIngest({ api: () => api as never, store, lanHost: () => o.address ?? '10.168.1.2', liveOpen: () => false, log: () => undefined });
  const ingest = {
    ingestOf: (id: string) => real.ingestOf(id),
    stateOf: (id: string) => real.stateOf(id),
    reconcile: async () => void calls.push('reconcile'),
    rotated: async (id: string) => void calls.push(`rotated:${id}`),
    removed: async (slot: number) => void calls.push(`removed:${slot}`),
    wrongKeyWarning: () => o.wrongKey === true,
  };
  const app = Fastify();
  minis.push(app);
  app.addHook('onRequest', async (request) => {
    (request as { auth: unknown }).auth = { kind: 'user', userId: 'u1', deviceId: 'd1', roles: ['live'], sessionId: 's1', ops: false };
    (request as { tenant: unknown }).tenant = { surauId: LOCAL_SURAU_ID };
  });
  let removedCamera = 0;
  registerSourceRoutes(app, {
    db: h.app.surau.db,
    store,
    ingest,
    tester,
    sourceTester,
    inUse: o.inUse ?? ((): boolean => false),
    sessions: { current: () => (o.live ? ({ id: 'x', deviceId: 'd9', source: 'android' } as never) : null) },
    limiters: createLimiters(),
    boxIps: [LAN],
    onCameraRemoved: () => void (removedCamera += 1),
    ...(o.owed !== undefined ? { listenerChangeOwed: () => o.owed === true } : {}),
    ...(o.rtmpRule !== undefined ? { rtmpRule: async () => o.rtmpRule! } : {}),
  });
  await app.ready();
  const call = (method: 'GET' | 'POST' | 'PUT' | 'DELETE', url: string, payload?: unknown) => app.inject({ method, url, ...(payload !== undefined ? { payload: payload as object } : {}) });
  return { app, store, calls, patches, call, removedCamera: () => removedCamera };
}

const laptop = { name: 'Laptop imam', kind: 'laptop', type: 'rtmp' } as const;
const pushSrt = { name: 'Kamera SRT', kind: 'pushCamera', type: 'srt' } as const;

describe('GET /api/live/sources and the other routes: what an answer holds', () => {
  it('the list never contains a password, key, passphrase or stream id; it shows each source with its state', async () => {
    const h = await make();
    const m = await mini(h);
    expect((await m.call('POST', '/api/live/sources', { name: 'Kamera dewan', kind: 'ipCamera', type: 'rtsp', url: 'rtsp://10.168.1.20:554/main', username: 'viewer', password: 'lihat123' })).statusCode).toBe(201);
    expect((await m.call('POST', '/api/live/sources', { name: 'Kamera SRT tarik', kind: 'srtCamera', type: 'srt', url: SRT_PULL })).statusCode).toBe(201);
    const a = (await m.call('POST', '/api/live/sources', laptop)).json();
    const b = (await m.call('POST', '/api/live/sources', pushSrt)).json();
    const list = await m.call('GET', '/api/live/sources');
    expect(list.statusCode).toBe(200);
    expect(list.headers['cache-control']).toBe('no-store');
    const body = list.json();
    expect(body.max).toBe(8);
    expect(body.sources.map((s: { name: string }) => s.name)).toEqual(['Kamera dewan', 'Kamera SRT tarik', 'Laptop imam', 'Kamera SRT']);
    expect(body.sources[2]).toMatchObject({ id: a.id, mode: 'push', slot: 1, state: 'waiting', url: '' });
    expect(body.sources[3]).toMatchObject({ id: b.id, slot: 2 });
    expect(body.sources[0]).toMatchObject({ hasPassword: true, username: 'viewer', url: 'rtsp://10.168.1.20:554/main' });
    // search the whole answer, and every other answer, for every secret held
    // the login name is shown on purpose; every value that opens something is not
    const secrets = [...m.store.secrets(), 'lihat123', 'pullphrase12345'].filter((v) => v !== 'viewer');
    expect(secrets.length).toBeGreaterThan(4);
    for (const text of [list.body, JSON.stringify(a), JSON.stringify(b)]) {
      for (const v of secrets) expect(text).not.toContain(v);
      expect(text).not.toMatch(/publish:surau-src|streamKey|streamId|passphrase=[^•]/);
    }
    expect(changeLogText(h.app)).not.toMatch(/lihat123|pullphrase12345/);
  });

  it('a wrong-login warning is for the whole box', async () => {
    const h = await make();
    expect((await (await mini(h, { wrongKey: true })).call('GET', '/api/live/sources')).json().warnings).toEqual(['ingest_wrong_key']);
  });

  it('create answers: 201, bad address 400, name taken 409, the ninth 409 sources_full, a body that is not an object 400', async () => {
    const h = await make();
    const m = await mini(h);
    expect((await m.call('POST', '/api/live/sources', { name: 'A', kind: 'ipCamera', type: 'rtsp', url: 'rtsp://8.8.8.8/x' })).json()).toMatchObject({ code: 'bad_address' });
    expect((await m.call('POST', '/api/live/sources', laptop)).statusCode).toBe(201);
    expect((await m.call('POST', '/api/live/sources', { ...laptop, name: 'laptop IMAM' })).json()).toMatchObject({ code: 'name_taken' });
    expect((await m.call('POST', '/api/live/sources', [1])).statusCode).toBe(400);
    for (let i = 2; i <= 8; i++) expect((await m.call('POST', '/api/live/sources', { ...laptop, name: `L${i}` })).statusCode).toBe(201);
    const full = await m.call('POST', '/api/live/sources', { ...laptop, name: 'L9' });
    expect(full.statusCode).toBe(409);
    expect(full.json().code).toBe('sources_full');
    expect(m.calls.filter((c) => c === 'reconcile')).toHaveLength(8);
  });

  it('an unknown source is 404 on every id route', async () => {
    const h = await make();
    const m = await mini(h);
    for (const [method, url] of [['PUT', '/api/live/sources/s0000000x'], ['DELETE', '/api/live/sources/s0000000x'], ['POST', '/api/live/sources/s0000000x/test'], ['GET', '/api/live/sources/s0000000x/ingest'], ['POST', '/api/live/sources/s0000000x/key'], ['PUT', '/api/live/sources/s0000000x/control'], ['GET', '/api/live/sources/s0000000x/source']] as const) {
      const r = await m.call(method, url, method === 'GET' || method === 'DELETE' ? undefined : { name: 'x' });
      expect([r.statusCode, r.json().code], `${method} ${url}`).toEqual([404, 'source_not_found']);
    }
  });

  it('a body over the limit is refused', async () => {
    const h = await make();
    const m = await mini(h);
    const r = await m.call('POST', '/api/live/sources', { name: 'x'.repeat(9000), kind: 'laptop', type: 'rtmp' });
    expect(r.statusCode).toBe(413);
  });
});

describe('a failing audit row never undoes a change that was made', () => {
  it('create, update and delete answer as done, and the media server is told before the audit row', async () => {
    const h = await make();
    const m = await mini(h);
    const made = (await m.call('POST', '/api/live/sources', pushSrt)).json();
    h.app.surau.db.exec('DROP TABLE change_log');
    m.calls.length = 0;
    const created = await m.call('POST', '/api/live/sources', laptop);
    expect(created.statusCode).toBe(201);
    expect(m.calls).toContain('reconcile');
    const put = await m.call('PUT', `/api/live/sources/${made.id}`, { name: 'Kamera pintu' });
    expect(put.statusCode).toBe(200);
    const slot = m.store.get(made.id)!.slot!;
    m.calls.length = 0;
    const del = await m.call('DELETE', `/api/live/sources/${made.id}`);
    expect(del.statusCode).toBe(204);
    expect(m.calls).toContain(`removed:${slot}`);
    expect(m.store.get(made.id)).toBeNull();
  });

  it('GET /source refuses a source that is switched off', async () => {
    const h = await make();
    const m = await mini(h);
    const cam = (await m.call('POST', '/api/live/sources', { name: 'Kamera dewan', kind: 'ipCamera', type: 'rtsp', url: 'rtsp://10.168.1.20:554/main', username: 'viewer', password: 'lihat123' })).json();
    expect((await m.call('GET', `/api/live/sources/${cam.id}/source`)).statusCode).toBe(200);
    expect((await m.call('PUT', `/api/live/sources/${cam.id}`, { enabled: false })).statusCode).toBe(200);
    const off = await m.call('GET', `/api/live/sources/${cam.id}/source`);
    expect([off.statusCode, off.json().code]).toEqual([409, 'camera_off']);
    expect(off.body).not.toContain('lihat123');
  });
});

describe('the inbound key: GET and POST /api/live/sources/:id/ingest and /key', () => {
  it('ingest answers no-store, is audited, and holds the key; a pull source answers 409', async () => {
    const h = await make();
    const m = await mini(h);
    const rtmp = (await m.call('POST', '/api/live/sources', laptop)).json();
    const srt = (await m.call('POST', '/api/live/sources', pushSrt)).json();
    const pull = (await m.call('POST', '/api/live/sources', { name: 'Tarik', kind: 'srtCamera', type: 'srt', url: SRT_PULL })).json();
    const a = await m.call('GET', `/api/live/sources/${rtmp.id}/ingest`);
    expect(a.statusCode).toBe(200);
    expect(a.headers['cache-control']).toBe('no-store');
    const rec = m.store.get(rtmp.id)!;
    expect(a.json()).toEqual({ type: 'rtmp', address: 'rtmp://10.168.1.2:1935', streamKey: `surau-src-1?user=src1&pass=${rec.key}` });
    const b = await m.call('GET', `/api/live/sources/${srt.id}/ingest`);
    const recB = m.store.get(srt.id)!;
    expect(b.json()).toMatchObject({ type: 'srt', address: 'srt://10.168.1.2:8890', streamId: `publish:surau-src-2:src2:${recB.key}`, passphrase: recB.passphrase });
    const refused = await m.call('GET', `/api/live/sources/${pull.id}/ingest`);
    expect([refused.statusCode, refused.json().code]).toEqual([409, 'not_push']);
    expect(refused.headers['cache-control']).toBe('no-store');
    // on record, with no value
    const rows = h.app.surau.db.prepare("SELECT entity_id, after_json FROM change_log WHERE entity = 'live-source' ORDER BY id").all() as Array<{ entity_id: string; after_json: string }>;
    expect(rows.filter((r) => r.after_json.includes('source_key_read')).map((r) => r.entity_id)).toEqual([rtmp.id, srt.id]);
    const text = changeLogText(h.app);
    for (const v of m.store.secrets()) expect(text).not.toContain(v);
  });

  it('a box with no single surau address refuses with a clear code and rotates nothing', async () => {
    const h = await make();
    const m = await mini(h, { address: '' });
    const s = (await m.call('POST', '/api/live/sources', laptop)).json();
    const before = m.store.get(s.id)!.key;
    const r = await m.call('GET', `/api/live/sources/${s.id}/ingest`);
    expect([r.statusCode, r.json().code]).toEqual([409, 'no_surau_address']);
    const k = await m.call('POST', `/api/live/sources/${s.id}/key`);
    expect([k.statusCode, k.json().code]).toEqual([409, 'no_surau_address']);
    expect(m.store.get(s.id)!.key).toBe(before);
    expect(m.calls.some((c) => c.startsWith('rotated'))).toBe(false);
  });

  it('a new key replaces the old one, the old publisher is sent away, and the answer is audited and no-store', async () => {
    const h = await make();
    const m = await mini(h);
    const s = (await m.call('POST', '/api/live/sources', pushSrt)).json();
    const was = m.store.get(s.id)!;
    const r = await m.call('POST', `/api/live/sources/${s.id}/key`);
    expect(r.statusCode).toBe(200);
    expect(r.headers['cache-control']).toBe('no-store');
    const now = m.store.get(s.id)!;
    expect(now.key).not.toBe(was.key);
    expect(now.passphrase).not.toBe(was.passphrase);
    expect(r.json()).toMatchObject({ streamId: `publish:surau-src-1:src1:${now.key}`, passphrase: now.passphrase });
    expect(r.body).not.toContain(was.key as string);
    expect(m.calls).toContain(`rotated:${s.id}`);
    const rows = h.app.surau.db.prepare("SELECT after_json FROM change_log WHERE entity = 'live-source'").all() as Array<{ after_json: string }>;
    expect(rows.some((x) => x.after_json.includes('source_key_rotate'))).toBe(true);
    const pull = (await m.call('POST', '/api/live/sources', { name: 'Tarik', kind: 'srtCamera', type: 'srt', url: SRT_PULL })).json();
    expect((await m.call('POST', `/api/live/sources/${pull.id}/key`)).json().code).toBe('not_push');
  });

  it('the key and the ingest answer are limited per session', async () => {
    const h = await make();
    const m = await mini(h);
    const s = (await m.call('POST', '/api/live/sources', laptop)).json();
    const codes: number[] = [];
    for (let i = 0; i < 31; i++) codes.push((await m.call('GET', `/api/live/sources/${s.id}/ingest`)).statusCode);
    expect(codes.slice(0, 30).every((c) => c === 200)).toBe(true);
    expect(codes[30]).toBe(429);
  });
});

describe('a source in a live', () => {
  it('delete, an address change and a key rotation answer 409 source_in_use; a rename, offering off and the dots back are accepted', async () => {
    const h = await make();
    const used = new Set<string>();
    const m = await mini(h, { inUse: (id) => used.has(id) });
    const cam = (await m.call('POST', '/api/live/sources', { name: 'Kamera dewan', kind: 'ipCamera', type: 'rtsp', url: 'rtsp://10.168.1.20:554/main', username: 'viewer', password: 'lihat123' })).json();
    const push = (await m.call('POST', '/api/live/sources', pushSrt)).json();
    used.add(cam.id);
    used.add(push.id);
    const camBefore = JSON.stringify(m.store.get(cam.id));
    const pushBefore = JSON.stringify(m.store.get(push.id));
    const refusals = [
      await m.call('DELETE', `/api/live/sources/${cam.id}`),
      await m.call('PUT', `/api/live/sources/${cam.id}`, { url: 'rtsp://10.168.1.21:554/main' }),
      await m.call('PUT', `/api/live/sources/${cam.id}`, { username: 'other' }),
      await m.call('PUT', `/api/live/sources/${cam.id}`, { password: 'newsecret1' }),
      await m.call('DELETE', `/api/live/sources/${push.id}`),
      await m.call('POST', `/api/live/sources/${push.id}/key`),
    ];
    for (const r of refusals) expect([r.statusCode, r.json().code]).toEqual([409, 'source_in_use']);
    expect(JSON.stringify(m.store.get(cam.id))).toBe(camBefore);
    expect(JSON.stringify(m.store.get(push.id))).toBe(pushBefore);
    expect(m.calls.some((c) => c.startsWith('rotated') || c.startsWith('removed'))).toBe(false);
    // what may change
    expect((await m.call('PUT', `/api/live/sources/${cam.id}`, { name: 'Kamera utama' })).json().name).toBe('Kamera utama');
    expect((await m.call('PUT', `/api/live/sources/${cam.id}`, { enabled: false })).json().enabled).toBe(false);
    const shown = (await m.call('GET', '/api/live/sources')).json().sources[0];
    expect((await m.call('PUT', `/api/live/sources/${cam.id}`, { name: 'Kamera utama', url: shown.url, username: 'viewer', password: CAMERA_PASSWORD_MASK })).statusCode).toBe(200);
    expect(m.store.get(cam.id)!.camera!.url).toContain('10.168.1.20');
    // and once the live is over
    used.clear();
    // gate fix S2: another host without the password typed again is refused (the stored password never follows)
    const moved = await m.call('PUT', `/api/live/sources/${cam.id}`, { url: 'rtsp://10.168.1.21:554/main' });
    expect(moved.statusCode).toBe(400);
    expect(moved.json().code).toBe('password_again');
    expect((await m.call('PUT', `/api/live/sources/${cam.id}`, { url: 'rtsp://10.168.1.21:554/main', username: 'viewer', password: 'lihat456' })).statusCode).toBe(200);
    expect((await m.call('DELETE', `/api/live/sources/${push.id}`)).statusCode).toBe(204);
    expect(m.calls).toContain('removed:1');
    expect((await m.call('DELETE', `/api/live/sources/${cam.id}`)).statusCode).toBe(204);
  });

  it('switching "offer" off for a push source in a live answers 409 source_in_use and changes nothing; on and a pull source stay free', async () => {
    const h = await make();
    const used = new Set<string>();
    const m = await mini(h, { inUse: (id) => used.has(id) });
    const push = (await m.call('POST', '/api/live/sources', pushSrt)).json();
    used.add(push.id);
    const before = JSON.stringify(m.store.get(push.id));
    const callsBefore = m.calls.length;
    const off = await m.call('PUT', `/api/live/sources/${push.id}`, { enabled: false });
    expect([off.statusCode, off.json().code]).toEqual([409, 'source_in_use']);
    expect(JSON.stringify(m.store.get(push.id))).toBe(before);
    expect(m.calls.length).toBe(callsBefore);
    // typing the same state back, and a rename, are no cut
    expect((await m.call('PUT', `/api/live/sources/${push.id}`, { enabled: true })).statusCode).toBe(200);
    expect((await m.call('PUT', `/api/live/sources/${push.id}`, { name: 'Komputer riba' })).statusCode).toBe(200);
    // once the live is over it may be switched off
    used.clear();
    expect((await m.call('PUT', `/api/live/sources/${push.id}`, { enabled: false })).json().enabled).toBe(false);
  });

  it('deleting source external tells the backup to let go of the camera', async () => {
    const h = await make();
    const m = await mini(h);
    m.store.legacy().save({ url: RTSP });
    expect(m.store.get('external')).not.toBeNull();
    expect((await m.call('DELETE', '/api/live/sources/external')).statusCode).toBe(204);
    expect(m.removedCamera()).toBe(1);
    expect(m.store.legacy().getMasked().configured).toBe(false);
  });
});

describe('POST /api/live/sources/:id/test', () => {
  it('a push source with nothing arriving answers unreachable with detail waiting, and patches nothing', async () => {
    const h = await make();
    const m = await mini(h, { slotReady: false });
    const s = (await m.call('POST', '/api/live/sources', laptop)).json();
    const r = await m.call('POST', `/api/live/sources/${s.id}/test`, {});
    expect(r.json()).toMatchObject({ code: 'unreachable', ok: false, detail: 'waiting' });
    expect(m.patches).toEqual([]);
    expect(m.store.get(s.id)!.lastTest).toBeNull();
    const ready = await mini(h, { slotReady: true });
    const ok = await ready.call('POST', `/api/live/sources/${s.id}/test`, {});
    expect(ok.json()).toMatchObject({ code: 'ok', ok: true, hasAudio: true });
    expect(ready.patches).toEqual([]);
  });

  it('a push source can be tested during a live; a pull source cannot', async () => {
    const h = await make();
    const m = await mini(h, { live: true });
    const push = (await m.call('POST', '/api/live/sources', laptop)).json();
    const pull = (await m.call('POST', '/api/live/sources', { name: 'Tarik', kind: 'srtCamera', type: 'srt', url: SRT_PULL })).json();
    expect((await m.call('POST', `/api/live/sources/${push.id}/test`, {})).statusCode).toBe(200);
    const busy = await m.call('POST', `/api/live/sources/${pull.id}/test`, {});
    expect([busy.statusCode, busy.json().code]).toEqual([409, 'live_busy']);
    expect(m.patches).toEqual([]);
  });

  it('an srt pull maps a wrong passphrase to login, and the answer holds no address or passphrase', async () => {
    const h = await make();
    const m = await mini(h, { pull: 'rejected' });
    const s = (await m.call('POST', '/api/live/sources', { name: 'Tarik', kind: 'srtCamera', type: 'srt', url: SRT_PULL })).json();
    const r = await m.call('POST', `/api/live/sources/${s.id}/test`, {});
    expect(r.json()).toMatchObject({ code: 'login', ok: false });
    expect(r.body).not.toMatch(/pullphrase12345|10\.168\.1\.60/);
    // the spare path is put back
    expect(m.patches.at(-1)).toEqual({ name: 'surau-uji', patch: { source: 'publisher' } });
    expect(m.store.get(s.id)!.lastTest).toMatchObject({ code: 'login' });
    expect(changeLogText(h.app)).not.toMatch(/pullphrase12345|10\.168\.1\.60/);
  });

  it('an srt pull that gets a picture is ok and is kept with the source', async () => {
    const h = await make();
    const m = await mini(h, { pull: 'ok' });
    const s = (await m.call('POST', '/api/live/sources', { name: 'Tarik', kind: 'srtCamera', type: 'srt', url: SRT_PULL })).json();
    const r = await m.call('POST', `/api/live/sources/${s.id}/test`, {});
    expect(r.json()).toMatchObject({ code: 'ok', ok: true, hasAudio: true, codecs: ['H264', 'MPEG-4 Audio'] });
    expect(m.store.get(s.id)!.lastTest).toMatchObject({ code: 'ok' });
    expect((await m.call('GET', '/api/live/sources')).json().sources[0].state).toBe('ready');
  });

  it('an rtsp source goes through the camera tester', async () => {
    const h = await make();
    const m = await mini(h, { pull: 'ok' });
    const s = (await m.call('POST', '/api/live/sources', { name: 'Kamera', kind: 'ipCamera', type: 'rtsp', url: 'rtsp://10.168.1.20:554/main' })).json();
    expect((await m.call('POST', `/api/live/sources/${s.id}/test`, {})).json()).toMatchObject({ code: 'unreachable' });
    expect(m.patches[0]!.patch).toMatchObject({ source: 'rtsp://10.168.1.20:554/main' });
  });

  it('is limited to 6 a minute per session', async () => {
    const h = await make();
    const m = await mini(h);
    const s = (await m.call('POST', '/api/live/sources', laptop)).json();
    const codes: number[] = [];
    for (let i = 0; i < 7; i++) codes.push((await m.call('POST', `/api/live/sources/${s.id}/test`, {})).statusCode);
    expect(codes).toEqual([200, 200, 200, 200, 200, 200, 429]);
  });
});

describe('the srt failure reader', () => {
  it('reads the refusal line MediaMTX prints for a wrong passphrase, and nothing else as a login failure', () => {
    expect(srtFailureReason(['out 2026/12/08 17:55:56 ERR [path surau-uji] [SRT source] connection rejected: REJECT (vi)'])).toBe('login');
    expect(srtFailureReason(['out x ERR [path surau-uji] [SRT source] dial: connection refused'])).toBe('no_answer');
    expect(srtFailureReason(['out x ERR [path other] [SRT source] connection rejected'])).toBe('unknown');
  });
});

/* ---------------------------------------------------------------- the routes on a real box app */

const call = (h: LiveHarness, method: 'GET' | 'PUT' | 'POST' | 'DELETE', url: string, headers: Record<string, string>, payload?: object) =>
  h.app.inject({ method, url, headers, remoteAddress: LAN, ...(payload !== undefined ? { payload } : {}) });

describe('on a real box app: who may call them, and the old camera routes', () => {
  it('every source route needs live:settings or live:control; Media and AJK get 403, the live role and the administrator do not', async () => {
    const h = await make();
    const media = await loginAs(h.app, 'media');
    const ajk = await loginAs(h.app, 'ajk');
    const live = await loginAs(h.app, 'live');
    const admin = await loginAs(h.app, 'admin');
    const routes: Array<['GET' | 'POST' | 'PUT' | 'DELETE', string]> = [
      ['GET', '/api/live/sources'],
      ['POST', '/api/live/sources'],
      ['PUT', '/api/live/sources/external'],
      ['DELETE', '/api/live/sources/external'],
      ['POST', '/api/live/sources/external/test'],
      ['GET', '/api/live/sources/external/ingest'],
      ['POST', '/api/live/sources/external/key'],
      ['PUT', '/api/live/sources/external/control'],
      ['POST', '/api/live/sources/external/control'],
      ['GET', '/api/live/sources/external/source'],
    ];
    for (const [m, u] of routes) {
      for (const who of [media, ajk]) expect((await call(h, m, u, who.headers, m === 'GET' || m === 'DELETE' ? undefined : {})).statusCode, `${who.roles.join()} ${m} ${u}`).toBe(403);
      for (const who of [live, admin]) {
        const r = await call(h, m, u, who.headers, m === 'GET' || m === 'DELETE' ? undefined : {});
        expect([401, 403], `${who.roles.join()} ${m} ${u} (${r.body})`).not.toContain(r.statusCode);
      }
    }
  });

  it('source external is the old camera: an old save appears in the list, an old delete removes it, other sources stay', async () => {
    const h = await make();
    const live = await loginAs(h.app, 'live');
    expect((await call(h, 'GET', '/api/live/sources', live.headers)).json().sources).toEqual([]);
    // old PUT creates source external when the list is empty
    expect((await call(h, 'PUT', '/api/live/camera', live.headers, { url: RTSP })).statusCode).toBe(200);
    const list = (await call(h, 'GET', '/api/live/sources', live.headers)).json();
    expect(list.sources).toHaveLength(1);
    expect(list.sources[0]).toMatchObject({ id: 'external', name: 'Kamera', kind: 'ipCamera', type: 'rtsp', hasPassword: true, username: 'viewer' });
    expect(list.sources[0].url).not.toContain('lihat123');
    expect((await call(h, 'POST', '/api/live/sources', live.headers, laptop)).statusCode).toBe(201);
    // old DELETE outside a live clears it; the other source stays; the old GET says not configured
    expect((await call(h, 'DELETE', '/api/live/camera', live.headers)).statusCode).toBe(200);
    expect((await call(h, 'GET', '/api/live/camera', live.headers)).json()).toMatchObject({ configured: false, url: '', hasPassword: false });
    expect((await call(h, 'GET', '/api/live/sources', live.headers)).json().sources.map((s: { name: string }) => s.name)).toEqual(['Laptop imam']);
    // and the old save creates it again
    expect((await call(h, 'PUT', '/api/live/camera', live.headers, { url: RTSP })).statusCode).toBe(200);
    expect((await call(h, 'GET', '/api/live/sources', live.headers)).json().sources.map((s: { id: string }) => s.id)).toEqual(['external', expect.stringMatching(/^s[a-z0-9]{8}$/)]);
  });

  it('old DELETE and PUT /api/live/camera during a live that holds the camera answer 409 source_in_use; outside a live they work', async () => {
    const h = await make();
    const owner = await loginAs(h.app, 'live');
    expect((await call(h, 'PUT', '/api/live/camera', owner.headers, { url: RTSP })).statusCode).toBe(200);
    expect((await call(h, 'PUT', '/api/settings/liveCamera', owner.headers, { enabled: true })).statusCode).toBe(200);
    expect((await call(h, 'POST', '/api/live/start', owner.headers, startBody(h, { video: 'external' }))).statusCode).toBe(200);
    const del = await call(h, 'DELETE', '/api/live/camera', owner.headers);
    expect([del.statusCode, del.json().code]).toEqual([409, 'source_in_use']);
    expect(del.headers['cache-control']).toBe('no-store');
    const put = await call(h, 'PUT', '/api/live/camera', owner.headers, { url: 'rtsp://10.168.1.21:554/other' });
    expect([put.statusCode, put.json().code]).toEqual([409, 'source_in_use']);
    // the new routes refuse the same way, the camera is untouched
    expect((await call(h, 'DELETE', '/api/live/sources/external', owner.headers)).json().code).toBe('source_in_use');
    expect((await call(h, 'PUT', '/api/live/sources/external', owner.headers, { url: 'rtsp://10.168.1.21:554/other' })).json().code).toBe('source_in_use');
    expect((await call(h, 'PUT', '/api/live/sources/external', owner.headers, { name: 'Kamera utama' })).statusCode).toBe(200);
    expect((await call(h, 'GET', '/api/live/camera', owner.headers)).json()).toMatchObject({ configured: true, url: expect.stringContaining('10.168.1.20') });
    await call(h, 'POST', '/api/live/stop', owner.headers, {});
    expect((await call(h, 'DELETE', '/api/live/camera', owner.headers)).statusCode).toBe(200);
    expect((await call(h, 'GET', '/api/live/camera', owner.headers)).json().configured).toBe(false);
  });

  it('GET /api/live/sources/:id/source applies the camera-in-use rule per source: a second device is refused while a live holds that source', async () => {
    const h = await make();
    const owner = await loginAs(h.app, 'live');
    const other = await loginAs(h.app, 'live');
    const made = (await call(h, 'POST', '/api/live/sources', owner.headers, { name: 'Dewan', kind: 'ipCamera', type: 'rtsp', url: 'rtsp://10.168.1.22:554/a', username: 'viewer', password: 'hiddenpw77' })).json();
    expect((await call(h, 'PUT', '/api/settings/liveCamera', owner.headers, { enabled: true })).statusCode).toBe(200);
    // no live: anyone holding live:control may read it (the phone reads it before it starts)
    expect((await call(h, 'GET', `/api/live/sources/${made.id}/source`, other.headers)).statusCode).toBe(200);
    const start = await call(h, 'POST', '/api/live/start', owner.headers, startBody(h, { video: 'external', sourceId: made.id }));
    expect(start.statusCode).toBe(200);
    // the starting phone pulls it itself and may read it
    const mine = await call(h, 'GET', `/api/live/sources/${made.id}/source`, owner.headers);
    expect(mine.statusCode).toBe(200);
    expect(mine.json().url).toContain('10.168.1.22');
    // everyone else joins the shared picture through the box
    const refused = await call(h, 'GET', `/api/live/sources/${made.id}/source`, other.headers);
    expect([refused.statusCode, refused.json().code]).toEqual([409, 'camera_in_use']);
    expect(refused.body).not.toContain('hiddenpw77');
    expect(refused.body).not.toContain('10.168.1.22');
    expect(refused.headers['cache-control']).toBe('no-store');
    const rows = h.app.surau.db.prepare("SELECT entity_id, after_json FROM change_log WHERE entity = 'live-source' ORDER BY id").all() as Array<{ entity_id: string; after_json: string }>;
    expect(rows.at(-1)).toMatchObject({ entity_id: made.id });
    expect(JSON.parse(rows.at(-1)!.after_json)).toMatchObject({ action: 'source-refused', code: 'camera_in_use' });
    expect(changeLogText(h.app)).not.toContain('hiddenpw77');
    // a source the live does not hold stays the starter's alone during the live
    const spare = (await call(h, 'POST', '/api/live/sources', owner.headers, { name: 'Pintu', kind: 'ipCamera', type: 'rtsp', url: 'rtsp://10.168.1.23:554/a' })).json();
    const notMine = await call(h, 'GET', `/api/live/sources/${spare.id}/source`, other.headers);
    expect([notMine.statusCode, notMine.json().code]).toEqual([403, 'not_owner']);
    await call(h, 'POST', '/api/live/stop', owner.headers, {});
    expect((await call(h, 'GET', `/api/live/sources/${made.id}/source`, other.headers)).statusCode).toBe(200);
  });

  it('the first start without a list reads the old camera file as source external, enabled as the liveCamera setting says', async () => {
    const h = await make();
    const live = await loginAs(h.app, 'live');
    expect((await call(h, 'PUT', '/api/settings/liveCamera', live.headers, { enabled: false })).statusCode).toBe(200);
    expect((await call(h, 'PUT', '/api/live/camera', live.headers, { url: RTSP })).statusCode).toBe(200);
    expect((await call(h, 'GET', '/api/live/sources', live.headers)).json().sources[0]).toMatchObject({ id: 'external', enabled: false });
  });

  it('the new routes put nothing secret in an audit row, the log or the health answer', async () => {
    const h = await make();
    const live = await loginAs(h.app, 'live');
    const made = (await call(h, 'POST', '/api/live/sources', live.headers, { name: 'Kamera SRT', kind: 'pushCamera', type: 'srt' })).json();
    // a test box has no single surau address: the answer is a plain refusal, with nothing in it
    const ingest = await call(h, 'GET', `/api/live/sources/${made.id}/ingest`, live.headers);
    expect([ingest.statusCode, ingest.json().code]).toEqual([409, 'no_surau_address']);
    expect((await call(h, 'POST', `/api/live/sources/${made.id}/key`, live.headers)).json().code).toBe('no_surau_address');
    await call(h, 'POST', '/api/live/sources', live.headers, { name: 'Dewan', kind: 'ipCamera', type: 'rtsp', url: 'rtsp://10.168.1.22:554/a', username: 'viewer', password: 'hiddenpw77' });
    const text = changeLogText(h.app);
    expect(text).not.toContain('hiddenpw77');
    expect((await h.app.inject({ method: 'GET', url: '/api/health', headers: live.headers })).body).not.toContain('hiddenpw77');
  });
});

describe('L4: the RTMP warnings reach the source list', () => {
  it('rtmp_after_live while the listener change waits for the live to end', async () => {
    const h = await make();
    const m = await mini(h, { owed: true });
    expect((await m.call('GET', '/api/live/sources')).json().warnings).toEqual(['rtmp_after_live']);
    const n = await mini(h, { owed: false });
    expect((await n.call('GET', '/api/live/sources')).json().warnings).toEqual([]);
  });
  it('rtmp_port_blocked only when an RTMP source is saved and the rule is missing or wrong', async () => {
    const h = await make();
    const m = await mini(h, { rtmpRule: 'missing' });
    expect((await m.call('GET', '/api/live/sources')).json().warnings).toEqual([]);
    expect((await m.call('POST', '/api/live/sources', laptop)).statusCode).toBe(201);
    expect((await m.call('GET', '/api/live/sources')).json().warnings).toEqual(['rtmp_port_blocked']);
    const ok = await mini(h, { rtmpRule: 'ok' });
    expect((await ok.call('GET', '/api/live/sources')).json().warnings).toEqual([]);
  });
});
