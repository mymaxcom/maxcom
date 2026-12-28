import { describe, expect, it } from 'vitest';
import { PIP_CORNERS, pipRect } from '@surau/core';
import {
  FrameReader,
  GUARD_STEADY_MS,
  MainQueue,
  SMALL_BACK_STABLE_MS,
  SMALL_HOLD_MS,
  SMALL_STALL_MS,
  SmallGate,
  blackNv12,
  copyNv12,
  cornerRect,
  cropNv12Into,
  nv12Size,
  scaleNv12Into,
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

describe('cropNv12Into', () => {
  const SW = 32;
  const SH = 16;
  const src = Buffer.from(Array.from({ length: nv12Size(SW, SH) }, (_, i) => i % 251));

  it('puts a window of the source at its place, luma and chroma, and touches nothing else', () => {
    const dst = Buffer.alloc(nv12Size(24, 20), 255);
    cropNv12Into(dst, 24, 20, src, SW, SH, 6, 4, 10, 8, 12, 2);
    for (let y = 0; y < 20; y++) {
      for (let x = 0; x < 24; x++) expect(dst[y * 24 + x]).toBe(x >= 12 && x < 22 && y >= 2 && y < 10 ? src[(y + 2) * SW + x - 6] : 255);
    }
    for (let y = 0; y < 10; y++) {
      for (let x = 0; x < 24; x++) expect(dst[24 * 20 + y * 24 + x]).toBe(x >= 12 && x < 22 && y >= 1 && y < 5 ? src[SW * SH + (y + 1) * SW + x - 6] : 255);
    }
  });

  it('a whole picture is copied as it is', () => {
    const dst = Buffer.alloc(nv12Size(SW, SH));
    cropNv12Into(dst, SW, SH, src, SW, SH, 0, 0, SW, SH, 0, 0);
    expect(dst.equals(src)).toBe(true);
  });

  it('refuses odd numbers, wrong buffers and windows that leave either picture', () => {
    const dst = Buffer.alloc(nv12Size(24, 20), 7);
    const bad: Array<[number, number, number, number, number, number]> = [
      [1, 0, 10, 8, 0, 0], [0, 0, 9, 8, 0, 0], [0, 0, 10, 8, 0, 3], [-2, 0, 10, 8, 0, 0], [24, 0, 10, 8, 0, 0], [0, 10, 10, 8, 0, 0], [0, 0, 10, 8, 16, 0], [0, 0, 10, 8, 0, 14],
    ];
    for (const [sx, sy, w, h, x, y] of bad) expect(() => cropNv12Into(dst, 24, 20, src, SW, SH, sx, sy, w, h, x, y)).toThrow(RangeError);
    expect(() => cropNv12Into(Buffer.alloc(9), 24, 20, src, SW, SH, 0, 0, 10, 8, 0, 0)).toThrow(RangeError);
    expect(() => cropNv12Into(dst, 24, 20, Buffer.alloc(9), SW, SH, 0, 0, 10, 8, 0, 0)).toThrow(RangeError);
    expect(dst.every((v) => v === 7)).toBe(true);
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
  it('shows after steady frames for the stable time, and leaves out after the hold time', () => {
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
    expect(g.update(t + SMALL_HOLD_MS)).toBeNull();
    expect(g.update(t + SMALL_HOLD_MS + 1)).toBe('lost');
    expect(g.shown).toBe(false);
  });
  it('holds the picture through a gap shorter than the hold time (no blink)', () => {
    const g = new SmallGate();
    g.force(0);
    for (const t of [800, 1500, 2500, 3000]) expect(g.update(t)).toBeNull();
    expect(g.shown).toBe(true);
    g.frame(2900);
    expect(g.update(5900)).toBeNull();
    expect(g.shown).toBe(true);
    expect(g.update(5901)).toBe('lost');
  });
  it('after a loss it needs steady frames again, a gap above the stall time restarts that count', () => {
    const g = new SmallGate();
    g.force(0);
    expect(g.update(SMALL_HOLD_MS + 1)).toBe('lost');
    let t = 4000;
    for (; t < 4000 + SMALL_BACK_STABLE_MS; t += 40) {
      g.frame(t);
      expect(g.update(t)).toBeNull();
    }
    g.frame(t);
    expect(g.update(t)).toBe('shown');
    const h = new SmallGate();
    h.force(0);
    h.update(SMALL_HOLD_MS + 1);
    h.frame(4000);
    h.frame(4040);
    for (t = 4040 + SMALL_STALL_MS + 200; t < 4940 + SMALL_BACK_STABLE_MS; t += 40) {
      h.frame(t);
      expect(h.update(t)).toBeNull();
    }
    h.frame(t);
    expect(h.update(t)).toBe('shown');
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

describe('scaleNv12Into', () => {
  const lumaOf = (b: Uint8Array, w: number, x: number, y: number): number => b[y * w + x]!;
  const uvOf = (b: Uint8Array, w: number, h: number, x: number, y: number): [number, number] => [b[w * h + y * w + x * 2]!, b[w * h + y * w + x * 2 + 1]!];

  it('a flat colour stays that colour, in Y and in UV', () => {
    const dst = Buffer.alloc(nv12Size(332, 188), 0);
    scaleNv12Into(dst, 332, 188, picture(1280, 720, 77, 99), 1280, 720);
    for (const [x, y] of [[0, 0], [331, 187], [166, 94]] as const) expect(lumaOf(dst, 332, x, y)).toBe(77);
    for (let i = 332 * 188; i < dst.length; i++) expect(dst[i]).toBe(99);
  });
  it('a two-colour split keeps its border at the right place', () => {
    const w = 1280;
    const h = 720;
    const src = picture(w, h, 0, 128);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) src[y * w + x] = x < 640 ? 40 : 220;
    for (let y = 0; y < h / 2; y++) for (let x = 0; x < w / 2; x++) {
      src[w * h + y * w + x * 2] = x < 320 ? 90 : 160;
      src[w * h + y * w + x * 2 + 1] = x < 320 ? 110 : 150;
    }
    const dst = Buffer.alloc(nv12Size(332, 188));
    scaleNv12Into(dst, 332, 188, src, w, h);
    for (let y = 0; y < 188; y += 17) {
      expect(lumaOf(dst, 332, 165, y)).toBe(40);
      expect(lumaOf(dst, 332, 166, y)).toBe(220);
    }
    expect(uvOf(dst, 332, 188, 82, 40)).toEqual([90, 110]);
    expect(uvOf(dst, 332, 188, 83, 40)).toEqual([160, 150]);
    // top and bottom halves
    const v = picture(64, 36, 0, 128);
    for (let y = 0; y < 36; y++) v.fill(y < 18 ? 30 : 230, y * 64, (y + 1) * 64);
    const d2 = Buffer.alloc(nv12Size(16, 8));
    scaleNv12Into(d2, 16, 8, v, 64, 36);
    expect(lumaOf(d2, 16, 3, 3)).toBe(30);
    expect(lumaOf(d2, 16, 3, 4)).toBe(230);
  });
  it('is an area average, not a pick of one pixel', () => {
    const src = picture(8, 8, 0, 128);
    // every second column is 0 and 200 : a 2 x 2 box gives 100
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) src[y * 8 + x] = x % 2 === 0 ? 0 : 200;
    const dst = Buffer.alloc(nv12Size(4, 4));
    scaleNv12Into(dst, 4, 4, src, 8, 8);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) expect(lumaOf(dst, 4, x, y)).toBe(100);
  });
  it('writing the same picture again gives the same bytes (no state is kept between frames)', () => {
    const src = picture(640, 360, 0, 128);
    for (let i = 0; i < 640 * 360; i++) src[i] = (i * 7 + (i >> 5)) & 255;
    const a = Buffer.alloc(nv12Size(166, 94));
    const b = Buffer.alloc(nv12Size(166, 94));
    scaleNv12Into(a, 166, 94, src, 640, 360);
    scaleNv12Into(picture(166, 94, 1, 1), 166, 94, picture(640, 360, 5, 5), 640, 360);
    scaleNv12Into(b, 166, 94, src, 640, 360);
    expect(b.equals(a)).toBe(true);
  });
  it('refuses odd sizes and wrong buffer sizes', () => {
    const src = picture(64, 36, 1, 1);
    expect(() => scaleNv12Into(Buffer.alloc(nv12Size(16, 8)), 15, 8, src, 64, 36)).toThrow(RangeError);
    expect(() => scaleNv12Into(Buffer.alloc(nv12Size(16, 8)), 16, 8, picture(63, 36, 1, 1), 63, 36)).toThrow(RangeError);
    expect(() => scaleNv12Into(Buffer.alloc(10), 16, 8, src, 64, 36)).toThrow(RangeError);
    expect(() => scaleNv12Into(Buffer.alloc(nv12Size(16, 8)), 16, 8, Buffer.alloc(10), 64, 36)).toThrow(RangeError);
    expect(() => scaleNv12Into(Buffer.alloc(0), 0, 0, src, 64, 36)).toThrow(RangeError);
  });
});
