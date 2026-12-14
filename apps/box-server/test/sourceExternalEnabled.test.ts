// Audit 1, M3: the saved camera `external` has ONE "on" switch, the setting `liveCamera.enabled` (the one the old app and
// the cloud card write, and the one a start reads). The source's own "Tawarkan" switch for `external` is that setting:
// reading it gives the setting, writing it writes the setting. Every other source keeps its own flag.

import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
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

const call = (app: FastifyInstance, method: 'GET' | 'PUT' | 'POST', url: string, headers: Record<string, string>, payload?: object) =>
  app.inject({ method, url, headers, remoteAddress: LAN, ...(payload !== undefined ? { payload } : {}) });

describe('source external has one "on" switch (the setting liveCamera.enabled)', () => {
  it('a surau that saved its camera with the setting off: switching "Tawarkan" on offers it, and the old setting says on', async () => {
    const h = await startLiveHarness();
    harnesses.push(h);
    const admin = await loginAs(h.app, 'admin');
    const live = await loginAs(h.app, 'live');
    // build 6: the camera saved, the setting off (the default)
    expect((await call(h.app, 'PUT', '/api/live/camera', admin.headers, { url: ADDRESS })).statusCode).toBe(200);
    expect((await call(h.app, 'PUT', '/api/settings/liveCamera', admin.headers, { enabled: false })).statusCode).toBe(200);
    const settingOf = async (): Promise<boolean> => ((await call(h.app, 'GET', '/api/settings', admin.headers)).json() as { liveCamera: { enabled: boolean } }).liveCamera.enabled;
    const offered = async (): Promise<string[]> => ((await call(h.app, 'GET', '/api/live/picture/sources', live.headers)).json().sources as Array<{ id: string }>).map((s) => s.id);
    const listed = async (): Promise<boolean> => ((await call(h.app, 'GET', '/api/live/sources', admin.headers)).json().sources as Array<{ id: string; enabled: boolean }>).find((s) => s.id === 'external')!.enabled;
    expect(await settingOf()).toBe(false);
    expect(await listed()).toBe(false);
    expect(await offered()).toEqual([]);

    // the new page: "Tawarkan" on
    expect((await call(h.app, 'PUT', '/api/live/sources/external', admin.headers, { enabled: true })).statusCode).toBe(200);
    expect(await settingOf()).toBe(true);
    expect(await listed()).toBe(true);
    expect(await offered()).toEqual(['external']);

    // and off again: the setting follows, the picker drops it
    expect((await call(h.app, 'PUT', '/api/live/sources/external', admin.headers, { enabled: false })).statusCode).toBe(200);
    expect(await settingOf()).toBe(false);
    expect(await listed()).toBe(false);
    expect(await offered()).toEqual([]);

    // an old app (or the cloud card) switches the setting: the page and the picker follow, with no second switch to disagree
    expect((await call(h.app, 'PUT', '/api/settings/liveCamera', admin.headers, { enabled: true })).statusCode).toBe(200);
    expect(await listed()).toBe(true);
    expect(await offered()).toEqual(['external']);
    // a second saved source keeps its own flag, which the setting does not touch
    const other = (await call(h.app, 'POST', '/api/live/sources', admin.headers, { name: 'Kamera Stor', kind: 'ipCamera', type: 'rtsp', url: 'rtsp://viewer:rahsia99@10.168.1.21:554/x' })).json();
    expect((await call(h.app, 'PUT', `/api/live/sources/${other.id}`, admin.headers, { enabled: false })).statusCode).toBe(200);
    expect(await settingOf()).toBe(true);
    expect(await offered()).toEqual(['external']);
  });
});

describe('SourceStore with the setting bound', () => {
  function mk(on: { v: boolean }, writes: boolean[]): SourceStore {
    const dir = mkdtempSync(join(tmpdir(), 'extenabled-'));
    dirs.push(dir);
    const s = new SourceStore(dir, {
      boxIps: [LAN],
      legacyEnabled: () => on.v,
      setLegacyEnabled: (v) => {
        writes.push(v);
        on.v = v;
      },
    });
    s.legacy().save({ url: ADDRESS });
    return s;
  }

  it('reads the setting for external at every read, and writes it when the page switches it', () => {
    const on = { v: false };
    const writes: boolean[] = [];
    const s = mk(on, writes);
    expect(s.get('external')?.enabled).toBe(false);
    on.v = true;
    expect(s.get('external')?.enabled).toBe(true);
    expect(s.list()[0]!.enabled).toBe(true);
    expect(s.listMasked(() => 'unknown')[0]!.enabled).toBe(true);
    s.update('external', { enabled: false });
    expect(writes).toEqual([false]);
    expect(s.get('external')?.enabled).toBe(false);
    // a rename does not touch the "on" setting (the name has its own, N2)
    s.update('external', { name: 'Kamera Mimbar' });
    expect(writes).toEqual([false]);
    expect(existsSync(dirs[0]!)).toBe(true);
  });

  it('a setting that cannot be written refuses the change and leaves the list as it was', () => {
    const dir = mkdtempSync(join(tmpdir(), 'extenabled-'));
    dirs.push(dir);
    const s = new SourceStore(dir, {
      boxIps: [LAN],
      legacyEnabled: () => false,
      setLegacyEnabled: () => {
        throw new Error('settings down');
      },
    });
    s.legacy().save({ url: ADDRESS });
    expect(() => s.update('external', { enabled: true, name: 'Nama baru' })).toThrow();
    expect(s.get('external')).toMatchObject({ enabled: false, name: 'Kamera' });
  });
});
