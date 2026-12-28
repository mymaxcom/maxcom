import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PassThrough } from 'node:stream';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { KioskLive, LiveStatus } from '@surau/core';
import { putFeature } from '../src/settingsStore.ts';
import { LiveSessions, parseStartRequest } from '../src/live/sessions.ts';
import type { CameraSource, YoutubeLeg } from '../src/live/sessions.ts';
import { createLiveSecrets } from '../src/live/mediamtx.ts';
import { sourceLookup } from '../src/live/sourceSelect.ts';
import type { SourceLookup } from '../src/live/sourceSelect.ts';
import type { SourceStore } from '../src/live/sourceStore.ts';
import type { LiveRuntime } from '../src/live/mediamtx.ts';
import { loginAs } from './authHelpers.ts';
import { changeLogText, startBody, startLiveHarness } from './support/liveHarness.ts';
import type { LiveHarness } from './support/liveHarness.ts';

const harnesses: LiveHarness[] = [];
/** Sessions a test built beside the app's own: they are shut down before the database closes, like the app's. */
const extraSessions: Array<{ shutdown(): Promise<void> }> = [];
afterEach(async () => {
  vi.restoreAllMocks();
  for (const s of extraSessions.splice(0)) await s.shutdown().catch(() => undefined);
  for (const h of harnesses.splice(0)) await h.close();
});

async function make(o: Parameters<typeof startLiveHarness>[0] = {}): Promise<LiveHarness> {
  const h = await startLiveHarness(o);
  harnesses.push(h);
  return h;
}

/** The YouTube leg is made after the start answer: waits until the phone's ingest is no longer `starting`. */
async function ytSettled(app: LiveHarness['app'], headers: Record<string, string>): Promise<{ state: string; ingest: string | null; key: string | null }> {
  for (let i = 0; i < 400; i++) {
    const g = (await app.inject({ method: 'GET', url: '/api/live/youtube/ingest', headers, remoteAddress: '10.168.1.40' })).json();
    if (g.state !== 'starting') return g;
    await new Promise((r) => setTimeout(r, 15));
  }
  throw new Error('the YouTube leg never settled');
}

const post = (h: LiveHarness, url: string, headers: Record<string, string>, payload: unknown) =>
  h.app.inject({ method: 'POST', url, headers, payload: payload as object, remoteAddress: '10.168.1.40' });

const fakeYoutube = (over: Partial<YoutubeLeg> = {}): YoutubeLeg & { completed: string[]; created: string[] } => {
  const completed: string[] = [];
  const created: string[] = [];
  const base: YoutubeLeg = {
    signedIn: () => true,
    createBroadcastFor: async (req) => {
      created.push(req.meta.title);
      return { broadcastId: 'bc1', watchUrl: 'https://youtu.be/bc1', key: 'abcd-efgh-ijkl-mnop-qrst' };
    },
    complete: async (id) => {
      completed.push(id);
    },
    status: (): LiveStatus['youtube'] => ({
      signedIn: true,
      channelTitle: 'Surau',
      broadcastId: 'bc1',
      state: 'created',
      health: null,
      watchUrl: 'https://youtu.be/bc1',
      lastError: null,
    }),
  };
  return Object.assign({ ...base, ...over }, { completed, created });
};

describe('live start (android, SRT)', () => {
  it('creates a per-session publisher user and passphrase, returns them once, and never logs or audits them', async () => {
    const logs = ['log', 'info', 'warn', 'error', 'debug'].map((m) => vi.spyOn(console, m as 'log').mockImplementation(() => undefined));
    const h = await make();
    const liveUser = await loginAs(h.app, 'live');
    const r = await post(h, '/api/live/start', liveUser.headers, startBody(h));
    expect(r.statusCode).toBe(200);
    const body = r.json();
    const id = body.session.id as string;
    expect(body.session).toMatchObject({ kuliahId: h.kuliahId, source: 'android', youtubeVia: 'device', startedBy: `user:${liveUser.userId}` });
    expect(body.ingest.whip).toBe('/api/live/whip');
    const srt = body.ingest.srt;
    expect(srt.port).toBe(8890);
    expect(srt.passphrase).toMatch(/^[A-Za-z0-9]{24}$/);
    const m = /^publish:surau:(pub-[A-Za-z0-9_-]+):([A-Za-z0-9]{32})$/.exec(srt.streamId);
    expect(m, srt.streamId).not.toBeNull();
    expect(m![1]).toBe(`pub-${id}`);
    const pass = m![2]!;

    // the fake MediaMTX now knows the user (publish only, on the live path) and the passphrase
    const users = h.fake.global.authInternalUsers as Array<{ user: string; pass: string; permissions: Array<{ action: string; path?: string }> }>;
    const pub = users.find((u) => u.user === `pub-${id}`);
    expect(pub?.pass).toBe(pass);
    expect(pub?.permissions).toEqual([{ action: 'publish', path: 'surau' }]);
    expect(h.fake.paths.get('surau')).toMatchObject({ srtPublishPassphrase: srt.passphrase });

    // kiosk part of the answer
    expect(body.kiosk).toMatchObject({ live: false, kuliah: { label: 'Kuliah Maghrib', penceramah: 'Ustaz Ahmad Fauzi', topic: 'Bab Solat' } });
    expect(body.youtube).toBeNull();

    // no secret in the audit, in the console, or in the status answer
    const audit = changeLogText(h.app);
    for (const s of [pass, srt.passphrase]) expect(audit).not.toContain(s);
    expect(audit).toContain('"entity":"live"');
    const row = h.app.surau.db.prepare("SELECT after_json FROM change_log WHERE entity = 'live'").get() as { after_json: string };
    const after = JSON.parse(row.after_json) as Record<string, unknown>;
    expect(after).toMatchObject({ kuliahId: h.kuliahId, source: 'android', youtubeVia: 'device' });
    for (const k of Object.keys(after)) expect(k).not.toMatch(/key|pass|passphrase|token|secret/i);
    const status = await h.app.inject({ method: 'GET', url: '/api/live/status', headers: liveUser.headers, remoteAddress: '10.168.1.40' });
    expect(status.statusCode).toBe(200);
    for (const s of [pass, srt.passphrase, h.fake.pass]) expect(status.body).not.toContain(s);
    const logged = JSON.stringify(logs.flatMap((l) => l.mock.calls));
    for (const s of [pass, srt.passphrase, h.fake.pass]) expect(logged).not.toContain(s);
    // MediaMTX logs the stream id: the supervisor's redaction list holds the session's credentials
    const scrub = h.app.liveRuntime!.secrets.list();
    expect(scrub).toContain(pass);
    expect(scrub).toContain(srt.passphrase);
  });

  it('web start has no SRT leg and clears any passphrase', async () => {
    const h = await make();
    const liveUser = await loginAs(h.app, 'live');
    const r = await post(h, '/api/live/start', liveUser.headers, startBody(h, { source: 'web', youtubeVia: 'box' }));
    expect(r.statusCode).toBe(200);
    expect(r.json().ingest.srt).toBeNull();
    expect(h.fake.paths.get('surau')?.srtPublishPassphrase ?? '').toBe('');
  });

  it('a second device gets 409 live_busy naming the device; the same device gets the same session', async () => {
    const h = await make();
    const a = await loginAs(h.app, 'live');
    const b = await loginAs(h.app, 'live');
    const first = await post(h, '/api/live/start', a.headers, startBody(h));
    expect(first.statusCode).toBe(200);
    const busy = await post(h, '/api/live/start', b.headers, startBody(h));
    expect(busy.statusCode).toBe(409);
    expect(busy.json().code).toBe('live_busy');
    expect(busy.json().errors[0]).toMatch(/^Siaran sedang berjalan dari peranti lain/);
    expect(busy.json().errors[0]).toMatch(/Peranti \d+/);
    const again = await post(h, '/api/live/start', a.headers, startBody(h));
    expect(again.statusCode).toBe(200);
    expect(again.json().session.id).toBe(first.json().session.id);
    // still exactly one publisher user (plus the box user)
    const users = h.fake.global.authInternalUsers as Array<{ user: string }>;
    expect(users.filter((u) => u.user.startsWith('pub-'))).toHaveLength(1);
  });

  it('two simultaneous starts from different devices: one wins, one is busy', async () => {
    const h = await make();
    const a = await loginAs(h.app, 'live');
    const b = await loginAs(h.app, 'live');
    const [ra, rb] = await Promise.all([
      post(h, '/api/live/start', a.headers, startBody(h)),
      post(h, '/api/live/start', b.headers, startBody(h)),
    ]);
    expect([ra.statusCode, rb.statusCode].sort()).toEqual([200, 409]);
    const users = h.fake.global.authInternalUsers as Array<{ user: string }>;
    expect(users.filter((u) => u.user.startsWith('pub-'))).toHaveLength(1);
  });
});

describe('live start refusals', () => {
  it('liveOnKiosk off is 409 live_off', async () => {
    const h = await make();
    putFeature(h.app.surau.db, 'liveOnKiosk', { enabled: false }, 'test', undefined, 'sdm');
    const liveUser = await loginAs(h.app, 'live');
    const r = await post(h, '/api/live/start', liveUser.headers, startBody(h));
    expect(r.statusCode).toBe(409);
    expect(r.json()).toMatchObject({ code: 'live_off', errors: ['Siaran langsung di skrin dimatikan'] });
    expect((h.fake.global.authInternalUsers as Array<{ user: string }>).filter((u) => u.user.startsWith('pub-'))).toHaveLength(0);
  });

  it('missing tools is 503 tools_missing', async () => {
    const h = await make({ noTools: true });
    const liveUser = await loginAs(h.app, 'live');
    const r = await post(h, '/api/live/start', liveUser.headers, startBody(h));
    expect(r.statusCode).toBe(503);
    expect(r.json()).toMatchObject({ code: 'tools_missing', errors: ['Perisian siaran belum dipasang di Box'] });
  });

  it('a box built without live tools is 503 tools_missing', async () => {
    const h = await make({ app: { liveTools: null } });
    const liveUser = await loginAs(h.app, 'live');
    const r = await post(h, '/api/live/start', liveUser.headers, startBody(h));
    expect(r.statusCode).toBe(503);
    expect(r.json().code).toBe('tools_missing');
  });

  it('MediaMTX not running is 503 mediamtx_down', async () => {
    const h = await make();
    await h.app.liveRuntime!.supervisor!.stop();
    const liveUser = await loginAs(h.app, 'live');
    const r = await post(h, '/api/live/start', liveUser.headers, startBody(h));
    expect(r.statusCode).toBe(503);
    expect(r.json().code).toBe('mediamtx_down');
  });

  it('unknown kuliah is 404; a cancelled kuliah is 409; bad bodies are 400', async () => {
    const h = await make();
    const liveUser = await loginAs(h.app, 'live');
    expect((await post(h, '/api/live/start', liveUser.headers, startBody(h, { kuliahId: 'nope' }))).statusCode).toBe(404);
    const { db } = h.app.surau;
    const row = db.prepare("SELECT json FROM content_items WHERE kind = 'kuliah' AND id = ?").get(h.kuliahId) as { json: string };
    const batal = { ...JSON.parse(row.json), status: 'batal' };
    db.prepare("UPDATE content_items SET json = ? WHERE kind = 'kuliah' AND id = ?").run(JSON.stringify(batal), h.kuliahId);
    const r = await post(h, '/api/live/start', liveUser.headers, startBody(h));
    expect(r.statusCode).toBe(409);
    expect(r.json().code).toBe('kuliah_batal');
    for (const bad of [{}, startBody(h, { source: 'ios' }), startBody(h, { outputs: { kiosk: false, youtube: false } }), startBody(h, { youtubeVia: 'cloud' }), startBody(h, { kuliahId: 7 })]) {
      expect((await post(h, '/api/live/start', liveUser.headers, bad)).statusCode, JSON.stringify(bad)).toBe(400);
    }
    // nothing was left behind in MediaMTX
    expect((h.fake.global.authInternalUsers as Array<{ user: string }>).filter((u) => u.user.startsWith('pub-'))).toHaveLength(0);
  });

  it('a start without a kuliah is allowed', async () => {
    const h = await make();
    const liveUser = await loginAs(h.app, 'live');
    const r = await post(h, '/api/live/start', liveUser.headers, startBody(h, { kuliahId: null }));
    expect(r.statusCode).toBe(200);
    expect(r.json().kiosk.kuliah).toBeNull();
  });
});

describe('live stop', () => {
  it('removes the user and passphrase, kicks the publisher, writes a secret-free audit row and clears the state', async () => {
    const h = await make();
    const liveUser = await loginAs(h.app, 'live');
    const start = await post(h, '/api/live/start', liveUser.headers, startBody(h));
    const id = start.json().session.id as string;
    const pass = /:([A-Za-z0-9]{32})$/.exec(start.json().ingest.srt.streamId)![1]!;
    const passphrase = start.json().ingest.srt.passphrase as string;
    h.fake.setReady(true, { sourceType: 'srtConn', sourceId: 'conn-1', bytesReceived: 1000 });

    h.clock.t += 90_000;
    const stop = await post(h, '/api/live/stop', liveUser.headers, { sessionId: id });
    expect(stop.statusCode).toBe(200);
    expect(stop.json()).toMatchObject({ stopped: true });
    // the HTTP answer does not wait for the MediaMTX clean-up
    await h.app.liveSessions!.settled();

    expect((h.fake.global.authInternalUsers as Array<{ user: string }>).some((u) => u.user.startsWith('pub-'))).toBe(false);
    expect(h.fake.kicked).toContain('srtconns/conn-1');
    expect(h.fake.paths.get('surau')?.srtPublishPassphrase).toBe('');
    const rows = h.app.surau.db.prepare("SELECT after_json FROM change_log WHERE entity = 'live' AND entity_id = ? ORDER BY id").all(id) as Array<{ after_json: string }>;
    expect(rows).toHaveLength(2);
    const stopped = JSON.parse(rows[1]!.after_json) as Record<string, unknown>;
    expect(stopped).toMatchObject({ reason: 'stopped' });
    expect(typeof stopped.stoppedAt).toBe('string');
    for (const row of rows) for (const k of Object.keys(JSON.parse(row.after_json) as object)) expect(k).not.toMatch(/key|pass|passphrase|token|secret/i);
    const audit = changeLogText(h.app);
    expect(audit).not.toContain(pass);
    expect(audit).not.toContain(passphrase);

    const status = (await h.app.inject({ method: 'GET', url: '/api/live/status', headers: liveUser.headers, remoteAddress: '10.168.1.40' })).json();
    expect(status.session).toBeNull();
    // a different device may start now
    const b = await loginAs(h.app, 'live');
    expect((await post(h, '/api/live/start', b.headers, startBody(h))).statusCode).toBe(200);
  });

  it('only the owning device or an admin may stop; an unknown id is a harmless no-op', async () => {
    const h = await make();
    const a = await loginAs(h.app, 'live');
    const b = await loginAs(h.app, 'live');
    const admin = await loginAs(h.app, 'admin');
    const id = (await post(h, '/api/live/start', a.headers, startBody(h))).json().session.id as string;
    expect((await post(h, '/api/live/stop', b.headers, { sessionId: id })).statusCode).toBe(403);
    expect((await post(h, '/api/live/stop', a.headers, { sessionId: 'nope' })).json()).toMatchObject({ stopped: false });
    expect((await post(h, '/api/live/stop', admin.headers, { sessionId: id })).json()).toMatchObject({ stopped: true });
    expect((await post(h, '/api/live/stop', a.headers, { sessionId: id })).json()).toMatchObject({ stopped: false });
  });

  it('auto-stops with reason timeout when no ingest arrives for 10 minutes (the starting device still polls)', async () => {
    const h = await make({ live: { monitorMs: 3_600_000 } });
    const liveUser = await loginAs(h.app, 'live');
    const id = (await post(h, '/api/live/start', liveUser.headers, startBody(h))).json().session.id as string;
    const sessions = h.app.liveSessions!;
    h.clock.t += 9 * 60_000;
    sessions.heartbeat(liveUser.deviceId);
    await sessions.tick();
    expect(sessions.current()?.id).toBe(id);
    h.clock.t += 2 * 60_000;
    sessions.heartbeat(liveUser.deviceId);
    await sessions.tick();
    expect(sessions.current()).toBeNull();
    const rows = h.app.surau.db.prepare("SELECT after_json FROM change_log WHERE entity = 'live' AND entity_id = ? ORDER BY id").all(id) as Array<{ after_json: string }>;
    expect(JSON.parse(rows[1]!.after_json)).toMatchObject({ reason: 'timeout' });
  });

  it('auto-stops when the publisher vanishes for 10 minutes, but not while it is ready', async () => {
    const h = await make({ live: { monitorMs: 3_600_000 } });
    const liveUser = await loginAs(h.app, 'live');
    await post(h, '/api/live/start', liveUser.headers, startBody(h));
    const sessions = h.app.liveSessions!;
    h.fake.setReady(true, { sourceType: 'srtConn', sourceId: 'c1', bytesReceived: 10 });
    h.clock.t += 30 * 60_000;
    await sessions.tick();
    expect(sessions.current()).not.toBeNull();
    h.fake.setReady(false);
    h.clock.t += 5 * 60_000;
    sessions.heartbeat(liveUser.deviceId);
    await sessions.tick();
    expect(sessions.current()).not.toBeNull();
    h.clock.t += 6 * 60_000;
    sessions.heartbeat(liveUser.deviceId);
    await sessions.tick();
    expect(sessions.current()).toBeNull();
  });
});

describe('live and YouTube (seam for Task 4)', () => {
  it('device leg: the key is in the start answer only; the box relay keeps it in memory and returns none', async () => {
    const logs = ['log', 'info', 'warn', 'error'].map((m) => vi.spyOn(console, m as 'log').mockImplementation(() => undefined));
    const yt = fakeYoutube();
    const h = await make({ live: { youtube: yt } });
    const liveUser = await loginAs(h.app, 'live');
    const r = await post(h, '/api/live/start', liveUser.headers, startBody(h, { outputs: { kiosk: true, youtube: true }, youtubeVia: 'device' }));
    expect(r.statusCode).toBe(200);
    expect(r.json().youtube).toEqual({ via: 'device', ingest: null, key: null, state: 'starting' });
    // the key follows from the owner-only ingest read, once the broadcast exists
    expect(await ytSettled(h.app, liveUser.headers)).toEqual({ state: 'ready', ingest: 'rtmps://a.rtmps.youtube.com:443/live2', key: 'abcd-efgh-ijkl-mnop-qrst' });
    expect(yt.created).toEqual(['Kuliah Maghrib: Ustaz Ahmad Fauzi']);
    const status = await h.app.inject({ method: 'GET', url: '/api/live/status', headers: liveUser.headers, remoteAddress: '10.168.1.40' });
    expect(status.json().youtube).toMatchObject({ broadcastId: 'bc1', watchUrl: 'https://youtu.be/bc1' });
    const stop = await post(h, '/api/live/stop', liveUser.headers, {});
    expect(stop.statusCode).toBe(200);
    await h.app.liveSessions!.settled();
    expect(yt.completed).toEqual(['bc1']);
    const secret = 'abcd-efgh-ijkl-mnop-qrst';
    expect(changeLogText(h.app)).not.toContain(secret);
    expect(status.body).not.toContain(secret);
    expect(JSON.stringify(logs.flatMap((l) => l.mock.calls))).not.toContain(secret);
    const row = h.app.surau.db.prepare("SELECT after_json FROM change_log WHERE entity = 'live' ORDER BY id DESC").get() as { after_json: string };
    // the broadcast is made after the start row is written: the stop row carries its id
    expect(JSON.parse(row.after_json)).toMatchObject({ broadcastId: 'bc1' });

    const h2 = await make({ live: { youtube: fakeYoutube() } });
    const m2 = await loginAs(h2.app, 'live');
    const r2 = await post(h2, '/api/live/start', m2.headers, startBody(h2, { source: 'web', outputs: { kiosk: true, youtube: true }, youtubeVia: 'box' }));
    expect(r2.json().youtube).toEqual({ via: 'box', ingest: null, key: null, state: 'starting' });
  });

  it('warns instead of failing: youtube_off, youtube_not_signed_in, no_internet', async () => {
    const wants = { outputs: { kiosk: true, youtube: true } };
    const off = await make({ live: { youtube: fakeYoutube() } });
    putFeature(off.app.surau.db, 'liveYoutube', { enabled: false }, 'test', undefined, 'sdm');
    const m1 = await loginAs(off.app, 'live');
    const r1 = await post(off, '/api/live/start', m1.headers, startBody(off, wants));
    expect(r1.statusCode).toBe(200);
    expect(r1.json()).toMatchObject({ youtube: null, warnings: ['youtube_off'] });

    const out = await make({ live: { youtube: fakeYoutube({ signedIn: () => false }) } });
    const m2 = await loginAs(out.app, 'live');
    expect((await post(out, '/api/live/start', m2.headers, startBody(out, wants))).json()).toMatchObject({ youtube: null, warnings: ['youtube_not_signed_in'] });

    const down = await make({ live: { youtube: fakeYoutube({ createBroadcastFor: async () => { throw new Error('ENOTFOUND'); } }) } });
    const m3 = await loginAs(down.app, 'live');
    const r3 = await post(down, '/api/live/start', m3.headers, startBody(down, wants));
    expect(r3.statusCode).toBe(200);
    expect(r3.json()).toMatchObject({ youtube: { state: 'starting' } });
    await ytSettled(down.app, m3.headers);
    expect(down.app.liveSessions!.status().warnings).toEqual(['no_internet']);

    const none = await make();
    const m4 = await loginAs(none.app, 'live');
    expect((await post(none, '/api/live/start', m4.headers, startBody(none, wants))).json()).toMatchObject({ youtube: null, warnings: ['youtube_not_signed_in'] });
  });
});

