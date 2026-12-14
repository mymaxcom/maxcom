import { describe, expect, it } from 'vitest';
import { FramingController } from '../src/live/framing/framingController.ts';
import type { FramingFrame, PersonBox } from '../src/live/framing/framingTypes.ts';

const SW = 1920;
const SH = 1080;
const CHECK_MS = 500;
const FRAME_MS = 40;

/** A person box in the units of the detector (0 to 1 of the camera picture): centre x, top, height. */
function person(cx: number, top: number, h: number, score = 0.9): PersonBox {
  const w = (h * SH * 0.4) / SW;
  return { x: cx - w / 2, y: top, w, h, score };
}

type Script = (tMs: number) => PersonBox[];

/** Runs the controller like the Box does: a check every 500 ms, a crop every frame. */
function drive(c: FramingController, from: number, to: number, script: Script): FramingFrame[] {
  const out: FramingFrame[] = [];
  for (let t = from; t <= to; t += FRAME_MS) {
    if (Math.floor(t / CHECK_MS) > Math.floor((t - FRAME_MS) / CHECK_MS)) c.observe(t, script(t));
    out.push(c.crop(t));
  }
  return out;
}

const seated = (): Script => () => [person(0.5, 0.45, 0.32)];
const fresh = () => new FramingController({ srcW: SW, srcH: SH });

describe('FramingController: the whole picture', () => {
  it('shows the whole picture when nobody is seen', () => {
    const frames = drive(fresh(), 0, 30_000, () => []);
    for (const f of frames) {
      expect(f.rect).toEqual({ x: 0, y: 0, w: SW, h: SH });
      expect(f.mode).toBe('wide');
    }
  });

  it('stays whole until the same person was seen in 4 of 5 checks, then eases in over 3 s', () => {
    const c = fresh();
    const early = drive(c, 0, 1_500, seated()); // 4 checks are 0, 500, 1000, 1500: the 4th lands at 1500
    expect(early.slice(0, -1).every((f) => f.mode === 'wide')).toBe(true);
    const later = drive(c, 1_540, 10_000, seated());
    expect(later.some((f) => f.mode === 'easingIn')).toBe(true);
    expect(later[later.length - 1]!.mode).toBe('tracking');
  });

  it('a person seen in only 3 of 5 checks never starts the crop', () => {
    const c = fresh();
    const frames = drive(c, 0, 20_000, (t) => ((t / CHECK_MS) % 5 < 3 ? [person(0.5, 0.45, 0.32)] : []));
    expect(frames.every((f) => f.mode === 'wide')).toBe(true);
  });
});

describe('FramingController: the target window', () => {
  it('fills the picture with a seated preacher up to the zoom limit, inside the camera picture, even pixels', () => {
    const frames = drive(fresh(), 0, 90_000, seated());
    const last = frames[frames.length - 1]!;
    expect(last.rect.w % 2).toBe(0);
    expect(last.rect.h % 2).toBe(0);
    expect(last.rect.x).toBeGreaterThanOrEqual(0);
    expect(last.rect.y).toBeGreaterThanOrEqual(0);
    expect(last.rect.x + last.rect.w).toBeLessThanOrEqual(SW);
    expect(last.rect.y + last.rect.h).toBeLessThanOrEqual(SH);
    // 0.32 of the height needs 2.56 times: capped at 2.5 times, so the window is 432 high and he is 345.6 / 432 = 0.8
    expect(last.rect.h).toBe(432);
    expect(last.fill ?? 0).toBeGreaterThan(0.75);
    expect(last.underfilled).toBe(false);
    expect(Math.abs((last.rect.w / last.rect.h) - SW / SH)).toBeLessThan(0.01);
  });

  it('aims at 0.82 when the preacher is taller (zoom 1.5 times)', () => {
    // person 0.55 high: window = 0.55 / 0.82 = 0.67 of the height
    const frames = drive(fresh(), 0, 90_000, () => [person(0.5, 0.3, 0.55)]);
    const last = frames[frames.length - 1]!;
    const fill = 0.55 * SH / last.rect.h;
    expect(fill).toBeGreaterThan(0.79);
    expect(fill).toBeLessThan(0.85);
    // his top is about 6% of the window below the top
    const topGap = (0.3 * SH - last.rect.y) / last.rect.h;
    expect(topGap).toBeGreaterThan(0.03);
    expect(topGap).toBeLessThan(0.1);
  });

  it('never zooms past the limit and says so when 0.75 cannot be reached', () => {
    const frames = drive(fresh(), 0, 90_000, () => [person(0.5, 0.5, 0.15)]);
    const last = frames[frames.length - 1]!;
    expect(last.rect.h).toBe(432);
    expect(last.underfilled).toBe(true);
    expect(Math.max(...frames.map((f) => SH / f.rect.h))).toBeLessThanOrEqual(2.5 + 1e-9);
  });

  it('does not push the window past the camera edge when he stands at the edge', () => {
    const frames = drive(fresh(), 0, 90_000, () => [person(0.97, 0.45, 0.32)]);
    for (const f of frames) {
      expect(f.rect.x + f.rect.w).toBeLessThanOrEqual(SW);
      expect(f.rect.x).toBeGreaterThanOrEqual(0);
    }
  });

  it('a single odd check (a wrong box) does not move the window: the median of 3 holds', () => {
    const c = fresh();
    drive(c, 0, 60_000, seated());
    const before = c.crop(60_000).rect;
    c.observe(60_500, [person(0.2, 0.2, 0.6)]);
    const after = drive(c, 60_540, 60_900, () => []).pop()!;
    expect(Math.abs(after.rect.x - before.x)).toBeLessThan(SW * 0.01);
    expect(Math.abs(after.rect.h - before.h)).toBeLessThan(SH * 0.01);
  });
});

