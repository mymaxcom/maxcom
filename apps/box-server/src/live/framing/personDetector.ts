import { existsSync, readFileSync } from 'node:fs';
import { DETECT_SIZE, frameBytes } from './detectorProtocol.ts';
import { sha256Of } from './modelCheck.ts';
import { loadNativeOrt } from './nativeOrt.ts';
import type { PersonBox } from './framingTypes.ts';

/**
 * The person detector: what finds people in one small picture. `PersonDetector` is the interface the rest of the Box uses
 * (the tests use a fake one); `OnnxPersonDetector` is the real one, a small model run by ONNX Runtime for Node, person
 * class only. The model file and the runtime are put in the installer by the packaging step; here they are only looked for, never fetched.
 */

export type DetectorErrorCode = 'model_missing' | 'runtime_missing' | 'model_unusable' | 'not_loaded' | 'bad_output' | 'bad_frame' | 'detect_failed';

export class DetectorError extends Error {
  readonly code: DetectorErrorCode;
  constructor(code: DetectorErrorCode, detail?: string) {
    super(detail === undefined ? code : `${code}: ${detail}`);
    this.code = code;
  }
}

export interface PersonDetector {
  /** Loads the model. Safe to call again; a failure may be retried. */
  load(): Promise<void>;
  /** People in one BGR picture of `w` by `h` (3 bytes a pixel), 0 to 1 of that picture. */
  detect(frame: Buffer, w: number, h: number): Promise<PersonBox[]>;
  close?(): Promise<void>;
}

/* ------------------------------------------------------------------ the model's input and output */

/** The model takes a square picture; the 416 by 234 picture sits at its top left and the rest is grey (114). */
export const MODEL_SIZE = 416;
const PAD_VALUE = 114;
const STRIDES = [8, 16, 32] as const;
const PERSON_CLASS = 0;
const CLASSES = 80;
const ROW = 5 + CLASSES;
const SCORE_MIN = 0.3;
const NMS_IOU = 0.45;

export interface YoloxGrid {
  n: number;
  gx: Int16Array;
  gy: Int16Array;
  stride: Uint8Array;
}

const gridCache = new Map<number, YoloxGrid>();

/** The positions of the model's output rows: for each stride, row by row, column by column. */
export function yoloxGrid(size: number): YoloxGrid {
  const hit = gridCache.get(size);
  if (hit) return hit;
  let n = 0;
  for (const s of STRIDES) n += (size / s) * (size / s);
  const gx = new Int16Array(n);
  const gy = new Int16Array(n);
  const stride = new Uint8Array(n);
  let i = 0;
  for (const s of STRIDES) {
    const side = size / s;
    for (let y = 0; y < side; y++) {
      for (let x = 0; x < side; x++) {
        gx[i] = x;
        gy[i] = y;
        stride[i] = s;
        i++;
      }
    }
  }
  const g = { n, gx, gy, stride };
  gridCache.set(size, g);
  return g;
}

/** The input tensor (planes blue, green, red, values 0 to 255, no scaling) of a BGR picture. */
export function preprocessBgr(frame: Buffer, w: number, h: number, size = MODEL_SIZE): Float32Array {
  if (!Number.isInteger(w) || !Number.isInteger(h) || w < 1 || h < 1 || w > size || h > size || frame.length !== w * h * 3) throw new DetectorError('bad_frame');
  const plane = size * size;
  const t = new Float32Array(3 * plane).fill(PAD_VALUE);
  for (let y = 0; y < h; y++) {
    const row = y * size;
    let p = y * w * 3;
    for (let x = 0; x < w; x++, p += 3) {
      t[row + x] = frame[p]!;
      t[plane + row + x] = frame[p + 1]!;
      t[2 * plane + row + x] = frame[p + 2]!;
    }
  }
  return t;
}

interface Cand {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  score: number;
}

