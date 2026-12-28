// `GET /api/live/picture/sources` (2026.12.1): the offered saved sources for the Live screen picker, for live:control. A
// row holds an id, a name, the kind, type, mode and state and nothing else: never an address, login, key or setting.

import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.ts';
import { loginAs } from './authHelpers.ts';
import { startLiveHarness } from './support/liveHarness.ts';
import type { LiveHarness } from './support/liveHarness.ts';

const LAN = '10.168.1.40';
const harnesses: LiveHarness[] = [];
const apps: FastifyInstance[] = [];
const dirs: string[] = [];
afterEach(async () => {
  for (const h of harnesses.splice(0)) await h.close();
  for (const a of apps.splice(0)) await a.close();
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

const call = (app: FastifyInstance, method: 'GET' | 'POST' | 'PUT', url: string, headers: Record<string, string>, payload?: object) =>
  app.inject({ method, url, headers, remoteAddress: LAN, ...(payload !== undefined ? { payload } : {}) });

const ROW_KEYS = ['id', 'kind', 'mode', 'name', 'state', 'type'];

describe('GET /api/live/picture/sources', () => {
  it('a live:control person gets the offered sources, trimmed, in list order, and nothing else', async () => {
    const h = await startLiveHarness();
    harnesses.push(h);
    const admin = await loginAs(h.app, 'admin');
    const live = await loginAs(h.app, 'live');
    const mimbar = (await call(h.app, 'POST', '/api/live/sources', admin.headers, { name: 'Kamera Mimbar', kind: 'ipCamera', type: 'rtsp', url: 'rtsp://viewer:lihat123@10.168.1.20:554/main' })).json();
    const laptop = (await call(h.app, 'POST', '/api/live/sources', admin.headers, { name: 'Laptop Slaid', kind: 'laptop', type: 'rtmp' })).json();
    const stor = (await call(h.app, 'POST', '/api/live/sources', admin.headers, { name: 'Kamera Stor', kind: 'ipCamera', type: 'rtsp', url: 'rtsp://viewer:rahsia99@10.168.1.21:554/x' })).json();
    expect((await call(h.app, 'PUT', `/api/live/sources/${stor.id}`, admin.headers, { enabled: false })).statusCode).toBe(200);

    const r = await call(h.app, 'GET', '/api/live/picture/sources', live.headers);
    expect(r.statusCode).toBe(200);
    expect(r.headers['cache-control']).toBe('no-store');
    const rows = r.json().sources as Array<Record<string, unknown>>;
    expect(Object.keys(r.json())).toEqual(['sources']);
    expect(rows.map((x) => x.id)).toEqual([mimbar.id, laptop.id]);
    expect(rows.map((x) => x.name)).toEqual(['Kamera Mimbar', 'Laptop Slaid']);
    for (const row of rows) expect(Object.keys(row).sort()).toEqual(ROW_KEYS);
    expect(rows[0]).toMatchObject({ kind: 'ipCamera', type: 'rtsp', mode: 'pull', state: 'unknown' });
    expect(rows[1]).toMatchObject({ kind: 'laptop', type: 'rtmp', mode: 'push' });
    // a source that is not offered is absent, and no secret or address is anywhere in the answer
    expect(rows.some((x) => x.id === stor.id)).toBe(false);
    for (const secret of ['lihat123', 'rahsia99', '10.168.1.20', '10.168.1.21', 'rtsp://', 'hasPassword', 'username', 'slot', 'lastTest', 'control', 'url']) {
      expect(r.body, secret).not.toContain(secret);
    }
    // the full list stays for live:settings only
    expect((await call(h.app, 'GET', '/api/live/sources', live.headers)).statusCode).toBe(200); // the live role holds live:settings today
  });

  it('a saved camera that does not answer is told unreachable, asked only by this list, and not again for some seconds', async () => {
    const asked: string[] = [];
    let up = false;
    const h = await startLiveHarness({ live: { probeTcp: async (host, port) => (asked.push(`${host}:${port}`), up) } });
    harnesses.push(h);
    const admin = await loginAs(h.app, 'admin');
    const live = await loginAs(h.app, 'live');
    await call(h.app, 'POST', '/api/live/sources', admin.headers, { name: 'Kamera Surau Contoh', kind: 'ipCamera', type: 'rtsp', url: 'rtsp://viewer:lihat123@10.168.1.20/main' });
    await call(h.app, 'POST', '/api/live/sources', admin.headers, { name: 'Laptop Slaid', kind: 'laptop', type: 'rtmp' });
    await call(h.app, 'GET', '/api/live/status', live.headers);
    expect(asked).toEqual([]);
    const rows = async () => (await call(h.app, 'GET', '/api/live/picture/sources', live.headers)).json().sources as Array<{ state: string }>;
    expect((await rows())[0]!.state).toBe('unreachable');
    expect((await rows())[0]!.state).toBe('unreachable');
    expect(asked).toEqual(['10.168.1.20:554']);
  });

  it('a person without live:control is refused', async () => {
    const h = await startLiveHarness();
    harnesses.push(h);
    const media = await loginAs(h.app, 'media');
    expect((await call(h.app, 'GET', '/api/live/picture/sources', media.headers)).statusCode).toBe(403);
    expect((await h.app.inject({ method: 'GET', url: '/api/live/picture/sources' })).statusCode).toBe(403);
  });

  it('the cloud role does not serve it', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'surau-picsrc-'));
    dirs.push(dir);
    const app = buildApp(join(dir, 'cloud.db'), { dataDir: dir, role: 'cloud', boxId: 'c'.repeat(16) });
    apps.push(app);
    const admin = await loginAs(app, 'admin');
    expect((await app.inject({ method: 'GET', url: '/api/live/picture/sources', headers: admin.headers })).statusCode).toBe(404);
  });
});