describe('live stop answers promptly (slow MediaMTX clean-up runs after the answer)', () => {
  const slow = 250;

  it('POST /api/live/stop returns long before the MediaMTX clean-up ends; the session and the kiosk picture are gone at once', async () => {
    const h = await make();
    const liveUser = await loginAs(h.app, 'live');
    const start = await post(h, '/api/live/start', liveUser.headers, startBody(h));
    const id = start.json().session.id as string;
    h.fake.setReady(true, { sourceType: 'srtConn', sourceId: 'conn-1', bytesReceived: 1000 });
    await h.app.liveSessions!.tick();
    expect(h.app.liveSessions!.kioskLive().live).toBe(true);

    // pathGet + kick + user read/write + passphrase patch: five sequential MediaMTX calls
    h.fake.apiDelayMs = slow;
    const t0 = Date.now();
    const stop = await post(h, '/api/live/stop', liveUser.headers, { sessionId: id });
    const took = Date.now() - t0;
    expect(stop.statusCode).toBe(200);
    expect(stop.json()).toMatchObject({ stopped: true });
    expect(took).toBeLessThan(slow * 2);
    expect(h.app.liveSessions!.current()).toBeNull();
    expect(h.app.liveSessions!.kioskLive().live).toBe(false);
    // the box keeps answering the app's status poll while the clean-up runs
    const t1 = Date.now();
    const status = await h.app.inject({ method: 'GET', url: '/api/live/status', headers: liveUser.headers, remoteAddress: '10.168.1.40' });
    expect(status.statusCode).toBe(200);
    expect(status.json().session).toBeNull();
    expect(Date.now() - t1).toBeLessThan(slow);
    // the credentials are still being removed in the background ...
    expect((h.fake.global.authInternalUsers as Array<{ user: string }>).some((u) => u.user.startsWith('pub-'))).toBe(true);
    await h.app.liveSessions!.settled();
    // ... and are gone once it ends
    expect((h.fake.global.authInternalUsers as Array<{ user: string }>).some((u) => u.user.startsWith('pub-'))).toBe(false);
    expect(h.fake.kicked).toContain('srtconns/conn-1');
    expect(h.fake.paths.get('surau')?.srtPublishPassphrase).toBe('');
  });

  it('the audit row is written once, at stop, with no secret', async () => {
    const h = await make();
    const liveUser = await loginAs(h.app, 'live');
    const id = (await post(h, '/api/live/start', liveUser.headers, startBody(h))).json().session.id as string;
    h.fake.apiDelayMs = slow;
    await post(h, '/api/live/stop', liveUser.headers, { sessionId: id });
    const rows = h.app.surau.db.prepare("SELECT after_json FROM change_log WHERE entity = 'live' AND entity_id = ?").all(id) as Array<{ after_json: string }>;
    expect(rows).toHaveLength(2);
    expect(JSON.parse(rows[1]!.after_json)).toMatchObject({ reason: 'stopped' });
    await h.app.liveSessions!.settled();
  });

  it('a start right after a stop waits for the clean-up and keeps its own passphrase and user', async () => {
    const h = await make();
    const a = await loginAs(h.app, 'live');
    const first = (await post(h, '/api/live/start', a.headers, startBody(h))).json();
    h.fake.apiDelayMs = slow;
    expect((await post(h, '/api/live/stop', a.headers, { sessionId: first.session.id })).statusCode).toBe(200);
    const b = await loginAs(h.app, 'live');
    const second = await post(h, '/api/live/start', b.headers, startBody(h));
    expect(second.statusCode).toBe(200);
    const sec = second.json();
    expect(sec.session.id).not.toBe(first.session.id);
    const users = (h.fake.global.authInternalUsers as Array<{ user: string }>).map((u) => u.user);
    expect(users).toContain(`pub-${sec.session.id}`);
    expect(users).not.toContain(`pub-${first.session.id}`);
    // the first session's clean-up did not wipe the second session's SRT passphrase
    expect(h.fake.paths.get('surau')?.srtPublishPassphrase).toBe(sec.ingest.srt.passphrase);
  });

  it('shutdown and the idle timeout still finish their clean-up before returning', async () => {
    const h = await make({ live: { monitorMs: 3_600_000 } });
    const liveUser = await loginAs(h.app, 'live');
    await post(h, '/api/live/start', liveUser.headers, startBody(h));
    h.fake.apiDelayMs = 50;
    h.clock.t += 11 * 60_000;
    await h.app.liveSessions!.tick();
    expect(h.app.liveSessions!.current()).toBeNull();
    expect((h.fake.global.authInternalUsers as Array<{ user: string }>).some((u) => u.user.startsWith('pub-'))).toBe(false);
  });
});

const fwStub = (state: 'ok' | 'missing' | 'wrong' | 'unknown') => ({ check: async () => state, state: () => state });

describe('liveUser ports firewall warning', () => {
  it('start still succeeds and carries media_ports_blocked when the rules are missing or wrong; status and health report it', async () => {
    for (const state of ['missing', 'wrong'] as const) {
      const h = await make({ app: { liveFirewall: fwStub(state) } });
      const liveUser = await loginAs(h.app, 'live');
      const r = await post(h, '/api/live/start', liveUser.headers, startBody(h));
      expect(r.statusCode).toBe(200);
      expect(r.json().warnings).toContain('media_ports_blocked');
      const st = await h.app.inject({ method: 'GET', url: '/api/live/status', headers: liveUser.headers, remoteAddress: '10.168.1.40' });
      expect(st.json().warnings).toContain('media_ports_blocked');
      const admin = await loginAs(h.app, 'admin');
      const health = await h.app.inject({ method: 'GET', url: '/api/health', headers: admin.headers, remoteAddress: '10.168.1.40' });
      expect(health.json().live.firewall).toBe(state);
    }
  });

  it('no warning when the rules are ok or the state is unknown (no firewall check wired)', async () => {
    for (const fw of [fwStub('ok'), fwStub('unknown'), undefined]) {
      const h = await make({ app: fw === undefined ? {} : { liveFirewall: fw } });
      const liveUser = await loginAs(h.app, 'live');
      const r = await post(h, '/api/live/start', liveUser.headers, startBody(h));
      expect(r.json().warnings ?? []).not.toContain('media_ports_blocked');
      expect(h.app.liveSessions!.status().warnings).toEqual([]);
    }
  });

  it('the status warns before any start, so the app can show it up front', async () => {
    const h = await make({ app: { liveFirewall: fwStub('wrong') } });
    await h.app.liveSessions!.checkFirewall();
    expect(h.app.liveSessions!.status().warnings).toEqual(['media_ports_blocked']);
  });
});

describe('no-video watchdog', () => {
  it('warns no_video_from_device when the path is not ready 12 s after the start, and clears it when the picture arrives', async () => {
    const h = await make({ live: { monitorMs: 3_600_000 } });
    const liveUser = await loginAs(h.app, 'live');
    await post(h, '/api/live/start', liveUser.headers, startBody(h));
    const sessions = h.app.liveSessions!;
    h.clock.t += 11_000;
    await sessions.tick();
    expect(sessions.status().warnings).toEqual([]);
    h.clock.t += 2_000;
    await sessions.tick();
    expect(sessions.status().warnings).toEqual(['no_video_from_device']);
    const st = await h.app.inject({ method: 'GET', url: '/api/live/status', headers: liveUser.headers, remoteAddress: '10.168.1.40' });
    expect(st.json().warnings).toEqual(['no_video_from_device']);
    h.fake.setReady(true, { sourceType: 'srtConn', sourceId: 'c1', bytesReceived: 10 });
    h.clock.t += 1_000;
    await sessions.tick();
    expect(sessions.status().warnings).toEqual([]);
  });

  it('a picture that arrives in time never warns, and a picture that vanishes for 12 s warns again', async () => {
    const h = await make({ live: { monitorMs: 3_600_000 } });
    const liveUser = await loginAs(h.app, 'live');
    await post(h, '/api/live/start', liveUser.headers, startBody(h));
    const sessions = h.app.liveSessions!;
    h.fake.setReady(true, { sourceType: 'srtConn', sourceId: 'c1', bytesReceived: 10 });
    h.clock.t += 5_000;
    await sessions.tick();
    expect(sessions.status().warnings).toEqual([]);
    h.fake.setReady(false);
    h.clock.t += 8_000;
    await sessions.tick();
    expect(sessions.status().warnings).toEqual([]);
    h.clock.t += 8_000;
    await sessions.tick();
    expect(sessions.status().warnings).toEqual(['no_video_from_device']);
  });

  it('the 12 s window starts when the start answer returns (the YouTube broadcast is made after it and does not move it)', async () => {
    const yt = fakeYoutube();
    const h = await make({ live: { monitorMs: 3_600_000, youtube: yt } });
    const liveUser = await loginAs(h.app, 'live');
    const r = await post(h, '/api/live/start', liveUser.headers, startBody(h, { outputs: { kiosk: true, youtube: true }, youtubeVia: 'device' }));
    expect(r.statusCode).toBe(200);
    const sessions = h.app.liveSessions!;
    await sessions.tick();
    expect(sessions.status().warnings).not.toContain('no_video_from_device');
    h.clock.t += 11_000;
    await sessions.tick();
    expect(sessions.status().warnings).not.toContain('no_video_from_device');
    h.clock.t += 2_000;
    await sessions.tick();
    expect(sessions.status().warnings).toContain('no_video_from_device');
  });

  it('no warning without a session', async () => {
    const h = await make();
    expect(h.app.liveSessions!.status().warnings).toEqual([]);
  });

  it('follows system.noVideoSeconds: 5 s warns at 5 and not at 4; a later change applies at the next check without a restart', async () => {
    const h = await make({ live: { monitorMs: 3_600_000 } });
    putFeature(h.app.surau.db, 'system', { noVideoSeconds: 5 }, 'test', undefined, 'sdm');
    const liveUser = await loginAs(h.app, 'live');
    await post(h, '/api/live/start', liveUser.headers, startBody(h));
    const sessions = h.app.liveSessions!;
    h.clock.t += 4_000;
    await sessions.tick();
    expect(sessions.status().warnings).toEqual([]);
    h.clock.t += 1_000;
    await sessions.tick();
    expect(sessions.status().warnings).toEqual(['no_video_from_device']);
    // raised to 20 s: the same 5 s without a picture is no longer a warning at the very next check
    putFeature(h.app.surau.db, 'system', { noVideoSeconds: 20 }, 'test', undefined, 'sdm');
    await sessions.tick();
    expect(sessions.status().warnings).toEqual([]);
    h.clock.t += 14_000;
    await sessions.tick();
    expect(sessions.status().warnings).toEqual([]);
    h.clock.t += 2_000;
    await sessions.tick();
    expect(sessions.status().warnings).toEqual(['no_video_from_device']);
  });
});

describe('firewall state refresh while live', () => {
  it('a tick asks the firewall check for a fresh state (the check itself rate-limits to once per 60 s), without blocking the tick', async () => {
    let calls = 0;
    let state: 'missing' | 'ok' = 'missing';
    const fw = {
      check: () => {
        calls++;
        return new Promise<'missing' | 'ok'>((res) => setTimeout(() => res(state), 1_500)); // slow: a tick must not wait for it
      },
      state: () => state,
    };
    const h = await make({ live: { monitorMs: 3_600_000 }, app: { liveFirewall: fw } });
    const liveUser = await loginAs(h.app, 'live');
    await post(h, '/api/live/start', liveUser.headers, startBody(h));
    const before = calls;
    const t0 = Date.now();
    await h.app.liveSessions!.tick();
    expect(Date.now() - t0).toBeLessThan(700);
    expect(calls).toBeGreaterThan(before);
  });

  it('after the rules are fixed the banner clears on the next refresh and a reconnect sees the fresh state', async () => {
    let truth: 'missing' | 'ok' = 'missing';
    let cached: 'missing' | 'ok' = 'missing';
    const fw = {
      check: async () => {
        cached = truth;
        return cached;
      },
      state: () => cached, // like LiveFirewall: state() only returns the last cached result
    };
    const h = await make({ live: { monitorMs: 3_600_000 }, app: { liveFirewall: fw } });
    const liveUser = await loginAs(h.app, 'live');
    const first = await post(h, '/api/live/start', liveUser.headers, startBody(h));
    expect(first.json().warnings).toContain('media_ports_blocked');
    expect(h.app.liveSessions!.status().warnings).toContain('media_ports_blocked');
    truth = 'ok';
    await h.app.liveSessions!.tick();
    const back = await post(h, '/api/live/start', liveUser.headers, startBody(h));
    expect(back.json().warnings ?? []).not.toContain('media_ports_blocked');
    expect(h.app.liveSessions!.status().warnings).not.toContain('media_ports_blocked');
  });
});

// 2026.11.15, Lane A task A1: the status says whose session it is, and the owner asks for it back with `resume`.
describe('A1: mine in the status, resume, resume_mismatch (B9 box half, S2)', () => {
  const status = async (h: LiveHarness, headers: Record<string, string>) =>
    (await h.app.inject({ method: 'GET', url: '/api/live/status', headers, remoteAddress: '10.168.1.40' })).json() as LiveStatus;

  it('B9: the owner sees mine:true, another device mine:false, and no device id is in the answer', async () => {
    const h = await make();
    const a = await loginAs(h.app, 'live');
    const b = await loginAs(h.app, 'live');
    expect((await status(h, a.headers)).session).toBeNull();
    await post(h, '/api/live/start', a.headers, startBody(h));
    const own = await status(h, a.headers);
    const other = await status(h, b.headers);
    expect(own.session).toMatchObject({ mine: true, videoPath: 'device' });
    expect(other.session).toMatchObject({ mine: false });
    expect(JSON.stringify(own)).not.toContain(a.deviceId);
    expect(JSON.stringify(other)).not.toContain(a.deviceId);
    // the additive fields of the frozen contract are there with a session and without one
    expect(own).toMatchObject({ gapSeconds: 0, broadcastIds: [], cameraUse: [] });
    expect(typeof own.nextLiveOn).toBe('boolean');
  });

  it('B9: resume gives the owner the same session and the same working targets (success path)', async () => {
    const h = await make();
    const a = await loginAs(h.app, 'live');
    const first = (await post(h, '/api/live/start', a.headers, startBody(h))).json();
    const back = await post(h, '/api/live/start', a.headers, startBody(h, { resume: true }));
    expect(back.statusCode).toBe(200);
    const body = back.json();
    expect(body.session.id).toBe(first.session.id);
    expect(body.session.mine).toBe(true);
    expect(body.ingest.srt).toEqual(first.ingest.srt);
    expect(body.ingest.srt.passphrase).toMatch(/^[A-Za-z0-9]{24}$/);
    // a resume is not a fresh start: the limiter does not count it
    for (let i = 0; i < 10; i++) expect((await post(h, '/api/live/start', a.headers, startBody(h, { resume: true }))).statusCode).toBe(200);
  });

  it('S2: a resume whose kuliah, source or outputs differ is 409 resume_mismatch and leaves the session alone', async () => {
    const h = await make();
    const a = await loginAs(h.app, 'live');
    const first = (await post(h, '/api/live/start', a.headers, startBody(h))).json();
    for (const over of [{ kuliahId: null }, { source: 'web' }, { outputs: { kiosk: true, youtube: true } }]) {
      const r = await post(h, '/api/live/start', a.headers, startBody(h, { resume: true, ...over }));
      expect(r.statusCode, JSON.stringify(over)).toBe(409);
      expect(r.json().code).toBe('resume_mismatch');
    }
    expect(h.app.liveSessions!.current()?.id).toBe(first.session.id);
  });

  it('a resume with nothing running is 409 no_session (it never starts a new live); another device still gets live_busy', async () => {
    const h = await make();
    const a = await loginAs(h.app, 'live');
    const b = await loginAs(h.app, 'live');
    const none = await post(h, '/api/live/start', a.headers, startBody(h, { resume: true }));
    expect(none.statusCode).toBe(409);
    expect(none.json().code).toBe('no_session');
    expect(h.app.liveSessions!.current()).toBeNull();
    await post(h, '/api/live/start', a.headers, startBody(h));
    const busy = await post(h, '/api/live/start', b.headers, startBody(h, { resume: true }));
    expect(busy.json().code).toBe('live_busy');
  });
});

// 2026.11.15, Lane A task A5 (S8): a clean-up that never finishes must not block every later live.
describe('S8: a hanging clean-up does not block the next start', () => {
  it('a YouTube complete that never answers: the next start goes on after the bounded wait and keeps its own passphrase (success path)', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const yt = fakeYoutube({ complete: () => new Promise<void>(() => undefined) });
    const h = await make({ live: { monitorMs: 3_600_000, youtube: yt, cleanupWaitMs: 150 } });
    putFeature(h.app.surau.db, 'liveYoutube', { enabled: true }, 'test', undefined, 'sdm');
    const user = await loginAs(h.app, 'live');
    const body = startBody(h, { kuliahId: null, outputs: { kiosk: true, youtube: true } });
    const first = await post(h, '/api/live/start', user.headers, body);
    expect(first.statusCode).toBe(200);
    expect((await ytSettled(h.app, user.headers)).state).toBe('ready');
    expect((await post(h, '/api/live/stop', user.headers, {})).json()).toMatchObject({ stopped: true });
    const t0 = Date.now();
    const second = await post(h, '/api/live/start', user.headers, startBody(h));
    expect(second.statusCode).toBe(200);
    expect(Date.now() - t0).toBeLessThan(5000);
    expect(second.json().session.id).not.toBe(first.json().session.id);
    // the new live's SRT passphrase is the one MediaMTX holds
    expect(h.fake.paths.get('surau')).toMatchObject({ srtPublishPassphrase: second.json().ingest.srt.passphrase });
    expect(warn.mock.calls.some((c) => String(c[0]).includes('cleanup_slow'))).toBe(true);
    // and the box still closes: the shutdown does not wait for ever either
    const t1 = Date.now();
    await h.app.liveSessions!.shutdown();
    expect(Date.now() - t1).toBeLessThan(5000);
  });

  it('a clean-up that does finish is still waited for (no warning)', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const h = await make({ live: { monitorMs: 3_600_000, cleanupWaitMs: 5000 } });
    const user = await loginAs(h.app, 'live');
    await post(h, '/api/live/start', user.headers, startBody(h));
    h.fake.apiDelayMs = 60;
    await post(h, '/api/live/stop', user.headers, {});
    const again = await post(h, '/api/live/start', user.headers, startBody(h));
    expect(again.statusCode).toBe(200);
    expect(h.fake.paths.get('surau')).toMatchObject({ srtPublishPassphrase: again.json().ingest.srt.passphrase });
    expect(warn.mock.calls.some((c) => String(c[0]).includes('cleanup_slow'))).toBe(false);
  });
});

