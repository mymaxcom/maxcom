import { execFile } from 'node:child_process';
import { chmodSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { cpus as osCpus, totalmem as osTotalmem } from 'node:os';
import { join } from 'node:path';
import { CAPABILITY_REASONS, isBoxLevel } from '@surau/core';
import type { BoxFacts, BoxLevel, CapabilityRefusal, CapabilityTrials, TrialNumbers } from '@surau/core';
import { boxVersion } from '../productVersion.ts';
import { childEnv } from './childEnv.ts';
import { probeLibx264 } from './encoder.ts';
import { probeHardwareEncoder } from './lowEncoder.ts';
import type { X264Preset } from './pipPump.ts';

/*
 * The stored capability of this Box: <data>/state/capability.json, versioned, written atomically (temp file and
 * rename, owner-only). Local to the Box: never synced. An unknown version or a broken file reads as none, so the Box
 * measures again. Also here: the fast facts, the fingerprint they are kept against, and the lock that keeps one
 * trial at a time across the server and the setup's command line.
 */

export const CAPABILITY_FILE_VERSION = 2;

/** The versions before the x264 pip trial: read only for the admin's limit, then measured again. */
const OLD_FILE_VERSIONS: readonly number[] = [1];

/** The version of the way the trial measures (raised when the trial changes: older results are then measured again). */
export const TRIAL_METHOD = 4;

/** What makes a stored measurement stale when it changes. */
export interface CapabilityFingerprint {
  app: string;
  /** The ffmpeg build: size and modification time of the executable, `none` without one. */
  ffmpeg: string;
  /** The encoders that opened, in a fixed order. */
  encoders: string;
  cpu: string;
  /** Installed memory, rounded to 256 MB (a reading that moves a little is not a change). */
  memoryMb: number;
  /** The graphics driver version on Windows; null when it could not be read (then it is not compared). */
  graphics: string | null;
  /** The trial method the result was measured with; a stored file without it counts as 0. */
  trial: number;
}

export interface CapabilityRecord {
  version: typeof CAPABILITY_FILE_VERSION;
  /** When the trials kept were measured; null when none was. */
  measuredAt: string | null;
  fingerprint: CapabilityFingerprint;
  facts: BoxFacts;
  trials: CapabilityTrials | null;
  level: BoxLevel;
  refused: CapabilityRefusal[];
  /** The guard's step-downs (ISO times) since the last trial. */
  stepDowns: string[];
  unreliable: boolean;
  /** The admin's lower limit; null: as measured. */
  adminLimit: BoxLevel | null;
  /** The x264 preset the last pip trial chose; null when none was chosen. */
  youtubePreset: X264Preset | null;
}

export function capabilityPath(dataDir: string): string {
  return join(dataDir, 'state', 'capability.json');
}

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isNumOrNull = (v: unknown): v is number | null => v === null || isNum(v);
const isStr = (v: unknown, max = 200): v is string => typeof v === 'string' && v.length <= max;
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function validFacts(v: unknown): v is BoxFacts {
  if (!isObj(v)) return false;
  return (
    isStr(v.platform, 40) &&
    isNum(v.logicalProcessors) &&
    isNum(v.memoryBytes) &&
    typeof v.ffmpeg === 'boolean' &&
    (v.libx264 === null || typeof v.libx264 === 'boolean') &&
    (v.hardwareEncoder === 'h264_qsv' || v.hardwareEncoder === 'h264_mf' || v.hardwareEncoder === 'none' || v.hardwareEncoder === 'unknown')
  );
}

function validTrial(v: unknown): v is TrialNumbers | null {
  if (v === null) return true;
  if (!isObj(v)) return false;
  return (
    (v.outcome === 'done' || v.outcome === 'timeout' || v.outcome === 'error') &&
    isStr(v.encoder, 20) &&
    isNum(v.seconds) &&
    isNum(v.framesIn) &&
    isNum(v.framesOut) &&
    isNumOrNull(v.longestGapMs) &&
    isNumOrNull(v.loopDelayP99Ms) &&
    isNumOrNull(v.healthWorstMs) &&
    isNumOrNull(v.freeMemoryMinBytes) &&
    isNum(v.elapsedMs)
  );
}

function validFingerprint(v: unknown): v is Omit<CapabilityFingerprint, 'trial'> & { trial?: unknown } {
  return isObj(v) && (v.trial === undefined || isNum(v.trial)) && isStr(v.app, 40) && isStr(v.ffmpeg, 80) && isStr(v.encoders, 80) && isStr(v.cpu, 200) && isNum(v.memoryMb) && (v.graphics === null || isStr(v.graphics, 80));
}

/** The stored record, or null when there is none, it is broken or its version is unknown. Never throws. */
/** The stored file's modification time (ms), null when there is none: the service re-reads a record that changed outside it. */
export function capabilityMtime(dataDir: string): number | null {
  try {
    return statSync(capabilityPath(dataDir)).mtimeMs;
  } catch {
    return null;
  }
}

export function readCapability(dataDir: string): CapabilityRecord | null {
  let j: unknown;
  try {
    j = JSON.parse(readFileSync(capabilityPath(dataDir), 'utf8'));
  } catch {
    return null;
  }
  if (!isObj(j) || (j.version !== CAPABILITY_FILE_VERSION && !(typeof j.version === 'number' && OLD_FILE_VERSIONS.includes(j.version)))) return null;
  const old = j.version !== CAPABILITY_FILE_VERSION;
  if (!(j.measuredAt === null || isStr(j.measuredAt, 40)) || !validFingerprint(j.fingerprint) || !validFacts(j.facts) || !isBoxLevel(j.level)) return null;
  if (!(j.trials === null || (isObj(j.trials) && validTrial(j.trials.reencode ?? null) && validTrial(j.trials.pip ?? null)))) return null;
  if (!Array.isArray(j.refused) || !j.refused.every((r) => isObj(r) && isBoxLevel(r.level) && (CAPABILITY_REASONS as readonly unknown[]).includes(r.reason))) return null;
  if (!Array.isArray(j.stepDowns) || !j.stepDowns.every((t) => isStr(t, 40)) || typeof j.unreliable !== 'boolean') return null;
  if (!(j.adminLimit === null || isBoxLevel(j.adminLimit))) return null;
  if (!old && !(j.youtubePreset === null || j.youtubePreset === 'superfast' || j.youtubePreset === 'ultrafast')) return null;
  const trials = old || j.trials === null ? null : { reencode: (j.trials as Record<string, unknown>).reencode ?? null, pip: (j.trials as Record<string, unknown>).pip ?? null };
  return {
    version: CAPABILITY_FILE_VERSION,
    measuredAt: old ? null : (j.measuredAt as string | null),
    fingerprint: { ...j.fingerprint, trial: typeof j.fingerprint.trial === 'number' ? j.fingerprint.trial : 0 },
    facts: j.facts,
    trials: trials as CapabilityTrials | null,
    level: j.level,
    refused: j.refused as CapabilityRefusal[],
    stepDowns: (j.stepDowns as string[]).slice(-20),
    unreliable: j.unreliable,
    adminLimit: j.adminLimit as BoxLevel | null,
    youtubePreset: old ? null : (j.youtubePreset as X264Preset | null),
  };
}

/** Writes the record (temp file, then rename; owner-only). False when it could not be written; never throws. */
export function writeCapability(dataDir: string, rec: CapabilityRecord): boolean {
  const path = capabilityPath(dataDir);
  const tmp = `${path}.tmp`;
  try {
    mkdirSync(join(dataDir, 'state'), { recursive: true, mode: 0o700 });
    writeFileSync(tmp, JSON.stringify(rec, null, 2), { mode: 0o600 });
    try {
      chmodSync(tmp, 0o600);
    } catch {
      /* unsupported filesystem; on Windows the folder ACL protects it */
    }
    renameSync(tmp, path);
    return true;
  } catch {
    try {
      rmSync(tmp, { force: true });
    } catch {
      /* nothing to remove */
    }
    return false;
  }
}

export function sameFingerprint(a: CapabilityFingerprint, b: CapabilityFingerprint): boolean {
  if (a.app !== b.app || a.ffmpeg !== b.ffmpeg || a.encoders !== b.encoders || a.cpu !== b.cpu || a.memoryMb !== b.memoryMb || a.trial !== b.trial) return false;
  return a.graphics === null || b.graphics === null || a.graphics === b.graphics;
}

/* ------------------------------------------------------------------ the lock */

/** A lock older than this belongs to a process that died (a whole measurement takes at most 60 s). */
const LOCK_STALE_MS = 120_000;
const lockPath = (dataDir: string): string => join(dataDir, 'state', 'capability.lock');

/** Takes the measurement lock; false when another holder has it. Never throws (a lock that cannot be made is not taken). */
export function takeCapabilityLock(dataDir: string, nowMs: number = Date.now()): boolean {
  const path = lockPath(dataDir);
  const body = `${process.pid} ${new Date(nowMs).toISOString()}`;
  try {
    mkdirSync(join(dataDir, 'state'), { recursive: true, mode: 0o700 });
  } catch {
    return false;
  }
  for (let i = 0; i < 2; i++) {
    try {
      writeFileSync(path, body, { flag: 'wx', mode: 0o600 });
      return true;
    } catch {
      let at = Number.NaN;
      try {
        at = Date.parse(readFileSync(path, 'utf8').split(' ')[1] ?? '');
      } catch {
        /* gone meanwhile: try again */
      }
      if (Number.isFinite(at) && nowMs - at < LOCK_STALE_MS && nowMs >= at) return false;
      try {
        rmSync(path, { force: true });
      } catch {
        return false;
      }
    }
  }
  return false;
}

export function releaseCapabilityLock(dataDir: string): void {
  try {
    rmSync(lockPath(dataDir), { force: true });
  } catch {
    /* already gone */
  }
}

/* ------------------------------------------------------------------ the fast facts */

export interface GatherDeps {
  ffmpegPath: string | null;
  platform?: string;
  cpus?: () => ReadonlyArray<{ model: string }>;
  totalmem?: () => number;
  probeX264?: (ffmpegPath: string) => Promise<boolean | null>;
  probeHw?: (ffmpegPath: string) => Promise<'h264_qsv' | 'h264_mf' | null>;
  /** The graphics driver version (Windows); null when unknown. */
  graphics?: () => Promise<string | null>;
  appVersion?: () => string;
  /** No probe is waited for longer than this (default 20 s). */
  boundMs?: number;
}

function bounded<T>(p: () => Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise((resolve) => {
    const t = setTimeout(() => resolve(fallback), ms);
    t.unref();
    Promise.resolve()
      .then(p)
      .then(
        (v) => {
          clearTimeout(t);
          resolve(v);
        },
        () => {
          clearTimeout(t);
          resolve(fallback);
        },
      );
  });
}

/** The driver version of the first display adapter (Windows), read with fixed arguments; null on any failure. */
export function windowsGraphicsVersion(): Promise<string | null> {
  if (process.platform !== 'win32') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      execFile(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-Command', '(Get-CimInstance Win32_VideoController | Select-Object -First 1).DriverVersion'],
        { timeout: 10_000, windowsHide: true, env: childEnv(), maxBuffer: 4096 },
        (err, stdout) => {
          const v = String(stdout ?? '').trim();
          resolve(err === null && /^[0-9][0-9.]{0,40}$/.test(v) ? v : null);
        },
      );
    } catch {
      resolve(null);
    }
  });
}

