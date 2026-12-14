import { PassThrough } from 'node:stream';
import { afterEach, describe, expect, it } from 'vitest';
import type { AddedAudioId, CapabilityReason } from '@surau/core';
import { LIVE_WARNINGS } from '@surau/core';
import { putFeature } from '../src/settingsStore.ts';
import { LiveSessions } from '../src/live/sessions.ts';
import type { CapabilityHooks, MixerLike, SoloLike } from '../src/live/sessions.ts';
import type { Relay, RelayStatus } from '../src/live/relay.ts';
import { createLiveSecrets } from '../src/live/mediamtx.ts';
import type { LiveRuntime } from '../src/live/mediamtx.ts';
import type { MixerOptions, MixerStartConfig, MixerStatus, VolumeTarget } from '../src/live/mixer.ts';
import type { SoloCombinerOptions } from '../src/live/soloCombiner.ts';
import { startLiveHarness } from './support/liveHarness.ts';
import type { LiveHarness } from './support/liveHarness.ts';

/* 2026.12.1 Box capability: the level in the live (re-encode allowed or not, the pip reason) and the guard of the
   re-encoding YouTube relay. Sessions on a fake MediaMTX API, fake combiners and a fake relay. Test values only. */

const CAM_URL = 'rtsp://camuser:Cam-Pa55word9@192.0.2.60:554/stream1';
const harnesses: LiveHarness[] = [];
afterEach(async () => {
  for (const h of harnesses.splice(0)) await h.close();
});

class FakeMixer implements MixerLike {
  readonly monitor = new PassThrough();
  cfg: MixerStartConfig | null = null;
  readonly o: MixerOptions;
  constructor(o: MixerOptions) {
    this.o = o;
  }
  start(cfg: MixerStartConfig): void {
    this.cfg = cfg;
  }
  async setDelay(_id: AddedAudioId, _ms: number): Promise<void> {}
  async setVolume(_id: VolumeTarget, _pct: number): Promise<void> {}
  async stop(): Promise<void> {}
  kick(): void {}
  status(): MixerStatus {
    return { state: 'running', restarts: 0, lastError: null, stderrTail: [], unit: this.cfg?.unit ?? 'camera', channels: ['unit'], missing: [], commandsSent: 0, lastCommandError: null, stalls: 0, lastStall: null };
  }
}

class FakeSolo extends FakeMixer implements SoloLike {
  constructor(o: SoloCombinerOptions) {
    super(o as unknown as MixerOptions);
  }
  drops(): number {
    return 0;
  }
}

class FakeRelay {
  st: RelayStatus = { state: 'running', restarts: 0, lastError: null, bitrateKbps: null, speed: 1, dropFrames: null, behindSeconds: null, recentSpeed: 1, quality: 'full', plannedRestarts: 0, stderrTail: [] };
  startOpts: Record<string, unknown> | null = null;
  stepDowns = 0;
  start(o: Record<string, unknown>): void {
    this.startOpts = o;
  }
  status(): RelayStatus {
    return { ...this.st };
  }
  setQuality(): void {}
  stepDownToCopy(): boolean {
    if (this.startOpts?.relayVideo !== 'reencode' || this.stepDowns > 0) return false;
    this.stepDowns++;
    return true;
  }
  readPassword(): string {
    return 'relaypass';
  }
  async stop(): Promise<void> {}
}

function makeApi() {
  const ready = new Set<string>();
  let bytes = 0;
  const out = new Map<string, number>();
  const impl = {
    authUserAdd: async () => undefined,
    authUserRemove: async () => undefined,
    pathsPatch: async () => undefined,
    pathGet: async (name: string) => {
      const n = (out.get(name) ?? 0) + 50_000;
      out.set(name, n);
      return { ready: ready.has(name), source: ready.has(name) ? { type: 'rtspSource', id: '' } : null, readers: 0, bytesReceived: name === 'surau-cam' ? (bytes += 100_000) : n, tracks: name === 'surau-cam' ? ['H264', 'MPEG-4 Audio'] : [] };
    },
    kickPublisher: async () => undefined,
    basicAuthHeader: () => 'Basic x',
  };
  return { ready, impl: impl as unknown as NonNullable<LiveRuntime['api']> };
}

const MIX_CAM = { camera: { enabled: true, volume: 100 }, deviceMic: { enabled: false, volume: 100 }, boxInput: { enabled: false, volume: 100 } };

interface Hooks extends CapabilityHooks {
  reencode: boolean;
  reason: CapabilityReason | null;
  starts: number;
  noted: number;
}

function hooks(reencode = true, reason: CapabilityReason | null = 'not_measured'): Hooks {
  const h: Hooks = {
    reencode,
    reason,
    starts: 0,
    noted: 0,
    allows: (level) => (level === 'reencode' ? h.reencode : false),
    pipReason: () => h.reason,
    liveStarting: () => void h.starts++,
    noteStepDown: () => void h.noted++,
  };
  return h;
}

