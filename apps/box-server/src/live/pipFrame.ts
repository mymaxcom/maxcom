import type { PipCorner } from '@surau/core';

/**
 * The pure parts of the two-picture frame clock: frame sizes, the corner copy for NV12, whole frames out of a byte
 * stream, the short queue for the main picture and the rule for showing the small one. Nothing here starts a process.
 *
 * The frame clock runs in a process of its own with a small memory limit, so this file takes no value from the core
 * package (importing it costs about 23 MB there). `cornerRect` is the same rule as `pipRect` in the core package; a
 * test keeps the two equal.
 */

/** A gap between small frames longer than this restarts the count of steady frames (a Wi-Fi source has gaps of 0.7 to 2 s). */
export const SMALL_STALL_MS = 700;
/** The small picture keeps its last good frame through a gap up to this long; after that it is left out. */
export const SMALL_HOLD_MS = 3000;
/** The small picture is shown again after frames flowed steadily for this long. */
export const SMALL_BACK_STABLE_MS = 1000;
/** After GUARD_LOSSES losses inside GUARD_WINDOW_MS the steady time is this long, until a quiet window has passed. */
export const GUARD_STEADY_MS = 5000;
export const GUARD_LOSSES = 3;
export const GUARD_WINDOW_MS = 60_000;
/** Main frames waiting for their tick, at most. */
export const MAIN_QUEUE = 3;

export const CORNERS: readonly PipCorner[] = ['tl', 'tr', 'bl', 'br'];

const even = (n: number): number => Math.floor(n / 2) * 2;

/** Where the small picture sits in a frame of `w` by `h` (even numbers). Equal to `pipRect` of the core package. */
export function cornerRect(corner: PipCorner, w: number, h: number): { x: number; y: number; w: number; h: number } {
  if (!CORNERS.includes(corner)) throw new RangeError('unknown corner');
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) throw new RangeError('frame size must be positive');
  const pw = even(w * 0.26);
  const ph = even((pw * h) / w);
  if (pw < 2 || ph < 2) throw new RangeError('frame is too small');
  const mx = even((w * 32) / 1920);
  const top = even((h * 310) / 1080);
  const bottom = even((h * 170) / 1080);
  const x = corner === 'tl' || corner === 'bl' ? mx : even(w - mx - pw);
  const y = corner === 'tl' || corner === 'tr' ? top : even(h - bottom - ph);
  return { x: Math.max(0, x), y: Math.max(0, y), w: pw, h: ph };
}

/** Bytes of one NV12 picture. */
export function nv12Size(w: number, h: number): number {
  return (w * h * 3) / 2;
}

/** Copies the whole NV12 picture `src` (sw x sh) into `dst` (dw x dh), its left top corner at x, y. All numbers even. */
export function copyNv12(dst: Uint8Array, dw: number, dh: number, src: Uint8Array, sw: number, sh: number, x: number, y: number): void {
  for (const v of [dw, dh, sw, sh, x, y]) if (!Number.isInteger(v) || v < 0 || v % 2 !== 0) throw new RangeError('nv12: even whole numbers only');
  if (x + sw > dw || y + sh > dh) throw new RangeError('nv12: the picture would leave the frame');
  if (dst.length !== nv12Size(dw, dh) || src.length !== nv12Size(sw, sh)) throw new RangeError('nv12: wrong buffer size');
  for (let r = 0; r < sh; r++) dst.set(src.subarray(r * sw, (r + 1) * sw), (y + r) * dw + x);
  const du = dw * dh;
  const su = sw * sh;
  for (let r = 0; r < sh / 2; r++) dst.set(src.subarray(su + r * sw, su + (r + 1) * sw), du + (y / 2 + r) * dw + x);
}

/**
 * Copies the window `w` x `h` at sx, sy of the NV12 picture `src` (sw x sh) into `dst` (dw x dh) at x, y. All numbers even.
 * Row copies only: nothing is scaled and nothing is allocated.
 */
