/*
 * What a Box can do, as one ladder of levels (design-box-capability.md, 2026.12.1). Pure: the facts of the machine and
 * the numbers of a measured trial go in, the level and one reason code for each level not reached come out. The app
 * words the reasons; the wire carries codes only.
 */

export type BoxLevel = 'basic' | 'reencode' | 'pip';

/** The ladder, lowest first: each level includes the one before. */
export const BOX_LEVELS: readonly BoxLevel[] = ['basic', 'reencode', 'pip'];

export const CAPABILITY_REASONS = [
  'android_no_encoder',
  'no_ffmpeg',
  'no_encoder',
  'no_hardware_encoder',
  'few_processors',
  'little_memory',
  'encoder_behind',
  'box_slow',
  'memory_low',
  'not_measured',
  'unreliable',
  'limited_by_admin',
] as const;

export type CapabilityReason = (typeof CAPABILITY_REASONS)[number];

export interface CapabilityRefusal {
  level: BoxLevel;
  reason: CapabilityReason;
}

export type HardwareEncoder = 'h264_qsv' | 'h264_mf';

/** The fast facts read at every start (no load). */
export interface BoxFacts {
  /** `process.platform` of the Box (`android` on the Android box). */
  platform: string;
  logicalProcessors: number;
  /** Memory the system reports as installed. */
  memoryBytes: number;
  /** The shipped ffmpeg is present. */
  ffmpeg: boolean;
  /** The libx264 probe: true, false (ffmpeg said unknown), null (not known yet). */
  libx264: boolean | null;
  /** The first hardware H.264 encoder that opened; `none` when none did, `unknown` before the probe answered. */
  hardwareEncoder: HardwareEncoder | 'none' | 'unknown';
}

export type TrialOutcome = 'done' | 'timeout' | 'error';

/** The numbers of one trial, kept as measured (not only pass or fail). */
export interface TrialNumbers {
  /** `done`: ffmpeg ended by itself in time; `timeout`: killed at the hard limit; `error`: it could not run. */
  outcome: TrialOutcome;
  encoder: string;
  /** Seconds of generated picture asked for. */
  seconds: number;
  framesIn: number;
  framesOut: number;
  /** Longest wall-clock gap between two output frames; null when fewer than two came out. */
  longestGapMs: number | null;
  /** Event-loop delay p99 of the measuring process over the trial; null when not measured. */
  loopDelayP99Ms: number | null;
  /** Slowest local health answer, one asked each second; null when there was no server to ask. */
  healthWorstMs: number | null;
  /** Lowest free memory seen, sampled each second; null when not measured. */
  freeMemoryMinBytes: number | null;
  elapsedMs: number;
}

export interface CapabilityTrials {
  reencode: TrialNumbers | null;
  pip: TrialNumbers | null;
}

/** Every limit in one place. The floors are the starting rule, to be confirmed by measurement on box 3. */
export const CAPABILITY_LIMITS = {
  pipMinProcessors: 4,
  /** "At least 4 GB installed": a 4 GB machine reports a little less (memory kept by the firmware and the graphics). */
  pipMinMemoryBytes: 3.5 * 1024 ** 3,
  /** Output frames at least this share of the input frames. */
  minFramesRatio: 0.97,
  /** Longest gap between output frames: under this. */
  maxGapMs: 500,
  /** Event-loop delay: the trial's p99 and the guard's p90 of a second stay under this. */
  maxLoopDelayP99Ms: 100,
  /** Slowest local health answer: under this. */
  maxHealthMs: 300,
  /** Free memory never under this. */
  minFreeMemoryBytes: 400 * 1024 ** 2,
  reencodeTrialSeconds: 10,
  /** Unpaced, up to two runs: with their time limits both fit the setup's budget. */
  pipTrialSeconds: 12,
  /** Both trials together, with the probes, never run longer than this. */
  totalTrialMs: 60_000,
  /** No trial within this long of a start. */
  startQuietMs: 120_000,
  /** The guard during a live: trouble this long without a break steps down. */
  guardSustainMs: 5_000,
  /** The guard reads the encoder as behind under this speed over the last 5 and 10 s (a healthy run reports about 0.99). */
  guardMinSpeed: 0.9,
  /** This many step-downs inside the window mark the stored result unreliable. */
  unreliableStepDowns: 3,
  unreliableWindowMs: 7 * 86_400_000,
} as const;

export type CapabilityLimits = typeof CAPABILITY_LIMITS;

export function isBoxLevel(v: unknown): v is BoxLevel {
  return typeof v === 'string' && (BOX_LEVELS as readonly string[]).includes(v);
}

export function levelRank(l: BoxLevel): number {
  return BOX_LEVELS.indexOf(l);
}

/** Why the numbers of one trial fail it, or null when they pass. One reason: memory first, then answering, then the encoder. */
export function trialRefusal(n: TrialNumbers, limits: CapabilityLimits = CAPABILITY_LIMITS): CapabilityReason | null {
  if (n.outcome === 'error' || !(n.framesIn > 0)) return 'not_measured';
  if (n.freeMemoryMinBytes !== null && n.freeMemoryMinBytes < limits.minFreeMemoryBytes) return 'memory_low';
  if ((n.loopDelayP99Ms !== null && n.loopDelayP99Ms >= limits.maxLoopDelayP99Ms) || (n.healthWorstMs !== null && n.healthWorstMs >= limits.maxHealthMs)) return 'box_slow';
  if (n.outcome === 'timeout' || n.framesOut / n.framesIn < limits.minFramesRatio || n.longestGapMs === null || n.longestGapMs >= limits.maxGapMs) return 'encoder_behind';
  return null;
}

