import { describe, expect, it } from 'vitest';
import { CropCommandWriter, cropCommands, framingFeederArgs, fullRect, validateCropRect } from '../src/live/framing/cropFeeder.ts';

const SRC = { w: 1920, h: 1080 };
const OUT = { w: 1280, h: 720 };

describe('framingFeederArgs', () => {
  const base = { path: 'surau-cam1', src: SRC, out: OUT, decode: 'system' as const };

  it('keeps standard input open (no -nostdin) so crop commands can reach the running program', () => {
    const a = framingFeederArgs(base);
    expect(a).not.toContain('-nostdin');
  });

  it('splits one decode: the cropped picture on stdout, the small detect picture on fd 3', () => {
    const a = framingFeederArgs(base);
    const fc = a[a.indexOf('-filter_complex') + 1]!;
    expect(fc).toContain('split=2');
    expect(fc).toContain('crop@frame=w=1920:h=1080:x=0:y=0');
    expect(fc).toContain('scale=1280:720');
    expect(fc).toContain('fps=2,scale=416:234');
    expect(fc).toContain('format=nv12');
    expect(fc).toContain('format=bgr24');
    const maps = a.flatMap((v, i) => (v === '-map' ? [a[i + 1]!] : []));
    expect(maps).toEqual(['[out]', '[det]']);
    expect(a).toContain('pipe:1');
    expect(a).toContain('pipe:3');
    // both outputs are plain frames
    expect(a.filter((v) => v === 'rawvideo')).toHaveLength(2);
  });

  it('starts at a given window when asked, so a restarted feeder does not jump to the whole picture', () => {
    const a = framingFeederArgs({ ...base, start: { x: 700, y: 100, w: 960, h: 540 } });
    expect(a[a.indexOf('-filter_complex') + 1]).toContain('crop@frame=w=960:h=540:x=700:y=100');
  });

  it('reads the loopback address with the login, as the existing feeder does', () => {
    const a = framingFeederArgs({ ...base, rtspPort: 8554, rtspUser: 'box', rtspPass: 'abcdefgh1234' });
    expect(a[a.indexOf('-i') + 1]).toBe('rtsp://box:abcdefgh1234@127.0.0.1:8554/surau-cam1');
  });

  it('refuses the graphics-chip decode (the crop needs the picture in system memory), bad paths, odd and absurd sizes', () => {
    expect(() => framingFeederArgs({ ...base, decode: 'qsv' as never })).toThrow(RangeError);
    expect(() => framingFeederArgs({ ...base, path: '../x' })).toThrow(RangeError);
    expect(() => framingFeederArgs({ ...base, path: 'a b' })).toThrow(RangeError);
    expect(() => framingFeederArgs({ ...base, src: { w: 1921, h: 1080 } })).toThrow(RangeError);
    expect(() => framingFeederArgs({ ...base, out: { w: 1280, h: 0 } })).toThrow(RangeError);
    expect(() => framingFeederArgs({ ...base, start: { x: 1000, y: 0, w: 1920, h: 1080 } })).toThrow(RangeError);
  });

  it('never passes anything that is not a number or a fixed word into the filter text', () => {
    const a = framingFeederArgs(base);
    const fc = a[a.indexOf('-filter_complex') + 1]!;
    expect(fc).toMatch(/^[A-Za-z0-9_@=:,;.\[\] ]+$/);
  });
});

describe('validateCropRect', () => {
  it('accepts the whole picture and a window inside it', () => {
    expect(() => validateCropRect(fullRect(SRC), SRC)).not.toThrow();
    expect(() => validateCropRect({ x: 700, y: 100, w: 768, h: 432 }, SRC)).not.toThrow();
  });
  it('refuses odd, non-integer, outside, empty and over-zoomed windows', () => {
    for (const r of [
      { x: 701, y: 100, w: 768, h: 432 },
      { x: 700, y: 100, w: 768.5, h: 432 },
      { x: -2, y: 0, w: 768, h: 432 },
      { x: 1200, y: 0, w: 768, h: 432 },
      { x: 0, y: 700, w: 768, h: 432 },
      { x: 0, y: 0, w: 0, h: 0 },
      { x: 0, y: 0, w: 640, h: 360 }, // 3 times
      { x: Number.NaN, y: 0, w: 768, h: 432 },
    ]) {
      expect(() => validateCropRect(r, SRC)).toThrow(RangeError);
    }
  });
  it('allows a larger zoom only when the caller says so', () => {
    expect(() => validateCropRect({ x: 0, y: 0, w: 640, h: 360 }, SRC, 3)).not.toThrow();
  });
});

