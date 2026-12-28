import { mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync, utimesSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { BoxFacts, BoxLevel, TrialNumbers } from '@surau/core';
import { CapabilityService } from '../src/live/capability.ts';
import type { CapabilityServiceDeps } from '../src/live/capability.ts';
import { TrialAborted } from '../src/live/capabilityTrial.ts';
import type { TrialRunner, TrialSpec } from '../src/live/capabilityTrial.ts';
import { CAPABILITY_FILE_VERSION, capabilityPath, readCapability, takeCapabilityLock, writeCapability } from '../src/live/capabilityStore.ts';
import type { CapabilityFingerprint } from '../src/live/capabilityStore.ts';

const dirs: string[] = [];
function dataDir(): string {
  const d = mkdtempSync(join(tmpdir(), 'cap-svc-'));
  dirs.push(d);
  return d;
}
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
  vi.restoreAllMocks();
});

/** The budget's clock, moved only by the test (a fake run or read uses it up). */
function fakeClock(): { pass: (ms: number) => void; used: () => number } {
  const t0 = Date.parse('2026-12-28T00:00:00Z');
  let t = t0;
  vi.spyOn(Date, 'now').mockImplementation(() => t);
  return { pass: (ms) => (t += ms), used: () => t - t0 };
}

const STRONG: BoxFacts = { platform: 'win32', logicalProcessors: 8, memoryBytes: 16 * 1024 ** 3, ffmpeg: true, libx264: true, hardwareEncoder: 'h264_qsv' };
const FP: CapabilityFingerprint = { app: '2026.12.1', ffmpeg: '1-2', encoders: 'libx264,h264_qsv', cpu: 'cpu', memoryMb: 16384, graphics: '1.2', trial: 3 };

function good(spec: TrialSpec, speed = 2.4): TrialNumbers {
  const framesIn = spec.seconds * 25;
  return { outcome: 'done', encoder: spec.encoder, seconds: spec.seconds, framesIn, framesOut: framesIn, longestGapMs: 60, loopDelayP99Ms: 12, healthWorstMs: 20, freeMemoryMinBytes: 4 * 1024 ** 3, elapsedMs: Math.round((spec.seconds * 1000) / speed) };
}

interface Rig {
  svc: CapabilityService;
  runs: Array<{ spec: TrialSpec; deadlineMs: number }>;
  levels: BoxLevel[];
  state: { live: boolean; busy: string | null; facts: BoxFacts; fp: CapabilityFingerprint };
}

function rig(dir: string | null, over: Partial<CapabilityServiceDeps> = {}, runner?: TrialRunner): Rig {
  const runs: Rig['runs'] = [];
  const levels: BoxLevel[] = [];
  const state = { live: false, busy: null as string | null, facts: STRONG, fp: FP };
  const runTrial: TrialRunner = runner ?? (async (_ff, spec, ctx) => {
    runs.push({ spec, deadlineMs: ctx.deadlineMs });
    return good(spec);
  });
  const svc = new CapabilityService({
    dataDir: dir,
    ffmpegPath: () => 'C:/tools/ffmpeg.exe',
    isLive: () => state.live,
    busy: () => state.busy,
    healthUrl: () => null,
    runTrial,
    gather: async () => ({ facts: state.facts, fingerprint: state.fp }),
    onLevel: (l) => levels.push(l),
    startQuietMs: 0,
    tickMs: 3_600_000,
    log: () => undefined,
    ...over,
  });
  if (runner !== undefined) {
    // the runs of a custom runner are not recorded here
  }
  return { svc, runs, levels, state };
}

