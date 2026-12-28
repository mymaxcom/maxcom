import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LIVE_ERROR_CODES } from '@surau/core';
import { createNextLiveStore } from '../src/live/nextLiveStore.ts';
import { getSettings } from '../src/settingsStore.ts';
import { loginAs } from './authHelpers.ts';
import { changeLogText, startBody, startLiveHarness } from './support/liveHarness.ts';
import type { LiveHarness } from './support/liveHarness.ts';

const harnesses: LiveHarness[] = [];
afterEach(async () => {
  vi.restoreAllMocks();
  for (const h of harnesses.splice(0)) await h.close();
});

async function make(o: Parameters<typeof startLiveHarness>[0] = {}): Promise<LiveHarness> {
  const h = await startLiveHarness({ live: { monitorMs: 3_600_000 }, ...o });
  harnesses.push(h);
  return h;
}

const call = (h: LiveHarness, method: 'GET' | 'PUT' | 'POST', url: string, headers: Record<string, string>, payload?: unknown) =>
  h.app.inject({ method, url, headers, ...(payload !== undefined ? { payload: payload as object } : {}), remoteAddress: '10.168.1.40' });

describe('N1: phase, parts and headline in the status', () => {
  it('with no live the phase is ready and the parts describe the next live', async () => {
    const h = await make();
    const u = await loginAs(h.app, 'live');
    const st = (await call(h, 'GET', '/api/live/status', u.headers)).json();
    expect(st.phase).toBe('ready');
    expect(st.headline).toBeNull();
    expect(st.parts.picture).toEqual({ state: 'ready', name: 'Telefon' });
    expect(st.parts.sound.state).toBe('none');
    expect(st.parts.tv.state).toBe('ready');
    expect(st.parts.recording.state).toBe('ready'); // the recording setting is on by default
    expect(st.parts.small).toBeUndefined();
    // the old fields are all still there
    expect(st).toMatchObject({ session: null, warnings: [], nextLiveOn: true });
  });

  it('a started live is starting until the picture comes, then live; the kiosk view carries the same phase', async () => {
    const h = await make();
    const u = await loginAs(h.app, 'live');
    const sessions = h.app.liveSessions!;
    await call(h, 'POST', '/api/live/start', u.headers, startBody(h));
    expect(sessions.status().phase).toBe('starting');
    expect(sessions.kioskLive().phase).toBe('starting');
    h.fake.setReady(true, { sourceType: 'srtConn', sourceId: 'c1', bytesReceived: 10 });
    h.clock.t += 1_000;
    await sessions.tick();
    const st = sessions.status();
    expect(st.phase).toBe('live');
    expect(st.parts!.picture.state).toBe('received');
    expect(st.parts!.tv.state).toBe('showing');
    expect(st.headline).toBeNull();
    expect(sessions.kioskLive()).toMatchObject({ live: true, phase: 'live', headline: null, parts: { picture: { state: 'received' } } });
  });

  it('a lost picture is attention with the headline, the TV is told it is waiting', async () => {
    const h = await make();
    const u = await loginAs(h.app, 'live');
    const sessions = h.app.liveSessions!;
    await call(h, 'POST', '/api/live/start', u.headers, startBody(h));
    h.fake.setReady(true, { sourceType: 'srtConn', sourceId: 'c1', bytesReceived: 10 });
    h.clock.t += 1_000;
    await sessions.tick();
    h.fake.setReady(false);
    h.clock.t += 13_000;
    await sessions.tick();
    const st = sessions.status();
    expect(st.warnings).toEqual(['no_video_from_device']);
    expect(st.phase).toBe('attention');
    expect(st.headline).toBe('no_video_from_device');
    expect(st.parts!.picture.state).toBe('lost');
    expect(st.parts!.tv.state).toBe('waiting');
    expect(sessions.kioskLive()).toMatchObject({ phase: 'attention', waiting: true, parts: { picture: { state: 'lost' }, tv: { state: 'waiting' } } });
  });

  it('after a stop the phase is ended for 8 s, then ready; the stop publishes both changes to the TV', async () => {
    const h = await make();
    const u = await loginAs(h.app, 'live');
    const sessions = h.app.liveSessions!;
    const seen: string[] = [];
    const orig = sessions.publishKiosk.bind(sessions);
    vi.spyOn(sessions, 'publishKiosk').mockImplementation(() => {
      orig();
      seen.push(sessions.kioskLive().phase ?? '?');
    });
    const r = await call(h, 'POST', '/api/live/start', u.headers, startBody(h));
    await call(h, 'POST', '/api/live/stop', u.headers, { sessionId: r.json().session.id });
    // the HTTP stop answers before the clean-up: `ending` until it is done, then `ended`
    expect(['ending', 'ended']).toContain(sessions.status().phase);
    for (let i = 0; i < 200 && sessions.status().phase === 'ending'; i++) await new Promise((x) => setTimeout(x, 10));
    expect(sessions.status().phase).toBe('ended');
    expect(sessions.kioskLive().phase).toBe('ended');
    h.clock.t += 7_000;
    expect(sessions.status().phase).toBe('ended');
    h.clock.t += 2_000;
    expect(sessions.status().phase).toBe('ready');
    expect(seen).toContain('ended');
  });

  it('no secret, address or key is in the parts', async () => {
    const h = await make();
    const u = await loginAs(h.app, 'live');
    const r = await call(h, 'POST', '/api/live/start', u.headers, startBody(h));
    const st = await call(h, 'GET', '/api/live/status', u.headers);
    const k = JSON.stringify(h.app.liveSessions!.kioskLive());
    const pass = r.json().ingest.srt.passphrase as string;
    for (const text of [st.body, k]) {
      expect(text).not.toContain(pass);
      expect(text).not.toContain(h.fake.pass);
    }
  });
});

