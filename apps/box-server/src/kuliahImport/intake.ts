import { createHash } from 'node:crypto';
import { rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { decodeImage, encodeJpeg, scaleToBox, type Rgba } from '../imageResize.ts';
import { KI_LIMITS } from '@surau/core';
import type { PdfTool } from './pdfTool.ts';

/**
 * File intake for the timetable import. The uploaded file is untrusted: its type is decided by its
 * bytes, its size and pixel count are checked before any decode, and no name that came with it is
 * ever used. A PDF is never opened here; it is handed to the remote reader machine (see pdfTool.ts).
 */

export type IntakeCode =
  | 'unsupported_type' | 'too_large' | 'empty' | 'image_unreadable' | 'image_too_large'
  | 'pdf_unreadable' | 'pdf_encrypted' | 'pdf_pages' | 'pdf_unavailable' | 'pdf_timeout';

export class IntakeError extends Error {
  readonly code: IntakeCode;
  readonly status: 400 | 413 | 503;
  readonly detail?: Record<string, number>;
  constructor(code: IntakeCode, status: 400 | 413 | 503, detail?: Record<string, number>) {
    super(code);
    this.name = 'IntakeError';
    this.code = code;
    this.status = status;
    if (detail) this.detail = detail;
  }
}

export type FileKind = 'jpeg' | 'png' | 'pdf';

export interface PageImage {
  index: number; // 1 based
  mime: 'image/png' | 'image/jpeg';
  width: number;
  height: number;
  path: string;
  /** A PDF page: the same file already lies in the reader's job folder under the same name. */
  onReader?: true;
}
export interface IntakeResult { kind: FileKind; sha256: string; pages: PageImage[]; textLayer: string | null }
export interface IntakeDeps { pdf: PdfTool | null }

// The design's limits for one uploaded file (the same values as the shared contract).
const IMAGE_BYTES = KI_LIMITS.imageBytes;
const PDF_BYTES = KI_LIMITS.pdfBytes;
const PAGE_MAX_SIDE = KI_LIMITS.pageMaxSide;
const SIDE_MIN = 16;
// What the reader needs: the app sends pages of at most 2000 px, so a bigger file is refused from its header
// before any decode (the decode runs on the server's one event loop).
const SIDE_MAX = 4096;
const MAX_PIXELS = 12_000_000;
const JOB_ID = /^[0-9a-z]{20}$/;
const PNG_SIG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** The type of the file by its first bytes only. Never reads a declared type or a name. No decode. */
export function sniffFile(bytes: Buffer): FileKind {
  if (bytes.length === 0) throw new IntakeError('empty', 400);
  let kind: FileKind;
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) kind = 'jpeg';
  else if (bytes.length >= 8 && PNG_SIG.every((b, i) => bytes[i] === b)) kind = 'png';
  else if (bytes.subarray(0, 1024).includes('%PDF-', 0, 'latin1')) kind = 'pdf';
  else throw new IntakeError('unsupported_type', 400);
  const limit = kind === 'pdf' ? PDF_BYTES : IMAGE_BYTES;
  if (bytes.length > limit) throw new IntakeError('too_large', 413, { bytes: bytes.length, max: limit });
  return kind;
}

/** Width and height from the PNG header, or null when the header is damaged. */
function pngSize(b: Buffer): { width: number; height: number } | null {
  if (b.length < 24 || b.toString('latin1', 12, 16) !== 'IHDR') return null;
  return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
}

/** Width and height from the first frame header of a JPEG, found by walking the segments. */
function jpegSize(b: Buffer): { width: number; height: number } | null {
  let i = 2;
  while (i + 4 <= b.length) {
    if (b[i] !== 0xff) return null;
    while (i < b.length && b[i] === 0xff) i++;
    const m = b[i++];
    if (m === undefined) return null;
    if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) continue;
    if (m === 0xd9 || m === 0xda) return null;
    if (i + 2 > b.length) return null;
    const len = b.readUInt16BE(i);
    if (len < 2) return null;
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
      if (i + 7 > b.length) return null;
      return { height: b.readUInt16BE(i + 3), width: b.readUInt16BE(i + 5) };
    }
    i += len;
  }
  return null;
}