async function guardRig(o: { relayVideo?: 'copy' | 'reencode'; cap?: Hooks; loop?: { ms: number | null; p99?: number | null } } = {}) {
  const h = await startLiveHarness();
  harnesses.push(h);
  putFeature(h.app.surau.db, 'liveCamera', { enabled: true }, 'test', undefined, 'sdm');
  const api = makeApi();
  const runtime = {
    tools: { mediamtx: 'mediamtx', ffmpeg: 'ffmpeg', missing: [], mediamtxTooOld: null },
    supervisor: { status: () => ({ running: true, restarts: 0 }) },
    api: api.impl,
    webrtcPort: 0,
    secrets: createLiveSecrets(),
    spawnListeners: new Set<() => void>(),
  } as unknown as LiveRuntime;
  const relays: FakeRelay[] = [];
  const logged: Array<{ kind: string; fields: Record<string, unknown> | undefined }> = [];
  const cap = o.cap ?? hooks();
  const loop = o.loop ?? { ms: 5 };
  const s = new LiveSessions({
    db: h.app.surau.db,
    now: h.clock.now,
    runtime,
    onKiosk: () => undefined,
    monitorMs: 3_600_000,
    camera: { get: () => ({ url: CAM_URL }) as never, lastTest: null },
    youtube: {
      signedIn: () => true,
      createBroadcastFor: async () => ({ broadcastId: 'bc1', watchUrl: 'https://youtu.be/bc1', key: 'abcd-efgh-ijkl-mnop-qrst' }),
      complete: async () => undefined,
      status: () => ({ signedIn: true, channelTitle: 'Surau', broadcastId: 'bc1', state: 'created', health: null, watchUrl: null, lastError: null }),
    },
    youtubeGraceMs: 0,
    dataDir: h.dataDir,
    lowEncoderProbe: async () => null,
    encoderProbe: async () => true,
    liveLog: { event: (kind: string, fields?: Record<string, unknown>) => void logged.push({ kind, fields }), line: () => undefined, setSecrets: () => undefined },
    relayFactory: () => {
      const f = new FakeRelay();
      relays.push(f);
      return f as unknown as Relay;
    },
    mixerFactory: (mo) => new FakeMixer(mo),
    soloFactory: (so) => new FakeSolo(so),
    combiner: { fadeMs: 0 },
    capability: cap,
    loopDelay: { p99Ms: () => loop.p99 ?? loop.ms, p90Ms: () => loop.ms },
  });
  putFeature(h.app.surau.db, 'liveYoutube', { enabled: true, relayVideo: o.relayVideo ?? 'reencode' }, 'test', undefined, 'sdm');
  // the libx264 probe answers before the start (as at boot)
  s.warmEncoderProbe();
  await new Promise((x) => setTimeout(x, 5));
  await s.start({ kuliahId: h.kuliahId, source: 'web', outputs: { kiosk: true, youtube: true }, youtubeVia: 'box', video: 'external', audio: MIX_CAM as never }, 'user:starter', 'dev-ipad', '192.0.2.5');
  for (let i = 0; i < 200 && relays.length === 0; i++) await new Promise((x) => setTimeout(x, 5));
  api.ready.add('surau-cam');
  api.ready.add('surau');
  const tick = async (ms = 2000): Promise<void> => {
    h.clock.t += ms;
    await s.tick();
  };
  await tick(0);
  const events = (name: string): Array<Record<string, unknown> | undefined> => logged.filter((e) => e.kind === name).map((e) => e.fields);
  return { s, relays, tick, events, cap, loop };
}

describe('the level in the live', () => {
  it('the warning code of the guard is a known live warning', () => {
    expect(LIVE_WARNINGS).toContain('reencode_stepped_down');
  });

  it('a start tells the capability service at once (a running trial stops)', async () => {
    const { cap } = await guardRig();
    expect(cap.starts).toBeGreaterThanOrEqual(1);
  });

  it('a start that is refused (another device holds the live) does not stop a trial', async () => {
    const { s, cap } = await guardRig();
    const before = cap.starts;
    await expect(s.start({ kuliahId: null, source: 'web', outputs: { kiosk: true, youtube: false }, video: 'external', audio: MIX_CAM as never } as never, 'user:other', 'dev-other', '192.0.2.6')).rejects.toMatchObject({ code: 'live_busy' });
    expect(cap.starts).toBe(before);
  });

  it('a level under reencode: "Kod semula" relays the picture as it is, with the existing warning; relayReencode is false', async () => {
    const { s, relays } = await guardRig({ cap: hooks(false, 'box_slow') });
    expect(relays[0]!.startOpts?.relayVideo).toBe('copy');
    expect(s.status().warnings).toContain('reencode_unsupported');
    expect(s.relayReencodeCapable()).toBe(false);
  });

  it('a level that allows reencode keeps re-encoding; relayReencode is true', async () => {
    const { s, relays } = await guardRig();
    expect(relays[0]!.startOpts?.relayVideo).toBe('reencode');
    expect(s.relayReencodeCapable()).toBe(true);
    expect(s.status().warnings).not.toContain('reencode_unsupported');
  });

  it('canPip stays false and pipReason carries the capability reason', async () => {
    const { s } = await guardRig({ cap: hooks(true, 'few_processors') });
    expect(s.status().picture).toMatchObject({ canPip: false, pipReason: 'few_processors' });
  });

  it('a capability service that throws never touches the live (re-encode stands on the probe)', async () => {
    const broken: Hooks = { ...hooks(), allows: () => { throw new Error('x'); }, pipReason: () => { throw new Error('y'); }, liveStarting: () => { throw new Error('z'); } };
    const { s, relays } = await guardRig({ cap: broken });
    expect(relays[0]!.startOpts?.relayVideo).toBe('reencode');
    expect(s.status().picture?.canPip).toBe(false);
  });
});

