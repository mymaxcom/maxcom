import http from 'node:http';
import { PassThrough } from 'node:stream';
import type { AddressInfo } from 'node:net';
import Fastify from 'fastify';
import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { putFeature } from '../src/settingsStore.ts';
import { LiveSessions } from '../src/live/sessions.ts';
import { createLiveSecrets } from '../src/live/mediamtx.ts';
import type { LiveRuntime } from '../src/live/mediamtx.ts';
import type { SourceLookup } from '../src/live/sourceSelect.ts';
import { startLiveHarness } from './support/liveHarness.ts';
import { createWebrtcProxy } from '../src/live/webrtcProxy.ts';
import { forwardWhep } from '../src/follow/whep.ts';
import type { WhepClient } from '../src/follow/whep.ts';

/** b9: the TV reads the small picture itself: `POST /api/kiosk/live/whep?picture=small` (the Box and a follower Box). */

const SDP = 'v=0\r\no=- 1 1 IN IP4 10.168.1.40\r\ns=-\r\nt=0 0\r\n';
const closers: Array<() => Promise<void>> = [];
afterEach(async () => {
  for (const c of closers.splice(0)) await c().catch(() => undefined);
});

async function mediamtx(): Promise<{ port: number; seen: string[] }> {
  const seen: string[] = [];
  const server = http.createServer((req, res) => {
    seen.push(`${req.method} ${req.url}`);
    req.resume();
    req.on('end', () => {
      if (req.method === 'POST') res.writeHead(201, { 'Content-Type': 'application/sdp', Location: `/${String(req.url).split('/')[1]}/whep/sess-${seen.length}` }).end('v=0\r\nanswer\r\n');
      else res.writeHead(204).end();
    });
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  closers.push(() => new Promise<void>((r) => server.close(() => r())));
  return { port: (server.address() as AddressInfo).port, seen };
}

async function boxApp(small: string | null) {
  const mtx = await mediamtx();
  const sessions = {
    attachViewers: () => undefined,
    previewReaders: () => 0,
    tvMayWatch: () => true,
    kioskPath: () => 'surau',
    kioskSmallPath: () => small,
  };
  const proxy = createWebrtcProxy({
    sessions: sessions as never,
    runtime: () => ({ api: { basicAuthHeader: () => 'Basic Ym94OnB3', pathWebrtcReaders: async () => null }, webrtcPort: mtx.port }) as never,
  });
  const app = Fastify();
  app.addContentTypeParser('application/sdp', { parseAs: 'string' }, (_r, body, done) => done(null, body));
  // the TV's id rides a test header (the real app sets request.auth from the kiosk token)
  app.addHook('preHandler', async (req) => {
    const tv = req.headers['x-tv'];
    if (typeof tv === 'string') (req as unknown as { auth: unknown }).auth = { kind: 'kiosk', via: 'token', deviceId: tv };
  });
  app.post('/api/kiosk/live/whep', (req, reply) => proxy.whepPost(req, reply));
  app.delete('/api/kiosk/live/whep/:id', (req, reply) => proxy.whepDelete(req, reply));
  closers.push(() => app.close());
  return { app, mtx };
}

const post = (app: FastifyInstance, url: string, tv?: string) =>
  app.inject({ method: 'POST', url, headers: { 'content-type': 'application/sdp', ...(tv !== undefined ? { 'x-tv': tv } : {}) }, payload: SDP });

describe('b9: WHEP of the small picture', () => {
  it('?picture=small reads the small picture path (surau-cam2) and answers like the main WHEP', async () => {
    const { app, mtx } = await boxApp('surau-cam2');
    const r = await post(app, '/api/kiosk/live/whep?picture=small');
    expect(r.statusCode).toBe(201);
    expect(r.headers['content-type']).toMatch(/^application\/sdp/);
    expect(r.headers.location).toMatch(/^\/api\/kiosk\/live\/whep\/[A-Za-z0-9-]+$/);
    expect(mtx.seen[0]).toBe('POST /surau-cam2/whep');
    // the id from the answer closes the reader on the same path
    const id = String(r.headers.location).split('/').pop();
    expect((await app.inject({ method: 'DELETE', url: `/api/kiosk/live/whep/${id}` })).statusCode).toBe(204);
    expect(mtx.seen[1]).toBe(`DELETE /surau-cam2/whep/${id}`);
  });

  it('the phone as the small picture reads surau-in', async () => {
    const { app, mtx } = await boxApp('surau-in');
    expect((await post(app, '/api/kiosk/live/whep?picture=small')).statusCode).toBe(201);
    expect(mtx.seen[0]).toBe('POST /surau-in/whep');
  });

  it('409 no_small when no small picture is on, and nothing reaches the media server', async () => {
    const { app, mtx } = await boxApp(null);
    const r = await post(app, '/api/kiosk/live/whep?picture=small');
    expect(r.statusCode).toBe(409);
    expect(r.json()).toMatchObject({ code: 'no_small' });
    expect(mtx.seen).toEqual([]);
  });

  it('a full viewer table: a TV opening its small picture never drops its own main one; a refused small drops nobody', async () => {
    const { app, mtx } = await boxApp('surau-cam2');
    // TVs A..D each hold a main and a small picture: the eight slots are full
    for (const tv of ['A', 'B', 'C', 'D']) {
      expect((await post(app, '/api/kiosk/live/whep', tv)).statusCode).toBe(201);
      expect((await post(app, '/api/kiosk/live/whep?picture=small', tv)).statusCode).toBe(201);
    }
    const deletes = () => mtx.seen.filter((x) => x.startsWith('DELETE'));
    expect(deletes()).toEqual([]);
    // TV A reconnects its small picture: its own old small slot goes, never its main one
    expect((await post(app, '/api/kiosk/live/whep?picture=small', 'A')).statusCode).toBe(201);
    expect(deletes()).toEqual(['DELETE /surau-cam2/whep/sess-2']);
    // a fifth TV's main picture takes another TV's small slot, not a main one
    expect((await post(app, '/api/kiosk/live/whep', 'E')).statusCode).toBe(201);
    expect(deletes().slice(1)).toHaveLength(1);
    expect(deletes()[1]).toMatch(/^DELETE \/surau-cam2\/whep\//);
  });

  it('a small ask frees no other TV: refused with 429, then the same TV as a main frees one', async () => {
    const { app, mtx } = await boxApp('surau-cam2');
    for (const tv of ['A', 'B', 'C', 'D']) {
      expect((await post(app, '/api/kiosk/live/whep', tv)).statusCode).toBe(201);
      expect((await post(app, '/api/kiosk/live/whep?picture=small', tv)).statusCode).toBe(201);
    }
    const deletes = () => mtx.seen.filter((x) => x.startsWith('DELETE'));
    expect(deletes()).toEqual([]);
    // a fifth TV's small picture looks for a slot of its own only: refused, nobody is dropped
    const refused = await post(app, '/api/kiosk/live/whep?picture=small', 'E');
    expect(refused.statusCode).toBe(429);
    expect(refused.json()).toMatchObject({ code: 'too_many_viewers' });
    expect(deletes()).toEqual([]);
    // the same TV's main picture still takes another TV's small slot
    expect((await post(app, '/api/kiosk/live/whep', 'E')).statusCode).toBe(201);
    expect(deletes()).toHaveLength(1);
    expect(deletes()[0]).toMatch(/^DELETE \/surau-cam2\/whep\//);
  });

  it('a small ask with no small picture on is refused before any slot is freed', async () => {
    const box = await boxApp(null);
    for (const tv of ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']) expect((await post(box.app, '/api/kiosk/live/whep', tv)).statusCode).toBe(201);
    expect((await post(box.app, '/api/kiosk/live/whep?picture=small', 'A')).json()).toMatchObject({ code: 'no_small' });
    expect(box.mtx.seen.filter((x) => x.startsWith('DELETE'))).toEqual([]);
  });

  it('without the query it is the main picture as ever', async () => {
    const { app, mtx } = await boxApp('surau-cam2');
    expect((await post(app, '/api/kiosk/live/whep')).statusCode).toBe(201);
    expect(mtx.seen[0]).toBe('POST /surau/whep');
  });
});

describe('b9: a follower Box forwards ?picture=small to the master', () => {
  function follower() {
    const calls: Array<{ method?: string; path: string }> = [];
    const client: WhepClient = {
      request: async (_o, _ca, req) => {
        calls.push({ ...(req.method !== undefined ? { method: req.method } : {}), path: req.path });
        const { Readable } = await import('node:stream');
        const res = Readable.from([Buffer.from('v=0\r\nanswer\r\n')]) as unknown as import('node:http').IncomingMessage;
        Object.assign(res, { statusCode: 201, headers: { 'content-type': 'application/sdp', location: '/api/kiosk/live/whep/res-9' } });
        return res;
      },
    };
    const w = forwardWhep({ follow: { read: () => ({ addresses: ['https://master'], masterCa: 'ca', token: 'tok' }) } as never, client });
    return { w, calls };
  }
  const reply = () => {
    const r = { code: () => r, header: () => r, type: () => r, send: () => r };
    return r as never;
  };

  it('the query goes to the master as it is; the main WHEP stays without it', async () => {
    const { w, calls } = follower();
    expect(w.matches('POST', '/api/kiosk/live/whep')).toBe(true);
    const req = (url: string) => ({ method: 'POST', url, raw: { url }, headers: { 'content-type': 'application/sdp' }, body: SDP }) as never;
    await w.handle(req('/api/kiosk/live/whep?picture=small'), reply(), '/api/kiosk/live/whep');
    await w.handle(req('/api/kiosk/live/whep'), reply(), '/api/kiosk/live/whep');
    await w.handle(req('/api/kiosk/live/whep?picture=other'), reply(), '/api/kiosk/live/whep');
    // the TV sends its screen height beside it: still the small picture, and only `picture=small` goes on
    await w.handle(req('/api/kiosk/live/whep?picture=small&maxHeight=1080'), reply(), '/api/kiosk/live/whep');
    await w.handle(req('/api/kiosk/live/whep?maxHeight=720&picture=small'), reply(), '/api/kiosk/live/whep');
    expect(calls.map((c) => c.path)).toEqual([
      '/api/kiosk/live/whep?picture=small', '/api/kiosk/live/whep', '/api/kiosk/live/whep',
      '/api/kiosk/live/whep?picture=small', '/api/kiosk/live/whep?picture=small',
    ]);
  });
});

describe('a loss of the large picture after a swap: what the TV is told', () => {
  const A = 's11111111';
  const B = 's22222222';
  const noop = (): void => undefined;

  /** A two-picture live on a fake media server, with the TV's answer at hand. */
  async function swappedLive(start: Record<string, unknown>, paths: string[]) {
    const h = await startLiveHarness();
    closers.push(() => h.close());
    putFeature(h.app.surau.db, 'liveCamera', { enabled: true }, 'test', undefined, 'sdm');
    putFeature(h.app.surau.db, 'liveOnKiosk', { enabled: true }, 'test', undefined, 'sdm');
    const ready = new Set<string>();
    const api = {
      authUserAdd: async () => undefined,
      authUserRemove: async () => undefined,
      pathsPatch: async () => undefined,
      pathGet: async (name: string) => ({ ready: ready.has(name), source: ready.has(name) ? { type: 'rtspSource', id: '' } : null, readers: 1, bytesReceived: 500_000, tracks: ready.has(name) ? ['H264', 'MPEG-4 Audio'] : [] }),
      kickPublisher: async () => undefined,
      basicAuthHeader: () => 'Basic x',
    };
    const runtime = { tools: { mediamtx: 'm', ffmpeg: 'f', missing: [], mediamtxTooOld: null }, supervisor: { status: () => ({ running: true, restarts: 0 }) }, api, webrtcPort: 0, secrets: createLiveSecrets(), spawnListeners: new Set<() => void>() } as unknown as LiveRuntime;
    const good = { code: 'ok', ok: true, at: '2026-11-05T11:00:00.000Z', hasAudio: true, codecs: ['H264', 'MPEG-4 Audio'], transport: 'tcp' };
    const urls: Record<string, string> = { [A]: 'rtsp://10.168.1.61:554/a', [B]: 'rtsp://10.168.1.62:554/b' };
    const lookup: SourceLookup = {
      camera: (id) => (urls[id] === undefined ? null : ({ get: () => ({ url: urls[id] }), lastTest: good } as never)),
      pull: (id, transport) => (urls[id] === undefined ? null : { patch: { source: urls[id], sourceOnDemand: false, rtspTransport: transport }, secrets: [] }),
      name: (id) => id,
      offered: (id) => urls[id] !== undefined,
      kind: () => null,
    };
    const mixer = () =>
      ({
        start: noop,
        stop: async () => undefined,
        setDelay: async () => undefined,
        setVolume: async () => undefined,
        kick: noop,
        drops: () => 0,
        monitor: new PassThrough(),
        status: () => ({ state: 'running', restarts: 0, lastError: null, stderrTail: [], unit: 'camera', channels: ['unit'], missing: [], commandsSent: 0, lastCommandError: null, stalls: 0, lastStall: null }),
      }) as never;
    const s = new LiveSessions({
      db: h.app.surau.db,
      now: h.clock.now,
      runtime,
      onKiosk: noop,
      monitorMs: 3_600_000,
      camera: { get: () => ({ url: urls[A] }) as never, lastTest: good as never },
      mixerFactory: mixer,
      soloFactory: mixer,
      alignerFactory: () => ({ start: noop, stop: noop, state: () => 'searching', delayMs: () => 0, residualMs: () => undefined, setManual: noop, setAuto: noop, reset: noop }) as never,
      combiner: { fadeMs: 0 },
      pip: { probe: async () => ({ ok: true }), framing: null as never, compositorFactory: () => ({}) as never, sleep: async () => undefined },
    });
    // before the harness closes the database
    closers.unshift(() => s.shutdown());
    s.attachSources(lookup);
    s.warmEncoderProbe();
    await new Promise((r) => setTimeout(r, 5));
    await s.start({ kuliahId: h.kuliahId, source: 'web', outputs: { kiosk: true, youtube: false }, youtubeVia: 'box', video: 'external', ...start } as never, 'user:starter', 'dev-ipad', '10.168.1.5');
    const step = async (ms: number): Promise<void> => {
      h.clock.t += ms;
      await s.tick();
    };
    for (const n of paths) ready.add(n);
    await step(3_000);
    await step(3_000);
    await s.applyPicture({ swap: true });
    expect(s.kioskLive()).toMatchObject({ live: true, small: { swapped: true } });
    expect(s.kioskLive().waiting).toBeUndefined();
    return { h, s, ready, step };
  }

  const pulled = () => swappedLive({ sourceId: A, small: { ref: B } }, ['surau-cam', 'surau', 'surau-cam2']);

  it('the large picture is lost, the output is ready: the live goes on with no waiting', async () => {
    const { s, ready, step } = await pulled();
    const since = s.kioskLive().since;
    ready.delete('surau-cam2');
    for (let i = 0; i < 6; i++) {
      await step(2_000);
      expect(s.kioskLive()).toMatchObject({ live: true, since });
      expect(s.kioskLive().waiting).toBeUndefined();
    }
    // the loss was really seen
    expect(s.status().picture!.main.state).toBe('lost');
  });

  it('the lost one returns: no waiting at any step, one since', async () => {
    const { s, ready, step } = await pulled();
    const since = s.kioskLive().since;
    ready.delete('surau-cam2');
    for (const [ms, back] of [[1_000, false], [3_000, false], [6_000, false], [1_000, true], [3_000, true]] as const) {
      if (back) ready.add('surau-cam2');
      await step(ms);
      expect(s.kioskLive()).toMatchObject({ live: true, since });
      expect(s.kioskLive().waiting).toBeUndefined();
    }
  });

  it('hidden after the swap: the one picture drawn is lost, so the waiting card stands', async () => {
    const { s, ready, step } = await pulled();
    await s.applyPicture({ show: false });
    expect(s.kioskLive()).toMatchObject({ small: { swapped: true, alone: true } });
    ready.delete('surau-cam2');
    await step(1_000);
    await step(4_000);
    expect(s.kioskLive()).toMatchObject({ live: true, waiting: true });
  });

  it('both lost: the waiting card, and after the waiting time the live ends on the TV', async () => {
    const { h, s, ready, step } = await swappedLive({ source: 'android', youtubeVia: 'device', video: 'phone', small: { ref: B } }, ['surau-in', 'surau', 'surau-cam2']);
    ready.clear();
    await step(1_000);
    await step(4_000);
    expect(s.kioskLive()).toMatchObject({ live: true, waiting: true });
    // the clock alone: the answer itself ends the live, before any clean-up by the monitor
    h.clock.t += 54_000;
    expect(s.kioskLive()).toMatchObject({ live: true, waiting: true });
    h.clock.t += 7_000;
    expect(s.kioskLive().live).toBe(false);
  });
});
