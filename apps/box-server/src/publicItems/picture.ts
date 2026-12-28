import type { AdjustedImage, ImageSlotKey } from '@surau/core';
import { readImageHeader } from '../assets/imageHeader.ts';
import { renderSlot } from '../imageAdjust.ts';
import { decodeImage, encodeJpeg, scaleToBox } from '../imageResize.ts';
import type { Rgba } from '../imageResize.ts';

/**
 * A speaker's or a post's picture as it leaves for the public. SECURITY: the source is a file somebody uploaded, often from a
 * phone, so nothing but the picture itself may go out (no place, device name or embedded thumbnail), and every length
 * in it is checked. JPEG and PNG are decoded and written afresh; WebP has no decoder here, so its container is rebuilt
 * from the picture chunks alone.
 */

/** Tried in turn until the picture fits PHOTO_MAX_BYTES. */
const PHOTO_SIDES = [512, 384, 256];
const PHOTO_QUALITIES = [80];
/**
 * A poster holds text people must read: at each size a lower quality is tried before a smaller size. The last step fits
 * whatever the picture is, so an ordinary JPEG or PNG is never refused for its size.
 */
const POST_SIDES = [1080, 900, 720, 540, 400, 256];
const POST_QUALITIES = [80, 65, 50];
const PHOTO_MAX_BYTES = 128 * 1024;
/** A WebP cannot be resized here: a larger one is not published. */
const WEBP_MAX_SIDE = 1024;
const POST_WEBP_MAX_SIDE = 1920;
const SOURCE_MAX_SIDE = 8192;
const SOURCE_MAX_PIXELS = 16_000_000;
const VP8X_ALPHA = 0x10;
const VP8X_ANIMATION = 0x02;

/** `adjust`: applied first, as the TV shows the picture in `slot`; when it cannot be, there is no picture (never the original). */
export function publicPicture(source: Buffer, adjust: AdjustedImage | null = null, slot: ImageSlotKey = 'penceramah'): { type: string; bytes: Buffer } | null {
  try {
    if (adjust !== null && !sizeOk(source)) return null;
    const raw = adjust === null ? source : renderSlot(decodeImage(source), slot, adjust).data;
    const webp = raw.length >= 12 && raw.toString('latin1', 0, 4) === 'RIFF' && raw.toString('latin1', 8, 12) === 'WEBP';
    const speaker = slot === 'penceramah';
    const bytes = webp
      ? cleanWebp(raw, speaker ? WEBP_MAX_SIDE : POST_WEBP_MAX_SIDE)
      : speaker
        ? redrawn(raw, PHOTO_SIDES, PHOTO_QUALITIES)
        : redrawn(raw, POST_SIDES, POST_QUALITIES);
    if (bytes === null || bytes.length > PHOTO_MAX_BYTES) return null;
    return { type: webp ? 'image/webp' : 'image/jpeg', bytes };
  } catch {
    return null;
  }
}

/** The size is read from the header first: nothing huge is ever decoded. */
function sizeOk(raw: Buffer): boolean {
  const head = readImageHeader(raw);
  return head !== null && head.width <= SOURCE_MAX_SIDE && head.height <= SOURCE_MAX_SIDE && head.width * head.height <= SOURCE_MAX_PIXELS;
}

/** A JPEG or PNG made small, the right way up, on white, with no metadata. */
function redrawn(raw: Buffer, sides: number[], qualities: number[]): Buffer | null {
  if (!sizeOk(raw)) return null;
  const full = decodeImage(raw);
  for (const side of sides) {
    const img = drawnAt(full, side, orientationOf(raw));
    for (const quality of qualities) {
      const bytes = encodeJpeg(img, quality);
      if (bytes.length <= PHOTO_MAX_BYTES) return bytes;
    }
  }
  return null;
}

function drawnAt(full: Rgba, side: number, orientation: number): Rgba {
  const img = upright(scaleToBox(full, side, side, false), orientation);
  const d = img.data;
  // transparency on white (JPEG has none)
  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3]! / 255;
    for (let c = 0; c < 3; c++) d[i + c] = Math.round(d[i + c]! * a + 255 * (1 - a));
    d[i + 3] = 255;
  }
  return img;
}

// ---- orientation ------------------------------------------------------------------------------------------

/** The EXIF orientation (1 to 8) of a JPEG or PNG; 1 when there is none or it cannot be read. */
function orientationOf(raw: Buffer): number {
  if (raw[0] === 0xff) {
    let pos = 2;
    while (pos + 4 <= raw.length && raw[pos] === 0xff) {
      const marker = raw[pos + 1]!;
      if (marker === 0xff) {
        pos += 1;
        continue;
      }
      if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) {
        pos += 2;
        continue;
      }
      if (marker === 0xda || marker === 0xd9) break;
      const len = raw.readUInt16BE(pos + 2);
      if (len < 2 || pos + 2 + len > raw.length) break;
      if (marker === 0xe1 && raw.toString('latin1', pos + 4, pos + 10) === 'Exif\0\0') return tiffOrientation(raw.subarray(pos + 10, pos + 2 + len));
      pos += 2 + len;
    }
    return 1;
  }
  for (let pos = 8; pos + 12 <= raw.length; ) {
    const len = raw.readUInt32BE(pos);
    if (pos + 12 + len > raw.length) break;
    if (raw.toString('latin1', pos + 4, pos + 8) === 'eXIf') return tiffOrientation(raw.subarray(pos + 8, pos + 8 + len));
    pos += 12 + len;
  }
  return 1;
}

