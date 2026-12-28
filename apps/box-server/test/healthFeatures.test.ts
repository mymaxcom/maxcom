// The app learns what its server supports from GET /api/health `features` (it hides the Video kind and the poster
// stretch switch on an older server), so both the anonymous and the signed-in answer carry the list.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MAIN_BOX_FEATURES, SERVER_FEATURES } from '@surau/core';
import { afterEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.ts';
import { loginAs } from './authHelpers.ts';
import { startLiveHarness } from './support/liveHarness.ts';
import type { LiveHarness } from './support/liveHarness.ts';

const apps: FastifyInstance[] = [];
const harnesses: LiveHarness[] = [];
const dirs: string[] = [];
afterEach(async () => {
  for (const a of apps.splice(0)) await a.close();
  for (const h of harnesses.splice(0)) await h.close();
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

describe('GET /api/health features', () => {
  it('lists video, posterStretch, tvLangAr, videoAfterPrayer and videoPlayNow to an anonymous caller and to a signed-in one', async () => {
    const app = buildApp(':memory:');
    apps.push(app);
    expect([...SERVER_FEATURES]).toEqual(['video', 'posterStretch', 'tvLangAr', 'videoAfterPrayer', 'videoPlayNow', 'videoPlayNowStop']);
    const anon = await app.inject({ method: 'GET', url: '/api/health' });
    expect(anon.statusCode).toBe(200);
    expect(anon.json().features).toEqual(['video', 'posterStretch', 'tvLangAr', 'videoAfterPrayer', 'videoPlayNow', 'videoPlayNowStop']);
    const admin = await loginAs(app, 'admin');
    const signed = await app.inject({ method: 'GET', url: '/api/health', headers: admin.headers });
    expect(signed.statusCode).toBe(200);
    expect(signed.json().users).toBeTypeOf('number');
    expect(signed.json().features).toEqual(['video', 'posterStretch', 'tvLangAr', 'videoAfterPrayer', 'videoPlayNow', 'videoPlayNowStop']);
  });

  it('answers the doctor Mic-in question only on this machine and only when asked (?mic=1), with no device names', async () => {
    const app = buildApp(':memory:');
    apps.push(app);
    const plain = await app.inject({ method: 'GET', url: '/api/health' });
    expect(plain.json()).not.toHaveProperty('mic');
    const asked = await app.inject({ method: 'GET', url: '/api/health?mic=1' });
    expect(asked.statusCode).toBe(200);
    const mic = asked.json().mic as { devices: number; code: string };
    expect(typeof mic.devices).toBe('number');
    expect(['ok', 'untested', 'no_device', 'no_tool', 'list_failed', 'access_denied', 'device_unavailable', 'silent']).toContain(mic.code);
    expect(Object.keys(mic).sort()).toEqual(['code', 'devices']);
    // a request that comes through a proxy (it names a forwarded address) is not this machine: no answer
    const proxied = await app.inject({ method: 'GET', url: '/api/health?mic=1', headers: { 'x-forwarded-for': '203.0.113.9' } });
    expect(proxied.json()).not.toHaveProperty('mic');
  });

  // 2026.12.1: videoSources describes the MAIN box and is not in the list a box sends to the cloud
  it('videoSources is listed by a box that serves the source routes, and is not in SERVER_FEATURES (which the box sends to the cloud)', async () => {
    expect([...MAIN_BOX_FEATURES]).toEqual(['videoSources']);
    expect([...SERVER_FEATURES]).not.toContain('videoSources');
    expect([...SERVER_FEATURES]).not.toContain('videoPip');
    expect([...SERVER_FEATURES]).not.toContain('videoPipSide');
    const h = await startLiveHarness();
    harnesses.push(h);
    const anon = await h.app.inject({ method: 'GET', url: '/api/health' });
    expect(anon.json().features).toEqual([...SERVER_FEATURES, 'videoSources']);
    const admin = await loginAs(h.app, 'admin');
    const signed = await h.app.inject({ method: 'GET', url: '/api/health', headers: admin.headers });
    expect(signed.json().features).toEqual([...SERVER_FEATURES, 'videoSources']);
    // a box whose trial has not passed (here the stub ffmpeg of the harness cannot run it) does not offer two pictures
    expect(signed.json().features).not.toContain('videoPip');
  });

  it('videoPip is listed only after the trial of the chain passed, in the anonymous and the signed-in answer; a failed trial lists nothing', async () => {
    let release: (c: { ok: true } | { ok: false; reason: 'encoder' }) => void = () => undefined;
    const gate = new Promise<{ ok: true } | { ok: false; reason: 'encoder' }>((r) => void (release = r));
    const h = await startLiveHarness({ live: { pip: { probe: () => gate } } });
    harnesses.push(h);
    const admin = await loginAs(h.app, 'admin');
    const read = async (): Promise<string[]> => (await h.app.inject({ method: 'GET', url: '/api/health', headers: admin.headers })).json().features as string[];
    // the trial is still running: nothing is offered
    expect(await read()).toEqual([...SERVER_FEATURES, 'videoSources']);
    release({ ok: true });
    for (let i = 0; i < 100 && !(await read()).includes('videoPip'); i++) await new Promise((r) => setTimeout(r, 10));
    expect(await read()).toEqual([...SERVER_FEATURES, 'videoSources', 'videoPip', 'videoPipSide', 'videoPipYoutube']);
    expect((await h.app.inject({ method: 'GET', url: '/api/health' })).json().features).toEqual([...SERVER_FEATURES, 'videoSources', 'videoPip', 'videoPipSide', 'videoPipYoutube']);
    const bad = await startLiveHarness({ live: { pip: { probe: async () => ({ ok: false, reason: 'encoder' }) } } });
    harnesses.push(bad);
    await new Promise((r) => setTimeout(r, 30));
    expect((await bad.app.inject({ method: 'GET', url: '/api/health' })).json().features).toEqual([...SERVER_FEATURES, 'videoSources']);
  });

  it('videoAutoFrame and the row autoFrame follow what the Box can do; the switch is refused where it cannot', async () => {
    const framing = (available: boolean, reason: string | null) => ({ decision: () => ({ available, reason }), model: () => 'M:/box/models/yolox_nano.onnx' });
    const open = async (f: ReturnType<typeof framing>) => {
      const h = await startLiveHarness({ live: { pip: { probe: async () => ({ ok: true }), framing: f as never } } });
      harnesses.push(h);
      const admin = await loginAs(h.app, 'admin');
      const read = async () => (await h.app.inject({ method: 'GET', url: '/api/health', headers: admin.headers })).json() as { features: string[]; autoFrame?: unknown };
      for (let i = 0; i < 100 && !(await read()).features.includes('videoPip'); i++) await new Promise((r) => setTimeout(r, 10));
      return { h, admin, read };
    };
    const yes = await open(framing(true, null));
    const body = await yes.read();
    expect(body.features).toEqual([...SERVER_FEATURES, 'videoSources', 'videoPip', 'videoPipSide', 'videoPipYoutube', 'videoAutoFrame']);
    // b9: framing is off by default, even where the Box can do it
    expect(body.autoFrame).toEqual({ enabled: true, on: false, reason: null });
    // the anonymous answer lists the feature and carries no row
    const anon = (await yes.h.app.inject({ method: 'GET', url: '/api/health' })).json() as { features: string[]; autoFrame?: unknown };
    expect(anon.features).toContain('videoAutoFrame');
    expect(anon.autoFrame).toBeUndefined();

    const put = (t: typeof yes, payload: unknown, headers: Record<string, string> = t.admin.headers) => t.h.app.inject({ method: 'PUT', url: '/api/live/auto-frame', headers, payload: payload as object });
    expect((await put(yes, { on: false })).json()).toEqual({ autoFrame: { enabled: true, on: false, reason: null } });
    expect((await yes.read()).autoFrame).toEqual({ enabled: true, on: false, reason: null });
    expect((await put(yes, { on: 'no' })).statusCode).toBe(400);
    expect((await put(yes, null)).statusCode).toBe(400);
    expect((await put(yes, { on: true }, {})).statusCode).toBeGreaterThanOrEqual(401);

    const no = await open(framing(false, 'detector_missing'));
    const grey = await no.read();
    expect(grey.features).toEqual([...SERVER_FEATURES, 'videoSources', 'videoPip', 'videoPipSide', 'videoPipYoutube']);
    expect(grey.autoFrame).toEqual({ enabled: false, on: false, reason: 'detector_missing' });
    const refused = await put(no, { on: true });
    expect(refused.statusCode).toBe(409);
    expect(refused.json()).toMatchObject({ code: 'auto_frame_unavailable' });
  });

  it('the switch of the two pictures on YouTube: a row of its own, off until chosen, grey with the reason of the check, settings permission', async () => {
    const open = async (probe: () => Promise<unknown>) => {
      const h = await startLiveHarness({ live: { pip: { probe: probe as never, framing: null } } });
      harnesses.push(h);
      const admin = await loginAs(h.app, 'admin');
      const read = async () => (await h.app.inject({ method: 'GET', url: '/api/health', headers: admin.headers })).json() as { features: string[]; youtubePip?: { reason: string | null } };
      const put = (payload: unknown, headers: Record<string, string> = admin.headers) => h.app.inject({ method: 'PUT', url: '/api/live/youtube-pip', headers, payload: payload as object });
      for (let i = 0; i < 100 && (await read()).youtubePip?.reason === 'not_checked'; i++) await new Promise((r) => setTimeout(r, 10));
      return { h, read, put };
    };
    const yes = await open(async () => ({ ok: true }));
    expect((await yes.read()).youtubePip).toEqual({ enabled: true, on: false, reason: null });
    expect((await yes.put({ on: true })).json()).toEqual({ youtubePip: { enabled: true, on: true, reason: null } });
    expect((await yes.read()).youtubePip).toEqual({ enabled: true, on: true, reason: null });
    for (const bad of [{ on: 'no' }, {}, [true]]) expect((await yes.put(bad)).statusCode).toBe(400);
    expect((await yes.put({ on: true }, {})).statusCode).toBeGreaterThanOrEqual(401);
    // a person without the live settings
    const media = await loginAs(yes.h.app, 'media');
    expect((await yes.put({ on: false }, media.headers)).statusCode).toBe(403);
    const anon = (await yes.h.app.inject({ method: 'GET', url: '/api/health' })).json() as { youtubePip?: unknown };
    expect(anon.youtubePip).toBeUndefined();

    const no = await open(async () => ({ ok: false, reason: 'encoder' }));
    expect(await no.read()).toMatchObject({ youtubePip: { enabled: false, on: false, reason: 'encoder' } });
    expect((await no.read()).features).not.toContain('videoPipYoutube');
    const refused = await no.put({ on: true });
    expect(refused.statusCode).toBe(409);
    expect(refused.json()).toMatchObject({ code: 'youtube_pip_unavailable' });
  });

  it('a box without a data folder (no source routes) does not list videoSources', async () => {
    const app = buildApp(':memory:');
    apps.push(app);
    expect((await app.inject({ method: 'GET', url: '/api/health' })).json().features).not.toContain('videoSources');
  });

  it('the cloud role with no linked box lists neither videoSources nor videoPip (it lists videoSources only for a surau whose box reported it: see sourceRelay.test.ts); its source routes only relay to the box of the surau and never show a key', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'surau-cloudfeat-'));
    dirs.push(dir);
    const app = buildApp(join(dir, 'cloud.db'), { dataDir: dir, role: 'cloud', boxId: 'c'.repeat(16) });
    apps.push(app);
    const anon = await app.inject({ method: 'GET', url: '/api/health' });
    expect(anon.json().features).not.toContain('videoSources');
    expect(anon.json().features).not.toContain('videoPip');
    const admin = await loginAs(app, 'admin');
    const signed = await app.inject({ method: 'GET', url: '/api/health', headers: admin.headers });
    expect(signed.json().features).not.toContain('videoSources');
    expect(signed.json().features).not.toContain('videoPip');
    // no box is linked: the list is empty and there is nobody to seal a change for
    const list = await app.inject({ method: 'GET', url: '/api/live/sources', headers: admin.headers });
    expect(list.statusCode).toBe(200);
    expect(list.json()).toMatchObject({ sources: [], boxHasSources: false, relay: null });
    // a plain source is never taken by the cloud, only a sealed change
    const plain = await app.inject({ method: 'POST', url: '/api/live/sources', headers: admin.headers, payload: { name: 'Dewan', kind: 'laptop', type: 'rtmp' } });
    expect(plain.statusCode).toBe(400);
    const key = await app.inject({ method: 'GET', url: '/api/live/sources/external/ingest', headers: admin.headers });
    expect(key.statusCode).toBe(409);
    expect(key.json().code).toBe('at_surau_only');
    expect((await app.inject({ method: 'GET', url: '/api/live/sources' })).statusCode).toBeGreaterThanOrEqual(401);
  });
});
