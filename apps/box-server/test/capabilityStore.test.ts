import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import type { BoxFacts } from '@surau/core';
import {
  CAPABILITY_FILE_VERSION,
  capabilityPath,
  gatherFacts,
  readCapability,
  releaseCapabilityLock,
  sameFingerprint,
  TRIAL_METHOD,
  takeCapabilityLock,
  writeCapability,
} from '../src/live/capabilityStore.ts';
import type { CapabilityFingerprint, CapabilityRecord } from '../src/live/capabilityStore.ts';

const dirs: string[] = [];
function dataDir(): string {
  const d = mkdtempSync(join(tmpdir(), 'cap-store-'));
  dirs.push(d);
  return d;
}
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

const FACTS: BoxFacts = { platform: 'win32', logicalProcessors: 4, memoryBytes: 4 * 1024 ** 3, ffmpeg: true, libx264: true, hardwareEncoder: 'h264_qsv' };
const FP: CapabilityFingerprint = { app: '2026.12.1', ffmpeg: '123-456', encoders: 'libx264,h264_qsv', cpu: 'Intel Atom x5-Z8350', memoryMb: 4096, graphics: '20.19.15.5126', trial: 3 };

function record(over: Partial<CapabilityRecord> = {}): CapabilityRecord {
  return {
    version: CAPABILITY_FILE_VERSION,
    measuredAt: '2026-12-09T05:00:00.000Z',
    fingerprint: FP,
    facts: FACTS,
    trials: null,
    level: 'reencode',
    refused: [{ level: 'pip', reason: 'not_measured' }],
    stepDowns: [],
    unreliable: false,
    adminLimit: null,
    youtubePreset: null,
    ...over,
  };
}

describe('the stored result', () => {
  it('is written atomically under data/state and read back the same', () => {
    const d = dataDir();
    expect(writeCapability(d, record())).toBe(true);
    expect(capabilityPath(d)).toBe(join(d, 'state', 'capability.json'));
    expect(readCapability(d)).toEqual(record());
    // no temp file left beside it
    expect(existsSync(`${capabilityPath(d)}.tmp`)).toBe(false);
    if (process.platform !== 'win32') expect(statSync(capabilityPath(d)).mode & 0o777).toBe(0o600);
  });

  it('a missing, broken or unknown-version file reads as none (measured again)', () => {
    const d = dataDir();
    expect(readCapability(d)).toBeNull();
    mkdirSync(join(d, 'state'), { recursive: true });
    writeFileSync(capabilityPath(d), '{not json');
    expect(readCapability(d)).toBeNull();
    writeFileSync(capabilityPath(d), JSON.stringify({ ...record(), version: 99 }));
    expect(readCapability(d)).toBeNull();
    writeFileSync(capabilityPath(d), JSON.stringify({ ...record(), level: 'turbo' }));
    expect(readCapability(d)).toBeNull();
    writeFileSync(capabilityPath(d), JSON.stringify({ ...record(), facts: { ...FACTS, logicalProcessors: 'many' } }));
    expect(readCapability(d)).toBeNull();
  });

  it('a file from before the trial method was kept is read with trial 0, not refused', () => {
    const d = dataDir();
    mkdirSync(join(d, 'state'), { recursive: true });
    const { trial: _t, ...old } = FP;
    writeFileSync(capabilityPath(d), JSON.stringify({ ...record(), fingerprint: old }));
    const got = readCapability(d);
    expect(got?.fingerprint.trial).toBe(0);
    expect(sameFingerprint(got!.fingerprint, FP)).toBe(false);
    writeFileSync(capabilityPath(d), JSON.stringify({ ...record(), fingerprint: { ...FP, trial: 'x' } }));
    expect(readCapability(d)).toBeNull();
  });

  it('keeps the chosen x264 preset with the trial; a preset outside the fixed set reads as none', () => {
    const d = dataDir();
    const rec = record({ youtubePreset: 'ultrafast' });
    expect(writeCapability(d, rec)).toBe(true);
    expect(readCapability(d)?.youtubePreset).toBe('ultrafast');
    expect(readCapability(d)).toEqual(rec);
    writeFileSync(capabilityPath(d), JSON.stringify({ ...rec, youtubePreset: 'fast' }));
    expect(readCapability(d)).toBeNull();
  });

  it('a version 1 file is read to be measured again: the old numbers are dropped and the admin limit is kept', () => {
    const d = dataDir();
    mkdirSync(join(d, 'state'), { recursive: true });
    const trial = {
      outcome: 'done' as const,
      encoder: 'h264_qsv',
      seconds: 25,
      framesIn: 625,
      framesOut: 625,
      longestGapMs: 40,
      loopDelayP99Ms: 10,
      healthWorstMs: 15,
      freeMemoryMinBytes: 2 ** 31,
      elapsedMs: 25_000,
    };
    const { youtubePreset: _p, ...old } = record({
      version: 1 as never,
      trials: { reencode: { ...trial, encoder: 'libx264', seconds: 10, framesIn: 250, framesOut: 250 }, pip: trial },
      level: 'pip',
      refused: [],
      adminLimit: 'reencode',
    });
    writeFileSync(capabilityPath(d), JSON.stringify(old));
    expect(readCapability(d)).toMatchObject({ version: CAPABILITY_FILE_VERSION, adminLimit: 'reencode', trials: null, measuredAt: null, youtubePreset: null });
  });

  it('a write that cannot happen answers false and throws nothing', () => {
    const d = dataDir();
    // a file where the folder should be
    writeFileSync(join(d, 'state'), 'x');
    expect(writeCapability(d, record())).toBe(false);
  });
});

