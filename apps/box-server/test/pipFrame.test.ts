import { describe, expect, it } from 'vitest';
import { PIP_CORNERS, pipRect } from '@surau/core';
import {
  FrameReader,
  GUARD_STEADY_MS,
  MainQueue,
  SMALL_BACK_STABLE_MS,
  SMALL_STALL_MS,
  SmallGate,
  blackNv12,
  copyNv12,
  cornerRect,
  nv12Size,
} from '../src/live/pipFrame.ts';

function picture(w: number, h: number, y: number, uv: number): Buffer {
  const b = Buffer.alloc(nv12Size(w, h), uv);
  b.fill(y, 0, w * h);
  return b;
}

describe('cornerRect', () => {
  it('is the pipRect of the core package for every corner and size', () => {
    for (const [w, h] of [[1920, 1080], [1280, 720], [192, 108], [640, 360]] as const) {
      for (const c of PIP_CORNERS) expect(cornerRect(c, w, h)).toEqual(pipRect(c, w, h));
    }
  });
  it('gives the four rectangles at 1920x1080', () => {
    expect(cornerRect('tl', 1920, 1080)).toEqual({ x: 32, y: 310, w: 498, h: 280 });
    expect(cornerRect('tr', 1920, 1080)).toEqual({ x: 1390, y: 310, w: 498, h: 280 });
    expect(cornerRect('bl', 1920, 1080)).toEqual({ x: 32, y: 630, w: 498, h: 280 });
    expect(cornerRect('br', 1920, 1080)).toEqual({ x: 1390, y: 630, w: 498, h: 280 });
  });
  it('refuses an unknown corner', () => {
    expect(() => cornerRect('xx' as never, 1920, 1080)).toThrow(RangeError);
  });
});

describe('copyNv12', () => {
  const DW = 192;
  const DH = 108;

  it('puts the picture in each of the four pipRect rectangles and touches nothing outside', () => {
    for (const c of PIP_CORNERS) {
      const r = pipRect(c, DW, DH);
      const dst = picture(DW, DH, 50, 60);
      const src = picture(r.w, r.h, 200, 210);
      copyNv12(dst, DW, DH, src, r.w, r.h, r.x, r.y);
      for (let y = 0; y < DH; y++) {
        for (let x = 0; x < DW; x++) {
          const inside = x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
          expect(dst[y * DW + x]).toBe(inside ? 200 : 50);
        }
      }
      for (let row = 0; row < DH / 2; row++) {
        for (let x = 0; x < DW; x++) {
          const inside = x >= r.x && x < r.x + r.w && row >= r.y / 2 && row < (r.y + r.h) / 2;
          expect(dst[DW * DH + row * DW + x]).toBe(inside ? 210 : 60);
        }
      }
    }
  });

  it('never writes outside the frame: refuses a picture that would leave it, odd numbers and wrong buffers', () => {
    const dst = picture(DW, DH, 1, 2);
    const before = Buffer.from(dst);
    const src = picture(48, 26, 9, 9);
    expect(() => copyNv12(dst, DW, DH, src, 48, 26, DW - 46, 10)).toThrow(RangeError);
    expect(() => copyNv12(dst, DW, DH, src, 48, 26, 10, DH - 24)).toThrow(RangeError);
    expect(() => copyNv12(dst, DW, DH, src, 48, 26, 11, 10)).toThrow(RangeError);
    expect(() => copyNv12(dst, DW, DH, src, 48, 26, 10, -2)).toThrow(RangeError);
    expect(() => copyNv12(dst, DW, DH, Buffer.alloc(10), 48, 26, 10, 10)).toThrow(RangeError);
    expect(dst.equals(before)).toBe(true);
  });

  it('black is limited-range black', () => {
    const b = blackNv12(4, 2);
    expect([...b]).toEqual([16, 16, 16, 16, 16, 16, 16, 16, 128, 128, 128, 128]);
  });
});

