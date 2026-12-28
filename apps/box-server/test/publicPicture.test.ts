import { createRequire } from 'node:module';
import { crc32, deflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { decodeImage, encodeJpeg, encodePng, scaleToBox } from '../src/imageResize.ts';
import { publicPicture } from '../src/publicItems/picture.ts';

/** A speaker's picture as it leaves for the public: built byte by byte, so what is in it is known. */

const jpeg = createRequire(import.meta.url)('jpeg-js') as {
  encode(img: { width: number; height: number; data: Uint8Array }, quality: number): { data: Buffer };
};

const SECRET = 'GPS-3.1390,101.6869-TELEFON-CONTOH';

// ---- WebP --------------------------------------------------------------------------------------------------

function chunk(fourcc: string, data: Buffer): Buffer {
  const head = Buffer.alloc(8);
  head.write(fourcc, 'latin1');
  head.writeUInt32LE(data.length, 4);
  return Buffer.concat([head, data, Buffer.alloc(data.length & 1)]);
}

function riff(...chunks: Buffer[]): Buffer {
  const body = Buffer.concat([Buffer.from('WEBP'), ...chunks]);
  const head = Buffer.alloc(8);
  head.write('RIFF');
  head.writeUInt32LE(body.length, 4);
  return Buffer.concat([head, body]);
}

/** A VP8 key frame header for `w` x `h` with a few bytes of "picture". */
function vp8(w: number, h: number): Buffer {
  const d = Buffer.alloc(16, 0x11);
  d.set([0x10, 0x02, 0x00, 0x9d, 0x01, 0x2a]);
  d.writeUInt16LE(w, 6);
  d.writeUInt16LE(h, 8);
  return chunk('VP8 ', d);
}

function vp8l(w: number, h: number): Buffer {
  const d = Buffer.alloc(9, 0x22);
  d[0] = 0x2f;
  d.writeUInt32LE(((w - 1) | ((h - 1) << 14)) >>> 0, 1);
  return chunk('VP8L', d);
}

function vp8x(flags: number, w: number, h: number): Buffer {
  const d = Buffer.alloc(10);
  d[0] = flags;
  d.writeUIntLE(w - 1, 4, 3);
  d.writeUIntLE(h - 1, 7, 3);
  return chunk('VP8X', d);
}

const fourccs = (b: Buffer): string[] => {
  const out: string[] = [];
  for (let p = 12; p + 8 <= b.length; p += 8 + b.readUInt32LE(p + 4) + (b.readUInt32LE(p + 4) & 1)) out.push(b.toString('latin1', p, p + 4));
  return out;
};

describe('a WebP speaker picture', () => {
  it('keeps the picture chunks only: no EXIF, XMP, colour profile, unknown chunk or tail', () => {
    const alph = chunk('ALPH', Buffer.from([0, 1, 2]));
    const image = vp8(200, 100);
    const file = Buffer.concat([
      riff(
        vp8x(0x20 | 0x10 | 0x08 | 0x04 | 0xc1, 200, 100),
        chunk('ICCP', Buffer.from(SECRET)),
        alph,
        image,
        chunk('EXIF', Buffer.from(SECRET)),
        chunk('XMP ', Buffer.from(SECRET)),
        chunk('JUNK', Buffer.from(SECRET)),
      ),
      Buffer.from(SECRET),
    ]);
    const out = publicPicture(file)!;
    expect(out.type).toBe('image/webp');
    expect(out.bytes.toString('latin1')).not.toContain('GPS-');
    expect(out.bytes).toEqual(riff(vp8x(0x10, 200, 100), alph, image));
    expect(out.bytes.readUInt32LE(4)).toBe(out.bytes.length - 8);
  });

  it('publishes a plain lossy or lossless file', () => {
    expect(fourccs(publicPicture(riff(vp8(64, 64)))!.bytes)).toEqual(['VP8 ']);
    expect(fourccs(publicPicture(riff(vp8l(1024, 1024)))!.bytes)).toEqual(['VP8L']);
  });

  it('refuses animated, too large, truncated and malformed files', () => {
    const good = riff(vp8(64, 64));
    const lie = Buffer.from(good);
    lie.writeUInt32LE(0xfffffff0, 16); // the chunk says it is longer than the file
    const bigRiff = Buffer.from(good);
    bigRiff.writeUInt32LE(good.length, 4);
    const inter = Buffer.from(good);
    inter[20]! |= 1; // not a key frame
    const bad: Record<string, Buffer> = {
      'animation flag': riff(vp8x(0x02, 64, 64), vp8(64, 64)),
      'animation chunks': riff(vp8x(0, 64, 64), chunk('ANIM', Buffer.alloc(6)), chunk('ANMF', Buffer.alloc(20))),
      'wide lossy': riff(vp8(1025, 10)),
      'tall lossless': riff(vp8l(10, 30000 & 0x3fff)),
      'huge canvas': riff(vp8x(0, 30000, 30000), vp8(64, 64)),
      'canvas unlike the picture': riff(vp8x(0, 32, 32), vp8(64, 64)),
      'no size': riff(vp8(0, 0)),
      'no picture': riff(vp8x(0, 64, 64)),
      'two pictures': riff(vp8(64, 64), vp8(64, 64)),
      'canvas not first': riff(vp8(64, 64), vp8x(0, 64, 64)),
      'short canvas': riff(chunk('VP8X', Buffer.alloc(4)), vp8(64, 64)),
      'alpha without canvas': riff(chunk('ALPH', Buffer.alloc(3)), vp8(64, 64)),
      truncated: good.subarray(0, good.length - 3),
      'chunk past the end': lie,
      'riff past the end': bigRiff,
      'stray bytes inside': riff(vp8(64, 64), Buffer.from([1, 2, 3])),
      'not a key frame': inter,
      'header only': Buffer.from('RIFF\x04\x00\x00\x00WEBP', 'latin1'),
    };
    for (const [name, file] of Object.entries(bad)) expect(publicPicture(file), name).toBeNull();
  });

  it('refuses one over the published size', () => {
    const d = Buffer.alloc(140_000);
    d.set([0x10, 0x02, 0x00, 0x9d, 0x01, 0x2a, 64, 0, 64, 0]);
    expect(publicPicture(riff(chunk('VP8 ', d)))).toBeNull();
  });
});

// ---- JPEG and PNG ------------------------------------------------------------------------------------------

/** 32 x 16, left half black, right half white: says which way up it came out. */
function halves(): { width: number; height: number; data: Uint8Array } {
  const data = new Uint8Array(32 * 16 * 4).fill(255);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) data.set([0, 0, 0, 255], (y * 32 + x) * 4);
  return { width: 32, height: 16, data };
}