function tiffOrientation(t: Buffer): number {
  if (t.length < 8) return 1;
  const order = t.toString('latin1', 0, 2);
  if (order !== 'II' && order !== 'MM') return 1;
  const le = order === 'II';
  const u16 = (o: number): number => (le ? t.readUInt16LE(o) : t.readUInt16BE(o));
  const dir = le ? t.readUInt32LE(4) : t.readUInt32BE(4);
  if (dir + 2 > t.length) return 1;
  const entries = u16(dir);
  for (let i = 0; i < entries; i++) {
    const at = dir + 2 + i * 12;
    if (at + 12 > t.length) break;
    if (u16(at) !== 0x0112) continue;
    const v = u16(at + 8);
    return v >= 1 && v <= 8 ? v : 1;
  }
  return 1;
}

/** Where the pixel at (x, y) of the upright picture sits in the stored one (w x h), per EXIF orientation. */
function sourceOf(orientation: number, x: number, y: number, w: number, h: number): [number, number] {
  switch (orientation) {
    case 2:
      return [w - 1 - x, y];
    case 3:
      return [w - 1 - x, h - 1 - y];
    case 4:
      return [x, h - 1 - y];
    case 5:
      return [y, x];
    case 6:
      return [y, h - 1 - x];
    case 7:
      return [w - 1 - y, h - 1 - x];
    case 8:
      return [w - 1 - y, x];
    default:
      return [x, y];
  }
}

/** The pixels turned so that the picture stands as its EXIF orientation says. */
function upright(src: Rgba, orientation: number): Rgba {
  if (orientation === 1) return src;
  const { width: w, height: h } = src;
  const width = orientation >= 5 ? h : w;
  const height = orientation >= 5 ? w : h;
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [sx, sy] = sourceOf(orientation, x, y, w, h);
      const from = (sy * w + sx) * 4;
      data.set(src.data.subarray(from, from + 4), (y * width + x) * 4);
    }
  }
  return { width, height, data };
}

// ---- WebP -------------------------------------------------------------------------------------------------

function chunk(fourcc: string, data: Buffer): Buffer {
  const head = Buffer.alloc(8);
  head.write(fourcc, 'latin1');
  head.writeUInt32LE(data.length, 4);
  // the padding byte is written here, never copied
  return Buffer.concat([head, data, Buffer.alloc(data.length & 1)]);
}

/** The width and height in a still picture chunk's own header; null when it is not one. */
function frameSize(fourcc: string, d: Buffer): [number, number] | null {
  if (fourcc === 'VP8 ') {
    // a key frame, then its start code
    if (d.length < 10 || (d[0]! & 1) !== 0 || d[3] !== 0x9d || d[4] !== 0x01 || d[5] !== 0x2a) return null;
    return [d.readUInt16LE(6) & 0x3fff, d.readUInt16LE(8) & 0x3fff];
  }
  if (d.length < 5 || d[0] !== 0x2f) return null;
  const bits = d.readUInt32LE(1);
  if (bits >>> 29 !== 0) return null;
  return [(bits & 0x3fff) + 1, ((bits >>> 14) & 0x3fff) + 1];
}

/**
 * The file rebuilt as VP8X (if it had one), ALPH and the one picture chunk. Metadata, the colour profile, unknown
 * chunks and anything after the RIFF length are left out. Null for an animation, a picture over the side limit, or
 * anything truncated or out of shape.
 */
function cleanWebp(raw: Buffer, maxSide: number): Buffer | null {
  const end = 8 + raw.readUInt32LE(4);
  if (end > raw.length || end < 12) return null;
  let canvas: Buffer | null = null;
  let alpha: Buffer | null = null;
  let image: { fourcc: string; data: Buffer } | null = null;
  let pos = 12;
  while (pos < end) {
    if (pos + 8 > end) return null;
    const fourcc = raw.toString('latin1', pos, pos + 4);
    const len = raw.readUInt32LE(pos + 4);
    const next = pos + 8 + len + (len & 1);
    if (next > end) return null;
    const data = raw.subarray(pos + 8, pos + 8 + len);
    if (fourcc === 'ANIM' || fourcc === 'ANMF') return null;
    if (fourcc === 'VP8X') {
      if (pos !== 12 || len !== 10 || (data[0]! & VP8X_ANIMATION) !== 0) return null;
      canvas = data;
    } else if (fourcc === 'ALPH') {
      if (alpha !== null || image !== null || canvas === null) return null;
      alpha = data;
    } else if (fourcc === 'VP8 ' || fourcc === 'VP8L') {
      if (image !== null) return null;
      image = { fourcc, data };
    }
    pos = next;
  }
  if (image === null) return null;
  const size = frameSize(image.fourcc, image.data);
  if (size === null || size.some((n) => n < 1 || n > maxSide)) return null;
  const chunks: Buffer[] = [];
  if (canvas !== null) {
    if (canvas.readUIntLE(4, 3) + 1 !== size[0] || canvas.readUIntLE(7, 3) + 1 !== size[1]) return null;
    // lossless carries its transparency inside; a separate alpha chunk belongs to a lossy picture only
    if (image.fourcc === 'VP8L') alpha = null;
    const header = Buffer.from(canvas);
    header.fill(0, 0, 4);
    header[0] = image.fourcc === 'VP8L' ? canvas[0]! & VP8X_ALPHA : alpha === null ? 0 : VP8X_ALPHA;
    chunks.push(chunk('VP8X', header));
  }
  if (alpha !== null) chunks.push(chunk('ALPH', alpha));
  chunks.push(chunk(image.fourcc, image.data));
  const body = Buffer.concat([Buffer.from('WEBP'), ...chunks]);
  const head = Buffer.alloc(8);
  head.write('RIFF');
  head.writeUInt32LE(body.length, 4);
  return Buffer.concat([head, body]);
}
