import { describe, expect, it } from 'vitest';
import { RecentRate } from '../src/live/relay.ts';

/* The recent speed of a run, against ffmpeg's `speed=` that averages the whole run (audit 2, M2). */

/** Feeds `seconds` of progress at `rate` output seconds per wall second, one sample every 0.5 s. */
function feed(r: RecentRate, from: { t: number; us: number }, seconds: number, rate: number): { t: number; us: number } {
  let { t, us } = from;
  for (let i = 0; i < seconds * 2; i++) {
    t += 500;
    us += rate * 500 * 1000;
    r.add(t, us);
  }
  return { t, us };
}

describe('RecentRate', () => {
  it('is null while the run is younger than 10 s', () => {
    const r = new RecentRate();
    const at = feed(r, { t: 0, us: 0 }, 8, 1);
    expect(r.speed(at.t, at.us)).toBeNull();
  });

  it('reads about 1 for a healthy run', () => {
    const r = new RecentRate();
    const at = feed(r, { t: 0, us: 0 }, 30, 1);
    expect(r.speed(at.t, at.us)).toBeCloseTo(1, 2);
  });

  it('an hour of 1.0 does not hide a run that has just fallen to 0.5', () => {
    const r = new RecentRate();
    let at = feed(r, { t: 0, us: 0 }, 3600, 1);
    at = feed(r, at, 6, 0.5);
    // the whole-run average would still read 0.9997
    expect(r.speed(at.t, at.us)).toBeLessThan(0.9);
  });

  it('one stalled second reads healthy, and so does the time after it', () => {
    const r = new RecentRate();
    let at = feed(r, { t: 0, us: 0 }, 60, 1);
    at = feed(r, at, 1, 0);
    expect(r.speed(at.t, at.us)).toBeGreaterThanOrEqual(0.9);
    at = feed(r, at, 4, 1);
    expect(r.speed(at.t, at.us)).toBeGreaterThanOrEqual(0.9);
  });

  it('a run that went quiet decays to nothing instead of keeping its last speed', () => {
    const r = new RecentRate();
    const at = feed(r, { t: 0, us: 0 }, 30, 1);
    expect(r.speed(at.t + 12_000, at.us)).toBeLessThan(0.5);
  });

  it('keeps a bounded number of samples', () => {
    const r = new RecentRate();
    feed(r, { t: 0, us: 0 }, 3600, 1);
    expect((r as unknown as { samples: unknown[] }).samples.length).toBeLessThan(40);
  });

  it('reset forgets the run', () => {
    const r = new RecentRate();
    const at = feed(r, { t: 0, us: 0 }, 30, 1);
    r.reset();
    expect(r.speed(at.t, at.us)).toBeNull();
  });
});