/** A big or little endian TIFF block with an orientation and a text after it. */
function tiff(orientation: number, le: boolean): Buffer {
  const t = Buffer.alloc(26);
  t.write(le ? 'II' : 'MM');
  const u16 = (v: number, o: number) => (le ? t.writeUInt16LE(v, o) : t.writeUInt16BE(v, o));
  const u32 = (v: number, o: number) => (le ? t.writeUInt32LE(v, o) : t.writeUInt32BE(v, o));
  u16(42, 2);
  u32(8, 4);
  u16(1, 8);
  u16(0x0112, 10);
  u16(3, 12);
  u32(1, 14);
  u16(orientation, 18);
  return Buffer.concat([t, Buffer.from(SECRET)]);
}

function exifJpeg(orientation: number, le = false): Buffer {
  const plain = jpeg.encode(halves(), 95).data;
  const body = Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), tiff(orientation, le)]);
  const head = Buffer.from([0xff, 0xe1, 0, 0]);
  head.writeUInt16BE(body.length + 2, 2);
  return Buffer.concat([plain.subarray(0, 2), head, body, plain.subarray(2)]);
}

function pngChunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'latin1');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)) >>> 0, 8 + data.length);
  return out;
}

/** The picture out: its size, and which side (or end) is dark. */
function shape(file: Buffer): string {
  const out = publicPicture(file)!;
  expect(out.type).toBe('image/jpeg');
  expect(out.bytes.toString('latin1')).not.toContain('GPS-');
  expect(out.bytes.toString('latin1')).not.toContain('Exif');
  const img = decodeImage(out.bytes);
  const dark = (x: number, y: number) => img.data[(y * img.width + x) * 4]! < 128;
  const mid = (n: number) => Math.floor(n / 2);
  const side = dark(2, mid(img.height)) && !dark(img.width - 3, mid(img.height)) ? 'left'
    : dark(img.width - 3, mid(img.height)) && !dark(2, mid(img.height)) ? 'right'
    : dark(mid(img.width), 2) && !dark(mid(img.width), img.height - 3) ? 'top' : 'bottom';
  return `${img.width}x${img.height} ${side}`;
}

describe('a JPEG or PNG speaker picture', () => {
  it('comes out the right way up, without its metadata', () => {
    // the stored picture has its dark half on the left; EXIF says how to hold it
    const want: Record<number, string> = {
      1: '32x16 left', 2: '32x16 right', 3: '32x16 right', 4: '32x16 left',
      5: '16x32 top', 6: '16x32 top', 7: '16x32 bottom', 8: '16x32 bottom',
    };
    for (const [o, expected] of Object.entries(want)) {
      expect(shape(exifJpeg(Number(o))), `orientation ${o}`).toBe(expected);
    }
    expect(shape(exifJpeg(6, true))).toBe('16x32 top');
  });

  it('reads the orientation a PNG carries too', () => {
    const png = encodePng(halves());
    const withExif = Buffer.concat([png.subarray(0, 33), pngChunk('eXIf', tiff(8, false)), pngChunk('tEXt', Buffer.from(`c\0${SECRET}`)), png.subarray(33)]);
    expect(shape(withExif)).toBe('16x32 bottom');
  });

  it('a broken EXIF block is ignored, not an error', () => {
    const bad = exifJpeg(6);
    bad.writeUInt32BE(0xffffff00, 2 + 4 + 6 + 4); // the directory is said to be far outside
    expect(shape(bad)).toBe('32x16 left');
  });

  it('refuses a picture whose header says it is huge', () => {
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(30000, 0);
    ihdr.writeUInt32BE(30000, 4);
    ihdr.set([8, 2, 0, 0, 0], 8);
    const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), pngChunk('IHDR', ihdr), pngChunk('IDAT', deflateSync(Buffer.alloc(64))), pngChunk('IEND', Buffer.alloc(0))]);
    const big = Buffer.from(jpeg.encode(halves(), 90).data);
    const sof = big.indexOf(Buffer.from([0xff, 0xc0]));
    big.writeUInt16BE(30000, sof + 5);
    big.writeUInt16BE(30000, sof + 7);
    const t = Date.now();
    expect(publicPicture(png)).toBeNull();
    expect(publicPicture(big)).toBeNull();
    expect(Date.now() - t).toBeLessThan(500);
  });

  it('refuses what is no picture', () => {
    expect(publicPicture(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'))).toBeNull();
    expect(publicPicture(Buffer.alloc(0))).toBeNull();
  });
});

