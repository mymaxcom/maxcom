import { spawn } from 'node:child_process';
import type { FastifyInstance } from 'fastify';
import { constants as osConstants, setPriority } from 'node:os';
import { AUDIO_MEASURE_CODES } from '@surau/core';
import type { AudioMeasureCode, AudioMeasureMic, AudioMeasureStatus } from '@surau/core';
import { estimateLag } from './align.ts';
import { childEnv } from './childEnv.ts';
import { deviceNameOk } from './mixer.ts';

/*
 * N6 (2026.12.1): the Box measures the sound delay against the picture when the camera has its own sound.
 *
 * One ffmpeg reads the saved camera (held on the spare MediaMTX path `surau-uji` for the length of the capture) and the
 * Box microphone for MEASURE_SECONDS, both stamped with the wall clock, and writes them as the two channels of one raw
 * stereo stream (left = camera, right = microphone). The existing aligner maths (`estimateLag`, align.ts) finds how far
 * the microphone leads the camera sound; that lead is the delay the microphone needs (`liveCamera.avOffsetMs`).
 *
 * Bounds: one measure at a time, one per MEASURE_MIN_GAP_MS, MEASURE_SECONDS of capture at 16 kHz mono per channel
 * (about 640 KB), the process below normal priority and killed MEASURE_GRACE_MS after the capture should have ended,
 * the maths on 10 s of sound (milliseconds of CPU). Never during a live: the route refuses `live_busy` and touches
 * neither the camera nor the microphone then. The phone microphone is not measured here: it reaches the Box only inside
 * a live. Nothing logged or answered holds an address, a login or a device name.
 */

export const MEASURE_SECONDS = 10;
export const MEASURE_GRACE_MS = 12_000;
export const MEASURE_MIN_GAP_MS = 15_000;
export const MEASURE_RATE = 16_000;
const MIN_USABLE_SECONDS = 6;
const MAX_LAG_MS = 2000;
const MAX_CAPTURE_BYTES = 2 * 1024 * 1024;

export const MEASURE_MSG: Record<AudioMeasureCode, string> = {
  bad_request: 'Permintaan tidak sah',
  source_not_found: 'Sumber video tidak dijumpai',
  live_busy: 'Siaran sedang berjalan. Ukuran bunyi dibuat sebelum siaran.',
  measure_unsupported: 'MAXCOM ini tidak boleh mengukur bunyi mikrofon itu',
  measure_no_mic: 'Tiada mikrofon pada kotak',
  measure_busy: 'MAXCOM sedang menyemak bunyi',
  measure_no_camera_sound: 'Kamera ini tidak mempunyai bunyi sendiri',
  measure_camera_unreachable: 'Kamera tidak dapat dicapai',
  measure_no_sound: 'Tiada bunyi yang jelas. Bercakaplah dekat mikrofon dan cuba lagi.',
  measure_out_of_range: 'Bunyi mikrofon lewat daripada kamera. Ukuran tidak boleh digunakan.',
  measure_rate: 'Cuba lagi sebentar lagi',
  measure_failed: 'Semakan bunyi tidak berjaya',
};

/** The ffmpeg arguments (without the program) of one capture. Pure; throws RangeError on anything invalid. */
export function measureArgs(i: { deviceName: string; rtspUrl: string; seconds?: number }): string[] {
  if (typeof i.deviceName !== 'string' || !deviceNameOk(i.deviceName)) throw new RangeError('measure: bad capture device name');
  if (typeof i.rtspUrl !== 'string' || !/^rtsp:\/\/[^\s]+$/.test(i.rtspUrl)) throw new RangeError('measure: bad camera path');
  const seconds = i.seconds ?? MEASURE_SECONDS;
  if (!Number.isInteger(seconds) || seconds < 4 || seconds > 20) throw new RangeError('measure: bad length');
  const mono = `aresample=${MEASURE_RATE}:async=1:first_pts=0,aformat=sample_fmts=s16:channel_layouts=mono`;
  return [
    '-hide_banner', '-loglevel', 'error', '-nostdin', '-y',
    // the camera, as the join reads it: over TCP, stamped by the wall clock when it arrives
    '-use_wallclock_as_timestamps', '1', '-rtsp_transport', 'tcp', '-i', i.rtspUrl,
    // the Box microphone, as the sound process opens it: 48 kHz (some built-in microphones are silent at 16 kHz), short buffer
    '-use_wallclock_as_timestamps', '1', '-f', 'dshow', '-sample_rate', '48000', '-audio_buffer_size', '20', '-i', `audio=${i.deviceName}`,
    '-filter_complex', `[0:a]${mono}[c];[1:a]${mono}[m];[c][m]amerge=inputs=2[o]`,
    '-map', '[o]', '-t', String(seconds), '-c:a', 'pcm_s16le', '-f', 's16le', 'pipe:1',
  ];
}