describe('cropCommands', () => {
  it('writes the whole window when there is no earlier one', () => {
    const c = cropCommands(null, { x: 700, y: 100, w: 768, h: 432 }, SRC);
    expect(c.join('')).toContain('crop@frame -1 w 768');
    expect(c.join('')).toContain('crop@frame -1 h 432');
    expect(c.join('')).toContain('crop@frame -1 x 700');
    expect(c.join('')).toContain('crop@frame -1 y 100');
    expect(c).toHaveLength(4);
  });
  it('writes only what changed, and nothing when nothing changed', () => {
    const a = { x: 700, y: 100, w: 768, h: 432 };
    expect(cropCommands(a, { ...a, x: 710 }, SRC)).toHaveLength(1);
    expect(cropCommands(a, a, SRC)).toEqual([]);
  });
  it('every command is one line ending in a newline, made of fixed words and integers', () => {
    for (const line of cropCommands(null, { x: 700, y: 100, w: 768, h: 432 }, SRC)) {
      expect(line).toMatch(/^ccrop@frame -1 [xywh] \d+\n$/);
    }
  });
  it('orders size and place so that no step leaves the picture', () => {
    // from a window at the right edge to a wider one at the left: place first, then size
    const prev = { x: 1000, y: 0, w: 920, h: 518 };
    const next = { x: 0, y: 0, w: 1000, h: 562 };
    const order = cropCommands(prev, next, SRC).map((l) => l.split(' ')[2]!);
    expect(order.indexOf('x')).toBeLessThan(order.indexOf('w'));
    // and the other way round: from the left, wide, to the right edge, narrow: size first
    const back = cropCommands(next, prev, SRC).map((l) => l.split(' ')[2]!);
    expect(back.indexOf('w')).toBeLessThan(back.indexOf('x'));
  });
  it('refuses a window that is not valid', () => {
    expect(() => cropCommands(null, { x: 1, y: 0, w: 768, h: 432 }, SRC)).toThrow(RangeError);
  });
});

describe('CropCommandWriter', () => {
  function sink() {
    const writes: string[] = [];
    return { writes, stdin: { writable: true, write: (s: string) => { writes.push(s); return true; } } };
  }
  it('writes the changes of each new window and remembers the window', () => {
    const s = sink();
    const w = new CropCommandWriter(s.stdin, SRC);
    expect(w.current).toEqual(fullRect(SRC));
    expect(w.set({ x: 700, y: 100, w: 768, h: 432 })).toBe(4);
    expect(w.set({ x: 700, y: 100, w: 768, h: 432 })).toBe(0);
    expect(w.set({ x: 702, y: 100, w: 768, h: 432 })).toBe(1);
    expect(s.writes.join('')).toContain('x 702');
    expect(w.current).toEqual({ x: 702, y: 100, w: 768, h: 432 });
  });
  it('writes nothing, and does not throw, when the program\'s input is closed; the window is not remembered', () => {
    const s = sink();
    s.stdin.writable = false;
    const w = new CropCommandWriter(s.stdin, SRC);
    expect(w.set({ x: 700, y: 100, w: 768, h: 432 })).toBe(0);
    expect(s.writes).toEqual([]);
    expect(w.current).toEqual(fullRect(SRC));
  });
  it('a window that is not valid is refused and the earlier one stays', () => {
    const s = sink();
    const w = new CropCommandWriter(s.stdin, SRC);
    expect(() => w.set({ x: 1, y: 0, w: 768, h: 432 })).toThrow(RangeError);
    expect(w.current).toEqual(fullRect(SRC));
  });
  it('starts again from a given window when the program was started again', () => {
    const s = sink();
    const w = new CropCommandWriter(s.stdin, SRC);
    w.set({ x: 700, y: 100, w: 768, h: 432 });
    w.reset(fullRect(SRC));
    expect(w.current).toEqual(fullRect(SRC));
    expect(w.set({ x: 700, y: 100, w: 768, h: 432 })).toBe(4);
  });
});