describe('N1: the choices for the next live are kept on the Box', () => {
  it('GET gives the defaults; PUT keeps a choice for every admin and every reader, in the status too', async () => {
    const h = await make();
    const a = await loginAs(h.app, 'live');
    const b = await loginAs(h.app, 'admin');
    const first = await call(h, 'GET', '/api/live/next', a.headers);
    expect(first.statusCode).toBe(200);
    expect(first.json()).toEqual({ picture: 'phone', sound: null, tv: true, youtube: true, recording: true, small: null, corner: 'br', layout: 'corner' });
    const put = await call(h, 'PUT', '/api/live/next', a.headers, { tv: false, sound: 'boxInput', recording: false });
    expect(put.statusCode).toBe(200);
    expect(put.json()).toEqual({ picture: 'phone', sound: 'boxInput', tv: false, youtube: true, recording: false, small: null, corner: 'br', layout: 'corner' });
    const other = await call(h, 'GET', '/api/live/next', b.headers);
    expect(other.json()).toEqual(put.json());
    const st = (await call(h, 'GET', '/api/live/status', b.headers)).json();
    expect(st.nextLive).toEqual(put.json());
    expect(st.parts.tv.state).toBe('off');
    expect(st.parts.recording.state).toBe('off');
    expect(st.parts.sound).toEqual({ state: 'none', name: expect.any(String) });
  });

  it('keeps the layout beside the corner, in the status and across a restart; an old saved file reads as corner', async () => {
    const h = await make();
    const a = await loginAs(h.app, 'live');
    expect((await call(h, 'PUT', '/api/live/next', a.headers, { layout: 'side', corner: 'tl' })).json()).toMatchObject({ layout: 'side', corner: 'tl' });
    expect((await call(h, 'GET', '/api/live/status', a.headers)).json().nextLive).toMatchObject({ layout: 'side', corner: 'tl' });
    const file = join(h.dataDir, 'state', 'live-next.json');
    expect(readFileSync(file, 'utf8')).toContain('"layout":"side"');
    // an older app changes the corner only: the layout stays
    expect((await call(h, 'PUT', '/api/live/next', a.headers, { corner: 'br' })).json()).toMatchObject({ layout: 'side', corner: 'br' });
    expect((await call(h, 'PUT', '/api/live/next', a.headers, { layout: 'wide' })).json().code).toBe('bad_request');
    expect(createNextLiveStore(h.dataDir).get()).toMatchObject({ layout: 'side', corner: 'br' });
    writeFileSync(file, JSON.stringify({ version: 1, corner: 'tl' }));
    expect(createNextLiveStore(h.dataDir).get()).toEqual({ corner: 'tl' });
    writeFileSync(file, JSON.stringify({ version: 1, corner: 'tl', layout: 'sideways' }));
    expect(createNextLiveStore(h.dataDir).get()).toEqual({ corner: 'tl' });
  });

  it('keeps the small picture and its corner for every admin, validates them like the start body, and survives a restart file', async () => {
    const h = await make();
    const a = await loginAs(h.app, 'live');
    const admin = await loginAs(h.app, 'admin');
    const src = (await call(h, 'POST', '/api/live/sources', admin.headers, { name: 'Kamera Mimbar', kind: 'ipCamera', type: 'rtsp', url: 'rtsp://viewer:lihat123@10.168.1.20:554/main' })).json();
    const put = await call(h, 'PUT', '/api/live/next', a.headers, { picture: src.id, small: 'phone', corner: 'tl' });
    expect(put.statusCode).toBe(200);
    expect(put.json()).toMatchObject({ picture: src.id, small: 'phone', corner: 'tl' });
    expect((await call(h, 'GET', '/api/live/next', admin.headers)).json()).toMatchObject({ picture: src.id, small: 'phone', corner: 'tl' });
    expect((await call(h, 'GET', '/api/live/status', admin.headers)).json().nextLive).toMatchObject({ small: 'phone', corner: 'tl' });
    const file = readFileSync(join(h.dataDir, 'state', 'live-next.json'), 'utf8');
    expect(file).toContain('"small":"phone"');
    expect(file).toContain('"corner":"tl"');
    // null clears the small picture, the corner stays
    expect((await call(h, 'PUT', '/api/live/next', a.headers, { small: null })).json()).toMatchObject({ small: null, corner: 'tl' });
    // refusals: shape 400, unknown saved source 404, the same picture twice 409
    expect((await call(h, 'PUT', '/api/live/next', a.headers, { corner: 'middle' })).json().code).toBe('bad_request');
    expect((await call(h, 'PUT', '/api/live/next', a.headers, { small: 'x y' })).json().code).toBe('bad_request');
    const gone = await call(h, 'PUT', '/api/live/next', a.headers, { small: 'sabcd1234' });
    expect(gone.statusCode).toBe(404);
    expect(gone.json().code).toBe('source_not_found');
    const same = await call(h, 'PUT', '/api/live/next', a.headers, { small: src.id });
    expect(same.statusCode).toBe(409);
    expect(same.json().code).toBe('picture_same');
    expect((await call(h, 'GET', '/api/live/next', a.headers)).json()).toMatchObject({ picture: src.id, small: null });
  });

  it('the YouTube choice is the surau next-live setting, both ways', async () => {
    const h = await make();
    const a = await loginAs(h.app, 'live');
    await call(h, 'PUT', '/api/live/next', a.headers, { youtube: false });
    expect(getSettings(h.app.surau.db, 'sdm').liveYoutube.nextLiveOn).toBe(false);
    await call(h, 'PUT', '/api/live/youtube/next-live', a.headers, { on: true });
    expect((await call(h, 'GET', '/api/live/next', a.headers)).json().youtube).toBe(true);
  });

  it('refuses a bad body, an unknown source, and a caller without live:control', async () => {
    const h = await make();
    const a = await loginAs(h.app, 'live');
    expect((await call(h, 'PUT', '/api/live/next', a.headers, { colour: 'red' })).statusCode).toBe(400);
    expect((await call(h, 'PUT', '/api/live/next', a.headers, {})).json().code).toBe('bad_request');
    const gone = await call(h, 'PUT', '/api/live/next', a.headers, { picture: 'sabcd1234' });
    expect(gone.statusCode).toBe(404);
    expect(gone.json().code).toBe('source_not_found');
    const none = await loginAs(h.app, 'ajk');
    expect((await call(h, 'GET', '/api/live/next', none.headers)).statusCode).toBe(403);
    expect((await call(h, 'PUT', '/api/live/next', none.headers, { tv: false })).statusCode).toBe(403);
    expect((await call(h, 'GET', '/api/live/next', {})).statusCode).toBe(401);
  });

  it('is written to the change log by name and survives a restart of the Box', async () => {
    const h = await make();
    const a = await loginAs(h.app, 'live');
    await call(h, 'PUT', '/api/live/next', a.headers, { tv: false });
    expect(changeLogText(h.app)).toContain('liveNext');
    expect(readFileSync(join(h.dataDir, 'state', 'live-next.json'), 'utf8')).toContain('"tv":false');
  });
});