describe('the guard of the re-encoding relay', () => {
  it('the encoder behind for 5 s without a break steps down to copy once, with a warning, an event and a count', async () => {
    const { s, relays, tick, events, cap } = await guardRig();
    const relay = relays[0]!;
    relay.st.recentSpeed = 0.6;
    await tick(); // trouble seen
    await tick(); // 2 s
    expect(relay.stepDowns).toBe(0);
    await tick(); // 4 s
    expect(relay.stepDowns).toBe(0);
    await tick(); // 6 s
    expect(relay.stepDowns).toBe(1);
    expect(s.status().warnings).toContain('reencode_stepped_down');
    expect(events('capability_step_down')).toEqual([expect.objectContaining({ reason: 'encoder_behind' })]);
    expect(cap.noted).toBe(1);
    // never again in the same live
    for (let i = 0; i < 6; i++) await tick();
    expect(relay.stepDowns).toBe(1);
    expect(cap.noted).toBe(1);
  });

  it('trouble that breaks before 5 s steps nothing down', async () => {
    const { relays, tick } = await guardRig();
    const relay = relays[0]!;
    for (let i = 0; i < 6; i++) {
      relay.st.recentSpeed = i % 3 === 2 ? 1 : 0.6;
      await tick();
    }
    expect(relay.stepDowns).toBe(0);
  });

  it('the Box itself slow (event-loop delay over the limit) for 5 s steps down too', async () => {
    const loop = { ms: 5 as number | null };
    const { relays, tick, events } = await guardRig({ loop });
    loop.ms = 180;
    for (let i = 0; i < 4; i++) await tick();
    expect(relays[0]!.stepDowns).toBe(1);
    expect(events('capability_step_down')[0]).toMatchObject({ reason: 'box_slow' });
  });

  it('judges the encoder by its recent speed, not by the whole-run average (late trouble after a long healthy run)', async () => {
    const { relays, tick, events } = await guardRig();
    const relay = relays[0]!;
    relay.st.speed = 0.999; // an hour of 1.0 then 0.5 still averages near 1
    relay.st.recentSpeed = 0.5;
    for (let i = 0; i < 5; i++) await tick();
    expect(relay.stepDowns).toBe(1);
    expect(events('capability_step_down')[0]).toMatchObject({ reason: 'encoder_behind' });
  });

  it('a low whole-run average with a healthy recent speed (the run caught up) steps nothing down', async () => {
    const { relays, tick } = await guardRig();
    relays[0]!.st.speed = 0.7;
    relays[0]!.st.recentSpeed = 1;
    for (let i = 0; i < 8; i++) await tick();
    expect(relays[0]!.stepDowns).toBe(0);
  });

  it('no recent speed yet (a young run) is no trouble', async () => {
    const { relays, tick } = await guardRig();
    relays[0]!.st.speed = 0.4;
    relays[0]!.st.recentSpeed = null;
    for (let i = 0; i < 8; i++) await tick();
    expect(relays[0]!.stepDowns).toBe(0);
  });

  it('a single slow sample a second (one 120 ms pause: p99 high, p90 low) steps nothing down', async () => {
    const loop = { ms: 8 as number | null, p99: 120 as number | null };
    const { relays, tick } = await guardRig({ loop });
    for (let i = 0; i < 8; i++) await tick();
    expect(relays[0]!.stepDowns).toBe(0);
  });

  it('a relay that copies already is never touched', async () => {
    const { relays, tick, cap } = await guardRig({ relayVideo: 'copy' });
    relays[0]!.st.recentSpeed = 0.3;
    for (let i = 0; i < 6; i++) await tick();
    expect(relays[0]!.stepDowns).toBe(0);
    expect(cap.noted).toBe(0);
  });

  it('a relay that is not running (restarting, failed) is not judged by its speed', async () => {
    const { relays, tick } = await guardRig();
    relays[0]!.st.state = 'retrying';
    relays[0]!.st.recentSpeed = 0.2;
    for (let i = 0; i < 6; i++) await tick();
    expect(relays[0]!.stepDowns).toBe(0);
  });
});