describe('the fingerprint', () => {
  it('any change of app, ffmpeg build, encoders, CPU or memory is a change', () => {
    expect(sameFingerprint(FP, { ...FP })).toBe(true);
    for (const k of ['app', 'ffmpeg', 'encoders', 'cpu'] as const) expect(sameFingerprint(FP, { ...FP, [k]: 'other' })).toBe(false);
    expect(sameFingerprint(FP, { ...FP, memoryMb: 8192 })).toBe(false);
    expect(sameFingerprint(FP, { ...FP, trial: 1 })).toBe(false);
    expect(sameFingerprint(FP, { ...FP, graphics: '31.0.101.2111' })).toBe(false);
  });

  it('a graphics driver version that could not be read on one side is not a change', () => {
    expect(sameFingerprint(FP, { ...FP, graphics: null })).toBe(true);
    expect(sameFingerprint({ ...FP, graphics: null }, FP)).toBe(true);
  });
});

describe('gatherFacts', () => {
  it('reads the machine and the probes; nothing waits longer than its own bound', async () => {
    const d = dataDir();
    const ff = join(d, 'ffmpeg.exe');
    writeFileSync(ff, 'x'.repeat(10));
    const g = await gatherFacts({
      ffmpegPath: ff,
      platform: 'win32',
      cpus: () => [{ model: ' Intel(R) Atom(TM) x5-Z8350  CPU @ 1.44GHz ' }, { model: 'x' }, { model: 'x' }, { model: 'x' }],
      totalmem: () => 4_000_000_000,
      probeX264: async () => true,
      probeHw: async () => 'h264_qsv',
      graphics: async () => '20.19.15.5126',
      appVersion: () => '2026.12.1',
    });
    expect(g.facts).toEqual({ platform: 'win32', logicalProcessors: 4, memoryBytes: 4_000_000_000, ffmpeg: true, libx264: true, hardwareEncoder: 'h264_qsv' });
    expect(g.fingerprint.cpu).toBe('Intel(R) Atom(TM) x5-Z8350 CPU @ 1.44GHz');
    expect(g.fingerprint.encoders).toBe('libx264,h264_qsv');
    expect(g.fingerprint.graphics).toBe('20.19.15.5126');
    expect(g.fingerprint.app).toBe('2026.12.1');
    expect(g.fingerprint.trial).toBe(TRIAL_METHOD);
    expect(g.fingerprint.ffmpeg).toMatch(/^10-\d+$/);
  });

  it('no ffmpeg: no probe runs, the facts say so', async () => {
    let probed = false;
    const g = await gatherFacts({ ffmpegPath: null, platform: 'linux', cpus: () => [], totalmem: () => 1, probeX264: async () => { probed = true; return true; }, probeHw: async () => { probed = true; return null; }, graphics: async () => null, appVersion: () => '0.0.0' });
    expect(probed).toBe(false);
    expect(g.facts).toMatchObject({ ffmpeg: false, libx264: null, hardwareEncoder: 'unknown', logicalProcessors: 0 });
    expect(g.fingerprint.ffmpeg).toBe('none');
  });

  it('a probe that throws or hangs is not known (null / unknown), within the bound', async () => {
    const d = dataDir();
    const ff = join(d, 'ffmpeg.exe');
    writeFileSync(ff, 'x');
    const t0 = Date.now();
    const g = await gatherFacts({
      ffmpegPath: ff,
      platform: 'win32',
      cpus: () => [{ model: 'm' }],
      totalmem: () => 1,
      probeX264: async () => { throw new Error('x'); },
      probeHw: () => new Promise(() => undefined),
      graphics: () => new Promise(() => undefined),
      appVersion: () => '1',
      boundMs: 100,
    });
    expect(Date.now() - t0).toBeLessThan(2000);
    expect(g.facts.libx264).toBeNull();
    expect(g.facts.hardwareEncoder).toBe('unknown');
    expect(g.fingerprint.graphics).toBeNull();
  });
});

describe('the lock (one trial at a time, also across the CLI and the server)', () => {
  it('only one holder; released it can be taken again; a stale lock is taken over', () => {
    const d = dataDir();
    const now = Date.parse('2026-12-09T05:00:00Z');
    expect(takeCapabilityLock(d, now)).toBe(true);
    expect(takeCapabilityLock(d, now + 1000)).toBe(false);
    releaseCapabilityLock(d);
    expect(takeCapabilityLock(d, now + 2000)).toBe(true);
    // a holder that died: after the stale age the lock is taken over
    expect(takeCapabilityLock(d, now + 2000 + 121_000)).toBe(true);
    expect(readFileSync(join(d, 'state', 'capability.lock'), 'utf8')).toMatch(/^\d+ /);
    releaseCapabilityLock(d);
    releaseCapabilityLock(d);
  });
});