/** The two channels of the raw stereo capture: the camera (reference) and the microphone. */
export function splitStereo(buf: Buffer): { ref: Int16Array; src: Int16Array } {
  const n = Math.floor(buf.length / 4);
  const ref = new Int16Array(n);
  const src = new Int16Array(n);
  for (let i = 0; i < n; i++) {
    ref[i] = buf.readInt16LE(i * 4);
    src[i] = buf.readInt16LE(i * 4 + 2);
  }
  return { ref, src };
}

/** The delay to keep for a measured lead: a multiple of 50 between 50 and 2000 (never 0, which means "the default"); null for a microphone that is late. */
export function offsetFromLag(lagMs: number): number | null {
  if (!Number.isFinite(lagMs) || lagMs < -25) return null;
  return Math.min(2000, Math.max(50, Math.round(lagMs / 50) * 50));
}

export type CaptureRunner = (ffmpeg: string, args: readonly string[], timeoutMs: number) => Promise<Buffer | null>;

/** Runs ffmpeg once and returns what it wrote to stdout, or null when it failed or ran out of time. */
export const spawnCapture: CaptureRunner = (ffmpeg, args, timeoutMs) =>
  new Promise((resolve) => {
    const chunks: Buffer[] = [];
    let size = 0;
    let settled = false;
    let child: ReturnType<typeof spawn>;
    const done = (b: Buffer | null): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(b);
    };
    try {
      child = spawn(ffmpeg, [...args], { shell: false, windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'], env: childEnv() });
    } catch {
      resolve(null);
      return;
    }
    const timer = setTimeout(() => {
      child.kill();
      done(null);
    }, timeoutMs);
    try {
      if (child.pid !== undefined) setPriority(child.pid, osConstants.priority.PRIORITY_BELOW_NORMAL);
    } catch {
      /* a platform without priorities */
    }
    child.stdout?.on('data', (b: Buffer) => {
      size += b.length;
      if (size <= MAX_CAPTURE_BYTES) chunks.push(b);
      else child.kill();
    });
    child.on('error', () => done(null));
    child.on('close', (code) => done(code === 0 && size <= MAX_CAPTURE_BYTES ? Buffer.concat(chunks) : null));
  });

/** Holds the saved camera on the spare path while `fn` runs; the Box wires it to `CameraTester.withPulled`. */
export interface CameraHost {
  withCamera<T>(
    sourceId: string,
    fn: (rtspUrl: string, hasAudio: boolean) => Promise<T>,
  ): Promise<{ ok: true; hasAudio: boolean; value: T } | { ok: false; code: 'source_not_found' | 'measure_camera_unreachable' | 'measure_busy' }>;
}

export interface AudioMeasurerOptions {
  platform: 'windows' | 'android';
  ffmpegPath: () => string | null;
  /** The chosen or only usable Box microphone; null when none. */
  boxInput: () => { deviceName: string } | null;
  isLive: () => boolean;
  camera: CameraHost;
  /** The camera of the next live (the surau's choice), else the saved camera. */
  defaultSource: () => string;
  now?: () => number;
  capture?: CaptureRunner;
}

export type MeasureOutcome =
  | { ok: true; result: { mic: AudioMeasureMic; avOffsetMs: number; lagMs: number; confidence: number } }
  | { ok: false; status: number; code: AudioMeasureCode; message: string };

export class AudioMeasurer {
  private readonly o: AudioMeasurerOptions;
  private readonly now: () => number;
  private readonly capture: CaptureRunner;
  private running = false;
  private lastStart = Number.NEGATIVE_INFINITY;
  private state: AudioMeasureStatus = { state: 'idle' };

  constructor(o: AudioMeasurerOptions) {
    this.o = o;
    this.now = o.now ?? (() => Date.now());
    this.capture = o.capture ?? spawnCapture;
  }

  status(): AudioMeasureStatus {
    return { ...this.state };
  }

  /** True while a capture runs (the Box does not start a live under it). */
  busy(): boolean {
    return this.running;
  }

  private refuse(code: AudioMeasureCode, keepStatus: boolean): MeasureOutcome {
    if (!keepStatus) this.state = { state: 'failed', mic: 'boxInput', code, at: new Date(this.now()).toISOString() };
    return { ok: false, status: AUDIO_MEASURE_CODES[code], code, message: MEASURE_MSG[code] };
  }

  /** Never throws; every refusal is a fixed code. The body is `{ mic: 'boxInput', source?: <saved source id> }`. */
  async measure(req: { mic: unknown; source?: unknown }): Promise<MeasureOutcome> {
    if (req.mic !== 'boxInput' && req.mic !== 'deviceMic') return this.refuse('bad_request', true);
    if (req.source !== undefined && (typeof req.source !== 'string' || req.source === '')) return this.refuse('bad_request', true);
    if (this.o.isLive()) return this.refuse('live_busy', true);
    if (req.mic === 'deviceMic') return this.refuse('measure_unsupported', false);
    const ffmpeg = this.o.ffmpegPath();
    if (this.o.platform !== 'windows' || ffmpeg === null) return this.refuse('measure_unsupported', false);
    if (this.running) return this.refuse('measure_busy', true);
    if (this.now() - this.lastStart < MEASURE_MIN_GAP_MS) return this.refuse('measure_rate', true);
    const input = this.o.boxInput();
    if (input === null) return this.refuse('measure_no_mic', false);
    const source = typeof req.source === 'string' ? req.source : this.o.defaultSource();
    this.running = true;
    this.lastStart = this.now();
    this.state = { state: 'running', mic: 'boxInput' };
    try {
      const pulled = await this.o.camera.withCamera(source, async (rtspUrl, hasAudio) => {
        // the camera sends no sound: nothing is captured at all
        if (!hasAudio) return 'no_sound' as const;
        return this.capture(ffmpeg, measureArgs({ deviceName: input.deviceName, rtspUrl }), (MEASURE_SECONDS * 1000) + MEASURE_GRACE_MS);
      });
      if (!pulled.ok) return this.refuse(pulled.code, false);
      if (pulled.value === 'no_sound') return this.refuse('measure_no_camera_sound', false);
      const raw = pulled.value;
      if (raw === null) return this.refuse('measure_failed', false);
      const { ref, src } = splitStereo(raw);
      if (ref.length < MIN_USABLE_SECONDS * MEASURE_RATE) return this.refuse('measure_failed', false);
      const est = estimateLag(ref, src, MEASURE_RATE, MAX_LAG_MS);
      if (est === null || est.confidence < 0.45) return this.refuse('measure_no_sound', false);
      const avOffsetMs = offsetFromLag(est.lagMs);
      if (avOffsetMs === null) return this.refuse('measure_out_of_range', false);
      this.state = { state: 'done', mic: 'boxInput', avOffsetMs, at: new Date(this.now()).toISOString() };
      return { ok: true, result: { mic: 'boxInput', avOffsetMs, lagMs: Math.round(est.lagMs), confidence: Math.round(est.confidence * 100) / 100 } };
    } catch {
      return this.refuse('measure_failed', false);
    } finally {
      this.running = false;
    }
  }
}

/** `POST /api/live/audio/measure` (permission `live:settings`, a row in ROUTE_PERMISSIONS). Box only. */
export function registerAudioMeasureRoute(app: FastifyInstance, measurer: AudioMeasurer): void {
  app.post('/api/live/audio/measure', async (request, reply) => {
    const body = request.body;
    const b = typeof body === 'object' && body !== null && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
    const out =
      b === null || Object.keys(b).some((k) => k !== 'mic' && k !== 'source')
        ? ({ ok: false, status: 400, code: 'bad_request', message: MEASURE_MSG.bad_request } as const)
        : await measurer.measure({ mic: b.mic, ...(b.source !== undefined ? { source: b.source } : {}) });
    reply.header('Cache-Control', 'no-store');
    if (!out.ok) return reply.code(out.status).send({ errors: [out.message], code: out.code });
    return reply.send(out.result);
  });
}
