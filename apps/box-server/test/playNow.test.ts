// "Main sekarang" (2026.11.14): POST /api/content/video/<id>/play-now and the `play-now` event on the kiosk stream.
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { buildDayIntervals, computeKioskState, klInstant, parseJakimCsv, resolveSettings } from '@surau/core';
import { buildApp } from '../src/app.ts';
import { importDays } from '../src/prayerStore.ts';
import { loginAs } from './authHelpers.ts';

const csv = readFileSync(fileURLToPath(new URL('../../../packages/core/test/fixtures/SGR01-2026.csv', import.meta.url)), 'utf8');
const DATE = '2026-11-10';
const days = parseJakimCsv(csv);
const day = days.find((d) => d.date === DATE)!;
const intervals = buildDayIntervals(day, resolveSettings({}));
const mid = (phase: string): Date => {
  const iv = intervals.find((i) => i.phase === phase && i.prayer === 'zohor')!;
  return new Date((iv.start.getTime() + iv.end.getTime()) / 2);
};
/** 10:00 in KL: after the sunrise phases, before Zohor. */
const QUIET = klInstant(DATE, '10:00');

const apps: FastifyInstance[] = [];
const dirs: string[] = [];
let clock = QUIET;

/** A request with `x-tv: <id>` is that paired screen; one without it is as before (the box's own TV on loopback). */
const pairedByHeader = (request: { headers: Record<string, unknown> }) =>
  typeof request.headers['x-tv'] === 'string' ? { kind: 'kiosk' as const, deviceId: request.headers['x-tv'], via: 'cookie' as const } : null;

function make(): FastifyInstance {
  const dir = mkdtempSync(join(tmpdir(), 'surau-playnow-'));
  dirs.push(dir);
  const app = buildApp(join(dir, 'test.db'), { dataDir: dir, now: () => clock, heartbeatMs: 60_000, resolveKiosk: pairedByHeader });
  apps.push(app);
  importDays(app.surau.db, 'SGR01', days, 'tester', undefined, undefined, 'sdm');
  return app;
}

