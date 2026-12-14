import { describe, expect, it } from 'vitest';
import { FILL_PASS, FillTally, boxFill, headIsCut } from '../src/live/framing/fillMeasure.ts';
import { FramingController } from '../src/live/framing/framingController.ts';
import type { PersonBox } from '../src/live/framing/framingTypes.ts';

const SW = 1920;
const SH = 1080;
const SRC = { w: SW, h: SH };

function box(cx: number, top: number, h: number): PersonBox {
  const w = (h * SH * 0.4) / SW;
  return { x: cx - w / 2, y: top, w, h, score: 0.9 };
}

describe('boxFill and headIsCut', () => {
  const whole = { x: 0, y: 0, w: SW, h: SH };
  it('is the height of the person box divided by the height of the picture', () => {
    expect(boxFill(box(0.5, 0.3, 0.5), whole, SRC)).toBeCloseTo(0.5, 5);
    expect(boxFill(box(0.5, 0.45, 0.32), { x: 576, y: 486 - 26, w: 768, h: 432 }, SRC)).toBeCloseTo(345.6 / 432, 3);
  });
  it('counts only the part of the box inside the picture', () => {
    // the window starts 100 px below his top: 100 px of him are cut off
    const f = boxFill(box(0.5, 0.4, 0.4), { x: 576, y: 532, w: 768, h: 432 }, SRC);
    expect(f).toBeCloseTo((0.4 * SH - 100) / 432, 3);
  });
  it('is 0 when he is outside the picture', () => {
    expect(boxFill(box(0.1, 0.4, 0.4), { x: 1200, y: 0, w: 700, h: 394 }, SRC)).toBe(0);
  });
  it('says the head is cut when his top is above the picture by more than a pixel', () => {
    expect(headIsCut(box(0.5, 0.4, 0.3), { x: 0, y: 440, w: SW, h: 600 }, SRC)).toBe(true);
    expect(headIsCut(box(0.5, 0.4, 0.3), { x: 0, y: 400, w: SW, h: 600 }, SRC)).toBe(false);
    // a box that is cut by the camera's own top edge is not cut by the window
    expect(headIsCut(box(0.5, 0, 0.3), { x: 0, y: 0, w: SW, h: SH }, SRC)).toBe(false);
  });
});

describe('FillTally', () => {
  it('fails when fewer than 90% of the seconds are above 0.75', () => {
    const t = new FillTally();
    for (let i = 0; i < 89; i++) t.addSecond(0.8, false);
    for (let i = 0; i < 11; i++) t.addSecond(0.6, false);
    const r = t.result();
    expect(r.seconds).toBe(100);
    expect(r.aboveShare).toBeCloseTo(0.89, 5);
    expect(r.pass).toBe(false);
  });
  it('exactly 90% above 0.75 passes; 0.75 itself does not count as above', () => {
    const t = new FillTally();
    for (let i = 0; i < 90; i++) t.addSecond(0.76, false);
    for (let i = 0; i < 10; i++) t.addSecond(0.75, false);
    expect(t.result().pass).toBe(true);
    const u = new FillTally();
    for (let i = 0; i < 100; i++) u.addSecond(0.75, false);
    expect(u.result().aboveShare).toBe(0);
  });
  it('fails on a head cut in 1% of the seconds or more', () => {
    const t = new FillTally();
    for (let i = 0; i < 99; i++) t.addSecond(0.8, false);
    t.addSecond(0.8, true);
    expect(t.result().pass).toBe(false);
  });
  it('with no seconds it is not a pass (nothing was measured)', () => {
    expect(new FillTally().result().pass).toBe(false);
  });
  it('FILL_PASS is the design number', () => {
    expect(FILL_PASS).toBe(0.75);
  });
});

/* ---------------------------------------------------------------- the 75% target on simulated kuliah */

/** A small deterministic random source, so a failure can be run again. */
function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

interface Scene {
  /** Who is really in the camera picture at this time (the detector sees these, with noise). */
  people(tSec: number): { id: string; box: PersonBox; preacher: boolean }[];
}

