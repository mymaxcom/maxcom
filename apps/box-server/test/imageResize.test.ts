import { crc32, deflateSync } from 'node:zlib';
import { PNG } from 'pngjs';
import { describe, expect, it } from 'vitest';
import { decodeImage } from '../src/imageResize.ts';

const SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** A PNG whose IHDR claims `w` x `h` but whose body is a few bytes of (invalid) data. */
function fakePng(w: number, h: number): Buffer {
  const ihdr = Buffer.alloc(25);
  ihdr.writeUInt32BE(13, 0);
  ihdr.write('IHDR', 4, 'latin1');
  ihdr.writeUInt32BE(w, 8);
  ihdr.writeUInt32BE(h, 12);
  ihdr[16] = 8;
  ihdr[17] = 6;
  const idat = Buffer.concat([Buffer.from([0, 0, 0, 4]), Buffer.from('IDAT'), deflateSync(Buffer.alloc(4)), Buffer.alloc(4)]);
  return Buffer.concat([SIG, ihdr, idat]);
}

describe('decodeImage PNG header check', () => {
  it('refuses a 50000x50000 header before decoding (size error, not zlib)', () => {
    expect(() => decodeImage(fakePng(50000, 50000))).toThrow('image is too large');
  });
  it('refuses a side over the maximum even when the pixel count is small', () => {
    expect(() => decodeImage(fakePng(100000, 1))).toThrow('image is too large');
  });
  it('refuses zero width or height', () => {
    expect(() => decodeImage(fakePng(0, 10))).toThrow('image has no size');
    expect(() => decodeImage(fakePng(10, 0))).toThrow('image has no size');
  });
  it('refuses a PNG larger than the upload cap', () => {
    const big = Buffer.concat([fakePng(10, 10), Buffer.alloc(8 * 1024 * 1024)]);
    expect(() => decodeImage(big)).toThrow('image is too large');
  });
  it('refuses a PNG whose first chunk is not IHDR', () => {
    const b = fakePng(10, 10);
    b.write('XXXX', 12, 'latin1');
    expect(() => decodeImage(b)).toThrow('damaged PNG header');
  });
  it('still decodes a normal PNG', () => {
    const p = new PNG({ width: 4, height: 3 });
    p.data.fill(200);
    const out = decodeImage(PNG.sync.write(p));
    expect(out.width).toBe(4);
    expect(out.height).toBe(3);
  });
});

// ---- N1: an interlaced PNG is inflated without a limit by pngjs ------------------------------------

function chunk(type: string, data: Buffer): Buffer {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, 'latin1');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])), 0);
  return Buffer.concat([head, data, crc]);
}

/** A PNG with a real IHDR (`w` x `h`, 8 bit RGBA, `interlace`) whose IDAT is `idat` (already compressed). */
function pngWith(w: number, h: number, interlace: 0 | 1, idat: Buffer): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[12] = interlace;
  return Buffer.concat([SIG, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
}

/** The bytes a 16x16 RGBA Adam7 image needs: one filter byte per row of each pass, all pixels zero. */
function adam7Zeros16(): Buffer {
  const passes: Array<[number, number]> = [[2, 2], [2, 2], [4, 2], [4, 4], [8, 4], [8, 8], [16, 8]];
  return Buffer.alloc(passes.reduce((n, [pw, ph]) => n + ph * (pw * 4 + 1), 0));
}

describe('decodeImage interlaced PNG (N1)', () => {
  it('refuses a hostile 16x16 interlaced PNG that inflates far past the image size, fast and without a large allocation', () => {
    const bomb = deflateSync(Buffer.alloc(256 * 1024 * 1024), { level: 9 });
    expect(bomb.length).toBeLessThan(2 * 1024 * 1024);
    const file = pngWith(16, 16, 1, bomb);
    const before = process.memoryUsage().rss;
    const t0 = Date.now();
    // the refusal comes from our own bound, not from pngjs failing after it inflated everything
    expect(() => decodeImage(file)).toThrow('damaged PNG data');
    expect(Date.now() - t0).toBeLessThan(1500);
    expect(process.memoryUsage().rss - before).toBeLessThan(150 * 1024 * 1024);
  });

  it('refuses a PNG with an interlace method other than 0 or 1', () => {
    const f = pngWith(16, 16, 0, deflateSync(Buffer.alloc(16 * 65)));
    f[28] = 2;
    expect(() => decodeImage(f)).toThrow('damaged PNG header');
  });

  it('refuses a damaged chunk length instead of reading past the file', () => {
    const f = pngWith(16, 16, 1, deflateSync(adam7Zeros16()));
    f.writeUInt32BE(0x7fffffff, 33);
    expect(() => decodeImage(f)).toThrow('damaged PNG data');
  });

  it('still decodes a well formed interlaced PNG', () => {
    const out = decodeImage(pngWith(16, 16, 1, deflateSync(adam7Zeros16())));
    expect(out.width).toBe(16);
    expect(out.height).toBe(16);
    expect(out.data.length).toBe(16 * 16 * 4);
  });
});