describe('CapabilityService: before and after the first trial', () => {
  it('a Box never measured runs at the level the facts allow (reencode), then the idle scheduler measures and reaches pip', async () => {
    const d = dataDir();
    const r = rig(d);
    expect(r.svc.status()).toBeNull();
    // unknown yet: the existing probes decide, nothing is refused by the level
    expect(r.svc.allows('reencode')).toBe(true);
    await r.svc.ready();
    expect(r.svc.status()).toMatchObject({ level: 'reencode', refused: [{ level: 'pip', reason: 'not_measured' }], measuredAt: null, measuring: null, limit: null, unreliable: false });
    expect(r.svc.pipReason()).toBe('not_measured');
    await r.svc.tick();
    expect(r.runs.map((x) => [x.spec.kind, x.spec.encoder, x.spec.seconds])).toEqual([
      ['reencode', 'libx264', 10],
      ['pip', 'libx264', 12],
    ]);
    expect(r.runs[1]!.spec).toMatchObject({ kind: 'pip', encoder: 'libx264', preset: 'superfast', seconds: 12 });
    const st = r.svc.status()!;
    expect(st.level).toBe('pip');
    expect(st.refused).toEqual([]);
    expect(st.measuredAt).not.toBeNull();
    expect(st.numbers?.pip?.framesOut).toBe(300);
    expect(st.numbers?.pip?.encoder).toBe('libx264');
    expect(st.facts).toEqual({ processors: 8, memoryMb: 16384, hardwareEncoder: 'h264_qsv' });
    expect(r.svc.pipReason()).toBeNull();
    expect(r.svc.youtubePreset()).toBe('superfast');
    expect(r.levels.at(-1)).toBe('pip');
    // stored, and not measured again while nothing changed
    expect(readCapability(d)?.level).toBe('pip');
    expect(readCapability(d)?.youtubePreset).toBe('superfast');
    await r.svc.tick();
    expect(r.runs.length).toBe(2);
    await r.svc.stop();
  });

  it('not within the quiet time after a start', async () => {
    const r = rig(dataDir(), { startQuietMs: 120_000 });
    await r.svc.ready();
    await r.svc.tick();
    expect(r.runs).toEqual([]);
    await r.svc.stop();
  });

  it('never while a live, an upload join or a store move runs; measured once idle', async () => {
    const r = rig(dataDir());
    await r.svc.ready();
    r.state.live = true;
    await r.svc.tick();
    r.state.live = false;
    r.state.busy = 'recording_join';
    await r.svc.tick();
    r.state.busy = 'store_move';
    await r.svc.tick();
    expect(r.runs).toEqual([]);
    r.state.busy = null;
    await r.svc.tick();
    expect(r.runs.length).toBe(2);
    await r.svc.stop();
  });

  it('a stored result with the same fingerprint is used at once and not measured again; a changed fingerprint measures again', async () => {
    const d = dataDir();
    const a = rig(d);
    await a.svc.ready();
    await a.svc.tick();
    await a.svc.stop();
    const b = rig(d);
    // the stored level stands even before the facts are read again
    expect(b.svc.status()?.level).toBe('pip');
    await b.svc.ready();
    await b.svc.tick();
    expect(b.runs).toEqual([]);
    await b.svc.stop();
    const c = rig(d);
    c.state.fp = { ...FP, app: '2026.12.2' };
    await c.svc.ready();
    // stale: the old numbers no longer count
    expect(c.svc.status()).toMatchObject({ level: 'reencode', measuredAt: null, numbers: null });
    await c.svc.tick();
    expect(c.runs.length).toBe(2);
    expect(c.svc.status()?.level).toBe('pip');
    await c.svc.stop();
  });

  it('a stored result from before the trial method was kept (no trial field) is stale and measured again', async () => {
    const d = dataDir();
    const a = rig(d);
    await a.svc.ready();
    await a.svc.tick();
    await a.svc.stop();
    const j = JSON.parse(readFileSync(capabilityPath(d), 'utf8')) as { fingerprint: Record<string, unknown> };
    delete j.fingerprint.trial;
    writeFileSync(capabilityPath(d), JSON.stringify(j));
    const b = rig(d);
    await b.svc.ready();
    expect(b.svc.status()).toMatchObject({ level: 'reencode', measuredAt: null, numbers: null });
    await b.svc.tick();
    expect(b.runs.length).toBe(2);
    expect(b.svc.status()?.level).toBe('pip');
    await b.svc.stop();
  });

  it('an unknown file version is measured again', async () => {
    const d = dataDir();
    mkdirSync(join(d, 'state'), { recursive: true });
    writeFileSync(capabilityPath(d), JSON.stringify({ version: 7, level: 'pip' }));
    const r = rig(d);
    await r.svc.ready();
    await r.svc.tick();
    expect(r.runs.length).toBe(2);
    await r.svc.stop();
  });
});