describe('FrameReader', () => {
  it('a frame split across many chunks is put together', () => {
    const r = new FrameReader(12, 2);
    const f = Buffer.from([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    const seen: number[][] = [];
    let n = 0;
    for (let i = 0; i < f.length; i += 5) n += r.push(f.subarray(i, i + 5), (x) => seen.push([...x]));
    expect(n).toBe(1);
    expect(seen).toEqual([[...f]]);
    expect(r.frames).toBe(1);
  });
  it('two and a half frames in one chunk give two frames and the half frame is dropped at the end', () => {
    const r = new FrameReader(4, 3);
    const chunk = Buffer.from([1, 1, 1, 1, 2, 2, 2, 2, 3, 3]);
    expect(r.push(chunk)).toBe(2);
    expect([...r.latest!]).toEqual([2, 2, 2, 2]);
    expect(r.frames).toBe(2);
    // the feeder ends here: the half frame is never shown
    expect([...r.latest!]).toEqual([2, 2, 2, 2]);
  });
  it('a whole frame is not overwritten while a newer one is written', () => {
    const r = new FrameReader(2, 2);
    r.push(Buffer.from([1, 1]));
    const first = r.latest!;
    r.push(Buffer.from([2]));
    expect([...first]).toEqual([1, 1]);
  });
  it('refuses a bad size', () => {
    expect(() => new FrameReader(0)).toThrow(RangeError);
    expect(() => new FrameReader(4, 1)).toThrow(RangeError);
  });
});

describe('MainQueue', () => {
  const f = (n: number): Buffer => Buffer.from([n]);
  it('keeps one frame in reserve and repeats (null) when it is empty', () => {
    const q = new MainQueue();
    q.push(f(1));
    expect(q.take()).toBeNull();
    q.push(f(2));
    expect(q.take()?.[0]).toBe(1);
    expect(q.take()?.[0]).toBe(2);
    expect(q.take()).toBeNull();
  });
  it('holds at most three and skips the oldest', () => {
    const q = new MainQueue();
    for (let i = 1; i <= 5; i++) q.push(f(i));
    expect(q.skipped).toBe(2);
    expect(q.take()?.[0]).toBe(3);
  });
  it('keep(n) drops the oldest', () => {
    const q = new MainQueue();
    for (let i = 1; i <= 3; i++) q.push(f(i));
    q.keep(1);
    expect(q.take()).toBeNull();
    q.push(f(4));
    expect(q.take()?.[0]).toBe(3);
  });
});

describe('SmallGate', () => {
  it('shows after steady frames for the stable time, and leaves out after the stall time', () => {
    const g = new SmallGate();
    let t = 0;
    let ev: string | null = null;
    for (; t <= SMALL_BACK_STABLE_MS - 40; t += 40) {
      g.frame(t);
      ev = g.update(t);
      expect(ev).toBeNull();
    }
    g.frame(t);
    expect(g.update(t)).toBe('shown');
    expect(g.update(t + SMALL_STALL_MS)).toBeNull();
    expect(g.update(t + SMALL_STALL_MS + 1)).toBe('lost');
    expect(g.shown).toBe(false);
  });
  it('three losses inside 60 s raise the steady time to 5 s, and a quiet minute lowers it again', () => {
    const g = new SmallGate();
    let t = 0;
    const bringBack = (need: number): boolean => {
      const start = t;
      let shown = false;
      for (; t - start <= need; t += 40) {
        g.frame(t);
        if (g.update(t) === 'shown') {
          shown = true;
          break;
        }
      }
      return shown;
    };
    for (let i = 0; i < 3; i++) {
      expect(bringBack(SMALL_BACK_STABLE_MS + 80)).toBe(true);
      expect(g.down(t)).toBe('lost');
      t += 100;
    }
    expect(bringBack(SMALL_BACK_STABLE_MS + 400)).toBe(false);
    g.down(t);
    expect(bringBack(GUARD_STEADY_MS + 80)).toBe(true);
    g.down(t);
    t += 61_000;
    expect(bringBack(SMALL_BACK_STABLE_MS + 80)).toBe(true);
  });
  it('a gap longer than the stall time restarts the steady count', () => {
    const g = new SmallGate();
    g.frame(0);
    g.frame(900);
    expect(g.update(1000)).toBeNull();
    expect(g.update(1899)).toBeNull();
    expect(g.update(1901)).toBeNull();
  });
  it('reset forgets the picture without counting a loss', () => {
    const g = new SmallGate();
    g.force(0);
    g.reset();
    expect(g.shown).toBe(false);
    expect(g.update(10_000)).toBeNull();
  });
});