describe('N1: the "ended" timer does not outlive the Box', () => {
  const timerOf = (sessions: unknown): unknown => (sessions as { endedTimer: unknown }).endedTimer;

  it('a stop leaves the timer that tells the TV the phase is ready again; a shutdown clears it, also the one its own stop made', async () => {
    const h = await make();
    const u = await loginAs(h.app, 'live');
    const sessions = h.app.liveSessions!;
    const r = await call(h, 'POST', '/api/live/start', u.headers, startBody(h));
    await call(h, 'POST', '/api/live/stop', u.headers, { sessionId: r.json().session.id });
    for (let i = 0; i < 200 && sessions.status().phase === 'ending'; i++) await new Promise((x) => setTimeout(x, 10));
    expect(timerOf(sessions)).not.toBeNull();
    await sessions.shutdown();
    expect(timerOf(sessions)).toBeNull();

    // a live still open at shutdown: its stop makes the timer, and the shutdown clears it again
    const h2 = await make();
    const u2 = await loginAs(h2.app, 'live');
    const s2 = h2.app.liveSessions!;
    await call(h2, 'POST', '/api/live/start', u2.headers, startBody(h2));
    await s2.shutdown();
    expect(timerOf(s2)).toBeNull();
  });

  it('a timer that fires after the database was closed throws nothing', async () => {
    const h = await make();
    const sessions = h.app.liveSessions!;
    await h.app.close();
    expect(() => sessions.publishKiosk()).not.toThrow();
  });
});