describe('CapabilityService: the pip trial chooses the x264 preset by its speed', () => {
  it('speed 2.4 with superfast: one pip run, the preset superfast is kept and readable', async () => {
    const d = dataDir();
    const pip: TrialSpec[] = [];
    const runner: TrialRunner = async (_ff, spec) => {
      if (spec.kind === 'pip') pip.push(spec);
      return good(spec, 2.4);
    };
    const r = rig(d, {}, runner);
    await r.svc.ready();
    await r.svc.tick();
    expect(pip).toHaveLength(1);
    expect(pip[0]).toMatchObject({ kind: 'pip', encoder: 'libx264', preset: 'superfast', seconds: 12 });
    expect(r.svc.status()?.level).toBe('pip');
    expect(r.svc.youtubePreset()).toBe('superfast');
    expect(readCapability(d)?.youtubePreset).toBe('superfast');
    await r.svc.stop();
  });

  it('1.6 with superfast then 2.3 with ultrafast: two pip runs, the preset ultrafast', async () => {
    const d = dataDir();
    const presets: string[] = [];
    const runner: TrialRunner = async (_ff, spec) => {
      if (spec.kind !== 'pip') return good(spec, 2.4);
      presets.push(spec.preset);
      return good(spec, spec.preset === 'superfast' ? 1.6 : 2.3);
    };
    const r = rig(d, {}, runner);
    await r.svc.ready();
    await r.svc.tick();
    expect(presets).toEqual(['superfast', 'ultrafast']);
    expect(r.svc.status()?.level).toBe('pip');
    expect(r.svc.youtubePreset()).toBe('ultrafast');
    expect(readCapability(d)?.youtubePreset).toBe('ultrafast');
    await r.svc.stop();
  });

  /** pip runs at these speeds; one under 2.0 is stopped at its deadline, as the real runner does. */
  const atSpeeds = (superfast: number, ultrafast: number, presets: string[] = [], over: Partial<TrialNumbers> = {}): TrialRunner => async (_ff, spec) => {
    if (spec.kind !== 'pip') return good(spec, 2.4);
    presets.push(spec.preset);
    const speed = spec.preset === 'superfast' ? superfast : ultrafast;
    const n = { ...good(spec, speed), ...over };
    if (speed >= 2.0) return n;
    const ran = spec.seconds / 2 + 4;
    return { ...n, outcome: 'timeout', framesOut: Math.min(n.framesIn - 1, Math.round(ran * speed * 25)), elapsedMs: ran * 1000 };
  };

  it('1.6 then 1.7: two pictures stay allowed (the TVs lay them out), only YouTube with two pictures is refused', async () => {
    const d = dataDir();
    const presets: string[] = [];
    const r = rig(d, {}, atSpeeds(1.6, 1.7, presets));
    await r.svc.ready();
    await r.svc.tick();
    expect(presets).toEqual(['superfast', 'ultrafast']);
    expect(r.svc.status()).toMatchObject({ level: 'pip', refused: [] });
    expect(r.svc.youtubePreset()).toBeNull();
    expect(r.svc.youtubeRefusal()).toBe('encoder_behind');
    expect(readCapability(d)?.youtubePreset).toBeNull();
    expect(readCapability(d)?.trials?.pip?.encoder).toBe('libx264');
    await r.svc.stop();
  });

  it('under real time with both presets: pip refused for being too slow', async () => {
    const r = rig(dataDir(), {}, atSpeeds(0.7, 0.9));
    await r.svc.ready();
    await r.svc.tick();
    expect(r.svc.status()).toMatchObject({ level: 'reencode', refused: [{ level: 'pip', reason: 'encoder_behind' }] });
    expect(r.svc.pipReason()).toBe('encoder_behind');
    expect(r.svc.youtubePreset()).toBeNull();
    await r.svc.stop();
  });

  it('YouTube is refused only on a measured result: not before a trial, not on a stale one', async () => {
    const d = dataDir();
    const r = rig(d, {}, atSpeeds(1.6, 1.7));
    await r.svc.ready();
    expect(r.svc.youtubeRefusal()).toBeNull();
    await r.svc.tick();
    await r.svc.stop();
    const b = rig(d);
    b.state.fp = { ...FP, app: '2026.12.2' };
    await b.svc.ready();
    expect(b.svc.youtubeRefusal()).toBeNull();
    await b.svc.stop();
  });

  it('the unpaced pip run loads every core: its loop, health and gap numbers are recorded and refuse nothing', async () => {
    const busy = { loopDelayP99Ms: 450, healthWorstMs: 900, longestGapMs: 700 };
    const r = rig(dataDir(), {}, atSpeeds(3, 3, [], busy));
    await r.svc.ready();
    await r.svc.tick();
    expect(r.svc.status()).toMatchObject({ level: 'pip', refused: [], numbers: { pip: busy } });
    expect(r.svc.youtubePreset()).toBe('superfast');
    await r.svc.stop();
  });

  it('worst case inside the setup budget: 12 s of facts, a reencode trial at its limit and both pip runs at theirs', async () => {
    const clock = fakeClock();
    const deadlines: number[] = [];
    const inner = atSpeeds(1.6, 1.7);
    const runner: TrialRunner = async (ff, spec, ctx) => {
      deadlines.push(ctx.deadlineMs);
      clock.pass(ctx.deadlineMs);
      return inner(ff, spec, ctx);
    };
    const r = rig(dataDir(), { gather: async () => (clock.pass(12_000), { facts: STRONG, fingerprint: FP }) }, runner);
    expect(await r.svc.measure({ budgetMs: 48_000, regather: true })).toBe('measured');
    expect(deadlines).toEqual([15_000, 10_000, 10_000]);
    expect(clock.used()).toBeLessThanOrEqual(48_000);
    expect(r.svc.status()).toMatchObject({ level: 'pip' });
    await r.svc.stop();
  });

  it('no time left for the second run after a first one under the rule: not stored as refused, measured again at the next start, once', async () => {
    const d = dataDir();
    const clock = fakeClock();
    const presets: string[] = [];
    const inner = atSpeeds(1.6, 2.3, presets);
    const late: TrialRunner = async (ff, spec, ctx) => {
      clock.pass(spec.kind === 'reencode' ? 29_000 : 10_000);
      return inner(ff, spec, ctx);
    };
    const r = rig(d, {}, late);
    await r.svc.measure({ budgetMs: 48_000 });
    expect(presets).toEqual(['superfast']);
    expect(r.svc.status()).toMatchObject({ level: 'reencode', refused: [{ level: 'pip', reason: 'not_measured' }] });
    expect(readCapability(d)?.trials?.pip).toBeNull();
    await r.svc.tick();
    expect(presets).toEqual(['superfast']);
    await r.svc.stop();
    vi.restoreAllMocks();
    const b = rig(d, {}, inner);
    await b.svc.ready();
    await b.svc.tick();
    await b.svc.tick();
    expect(presets).toEqual(['superfast', 'superfast', 'ultrafast']);
    expect(b.svc.status()?.level).toBe('pip');
    expect(b.svc.youtubePreset()).toBe('ultrafast');
    await b.svc.stop();
  });

  it('aborted during the second run: nothing is stored as measured', async () => {
    const d = dataDir();
    const presets: string[] = [];
    let secondStarted: () => void = () => undefined;
    const started = new Promise<void>((res) => {
      secondStarted = res;
    });
    const runner: TrialRunner = async (_ff, spec, ctx) => {
      if (spec.kind !== 'pip') return good(spec, 2.4);
      presets.push(spec.preset);
      if (spec.preset === 'superfast') return good(spec, 1.6);
      secondStarted();
      return new Promise((_res, rej) => ctx.signal.addEventListener('abort', () => rej(new TrialAborted()), { once: true }));
    };
    const r = rig(d, {}, runner);
    await r.svc.ready();
    const p = r.svc.measure({ budgetMs: 60_000 });
    await started;
    r.svc.liveStarting();
    await expect(p).resolves.toBe('aborted');
    expect(presets).toEqual(['superfast', 'ultrafast']);
    expect(readCapability(d)).toBeNull();
    expect(r.svc.status()?.measuredAt).toBeNull();
    expect(r.svc.youtubePreset()).toBeNull();
    await r.svc.stop();
  });

  it('an old version 1 result is measured again and keeps the admin limit', async () => {
    const d = dataDir();
    mkdirSync(join(d, 'state'), { recursive: true });
    const old = {
      version: 1,
      measuredAt: '2026-12-01T00:00:00.000Z',
      fingerprint: { ...FP, trial: 2 },
      facts: STRONG,
      trials: {
        reencode: good({ kind: 'reencode', encoder: 'libx264', seconds: 10 }, 2.4),
        pip: good({ kind: 'pip', encoder: 'libx264', preset: 'superfast', seconds: 25 }, 2.4),
      },
      level: 'pip',
      refused: [],
      stepDowns: [],
      unreliable: false,
      adminLimit: 'reencode',
    };
    writeFileSync(capabilityPath(d), JSON.stringify(old));
    const r = rig(d);
    await r.svc.ready();
    expect(r.svc.youtubePreset()).toBeNull();
    expect(r.svc.status()).toMatchObject({ limit: 'reencode', measuredAt: null, numbers: null });
    await r.svc.tick();
    expect(r.runs.filter((x) => x.spec.kind === 'pip')).toHaveLength(1);
    expect(readCapability(d)?.version).toBe(CAPABILITY_FILE_VERSION);
    expect(readCapability(d)?.adminLimit).toBe('reencode');
    expect(r.svc.status()).toMatchObject({ limit: 'reencode', level: 'reencode', refused: [{ level: 'pip', reason: 'limited_by_admin' }] });
    expect(r.svc.youtubePreset()).toBe('superfast');
    await r.svc.stop();
  });
});