/** Size rules from the header alone, before any decode. */
function checkPictureHeader(size: { width: number; height: number } | null): { width: number; height: number } {
  if (!size) throw new IntakeError('image_unreadable', 400);
  const { width, height } = size;
  if (width > SIDE_MAX || height > SIDE_MAX || width * height > MAX_PIXELS) throw new IntakeError('image_too_large', 400);
  if (width < SIDE_MIN || height < SIDE_MIN) throw new IntakeError('image_unreadable', 400);
  return size;
}

/** A transparent picture is laid on white so the JPEG copy has no black areas. */
function flattenOnWhite(img: Rgba): Rgba {
  const out = new Uint8Array(img.data.length);
  for (let i = 0; i < img.data.length; i += 4) {
    const a = img.data[i + 3]! / 255;
    out[i] = Math.round(img.data[i]! * a + 255 * (1 - a));
    out[i + 1] = Math.round(img.data[i + 1]! * a + 255 * (1 - a));
    out[i + 2] = Math.round(img.data[i + 2]! * a + 255 * (1 - a));
    out[i + 3] = 255;
  }
  return { width: img.width, height: img.height, data: out };
}

function decodeChecked(bytes: Buffer): Rgba {
  try {
    return decodeImage(bytes);
  } catch (e) {
    const m = e instanceof Error ? e.message : '';
    throw new IntakeError(m === 'image is too large' ? 'image_too_large' : 'image_unreadable', 400);
  }
}

const OWN_FILES = ['source.bin', 'source.pdf', 'text.txt', ...[1, 2, 3, 4, 5, 6].flatMap((n) => [`page-${n}.png`, `page-${n}.jpg`])];

function removeOwnFiles(workDir: string): void {
  for (const name of OWN_FILES) {
    try { rmSync(join(workDir, name), { force: true }); } catch { /* best effort */ }
  }
}

function write(path: string, bytes: Buffer): void {
  writeFileSync(path, bytes, { mode: 0o600 });
}

async function preparePicture(bytes: Buffer, kind: 'jpeg' | 'png', workDir: string): Promise<PageImage[]> {
  const size = checkPictureHeader(kind === 'png' ? pngSize(bytes) : jpegSize(bytes));
  const img = decodeChecked(bytes);
  if (img.width !== size.width || img.height !== size.height) throw new IntakeError('image_unreadable', 400);
  write(join(workDir, 'source.bin'), bytes);
  if (Math.max(img.width, img.height) > PAGE_MAX_SIDE) {
    const scaled = scaleToBox(kind === 'png' ? flattenOnWhite(img) : img, PAGE_MAX_SIDE, PAGE_MAX_SIDE, false);
    const jpg = encodeJpeg(scaled, 90);
    const path = join(workDir, 'page-1.jpg');
    write(path, jpg);
    return [{ index: 1, mime: 'image/jpeg', width: scaled.width, height: scaled.height, path }];
  }
  const path = join(workDir, kind === 'png' ? 'page-1.png' : 'page-1.jpg');
  write(path, bytes);
  return [{ index: 1, mime: kind === 'png' ? 'image/png' : 'image/jpeg', width: img.width, height: img.height, path }];
}

/**
 * Checks the bytes and writes `source.bin` and the page files into `workDir` (made by the caller,
 * empty, mode 0700). `jobId` is a server made id. On any error what this call wrote is removed.
 */
export async function prepareFile(bytes: Buffer, workDir: string, jobId: string, deps: IntakeDeps): Promise<IntakeResult> {
  if (typeof jobId !== 'string' || !JOB_ID.test(jobId)) throw new Error('invalid job id');
  const kind = sniffFile(bytes);
  const sha256 = createHash('sha256').update(bytes).digest('hex');
  if (kind === 'pdf') {
    const pdf = deps.pdf;
    if (!pdf) throw new IntakeError('pdf_unavailable', 503);
    try {
      write(join(workDir, 'source.bin'), bytes);
      const count = await pdf.pageCount(jobId, bytes);
      const pages = await pdf.render(jobId, count, workDir);
      const textLayer = await pdf.text(jobId, count);
      await pdf.dropSource(jobId);
      return { kind, sha256, pages, textLayer };
    } catch (e) {
      await pdf.dropSource(jobId);
      removeOwnFiles(workDir);
      throw e;
    }
  }
  try {
    const pages = await preparePicture(bytes, kind, workDir);
    return { kind, sha256, pages, textLayer: null };
  } catch (e) {
    removeOwnFiles(workDir);
    throw e;
  }
}