describe('N1: refusals carry a code', () => {
  const dir = join(import.meta.dirname, '..', 'src', 'live');
  const files = readdirSync(dir).filter((f) => f.endsWith('.ts'));

  it('every code a live LiveError throws is in the core table with the same status', () => {
    const seen = new Map<string, Set<number>>();
    for (const f of files) {
      const text = readFileSync(join(dir, f), 'utf8');
      for (const m of text.matchAll(/new LiveError\((\d+),\s*'([a-z_0-9]+)'/g)) {
        if (!seen.has(m[2]!)) seen.set(m[2]!, new Set());
        seen.get(m[2]!)!.add(Number(m[1]));
      }
    }
    expect(seen.size).toBeGreaterThan(20);
    for (const [code, statuses] of seen) {
      expect(Object.hasOwn(LIVE_ERROR_CODES, code), `code ${code} is not in LIVE_ERROR_CODES`).toBe(true);
      for (const s of statuses) expect(s, `status of ${code}`).toBe((LIVE_ERROR_CODES as Record<string, number>)[code]);
    }
  });

  it('a refusal still has the old sentence and now always a code, also the no-stream answers of the proxy', async () => {
    const h = await make();
    const u = await loginAs(h.app, 'live');
    const r = await call(h, 'PUT', '/api/live/next', u.headers, { picture: 'nope' });
    const body = r.json();
    expect(r.statusCode).toBe(400);
    expect(Array.isArray(body.errors)).toBe(true);
    expect(body.errors[0]).toBe('Permintaan siaran tidak sah');
    expect(body.code).toBe('bad_request');
    const text = readFileSync(join(dir, 'webrtcProxy.ts'), 'utf8');
    expect(text).not.toMatch(/send\(\{ errors: \[MSG\.noStream\] \}\)/);
  });
});