describe('the published size', () => {
  const made = (side: number, at: (i: number) => number) => {
    const data = new Uint8Array(side * side * 4);
    for (let i = 0; i < data.length; i++) data[i] = i % 4 === 3 ? 255 : at(i);
    return publicPicture(encodePng({ width: side, height: side, data }))!;
  };

  it('is 512 for an ordinary picture and never enlarged', () => {
    expect(decodeImage(made(900, (i) => (i >> 12) & 255).bytes).width).toBe(512);
    expect(decodeImage(made(200, (i) => (i >> 12) & 255).bytes).width).toBe(200);
  });

  it('is smaller for a picture too detailed to fit, which is still published', () => {
    let x = 1;
    const out = made(512, () => (x = (x * 48271) % 2147483647) & 255);
    expect(out.bytes.length).toBeLessThanOrEqual(128 * 1024);
    expect(decodeImage(out.bytes).width).toBeLessThan(512);
  });
});

describe('a post picture', () => {
  const noise = (width: number, height: number): Buffer => {
    let x = 1;
    const data = new Uint8Array(width * height * 4);
    for (let i = 0; i < data.length; i++) data[i] = i % 4 === 3 ? 255 : (x = (x * 48271) % 2147483647) & 255;
    return encodePng({ width, height, data });
  };
  /** Busy, but not pure noise: each 2 x 2 block has a colour of its own. */
  const busy = (side: number, spread: number): Buffer => {
    let x = 1;
    const data = new Uint8Array(side * side * 4).fill(255);
    for (let by = 0; by < side; by += 2) for (let bx = 0; bx < side; bx += 2) {
      const v = 128 + (((x = (x * 48271) % 2147483647) % spread) - spread / 2);
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) if (bx + dx < side && by + dy < side) data.fill(v, ((by + dy) * side + bx + dx) * 4, ((by + dy) * side + bx + dx) * 4 + 3);
    }
    return encodePng({ width: side, height: side, data });
  };
  const LIMIT = 128 * 1024;

  it('a busy poster gives up quality before size', () => {
    const out = publicPicture(busy(1080, 40), null, 'poster')!;
    expect(out.bytes.length).toBeLessThanOrEqual(LIMIT);
    const width = decodeImage(out.bytes).width;
    // what quality 80 alone would have come down to
    const at80 = [1080, 900, 720, 540].find((side) => encodeJpeg(scaleToBox(decodeImage(busy(1080, 40)), side, side, false), 80).length <= LIMIT) ?? 0;
    expect(width).toBeGreaterThan(at80);
  });

  it('is never refused for its size, and well within the time of the thread', () => {
    const file = noise(1400, 1400);
    const t = Date.now();
    for (const slot of ['poster', 'programKhas', 'pengumuman'] as const) expect(publicPicture(file, null, slot)!.bytes.length, slot).toBeLessThanOrEqual(LIMIT);
    expect((Date.now() - t) / 3).toBeLessThan(15_000);
  }, 60_000);

  it('a speaker picture is made as before, byte for byte', () => {
    const file = noise(512, 512);
    const side = [512, 384, 256].find((n) => encodeJpeg(scaleToBox(decodeImage(file), n, n, false), 80).length <= LIMIT)!;
    expect(publicPicture(file)!.bytes).toEqual(encodeJpeg(scaleToBox(decodeImage(file), side, side, false), 80));
  });

  it('takes a WebP up to 1920 within the limit; a speaker keeps 1024', () => {
    const file = riff(vp8(1080, 1920));
    expect(publicPicture(file, null, 'poster')).toEqual({ type: 'image/webp', bytes: file });
    expect(publicPicture(file)).toBeNull();
    expect(publicPicture(riff(vp8(1080, 1921)), null, 'poster')).toBeNull();
    const d = Buffer.alloc(140_000);
    d.set([0x10, 0x02, 0x00, 0x9d, 0x01, 0x2a, 64, 0, 64, 0]);
    expect(publicPicture(riff(chunk('VP8 ', d)), null, 'poster')).toBeNull();
  });
});
