import { describe, expect, it } from 'vitest';
import {
  BOX_LEVELS,
  BOX_LEVEL_FEATURES,
  CAPABILITY_LIMITS,
  CAPABILITY_REASONS,
  boxLevelOfFeatures,
  decideBoxLevel,
  isBoxLevel,
  levelRank,
  parseCapabilityLimit,
  trialRefusal,
} from '../src/live/boxCapability.ts';
import type { BoxFacts, CapabilityTrials, TrialNumbers } from '../src/live/boxCapability.ts';

const GIB = 1024 ** 3;
const MIB = 1024 ** 2;

/** A strong Windows box: every fact passes. */
const STRONG: BoxFacts = { platform: 'win32', logicalProcessors: 8, memoryBytes: 16 * GIB, ffmpeg: true, libx264: true, hardwareEncoder: 'h264_qsv' };

function trial(over: Partial<TrialNumbers> = {}): TrialNumbers {
  return {
    outcome: 'done',
    encoder: 'h264_qsv',
    seconds: 25,
    framesIn: 625,
    framesOut: 625,
    longestGapMs: 80,
    loopDelayP99Ms: 20,
    healthWorstMs: 40,
    freeMemoryMinBytes: 2 * GIB,
    elapsedMs: 26_000,
    ...over,
  };
}

const PASS: CapabilityTrials = { reencode: trial({ encoder: 'libx264', seconds: 10, framesIn: 250, framesOut: 250 }), pip: trial() };

describe('levels', () => {
  it('has the three levels in order and a guard for each', () => {
    expect(BOX_LEVELS).toEqual(['basic', 'reencode', 'pip']);
    expect(levelRank('basic')).toBeLessThan(levelRank('reencode'));
    expect(levelRank('reencode')).toBeLessThan(levelRank('pip'));
    expect(isBoxLevel('pip')).toBe(true);
    expect(isBoxLevel('PIP')).toBe(false);
    expect(isBoxLevel(null)).toBe(false);
  });

  it('every reason is a code, never a sentence', () => {
    for (const r of CAPABILITY_REASONS) expect(r).toMatch(/^[a-z][a-z_]*$/);
  });

  it('the limits are the design values', () => {
    expect(CAPABILITY_LIMITS.pipMinProcessors).toBe(4);
    expect(CAPABILITY_LIMITS.minFramesRatio).toBe(0.97);
    expect(CAPABILITY_LIMITS.maxGapMs).toBe(500);
    expect(CAPABILITY_LIMITS.maxLoopDelayP99Ms).toBe(100);
    expect(CAPABILITY_LIMITS.maxHealthMs).toBe(300);
    expect(CAPABILITY_LIMITS.minFreeMemoryBytes).toBe(400 * MIB);
    expect(CAPABILITY_LIMITS.reencodeTrialSeconds).toBe(10);
    expect(CAPABILITY_LIMITS.pipTrialSeconds).toBe(25);
    expect(CAPABILITY_LIMITS.totalTrialMs).toBe(60_000);
    expect(CAPABILITY_LIMITS.startQuietMs).toBe(120_000);
    expect(CAPABILITY_LIMITS.guardSustainMs).toBe(5_000);
    expect(CAPABILITY_LIMITS.unreliableStepDowns).toBe(3);
    expect(CAPABILITY_LIMITS.unreliableWindowMs).toBe(7 * 86_400_000);
  });
});