describe('FramingController: dead zone, dead band, rates', () => {
  it('does not move while his centre stays in the middle of the window (gestures and leaning)', () => {
    const c = fresh();
    drive(c, 0, 60_000, seated());
    const wobble: Script = (t) => [person(0.5 + 0.03 * Math.sin(t / 700), 0.45, 0.32)];
    const frames = drive(c, 60_040, 90_000, wobble);
    const first = frames[0]!.rect;
    for (const f of frames) expect(f.rect).toEqual(first);
  });

  it('does not change the zoom while the fill stays between 0.77 and 0.88', () => {
    const c = fresh();
    drive(c, 0, 60_000, seated());
    const first = c.crop(60_000).rect;
    const frames = drive(c, 60_040, 90_000, () => [person(0.5, 0.45, 0.32 * 1.05)]); // fill 0.84
    for (const f of frames) {
      expect(f.rect.w).toBe(first.w);
      expect(f.rect.h).toBe(first.h);
    }
  });

  it('pans at most 6% of the picture width a second and moves at most 1% of the width a frame', () => {
    const c = fresh();
    drive(c, 0, 60_000, seated());
    let prev = c.crop(60_000).rect;
    const frames = drive(c, 60_040, 100_000, () => [person(0.62, 0.45, 0.32)]);
    let maxPerFrame = 0;
    for (const f of frames) {
      maxPerFrame = Math.max(maxPerFrame, Math.abs(f.rect.x - prev.x));
      prev = f.rect;
    }
    expect(maxPerFrame).toBeLessThanOrEqual(SW * 0.06 * (FRAME_MS / 1000) + 2);
    expect(maxPerFrame).toBeLessThan(SW * 0.01);
    // and he is followed in the end
    const last = frames[frames.length - 1]!.rect;
    expect(Math.abs(last.x + last.w / 2 - 0.62 * SW)).toBeLessThan(0.05 * SW);
  });
});

describe('FramingController: the head is never cut', () => {
  it('zooms out and keeps the head in when he stands up slowly', () => {
    const c = fresh();
    drive(c, 0, 60_000, seated());
    const stand: Script = (t) => {
      const p = Math.min(1, Math.max(0, (t - 61_000) / 4_000));
      return [person(0.5, 0.45 - 0.2 * p, 0.32 + 0.23 * p)];
    };
    let cut = 0;
    let n = 0;
    for (const f of drive(c, 60_040, 90_000, stand)) {
      n++;
      const t = 60_040 + (n - 1) * FRAME_MS;
      const p = Math.min(1, Math.max(0, (t - 61_000) / 4_000));
      const top = (0.45 - 0.2 * p) * SH;
      if (top < f.rect.y - 0.5) cut++;
    }
    expect(cut).toBe(0);
  });

  it('a window that would cut the head is moved up at once from the newest check', () => {
    const c = fresh();
    drive(c, 0, 60_000, seated());
    c.observe(60_500, [person(0.5, 0.2, 0.55)]);
    const f = c.crop(60_540);
    expect(f.rect.y).toBeLessThanOrEqual(0.2 * SH);
  });
});

describe('FramingController: nobody seen and a lost detector', () => {
  it('holds the window 10 s, then eases to the whole picture over 4 s', () => {
    const c = fresh();
    drive(c, 0, 60_000, seated());
    const held = c.crop(60_000).rect;
    const gone = drive(c, 60_040, 80_000, () => []);
    const at = (t: number) => gone[Math.round((t - 60_040) / FRAME_MS)]!;
    expect(at(65_000).rect).toEqual(held);
    expect(at(69_800).rect).toEqual(held);
    expect(at(65_000).mode).toBe('holding');
    expect(at(72_000).mode).toBe('easingOut');
    expect(at(75_000).rect).toEqual({ x: 0, y: 0, w: SW, h: SH });
    expect(at(78_000).mode).toBe('wide');
  });

  it('eases in again when someone is seen steadily', () => {
    const c = fresh();
    drive(c, 0, 60_000, seated());
    drive(c, 60_040, 80_000, () => []);
    const back = drive(c, 80_040, 120_000, seated());
    expect(back.some((f) => f.mode === 'easingIn')).toBe(true);
    expect(back[back.length - 1]!.rect.h).toBe(432);
  });

  it('a detector that failed: holds 5 s, eases to the whole picture over 4 s, and leaves it when it answers again', () => {
    const c = fresh();
    drive(c, 0, 60_000, seated());
    const held = c.crop(60_000).rect;
    c.detectorLost(60_040);
    const frames: FramingFrame[] = [];
    for (let t = 60_040; t <= 75_000; t += FRAME_MS) frames.push(c.crop(t));
    const at = (t: number) => frames[Math.round((t - 60_040) / FRAME_MS)]!;
    expect(at(64_000).rect).toEqual(held);
    expect(at(66_000).mode).toBe('easingOut');
    expect(at(70_000).rect).toEqual({ x: 0, y: 0, w: SW, h: SH });
    const back = drive(c, 75_000, 100_000, seated());
    expect(back[back.length - 1]!.mode).toBe('tracking');
  });
});

