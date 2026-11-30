import { readFileSync, statSync } from 'node:fs';
import { decodeImage, encodeJpeg, scaleToBox, type Rgba } from '../imageResize.ts';

/**
 * The picture of a lecturer cut from the page of a timetable: a square around the face rectangle
 * the reader gave, scaled to at most 512 px and saved as a JPEG. Pure JS, no child process.
 */

export const FACE_SIDE = 512;
export const FACE_MARGIN = 0.35;
export const FACE_MIN = 24;

/** A page file larger than this is never read (the intake already caps pages far below it). */
const MAX_PAGE_FILE_BYTES = 16 * 1024 * 1024;
const QUALITY = 88;

interface RectLike { x: number; y: number; w: number; h: number }

function finite(n: unknown): n is number {
  return typeof n === 'number' && Number.isFinite(n);
}

/**
 * The square to cut: the rectangle grown by FACE_MARGIN of its longer side on every side, made
 * square around its centre, moved (not shrunk) to lie inside the page, shrunk only if larger than
 * the page's short side. Null when the rectangle is not four finite numbers, is under FACE_MIN, or
 * does not lie inside the page.
 */
export function faceSquare(rect: RectLike, page: { width: number; height: number }): { x: number; y: number; side: number } | null {
  if (!rect || !finite(rect.x) || !finite(rect.y) || !finite(rect.w) || !finite(rect.h)) return null;
  if (!page || !finite(page.width) || !finite(page.height) || page.width < 1 || page.height < 1) return null;
  if (rect.w < FACE_MIN || rect.h < FACE_MIN) return null;
  if (rect.x < 0 || rect.y < 0 || rect.x + rect.w > page.width || rect.y + rect.h > page.height) return null;
  const longer = Math.max(rect.w, rect.h);
  const wanted = Math.round(longer * (1 + 2 * FACE_MARGIN));
  const side = Math.max(1, Math.min(wanted, Math.floor(Math.min(page.width, page.height))));
  const cx = rect.x + rect.w / 2;
  const cy = rect.y + rect.h / 2;
  const x = Math.min(Math.max(0, Math.round(cx - side / 2)), Math.floor(page.width) - side);
  const y = Math.min(Math.max(0, Math.round(cy - side / 2)), Math.floor(page.height) - side);
  return { x, y, side };
}

/** The pixels of a square of the picture, with any transparency laid on white. */
function cutSquare(img: Rgba, sq: { x: number; y: number; side: number }): Rgba {
  const out = new Uint8Array(sq.side * sq.side * 4);
  for (let row = 0; row < sq.side; row++) {
    for (let col = 0; col < sq.side; col++) {
      const s = ((sq.y + row) * img.width + (sq.x + col)) * 4;
      const d = (row * sq.side + col) * 4;
      const a = img.data[s + 3]! / 255;
      out[d] = Math.round(img.data[s]! * a + 255 * (1 - a));
      out[d + 1] = Math.round(img.data[s + 1]! * a + 255 * (1 - a));
      out[d + 2] = Math.round(img.data[s + 2]! * a + 255 * (1 - a));
      out[d + 3] = 255;
    }
  }
  return { width: sq.side, height: sq.side, data: out };
}

/**
 * Reads the page file (PNG or JPEG), cuts `faceSquare`, scales to at most FACE_SIDE (never
 * enlarged) and returns a JPEG; null when it cannot. Never throws.
 */
export function cropFace(pagePath: string, rect: RectLike): Buffer | null {
  try {
    if (statSync(pagePath).size > MAX_PAGE_FILE_BYTES) return null;
    const page = decodeImage(readFileSync(pagePath));
    const sq = faceSquare(rect, page);
    if (!sq) return null;
    const scaled = scaleToBox(cutSquare(page, sq), FACE_SIDE, FACE_SIDE, false);
    return encodeJpeg(scaled, QUALITY);
  } catch {
    return null;
  }
}