describe('decideBoxLevel: facts', () => {
  it('a strong box with both trials passed reaches pip and refuses nothing', () => {
    expect(decideBoxLevel({ facts: STRONG, trials: PASS })).toEqual({ level: 'pip', refused: [] });
  });

  it('an Android box is basic with the Android reason for both higher levels, whatever the numbers', () => {
    const d = decideBoxLevel({ facts: { ...STRONG, platform: 'android', libx264: false, hardwareEncoder: 'none' }, trials: PASS });
    expect(d).toEqual({ level: 'basic', refused: [{ level: 'reencode', reason: 'android_no_encoder' }, { level: 'pip', reason: 'android_no_encoder' }] });
  });

  it('no ffmpeg at all: basic', () => {
    const d = decideBoxLevel({ facts: { ...STRONG, ffmpeg: false, libx264: null, hardwareEncoder: 'unknown' }, trials: null });
    expect(d.level).toBe('basic');
    expect(d.refused).toEqual([{ level: 'reencode', reason: 'no_ffmpeg' }, { level: 'pip', reason: 'no_ffmpeg' }]);
  });

  it('libx264 missing refuses reencode (no_encoder) and so pip', () => {
    const d = decideBoxLevel({ facts: { ...STRONG, libx264: false }, trials: PASS });
    expect(d.level).toBe('basic');
    expect(d.refused[0]).toEqual({ level: 'reencode', reason: 'no_encoder' });
    expect(d.refused[1]!.level).toBe('pip');
  });

  it('libx264 not known yet: reencode not measured', () => {
    expect(decideBoxLevel({ facts: { ...STRONG, libx264: null }, trials: null }).refused[0]).toEqual({ level: 'reencode', reason: 'not_measured' });
  });

  it.each([
    [{ hardwareEncoder: 'none' as const }, 'no_hardware_encoder'],
    [{ logicalProcessors: 2 }, 'few_processors'],
    [{ logicalProcessors: 3 }, 'few_processors'],
    [{ memoryBytes: 2 * GIB }, 'little_memory'],
    [{ hardwareEncoder: 'unknown' as const }, 'not_measured'],
  ])('facts %o refuse pip with %s even when the pip trial passed', (over, reason) => {
    const d = decideBoxLevel({ facts: { ...STRONG, ...over }, trials: PASS });
    expect(d).toEqual({ level: 'reencode', refused: [{ level: 'pip', reason }] });
  });

  it('a box of 4 GB installed (the system reports a little less) meets the memory floor', () => {
    expect(decideBoxLevel({ facts: { ...STRONG, memoryBytes: 3.84 * GIB }, trials: PASS }).level).toBe('pip');
  });

  it('facts alone never grant pip: every fact passing without a pip trial is reencode, pip not measured', () => {
    expect(decideBoxLevel({ facts: STRONG, trials: null })).toEqual({ level: 'reencode', refused: [{ level: 'pip', reason: 'not_measured' }] });
    expect(decideBoxLevel({ facts: STRONG, trials: { reencode: PASS.reencode, pip: null } })).toEqual({ level: 'reencode', refused: [{ level: 'pip', reason: 'not_measured' }] });
  });
});

describe('decideBoxLevel: missing trial', () => {
  it('no trial at all gives the level the facts and the probes allow, never above reencode', () => {
    for (const facts of [STRONG, { ...STRONG, hardwareEncoder: 'none' as const }, { ...STRONG, logicalProcessors: 64, memoryBytes: 64 * GIB }]) {
      const d = decideBoxLevel({ facts, trials: null });
      expect(d.level).toBe('reencode');
      expect(levelRank(d.level)).toBeLessThanOrEqual(levelRank('reencode'));
    }
  });

  it('no trial on a box without libx264 stays basic', () => {
    expect(decideBoxLevel({ facts: { ...STRONG, libx264: false }, trials: null }).level).toBe('basic');
  });

  it('a reencode trial that could not run stands like no trial: the probe decides, pip not measured', () => {
    const d = decideBoxLevel({ facts: STRONG, trials: { reencode: trial({ outcome: 'error', framesOut: 0, encoder: 'libx264' }), pip: null } });
    expect(d).toEqual({ level: 'reencode', refused: [{ level: 'pip', reason: 'not_measured' }] });
  });

  it('a trial that could not run (error) counts as not measured', () => {
    const d = decideBoxLevel({ facts: STRONG, trials: { reencode: PASS.reencode, pip: trial({ outcome: 'error', framesOut: 0 }) } });
    expect(d).toEqual({ level: 'reencode', refused: [{ level: 'pip', reason: 'not_measured' }] });
  });
});

describe('decideBoxLevel: measured numbers', () => {
  it.each([
    [{ framesOut: 600 }, 'encoder_behind'], // 96%
    [{ outcome: 'timeout' as const, framesOut: 620 }, 'encoder_behind'],
    [{ longestGapMs: 500 }, 'encoder_behind'],
    [{ longestGapMs: null, framesOut: 0 }, 'encoder_behind'],
    [{ loopDelayP99Ms: 100 }, 'box_slow'],
    [{ healthWorstMs: 300 }, 'box_slow'],
    [{ freeMemoryMinBytes: 399 * MIB }, 'memory_low'],
  ])('a pip trial with %o refuses pip with %s', (over, reason) => {
    const d = decideBoxLevel({ facts: STRONG, trials: { reencode: PASS.reencode, pip: trial(over) } });
    expect(d).toEqual({ level: 'reencode', refused: [{ level: 'pip', reason }] });
  });

  it('values just inside every limit pass', () => {
    const edge = trial({ framesOut: Math.ceil(625 * 0.97), longestGapMs: 499, loopDelayP99Ms: 99, healthWorstMs: 299, freeMemoryMinBytes: 400 * MIB });
    expect(trialRefusal(edge)).toBeNull();
  });

  it('a health that could not be read (no server to ask) is not held against the box', () => {
    expect(trialRefusal(trial({ healthWorstMs: null }))).toBeNull();
  });

  it('a failed reencode trial lowers to basic and pip carries the same reason', () => {
    const d = decideBoxLevel({ facts: STRONG, trials: { reencode: trial({ encoder: 'libx264', loopDelayP99Ms: 400 }), pip: PASS.pip } });
    expect(d).toEqual({ level: 'basic', refused: [{ level: 'reencode', reason: 'box_slow' }, { level: 'pip', reason: 'box_slow' }] });
  });

  it('the reasons of pip facts come before a reencode failure', () => {
    const d = decideBoxLevel({ facts: { ...STRONG, logicalProcessors: 2 }, trials: { reencode: trial({ freeMemoryMinBytes: 0 }), pip: null } });
    expect(d.refused).toEqual([{ level: 'reencode', reason: 'memory_low' }, { level: 'pip', reason: 'few_processors' }]);
  });

  it('several faults give one reason, the memory first, then the answering, then the encoder', () => {
    expect(trialRefusal(trial({ freeMemoryMinBytes: 0, loopDelayP99Ms: 500, framesOut: 0 }))).toBe('memory_low');
    expect(trialRefusal(trial({ loopDelayP99Ms: 500, framesOut: 0 }))).toBe('box_slow');
  });
});