/**
 * Runs the controller over a scene like the Box does (a check twice a second with the detector's own noise and misses, a
 * crop every frame) and measures, once a second, the fill and the head of the preacher in the finished picture.
 */
function measure(scene: Scene, seconds: number, seed: number, missRate = 0.05): ReturnType<FillTally['result']> {
  const rand = rng(seed);
  const c = new FramingController({ srcW: SW, srcH: SH });
  const tally = new FillTally();
  for (let ms = 0; ms <= seconds * 1000; ms += 40) {
    const t = ms / 1000;
    const people = scene.people(t);
    if (Math.floor(ms / 500) > Math.floor((ms - 40) / 500)) {
      const seen: PersonBox[] = [];
      for (const p of people) {
        if (rand() < missRate) continue;
        const j = () => (rand() - 0.5) * 0.02; // +-1% jitter on every edge
        seen.push({ x: p.box.x + j() * 0.5, y: p.box.y + j(), w: p.box.w, h: Math.max(0.05, p.box.h + j()), score: 0.7 + rand() * 0.25 });
      }
      c.observe(ms, seen);
    }
    const f = c.crop(ms);
    if (ms % 1000 === 0) {
      const pre = people.find((p) => p.preacher);
      if (pre) tally.addSecond(boxFill(pre.box, f.rect, SRC), headIsCut(pre.box, f.rect, SRC));
    }
  }
  return tally.result();
}

const sway = (t: number, a = 0.012, p = 5.3) => a * Math.sin(t / p);

describe('the 75% target on simulated kuliah (10 minutes each)', () => {
  it('seated preacher, gestures: more than 0.75 in at least 90% of the seconds, head never cut', () => {
    const r = measure({ people: (t) => [{ id: 'p', preacher: true, box: box(0.5 + sway(t), 0.45 + sway(t, 0.004, 3), 0.32) }] }, 600, 1);
    expect(r.aboveShare).toBeGreaterThanOrEqual(0.9);
    expect(r.headCutShare).toBeLessThan(0.01);
    expect(r.pass).toBe(true);
  });

  it('sits, stands up, walks to and fro, sits again', () => {
    const scene: Scene = {
      people: (t) => {
        const up = Math.min(1, Math.max(0, (t - 120) / 6)) - Math.min(1, Math.max(0, (t - 400) / 6));
        const walk = t > 140 && t < 380 ? 0.15 * Math.sin((t - 140) / 9.5) : 0;
        return [{ id: 'p', preacher: true, box: box(0.5 + walk + sway(t), 0.45 - 0.2 * up, 0.32 + 0.23 * up) }];
      },
    };
    const r = measure(scene, 600, 2);
    expect(r.aboveShare).toBeGreaterThanOrEqual(0.9);
    expect(r.headCutShare).toBeLessThan(0.01);
  });

  it('host and preacher together at the front, a question at the end', () => {
    const scene: Scene = {
      people: (t) => {
        const list = [{ id: 'p', preacher: true, box: box(0.5 + sway(t), 0.45, 0.32) }];
        if (t > 500) list.push({ id: 'h', preacher: false, box: box(0.6 + sway(t, 0.01, 4), 0.46, 0.31) });
        return list;
      },
    };
    const r = measure(scene, 600, 3);
    expect(r.aboveShare).toBeGreaterThanOrEqual(0.9);
    expect(r.headCutShare).toBeLessThan(0.01);
  });

  it('people walk past in front, jemaah in front of the camera, one check in five missed', () => {
    const scene: Scene = {
      people: (t) => {
        const list = [
          { id: 'p', preacher: true, box: box(0.5 + sway(t), 0.45, 0.32) },
          { id: 'j', preacher: false, box: box(0.15, 0.7, 0.3) }, // cut by the bottom edge
        ];
        const k = t % 90;
        if (k < 25) list.push({ id: 'w', preacher: false, box: box(0.05 + (k / 25) * 0.9, 0.42, 0.4) });
        return list;
      },
    };
    const r = measure(scene, 600, 4, 0.2);
    expect(r.aboveShare).toBeGreaterThanOrEqual(0.9);
    expect(r.headCutShare).toBeLessThan(0.01);
  });
});