// 2026.11.15, Lane A task A6 (D3): a short drop of a phone's own stream keeps the TV on the live with the waiting card.
describe('A6: waiting state for phone ingest (D3)', () => {
  it('the box sends live:true, waiting:true during the gap with the same since, resumes on the same since, and gives up after 60 s', async () => {
    const h = await make({ live: { monitorMs: 3_600_000 } });
    putFeature(h.app.surau.db, 'liveOnKiosk', { enabled: true }, 'test', undefined, 'sdm');
    const user = await loginAs(h.app, 'live');
    await post(h, '/api/live/start', user.headers, startBody(h));
    const sessions = h.app.liveSessions!;
    {
      // before the first picture there is nothing to hold
      await sessions.tick();
      expect(sessions.kioskLive()).toMatchObject({ live: false });
      h.fake.setReady(true, { sourceType: 'srtConn', sourceId: 'c1' });
      await sessions.tick();
      const since = sessions.kioskLive().since;
      expect(sessions.kioskLive()).toMatchObject({ live: true });
      expect(sessions.kioskLive().waiting).toBeUndefined();
      // the phone drops for 20 s
      h.fake.setReady(false);
      h.clock.t += 2_000;
      sessions.heartbeat(user.deviceId);
      await sessions.tick();
      expect(sessions.kioskLive()).toEqual(expect.objectContaining({ live: true, waiting: true, since }));
      h.clock.t += 18_000;
      h.fake.setReady(true, { sourceType: 'srtConn', sourceId: 'c2' });
      await sessions.tick();
      // success path: back on air, the same live (the TV keeps its player)
      expect(sessions.kioskLive()).toEqual(expect.objectContaining({ live: true, since }));
      expect(sessions.kioskLive().waiting).toBeUndefined();
      // a drop that lasts: waiting for 60 s, then back to the slides
      h.fake.setReady(false);
      h.clock.t += 59_000;
      sessions.heartbeat(user.deviceId);
      await sessions.tick();
      expect(sessions.kioskLive()).toMatchObject({ live: true, waiting: true });
      h.clock.t += 2_000;
      sessions.heartbeat(user.deviceId);
      await sessions.tick();
      expect(sessions.kioskLive()).toMatchObject({ live: false });
      expect(sessions.current()).not.toBeNull();
    }
  });
});

// Y9, Y11 (integration with the YouTube lane): the new refusals keep their own code in the live status and on the sign-in routes.
describe('YouTube refusals with their own codes (Y9, Y11)', () => {
  it('a broadcast refused for the clock, the channel, the client file or a busy linked box shows its own warning, not no_internet', async () => {
    for (const [reason, code] of [['clock_wrong', 'box_clock_wrong'], ['live_not_enabled', 'youtube_live_not_enabled'], ['client_refused', 'youtube_client_refused'], ['busy_other_box', 'youtube_busy_other_box'], ['network', 'no_internet']] as const) {
      const yt = fakeYoutube({ createBroadcastFor: async () => Promise.reject(Object.assign(new Error('refused'), { reason })) });
      const h = await make({ live: { monitorMs: 3_600_000, youtube: yt } });
      putFeature(h.app.surau.db, 'liveYoutube', { enabled: true }, 'test', undefined, 'sdm');
      const user = await loginAs(h.app, 'live');
      const r = await post(h, '/api/live/start', user.headers, startBody(h, { outputs: { kiosk: true, youtube: true } }));
      expect(r.statusCode, reason).toBe(200);
      expect((await ytSettled(h.app, user.headers)).state).toBe('failed');
      expect(h.app.liveSessions!.status().warnings, reason).toContain(code);
    }
  });
});

// 2026.12.1, Task 1 (audit V1, V2): a failed status read is not "picture gone", and a pulled camera keeps one `since`.
const isReady = (s: unknown): boolean => (s as { session: { ready: boolean } }).session.ready;

describe('V1: failed media server reads are tolerated', () => {
  /** A phone-style session whose `surau` path answers from `state`; a read throws while `state.fail > 0`. */
  async function readRig() {
    const h = await make({ live: { monitorMs: 3_600_000 } });
    putFeature(h.app.surau.db, 'liveOnKiosk', { enabled: true }, 'test', undefined, 'sdm');
    const user = await loginAs(h.app, 'live');
    await post(h, '/api/live/start', user.headers, startBody(h));
    const sessions = h.app.liveSessions!;
    const api = (sessions as unknown as { d: { runtime: { api: { pathGet: (p: string) => Promise<unknown> } } } }).d.runtime.api;
    const real = api.pathGet.bind(api);
    const state = { fail: 0, reads: 0 };
    vi.spyOn(api, 'pathGet').mockImplementation(async (p: string) => {
      state.reads += 1;
      if (state.fail > 0 && p === 'surau') {
        state.fail -= 1;
        throw new Error('timeout');
      }
      return real(p);
    });
    h.fake.setReady(true, { sourceType: 'srtConn', sourceId: 'c1', bytesReceived: 10 });
    await sessions.tick();
    return { h, sessions, state };
  }

  it('one failed read does not mark the picture gone', async () => {
    const { h, sessions, state } = await readRig();
    expect(isReady(sessions)).toBe(true);
    const since = sessions.kioskLive().since;
    state.fail = 1;
    h.clock.t += 3_000;
    await sessions.tick();
    expect(isReady(sessions)).toBe(true);
    expect(sessions.status().warnings).not.toContain('no_video_from_device');
    expect(sessions.kioskLive().waiting).toBeUndefined();
    expect(sessions.kioskLive().since).toBe(since);
    h.clock.t += 3_000;
    await sessions.tick();
    expect(isReady(sessions)).toBe(true);
    expect(sessions.kioskLive().waiting).toBeUndefined();
  });

  it('three failed reads in a row mark it gone, and the gap starts at the last good read', async () => {
    const { h, sessions, state } = await readRig();
    const lastGood = h.clock.t;
    expect((sessions as unknown as { session: { lastReadyAtMs: number } }).session.lastReadyAtMs).toBe(lastGood);
    state.fail = 3;
    for (let i = 0; i < 2; i++) {
      h.clock.t += 3_000;
      await sessions.tick();
      expect(isReady(sessions)).toBe(true);
    }
    h.clock.t += 3_000;
    await sessions.tick();
    expect(isReady(sessions)).toBe(false);
    expect(sessions.kioskLive()).toMatchObject({ live: true, waiting: true });
    expect((sessions as unknown as { session: { gapFromMs: number | null } }).session.gapFromMs).toBe(lastGood);
  });

  it('a read that answers ready:false acts at once', async () => {
    const { h, sessions } = await readRig();
    h.fake.setReady(false);
    h.clock.t += 3_000;
    await sessions.tick();
    expect(isReady(sessions)).toBe(false);
    expect(sessions.kioskLive()).toMatchObject({ live: true, waiting: true });
  });

  it('a good read resets the count: failures that are not in a row never add up', async () => {
    const { h, sessions, state } = await readRig();
    for (let i = 0; i < 4; i++) {
      state.fail = 2;
      h.clock.t += 3_000;
      await sessions.tick();
      h.clock.t += 3_000;
      await sessions.tick();
      h.clock.t += 3_000;
      await sessions.tick();
      expect(isReady(sessions)).toBe(true);
    }
  });
});

describe('V2: a box-pulled camera keeps one since across dropouts', () => {
  const noop = (): void => undefined;
  class StubMixer {
    readonly o: unknown;
    constructor(o: unknown) {
      this.o = o;
    }
    start = noop;
    setDelay = async (): Promise<void> => undefined;
    setVolume = async (): Promise<void> => undefined;
    stop = async (): Promise<void> => undefined;
    kick = noop;
    drops = (): number => 0;
    monitor = new PassThrough();
    status = () => ({ state: 'running', restarts: 0, lastError: null, stderrTail: [], unit: 'camera', channels: ['unit'], missing: [], commandsSent: 0, lastCommandError: null, stalls: 0, lastStall: null });
  }
  class StubAligner {
    readonly o: unknown;
    constructor(o: unknown) {
      this.o = o;
    }
    start = noop;
    stop = noop;
    state = (): string => 'searching';
    delayMs = (): number => 0;
    residualMs = (): undefined => undefined;
    setManual = noop;
    setAuto = noop;
    reset = noop;
  }

  it('same string in all five states, waiting in the two lost ones', async () => {
    const h = await make();
    putFeature(h.app.surau.db, 'liveCamera', { enabled: true }, 'test', undefined, 'sdm');
    putFeature(h.app.surau.db, 'liveOnKiosk', { enabled: true }, 'test', undefined, 'sdm');
    const ready = new Set<string>();
    const api = {
      authUserAdd: async () => undefined,
      authUserRemove: async () => undefined,
      pathsPatch: async () => undefined,
      pathGet: async (name: string) => ({ ready: ready.has(name), source: ready.has(name) ? { type: 'rtspSource', id: '' } : null, readers: 0, bytesReceived: 0, tracks: ready.has(name) ? ['H264', 'MPEG-4 Audio'] : [] }),
      kickPublisher: async () => undefined,
      basicAuthHeader: () => 'Basic x',
    };
    const runtime = { tools: { mediamtx: 'm', ffmpeg: 'f', missing: [], mediamtxTooOld: null }, supervisor: { status: () => ({ running: true, restarts: 0 }) }, api, webrtcPort: 0, secrets: createLiveSecrets(), spawnListeners: new Set<() => void>() } as unknown as LiveRuntime;
    const kiosk: Array<ReturnType<LiveSessions['kioskLive']>> = [];
    const camera: CameraSource = { get: () => ({ url: 'rtsp://camuser:Cam-Pa55word9@10.168.1.60:554/stream1' }) as never, lastTest: { code: 'ok', ok: true, at: '2026-11-05T11:00:00.000Z', hasAudio: true, codecs: ['H264', 'MPEG-4 Audio'], transport: 'tcp' } as never };
    const s = new LiveSessions({
      db: h.app.surau.db,
      now: h.clock.now,
      runtime,
      onKiosk: (k) => kiosk.push(k),
      monitorMs: 3_600_000,
      camera,
      mixerFactory: (o) => new StubMixer(o) as never,
      soloFactory: (o) => new StubMixer(o) as never,
      alignerFactory: (o) => new StubAligner(o) as never,
      combiner: { fadeMs: 0 },
    });
    extraSessions.push(s);
    await s.start({ kuliahId: h.kuliahId, source: 'web', outputs: { kiosk: true, youtube: false }, youtubeVia: 'box', video: 'external' }, 'user:starter', 'dev-ipad', '10.168.1.5');
    const up = (): void => {
      ready.add('surau-cam');
      ready.add('surau');
    };
    const down = (): void => {
      ready.delete('surau-cam');
      ready.delete('surau');
    };
    const sinces: Array<string | null> = [];
    const waits: Array<boolean | undefined> = [];
    for (const step of [up, down, up, down, up]) {
      step();
      h.clock.t += 3_000;
      await s.tick();
      const k = s.kioskLive();
      sinces.push(k.since);
      waits.push(k.waiting);
    }
    expect(sinces[0]).not.toBeNull();
    expect(new Set(sinces).size).toBe(1);
    expect(waits).toEqual([undefined, true, undefined, true, undefined]);
    await s.stop(s.current()!.id, 'user:starter');
  });

  it('a phone live is unchanged: the 60 s window decides since', async () => {
    const h = await make({ live: { monitorMs: 3_600_000 } });
    putFeature(h.app.surau.db, 'liveOnKiosk', { enabled: true }, 'test', undefined, 'sdm');
    const user = await loginAs(h.app, 'live');
    await post(h, '/api/live/start', user.headers, startBody(h));
    const sessions = h.app.liveSessions!;
    h.fake.setReady(true, { sourceType: 'srtConn', sourceId: 'c1' });
    await sessions.tick();
    const first = sessions.kioskLive().since;
    h.fake.setReady(false);
    h.clock.t += 2_000;
    await sessions.tick();
    h.fake.setReady(true, { sourceType: 'srtConn', sourceId: 'c2' });
    h.clock.t += 2_000;
    await sessions.tick();
    expect(sessions.kioskLive().since).toBe(first);
    // gone for over 60 s: the next picture is a new live
    h.fake.setReady(false);
    h.clock.t += 2_000;
    await sessions.tick();
    h.clock.t += 61_000;
    await sessions.tick();
    h.fake.setReady(true, { sourceType: 'srtConn', sourceId: 'c3' });
    h.clock.t += 1_000;
    await sessions.tick();
    expect(sessions.kioskLive().since).not.toBe(first);
  });
});