/** The people of the model's output (rows of centre x, centre y, width, height, object, 80 classes), 0 to 1 of the picture. */
export function decodeYolox(output: ArrayLike<number>, frameW: number, frameH: number, size = MODEL_SIZE): PersonBox[] {
  const g = yoloxGrid(size);
  if (output.length !== g.n * ROW) throw new DetectorError('bad_output', `length ${output.length}`);
  const found: Cand[] = [];
  for (let i = 0; i < g.n; i++) {
    const o = i * ROW;
    const score = output[o + 4]! * output[o + 5 + PERSON_CLASS]!;
    if (!(score >= SCORE_MIN)) continue;
    const s = g.stride[i]!;
    const cx = (output[o]! + g.gx[i]!) * s;
    const cy = (output[o + 1]! + g.gy[i]!) * s;
    const w = Math.exp(output[o + 2]!) * s;
    const h = Math.exp(output[o + 3]!) * s;
    if (!Number.isFinite(cx + cy + w + h)) continue;
    const x1 = Math.max(0, cx - w / 2);
    const y1 = Math.max(0, cy - h / 2);
    const x2 = Math.min(frameW, cx + w / 2);
    const y2 = Math.min(frameH, cy + h / 2);
    if (x2 - x1 < 1 || y2 - y1 < 1) continue;
    found.push({ x1, y1, x2, y2, score });
  }
  found.sort((a, b) => b.score - a.score);
  const kept: Cand[] = [];
  for (const c of found) {
    if (kept.every((k) => iou(k, c) < NMS_IOU)) kept.push(c);
    if (kept.length >= 32) break;
  }
  return kept.map((c) => ({ x: c.x1 / frameW, y: c.y1 / frameH, w: (c.x2 - c.x1) / frameW, h: (c.y2 - c.y1) / frameH, score: c.score }));
}

function iou(a: Cand, b: Cand): number {
  const w = Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1);
  const h = Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1);
  if (w <= 0 || h <= 0) return 0;
  const inter = w * h;
  return inter / ((a.x2 - a.x1) * (a.y2 - a.y1) + (b.x2 - b.x1) * (b.y2 - b.y1) - inter);
}

/* ------------------------------------------------------------------ the runtime behind an interface */

interface OrtOutput {
  data: ArrayLike<number>;
  dims?: readonly number[];
}

export interface OrtSession {
  inputNames: readonly string[];
  outputNames: readonly string[];
  run(feeds: Record<string, unknown>): Promise<Record<string, OrtOutput>>;
  release?(): Promise<void>;
}

/** The part of the ONNX Runtime package this file uses. */
export interface OrtLike {
  Tensor: new (type: 'float32', data: Float32Array, dims: number[]) => unknown;
  InferenceSession: { create(model: string | Uint8Array, options?: Record<string, unknown>): Promise<OrtSession> };
}

export interface OnnxPersonDetectorOptions {
  modelPath: string;
  /** The SHA-256 the model file must have; a different file is not loaded. */
  expectedSha256?: string;
  loadRuntime?: () => Promise<OrtLike>;
  exists?: (path: string) => boolean;
  /** Threads for the model (default 1: the detector never takes more than a share of the Box). */
  threads?: number;
}

export class OnnxPersonDetector implements PersonDetector {
  private readonly o: OnnxPersonDetectorOptions;
  private ort: OrtLike | null = null;
  private session: OrtSession | null = null;
  private loading: Promise<void> | null = null;

  constructor(o: OnnxPersonDetectorOptions) {
    this.o = o;
  }

  load(): Promise<void> {
    if (this.session !== null) return Promise.resolve();
    this.loading ??= this.doLoad().catch((e: unknown) => {
      this.loading = null;
      throw e;
    });
    return this.loading;
  }

