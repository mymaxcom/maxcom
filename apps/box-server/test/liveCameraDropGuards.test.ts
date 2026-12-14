import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import type { ChildProcess } from 'node:child_process';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { LiveStartRequest } from '@surau/core';
import { putFeature } from '../src/settingsStore.ts';
import { LiveSessions } from '../src/live/sessions.ts';
import type { CameraSource } from '../src/live/sessions.ts';
import { createLiveSecrets } from '../src/live/mediamtx.ts';
import type { LiveRuntime } from '../src/live/mediamtx.ts';
import { Mixer } from '../src/live/mixer.ts';
import type { MixerOptions } from '../src/live/mixer.ts';
import { startLiveHarness } from './support/liveHarness.ts';
import type { LiveHarness } from './support/liveHarness.ts';

/* G2, G7: a camera that drops or goes quiet mid-live. The sessions run on a fake MediaMTX API with the REAL combiner
   class over a fake process (the earlier guards used a fake combiner), on a fake clock. No real camera, ffmpeg or network. */

vi.setConfig({ testTimeout: 40_000 });

const CAM_URL = 'rtsp://camuser:Cam-Pa55word9@192.0.2.60:554/stream1';
const LAST_TEST = { code: 'ok' as const, ok: true, at: '2026-11-05T11:00:00.000Z', hasAudio: true, codecs: ['H264', 'MPEG-4 Audio'], transport: 'tcp' as const };
const harnesses: LiveHarness[] = [];
afterEach(async () => {
  vi.restoreAllMocks();
  for (const h of harnesses.splice(0)) await h.close();
});

interface FakeApi {
  users: Map<string, { pass: string; permissions: Array<{ action: string; path?: string }>; ips?: string[] }>;
  patches: Array<{ path: string; patch: Record<string, unknown> }>;
  ready: Set<string>;
  tracks: Record<string, string[]>;
  removed: string[];
  failPatch: boolean;
  /** bytesReceived per path (the bitrate the monitor measures). */
  bytes: Record<string, number>;
}

function makeApi(): { api: FakeApi; impl: NonNullable<LiveRuntime['api']> } {
  const api: FakeApi = { users: new Map(), patches: [], ready: new Set(), tracks: {}, removed: [], failPatch: false, bytes: {} };
  const impl = {
    authUserAdd: async (u: { user: string; pass: string; permissions: Array<{ action: string; path?: string }>; ips?: string[] }) => {
      api.users.set(u.user, { pass: u.pass, permissions: u.permissions, ips: u.ips });
    },
    authUserRemove: async (user: string) => {
      api.users.delete(user);
      api.removed.push(user);
    },
    pathsPatch: async (path: string, patch: Record<string, unknown>) => {
      if (api.failPatch) throw new Error('mediamtx api: down');
      api.patches.push({ path, patch });
    },
    pathGet: async (name: string) => ({
      ready: api.ready.has(name),
      source: api.ready.has(name) ? { type: 'rtspSource', id: '' } : null,
      readers: 0,
      bytesReceived: api.bytes[name] ?? 0,
      tracks: api.tracks[name] ?? [],
    }),
    kickPublisher: async () => undefined,
    basicAuthHeader: () => 'Basic x',
  };
  return { api, impl: impl as unknown as NonNullable<LiveRuntime['api']> };
}


interface Fake extends EventEmitter {
  stdin: PassThrough;
  stdout: PassThrough;
  stderr: PassThrough;
  exitCode: number | null;
  signalCode: string | null;
  pid: number;
  kill: (sig?: string) => boolean;
}