export function cropNv12Into(dst: Buffer, dw: number, dh: number, src: Buffer, sw: number, sh: number, sx: number, sy: number, w: number, h: number, x: number, y: number): void {
  if (((dw | dh | sw | sh | sx | sy | w | h | x | y) & 1) !== 0) throw new RangeError('nv12: even whole numbers only');
  if (!(sx >= 0 && sy >= 0 && w > 0 && h > 0 && sx + w <= sw && sy + h <= sh)) throw new RangeError('nv12: the window would leave the source');
  if (!(x >= 0 && y >= 0 && x + w <= dw && y + h <= dh)) throw new RangeError('nv12: the picture would leave the frame');
  if (dst.length !== nv12Size(dw, dh) || src.length !== nv12Size(sw, sh)) throw new RangeError('nv12: wrong buffer size');
  if (w === dw && w === sw && h === dh && h === sh) {
    src.copy(dst);
    return;
  }
  for (let r = 0; r < h; r++) {
    const s = (sy + r) * sw + sx;
    src.copy(dst, (y + r) * dw + x, s, s + w);
  }
  const du = dw * dh;
  const su = sw * sh;
  for (let r = 0; r < h / 2; r++) {
    const s = su + (sy / 2 + r) * sw + sx;
    src.copy(dst, du + (y / 2 + r) * dw + x, s, s + w);
  }
}

interface PlaneScale {
  /** Samples of a row (pixels for the luma plane, pixel pairs for the chroma plane) of the output and the bytes of one sample. */
  dw: number;
  chan: number;
  /** For each output column the first and the middle source column of its box, for each output row the same for the rows. */
  xa: Int32Array;
  xb: Int32Array;
  ya: Int32Array;
  yb: Int32Array;
}

/** First and middle sample of the box of source samples that falls on each output sample (a box is never empty). */
function boxTaps(src: number, dst: number): { a: Int32Array; b: Int32Array } {
  const a = new Int32Array(dst);
  const b = new Int32Array(dst);
  for (let i = 0; i < dst; i++) {
    const lo = Math.floor((i * src) / dst);
    const hi = Math.min(src, Math.max(lo + 1, Math.floor(((i + 1) * src) / dst)));
    a[i] = lo;
    b[i] = lo + ((hi - lo) >> 1);
  }
  return { a, b };
}

function planeScale(sw: number, sh: number, dw: number, dh: number, chan: number): PlaneScale {
  const x = boxTaps(sw, dw);
  const y = boxTaps(sh, dh);
  return { dw, chan, xa: x.a, xb: x.b, ya: y.a, yb: y.b };
}

/** The tables for one pair of sizes; made once, used for every frame. */
class Nv12Scaler {
  private readonly dw: number;
  private readonly dh: number;
  private readonly sw: number;
  private readonly sh: number;
  private readonly luma: PlaneScale;
  private readonly chroma: PlaneScale;

  constructor(dw: number, dh: number, sw: number, sh: number) {
    this.dw = dw;
    this.dh = dh;
    this.sw = sw;
    this.sh = sh;
    this.luma = planeScale(sw, sh, dw, dh, 1);
    this.chroma = planeScale(sw / 2, sh / 2, dw / 2, dh / 2, 2);
  }

  run(dst: Uint8Array, src: Uint8Array): void {
    this.plane(dst, 0, this.dw, src, 0, this.sw, this.dh, this.luma);
    this.plane(dst, this.dw * this.dh, this.dw, src, this.sw * this.sh, this.sw, this.dh / 2, this.chroma);
  }