describe('CapabilityService: one at a time, interrupted, bounded', () => {
  it('two asks while a trial runs give one run; an interrupted trial keeps the old result', async () => {
    const d = dataDir();
    const first = rig(d);
    await first.svc.ready();
    await first.svc.tick();
    await first.svc.stop();
    const before = readCapability(d);
    let started = 0;
    const hanging: TrialRunner = (_ff, _spec, ctx) =>
      new Promise((_resolve, reject) => {
        started++;
        ctx.signal.addEventListener('abort', () => reject(new TrialAborted()), { once: true });
      });
    const r = rig(d, {}, hanging);
    await r.svc.ready();
    r.svc.requestMeasure();
    const p = r.svc.tick();
    r.svc.requestMeasure();
    const q = r.svc.tick();
    await new Promise((res) => setTimeout(res, 20));
    expect(started).toBe(1);
    expect(r.svc.status()?.measuring).toBe('running');
    // a live starts: the trial is stopped at once and the stored result is kept
    r.svc.liveStarting();
    await Promise.all([p, q]);
    expect(readCapability(d)).toEqual(before);
    expect(r.svc.status()?.level).toBe('pip');
    expect(r.svc.status()?.measuring).toBe('queued');
    await r.svc.stop();
  });

  it('the lock held by another process (the setup command line) means no trial now', async () => {
    const d = dataDir();
    expect(takeCapabilityLock(d)).toBe(true);
    const r = rig(d);
    await r.svc.ready();
    await r.svc.tick();
    expect(r.runs).toEqual([]);
    await r.svc.stop();
  });

  it('measure() keeps to its budget: a trial whose hard limit does not fit is not started (pip not measured)', async () => {
    const clock = fakeClock();
    const runs: Array<{ spec: TrialSpec; deadlineMs: number }> = [];
    const r = rig(dataDir(), {}, async (_ff, spec, ctx) => {
      runs.push({ spec, deadlineMs: ctx.deadlineMs });
      clock.pass(12_000);
      return good(spec);
    });
    const out = await r.svc.measure({ budgetMs: 20_000 });
    expect(out).toBe('measured');
    expect(runs.map((x) => x.spec.kind)).toEqual(['reencode']);
    expect(runs[0]!.deadlineMs).toBeLessThanOrEqual(20_000);
    expect(r.svc.status()).toMatchObject({ level: 'reencode', refused: [{ level: 'pip', reason: 'not_measured' }] });
    await r.svc.stop();
  });

  it('a failed reencode trial skips the pip trial and lowers to basic', async () => {
    const slow: TrialRunner = async (_ff, spec) => ({ ...good(spec), loopDelayP99Ms: 450 });
    const r = rig(dataDir(), {}, slow);
    await r.svc.measure({ budgetMs: 60_000 });
    expect(r.svc.status()).toMatchObject({ level: 'basic', refused: [{ level: 'reencode', reason: 'box_slow' }, { level: 'pip', reason: 'box_slow' }] });
    expect(r.svc.allows('reencode')).toBe(false);
    await r.svc.stop();
  });

  it('stop() during a trial kills it and returns; nothing is written', async () => {
    const d = dataDir();
    let aborted = false;
    const hanging: TrialRunner = (_ff, _spec, ctx) =>
      new Promise((_resolve, reject) => {
        ctx.signal.addEventListener('abort', () => { aborted = true; reject(new TrialAborted()); }, { once: true });
      });
    const r = rig(d, {}, hanging);
    await r.svc.ready();
    const p = r.svc.tick();
    await new Promise((res) => setTimeout(res, 10));
    await r.svc.stop();
    await p;
    expect(aborted).toBe(true);
    expect(readCapability(d)).toBeNull();
  });

  it('a gather or a runner that throws never throws out of the service', async () => {
    const r = rig(dataDir(), { gather: async () => { throw new Error('boom'); } });
    await r.svc.ready();
    await r.svc.tick();
    expect(r.svc.status()).toBeNull();
    expect(r.svc.allows('reencode')).toBe(true);
    await r.svc.stop();
    const s = rig(dataDir(), {}, async () => { throw new Error('spawn'); });
    await s.svc.ready();
    await expect(s.svc.tick()).resolves.toBeUndefined();
    expect(s.svc.status()?.level).toBe('reencode');
    await s.svc.stop();
  });
});