/** A reencode trial that could not run stands like no trial (the probe decides): only a measured failure refuses. */
function measuredRefusal(n: TrialNumbers | null, limits: CapabilityLimits): CapabilityReason | null {
  if (n === null) return null;
  const r = trialRefusal(n, limits);
  return r === 'not_measured' ? null : r;
}

/** Facts that refuse every level above basic. */
function baseRefusal(f: BoxFacts): CapabilityReason | null {
  if (f.platform === 'android') return 'android_no_encoder';
  if (!f.ffmpeg) return 'no_ffmpeg';
  return null;
}

function pipFactRefusal(f: BoxFacts, limits: CapabilityLimits): CapabilityReason | null {
  const base = baseRefusal(f);
  if (base !== null) return base;
  if (f.hardwareEncoder === 'unknown') return 'not_measured';
  if (f.hardwareEncoder === 'none') return 'no_hardware_encoder';
  if (f.logicalProcessors < limits.pipMinProcessors) return 'few_processors';
  if (f.memoryBytes < limits.pipMinMemoryBytes) return 'little_memory';
  return null;
}

export interface CapabilityInput {
  facts: BoxFacts;
  /** Null when no trial was kept (never measured, or the facts changed since). */
  trials: CapabilityTrials | null;
  /** Three step-downs in the window: the measured level is lowered by one until the next trial. */
  unreliable?: boolean;
  /** The admin's lower limit; null or absent: as measured. */
  adminLimit?: BoxLevel | null;
}

export interface CapabilityDecision {
  level: BoxLevel;
  refused: CapabilityRefusal[];
}

/**
 * The level of a Box. Facts can refuse a level but never grant `pip`: `pip` needs a passed pip trial. Without a reencode
 * trial, reencode stands on the facts and the libx264 probe (the released behaviour), so a Box never measured is at most
 * `reencode`. Unreliable lowers one step; the admin limit only lowers.
 */
export function decideBoxLevel(input: CapabilityInput, limits: CapabilityLimits = CAPABILITY_LIMITS): CapabilityDecision {
  const { facts, trials } = input;
  const reasons = new Map<BoxLevel, CapabilityReason>();
  const reencode: CapabilityReason | null =
    baseRefusal(facts) ??
    (facts.libx264 === false ? 'no_encoder' : facts.libx264 === null ? 'not_measured' : measuredRefusal(trials?.reencode ?? null, limits));
  if (reencode !== null) reasons.set('reencode', reencode);
  const pip: CapabilityReason | null = pipFactRefusal(facts, limits) ?? reencode ?? (trials?.pip != null ? trialRefusal(trials.pip, limits) : 'not_measured');
  if (pip !== null) reasons.set('pip', pip);

  let level: BoxLevel = 'basic';
  for (const l of BOX_LEVELS) {
    if (l !== 'basic' && reasons.has(l)) break;
    level = l;
  }
  if (input.unreliable === true && level !== 'basic') {
    reasons.set(level, 'unreliable');
    level = BOX_LEVELS[levelRank(level) - 1]!;
  }
  const limit = input.adminLimit ?? null;
  if (limit !== null && levelRank(level) > levelRank(limit)) {
    for (const l of BOX_LEVELS) if (levelRank(l) > levelRank(limit) && levelRank(l) <= levelRank(level)) reasons.set(l, 'limited_by_admin');
    level = limit;
  }
  const refused = BOX_LEVELS.filter((l) => levelRank(l) > levelRank(level)).map((l) => ({ level: l, reason: reasons.get(l) ?? 'not_measured' }));
  return { level, refused };
}

/**
 * The body of the admin's limit (`{ "limit": "basic" | "reencode" | "pip" | null }`). `pip` is the top of the ladder, so
 * it means no limit. Null = refuse it (400).
 */
export function parseCapabilityLimit(body: unknown): { limit: BoxLevel | null } | null {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return null;
  const keys = Object.keys(body);
  if (keys.length !== 1 || keys[0] !== 'limit') return null;
  const v = (body as { limit?: unknown }).limit;
  if (v === null) return { limit: null };
  if (!isBoxLevel(v)) return null;
  return { limit: v === 'pip' ? null : v };
}

/** The level as one word of the features a Box reports to its cloud (letters only, the shape the cloud accepts). */
export const BOX_LEVEL_FEATURES: Readonly<Record<BoxLevel, string>> = { basic: 'boxLevelBasic', reencode: 'boxLevelReencode', pip: 'boxLevelPip' };

/** The level a feature list names; the lowest when it names several; null when none. */
export function boxLevelOfFeatures(features: readonly string[]): BoxLevel | null {
  for (const l of BOX_LEVELS) if (features.includes(BOX_LEVEL_FEATURES[l])) return l;
  return null;
}

/**
 * The `capability` block of the Box health answer (signed in). Absent: the Box does not know yet, or is older. On the
 * cloud only `level` is known (reported by the Box with its features): `refused` is empty and `reported` is true.
 */
export interface BoxCapabilityStatus {
  level: BoxLevel;
  refused: CapabilityRefusal[];
  /** When the trials kept were measured; null when none is kept. */
  measuredAt: string | null;
  /** The admin's lower limit; null: as measured. */
  limit: BoxLevel | null;
  unreliable: boolean;
  /** A trial asked for and waiting for the Box to be idle, or running now. */
  measuring: 'queued' | 'running' | null;
  numbers: CapabilityTrials | null;
  facts: { processors: number; memoryMb: number; hardwareEncoder: BoxFacts['hardwareEncoder'] } | null;
  /** Cloud only: the level is what the Box reported. */
  reported?: true;
}