  /** `dh` output rows; `dstep` and `sstep` are the bytes of a row in the two buffers. */
  private plane(dst: Uint8Array, dOff: number, dstep: number, src: Uint8Array, sOff: number, sstep: number, dh: number, p: PlaneScale): void {
    const { xa, xb, ya, yb, chan, dw } = p;
    for (let dy = 0; dy < dh; dy++) {
      const r1 = sOff + ya[dy]! * sstep;
      const r2 = sOff + yb[dy]! * sstep;
      const out = dOff + dy * dstep;
      if (chan === 1) {
        for (let dx = 0; dx < dw; dx++) {
          const a = xa[dx]!;
          const b = xb[dx]!;
          dst[out + dx] = (src[r1 + a]! + src[r1 + b]! + src[r2 + a]! + src[r2 + b]! + 2) >> 2;
        }
      } else {
        for (let dx = 0; dx < dw; dx++) {
          const a = xa[dx]! * 2;
          const b = xb[dx]! * 2;
          dst[out + dx * 2] = (src[r1 + a]! + src[r1 + b]! + src[r2 + a]! + src[r2 + b]! + 2) >> 2;
          dst[out + dx * 2 + 1] = (src[r1 + a + 1]! + src[r1 + b + 1]! + src[r2 + a + 1]! + src[r2 + b + 1]! + 2) >> 2;
        }
      }
    }
  }
}

const scalers = new Map<string, Nv12Scaler>();

/**
 * Writes the NV12 picture `src` (sw x sh) scaled down into `dst` (dw x dh), all numbers even: every output sample is the
 * average of four samples of the box it covers (two columns by two rows, spread over the box; luma and the interleaved
 * chroma pair), so a small picture on a TV is clean and not a picked pixel. The tables of a pair of sizes are made once; nothing is allocated for a frame.
 */
export function scaleNv12Into(dst: Uint8Array, dw: number, dh: number, src: Uint8Array, sw: number, sh: number): void {
  for (const v of [dw, dh, sw, sh]) if (!Number.isInteger(v) || v < 2 || v % 2 !== 0) throw new RangeError('nv12: even whole numbers only');
  if (dst.length !== nv12Size(dw, dh) || src.length !== nv12Size(sw, sh)) throw new RangeError('nv12: wrong buffer size');
  const key = `${sw}x${sh}>${dw}x${dh}`;
  let sc = scalers.get(key);
  if (!sc) {
    // a few pairs are ever used; the table is cleared rather than grown
    if (scalers.size >= 8) scalers.clear();
    sc = new Nv12Scaler(dw, dh, sw, sh);
    scalers.set(key, sc);
  }
  sc.run(dst, src);
}

/** A black NV12 picture (limited range). */
export function blackNv12(w: number, h: number): Buffer {
  const b = Buffer.alloc(nv12Size(w, h), 128);
  b.fill(16, 0, w * h);
  return b;
}

/**
 * Whole frames from a byte stream, in a ring of buffers: `latest` is the newest whole frame, and a whole frame is written
 * again only after `buffers - 1` newer ones were started. A half frame at the end of a feeder is never shown.
 */
export class FrameReader {
  readonly size: number;
  latest: Buffer | null = null;
  frames = 0;
  private readonly ring: Buffer[];
  private next = 0;
  private fill: Buffer;
  private at = 0;

  constructor(size: number, buffers = 2) {
    if (!Number.isInteger(size) || size <= 0 || !Number.isInteger(buffers) || buffers < 2) throw new RangeError('frame size');
    this.size = size;
    this.ring = Array.from({ length: buffers }, () => Buffer.alloc(size));
    this.fill = this.ring[0]!;
  }

  /** Returns the number of frames completed by this chunk; each is handed to `onFrame`. */
  push(chunk: Buffer, onFrame?: (frame: Buffer) => void): number {
    let off = 0;
    let done = 0;
    while (off < chunk.length) {
      const n = Math.min(this.size - this.at, chunk.length - off);
      chunk.copy(this.fill, this.at, off, off + n);
      this.at += n;
      off += n;
      if (this.at === this.size) {
        const full = this.fill;
        this.next = (this.next + 1) % this.ring.length;
        this.fill = this.ring[this.next]!;
        this.latest = full;
        this.at = 0;
        this.frames++;
        done++;
        onFrame?.(full);
      }
    }
    return done;
  }
}