describe('CapabilityService: admin limit, step-downs', () => {
  it('the admin limit only lowers, is stored, and clears back to the measured level', async () => {
    const d = dataDir();
    const r = rig(d);
    await r.svc.measure({ budgetMs: 60_000 });
    expect(r.svc.setLimit('basic')).toMatchObject({ level: 'basic', limit: 'basic', refused: [{ level: 'reencode', reason: 'limited_by_admin' }, { level: 'pip', reason: 'limited_by_admin' }] });
    expect(r.svc.allows('reencode')).toBe(false);
    expect(readCapability(d)?.adminLimit).toBe('basic');
    expect(r.levels.at(-1)).toBe('basic');
    expect(r.svc.setLimit(null)).toMatchObject({ level: 'pip', limit: null });
    expect(readCapability(d)?.adminLimit).toBeNull();
    await r.svc.stop();
  });

  it('a limit set before any trial is kept by the next trial', async () => {
    const d = dataDir();
    const r = rig(d);
    await r.svc.ready();
    r.svc.setLimit('reencode');
    await r.svc.tick();
    expect(r.svc.status()).toMatchObject({ level: 'reencode', limit: 'reencode', refused: [{ level: 'pip', reason: 'limited_by_admin' }] });
    await r.svc.stop();
  });

  it('a limit before the facts are known is refused (null)', () => {
    const r = rig(null, { gather: () => new Promise(() => undefined) });
    expect(r.svc.setLimit('basic')).toBeNull();
  });

  it('three step-downs in 7 days mark the result unreliable and lower the level; a new trial clears it', async () => {
    const d = dataDir();
    let t = Date.parse('2026-12-01T00:00:00Z');
    const r = rig(d, { now: () => new Date(t) });
    await r.svc.measure({ budgetMs: 60_000 });
    r.svc.noteStepDown();
    t += 3 * 86_400_000;
    r.svc.noteStepDown();
    expect(r.svc.status()?.unreliable).toBe(false);
    // the first one is now outside the 7 days: still two
    t += 5 * 86_400_000;
    r.svc.noteStepDown();
    expect(r.svc.status()?.unreliable).toBe(false);
    t += 86_400_000;
    r.svc.noteStepDown();
    expect(r.svc.status()).toMatchObject({ unreliable: true, level: 'reencode', refused: [{ level: 'pip', reason: 'unreliable' }] });
    expect(readCapability(d)?.unreliable).toBe(true);
    // audit 2 M3: an idle tick does not run the same trial again and wipe the mark; an asked trial does
    const runsBefore = r.runs.length;
    await r.svc.tick();
    expect(r.runs.length).toBe(runsBefore);
    expect(r.svc.status()).toMatchObject({ unreliable: true, level: 'reencode' });
    r.svc.requestMeasure();
    await r.svc.tick();
    expect(r.svc.status()).toMatchObject({ unreliable: false, level: 'pip' });
    expect(readCapability(d)?.stepDowns).toEqual([]);
    await r.svc.stop();
  });
});

