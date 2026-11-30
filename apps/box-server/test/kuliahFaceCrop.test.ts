import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { decodeImage, encodeJpeg, encodePng } from '../src/imageResize.ts';
import { cropFace, FACE_MARGIN, FACE_MIN, FACE_SIDE, faceSquare } from '../src/kuliahImport/faceCrop.ts';

const PAGE = { width: 1000, height: 1400 };

function picture(w: number, h: number, alpha = 255): { width: number; height: number; data: Uint8Array } {
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      data[i] = (x * 255) / w; data[i + 1] = (y * 255) / h; data[i + 2] = 120; data[i + 3] = alpha;
    }
  }
  return { width: w, height: h, data };
}

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'ki-face-')); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

describe('faceSquare', () => {
  it('faceSquare grows by the margin and stays square', () => {
    const s = faceSquare({ x: 400, y: 600, w: 100, h: 160 }, PAGE)!;
    // longer side 160 grows by 0.35 of 160 on every side: 160 + 2 * 56 = 272, around the centre (450, 680).
    expect(FACE_MARGIN).toBe(0.35);
    expect(s.side).toBe(272);
    expect(s.x).toBe(450 - 136);
    expect(s.y).toBe(680 - 136);
  });

  it('faceSquare moves a square at the page edge inside', () => {
    const s = faceSquare({ x: 0, y: 0, w: 100, h: 100 }, PAGE)!;
    expect(s.side).toBe(170);
    expect(s.x).toBe(0);
    expect(s.y).toBe(0);
    const t = faceSquare({ x: 900, y: 1300, w: 100, h: 100 }, PAGE)!;
    expect(t.side).toBe(170);
    expect(t.x + t.side).toBe(1000);
    expect(t.y + t.side).toBe(1400);
  });

  it('faceSquare shrinks a square only when it is larger than the page short side', () => {
    const s = faceSquare({ x: 0, y: 0, w: 1000, h: 1000 }, PAGE)!;
    expect(s.side).toBe(1000);
    expect(s.x).toBe(0);
  });

  it('faceSquare is null for a rectangle outside the page, a negative size and NaN', () => {
    expect(faceSquare({ x: 950, y: 100, w: 100, h: 100 }, PAGE)).toBeNull();
    expect(faceSquare({ x: -10, y: 100, w: 100, h: 100 }, PAGE)).toBeNull();
    expect(faceSquare({ x: 100, y: 100, w: -50, h: 100 }, PAGE)).toBeNull();
    expect(faceSquare({ x: NaN, y: 100, w: 100, h: 100 }, PAGE)).toBeNull();
    expect(faceSquare({ x: 100, y: 100, w: Infinity, h: 100 }, PAGE)).toBeNull();
    expect(faceSquare({ x: 100, y: 100, w: FACE_MIN - 1, h: 100 }, PAGE)).toBeNull();
    expect(faceSquare({ x: 100, y: 100, w: 100, h: FACE_MIN - 1 }, PAGE)).toBeNull();
    expect(faceSquare({ x: 100, y: 100, w: 100, h: 100 }, { width: 0, height: 100 })).toBeNull();
    expect(faceSquare({ x: '1' as unknown as number, y: 100, w: 100, h: 100 }, PAGE)).toBeNull();
  });
});

describe('cropFace', () => {
  it('cropFace returns a 512 jpeg for a large face', () => {
    const p = join(dir, 'page-1.png');
    writeFileSync(p, encodePng(picture(1000, 1400)));
    const out = cropFace(p, { x: 300, y: 300, w: 600, h: 600 })!;
    expect(out).not.toBeNull();
    expect(out[0]).toBe(0xff);
    const img = decodeImage(out);
    expect(FACE_SIDE).toBe(512);
    expect(img.width).toBe(512);
    expect(img.height).toBe(512);
  });

  it('cropFace does not upscale a 100 px face', () => {
    const p = join(dir, 'page-1.jpg');
    writeFileSync(p, encodeJpeg(picture(1000, 1400), 90));
    const out = cropFace(p, { x: 400, y: 400, w: 100, h: 100 })!;
    const img = decodeImage(out);
    expect(img.width).toBe(170);
    expect(img.height).toBe(170);
  });

  it('cropFace returns null for a missing file and for a damaged file', () => {
    expect(cropFace(join(dir, 'none.png'), { x: 10, y: 10, w: 100, h: 100 })).toBeNull();
    const p = join(dir, 'bad.png');
    writeFileSync(p, Buffer.from('this is not a picture at all'));
    expect(cropFace(p, { x: 10, y: 10, w: 100, h: 100 })).toBeNull();
    const q = join(dir, 'cut.png');
    writeFileSync(q, encodePng(picture(300, 300)).subarray(0, 60));
    expect(cropFace(q, { x: 10, y: 10, w: 100, h: 100 })).toBeNull();
  });

  it('cropFace returns null for a rectangle outside the page', () => {
    const p = join(dir, 'page-1.png');
    writeFileSync(p, encodePng(picture(400, 400)));
    expect(cropFace(p, { x: 390, y: 10, w: 100, h: 100 })).toBeNull();
    expect(cropFace(p, { x: NaN, y: 10, w: 100, h: 100 })).toBeNull();
  });

  it('cropFace flattens transparency onto white', () => {
    const p = join(dir, 'page-1.png');
    writeFileSync(p, encodePng(picture(400, 400, 0)));
    const out = cropFace(p, { x: 100, y: 100, w: 100, h: 100 })!;
    const img = decodeImage(out);
    const mid = (img.height / 2 * img.width + img.width / 2) * 4;
    expect(img.data[mid]!).toBeGreaterThan(240);
    expect(img.data[mid + 1]!).toBeGreaterThan(240);
    expect(img.data[mid + 2]!).toBeGreaterThan(240);
  });

  it('the output decodes and is square', () => {
    const p = join(dir, 'page-1.png');
    writeFileSync(p, encodePng(picture(800, 1100)));
    for (const r of [{ x: 10, y: 10, w: 80, h: 120 }, { x: 600, y: 900, w: 190, h: 190 }, { x: 100, y: 200, w: 400, h: 250 }]) {
      const out = cropFace(p, r)!;
      const img = decodeImage(out);
      expect(img.width).toBe(img.height);
      expect(img.width).toBeLessThanOrEqual(FACE_SIDE);
    }
  });
});