afterEach(async () => {
  clock = QUIET;
  for (const a of apps.splice(0)) await a.close().catch(() => undefined);
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

async function withVideo(app: FastifyInstance, id = 'v1'): Promise<Record<string, string>> {
  const { headers } = await loginAs(app, 'admin');
  const put = await app.inject({ method: 'PUT', url: `/api/content/video/${id}`, headers, payload: { title: 'Ceramah', source: 'youtube', youtubeId: 'dQw4w9WgXcQ', days: ['umum'], order: 1 } });
  expect(put.statusCode).toBe(201);
  return headers;
}

const playNow = (app: FastifyInstance, headers: Record<string, string>, id = 'v1') =>
  app.inject({ method: 'POST', url: `/api/content/video/${id}/play-now`, headers });

describe('play now: the prayer phases are real', () => {
  it('the fixture day has an iqamah and a solat phase at Zohor and is quiet at 10:00', () => {
    expect(computeKioskState(mid('iqamah'), days, resolveSettings({})).phase).toBe('iqamah');
    expect(computeKioskState(mid('solat'), days, resolveSettings({})).phase).toBe('solat');
    expect(computeKioskState(QUIET, days, resolveSettings({})).phase).toBe('normal');
  });
});

describe('POST /api/content/video/:id/play-now', () => {
  it('outside a prayer phase: 200 with startsAt, and the kiosk stream carries play-now { itemId }', async () => {
    const app = make();
    const headers = await withVideo(app);
    await app.listen({ port: 0, host: '127.0.0.1' });
    const port = (app.server.address() as AddressInfo).port;
    const ctl = new AbortController();
    const res = await fetch(`http://127.0.0.1:${port}/api/kiosk/events`, { signal: ctl.signal });
    expect(res.status).toBe(200);
    const reader = res.body!.getReader();
    const dec = new TextDecoder();
    let buf = '';
    const until = async (re: RegExp): Promise<void> => {
      while (!re.test(buf)) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value);
      }
    };
    await until(/event: live/);
    const r = await playNow(app, headers);
    expect(r.statusCode).toBe(200);
    expect(r.json()).toEqual({ startsAt: QUIET.toISOString() });
    await until(/event: play-now\ndata: \{"itemId":"v1","startedAt":"[^"]+"\}\n\n/);
    expect(buf).toContain(`event: play-now\ndata: {"itemId":"v1","startedAt":"${QUIET.toISOString()}"}\n\n`);
    // a second press sends a second event (the kiosk replaces the first by it)
    await withVideo(app, 'v2');
    expect((await playNow(app, headers, 'v2')).statusCode).toBe(200);
    await until(/play-now\ndata: \{"itemId":"v2",/);
    expect(buf.match(/event: play-now/g)).toHaveLength(2);
    ctl.abort();
    await reader.cancel().catch(() => undefined);
  });

  it.each(['iqamah', 'solat'] as const)('refuses 409 prayer_phase in the %s phase', async (phase) => {
    clock = mid(phase); // set before the sign-in: a session is tied to the clock
    const app = make();
    const headers = await withVideo(app);
    const r = await playNow(app, headers);
    expect(r.statusCode).toBe(409);
    expect(r.json().code).toBe('prayer_phase');
  });

  it('refuses the azan phases too', async () => {
    const settings = resolveSettings({});
    for (const phase of ['masukWaktu', 'azanCountdown'] as const) {
      const iv = intervals.find((i) => i.phase === phase);
      expect(iv, phase).toBeDefined();
      clock = new Date((iv!.start.getTime() + iv!.end.getTime()) / 2);
      expect(computeKioskState(clock, days, settings).phase).toBe(phase);
      const app = make();
      const headers = await withVideo(app);
      expect((await playNow(app, headers)).json().code).toBe('prayer_phase');
    }
  });

  it.each(['syuruk', 'isyraq'] as const)('refuses in the %s screen, and a video it cut is no longer said to play', async (phase) => {
    const iv = intervals.find((i) => i.phase === phase)!;
    clock = new Date(iv.start.getTime() - 60_000);
    const app = make();
    const headers = await withVideo(app);
    expect((await playNow(app, headers)).statusCode).toBe(200);
    expect((await app.inject({ url: '/api/content/play-now', headers })).json().playing).not.toBeNull();
    clock = new Date((iv.start.getTime() + iv.end.getTime()) / 2);
    expect((await app.inject({ url: '/api/content/play-now', headers })).json().playing).toBeNull();
    const r = await playNow(app, headers);
    expect([r.statusCode, r.json().code]).toEqual([409, 'prayer_phase']);
  });

  it('refuses 409 live_running while a live is on the TV', async () => {
    const app = make();
    const headers = await withVideo(app);
    const live = app.liveSessions as unknown as { kioskLive: () => { live: boolean } };
    live.kioskLive = () => ({ live: true });
    const r = await playNow(app, headers);
    expect(r.statusCode).toBe(409);
    expect(r.json().code).toBe('live_running');
  });

  it('404 for an unknown item', async () => {
    const app = make();
    const { headers } = await loginAs(app, 'admin');
    const r = await playNow(app, headers, 'nope');
    expect(r.statusCode).toBe(404);
  });

  it('only a role that can edit content may press it (media yes; ajk and no sign-in no)', async () => {
    const app = make();
    const headers = await withVideo(app);
    const media = await loginAs(app, 'media');
    expect((await playNow(app, media.headers)).statusCode).toBe(200);
    const ajk = await loginAs(app, 'ajk');
    expect((await playNow(app, ajk.headers)).statusCode).toBe(403);
    expect([401, 403]).toContain((await app.inject({ method: 'POST', url: '/api/content/video/v1/play-now' })).statusCode);
    expect(headers).toBeDefined();
  });

  it('works for an upload-less youtube item and for an afterPrayer item', async () => {
    const app = make();
    const { headers } = await loginAs(app, 'admin');
    const put = await app.inject({ method: 'PUT', url: '/api/content/video/ap', headers, payload: { title: 'Selepas Zohor', source: 'youtube', youtubeId: 'dQw4w9WgXcQ', days: ['umum'], order: 1, afterPrayer: 'zohor' } });
    expect(put.statusCode).toBe(201);
    expect((await playNow(app, headers, 'ap')).statusCode).toBe(200);
  });
});

describe('stopping a video that play-now started', () => {
  const stop = (app: FastifyInstance, headers: Record<string, string>, id = 'v1') =>
    app.inject({ method: 'POST', url: `/api/content/video/${id}/play-now/stop`, headers });
  const state = async (app: FastifyInstance, headers: Record<string, string>): Promise<unknown> =>
    (await app.inject({ method: 'GET', url: '/api/content/play-now', headers })).json().playing;
  /** A report as the box's own TV sends it (loopback, no sign-in). */
  const ended = (app: FastifyInstance, itemId = 'v1', startedAt = QUIET.toISOString()) =>
    app.inject({ method: 'POST', url: '/api/kiosk/play-now/ended', payload: { itemId, startedAt } });
  const playing = { itemId: 'v1', startedAt: QUIET.toISOString() };

  async function started(app: FastifyInstance): Promise<Record<string, string>> {
    const headers = await withVideo(app);
    expect((await playNow(app, headers)).statusCode).toBe(200);
    return headers;
  }

  it('the state names what plays; stop clears it and tells the TV', async () => {
    const app = make();
    const headers = await withVideo(app);
    expect(await state(app, headers)).toBeNull();
    await playNow(app, headers);
    expect(await state(app, headers)).toEqual(playing);
    const stops: string[] = [];
    app.surau.bus.onPlayStop((id) => stops.push(id));
    expect((await stop(app, headers)).json()).toEqual({ stopped: true });
    expect(stops).toEqual(['v1']);
    expect(await state(app, headers)).toBeNull();
    expect((await stop(app, headers)).json()).toEqual({ stopped: false });
    expect(stops).toEqual(['v1']);
  });

  it('a late stop never stops another video', async () => {
    const app = make();
    const headers = await started(app);
    await withVideo(app, 'v2');
    await playNow(app, headers, 'v2');
    const r = await stop(app, headers);
    expect(r.statusCode).toBe(200);
    expect(r.json()).toEqual({ stopped: false });
    expect(await state(app, headers)).toEqual({ itemId: 'v2', startedAt: QUIET.toISOString() });
  });

  it('stop needs content:write', async () => {
    const app = make();
    const headers = await started(app);
    const ajk = await loginAs(app, 'ajk');
    expect((await stop(app, ajk.headers)).statusCode).toBe(403);
    expect(await state(app, headers)).toEqual(playing);
  });

  it('the TV ending it clears it; another item or start time does not', async () => {
    const app = make();
    const headers = await started(app);
    expect((await ended(app, 'v2')).json()).toEqual({ cleared: false });
    expect((await ended(app, 'v1', '2020-01-01T00:00:00.000Z')).json()).toEqual({ cleared: false });
    expect(await state(app, headers)).toEqual(playing);
    expect((await ended(app)).json()).toEqual({ cleared: true });
    expect(await state(app, headers)).toBeNull();
  });

  it('only a TV may report the end, in a small body, not too often', async () => {
    const app = make();
    const headers = await started(app);
    const asAdmin = await app.inject({ method: 'POST', url: '/api/kiosk/play-now/ended', headers, payload: playing });
    expect(asAdmin.json()).toEqual({ cleared: false });
    const big = await app.inject({ method: 'POST', url: '/api/kiosk/play-now/ended', payload: { ...playing, x: 'x'.repeat(2000) } });
    expect(big.statusCode).toBe(413);
    let last = 0;
    for (let i = 0; i < 40; i++) last = (await ended(app, 'nope')).statusCode;
    expect(last).toBe(429);
    expect(await state(app, headers)).toEqual(playing);
  });

  it('with several TVs the record stays until every connected one has reported', async () => {
    const app = make();
    const headers = await withVideo(app);
    await app.listen({ port: 0, host: '127.0.0.1' });
    const url = `http://127.0.0.1:${(app.server.address() as AddressInfo).port}/api/kiosk/events`;
    const own = new AbortController();
    const hall = new AbortController();
    const connect = async (ctl: AbortController, h: Record<string, string>): Promise<void> => {
      const res = await fetch(url, { signal: ctl.signal, headers: h });
      expect(res.status).toBe(200);
      await res.body!.getReader().read();
    };
    await connect(own, {});
    await connect(hall, { 'x-tv': 'hall' });
    const fromHall = () => app.inject({ method: 'POST', url: '/api/kiosk/play-now/ended', headers: { 'x-tv': 'hall' }, payload: playing });

    // the paired screen fails: the box's own TV is still playing
    await playNow(app, headers);
    expect((await fromHall()).json()).toEqual({ cleared: false });
    expect(await state(app, headers)).toEqual(playing);
    expect((await ended(app)).json()).toEqual({ cleared: true });

    // the box's own TV fails: the paired screen is still playing, until it reports
    await playNow(app, headers);
    expect((await ended(app)).json()).toEqual({ cleared: false });
    expect(await state(app, headers)).toEqual(playing);
    expect((await fromHall()).json()).toEqual({ cleared: true });

    // a screen that has gone away is not waited for
    await playNow(app, headers);
    hall.abort();
    await new Promise((r) => setTimeout(r, 200));
    expect((await ended(app)).json()).toEqual({ cleared: true });
    own.abort();
  });

  it('a live starting, a prayer phase, deleting the item and the maximum length each clear it', async () => {
    const live = make();
    let headers = await started(live);
    const stopped: string[] = [];
    live.surau.bus.onPlayStop((itemId: string) => void stopped.push(itemId));
    live.surau.bus.emitLive({ live: true } as never, 'any');
    // a TV set not to show lives is told as well
    expect(stopped).toEqual(['v1']);
    live.surau.bus.emitLive({ live: false } as never, 'any');
    expect(await state(live, headers)).toBeNull();

    const gone = make();
    headers = await started(gone);
    await gone.inject({ method: 'DELETE', url: '/api/content/video/v1', headers });
    expect(await state(gone, headers)).toBeNull();

    const long = make();
    headers = await started(long);
    clock = new Date(QUIET.getTime() + 599_000);
    expect(await state(long, headers)).toEqual(playing);
    clock = new Date(QUIET.getTime() + 600_000);
    expect(await state(long, headers)).toBeNull();
  });

  it('a prayer phase that began since clears it, even when that phase is over', async () => {
    const solat = intervals.find((i) => i.phase === 'solat' && i.prayer === 'zohor')!;
    const app = make();
    const headers = await withVideo(app);
    await app.inject({ method: 'PUT', url: '/api/content/video/v1', headers, payload: { title: 'Panjang', source: 'youtube', youtubeId: 'dQw4w9WgXcQ', days: ['umum'], order: 1, durationSec: 7200 } });
    clock = klInstant(DATE, '12:30');
    const again = (await loginAs(app, 'admin')).headers;
    expect((await playNow(app, again)).statusCode).toBe(200);
    expect(await state(app, again)).not.toBeNull();
    clock = new Date(solat.end.getTime() + 60_000);
    expect(computeKioskState(clock, days, resolveSettings({})).phase).toBe('normal');
    expect(await state(app, (await loginAs(app, 'admin')).headers)).toBeNull();
  });
});