/**
 * The main frames between their arrival and their tick. `take` gives the next one, or null: show the last one again. It
 * starts with one frame in reserve; a frame that comes late costs one repeat and so restores the reserve by itself.
 * Never more than MAIN_QUEUE wait (the oldest is skipped), and a reserve of two that lasts a second is cut back to one.
 */
export class MainQueue {
  skipped = 0;
  private q: Buffer[] = [];
  private primed = false;
  private empty = 0;
  private deep = 0;

  push(frame: Buffer): void {
    if (this.q.length === MAIN_QUEUE) {
      this.q.shift();
      this.skipped++;
    }
    this.q.push(frame);
  }

  take(): Buffer | null {
    if (!this.primed && this.q.length >= 2) this.primed = true;
    if (!this.primed) return null;
    const f = this.q.shift();
    if (f === undefined) {
      if (++this.empty >= 25) this.primed = false;
      return null;
    }
    this.empty = 0;
    this.deep = this.q.length >= 2 ? this.deep + 1 : 0;
    if (this.deep >= 25) {
      this.q.shift();
      this.skipped++;
      this.deep = 0;
    }
    return f;
  }

  /** The oldest waiting frame, with no reserve and no cut (the picture that carries its sound writes one frame for each that came). */
  next(): Buffer | null {
    return this.q.shift() ?? null;
  }

  /** Keeps only the newest `n` (a swap: the new main feeder has been running unshown). */
  keep(n: number): void {
    while (this.q.length > n) this.q.shift();
  }
}

/**
 * Whether the small picture is shown. Times in ms, given by the caller. `frame` for each small frame, `down` when its
 * feeder ends, `update` once a tick. A shown picture stays shown through a gap of up to SMALL_HOLD_MS (the caller keeps
 * showing the last good frame); a hidden one comes back after steady frames.
 */
export class SmallGate {
  shown = false;
  private lastFrame: number | null = null;
  private steadySince: number | null = null;
  private losses: number[] = [];
  private guarded = false;

  frame(t: number): void {
    if (this.lastFrame === null || t - this.lastFrame > SMALL_STALL_MS) this.steadySince = t;
    this.lastFrame = t;
  }

  /** The picture is left out from the next frame. Returns 'lost' when it was shown. */
  lose(t: number): 'lost' | null {
    if (!this.shown) return null;
    this.shown = false;
    this.losses = [...this.losses.filter((x) => t - x < GUARD_WINDOW_MS), t];
    if (this.losses.length >= GUARD_LOSSES) this.guarded = true;
    return 'lost';
  }

  /** The feeder ended. */
  down(t: number): 'lost' | null {
    const e = this.lose(t);
    this.lastFrame = null;
    this.steadySince = null;
    return e;
  }

  /** The steady time now: longer while the flap guard is on. */
  need(t: number): number {
    const last = this.losses[this.losses.length - 1];
    if (this.guarded && last !== undefined && t - last >= GUARD_WINDOW_MS) this.guarded = false;
    return this.guarded ? GUARD_STEADY_MS : SMALL_BACK_STABLE_MS;
  }

  /** Returns 'lost', 'shown' or null. */
  update(t: number): 'lost' | 'shown' | null {
    if (this.lastFrame === null) return null;
    if (t - this.lastFrame > SMALL_HOLD_MS) {
      this.steadySince = null;
      return this.lose(t);
    }
    // it comes back only on frames that are steady and fresh
    if (!this.shown && this.steadySince !== null && t - this.lastFrame <= SMALL_STALL_MS && t - this.steadySince >= this.need(t)) {
      this.shown = true;
      return 'shown';
    }
    return null;
  }

  /** After a swap: the new small feeder already delivers, no wait. */
  force(t: number): void {
    this.shown = true;
    this.lastFrame = t;
    this.steadySince = t;
  }

  /** A deliberate change of the small source: nothing is shown, nothing counts as a loss. */
  reset(): void {
    this.shown = false;
    this.lastFrame = null;
    this.steadySince = null;
  }
}