describe('CapabilityService: without a data folder', () => {
  it('works in memory (nothing written)', async () => {
    const r = rig(null);
    await r.svc.measure({ budgetMs: 60_000 });
    expect(r.svc.status()?.level).toBe('pip');
    await r.svc.stop();
  });
});

describe('CapabilityService: audit 2 fixes', () => {
  const unknownFacts = (): { facts: BoxFacts; fingerprint: CapabilityFingerprint } => ({ facts: { ...STRONG, libx264: null }, fingerprint: { ...FP, encoders: 'x264unknown,h264_qsv' } });

  it('M1: a first read with no answer from the probe does not lower the level, is read again, and never overwrites the stored result', async () => {
    const d = dataDir();
    const first = rig(d);
    await first.svc.measure({ budgetMs: 60_000 });
    await first.svc.stop();
    const stored = readCapability(d);
    expect(stored?.level).toBe('pip');
    let reads = 0;
    const b = rig(d, { gather: async () => (++reads === 1 ? unknownFacts() : { facts: STRONG, fingerprint: FP }) });
    await b.svc.ready();
    expect(reads).toBe(1);
    // while a fact is unknown nothing is refused, and the stored result still shows
    expect(b.svc.allows('reencode')).toBe(true);
    expect(b.svc.allows('pip')).toBe(true);
    expect(b.svc.status()?.level).toBe('pip');
    await b.svc.tick();
    expect(reads).toBe(2);
    expect(b.runs).toEqual([]);
    expect(readCapability(d)).toEqual(stored);
    expect(b.svc.status()).toMatchObject({ level: 'pip', measuredAt: stored?.measuredAt });
    await b.svc.stop();
  });

  it('M1: a scheduled measurement never writes a record from facts that hold an unknown', async () => {
    const d = dataDir();
    const r = rig(d, { gather: async () => unknownFacts() });
    await r.svc.ready();
    await r.svc.tick();
    expect(r.runs).toEqual([]);
    expect(readCapability(d)).toBeNull();
    // nothing is known: the existing probes decide
    expect(r.svc.status()).toBeNull();
    expect(r.svc.allows('reencode')).toBe(true);
    expect(await r.svc.measure({ budgetMs: 60_000 })).toBe('not_ready');
    expect(readCapability(d)).toBeNull();
    await r.svc.stop();
  });

  it('M1: an unknown that never resolves is read again only a few times, then the facts stand as they are', async () => {
    let reads = 0;
    const r = rig(null, { gather: async () => (reads++, unknownFacts()) });
    await r.svc.ready();
    for (let i = 0; i < 30; i++) await r.svc.tick();
    expect(reads).toBeLessThanOrEqual(12);
    expect(reads).toBeGreaterThan(2);
    // the probe never answered: the level is what the facts allow
    expect(r.svc.status()?.level).toBe('basic');
    await r.svc.stop();
  });

  it('M3: three step-downs, then idle ticks: no trial runs, the mark stays; a changed fingerprint clears it', async () => {
    const d = dataDir();
    const r = rig(d);
    await r.svc.measure({ budgetMs: 60_000 });
    r.svc.noteStepDown();
    r.svc.noteStepDown();
    r.svc.noteStepDown();
    const runs = r.runs.length;
    for (let i = 0; i < 3; i++) await r.svc.tick();
    expect(r.runs.length).toBe(runs);
    expect(r.svc.status()?.unreliable).toBe(true);
    expect(readCapability(d)?.stepDowns.length).toBe(3);
    r.state.fp = { ...FP, app: '2026.12.2' };
    await r.svc.measure({ budgetMs: 60_000, regather: true });
    expect(r.svc.status()?.unreliable).toBe(false);
    expect(readCapability(d)?.stepDowns).toEqual([]);
    await r.svc.stop();
  });

  it('M3: an automatic trial for missing numbers keeps the step-down times and the mark', async () => {
    const d = dataDir();
    const broken: TrialRunner = async (_ff, spec) => ({ ...good(spec), outcome: 'error' });
    const a = rig(d, {}, broken);
    await a.svc.measure({ budgetMs: 60_000 });
    a.svc.noteStepDown();
    a.svc.noteStepDown();
    a.svc.noteStepDown();
    await a.svc.stop();
    const b = rig(d);
    await b.svc.ready();
    await b.svc.tick();
    expect(b.runs.length).toBeGreaterThan(0);
    expect(readCapability(d)?.trials?.reencode?.outcome).toBe('done');
    expect(readCapability(d)).toMatchObject({ unreliable: true });
    expect(readCapability(d)?.stepDowns.length).toBe(3);
    await b.svc.stop();
  });

  it('M5: an asked trial whose facts were not ready is asked again at the next tick', async () => {
    let known = false;
    const r = rig(null, { gather: async () => (known ? { facts: STRONG, fingerprint: FP } : unknownFacts()) });
    await r.svc.ready();
    r.svc.requestMeasure();
    await r.svc.tick();
    expect(r.runs).toEqual([]);
    expect(r.svc.status()).toBeNull();
    known = true;
    await r.svc.tick();
    expect(r.runs.length).toBe(2);
    expect(r.svc.status()?.level).toBe('pip');
    await r.svc.stop();
  });

  it('M5: a record written by the setup while the server runs is not written over by the next save of the server', async () => {
    const d = dataDir();
    const r = rig(d);
    await r.svc.measure({ budgetMs: 60_000 });
    const outside = readCapability(d)!;
    writeCapability(d, { ...outside, adminLimit: 'basic', measuredAt: '2026-12-09T01:02:03.000Z' });
    const later = new Date(Date.now() + 5_000);
    utimesSync(capabilityPath(d), later, later);
    r.svc.noteStepDown();
    expect(readCapability(d)).toMatchObject({ adminLimit: 'basic', measuredAt: '2026-12-09T01:02:03.000Z' });
    expect(r.svc.status()).toMatchObject({ limit: 'basic', level: 'basic' });
    await r.svc.stop();
  });
});
