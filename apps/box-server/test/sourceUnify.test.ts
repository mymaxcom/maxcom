// N2 (2026.12.1 redesign): one source system. The first camera (`external`) has ONE name (the setting liveCamera.name
// and the source's name are the same value), the old /api/live/camera routes and the sources routes show the same camera,
// the search is on the sources routes too, and data written by build 6 (and by 3283ccc7) is read back with nothing lost.

import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { CameraStore } from '../src/live/camera.ts';
import { SourceStore } from '../src/live/sourceStore.ts';
import { loginAs } from './authHelpers.ts';
import { startLiveHarness } from './support/liveHarness.ts';
import type { LiveHarness } from './support/liveHarness.ts';

const LAN = '10.168.1.40';
const ADDRESS = 'rtsp://viewer:lihat123@10.168.1.20:554/main';

const harnesses: LiveHarness[] = [];
const dirs: string[] = [];
afterEach(async () => {
  for (const h of harnesses.splice(0)) await h.close();
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

const call = (app: FastifyInstance, method: 'GET' | 'PUT' | 'POST' | 'DELETE', url: string, headers: Record<string, string>, payload?: object) =>
  app.inject({ method, url, headers, remoteAddress: LAN, ...(payload !== undefined ? { payload } : {}) });

function store(name: { v: string }, writes: string[] = [], dir?: string): { s: SourceStore; dir: string } {
  const d = dir ?? mkdtempSync(join(tmpdir(), 'srcunify-'));
  if (dir === undefined) dirs.push(d);
  const s = new SourceStore(d, { boxIps: [LAN], legacyName: () => name.v, setLegacyName: (n) => void (name.v = n, writes.push(n)) });
  return { s, dir: d };
}

describe('the first camera has one name', () => {
  it('the default setting name leaves the stored name alone; a name in the setting shows at every read', () => {
    const name = { v: 'Kamera luaran' };
    const { s } = store(name);
    s.legacy().save({ url: ADDRESS });
    expect(s.get('external')?.name).toBe('Kamera');
    name.v = 'Kamera Mimbar';
    expect(s.get('external')?.name).toBe('Kamera Mimbar');
    expect(s.list()[0]!.name).toBe('Kamera Mimbar');
    expect(s.listMasked(() => 'unknown')[0]!.name).toBe('Kamera Mimbar');
  });

  it('a rename through the sources writes the setting, and the list still holds the name', () => {
    const name = { v: 'Kamera luaran' };
    const writes: string[] = [];
    const { s, dir } = store(name, writes);
    s.legacy().save({ url: ADDRESS });
    s.update('external', { name: 'Dewan' });
    expect(writes).toEqual(['Dewan']);
    expect(name.v).toBe('Dewan');
    // a store with no binding (an older build) still reads the same name from the list
    expect(new SourceStore(dir, { boxIps: [LAN] }).get('external')?.name).toBe('Dewan');
  });

  it('a setting that cannot be written refuses the rename and changes nothing', () => {
    const dir = mkdtempSync(join(tmpdir(), 'srcunify-'));
    dirs.push(dir);
    const s = new SourceStore(dir, { boxIps: [LAN], legacyName: () => 'Kamera luaran', setLegacyName: () => { throw new Error('down'); } });
    s.legacy().save({ url: ADDRESS });
    expect(() => s.update('external', { name: 'Dewan' })).toThrow();
    expect(s.get('external')?.name).toBe('Kamera');
  });

  it('upgrade: a camera renamed on the build 6 page keeps its name, and the setting follows it once', () => {
    const dir = mkdtempSync(join(tmpdir(), 'srcunify-'));
    dirs.push(dir);
    // build 6 data: the camera, renamed through the sources page (no binding then)
    const old = new SourceStore(dir, { boxIps: [LAN] });
    old.legacy().save({ url: ADDRESS });
    old.update('external', { name: 'Kamera Mimbar' });
    const name = { v: 'Kamera luaran' };
    const { s } = store(name, [], dir);
    expect(s.get('external')?.name).toBe('Kamera Mimbar');
    s.adoptLegacyName();
    expect(name.v).toBe('Kamera Mimbar');
    // the address, login and the other fields are all still there
    expect(s.get('external')?.camera?.url).toContain('10.168.1.20');
    // a second call changes nothing
    name.v = 'Lain';
    s.adoptLegacyName();
    expect(name.v).toBe('Lain');
  });

  it('upgrade: a name the old form put in the setting shows on the sources page, the address is untouched', () => {
    const dir = mkdtempSync(join(tmpdir(), 'srcunify-'));
    dirs.push(dir);
    // data of build 6 written only by the old store (an older build or the old card): the list is not there yet
    new CameraStore(dir, { boxIps: [LAN] }).save({ url: ADDRESS });
    const name = { v: 'Surau Tengah' };
    const { s } = store(name, [], dir);
    s.adoptLegacyName();
    expect(name.v).toBe('Surau Tengah');
    expect(s.get('external')).toMatchObject({ name: 'Surau Tengah', mode: 'pull', type: 'rtsp' });
    expect(s.get('external')?.camera?.url).toBe(ADDRESS);
  });
});

describe('the old camera routes and the sources routes are one system', () => {
  it('the same first camera, the same name through both, and the setting in step', async () => {
    const h = await startLiveHarness();
    harnesses.push(h);
    const admin = await loginAs(h.app, 'admin');
    expect((await call(h.app, 'PUT', '/api/live/camera', admin.headers, { url: ADDRESS })).statusCode).toBe(200);
    const list = async (): Promise<Array<{ id: string; name: string; url: string }>> => (await call(h.app, 'GET', '/api/live/sources', admin.headers)).json().sources;
    const ext = (await list()).find((s) => s.id === 'external')!;
    expect(ext.url).not.toContain('lihat123');
    expect((await call(h.app, 'GET', '/api/live/camera', admin.headers)).json().url).toBe(ext.url);
    // renamed on the sources page: the old setting follows
    expect((await call(h.app, 'PUT', '/api/live/sources/external', admin.headers, { name: 'Dewan' })).statusCode).toBe(200);
    const settings = async (): Promise<{ liveCamera: { name: string } }> => (await call(h.app, 'GET', '/api/settings', admin.headers)).json();
    expect((await settings()).liveCamera.name).toBe('Dewan');
    // renamed in the old form: the sources page follows
    expect((await call(h.app, 'PUT', '/api/settings/liveCamera', admin.headers, { name: 'Mihrab' })).statusCode).toBe(200);
    expect((await list()).find((s) => s.id === 'external')!.name).toBe('Mihrab');
    // removed through the sources routes: the old route says there is none
    expect((await call(h.app, 'DELETE', '/api/live/sources/external', admin.headers)).statusCode).toBeLessThan(300);
    expect((await call(h.app, 'GET', '/api/live/camera', admin.headers)).json().url ?? '').toBe('');
    // the old file in the old format is still written for a downgrade
    expect(readFileSync(join(h.dataDir, 'secret', 'live-sources.json'), 'utf8').length).toBeGreaterThan(10);
  });

  it('the search is on the sources routes too, for live:settings only', async () => {
    const h = await startLiveHarness();
    harnesses.push(h);
    const none = await loginAs(h.app, 'ajk');
    expect((await call(h.app, 'POST', '/api/live/sources/discover', none.headers, {})).statusCode).toBe(403);
    expect((await call(h.app, 'POST', '/api/live/sources/discover/fill', none.headers, { ip: '10.168.1.20' })).statusCode).toBe(403);
    const admin = await loginAs(h.app, 'admin');
    const fill = await call(h.app, 'POST', '/api/live/sources/discover/fill', admin.headers, { ip: 5 });
    // the same handler as the old route: a bad body is the same 400 with its code
    expect(fill.statusCode).toBe(400);
    expect(fill.json().code).toBe('bad_address');
  });
});

void writeFileSync;