  private async doLoad(): Promise<void> {
    if (!(this.o.exists ?? existsSync)(this.o.modelPath)) throw new DetectorError('model_missing');
    // the bytes that were hashed are the bytes that load: the file is read once and handed over as a buffer, so a swap between
    // the check and the load changes nothing
    let model: string | Uint8Array = this.o.modelPath;
    if (this.o.expectedSha256 !== undefined) {
      let bytes: Buffer | null = null;
      try {
        const read = readFileSync(this.o.modelPath);
        if (sha256Of(read) === this.o.expectedSha256.toLowerCase()) bytes = read;
      } catch {
        bytes = null;
      }
      if (bytes === null) throw new DetectorError('model_unusable', 'hash');
      model = new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    }
    let ort: OrtLike;
    try {
      ort = await (this.o.loadRuntime ?? (() => Promise.resolve(loadNativeOrt())))();
    } catch (e) {
      throw new DetectorError('runtime_missing', e instanceof Error ? e.message : undefined);
    }
    try {
      this.session = await ort.InferenceSession.create(model, {
        executionProviders: ['cpu'],
        intraOpNumThreads: this.o.threads ?? 1,
        interOpNumThreads: 1,
        graphOptimizationLevel: 'all',
      });
      this.ort = ort;
    } catch (e) {
      throw new DetectorError('model_unusable', e instanceof Error ? e.message : undefined);
    }
  }

  async detect(frame: Buffer, w: number, h: number): Promise<PersonBox[]> {
    const s = this.session;
    const ort = this.ort;
    if (s === null || ort === null) throw new DetectorError('not_loaded');
    const input = preprocessBgr(frame, w, h);
    const name = s.inputNames[0];
    const outName = s.outputNames[0];
    if (name === undefined || outName === undefined) throw new DetectorError('model_unusable', 'no input or output');
    const out = await s.run({ [name]: new ort.Tensor('float32', input, [1, 3, MODEL_SIZE, MODEL_SIZE]) });
    const t = out[outName];
    if (t === undefined) throw new DetectorError('bad_output', 'no output');
    return decodeYolox(t.data, w, h);
  }

  async close(): Promise<void> {
    const s = this.session;
    this.session = null;
    this.loading = null;
    await s?.release?.().catch(() => {});
  }
}

/* ------------------------------------------------------------------ the start check */

export type StartCheckReason = 'model_missing' | 'runtime_missing' | 'model_unusable' | 'too_slow' | 'detect_failed' | 'bad_output';

export type StartCheckResult = { ok: true; ms: number } | { ok: false; reason: StartCheckReason; ms: number };

export const START_CHECK_LIMIT_MS = 3000;

export interface StartCheckOptions {
  /** The model must load and answer a test picture within this time (default 3 s). */
  limitMs?: number;
  now?: () => number;
}

function validPeople(v: unknown): v is PersonBox[] {
  return Array.isArray(v) && v.every((b) => typeof b === 'object' && b !== null && ['x', 'y', 'w', 'h', 'score'].every((k) => Number.isFinite((b as Record<string, unknown>)[k])));
}

/** The test of the design: the model loads and answers a test picture (nobody in it is a good answer) within 3 s. */
export async function startCheck(detector: PersonDetector, o: StartCheckOptions = {}): Promise<StartCheckResult> {
  const limit = o.limitMs ?? START_CHECK_LIMIT_MS;
  const now = o.now ?? (() => Date.now());
  const t0 = now();
  const frame = Buffer.alloc(frameBytes(DETECT_SIZE.w, DETECT_SIZE.h), 90);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<'timeout'>((r) => {
    timer = setTimeout(() => r('timeout'), limit);
  });
  const work = (async (): Promise<StartCheckResult> => {
    try {
      await detector.load();
    } catch (e) {
      const code = e instanceof DetectorError ? e.code : null;
      const reason: StartCheckReason = code === 'model_missing' || code === 'runtime_missing' || code === 'model_unusable' ? code : 'model_unusable';
      return { ok: false, reason, ms: now() - t0 };
    }
    let people: unknown;
    try {
      people = await detector.detect(frame, DETECT_SIZE.w, DETECT_SIZE.h);
    } catch {
      return { ok: false, reason: 'detect_failed', ms: now() - t0 };
    }
    return validPeople(people) ? { ok: true, ms: now() - t0 } : { ok: false, reason: 'bad_output', ms: now() - t0 };
  })();
  work.catch(() => {});
  try {
    const r = await Promise.race([work, timeout]);
    return r === 'timeout' ? { ok: false, reason: 'too_slow', ms: now() - t0 } : r;
  } finally {
    clearTimeout(timer);
  }
}