describe('FramingController: several people', () => {
  const preacher = person(0.5, 0.45, 0.32);

  it('ignores a person who walks across the front', () => {
    const c = fresh();
    drive(c, 0, 60_000, seated());
    const before = c.crop(60_000).rect;
    const walker: Script = (t) => [preacher, person(0.1 + ((t - 60_000) / 20_000) * 0.8, 0.4, 0.4)];
    for (const f of drive(c, 60_040, 80_000, walker)) {
      expect(Math.abs(f.rect.x - before.x)).toBeLessThan(SW * 0.01);
      expect(f.rect.h).toBe(before.h);
    }
  });

  it('never chooses a person cut by the bottom edge (jemaah in front of the camera)', () => {
    const c = fresh();
    const front = person(0.2, 0.7, 0.3); // his box reaches the bottom edge
    const frames = drive(c, 0, 60_000, () => [front, preacher]);
    const last = frames[frames.length - 1]!.rect;
    expect(Math.abs(last.x + last.w / 2 - 0.5 * SW)).toBeLessThan(0.06 * SW);
    // a picture with only the cut person is a picture with nobody
    const alone = drive(fresh(), 0, 20_000, () => [front]);
    expect(alone.every((f) => f.mode === 'wide')).toBe(true);
  });

  it('keeps the chosen person when another, smaller person stands still beside him', () => {
    const c = fresh();
    const other = person(0.8, 0.55, 0.15);
    const frames = drive(c, 0, 60_000, (t) => (t < 30_000 ? [preacher] : [preacher, other]));
    const last = frames[frames.length - 1]!.rect;
    expect(Math.abs(last.x + last.w / 2 - 0.5 * SW)).toBeLessThan(0.03 * SW);
  });

  it('changes the chosen person only when he is gone and another is steady for 10 s', () => {
    const c = fresh();
    const other = person(0.8, 0.45, 0.32);
    drive(c, 0, 40_000, () => [preacher]);
    const frames = drive(c, 40_040, 120_000, () => [other]);
    const last = frames[frames.length - 1]!;
    expect(last.mode).toBe('tracking');
    expect(Math.abs(last.rect.x + last.rect.w / 2 - 0.8 * SW)).toBeLessThan(0.06 * SW);
  });

  it('holds both when two people stand together and both fill 0.75 of the window', () => {
    const host = person(0.58, 0.45, 0.32);
    const frames = drive(fresh(), 0, 90_000, () => [preacher, host]);
    const last = frames[frames.length - 1]!.rect;
    const cx = last.x + last.w / 2;
    // the window is centred between the two (0.5 and 0.58)
    expect(Math.abs(cx - 0.54 * SW)).toBeLessThan(0.05 * SW);
    expect(last.x).toBeLessThanOrEqual(0.5 * SW - 0.02 * SW);
    expect(last.x + last.w).toBeGreaterThanOrEqual(0.58 * SW + 0.02 * SW);
  });

  it('stays on the chosen one when a second person is much smaller than the window allows', () => {
    const small = person(0.58, 0.55, 0.18); // 0.18 / (0.32/0.82) = fill 0.46 in the pair window: not kept
    const frames = drive(fresh(), 0, 90_000, () => [preacher, small]);
    const last = frames[frames.length - 1]!.rect;
    expect(Math.abs(last.x + last.w / 2 - 0.5 * SW)).toBeLessThan(0.03 * SW);
  });
});

describe('FramingController: the zoom limit with even windows (gate fix Q8)', () => {
  it('a 2304x1296 picture never gives a window past 2.5 times (520 high, not 518)', async () => {
    const { validateCropRect } = await import('../src/live/framing/cropFeeder.ts');
    const src = { w: 2304, h: 1296 };
    const c = new FramingController({ srcW: src.w, srcH: src.h });
    const box = (): PersonBox[] => [{ x: 0.45, y: 0.45, w: (0.32 * src.h * 0.4) / src.w, h: 0.32, score: 0.9 }];
    let minH = Infinity;
    for (let t = 0; t <= 90_000; t += FRAME_MS) {
      if (Math.floor(t / CHECK_MS) > Math.floor((t - FRAME_MS) / CHECK_MS)) c.observe(t, box());
      const f = c.crop(t);
      expect(() => validateCropRect(f.rect, src)).not.toThrow();
      minH = Math.min(minH, f.rect.h);
    }
    expect(minH).toBe(520);
  });
});