function ffmpegId(path: string | null): string {
  if (path === null) return 'none';
  try {
    const st = statSync(path);
    return `${st.size}-${Math.round(st.mtimeMs)}`;
  } catch {
    return 'none';
  }
}

/** Reads the fast facts and the fingerprint. Each probe is bounded; a probe that fails or hangs reads as not known. */
export async function gatherFacts(d: GatherDeps): Promise<{ facts: BoxFacts; fingerprint: CapabilityFingerprint }> {
  const platform = d.platform ?? process.platform;
  const list = (() => {
    try {
      return (d.cpus ?? osCpus)();
    } catch {
      return [];
    }
  })();
  const memoryBytes = (() => {
    try {
      return (d.totalmem ?? osTotalmem)();
    } catch {
      return 0;
    }
  })();
  const bound = d.boundMs ?? 20_000;
  const ff = d.ffmpegPath !== null && ffmpegId(d.ffmpegPath) !== 'none' ? d.ffmpegPath : null;
  const [libx264, hw, graphics] = await Promise.all([
    ff === null ? Promise.resolve(null) : bounded(() => (d.probeX264 ?? ((p: string) => probeLibx264(p)))(ff), bound, null),
    ff === null ? Promise.resolve(undefined) : bounded<'h264_qsv' | 'h264_mf' | null | undefined>(() => (d.probeHw ?? ((p: string) => probeHardwareEncoder(p)))(ff), bound, undefined),
    bounded(() => (d.graphics ?? windowsGraphicsVersion)(), bound, null),
  ]);
  const hardwareEncoder: BoxFacts['hardwareEncoder'] = hw === undefined ? 'unknown' : hw === null ? 'none' : hw;
  const facts: BoxFacts = { platform, logicalProcessors: list.length, memoryBytes, ffmpeg: ff !== null, libx264, hardwareEncoder };
  const encoders = [libx264 === true ? 'libx264' : libx264 === false ? 'nolibx264' : 'x264unknown', hardwareEncoder].join(',');
  const cpu = (list[0]?.model ?? '').replace(/\s+/g, ' ').trim().slice(0, 200);
  const fingerprint: CapabilityFingerprint = {
    app: (d.appVersion ?? boxVersion)(),
    ffmpeg: ffmpegId(ff),
    encoders,
    cpu,
    memoryMb: Math.round(memoryBytes / (256 * 1024 ** 2)) * 256,
    graphics,
    trial: TRIAL_METHOD,
  };
  return { facts, fingerprint };
}