describe('decideBoxLevel: unreliable and the admin limit', () => {
  it('unreliable lowers the measured level by one step', () => {
    expect(decideBoxLevel({ facts: STRONG, trials: PASS, unreliable: true })).toEqual({ level: 'reencode', refused: [{ level: 'pip', reason: 'unreliable' }] });
    expect(decideBoxLevel({ facts: STRONG, trials: { reencode: PASS.reencode, pip: null }, unreliable: true })).toEqual({
      level: 'basic',
      refused: [{ level: 'reencode', reason: 'unreliable' }, { level: 'pip', reason: 'not_measured' }],
    });
    expect(decideBoxLevel({ facts: { ...STRONG, libx264: false }, trials: null, unreliable: true }).level).toBe('basic');
  });

  it('an admin limit only lowers', () => {
    expect(decideBoxLevel({ facts: STRONG, trials: PASS, adminLimit: 'reencode' })).toEqual({ level: 'reencode', refused: [{ level: 'pip', reason: 'limited_by_admin' }] });
    expect(decideBoxLevel({ facts: STRONG, trials: PASS, adminLimit: 'basic' })).toEqual({
      level: 'basic',
      refused: [{ level: 'reencode', reason: 'limited_by_admin' }, { level: 'pip', reason: 'limited_by_admin' }],
    });
    // a limit above what was reached changes nothing, and keeps the real reason
    expect(decideBoxLevel({ facts: { ...STRONG, hardwareEncoder: 'none' }, trials: PASS, adminLimit: 'pip' })).toEqual({ level: 'reencode', refused: [{ level: 'pip', reason: 'no_hardware_encoder' }] });
    expect(decideBoxLevel({ facts: STRONG, trials: null, adminLimit: 'basic' })).toEqual({
      level: 'basic',
      refused: [{ level: 'reencode', reason: 'limited_by_admin' }, { level: 'pip', reason: 'not_measured' }],
    });
  });

  it('never raises: every combination stays at or under the level without a limit', () => {
    for (const adminLimit of [null, ...BOX_LEVELS]) {
      for (const unreliable of [false, true]) {
        for (const trials of [null, PASS, { reencode: PASS.reencode, pip: null }]) {
          const free = decideBoxLevel({ facts: STRONG, trials });
          const d = decideBoxLevel({ facts: STRONG, trials, unreliable, adminLimit });
          expect(levelRank(d.level)).toBeLessThanOrEqual(levelRank(free.level));
          if (adminLimit !== null) expect(levelRank(d.level)).toBeLessThanOrEqual(levelRank(adminLimit));
          // one reason per level not reached, in ladder order
          expect(d.refused.map((r) => r.level)).toEqual(BOX_LEVELS.filter((l) => levelRank(l) > levelRank(d.level)));
        }
      }
    }
  });
});

describe('the wire helpers', () => {
  it('parses the admin limit body', () => {
    expect(parseCapabilityLimit({ limit: 'basic' })).toEqual({ limit: 'basic' });
    expect(parseCapabilityLimit({ limit: 'reencode' })).toEqual({ limit: 'reencode' });
    expect(parseCapabilityLimit({ limit: null })).toEqual({ limit: null });
    // pip is the top: a limit of pip is the same as no limit
    expect(parseCapabilityLimit({ limit: 'pip' })).toEqual({ limit: null });
    for (const bad of [null, [], 'basic', {}, { limit: 'x' }, { limit: 1 }, { limit: 'basic', extra: true }]) expect(parseCapabilityLimit(bad)).toBeNull();
  });

  it('the level travels as one letters-only feature word and is read back', () => {
    for (const l of BOX_LEVELS) {
      expect(BOX_LEVEL_FEATURES[l]).toMatch(/^[A-Za-z]{1,30}$/);
      expect(boxLevelOfFeatures(['video', BOX_LEVEL_FEATURES[l], 'videoSources'])).toBe(l);
    }
    expect(boxLevelOfFeatures(['video'])).toBeNull();
    // two words (a corrupt list): the lower one
    expect(boxLevelOfFeatures([BOX_LEVEL_FEATURES.pip, BOX_LEVEL_FEATURES.basic])).toBe('basic');
  });
});
