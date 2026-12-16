import { describe, expect, it } from 'vitest';
import { AUTO_FRAME_FEATURE, autoFrameFeatures, autoFrameSwitch, decideAutoFrame, effectiveAutoFrame } from '../src/live/framing/framingCapability.ts';

const ok = { ok: true as const, ms: 800 };

describe('decideAutoFrame', () => {
  it('is available on a Windows Box at level pip whose start check passed', () => {
    expect(decideAutoFrame({ platform: 'windows', level: 'pip', check: ok, threads: 8 })).toEqual({ available: true, reason: null });
  });
  it('is not available on Android, with the reason first', () => {
    expect(decideAutoFrame({ platform: 'android', level: 'pip', check: ok, threads: 8 })).toEqual({ available: false, reason: 'android' });
  });
  it('is not available below the level pip', () => {
    expect(decideAutoFrame({ platform: 'windows', level: 'reencode', check: ok, threads: 8 })).toEqual({ available: false, reason: 'level' });
    expect(decideAutoFrame({ platform: 'windows', level: 'basic', check: ok, threads: 8 })).toEqual({ available: false, reason: 'level' });
  });
  it('is not available before the start check ran, or when it failed (with a reason the app can word)', () => {
    expect(decideAutoFrame({ platform: 'windows', level: 'pip', check: null, threads: 8 })).toEqual({ available: false, reason: 'not_checked' });
    expect(decideAutoFrame({ platform: 'windows', level: 'pip', check: { ok: false, reason: 'model_missing', ms: 1 }, threads: 8 })).toEqual({ available: false, reason: 'detector_missing' });
    expect(decideAutoFrame({ platform: 'windows', level: 'pip', check: { ok: false, reason: 'runtime_missing', ms: 1 }, threads: 8 })).toEqual({ available: false, reason: 'detector_missing' });
    expect(decideAutoFrame({ platform: 'windows', level: 'pip', check: { ok: false, reason: 'too_slow', ms: 3000 }, threads: 8 })).toEqual({ available: false, reason: 'detector_slow' });
    expect(decideAutoFrame({ platform: 'windows', level: 'pip', check: { ok: false, reason: 'detect_failed', ms: 5 }, threads: 8 })).toEqual({ available: false, reason: 'detector_failed' });
    expect(decideAutoFrame({ platform: 'windows', level: 'pip', check: { ok: false, reason: 'bad_output', ms: 5 }, threads: 8 })).toEqual({ available: false, reason: 'detector_failed' });
  });
  it('is grey on a weak Box with fewer than 8 threads, after the platform and level checks', () => {
    expect(decideAutoFrame({ platform: 'windows', level: 'pip', check: ok, threads: 4 })).toEqual({ available: false, reason: 'weak' });
    expect(decideAutoFrame({ platform: 'windows', level: 'pip', check: null, threads: 7 })).toEqual({ available: false, reason: 'weak' });
    expect(decideAutoFrame({ platform: 'windows', level: 'pip', check: ok, threads: 8 })).toEqual({ available: true, reason: null });
    expect(decideAutoFrame({ platform: 'windows', level: 'basic', check: ok, threads: 4 }).reason).toBe('level');
    expect(decideAutoFrame({ platform: 'android', level: 'pip', check: ok, threads: 4 }).reason).toBe('android');
  });
  it('a platform that is neither is treated as not able', () => {
    expect(decideAutoFrame({ platform: 'other', level: 'pip', check: ok, threads: 8 }).available).toBe(false);
  });
});

describe('the feature videoAutoFrame', () => {
  it('has the name the design gives', () => {
    expect(AUTO_FRAME_FEATURE).toBe('videoAutoFrame');
  });
  it('is listed only when available, once, and removed when it is not', () => {
    const yes = { available: true as const, reason: null };
    const no = { available: false as const, reason: 'level' as const };
    expect(autoFrameFeatures(['videoPip'], yes)).toEqual(['videoPip', 'videoAutoFrame']);
    expect(autoFrameFeatures(['videoPip', 'videoAutoFrame'], yes)).toEqual(['videoPip', 'videoAutoFrame']);
    expect(autoFrameFeatures(['videoPip', 'videoAutoFrame'], no)).toEqual(['videoPip']);
    expect(autoFrameFeatures([], no)).toEqual([]);
  });
  it('does not change the list it was given', () => {
    const f = ['videoPip'];
    autoFrameFeatures(f, { available: true, reason: null });
    expect(f).toEqual(['videoPip']);
  });
});

describe('the switch and what a live uses', () => {
  const yes = { available: true as const, reason: null };
  const no = { available: false as const, reason: 'android' as const };
  it('is off by default on a Box that passed the check (a usable row, switched off)', () => {
    expect(autoFrameSwitch(yes, null)).toEqual({ enabled: true, on: false, reason: null });
    expect(effectiveAutoFrame(yes, null)).toBe(false);
  });
  it('follows the admin\'s own choice once he has made one', () => {
    expect(autoFrameSwitch(yes, false)).toEqual({ enabled: true, on: false, reason: null });
    expect(effectiveAutoFrame(yes, false)).toBe(false);
    expect(effectiveAutoFrame(yes, true)).toBe(true);
  });
  it('is a grey row with the reason where it cannot be done, and a live never crops there whatever was stored', () => {
    expect(autoFrameSwitch(no, null)).toEqual({ enabled: false, on: false, reason: 'android' });
    expect(autoFrameSwitch(no, true)).toEqual({ enabled: false, on: false, reason: 'android' });
    expect(effectiveAutoFrame(no, true)).toBe(false);
  });
});
