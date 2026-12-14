import type { PersonBox } from './framingTypes.ts';

/**
 * The wire between the Box and the person detector process, on the loopback address only.
 *
 * Box to detector: one line `hello <token>` (the token is in the environment of both, never on a command line), then
 * plain frames, back to back, `frameBytes(w, h)` bytes each: BGR, 8 bits, 3 bytes a pixel, 416 by 234, twice a second.
 * Detector to Box: one JSON line a message: `ready`, then one `people` line for every frame it answered, or `error`.
 * People are 0 to 1 of the picture. Nothing else crosses: no picture is kept after a check, nothing leaves the Box.
 */

export const DETECT_SIZE = { w: 416, h: 234 } as const;
/** Checks a second. */
export const DETECT_FPS = 2;
/** More people than this in one answer is not a detector answer. */
export const MAX_PEOPLE = 64;
export const MAX_LINE = 64 * 1024;

export const TOKEN_RE = /^[A-Za-z0-9]{16,128}$/;
const CODE_RE = /^[a-z_]{1,40}$/;

export function frameBytes(w: number, h: number): number {
  if (!Number.isInteger(w) || !Number.isInteger(h) || w < 1 || h < 1 || w > 4096 || h > 4096) throw new RangeError('detector: bad frame size');
  return w * h * 3;
}

export type DetectorMessage =
  | { ev: 'ready'; w: number; h: number }
  | { ev: 'people'; seq: number; ms: number; people: PersonBox[] }
  | { ev: 'error'; code: string };

export function encodeMessage(m: DetectorMessage): string {
  return `${JSON.stringify(m)}\n`;
}

const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const unit = (v: number): number => Math.min(1, Math.max(0, v));

/** A line as a message, or null when it is not one. Boxes are cut to the picture. */
export function parseMessage(line: string): DetectorMessage | null {
  if (line.length === 0 || line.length > MAX_LINE) return null;
  let o: unknown;
  try {
    o = JSON.parse(line);
  } catch {
    return null;
  }
  if (typeof o !== 'object' || o === null || Array.isArray(o)) return null;
  const r = o as Record<string, unknown>;
  if (r.ev === 'ready') return num(r.w) && num(r.h) ? { ev: 'ready', w: r.w, h: r.h } : null;
  if (r.ev === 'error') return typeof r.code === 'string' && CODE_RE.test(r.code) ? { ev: 'error', code: r.code } : null;
  if (r.ev === 'people') {
    if (!num(r.seq) || !num(r.ms) || !Array.isArray(r.people) || r.people.length > MAX_PEOPLE) return null;
    const people: PersonBox[] = [];
    for (const raw of r.people) {
      if (typeof raw !== 'object' || raw === null) return null;
      const b = raw as Record<string, unknown>;
      if (!num(b.x) || !num(b.y) || !num(b.w) || !num(b.h) || !num(b.score)) return null;
      const x = unit(b.x);
      const y = unit(b.y);
      people.push({ x, y, w: Math.min(unit(b.w), 1 - x), h: Math.min(unit(b.h), 1 - y), score: unit(b.score) });
    }
    return { ev: 'people', seq: r.seq, ms: r.ms, people };
  }
  return null;
}

export function helloLine(token: string): string {
  if (!TOKEN_RE.test(token)) throw new RangeError('detector: bad token');
  return `hello ${token}\n`;
}

/** The token of a hello line (without its newline), or null. */
export function parseHello(line: string): string | null {
  const m = /^hello ([A-Za-z0-9]{16,128})$/.exec(line);
  return m === null ? null : m[1]!;
}

/** Lines out of chunks. `push` gives the whole lines of the chunk, or null when a line grew past the limit (end the link). */
export class LineSplitter {
  private buf = '';
  private readonly max: number;

  constructor(max = MAX_LINE) {
    this.max = max;
  }

  push(chunk: Buffer): string[] | null {
    this.buf += chunk.toString('utf8');
    const out: string[] = [];
    let i: number;
    while ((i = this.buf.indexOf('\n')) !== -1) {
      out.push(this.buf.slice(0, i));
      this.buf = this.buf.slice(i + 1);
    }
    if (this.buf.length > this.max) {
      this.buf = '';
      return null;
    }
    return out;
  }
}