async function rig() {
  const h = await startLiveHarness();
  harnesses.push(h);
  putFeature(h.app.surau.db, 'liveCamera', { enabled: true }, 'test', undefined, 'sdm');
  const { api, impl } = makeApi();
  const runtime = {
    tools: { mediamtx: 'mediamtx', ffmpeg: 'ffmpeg', missing: [], mediamtxTooOld: null },
    supervisor: { status: () => ({ running: true, restarts: 0 }) },
    api: impl,
    webrtcPort: 0,
    secrets: createLiveSecrets(),
    spawnListeners: new Set<() => void>(),
  } as unknown as LiveRuntime;
  const procs: Fake[] = [];
  const spawnFn = (): ChildProcess => {
    const f = new EventEmitter() as Fake;
    f.stdin = new PassThrough();
    f.stdout = new PassThrough();
    f.stderr = new PassThrough();
    f.exitCode = null;
    f.signalCode = null;
    f.pid = 7000 + procs.length;
    f.kill = () => {
      queueMicrotask(() => {
        f.exitCode = 0;
        f.emit('close', 0, null);
      });
      return true;
    };
    procs.push(f);
    return f as unknown as ChildProcess;
  };
  const camera = { record: { url: CAM_URL } as { url: string } | null };
  const source: CameraSource = { get: () => camera.record, get lastTest() { return LAST_TEST; } };
  const s = new LiveSessions({
    db: h.app.surau.db,
    now: h.clock.now,
    runtime,
    onKiosk: () => undefined,
    monitorMs: 3_600_000,
    camera: source,
    boxInput: () => null,
    mixerFactory: (mo: MixerOptions) => new Mixer({ ...mo, spawnFn, leveller: false, backoffBaseMs: 1, backoffMaxMs: 1 }),
    combiner: { fadeMs: 0 },
  });
  const req: LiveStartRequest = { kuliahId: h.kuliahId, source: 'web', outputs: { kiosk: true, youtube: false }, youtubeVia: 'box', video: 'external' };
  const up = (): void => {
    api.ready.add('surau-cam');
    api.ready.add('surau');
    api.tracks['surau-cam'] = ['H264', 'MPEG-4 Audio'];
  };
  const tick = async (ms = 0): Promise<void> => {
    h.clock.t += ms;
    await s.tick();
    await new Promise((r) => setTimeout(r, 2));
  };
  return { h, s, api, procs, up, tick, start: () => s.start(req, 'user:starter', 'dev-ipad', '192.0.2.5') };
}

const sec = (n: number): number => n * 1000;

describe('G2: a combiner that runs but publishes nothing is relaunched and the output comes back in under 40 s', () => {
  it('output bytes freeze while the combiner process stays alive: a kick, a new process, bytes grow again', async () => {
    const r = await rig();
    await r.start();
    r.up();
    r.api.bytes.surau = 1;
    r.api.bytes['surau-cam'] = 1;
    await r.tick();
    expect(r.procs).toHaveLength(1);
    // a healthy minute: the output grows
    for (let i = 0; i < 30; i++) {
      r.api.bytes.surau += 40_000;
      r.api.bytes['surau-cam'] += 40_000;
      r.procs[0]!.stdout.write(Buffer.alloc(64));
      await r.tick(sec(2));
    }
    expect(r.procs).toHaveLength(1);
    // the camera link drops and returns inside the camera's own reconnect: MediaMTX still says ready, but nothing flows out
    const frozenAt = r.h.clock.t;
    let publishedAgainAt: number | null = null;
    for (let i = 0; i < 25 && publishedAgainAt === null; i++) {
      await r.tick(sec(2));
      if (r.procs.length >= 2) {
        // the new process publishes
        r.api.bytes.surau += 40_000;
        publishedAgainAt = r.h.clock.t;
      }
    }
    expect(publishedAgainAt).not.toBeNull();
    expect(publishedAgainAt! - frozenAt).toBeLessThan(sec(40));
    expect(r.procs).toHaveLength(2);
    await r.s.stop(undefined, 'user:starter');
    await r.s.settled();
  });
});

describe('G7: the camera source drops and returns: the live reports it lost, then ready', () => {
  it('no_video_from_camera appears after the watchdog time and goes when the picture is back; the same live carries on', async () => {
    const r = await rig();
    const started = await r.start();
    r.up();
    await r.tick();
    expect(r.s.status().warnings).not.toContain('no_video_from_camera');
    r.api.ready.delete('surau-cam');
    await r.tick(sec(3));
    await r.tick(sec(15));
    expect(r.s.status().warnings).toContain('no_video_from_camera');
    r.api.ready.add('surau-cam');
    await r.tick(sec(3));
    await r.tick(sec(3));
    expect(r.s.status().warnings).not.toContain('no_video_from_camera');
    expect(r.s.status().session?.id).toBe(started.session.id);
    await r.s.stop(undefined, 'user:starter');
    await r.s.settled();
  });
});