describe('Task 9: any saved source as the main picture', () => {
  const noop = (): void => undefined;
  class MixStub {
    readonly o: unknown;
    constructor(o: unknown) {
      this.o = o;
    }
    start = noop;
    setDelay = async (): Promise<void> => undefined;
    setVolume = async (): Promise<void> => undefined;
    stop = async (): Promise<void> => undefined;
    kicks: string[] = [];
    kick = (reason: string): void => void this.kicks.push(reason);
    drops = (): number => 0;
    monitor = new PassThrough();
    status = () => ({ state: 'running', restarts: 0, lastError: null, stderrTail: [], unit: 'camera', channels: ['unit'], missing: [], commandsSent: 0, lastCommandError: null, stalls: 0, lastStall: null });
  }
  class AlignStub {
    readonly o: unknown;
    constructor(o: unknown) {
      this.o = o;
    }
    start = noop;
    stop = noop;
    state = (): string => 'searching';
    delayMs = (): number => 0;
    residualMs = (): undefined => undefined;
    setManual = noop;
    setAuto = noop;
    reset = noop;
  }

  const A = 's11111111';
  const B = 's22222222';
  const PUSH = 's33333333';
  const OLD_URL = 'rtsp://camuser:Cam-Pa55word9@10.168.1.60:554/stream1';
  const GOOD = { code: 'ok', ok: true, at: '2026-11-05T11:00:00.000Z', hasAudio: true, codecs: ['H264', 'MPEG-4 Audio'], transport: 'tcp' } as never;
  const BOX_PASS = 'BoxPass0123456789abcdefghijklmn';

  interface Fake {
    name: string;
    url: string;
    enabled?: boolean;
    control?: { enabled: boolean; applyOnLive: boolean; wakeOnLive: boolean };
    lastTest?: unknown;
    kind?: 'ipCamera' | 'laptop' | 'pushCamera' | 'srtCamera';
  }
  const fakeLookup = (list: Record<string, Fake>): SourceLookup => ({
    camera: (id) => (list[id] === undefined ? null : { get: () => ({ url: list[id]!.url, ...(list[id]!.control !== undefined ? { control: list[id]!.control } : {}) }) as never, lastTest: (list[id]!.lastTest ?? GOOD) as never }),
    pull: (id, transport) => (list[id] === undefined ? null : { patch: { source: list[id]!.url, sourceOnDemand: false, rtspTransport: transport }, secrets: [] }),
    name: (id) => list[id]?.name ?? '',
    offered: (id) => list[id]?.enabled !== false && list[id] !== undefined,
    kind: (id) => list[id]?.kind ?? null,
  });

  async function rig(lookup: SourceLookup | ((h: LiveHarness) => SourceLookup), extra: Partial<ConstructorParameters<typeof LiveSessions>[0]> = {}) {
    const h = await make();
    putFeature(h.app.surau.db, 'liveCamera', { enabled: true }, 'test', undefined, 'sdm');
    putFeature(h.app.surau.db, 'liveOnKiosk', { enabled: true }, 'test', undefined, 'sdm');
    const ready = new Set<string>();
    const bytes = new Map<string, number>();
    const readers = new Map<string, number>();
    const patches: Array<{ name: string; patch: Record<string, unknown> }> = [];
    const api = {
      authUserAdd: async () => undefined,
      authUserRemove: async () => undefined,
      pathsPatch: async (name: string, patch: Record<string, unknown>) => void patches.push({ name, patch }),
      pathGet: async (name: string) => ({ ready: ready.has(name), source: ready.has(name) ? { type: 'rtspSource', id: '' } : null, readers: readers.get(name) ?? 0, bytesReceived: bytes.get(name) ?? 0, tracks: ready.has(name) ? ['H264', 'MPEG-4 Audio'] : [] }),
      kickPublisher: async () => undefined,
      basicAuthHeader: () => 'Basic x',
    };
    const secrets = createLiveSecrets();
    const runtime = { tools: { mediamtx: 'm', ffmpeg: 'f', missing: [], mediamtxTooOld: null }, supervisor: { status: () => ({ running: true, restarts: 0 }) }, api, webrtcPort: 0, secrets, spawnListeners: new Set<() => void>() } as unknown as LiveRuntime;
    const camera: CameraSource = { get: () => ({ url: OLD_URL }) as never, lastTest: GOOD };
    const s = new LiveSessions({
      db: h.app.surau.db,
      now: h.clock.now,
      runtime,
      onKiosk: noop,
      monitorMs: 3_600_000,
      camera,
      mixerFactory: (o) => new MixStub(o) as never,
      soloFactory: (o) => new MixStub(o) as never,
      alignerFactory: (o) => new AlignStub(o) as never,
      combiner: { fadeMs: 0 },
      ...extra,
    });
    s.attachSources(typeof lookup === 'function' ? lookup(h) : lookup);
    const start = (over: Record<string, unknown> = {}) =>
      s.start({ kuliahId: h.kuliahId, source: 'web', outputs: { kiosk: true, youtube: false }, youtubeVia: 'box', video: 'external', ...over } as never, 'user:starter', 'dev-ipad', '10.168.1.5');
    const camPatches = (): Array<Record<string, unknown>> => patches.filter((p) => p.name === 'surau-cam').map((p) => p.patch);
    extraSessions.push(s);
    return { h, s, start, patches, camPatches, ready, bytes, readers, secrets };
  }
  const two = { [A]: { name: 'Dewan', url: 'rtsp://10.168.1.61:554/a' }, [B]: { name: 'Pintu', url: 'rtsp://10.168.1.62:554/b' } };

  it('a start without sourceId uses source external', async () => {
    const { s, start, camPatches } = await rig(fakeLookup(two));
    await start();
    expect(camPatches().at(-1)).toMatchObject({ source: OLD_URL, sourceOnDemand: false, rtspTransport: 'tcp' });
    expect(s.cameraUse()[0]!.cameraId).toBe('external');
    expect(s.status().picture!.main).toMatchObject({ ref: 'external' });
    await s.stop(s.current()!.id, 'user:starter');
  });

  it('a start with sourceId pulls that source', async () => {
    const { s, start, camPatches } = await rig(fakeLookup(two));
    await start({ sourceId: A });
    expect(camPatches().at(-1)).toMatchObject({ source: 'rtsp://10.168.1.61:554/a', sourceOnDemand: false });
    expect(s.status().picture!.main).toMatchObject({ ref: A, name: 'Dewan' });
    await s.stop(s.current()!.id, 'user:starter');
  });

  it('an inbound source is pulled over loopback from its slot', async () => {
    const store = { get: (id: string) => (id === PUSH ? { id: PUSH, name: 'Laptop imam', mode: 'push', type: 'rtmp', kind: 'laptop', slot: 3, key: 'k'.repeat(24), enabled: true, lastTest: null } : null) } as unknown as SourceStore;
    const { s, start, camPatches, secrets } = await rig(sourceLookup(store, () => ({ user: 'box', pass: BOX_PASS })));
    // the real lookup tells what a source was added as: the TV stretches a laptop's slide, never cuts it
    expect(sourceLookup(store, () => ({ user: 'box', pass: BOX_PASS })).kind!(PUSH)).toBe('laptop');
    await start({ sourceId: PUSH });
    expect(camPatches().at(-1)).toEqual({ source: `rtsp://box:${BOX_PASS}@127.0.0.1:8554/surau-src-3`, sourceOnDemand: false, rtspTransport: 'tcp' });
    // the password is handed to the log redactor and appears in no status text
    expect(secrets.list()).toContain(BOX_PASS);
    expect(JSON.stringify(s.status())).not.toContain(BOX_PASS);
    await s.stop(s.current()!.id, 'user:starter');
  });

  it('unknown id is source_not_found, a source not offered is camera_off', async () => {
    const { s, start, camPatches } = await rig(fakeLookup({ ...two, [B]: { name: 'Pintu', url: 'rtsp://10.168.1.62:554/b', enabled: false } }));
    await expect(start({ sourceId: 's99999999' })).rejects.toMatchObject({ status: 404, code: 'source_not_found' });
    await expect(start({ sourceId: B })).rejects.toMatchObject({ status: 409, code: 'camera_off' });
    expect(s.current()).toBeNull();
    expect(camPatches()).toEqual([]);
  });

  it('cameraUse names the source id; external only for source external', async () => {
    const { s, start } = await rig(fakeLookup(two));
    await start({ sourceId: A });
    expect(s.cameraUse('dev-ipad')).toMatchObject([{ cameraId: A, via: 'box', by: { mine: true } }]);
    await s.stop(s.current()!.id, 'user:starter');
    await start();
    expect(s.cameraUse().map((c) => c.cameraId)).toEqual(['external']);
    await s.stop(s.current()!.id, 'user:starter');
  });

  it('setMain to another source re-patches surau-cam, keeps the session id and "since", and resets the camera samples', async () => {
    const { h, s, start, camPatches, ready, bytes } = await rig(fakeLookup(two));
    const started = await start({ sourceId: A });
    const id = started.session.id;
    ready.add('surau-cam');
    ready.add('surau');
    for (let i = 1; i <= 3; i++) {
      bytes.set('surau-cam', i * 500_000);
      h.clock.t += 3_000;
      await s.tick();
    }
    const since = s.kioskLive().since;
    expect(since).not.toBeNull();
    const live = (s as unknown as { session: { camSamples: unknown[]; sourceId: string } }).session;
    expect(live.camSamples.length).toBeGreaterThan(0);
    // MediaMTX drops the old pull when the path is patched: nothing arrives until the new source does
    ready.delete('surau-cam');
    await s.setMain(B);
    expect(camPatches().at(-1)).toMatchObject({ source: 'rtsp://10.168.1.62:554/b', sourceOnDemand: false });
    expect(live.camSamples).toEqual([]);
    expect(s.current()!.id).toBe(id);
    expect(s.cameraUse()[0]!.cameraId).toBe(B);
    expect(s.status().picture!.main).toMatchObject({ ref: B, name: 'Pintu' });
    // the new source arrives: the same live goes on with the same since
    ready.add('surau-cam');
    bytes.set('surau-cam', 10_000);
    h.clock.t += 3_000;
    await s.tick();
    expect(s.kioskLive().since).toBe(since);
    // an unknown source and one that is already main change nothing
    const before = camPatches().length;
    await expect(s.setMain('s99999999')).rejects.toMatchObject({ code: 'source_not_found' });
    await s.setMain(B);
    expect(camPatches().length).toBe(before);
    await s.stop(id, 'user:starter');
  });

  it('setMain calls run one after the other, and a live stopped meanwhile is left alone', async () => {
    const { s, start, camPatches } = await rig(fakeLookup({ ...two, [PUSH]: { name: 'Lorong', url: 'rtsp://10.168.1.63:554/c' } }));
    const started = await start({ sourceId: A });
    const api = (s as unknown as { d: { runtime: { api: { pathsPatch: (n: string, p: Record<string, unknown>) => Promise<void> } } } }).d.runtime.api;
    const orig = api.pathsPatch;
    const gates: Array<() => void> = [];
    let gating = true;
    api.pathsPatch = (n, p) => orig(n, p).then(() => (gating ? new Promise<void>((r) => void gates.push(r)) : undefined));
    const before = camPatches().length;
    const first = s.setMain(B);
    const second = s.setMain(PUSH);
    await new Promise((r) => setTimeout(r, 20));
    // the second call has not touched the path while the first is still being made
    expect(camPatches().length - before).toBe(1);
    gates.shift()!();
    await first;
    await new Promise((r) => setTimeout(r, 20));
    expect(camPatches().length - before).toBe(2);
    gates.shift()!();
    await second;
    expect(s.status().picture!.main.ref).toBe(PUSH);
    // a stop during the patch: the call ends without announcing a picture or touching the new session
    const third = s.setMain(A);
    await new Promise((r) => setTimeout(r, 20));
    gating = false;
    await s.stop(started.session.id, 'user:starter');
    const events = vi.spyOn(s as unknown as { ev: (k: string, d: unknown) => void }, 'ev');
    gates.shift()!();
    await third;
    expect(events).not.toHaveBeenCalledWith('picture_main', expect.anything());
  });

  it('setMain is refused with live_busy while the start is still being made', async () => {
    const { s, start } = await rig(fakeLookup(two));
    await start({ sourceId: A });
    const priv = s as unknown as { starting: Promise<unknown> | null };
    priv.starting = new Promise(() => undefined);
    await expect(s.setMain(B)).rejects.toMatchObject({ status: 409, code: 'live_busy' });
    priv.starting = null;
    await s.stop(s.current()!.id, 'user:starter');
  });

  it('setMain on a phone-run live is refused as today', async () => {
    const { s, start } = await rig(fakeLookup(two));
    await start({ source: 'android', video: 'phone', youtubeVia: 'device' });
    await expect(s.setMain(A)).rejects.toMatchObject({ status: 409, code: 'audio_unsupported' });
    await s.stop(s.current()!.id, 'user:starter');
    await expect(s.setMain(A)).rejects.toMatchObject({ code: 'no_session' });
  });

  it('the old video switch (POST /api/live/audio) still works and status.picture.main follows it', async () => {
    const { s, start } = await rig(fakeLookup(two));
    await start({ sourceId: A });
    expect((await s.changeAudio('dev-ipad', { audio: {}, video: 'phone' })).picture!.main).toMatchObject({ ref: 'phone' });
    expect(s.cameraUse()).toEqual([]);
    expect((await s.changeAudio('dev-ipad', { audio: {}, video: 'external' })).picture!.main).toMatchObject({ ref: A });
    expect(s.cameraUse()[0]!.cameraId).toBe(A);
    // and setMain goes to the phone and back to another source
    await s.setMain('phone');
    expect(s.status().picture!.main.ref).toBe('phone');
    await s.setMain(B);
    expect(s.status().picture!.main.ref).toBe(B);
    await s.stop(s.current()!.id, 'user:starter');
  });

  it('sourcesInUse lists main, and the start camera while its sound is on air', async () => {
    const { s, start } = await rig(fakeLookup(two));
    expect(s.sourcesInUse()).toEqual([]);
    await start({ sourceId: A });
    expect(s.sourcesInUse()).toEqual([A]);
    await s.setMain(B);
    // one picture, one camera path: the sound follows the new main
    expect(s.sourcesInUse()).toEqual([B]);
    // the camera's own sound stays on the source it was chosen from while the main picture is another one
    (s as unknown as { session: { soundSourceId: string } }).session.soundSourceId = A;
    expect(s.sourcesInUse().sort()).toEqual([A, B]);
    await s.setMain('phone');
    expect(s.sourcesInUse()).toEqual([]);
    await s.stop(s.current()!.id, 'user:starter');
    expect(s.sourcesInUse()).toEqual([]);
  });

  it('a start that asks for a small picture is refused as pip_unavailable, and the status says two pictures are not offered', async () => {
    const { s, start } = await rig(fakeLookup(two));
    await expect(start({ small: { ref: A } })).rejects.toMatchObject({ status: 409, code: 'pip_unavailable' });
    await start();
    expect(s.status().picture).toMatchObject({ small: null, canPip: false, show: false, preview: false });
    await s.stop(s.current()!.id, 'user:starter');
  });

  describe('Task 13: two pictures in one live', () => {
    interface ChainOpts { log: (line: string) => void; smallReady: () => Promise<boolean>; onFailed?: () => void; rtspUser?: string; rtspPass?: string }
    class FakeChain {
      calls: string[] = [];
      started: Record<string, unknown> | null = null;
      st = { state: 'two', smallLost: false, launches: 1, lastGapMs: null as number | null, encoderLaunches: 1, fps: 25, repeatedMain: 0, swapMs: null as number | null };
      readonly o: ChainOpts;
      constructor(o: unknown) {
        this.o = o as ChainOpts;
      }
      static failStart = false;
      start = (l: Record<string, unknown>): void => {
        if (FakeChain.failStart) throw new Error('no clock');
        this.calls.push('start');
        this.started = l;
      };
      setCorner = (c: string): void => void this.calls.push(`corner ${c}`);
      hideSmall = (): void => void this.calls.push('hide');
      showSmall = (): void => void this.calls.push('show');
      swap = (): void => void this.calls.push('swap');
      shown: Array<Record<string, unknown>> = [];
      setView = (v: Record<string, unknown>): void => {
        this.calls.push('view');
        this.shown.push(v);
      };
      setColumn = (f: string | null): void => void this.calls.push(`column ${f}`);
      setSmall = (p: string | null): void => void this.calls.push(`small ${p ?? 'off'}`);
      reframe = (): void => void this.calls.push('reframe');
      status = () => this.st;
      stop = async (): Promise<void> => void this.calls.push('stop');
    }
    const three = { ...two, [PUSH]: { name: 'Lorong', url: 'rtsp://10.168.1.63:554/c' } };
    const settle = (): Promise<void> => new Promise((r) => setTimeout(r, 5));

    async function pipRig(o: { probe?: () => Promise<{ ok: true } | { ok: false; reason: 'android' | 'encoder' }>; extra?: Partial<ConstructorParameters<typeof LiveSessions>[0]>; lookup?: Record<string, Fake>; framing?: { decision: () => { available: boolean; reason: string | null }; model: () => string } | null; /** The framing switch is turned on by the admin (default: yes, where the Box offers it; the switch itself is off until then). */ autoFrame?: boolean } = {}) {
      const chains: FakeChain[] = [];
      const combiners: Array<Record<string, unknown>> = [];
      const stubs: MixStub[] = [];
      const stub = (opts: unknown) => {
        const m = Object.assign(new MixStub(opts), {
          start: (cfg: Record<string, unknown>): void => void combiners.push(cfg),
        });
        stubs.push(m);
        return m as never;
      };
      const r = await rig(fakeLookup(o.lookup ?? three), {
        pip: {
          probe: o.probe ?? (async () => ({ ok: true })),
          framing: (o.framing ?? null) as never,
          compositorFactory: (c) => {
            const f = new FakeChain(c);
            chains.push(f);
            return f as never;
          },
          // every wait of a swap lets the frame clock report it
          sleep: async () => {
            const c = chains.at(-1);
            if (c) c.st.swapMs = (c.st.swapMs ?? 0) + 1;
          },
        },
        mixerFactory: stub,
        soloFactory: stub,
        ...(o.extra ?? {}),
      });
      r.s.warmEncoderProbe();
      await settle();
      if (o.framing != null && o.framing.decision().available && o.autoFrame !== false) r.s.setAutoFrame(true, 'user:admin');
      /** The camera and the output come up and the monitor sees them: the combiner is built. */
      const up = async (): Promise<void> => {
        r.ready.add('surau-cam');
        r.ready.add('surau');
        // b9: the small picture's own path has frames (else it is told as lost after 3 s)
        r.ready.add('surau-cam2');
        r.bytes.set('surau-cam', 500_000);
        r.h.clock.t += 3_000;
        await r.s.tick();
        r.h.clock.t += 3_000;
        await r.s.tick();
      };
      const cam2 = (): Array<Record<string, unknown>> => r.patches.filter((p) => p.name === 'surau-cam2').map((p) => p.patch);
      /** The frame clocks that really started (b9: only a framed live starts one, and never with a small picture). */
      const clocks = (): FakeChain[] => chains.filter((c) => c.started !== null);
      return { ...r, chains, combiners, stubs, up, cam2, clocks };
    }

    /** A phone live: the phone's input, the output and the small picture come up. */
    async function phoneUp(r: { h: LiveHarness; s: LiveSessions; ready: Set<string>; bytes: Map<string, number> }): Promise<void> {
      for (const n of ['surau-in', 'surau', 'surau-cam2']) r.ready.add(n);
      r.bytes.set('surau-in', 500_000);
      r.h.clock.t += 3_000;
      await r.s.tick();
      r.h.clock.t += 3_000;
      await r.s.tick();
    }

    describe('2026.12.2: the two pictures on YouTube', () => {
      class PathRelay {
        startOpts: Record<string, unknown> | null = null;
        paths: string[] = [];
        o: Record<string, unknown>;
        constructor(o: unknown) {
          this.o = o as Record<string, unknown>;
        }
        start(o: Record<string, unknown>): void {
          this.startOpts = { ...o };
        }
        status() {
          return { state: 'running', restarts: 0, lastError: null, bitrateKbps: null, speed: 1, dropFrames: null, behindSeconds: null, recentSpeed: 1, quality: 'full', plannedRestarts: 0, stderrTail: [] };
        }
        setQuality(): void {}
        setPath(p: string): void {
          this.paths.push(p);
        }
        stepDownToCopy(): boolean {
          return false;
        }
        readPassword(): string {
          return 'relaypass';
        }
        async stop(): Promise<void> {}
      }
      async function ytRig(o: { on?: boolean; small?: boolean; probe?: () => Promise<{ ok: true } | { ok: false; reason: 'android' | 'encoder' }>; via?: 'box' | 'device'; lookup?: Record<string, Fake>; extra?: Partial<ConstructorParameters<typeof LiveSessions>[0]> } = {}) {
        const relays: PathRelay[] = [];
        const logged: string[] = [];
        const p = await pipRig({
          ...(o.probe ? { probe: o.probe } : {}),
          ...(o.lookup ? { lookup: o.lookup } : {}),
          extra: {
            ...(o.extra ?? {}),
            dataDir: mkdtempSync(join(tmpdir(), 'maxcom-ytpip-')),
            youtubeGraceMs: 0,
            lowEncoderProbe: async () => null,
            encoderProbe: async () => true,
            youtube: {
              signedIn: () => true,
              createBroadcastFor: async () => ({ broadcastId: 'bc1', watchUrl: 'https://youtu.be/bc1', key: 'abcd-efgh-ijkl-mnop-qrst' }),
              complete: async () => undefined,
              status: () => ({ signedIn: true, channelTitle: 'Surau Contoh', broadcastId: 'bc1', state: 'created', health: null, watchUrl: null, lastError: null }),
            } as never,
            relayFactory: (ro: unknown) => {
              const f = new PathRelay(ro);
              relays.push(f);
              return f as never;
            },
            liveLog: { event: (kind: string) => void logged.push(kind), line: () => undefined, setSecrets: () => undefined } as never,
          },
        });
        putFeature(p.h.app.surau.db, 'liveYoutube', { enabled: true }, 'test', undefined, 'sdm');
        if (o.on) p.s.setYoutubePip(true, 'user:admin');
        await p.start({ sourceId: A, outputs: { kiosk: true, youtube: true }, ...(o.small === false ? {} : { small: { ref: B, corner: 'tl' } }) });
        for (let i = 0; i < 200 && relays.length === 0; i++) await settle();
        p.ready.add('surau-yt');
        await p.up();
        const yt = (): FakeChain[] => p.chains.filter((c) => c.started?.outPath === 'surau-pip-yt');
        const tick = async (ms = 2000): Promise<void> => {
          p.h.clock.t += ms;
          for (const n of ['surau', 'surau-yt', 'surau-pip-yt']) p.bytes.set(n, (p.bytes.get(n) ?? 0) + 40_000);
          await p.s.tick();
        };
        return { ...p, relays, yt, tick, logged };
      }

      it('off by default: the same relay, the same processes, the same rights as before', async () => {
        const users: string[] = [];
        const r = await ytRig();
        (r.s as unknown as { d: { runtime: { api: { authUserAdd: (u: unknown) => Promise<void> } } } }).d.runtime.api.authUserAdd = async (u) => void users.push(JSON.stringify(u));
        for (let i = 0; i < 5; i++) await r.tick();
        expect(r.s.youtubePipSwitch()).toEqual({ enabled: true, on: false, reason: null });
        expect(r.clocks()).toHaveLength(0);
        expect(r.relays).toHaveLength(1);
        expect(r.relays[0]!.paths).toEqual([]);
        expect(r.relays[0]!.o.path).toBe('surau-yt');
        expect(users).toEqual([]);
        await r.s.stop(r.s.current()!.id, 'user:starter');
      });

      it('on, with a small picture shown: the second chain runs and the relay reads it; the TV is told the same as before', async () => {
        const off = await ytRig();
        const tvOff = off.s.kioskLive();
        await off.s.stop(off.s.current()!.id, 'user:starter');
        const r = await ytRig({ on: true });
        await r.tick();
        expect(r.yt()).toHaveLength(1);
        expect(r.yt()[0]!.started).toMatchObject({ mainPath: 'surau-yt', smallPath: 'surau-cam2', corner: 'tl', yt: { preset: 'superfast' } });
        expect(r.relays[0]!.paths).toEqual([]);
        r.ready.add('surau-pip-yt');
        await r.tick();
        await r.tick();
        expect(r.relays[0]!.paths).toEqual(['surau-pip-yt']);
        const tv = r.s.kioskLive();
        expect({ pip: tv.pip, small: tv.small && { ...tv.small, key: '' } }).toEqual({ pip: tvOff.pip, small: tvOff.small && { ...tvOff.small, key: '' } });
        expect(r.s.kioskSmallPath()).toBe('surau-cam2');
        expect(r.clocks()).toHaveLength(1);
        // the layout of the TV, in one call to the same chain
        await r.s.applyPicture({ corner: 'br', layout: 'side', swap: true });
        await r.tick();
        await r.tick();
        expect(r.yt()[0]!.calls).toEqual(['start', 'view']);
        expect(r.yt()[0]!.shown[0]).toMatchObject({ swapped: true, alone: false, view: { layout: 'side', corner: 'br' } });
        // hidden: YouTube reads the main picture again and the chain ends
        await r.s.applyPicture({ show: false, swap: true });
        r.ready.delete('surau-pip-yt');
        await r.tick();
        expect(r.relays[0]!.paths).toEqual(['surau-pip-yt', 'surau-yt']);
        expect(r.yt()[0]!.calls.at(-1)).toBe('stop');
        await r.s.stop(r.s.current()!.id, 'user:starter');
      });

      it('the layout of the TV: side, information off, what is large, a wall camera, the preset of the Box', async () => {
        const lookup = { [A]: { ...three[A], kind: 'ipCamera' as const }, [B]: { ...three[B], kind: 'laptop' as const }, [PUSH]: { ...three[PUSH], kind: 'pushCamera' as const } };
        const r = await ytRig({ on: true, lookup, extra: { youtubePreset: () => 'ultrafast' } });
        const first = { smallPath: 'surau-cam2', swapped: false, alone: false, wide: ['surau-yt'], view: { layout: 'side', corner: 'br', bare: false, mainKind: 'camera', smallKind: 'screen' } };
        // the live started with the small picture in its top left corner
        expect(r.yt()[0]!.started!.yt).toEqual({ shown: { ...first, view: { ...first.view, layout: 'corner', corner: 'tl' } }, preset: 'ultrafast' });
        r.ready.add('surau-pip-yt');
        await r.s.applyPicture({ corner: 'br', layout: 'side' });
        await r.tick();
        expect(r.yt()[0]!.shown.splice(0)).toEqual([first]);
        // a swap exchanges the kinds: they are those of what is large and small now
        await r.s.applyPicture({ swap: true });
        await r.tick();
        const swapped = { ...first, swapped: true, view: { ...first.view, mainKind: 'screen', smallKind: 'camera' } };
        expect(r.yt()[0]!.shown).toEqual([swapped]);
        // the same setting that clears the TV
        putFeature(r.h.app.surau.db, 'liveOnKiosk', { showStrip: false }, 'test', undefined, 'sdm');
        await r.tick();
        expect(r.yt()[0]!.shown[1]).toEqual({ ...swapped, view: { ...swapped.view, bare: true } });
        // hidden after a swap: the TV shows the second picture alone, and so does YouTube
        await r.s.applyPicture({ show: false });
        await r.tick();
        expect(r.s.kioskLive().small).toMatchObject({ swapped: true, alone: true });
        expect(r.yt()[0]!.shown[2]).toMatchObject({ swapped: true, alone: true });
        await r.s.applyPicture({ show: true, swap: true });
        // a sent camera may stand upright: not a wall camera
        await r.s.setMain(PUSH);
        r.bytes.set('surau-yt', 1);
        await r.tick();
        expect(r.yt()[0]!.shown.at(-1)).toMatchObject({ swapped: false, alone: false, wide: [], view: { mainKind: 'camera' } });
        expect(r.yt()).toHaveLength(1);
        await r.s.stop(r.s.current()!.id, 'user:starter');
      });

      it('the column: drawn for the side layout with information only, handed to the chain, stopped with the live', async () => {
        const seen: string[] = [];
        let done: (file: string) => void = () => undefined;
        let made = 0;
        const youtubeColumn = {
          key: (k: { penceramah?: string } | null) => `words ${k === null ? '' : 'of the kuliah'}`,
          make: (onReady: (file: string) => void) => {
            made++;
            done = onReady;
            return { update: (k: string) => void seen.push(k), stop: async () => void seen.push('stop') };
          },
        };
        const r = await ytRig({ on: true, extra: { youtubeColumn } });
        await r.tick();
        expect(made).toBe(0);
        await r.s.applyPicture({ layout: 'side' });
        await r.tick();
        expect(seen.at(-1)).toBe('words of the kuliah');
        done('col.nv12');
        expect(r.yt()[0]!.calls.at(-1)).toBe('column col.nv12');
        const n = seen.length;
        putFeature(r.h.app.surau.db, 'liveOnKiosk', { showStrip: false }, 'test', undefined, 'sdm');
        await r.tick();
        expect(seen).toHaveLength(n);
        // switched off and on in the same live: the new chain has the picture that is there
        r.s.setYoutubePip(false, 'user:admin');
        await r.tick();
        r.s.setYoutubePip(true, 'user:admin');
        await r.tick();
        await r.tick();
        expect(r.yt()[1]!.calls).toContain('column col.nv12');
        await r.s.stop(r.s.current()!.id, 'user:starter');
        await r.s.settled();
        expect(made).toBe(1);
        expect(seen.at(-1)).toBe('stop');
      });

      it('a column that cannot be made never touches the live', async () => {
        const r = await ytRig({ on: true, extra: { youtubeColumn: { key: () => { throw new Error('no'); }, make: () => { throw new Error('no'); } } } });
        await r.s.applyPicture({ layout: 'side' });
        await r.tick();
        r.ready.add('surau-pip-yt');
        await r.tick();
        expect(r.relays[0]!.paths).toEqual(['surau-pip-yt']);
        await r.s.stop(r.s.current()!.id, 'user:starter');
      });

      it('the media server refuses the new rights once: nothing starts, the next round asks again', async () => {
        const r = await ytRig();
        const api = (r.s as unknown as { d: { runtime: { api: { authUserAdd: (u: unknown) => Promise<void> } } } }).d.runtime.api;
        const users: string[] = [];
        let refuse = true;
        api.authUserAdd = async (u) => {
          if (refuse) throw new Error('down');
          users.push(JSON.stringify(u));
        };
        r.s.setYoutubePip(true, 'user:admin');
        await r.tick();
        expect(r.yt()).toHaveLength(0);
        refuse = false;
        await r.tick();
        expect(users.join()).toContain('{"action":"publish","path":"surau-pip-yt"}');
        expect(r.yt()).toHaveLength(1);
        await r.s.stop(r.s.current()!.id, 'user:starter');
      });

      it('one picture only: nothing starts', async () => {
        const r = await ytRig({ on: true, small: false });
        for (let i = 0; i < 4; i++) await r.tick();
        expect(r.clocks()).toHaveLength(0);
        expect(r.relays[0]!.paths).toEqual([]);
        await r.s.stop(r.s.current()!.id, 'user:starter');
      });

      it('the switch works during the live; the end of the live stops the chain', async () => {
        const r = await ytRig();
        await r.tick();
        r.s.setYoutubePip(true, 'user:admin');
        await r.tick();
        expect(r.yt()).toHaveLength(1);
        r.s.setYoutubePip(false, 'user:admin');
        await r.tick();
        expect(r.yt()[0]!.calls.at(-1)).toBe('stop');
        r.s.setYoutubePip(true, 'user:admin');
        await r.tick();
        await r.tick();
        expect(r.yt()).toHaveLength(2);
        await r.s.stop(r.s.current()!.id, 'user:starter');
        await r.s.settled();
        expect(r.yt()[1]!.calls.at(-1)).toBe('stop');
      });

      it('a chain that cannot keep up: YouTube gets the main picture, the live and the TV go on, one warning, no second try', async () => {
        const r = await ytRig({ on: true });
        await r.tick();
        r.ready.add('surau-pip-yt');
        await r.tick();
        Object.assign(r.yt()[0]!.st, { owed: 80 });
        // past the 10 s settling time after the change, then 5 s of trouble
        for (let i = 0; i < 9; i++) await r.tick();
        expect(r.relays[0]!.paths).toEqual(['surau-pip-yt', 'surau-yt']);
        expect(r.s.status().warnings).toContain('youtube_pip_stepped_down');
        expect(r.s.status().warnings).not.toContain('pip_stepped_down');
        expect(r.s.kioskLive().pip).toBe(true);
        expect(r.logged.filter((k) => k === 'youtube_pip_step_down')).toHaveLength(1);
        for (let i = 0; i < 6; i++) await r.tick();
        expect(r.yt()).toHaveLength(1);
        expect(r.s.current()).not.toBeNull();
        // off takes the notice away; on again is a new try in the same live
        r.s.setYoutubePip(false, 'user:admin');
        expect(r.s.status().warnings).not.toContain('youtube_pip_stepped_down');
        await r.tick();
        r.ready.delete('surau-pip-yt');
        r.s.setYoutubePip(true, 'user:admin');
        await r.tick();
        expect(r.yt()).toHaveLength(2);
        expect(r.s.status().warnings).not.toContain('youtube_pip_stepped_down');
        await r.s.stop(r.s.current()!.id, 'user:starter');
        expect(r.s.status().warnings).not.toContain('youtube_pip_stepped_down');
      });

      it('a Box that failed the check: grey with its reason, refused, and a stored choice starts nothing', async () => {
        const r = await ytRig({ small: false, probe: async () => ({ ok: false, reason: 'encoder' }) });
        expect(r.s.youtubePipSwitch()).toEqual({ enabled: false, on: false, reason: 'encoder' });
        expect(() => r.s.setYoutubePip(true, 'user:admin')).toThrow(expect.objectContaining({ status: 409, code: 'youtube_pip_unavailable' }));
        await r.s.stop(r.s.current()!.id, 'user:starter');
      });

      it('a Box measured under twice real time: two pictures in the live, the YouTube switch grey, a stored choice starts no chain', async () => {
        const capability = { allows: () => true, pipReason: () => null, youtubeRefusal: () => 'encoder_behind' as const, liveStarting: () => undefined, noteStepDown: () => undefined };
        const r = await ytRig({ extra: { capability, youtubePreset: () => null } });
        // the choice saved before the update
        (r.s as unknown as { youtubePipPref: { set: (on: boolean) => void } }).youtubePipPref.set(true);
        for (let i = 0; i < 4; i++) await r.tick();
        expect(r.s.youtubePipSwitch()).toEqual({ enabled: false, on: true, reason: 'encoder_behind' });
        expect(r.s.pipOffered()).toBe(true);
        expect(r.yt()).toHaveLength(0);
        expect(() => r.s.setYoutubePip(true, 'user:admin')).toThrow(expect.objectContaining({ code: 'youtube_pip_unavailable' }));
        await r.s.stop(r.s.current()!.id, 'user:starter');
      });

      it('grey while saved on: the row still says on, off is taken, and nothing starts in the next live', async () => {
        const r = await pipRig();
        r.s.setYoutubePip(true, 'user:admin');
        await r.start({ source: 'android', video: 'phone', outputs: { kiosk: true, youtube: true }, youtubeVia: 'device' });
        expect(r.s.youtubePipSwitch()).toEqual({ enabled: false, on: true, reason: 'phone_sends' });
        expect(r.s.setYoutubePip(false, 'user:admin')).toEqual({ enabled: false, on: false, reason: 'phone_sends' });
        expect(() => r.s.setYoutubePip(true, 'user:admin')).toThrow(expect.objectContaining({ code: 'youtube_pip_unavailable' }));
        await r.s.stop(r.s.current()!.id, 'user:starter');
        expect(r.s.youtubePipSwitch()).toEqual({ enabled: true, on: false, reason: null });
      });

      it('a live whose picture the phone sends to YouTube itself: grey with that reason, free again after it', async () => {
        const r = await pipRig();
        await r.start({ source: 'android', video: 'phone', outputs: { kiosk: true, youtube: true }, youtubeVia: 'device' });
        expect(r.s.youtubePipSwitch()).toEqual({ enabled: false, on: false, reason: 'phone_sends' });
        expect(() => r.s.setYoutubePip(true, 'user:admin')).toThrow(expect.objectContaining({ code: 'youtube_pip_unavailable' }));
        await r.s.stop(r.s.current()!.id, 'user:starter');
        expect(r.s.youtubePipSwitch().enabled).toBe(true);
      });
    });

    it('b9: a start with a small source patches surau-cam2, starts NO frame clock, joins the main picture path and tells the TV the small picture', async () => {
      const { s, start, clocks, combiners, up, cam2, camPatches, secrets } = await pipRig();
      const started = await start({ sourceId: A, small: { ref: B, corner: 'tl' } });
      expect(cam2()).toEqual([{ source: 'rtsp://10.168.1.62:554/b', sourceOnDemand: false, rtspTransport: 'tcp' }]);
      expect(camPatches().at(-1)).toMatchObject({ source: 'rtsp://10.168.1.61:554/a' });
      expect(clocks()).toHaveLength(0);
      await up();
      expect(combiners.at(-1)).not.toHaveProperty('picturePath');
      expect(s.status().picture).toMatchObject({ main: { ref: A }, small: { ref: B, name: 'Pintu', state: 'received' }, corner: 'tl', show: true, canPip: true });
      expect(s.kioskLive().pip).toBe(true);
      expect(s.kioskLive().small).toEqual({ key: expect.stringContaining(B), corner: 'tl', swapped: false, layout: 'corner', mainKind: 'camera', smallKind: 'camera' });
      expect(s.kioskSmallPath()).toBe('surau-cam2');
      expect(started.kiosk.pip).toBeUndefined();
      expect(secrets.list()).not.toContain('10.168.1.62');
      await s.stop(s.current()!.id, 'user:starter');
    });

    it('b9: an H.265 camera is refused as the small picture, like the main one', async () => {
      const H265 = { code: 'ok', ok: true, at: '2026-11-05T11:00:00.000Z', hasAudio: true, codecs: ['H265'], transport: 'tcp' };
      const { s, start } = await pipRig({ lookup: { ...three, [B]: { name: 'Pintu', url: 'rtsp://10.168.1.62:554/b', lastTest: H265 } } });
      await expect(start({ sourceId: A, small: { ref: B } })).rejects.toMatchObject({ status: 409, code: 'camera_h265' });
      expect(s.current()).toBeNull();
      // and a live already started refuses it too
      await start({ sourceId: A });
      await expect(s.applyPicture({ small: B })).rejects.toMatchObject({ status: 409, code: 'camera_h265' });
      await s.stop(s.current()!.id, 'user:starter');
    });

    it('W-B: surau-pip ready with no reader for 10 s while the combiner runs kicks it once (pip_unread); readers, a young run and the kick gap hold it back (the frame clock runs with framing)', async () => {
      const { s, start, up, ready, readers, bytes, stubs, h } = await pipRig({ framing: { decision: () => ({ available: true, reason: null }), model: () => 'M:/box/models/yolox_nano.onnx' } });
      await start({ sourceId: A, small: { ref: B, corner: 'tl' } });
      await up();
      // the output keeps growing: only the unread picture can kick
      const tick = async (ms: number): Promise<void> => {
        h.clock.t += ms;
        bytes.set('surau', (bytes.get('surau') ?? 0) + 40_000);
        await s.tick();
      };
      const kicks = (): string[] => stubs.at(-1)!.kicks;
      ready.add('surau-pip');
      readers.set('surau-pip', 1);
      for (let i = 0; i < 20; i++) await tick(5_000);
      expect(kicks()).toEqual([]); // a reader: nothing to do
      readers.set('surau-pip', 0);
      await tick(5_000);
      await tick(5_000);
      expect(kicks()).toEqual([]); // 5 s unread
      await tick(6_000);
      expect(kicks()).toEqual(['pip_unread']);
      await tick(12_000);
      expect(kicks()).toEqual(['pip_unread']); // inside the kick gap
      await s.stop(s.current()!.id, 'user:starter');
    });

    it('b9 Task 14: the phone as the main picture: the small source is pulled, no frame clock, the join reads the phone path', async () => {
      const { s, start, clocks, combiners, up, cam2, camPatches, secrets, ready, bytes, h } = await pipRig();
      const started = await start({ video: 'phone', small: { ref: B, corner: 'tl' } });
      // the phone publishes to the Box's own input path, never straight to the output
      expect(started.ingest.path).toBe('surau-in');
      expect(clocks()).toHaveLength(0);
      expect(cam2()).toEqual([{ source: 'rtsp://10.168.1.62:554/b', sourceOnDemand: false, rtspTransport: 'tcp' }]);
      // no saved camera is pulled as the main picture
      expect(camPatches().some((p) => String(p.source ?? '').includes('10.168.1.61'))).toBe(false);
      ready.add('surau-in');
      ready.add('surau');
      ready.add('surau-cam2');
      bytes.set('surau-in', 500_000);
      h.clock.t += 3_000;
      await s.tick();
      h.clock.t += 3_000;
      await s.tick();
      void up;
      expect(combiners.at(-1)).toMatchObject({ unit: 'ingest' });
      expect(combiners.at(-1)).not.toHaveProperty('picturePath');
      expect(s.status().picture).toMatchObject({ main: { ref: 'phone', name: 'Telefon' }, small: { ref: B, state: 'received' }, corner: 'tl', show: true });
      expect(s.kioskLive().pip).toBe(true);
      expect(s.kioskLive().small).toMatchObject({ corner: 'tl', swapped: false });
      expect(secrets.list()).not.toContain('10.168.1.62');
      // a swap puts the phone in the small slot and back again: state only
      await s.applyPicture({ swap: true });
      expect(s.status().picture).toMatchObject({ main: { ref: B }, small: { ref: 'phone' } });
      await s.applyPicture({ swap: true });
      expect(s.status().picture).toMatchObject({ main: { ref: 'phone' }, small: { ref: B } });
      await s.stop(s.current()!.id, 'user:starter');
    });

    it('Task 14: an Android phone and a phone that is the main picture cannot be its own small picture', async () => {
      const { s, start } = await pipRig();
      await expect(start({ video: 'phone', small: { ref: 'phone' } })).rejects.toMatchObject({ code: 'picture_same' });
      await expect(start({ source: 'android', youtubeVia: 'device', video: 'external', videoPath: 'device', sourceId: A, small: { ref: 'phone' } })).rejects.toMatchObject({ code: 'pip_unavailable' });
      await expect(start({ video: 'phone', small: { ref: A } })).resolves.toBeTruthy();
      await s.stop(s.current()!.id, 'user:starter');
    });

    function spyApi(s: { d?: unknown }) {
      const added: Array<{ user: string; permissions: Array<{ action: string; path: string }> }> = [];
      const kicked: string[] = [];
      const api = (s as unknown as { d: { runtime: { api: Record<string, (...a: never[]) => Promise<unknown>> } } }).d.runtime.api;
      api.authUserAdd = async (u: unknown) => void added.push(u as never);
      const getOld = api.pathGet!;
      api.kickPublisher = async (id: unknown) => void kicked.push(String(id));
      void getOld;
      return { added, kicked };
    }

    it('b9 Task 14: the phone as the small picture over a saved main: the TV reads surau-in as the small picture, the phone gets a second publish track', async () => {
      const { s, start, clocks, cam2, camPatches, ready, secrets, up } = await pipRig();
      const spy = spyApi(s as never);
      const started = await start({ sourceId: A, small: { ref: 'phone', corner: 'br' } });
      await up();
      // the main picture is pulled as always; the small picture is the phone's own, on the Box's input path (nothing pulled to surau-cam2)
      expect(clocks()).toHaveLength(0);
      expect(s.kioskSmallPath()).toBe('surau-in');
      const phoneKey = s.kioskLive().small!.key;
      expect(s.kioskLive().small).toMatchObject({ corner: 'br', swapped: false });
      expect(cam2()).toEqual([]);
      expect(camPatches().at(-1)).toMatchObject({ source: 'rtsp://10.168.1.61:554/a' });
      // the sound stays on its own path; the picture goes on a second track the answer names
      expect(started.ingest.path).toBe('surau-mic');
      expect(started.ingest.picture).toEqual({ path: 'surau-in', whip: '/api/live/whip?track=picture' });
      expect(s.publisherFor('dev-ipad').path).toBe('surau-mic');
      expect(s.publisherFor('dev-ipad', 'picture').path).toBe('surau-in');
      const pub = spy.added.find((u) => u.user.startsWith('pub-'));
      void pub;
      expect(s.status().picture).toMatchObject({ main: { ref: A }, small: { ref: 'phone', name: 'Telefon' }, corner: 'br', phoneTrack: true });
      void ready;
      void secrets;
      // a swap: the phone is large, the saved camera small; the main picture cannot be changed to another source then (the large slot is the phone)
      await s.applyPicture({ swap: true });
      expect(s.status().picture).toMatchObject({ main: { ref: 'phone' }, small: { ref: A } });
      await expect(s.setMain(B)).rejects.toMatchObject({ code: 'pip_unavailable' });
      await s.applyPicture({ swap: true });
      // the small picture is taken away: the phone stops publishing its picture and the track closes
      await s.applyPicture({ small: null });
      expect(s.status().picture).toMatchObject({ small: null });
      expect(s.status().picture!.phoneTrack).toBeUndefined();
      expect(() => s.publisherFor('dev-ipad', 'picture')).toThrow();
      expect(spy.added.at(-1)!.permissions.map((p) => p.path)).not.toContain('surau-in');
      // and back again, then a saved source takes its place
      await s.applyPicture({ small: 'phone' });
      expect(s.kioskSmallPath()).toBe('surau-in');
      expect(s.status().picture).toMatchObject({ small: { ref: 'phone' }, phoneTrack: true });
      await s.applyPicture({ small: B });
      expect(s.kioskSmallPath()).toBe('surau-cam2');
      expect(s.kioskLive().small!.key).not.toBe(phoneKey);
      expect(s.status().picture).toMatchObject({ small: { ref: B } });
      expect(s.status().picture!.phoneTrack).toBeUndefined();
      expect(cam2().at(-1)).toMatchObject({ source: 'rtsp://10.168.1.62:554/b' });
      await s.stop(s.current()!.id, 'user:starter');
    });

    it('Task 14: the publisher of a live with the phone as the small picture may publish to both tracks; without it only to its own', async () => {
      const { h, s, start } = await pipRig();
      const spy = spyApi(s as never);
      await start({ sourceId: A, small: { ref: 'phone' } });
      const pubs = spy.added.filter((u) => u.user.startsWith('pub-'));
      expect(pubs.at(-1)!.permissions).toEqual(expect.arrayContaining([{ action: 'publish', path: 'surau-mic' }, { action: 'publish', path: 'surau-in' }]));
      await s.stop(s.current()!.id, 'user:starter');
      await start({ sourceId: A, small: { ref: B } });
      const plain = spy.added.filter((u) => u.user.startsWith('pub-')).at(-1)!;
      expect(plain.permissions.map((p) => p.path)).toEqual(['surau-mic']);
      expect(() => s.publisherFor('dev-ipad', 'picture')).toThrow();
      void h;
      await s.stop(s.current()!.id, 'user:starter');
    });

    describe('B8: an Android phone controlling a box-pulled live sends its own camera as the small picture (SRT)', () => {
      const android = (over: Record<string, unknown> = {}) => ({ source: 'android', youtubeVia: 'device', video: 'external', videoPath: 'box', sourceId: A, ...over });
      const srtOf = (picture: { srt?: unknown } | undefined) => picture?.srt as { host: string; port: number; streamId: string; passphrase: string };
      const surauIn = (patches: Array<{ name: string; patch: Record<string, unknown> }>) => patches.filter((p) => p.name === 'surau-in').map((p) => p.patch.srtPublishPassphrase);

      it('a start with small phone is accepted, answers ingest.picture.srt for surau-in and sets the passphrase and permission', async () => {
        const { s, start, patches, clocks } = await pipRig();
        const spy = spyApi(s as never);
        const started = await start(android({ small: { ref: 'phone' } }));
        expect(clocks()).toHaveLength(0);
        expect(s.kioskSmallPath()).toBe('surau-in');
        expect(started.ingest.picture!.whip).toBeUndefined();
        expect(started.ingest.picture!.path).toBe('surau-in');
        const srt = srtOf(started.ingest.picture);
        expect(srt).toMatchObject({ host: '10.168.1.5', port: 8890, streamId: expect.stringMatching(/^publish:surau-in:pub-[^:]+:[A-Za-z0-9]+$/), passphrase: started.ingest.srt!.passphrase });
        expect(Object.keys(srt).sort()).toEqual(['host', 'passphrase', 'port', 'streamId']);
        expect(surauIn(patches)).toEqual([started.ingest.srt!.passphrase]);
        const pub = spy.added.filter((u) => u.user.startsWith('pub-')).at(-1)!;
        expect(pub.permissions).toEqual(expect.arrayContaining([{ action: 'publish', path: 'surau-mic' }, { action: 'publish', path: 'surau-in' }]));
        expect(s.status('dev-ipad').picture).toMatchObject({ small: { ref: 'phone' }, phoneTrack: true, phoneSrt: srt });
        // whip stays refused for Android
        expect(() => s.publisherFor('dev-ipad', 'picture')).toThrow();
        await s.stop(s.current()!.id, 'user:starter');
        expect(surauIn(patches)).toEqual([started.ingest.srt!.passphrase, '']);
      });

      it('POST picture small phone later is accepted; taking it away clears the passphrase and the permission; the SRT values never reach another device', async () => {
        const { s, start, patches, ready } = await pipRig();
        const spy = spyApi(s as never);
        const started = await start(android());
        // a plain one-picture live: the starter already gets the target, nothing is set on surau-in yet
        const srt = srtOf(started.ingest.picture);
        expect(srt.streamId).toMatch(/^publish:surau-in:/);
        expect(surauIn(patches)).toEqual([]);
        expect(s.status('dev-ipad').picture!.phoneSrt).toBeUndefined();
        await s.applyPicture({ small: 'phone' });
        expect(surauIn(patches)).toEqual([started.ingest.srt!.passphrase]);
        expect(s.status('dev-ipad').picture).toMatchObject({ phoneTrack: true, phoneSrt: srt });
        const others = [JSON.stringify(s.status('dev-other')), JSON.stringify(s.status(null)), JSON.stringify(s.status())];
        for (const o of others) {
          expect(o).not.toContain(srt.passphrase);
          expect(o).not.toContain('phoneSrt');
          expect(o).toContain('phoneTrack');
        }
        expect(spy.added.filter((u) => u.user.startsWith('pub-')).at(-1)!.permissions.map((p) => p.path)).toContain('surau-in');
        ready.add('surau-in');
        await s.applyPicture({ small: null });
        expect(surauIn(patches)).toEqual([started.ingest.srt!.passphrase, '']);
        expect(spy.added.filter((u) => u.user.startsWith('pub-')).at(-1)!.permissions.map((p) => p.path)).toEqual(['surau-mic']);
        expect(spy.kicked.length).toBeGreaterThan(0);
        expect(s.status('dev-ipad').picture!.phoneSrt).toBeUndefined();
        expect(s.status('dev-ipad').picture!.phoneTrack).toBeUndefined();
        await s.stop(s.current()!.id, 'user:starter');
        // already cleared: stop does not patch it again
        expect(surauIn(patches)).toEqual([started.ingest.srt!.passphrase, '']);
      });

      it('the passphrase is cleared when the live stops with the phone still the small picture; the session values are in the live log redaction', async () => {
        const { s, start, patches, secrets } = await pipRig();
        const started = await start(android({ small: { ref: 'phone' } }));
        expect(secrets.list()).toEqual(expect.arrayContaining([started.ingest.srt!.passphrase]));
        await s.stop(s.current()!.id, 'user:starter');
        expect(surauIn(patches).at(-1)).toBe('');
      });

      it('a publisher appearing on surau-in changes nothing but the small picture', async () => {
        const { s, start, ready, bytes, h, up } = await pipRig();
        await start(android({ small: { ref: 'phone' } }));
        await up();
        // the phone's own small picture has no frames yet: that warning is the one thing that may clear
        const view = () => JSON.stringify({ main: s.status().picture!.main, video: s.status().video, warnings: (s.status().warnings ?? []).filter((w) => w !== 'small_lost') });
        const before = view();
        ready.add('surau-in');
        bytes.set('surau-in', 400_000);
        h.clock.t += 3_000;
        await s.tick();
        h.clock.t += 3_000;
        await s.tick();
        expect(view()).toBe(before);
        await s.stop(s.current()!.id, 'user:starter');
      });

      it('an Android phone as the main picture with a small one stays refused, and so does a device-path Android live', async () => {
        const { s, start } = await pipRig();
        await expect(start({ source: 'android', youtubeVia: 'device', video: 'phone', small: { ref: 'phone' } })).rejects.toMatchObject({ code: 'picture_same' });
        await expect(start(android({ videoPath: 'device', small: { ref: 'phone' } }))).rejects.toMatchObject({ code: 'pip_unavailable' });
        await start({ source: 'android', youtubeVia: 'device', video: 'phone' });
        await expect(s.applyPicture({ small: B })).rejects.toMatchObject({ code: 'pip_unavailable' });
        await s.stop(s.current()!.id, 'user:starter');
      });

      it('capability first: a box that cannot carry two pictures refuses small phone and answers no ingest.picture, no passphrase on surau-in', async () => {
        const { s, start, patches, h } = await pipRig({ probe: async () => ({ ok: false, reason: 'encoder' }) });
        void h;
        await expect(start(android({ small: { ref: 'phone' } }))).rejects.toMatchObject({ status: 409, code: 'pip_unavailable' });
        const started = await start(android());
        expect(started.ingest.picture).toBeUndefined();
        await expect(s.applyPicture({ small: 'phone' })).rejects.toMatchObject({ code: 'pip_unavailable' });
        expect(JSON.stringify(s.status('dev-ipad'))).not.toContain('phoneSrt');
        expect(surauIn(patches)).toEqual([]);
        await s.stop(s.current()!.id, 'user:starter');
        expect(surauIn(patches)).toEqual([]);
      });
    });

    it('Task 14: a small picture added to a phone live that began with one picture: one planned move of the phone to surau-in, then the chain and the join', async () => {
      const { s, start, clocks, ready, combiners, bytes, h } = await pipRig();
      const spy = spyApi(s as never);
      const started = await start({ video: 'phone' });
      // one picture: the phone publishes straight to the output
      expect(started.ingest.path).toBe('surau');
      expect(() => s.publisherFor('dev-ipad', 'picture')).toThrow();
      ready.add('surau');
      await s.applyPicture({ small: B });
      expect(clocks()).toHaveLength(0);
      expect(s.kioskSmallPath()).toBe('surau-cam2');
      // the phone now publishes to the Box's input path and the old publisher is let go
      expect(s.publisherFor('dev-ipad').path).toBe('surau-in');
      expect(spy.kicked.length).toBeGreaterThan(0);
      expect(spy.added.filter((u) => u.user.startsWith('mix-')).at(-1)!.permissions).toEqual(expect.arrayContaining([{ action: 'publish', path: 'surau' }, { action: 'publish', path: 'surau-pip' }]));
      expect(s.status().picture).toMatchObject({ main: { ref: 'phone' }, small: { ref: B } });
      // the phone comes back on the new path: the join reads the finished picture
      ready.add('surau-in');
      bytes.set('surau-in', 500_000);
      h.clock.t += 3_000;
      await s.tick();
      h.clock.t += 3_000;
      await s.tick();
      expect(combiners.at(-1)).toMatchObject({ unit: 'ingest' });
      expect(combiners.at(-1)).not.toHaveProperty('picturePath');
      await s.stop(s.current()!.id, 'user:starter');
    });

    it('Task 14: a phone live of an Android phone, or a box that cannot, still refuses a small picture added later', async () => {
      const { s, start } = await pipRig();
      await start({ source: 'android', youtubeVia: 'device', video: 'phone' });
      await expect(s.applyPicture({ small: B })).rejects.toMatchObject({ code: 'pip_unavailable' });
      await s.stop(s.current()!.id, 'user:starter');
      const off = await pipRig({ probe: async () => ({ ok: false, reason: 'encoder' }) });
      await off.start({ video: 'phone' });
      await expect(off.s.applyPicture({ small: B })).rejects.toMatchObject({ code: 'pip_unavailable' });
      await off.s.stop(off.s.current()!.id, 'user:starter');
    });

    it('the combiner login may read both pictures and publish the finished one only when two pictures are on', async () => {
      const { h, s, start } = await pipRig();
      const users = (): Array<{ user: string; permissions: Array<{ action: string; path: string }> }> => [];
      void h;
      const added: Array<{ user: string; permissions: Array<{ action: string; path: string }> }> = [];
      const api = (s as unknown as { d: { runtime: { api: { authUserAdd: (u: unknown) => Promise<void> } } } }).d.runtime.api;
      api.authUserAdd = async (u) => void added.push(u as never);
      void users;
      await start({ sourceId: A, small: { ref: B } });
      const mix = added.filter((u) => u.user.startsWith('mix-')).at(-1)!;
      expect(mix.permissions).toEqual(expect.arrayContaining([{ action: 'read', path: 'surau-cam2' }, { action: 'read', path: 'surau-pip' }, { action: 'publish', path: 'surau-pip' }]));
      await s.stop(s.current()!.id, 'user:starter');
      added.length = 0;
      await start({ sourceId: A });
      expect(added.filter((u) => u.user.startsWith('mix-')).at(-1)!.permissions.map((p) => p.path)).not.toContain('surau-pip');
      await s.stop(s.current()!.id, 'user:starter');
    });

    it('a start with a small picture on a box that cannot answers pip_unavailable before the live claims the box', async () => {
      for (const reason of ['android', 'encoder'] as const) {
        const { s, start, chains } = await pipRig({ probe: async () => ({ ok: false, reason }) });
        await expect(start({ small: { ref: B } })).rejects.toMatchObject({ status: 409, code: 'pip_unavailable' });
        expect(s.current()).toBeNull();
        expect(chains).toEqual([]);
        await start();
        expect(s.status().picture).toMatchObject({ canPip: false, pipReason: reason, small: null });
        await s.stop(s.current()!.id, 'user:starter');
      }
    });

    it('a box whose trial has not answered yet offers nothing, and a trial never starts beside a live', async () => {
      let asked = 0;
      const { s, start } = await pipRig({ probe: async () => (asked++, { ok: true }), extra: {} });
      expect(asked).toBe(1);
      const slow = await pipRig({ probe: () => new Promise(() => undefined) });
      await expect(slow.start({ small: { ref: B } })).rejects.toMatchObject({ code: 'pip_unavailable' });
      expect(slow.s.pipOffered()).toBe(false);
      await start();
      s.status();
      expect(asked).toBe(1);
      await s.stop(s.current()!.id, 'user:starter');
    });

    it('small equal to main answers picture_same; an unknown or hidden source and the phone are refused; nothing is started', async () => {
      const { s, start, chains, cam2 } = await pipRig({ lookup: { ...three, [PUSH]: { ...three[PUSH], enabled: false } } });
      await expect(start({ sourceId: A, small: { ref: A } })).rejects.toMatchObject({ status: 409, code: 'picture_same' });
      await expect(start({ small: { ref: 'external' } })).rejects.toMatchObject({ code: 'picture_same' });
      await expect(start({ sourceId: A, small: { ref: 's99999999' } })).rejects.toMatchObject({ status: 404, code: 'source_not_found' });
      await expect(start({ sourceId: A, small: { ref: PUSH } })).rejects.toMatchObject({ status: 409, code: 'camera_off' });
      // the phone's own picture as the small one needs a web phone (Task 14)
      await expect(start({ source: 'android', youtubeVia: 'device', video: 'external', videoPath: 'device', sourceId: A, small: { ref: 'phone' } })).rejects.toMatchObject({ code: 'pip_unavailable' });
      // an Android phone that pulls the camera itself has no picture the Box can join
      await expect(start({ source: 'android', youtubeVia: 'device', video: 'external', videoPath: 'device', sourceId: A, small: { ref: B } })).rejects.toMatchObject({ code: 'pip_unavailable' });
      expect(s.current()).toBeNull();
      expect(chains).toEqual([]);
      expect(cam2()).toEqual([]);
    });

    it('a chain that cannot start leaves a live with one picture and the warning, never a refused live', async () => {
      const { s, start, up, combiners } = await pipRig();
      const api = (s as unknown as { d: { runtime: { api: { pathsPatch: (n: string, p: unknown) => Promise<void> } } } }).d.runtime.api;
      const orig = api.pathsPatch;
      api.pathsPatch = async (n, p) => {
        if (n === 'surau-cam2') throw new Error('down');
        return orig(n, p as never);
      };
      await start({ sourceId: A, small: { ref: B } });
      await up();
      expect(s.status().warnings).toContain('pip_stepped_down');
      expect(s.status().picture!.small).toBeNull();
      expect(combiners.at(-1)).not.toHaveProperty('picturePath');
      await s.stop(s.current()!.id, 'user:starter');
    });

    it('b9 swap is state only: no process, the join is not relaunched, surau-cam and the sound plan are untouched, the TV is told swapped', async () => {
      const { s, start, up, chains, combiners, camPatches } = await pipRig();
      await start({ sourceId: A, small: { ref: B } });
      await up();
      const builtBefore = combiners.length;
      const camBefore = camPatches().length;
      const soundBefore = (s as unknown as { session: { soundSourceId: string; plan: unknown } }).session;
      const planBefore = JSON.stringify(soundBefore.plan);
      const key = s.kioskLive().small!.key;
      await s.applyPicture({ swap: true });
      expect(chains.flatMap((c) => c.calls)).toEqual([]);
      expect(s.kioskLive().small).toEqual({ key, corner: 'br', swapped: true, layout: 'corner', mainKind: 'camera', smallKind: 'camera' });
      expect(combiners).toHaveLength(builtBefore);
      expect(camPatches()).toHaveLength(camBefore);
      expect(soundBefore.soundSourceId).toBe(A);
      expect(JSON.stringify(soundBefore.plan)).toBe(planBefore);
      expect(s.status().picture).toMatchObject({ main: { ref: B }, small: { ref: A } });
      await s.stop(s.current()!.id, 'user:starter');
    });

    it('b9 show false, show true and a corner are state only (the TV is told); no picture change during a two-picture live relaunches the join or starts a process', async () => {
      const { s, start, up, chains, combiners } = await pipRig();
      await start({ sourceId: A, small: { ref: B } });
      await up();
      const built = combiners.length;
      await s.applyPicture({ show: false });
      expect(s.status().picture).toMatchObject({ show: false, small: { state: 'hidden' } });
      expect(s.kioskLive().pip).toBeUndefined();
      expect(s.kioskLive().small).toBeUndefined();
      expect(s.status().warnings).not.toContain('small_lost');
      await s.applyPicture({ show: true });
      expect(s.kioskLive().small).toMatchObject({ corner: 'br' });
      await s.applyPicture({ corner: 'bl' });
      expect(s.kioskLive().small).toMatchObject({ corner: 'bl' });
      await s.applyPicture({ small: PUSH });
      await s.applyPicture({ small: null });
      expect(s.kioskLive().small).toBeUndefined();
      await s.applyPicture({ small: B, corner: 'tr' });
      expect(chains.flatMap((c) => c.calls)).toEqual([]);
      expect(s.kioskLive().small).toMatchObject({ corner: 'tr', swapped: false });
      expect(s.status().picture).toMatchObject({ corner: 'tr', show: true, small: { ref: B } });
      expect(combiners).toHaveLength(built);
      await s.stop(s.current()!.id, 'user:starter');
    });

    it('b9 a small picture added to a live that began with one changes nothing of the join (no relaunch, no process); small null and back are state', async () => {
      const { s, start, up, chains, combiners, cam2 } = await pipRig();
      await start({ sourceId: A });
      await up();
      expect(combiners).toHaveLength(1);
      expect(combiners[0]).not.toHaveProperty('picturePath');
      await s.applyPicture({ small: B, corner: 'bl' });
      expect(chains.flatMap((c) => c.calls)).toEqual([]);
      expect(s.kioskLive().small).toMatchObject({ corner: 'bl', swapped: false });
      expect(cam2()).toHaveLength(1);
      expect(combiners).toHaveLength(1);
      await s.applyPicture({ small: null });
      expect(combiners).toHaveLength(1);
      expect(s.status().picture!.small).toBeNull();
      expect(s.kioskLive().pip).toBeUndefined();
      expect(s.kioskLive().small).toBeUndefined();
      expect(cam2().at(-1)).toEqual({ source: 'publisher' });
      await s.applyPicture({ small: B });
      expect(combiners).toHaveLength(1);
      expect(s.kioskLive().pip).toBe(true);
      expect(s.kioskLive().small).toBeDefined();
      await s.stop(s.current()!.id, 'user:starter');
    });

    it('the picture route rules: swap, show or corner with no chain are refused; small null with none is a plain success; a box that cannot says pip_unavailable', async () => {
      const { s, start } = await pipRig();
      await start({ sourceId: A });
      await expect(s.applyPicture({ swap: true })).rejects.toMatchObject({ status: 400, code: 'bad_request' });
      await expect(s.applyPicture({ corner: 'tl' })).rejects.toMatchObject({ code: 'bad_request' });
      await s.applyPicture({ small: null });
      await expect(s.applyPicture({ small: A })).rejects.toMatchObject({ code: 'picture_same' });
      await expect(s.applyPicture({ small: 's99999999' })).rejects.toMatchObject({ status: 404 });
      // Task 14: the phone as the small picture is allowed over a saved main picture
      await s.applyPicture({ small: 'phone' });
      await s.stop(s.current()!.id, 'user:starter');
      const no = await pipRig({ probe: async () => ({ ok: false, reason: 'encoder' }) });
      await no.start({ sourceId: A });
      await expect(no.s.applyPicture({ small: B })).rejects.toMatchObject({ status: 409, code: 'pip_unavailable' });
      await expect(no.s.applyPicture({ show: false })).rejects.toMatchObject({ code: 'pip_unavailable' });
      await no.s.stop(no.s.current()!.id, 'user:starter');
    });

    it('small lost: status small.state lost, warning small_lost, the live stays ready, no gap, the kiosk is unchanged except pip; back clears the warning', async () => {
      const { h, s, start, up, ready } = await pipRig();
      await start({ sourceId: A, small: { ref: B } });
      ready.add('surau-cam2');
      await up();
      // N1: phase, parts and headline say the small picture is lost; every older field stays as it was
      const old = (k: KioskLive): Omit<KioskLive, 'phase' | 'parts' | 'headline'> => { const { phase: _a, parts: _b, headline: _c, ...rest } = k; return rest; };
      const kiosk = old(s.kioskLive());
      expect(s.status().warnings).not.toContain('small_lost');
      // the small picture's own path has no frames: lost only after 3 s without them
      ready.delete('surau-cam2');
      h.clock.t += 1_000;
      await s.tick();
      expect(s.status().warnings).not.toContain('small_lost');
      h.clock.t += 3_000;
      await s.tick();
      const st = s.status();
      expect(st.picture!.small).toMatchObject({ ref: B, state: 'lost' });
      expect(st.warnings).toContain('small_lost');
      expect(st.session).not.toBeNull();
      expect(st.gapSeconds).toBe(0);
      expect(old(s.kioskLive())).toEqual(kiosk);
      expect(s.kioskLive()).toMatchObject({ phase: 'attention', headline: 'small_lost', parts: { small: { state: 'lost' } } });
      expect(s.kioskLive().live).toBe(true);
      ready.add('surau-cam2');
      h.clock.t += 1_000;
      await s.tick();
      expect(s.status().warnings).not.toContain('small_lost');
      expect(s.status().picture!.small).toMatchObject({ state: 'received' });
      await s.stop(s.current()!.id, 'user:starter');
    });

    for (const layout of ['corner', 'side'] as const) {
      it(`${layout}, swapped: the picture that shows small is lost: no waiting, the large one stays on air, small is told lost, and it returns`, async () => {
        const { h, s, start, up, ready, bytes } = await pipRig();
        await start({ sourceId: A, small: { ref: B } });
        await up();
        await s.applyPicture({ swap: true, layout });
        const since = s.kioskLive().since;
        // the first main picture (`surau-cam`, shown small now) goes, and the output with it
        ready.delete('surau-cam');
        ready.delete('surau');
        for (const step of [3_000, 3_000, 120_000]) {
          h.clock.t += step;
          await s.tick();
          const k = s.kioskLive();
          expect(k).toMatchObject({ live: true, since, pip: true, small: { swapped: true }, parts: { picture: { state: 'received' }, small: { state: 'lost' } } });
          expect(k.waiting).toBeUndefined();
          expect(s.status().picture).toMatchObject({ main: { ref: B, state: 'received' }, small: { ref: A, state: 'lost' } });
          expect(s.status().warnings).toContain('small_lost');
        }
        ready.add('surau-cam');
        ready.add('surau');
        bytes.set('surau-cam', 900_000);
        h.clock.t += 3_000;
        await s.tick();
        expect(s.kioskLive()).toMatchObject({ live: true, since, parts: { small: { state: 'received' } } });
        expect(s.status().warnings).not.toContain('small_lost');
        await s.stop(s.current()!.id, 'user:starter');
      });

      it(`${layout}, swapped: the picture that shows large is lost: no waiting card, main told lost, small received`, async () => {
        const { h, s, start, up, ready } = await pipRig();
        await start({ sourceId: A, small: { ref: B } });
        await up();
        await s.applyPicture({ swap: true, layout });
        const since = s.kioskLive().since;
        ready.delete('surau-cam2');
        h.clock.t += 1_000;
        await s.tick();
        h.clock.t += 3_000;
        await s.tick();
        expect(s.kioskLive()).toMatchObject({ live: true, since, parts: { picture: { state: 'lost' }, small: { state: 'received' } } });
        expect(s.kioskLive().waiting).toBeUndefined(); // the other picture is fine and shows alone
        expect(s.status().picture).toMatchObject({ main: { ref: B, state: 'lost' }, small: { ref: A, state: 'received' } });
        expect(s.status().warnings).not.toContain('small_lost');
        ready.add('surau-cam2');
        h.clock.t += 1_000;
        await s.tick();
        expect(s.kioskLive().waiting).toBeUndefined();
        expect(s.kioskLive()).toMatchObject({ since, parts: { picture: { state: 'received' } } });
        await s.stop(s.current()!.id, 'user:starter');
      });
    }

    it('swapped then hidden: the TV is told the large one stands alone; swapping while hidden changes which one shows', async () => {
      const { h, s, start, up, ready } = await pipRig();
      await start({ sourceId: A, small: { ref: B } });
      await up();
      await s.applyPicture({ show: false });
      expect(s.kioskLive().small).toBeUndefined();
      await s.applyPicture({ swap: true });
      expect(s.kioskLive()).toMatchObject({ live: true, small: { swapped: true, alone: true } });
      expect(s.kioskLive().pip).toBeUndefined();
      expect(s.kioskSmallPath()).toBe('surau-cam2');
      expect(s.status().picture).toMatchObject({ main: { ref: B, state: 'received' }, small: { ref: A, state: 'hidden' } });
      // loss of A (not drawn) is no loss
      ready.delete('surau-cam');
      ready.delete('surau');
      h.clock.t += 3_000;
      await s.tick();
      expect(s.kioskLive()).toMatchObject({ live: true, small: { alone: true }, parts: { picture: { state: 'received' } } });
      expect(s.kioskLive().waiting).toBeUndefined();
      expect(s.status().warnings).not.toContain('small_lost');
      ready.add('surau-cam');
      ready.add('surau');
      // loss of B (the one shown) is the loss of the picture
      ready.delete('surau-cam2');
      h.clock.t += 1_000;
      await s.tick();
      h.clock.t += 3_000;
      await s.tick();
      expect(s.kioskLive()).toMatchObject({ live: true, waiting: true, parts: { picture: { state: 'lost' } } });
      expect(s.status().picture!.main).toMatchObject({ ref: B, state: 'lost' });
      expect(s.status().warnings).not.toContain('small_lost');
      await s.applyPicture({ swap: true });
      expect(s.kioskLive().small).toBeUndefined();
      await s.stop(s.current()!.id, 'user:starter');
    });

    it('a phone live, swapped: both lost, the waiting card ends after the waiting time like any device live', async () => {
      const { h, s, start, ready, bytes } = await pipRig();
      await start({ video: 'phone', small: { ref: B } });
      await phoneUp({ h, s, ready, bytes });
      await s.applyPicture({ swap: true });
      for (const n of ['surau-in', 'surau', 'surau-cam2']) ready.delete(n);
      h.clock.t += 1_000;
      await s.tick();
      h.clock.t += 3_000;
      s.status('starter');
      await s.tick();
      expect(s.kioskLive()).toMatchObject({ live: true, waiting: true });
      h.clock.t += 70_000;
      s.status('starter');
      await s.tick();
      expect(s.kioskLive().live).toBe(false);
    });

    it('a phone live, swapped, the phone gone and nobody asking: it still ends as a forgotten live does', async () => {
      const { h, s, start, ready, bytes } = await pipRig();
      await start({ video: 'phone', small: { ref: B } });
      await phoneUp({ h, s, ready, bytes });
      await s.applyPicture({ swap: true });
      ready.delete('surau-in');
      ready.delete('surau');
      h.clock.t += 1_000;
      await s.tick();
      expect(s.kioskLive()).toMatchObject({ live: true, small: { swapped: true } });
      h.clock.t += 100_000;
      await s.tick();
      expect(s.current()).toBeNull();
    });

    it('main lost in two-picture mode behaves as in a one-picture live: one since, the waiting card', async () => {
      const { h, s, start, up, ready } = await pipRig();
      await start({ sourceId: A, small: { ref: B } });
      await up();
      const since = s.kioskLive().since;
      expect(since).not.toBeNull();
      ready.delete('surau-cam');
      ready.delete('surau');
      h.clock.t += 3_000;
      await s.tick();
      expect(s.kioskLive()).toMatchObject({ live: true, waiting: true, since, pip: true });
      expect(s.status().picture!.main.state).toBe('lost');
      ready.add('surau-cam');
      ready.add('surau');
      h.clock.t += 3_000;
      await s.tick();
      expect(s.kioskLive().since).toBe(since);
      await s.stop(s.current()!.id, 'user:starter');
    });

    it('stop, an orphan end and a shutdown all end the frame clock (when framing runs one) and free surau-cam2', async () => {
      for (const reason of ['stopped', 'controller_lost', 'shutdown']) {
        const { s, start, chains, cam2 } = await pipRig({ framing: { decision: () => ({ available: true, reason: null }), model: () => 'M:/box/models/yolox_nano.onnx' } });
        await start({ sourceId: A, small: { ref: B } });
        await s.stop(s.current()!.id, 'system', reason);
        expect(chains[0]!.calls.filter((c) => c === 'stop')).toHaveLength(1);
        expect(cam2().at(-1)).toEqual({ source: 'publisher' });
        expect(s.sourcesInUse()).toEqual([]);
      }
    });

    it('a start that fails after the chain began ends the chain too', async () => {
      const { s, start, chains, cam2 } = await pipRig({ framing: { decision: () => ({ available: true, reason: null }), model: () => 'M:/box/models/yolox_nano.onnx' } });
      const orig = (s as unknown as { startRelay: (...a: unknown[]) => void }).startRelay;
      (s as unknown as { startRelay: () => void }).startRelay = () => {
        throw new Error('boom');
      };
      await expect(start({ sourceId: A, small: { ref: B } })).rejects.toThrow();
      await new Promise((r) => setTimeout(r, 20));
      expect(s.current()).toBeNull();
      expect(chains[0]!.calls).toContain('stop');
      expect(cam2().at(-1)).toEqual({ source: 'publisher' });
      void orig;
    });

    it('deleting the small source during the live is refused (sourcesInUse), and it is free again once the small picture is gone', async () => {
      const { s, start } = await pipRig();
      await start({ sourceId: A, small: { ref: B } });
      expect(s.sourcesInUse().sort()).toEqual([A, B]);
      await s.applyPicture({ small: null });
      expect(s.sourcesInUse()).toEqual([A]);
      await s.applyPicture({ small: B });
      await s.applyPicture({ swap: true });
      expect(s.sourcesInUse().sort()).toEqual([A, B]);
      await s.stop(s.current()!.id, 'user:starter');
    });

    it('setMain in a two-picture live: the small source is picture_same, the phone is not offered, another source changes the main slot', async () => {
      const { s, start, up, camPatches, cam2 } = await pipRig();
      await start({ sourceId: A, small: { ref: B } });
      await up();
      await expect(s.setMain(B)).rejects.toMatchObject({ status: 409, code: 'picture_same' });
      await expect(s.setMain('phone')).rejects.toMatchObject({ code: 'pip_unavailable' });
      await s.setMain(PUSH);
      expect(camPatches().at(-1)).toMatchObject({ source: 'rtsp://10.168.1.63:554/c' });
      expect(s.status().picture!.main.ref).toBe(PUSH);
      // after a swap the main picture is on surau-cam2: the camera path (and its sound) is not touched
      await s.applyPicture({ swap: true });
      const camBefore = camPatches().length;
      expect(s.status().picture).toMatchObject({ main: { ref: B }, small: { ref: PUSH } });
      await s.setMain(A);
      expect(camPatches()).toHaveLength(camBefore);
      expect(cam2().at(-1)).toMatchObject({ source: 'rtsp://10.168.1.61:554/a' });
      expect(s.status().picture).toMatchObject({ main: { ref: A }, small: { ref: PUSH } });
      await s.stop(s.current()!.id, 'user:starter');
    });

    it('a small picture that never had a frame gets 10 s before it is told as lost; after a frame, 3 s', async () => {
      const { h, s, start, ready, bytes } = await pipRig();
      await start({ sourceId: A, small: { ref: B } });
      ready.add('surau-cam');
      ready.add('surau');
      bytes.set('surau-cam', 500_000);
      const after = async (ms: number) => {
        h.clock.t += ms;
        await s.tick();
        return s.status().warnings ?? [];
      };
      await after(1_000);
      expect(await after(5_000)).not.toContain('small_lost');
      expect(await after(5_000)).toContain('small_lost');
      ready.add('surau-cam2');
      expect(await after(1_000)).not.toContain('small_lost');
      ready.delete('surau-cam2');
      await after(1_000);
      expect(await after(3_000)).toContain('small_lost');
      // another picture starts its own 10 s
      await s.applyPicture({ small: PUSH });
      expect(await after(4_000)).not.toContain('small_lost');
      await s.stop(s.current()!.id, 'user:starter');
    });

    it('C6: a small picture whose byte count does not move for 5 s is told as lost, and returns when bytes move', async () => {
      const { s, start, up, ready, bytes, h } = await pipRig();
      await start({ sourceId: A, small: { ref: B } });
      bytes.set('surau-cam2', 1_000);
      await up();
      const after = async (ms: number) => {
        h.clock.t += ms;
        await s.tick();
        return s.status().warnings ?? [];
      };
      // a still slide: one byte more every 2 s is not a stop
      for (let i = 1; i <= 6; i++) {
        bytes.set('surau-cam2', 1_000 + i);
        expect(await after(2_000)).not.toContain('small_lost');
      }
      // ready, but the count stands
      expect(await after(4_000)).not.toContain('small_lost');
      expect(await after(1_000)).toContain('small_lost');
      expect(ready.has('surau-cam2')).toBe(true);
      expect(s.status().picture!.small).toMatchObject({ ref: B, state: 'lost' });
      expect(s.kioskLive()).toMatchObject({ live: true, headline: 'small_lost', parts: { small: { state: 'lost' } } });
      // hidden: not judged
      await s.applyPicture({ show: false });
      expect(await after(10_000)).not.toContain('small_lost');
      await s.applyPicture({ show: true });
      bytes.set('surau-cam2', 2_000);
      expect(await after(1_000)).not.toContain('small_lost');
      expect(s.status().picture!.small).toMatchObject({ state: 'received' });
      await s.stop(s.current()!.id, 'user:starter');
    });

    it('during a live the phone does not become one of the two pictures on a box that can no longer show two', async () => {
      const { s, start, up } = await pipRig();
      await start({ sourceId: A, small: { ref: B } });
      await up();
      vi.spyOn(s as unknown as { canPipNow(): boolean }, 'canPipNow').mockReturnValue(false);
      await expect(s.applyPicture({ small: 'phone' })).rejects.toMatchObject({ code: 'pip_unavailable' });
      expect(s.status().picture!.small).toMatchObject({ ref: B });
      expect(s.current()).not.toBeNull();
      await s.applyPicture({ show: false });
      await s.stop(s.current()!.id, 'user:starter');
    });

    it('a frame clock that cannot start loses the framing only: the two pictures run', async () => {
      const { s, start, up, combiners } = await pipRig({ framing: { decision: () => ({ available: true, reason: null }), model: () => 'M:/box/models/yolox_nano.onnx' } });
      FakeChain.failStart = true;
      try {
        await start({ sourceId: A, small: { ref: B } });
        await up();
      } finally {
        FakeChain.failStart = false;
      }
      expect(s.status().picture!.small).toMatchObject({ ref: B });
      expect(s.status().warnings).not.toContain('pip_stepped_down');
      expect(combiners.at(-1)).not.toHaveProperty('picturePath');
      expect(s.kioskLive()).toMatchObject({ live: true, pip: true });
      await s.stop(s.current()!.id, 'user:starter');
    });

    it('b9 the frame clock failed for good: the framing is lost, the join reads the camera again, the small picture stays on the TV', async () => {
      const { h, s, start, up, chains, combiners } = await pipRig({ framing: { decision: () => ({ available: true, reason: null }), model: () => 'M:/box/models/yolox_nano.onnx' } });
      await start({ sourceId: A, small: { ref: B } });
      await up();
      expect(combiners.at(-1)).toHaveProperty('picturePath', 'surau-pip');
      expect(s.kioskLive().small).toBeDefined();
      chains[0]!.o.onFailed!();
      await settle();
      expect(chains[0]!.calls).toContain('stop');
      expect(combiners.at(-1)).not.toHaveProperty('picturePath');
      expect(s.status().warnings).not.toContain('pip_stepped_down');
      expect(s.status().picture!.small).toMatchObject({ ref: B });
      expect(s.kioskLive()).toMatchObject({ live: true, pip: true });
      expect(s.kioskLive().small).toBeDefined();
      h.clock.t += 3_000;
      await s.tick();
      expect(s.current()).not.toBeNull();
      await s.stop(s.current()!.id, 'user:starter');
    });

    it('an old app: the status poll, an audio change and the stop work on a two-picture live', async () => {
      const { s, start, up } = await pipRig();
      await start({ sourceId: A, small: { ref: B } });
      await up();
      expect(s.status('dev-ipad').session).not.toBeNull();
      const after = await s.changeAudio('dev-ipad', { audio: {} });
      expect(after.picture!.small).toMatchObject({ ref: B });
      await s.stop(s.current()!.id, 'user:starter');
      expect(s.status().session).toBeNull();
    });

    it('the record of the live keeps the small source, also when it is added later or taken away', async () => {
      const rows: Array<[string, unknown]> = [];
      const store = {
        begin: (r: { smallSourceId?: string }) => void rows.push(['begin', r.smallSourceId]),
        addBroadcast: () => undefined,
        appendGap: () => undefined,
        setOutputs: () => undefined,
        setSmallSource: (_id: string, v: string | null) => void rows.push(['small', v]),
        end: () => undefined,
        get: () => null,
        open: () => [],
      };
      const { s, start } = await pipRig({ extra: { store: store as never } });
      await start({ sourceId: A, small: { ref: B } });
      expect(rows).toContainEqual(['begin', B]);
      await s.applyPicture({ small: null });
      expect(rows.at(-1)).toEqual(['small', null]);
      await s.stop(s.current()!.id, 'user:starter');
    });

    it('a start body with a corner that is not one of the four is a bad request', () => {
      const body = { kuliahId: null, source: 'web', outputs: { kiosk: true, youtube: false }, youtubeVia: 'box', video: 'external' };
      expect(parseStartRequest({ ...body, small: { ref: B, corner: 'tr' } }).small).toEqual({ ref: B, corner: 'tr' });
      expect(() => parseStartRequest({ ...body, small: { ref: B, corner: 'zz' } })).toThrow(expect.objectContaining({ status: 400 }));
      expect(() => parseStartRequest({ ...body, small: { ref: B, corner: 7 } })).toThrow(expect.objectContaining({ status: 400 }));
    });


    it('side by side: the start takes layout, the TV is told the layout and what each player shows; a swap keeps the kinds with the players', async () => {
      const lookup = { ...three, [A]: { ...two[A]!, kind: 'laptop' as const }, [B]: { ...two[B]!, kind: 'ipCamera' as const } };
      const { s, start, up, chains } = await pipRig({ lookup });
      await start({ sourceId: A, small: { ref: B, corner: 'tr', layout: 'side' } });
      await up();
      const told = s.kioskLive().small!;
      expect(told).toMatchObject({ corner: 'tr', layout: 'side', mainKind: 'screen', smallKind: 'camera' });
      expect(s.status().picture).toMatchObject({ corner: 'tr', layout: 'side' });
      await s.applyPicture({ swap: true });
      // the main player still shows the laptop and the second one the camera: only their places changed
      expect(s.kioskLive().small).toMatchObject({ swapped: true, mainKind: 'screen', smallKind: 'camera', key: told.key });
      await s.applyPicture({ layout: 'corner' });
      expect(s.kioskLive().small).toMatchObject({ layout: 'corner', corner: 'tr' });
      expect(s.status().picture).toMatchObject({ layout: 'corner' });
      await s.applyPicture({ layout: 'side', corner: 'bl' });
      expect(s.kioskLive().small).toMatchObject({ layout: 'side', corner: 'bl' });
      // none of it touched a process
      expect(chains.flatMap((c) => c.calls)).toEqual([]);
      await s.stop(s.current()!.id, 'user:starter');
    });

    it('side by side switched on by the running live: small with layout in one call', async () => {
      const { s, start, up } = await pipRig();
      await start({ sourceId: A });
      await up();
      await s.applyPicture({ small: B, layout: 'side' });
      expect(s.kioskLive().small).toMatchObject({ layout: 'side', corner: 'br', mainKind: 'camera', smallKind: 'camera' });
      await s.stop(s.current()!.id, 'user:starter');
    });

    it('a start body takes small.layout corner or side and refuses another word', () => {
      const body = { kuliahId: null, source: 'web', outputs: { kiosk: true, youtube: false }, youtubeVia: 'box', video: 'external' };
      expect(parseStartRequest({ ...body, small: { ref: B, layout: 'side' } }).small).toEqual({ ref: B, layout: 'side' });
      expect(() => parseStartRequest({ ...body, small: { ref: B, layout: 'wide' } })).toThrow(expect.objectContaining({ status: 400 }));
    });

    describe('automatic framing of the preacher', () => {
      const yes = { decision: () => ({ available: true, reason: null }), model: () => 'M:/box/models/yolox_nano.onnx' };
      const no = (reason: string) => ({ decision: () => ({ available: false, reason }), model: () => 'M:/box/models/yolox_nano.onnx' });

      it('a one-picture live over a camera the Box pulls runs the chain with no corner and the model, and the join reads surau-pip', async () => {
        const { s, start, chains, combiners, up } = await pipRig({ framing: yes });
        await start({ sourceId: A });
        expect(chains).toHaveLength(1);
        expect(chains[0]!.started).toMatchObject({ mainPath: 'surau-cam', smallPath: null, framingModel: 'M:/box/models/yolox_nano.onnx' });
        await up();
        expect(combiners.at(-1)).toMatchObject({ picturePath: 'surau-pip' });
        expect(s.status().picture).toMatchObject({ small: null });
        await s.stop(s.current()!.id, 'user:starter');
        expect(chains[0]!.calls).toContain('stop');
      });

      it('b9: framing on AND a small picture: the frame clock runs with NO small, the join reads surau-pip, the TV is told the small picture; swap and hide touch no process', async () => {
        const { s, start, chains, combiners, up } = await pipRig({ framing: yes });
        await start({ sourceId: A, small: { ref: B, corner: 'tl' } });
        expect(chains).toHaveLength(1);
        expect(chains[0]!.started).toMatchObject({ mainPath: 'surau-cam', smallPath: null, framingModel: 'M:/box/models/yolox_nano.onnx' });
        await up();
        expect(combiners.at(-1)).toMatchObject({ picturePath: 'surau-pip' });
        expect(s.kioskLive().small).toEqual({ key: expect.stringContaining(B), corner: 'tl', swapped: false, layout: 'corner', mainKind: 'camera', smallKind: 'camera' });
        expect(s.kioskSmallPath()).toBe('surau-cam2');
        await s.applyPicture({ swap: true });
        await s.applyPicture({ show: false });
        // hidden: the TV is told of no small picture and cannot pull it either
        expect(s.kioskLive().small).toMatchObject({ swapped: true, alone: true });
        expect(s.kioskSmallPath()).toBe('surau-cam2');
        await s.applyPicture({ show: true });
        expect(s.kioskSmallPath()).not.toBeNull();
        await s.applyPicture({ corner: 'br' });
        expect(chains[0]!.calls).toEqual(['start']);
        expect(s.kioskLive().small).toMatchObject({ corner: 'br', swapped: true });
        await s.stop(s.current()!.id, 'user:starter');
        expect(chains[0]!.calls).toContain('stop');
      });

      it('b9: a small picture with no framing and a box that cannot show two pictures is refused as before (capability first)', async () => {
        const { s, start, chains } = await pipRig({ probe: async () => ({ ok: false, reason: 'encoder' }) });
        await expect(start({ sourceId: A, small: { ref: B } })).rejects.toMatchObject({ code: 'pip_unavailable' });
        expect(chains).toHaveLength(0);
        expect(s.kioskSmallPath()).toBeNull();
      });

      it('with the switch off, or a Box that cannot, the live stays a plain copy exactly as before (no chain)', async () => {
        const off = await pipRig({ framing: yes });
        off.s.setAutoFrame(false, 'user:admin');
        await off.start({ sourceId: A });
        expect(off.chains).toHaveLength(0);
        await off.up();
        expect(off.combiners.at(-1)).not.toHaveProperty('picturePath');
        await off.s.stop(off.s.current()!.id, 'user:starter');
        for (const f of [null, no('detector_missing'), no('android'), no('level')]) {
          const r = await pipRig({ framing: f });
          await r.start({ sourceId: A });
          expect(r.chains).toHaveLength(0);
          await r.s.stop(r.s.current()!.id, 'user:starter');
        }
      });

      it('a phone as the main picture is not cropped, and a two-picture live over a camera main carries the model too', async () => {
        const phone = await pipRig({ framing: yes });
        await phone.start({ video: 'phone' });
        expect(phone.chains).toHaveLength(0);
        await phone.s.stop(phone.s.current()!.id, 'user:starter');
        const two = await pipRig({ framing: yes });
        await two.start({ sourceId: A, small: { ref: B, corner: 'tl' } });
        // b9: the frame clock only crops the main camera, the small picture is never in it
        expect(two.chains[0]!.started).toMatchObject({ smallPath: null, framingModel: 'M:/box/models/yolox_nano.onnx' });
        expect(two.s.kioskSmallPath()).toBe('surau-cam2');
        await two.s.stop(two.s.current()!.id, 'user:starter');
      });

      it('a framed live of one picture whose chain cannot start leaves a plain live and no two-picture warning (gate fix M3)', async () => {
        const r = await pipRig({ framing: yes });
        r.chains.length = 0;
        const orig = r.s as unknown as { makePip: (...a: unknown[]) => unknown };
        const real = orig.makePip.bind(orig);
        orig.makePip = (...a: unknown[]) => {
          const p = real(...a) as { begin: () => Promise<void> };
          p.begin = () => Promise.reject(new Error('no chain'));
          return p;
        };
        await r.start({ sourceId: A });
        expect(r.s.status().session).not.toBeNull();
        // one picture only: the framing is lost, two pictures were never asked for, so none is said to have stepped down
        expect(r.s.status().warnings ?? []).not.toContain('pip_stepped_down');
        await r.s.stop(r.s.current()!.id, 'user:starter');
      });

      it('the switch: off until chosen where offered, grey with the reason elsewhere, 409 when set on a Box that cannot, remembered', async () => {
        const r = await pipRig({ framing: yes, autoFrame: false });
        // off until the admin turns it on (b9), wherever the Box offers it
        expect(r.s.autoFrameSwitch()).toEqual({ enabled: true, on: false, reason: null });
        expect(r.s.autoFrameOffered()).toBe(true);
        expect(r.s.setAutoFrame(true, 'user:admin')).toEqual({ enabled: true, on: true, reason: null });
        expect(r.s.setAutoFrame(false, 'user:admin')).toEqual({ enabled: true, on: false, reason: null });
        expect(r.s.autoFrameSwitch().on).toBe(false);
        const g = await pipRig({ framing: no('detector_slow') });
        expect(g.s.autoFrameSwitch()).toEqual({ enabled: false, on: false, reason: 'detector_slow' });
        expect(g.s.autoFrameOffered()).toBe(false);
        expect(() => g.s.setAutoFrame(true, 'user:admin')).toThrow(expect.objectContaining({ status: 409, code: 'auto_frame_unavailable' }));
        expect(() => r.s.setAutoFrame('yes' as never, 'user:admin')).toThrow(expect.objectContaining({ status: 400 }));
      });
    });

    describe('gate fixes: box live', () => {
      const yesF = { decision: () => ({ available: true, reason: null }), model: () => 'M:/box/models/yolox_nano.onnx' };
      const pubUsers = (spy: { added: Array<{ user: string; permissions: Array<{ path: string }> }> }) => spy.added.filter((u) => u.user.startsWith('pub-'));

      it('M1: a new main camera during a framed live tells the chain to read the new picture size', async () => {
        const { s, start, chains } = await pipRig({ framing: yesF });
        await start({ sourceId: A });
        expect(chains[0]!.started).toMatchObject({ framingModel: 'M:/box/models/yolox_nano.onnx' });
        await s.setMain(B);
        expect(chains[0]!.calls.filter((c) => c === 'reframe')).toHaveLength(1);
        // the same camera again changes nothing
        await s.setMain(B);
        expect(chains[0]!.calls.filter((c) => c === 'reframe')).toHaveLength(1);
        await s.stop(s.current()!.id, 'user:starter');
      });

      it('Q1: the media server refusing the phone move leaves the session and the live on the old path', async () => {
        const { s, start, chains } = await pipRig();
        await start({ video: 'phone' });
        const live = (s as unknown as { session: Record<string, unknown> }).session;
        const keys = ['combined', 'unit', 'publishPath', 'reportAudio', 'unitReady', 'unitEverReady', 'lastReadyAtMs'];
        const before = Object.fromEntries(keys.map((k) => [k, live[k]]));
        const api = (s as unknown as { d: { runtime: { api: { authUserAdd: (u: { user: string }) => Promise<void> } } } }).d.runtime.api;
        const orig = api.authUserAdd;
        api.authUserAdd = async (u) => {
          if (u.user.startsWith('pub-')) throw new Error('media server refused');
          return orig(u);
        };
        await expect(s.applyPicture({ small: B })).rejects.toBeTruthy();
        expect(Object.fromEntries(keys.map((k) => [k, live[k]]))).toEqual(before);
        expect(live.publishPath).toBe('surau');
        // the small picture made for it is let go again
        expect(chains.flatMap((c) => c.calls)).toEqual([]);
        expect(s.kioskSmallPath()).toBeNull();
        expect(s.status().picture!.small).toBeNull();
        expect(s.current()).not.toBeNull();
        await s.stop(s.current()!.id, 'user:starter');
      });

      it('Q3: a trial of two pictures that runs when a live starts is stopped and its answer dropped; none runs beside a live', async () => {
        const signals: AbortSignal[] = [];
        let calls = 0;
        const probe = ((_p: string, signal?: AbortSignal) => {
          calls++;
          return new Promise((resolve) => {
            if (signal !== undefined) signals.push(signal);
            signal?.addEventListener('abort', () => resolve({ ok: true }));
          });
        }) as never;
        const { s, start } = await pipRig({ probe });
        s.pipOffered();
        expect(calls).toBe(1);
        await start({ sourceId: A });
        expect(signals[0]!.aborted).toBe(true);
        await settle();
        // its answer was dropped (ok would have offered two pictures) and no new trial starts while the live runs
        expect(s.pipOffered()).toBe(false);
        expect(calls).toBe(1);
        await s.stop(s.current()!.id, 'user:starter');
      });

      it('M3 (b9): a frame clock that fails says nothing of two pictures, with or without a small picture; the small picture stays', async () => {
        const one = await pipRig({ framing: yesF });
        await one.start({ sourceId: A });
        await one.up();
        one.chains[0]!.o.onFailed!();
        await settle();
        expect(one.s.status().warnings ?? []).not.toContain('pip_stepped_down');
        expect(one.combiners.at(-1)).not.toHaveProperty('picturePath');
        await one.s.stop(one.s.current()!.id, 'user:starter');
        const two = await pipRig({ framing: yesF });
        await two.start({ sourceId: A, small: { ref: B } });
        await two.up();
        two.chains[0]!.o.onFailed!();
        await settle();
        expect(two.s.status().warnings ?? []).not.toContain('pip_stepped_down');
        expect(two.s.status().picture!.small).toMatchObject({ ref: B });
        expect(two.combiners.at(-1)).not.toHaveProperty('picturePath');
        await two.s.stop(two.s.current()!.id, 'user:starter');
      });

      it('M4: a chain that cannot start with the phone as the small picture clears the phone track and its right to publish on surau-in', async () => {
        const { s, start } = await pipRig();
        const spy = spyApi(s as never);
        const real = (s as unknown as { makePip: (...a: unknown[]) => unknown }).makePip.bind(s);
        (s as unknown as { makePip: (...a: unknown[]) => unknown }).makePip = (...a: unknown[]) => {
          const p = real(...a) as { begin: () => Promise<void> };
          p.begin = () => Promise.reject(new Error('no chain'));
          return p;
        };
        await start({ sourceId: A, small: { ref: 'phone' } });
        expect(pubUsers(spy)[0]!.permissions.map((p) => p.path)).toContain('surau-in');
        expect(s.status().picture!.phoneTrack).toBeUndefined();
        expect(pubUsers(spy).at(-1)!.permissions.map((p) => p.path)).toEqual(['surau-mic']);
        expect(s.status().warnings ?? []).toContain('pip_stepped_down');
        expect(() => s.publisherFor('dev-ipad', 'picture')).toThrow();
        await s.stop(s.current()!.id, 'user:starter');
      });

      it('M5 (b9): when the frame clock steps down surau-cam2 keeps pulling the small camera for the TV', async () => {
        const { s, start, up, chains, cam2 } = await pipRig({ framing: yesF });
        await start({ sourceId: A, small: { ref: B } });
        await up();
        expect(cam2().at(-1)).toMatchObject({ source: 'rtsp://10.168.1.62:554/b' });
        chains[0]!.o.onFailed!();
        await settle();
        expect(cam2().at(-1)).toMatchObject({ source: 'rtsp://10.168.1.62:554/b' });
        expect(s.kioskSmallPath()).toBe('surau-cam2');
        await s.stop(s.current()!.id, 'user:starter');
      });

      it('Q5: a next-live picture or small picture whose source was deleted is dropped and the cleanup is kept', async () => {
        const dict: Record<string, { name: string; url: string }> = { ...three };
        const { s } = await pipRig({ lookup: dict });
        s.setNextLive({ picture: B, small: PUSH }, 'user:admin', undefined);
        expect(s.nextLive()).toMatchObject({ picture: B, small: PUSH });
        delete dict[B];
        const next = s.nextLive();
        expect(next.picture).toBe('phone');
        expect(next.small).toBe(PUSH);
        // kept: the store itself forgot it
        expect((s as unknown as { nextStore: { get(): Record<string, unknown> } }).nextStore.get()).not.toHaveProperty('picture');
        delete dict[PUSH];
        expect(s.nextLive().small).toBeNull();
        expect((s as unknown as { nextStore: { get(): Record<string, unknown> } }).nextStore.get()).not.toHaveProperty('small');
      });

      it('S7: the switch of the automatic framing is written to the change log with who changed it', async () => {
        const r = await pipRig({ framing: yesF, autoFrame: false });
        r.s.setAutoFrame(false, 'user:admin');
        const row = r.h.app.surau.db.prepare("SELECT actor, before_json, after_json FROM change_log WHERE entity = 'autoFrame' ORDER BY id DESC LIMIT 1").get() as { actor: string; before_json: string | null; after_json: string };
        expect(row.actor).toBe('user:admin');
        expect(JSON.parse(row.after_json)).toEqual({ on: false });
        expect(JSON.parse(row.before_json!)).toEqual({ on: null });
      });
    });

    it('with no chain on the box nothing changes: the permissions, the status and the picture route are as before', async () => {
      const { s, start } = await rig(fakeLookup(three));
      await start({ sourceId: A });
      expect(s.status().picture).toMatchObject({ small: null, canPip: false, show: false });
      expect(s.pipOffered()).toBe(false);
      await expect(s.applyPicture({ small: B })).rejects.toMatchObject({ code: 'pip_unavailable' });
      await s.applyPicture({ main: B });
      expect(s.status().picture!.main.ref).toBe(B);
      await s.stop(s.current()!.id, 'user:starter');
    });
  });

  describe('B3-D: the camera extras at live start follow the main source', () => {
    const on = { enabled: true, applyOnLive: true, wakeOnLive: true };
    const hook = () => {
      const calls: string[] = [];
      return { calls, extra: { onExternalCameraLive: (id: string) => void calls.push(id) } as Partial<ConstructorParameters<typeof LiveSessions>[0]> };
    };

    it('a second saved camera as the main picture gets its extras, named by its own id', async () => {
      const { calls, extra } = hook();
      const { s, start } = await rig(fakeLookup({ ...two, [B]: { ...two[B], control: on } }), extra);
      await start({ sourceId: B });
      expect(calls).toEqual([B]);
      await s.stop(s.current()!.id, 'user:starter');
    });

    it('a saved camera whose control is off gets nothing; the old camera is called as before', async () => {
      const { calls, extra } = hook();
      const { s, start } = await rig(fakeLookup({ ...two, [A]: { ...two[A], control: { enabled: false, applyOnLive: true, wakeOnLive: true } } }), extra);
      await start({ sourceId: A });
      expect(calls).toEqual([]);
      await s.stop(s.current()!.id, 'user:starter');
      await start();
      expect(calls).toEqual(['external']);
      await s.stop(s.current()!.id, 'user:starter');
    });

    it('a source pushed to the Box (RTMP) gets nothing', async () => {
      const { calls, extra } = hook();
      const store = { get: (id: string) => (id === PUSH ? { id: PUSH, name: 'Laptop imam', mode: 'push', type: 'rtmp', kind: 'laptop', slot: 3, key: 'k'.repeat(24), enabled: true, lastTest: null } : null) } as unknown as SourceStore;
      const { s, start } = await rig(sourceLookup(store, () => ({ user: 'box', pass: BOX_PASS })), extra);
      await start({ sourceId: PUSH });
      expect(calls).toEqual([]);
      await s.stop(s.current()!.id, 'user:starter');
    });

    it('extras that throw do not stop the start', async () => {
      const { s, start } = await rig(fakeLookup({ ...two, [B]: { ...two[B], control: on } }), {
        onExternalCameraLive: () => {
          throw new Error('camera down');
        },
      });
      const res = await start({ sourceId: B });
      expect(res.session.id).toBeTruthy();
      expect(s.current()).not.toBeNull();
      await s.stop(s.current()!.id, 'user:starter');
    });
  });
});
