import { spawn as realSpawn } from 'node:child_process';
import type { SpawnOptions } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import type { PipCorner } from '@surau/core';
import { childEnv } from './childEnv.ts';
import { framingFeederArgs } from './framing/cropFeeder.ts';
import { DetectorSupervisor } from './framing/detectorSupervisor.ts';
import { FramingRig } from './framing/framingRig.ts';
import { probeVideoSize } from './framing/probeSize.ts';
import type { CommandSink } from './framing/cropFeeder.ts';
import type { CropRect, PictureSize } from './framing/framingTypes.ts';
import { CORNERS, FrameReader, MainQueue, SMALL_STALL_MS, SmallGate, blackNv12, copyNv12, cornerRect, nv12Size } from './pipFrame.ts';

/**
 * The frame clock of the two-picture live. It runs as a process of its own (started by the Box server with the Node the Box
 * runs on) and owns three ffmpeg children: one feeder for each picture (one input each, plain NV12 frames on the pipe) and
 * one encoder (one raw input, picture only). Every 1/fps second it writes ONE finished frame to the encoder: the newest main
 * frame with the newest small frame copied into its corner. Nothing in the chain waits for the small picture, so a corner
 * change, hide, show, a lost small picture or its return is a change of a number here and never starts the encoder again.
 *
 * Standard input, one command a line: `corner tl|tr|bl|br`, `hide`, `show`, `swap`, `small <path>`, `small off`, `status`,
 * `quit`. Standard output: one JSON line per event ({ev, at, ...}) and a `status` line twice a second. The RTSP login of
 * the Box (loopback only) comes in the environment (PIP_RTSP_BASE), never in the arguments.
 *
 * The small feeder is not started again by the clock when it ends or goes silent: the Box watches the small source and
 * sends `small <path>` when it is ready (the clock says `small_feeder_ended`).
 */

/** A feeder with no whole frame for this long is ended (the main one is then started again). */
const FEEDER_DEAD_MS = 8000;
const FEEDER_RETRY_MS = 500;
/** Queued main frames, one being written into, one being shown: none of these is overwritten. */
const MAIN_BUFFERS = 5;
const SWAP_GIVE_UP_MS = 8000;
/** Frame slots that may be written late (10 s at 25 fps); more than that are given up. */
const MAX_OWED = 250;
/** Output buffers: the only queue between the clock and the encoder, so memory cannot grow when its pipe stalls. */
const OUT_BUFFERS = 3;
const ENCODER_BACKOFF_BASE_MS = 2000;
const ENCODER_BACKOFF_MAX_MS = 30_000;
const ENCODER_MAX_FAILURES = 10;
const ENCODER_FAIL_WINDOW_MS = 300_000;
/** An encoder that ran this long clears the failure streak. */
const ENCODER_STABLE_MS = 60_000;
const KILL_AFTER_MS = 3000;

const PATH_RE = /^[A-Za-z0-9_-]{1,64}$/;
const USER_RE = /^[A-Za-z0-9_-]{1,64}$/;
const PASS_RE = /^[A-Za-z0-9]{8,128}$/;
const BASE_RE = /^rtsp:\/\/([A-Za-z0-9_-]{1,64}):([A-Za-z0-9]{8,128})@127\.0\.0\.1:(\d{1,5})$/;

/* ------------------------------------------------------------------ argument lists */

export interface RtspLogin {
  rtspPort?: number;
  rtspUser?: string;
  rtspPass?: string;
}

export type FeederDecode = 'qsv' | 'system' | 'software';

export interface FeederInput extends RtspLogin {
  path: string;
  size: { w: number; h: number };
  decode?: FeederDecode;
}

export interface EncoderInput extends RtspLogin {
  out: string;
  size: { w: number; h: number };
  fps: number;
  /** `null`: the picture goes nowhere (the capability trial). */
  sink?: 'rtsp' | 'null';
}

function checkSize(s: { w: number; h: number }): void {
  for (const v of [s.w, s.h]) if (!Number.isInteger(v) || v < 2 || v > 7680 || v % 2 !== 0) throw new RangeError('pip: bad frame size');
}

/** `rtsp://[user:pass@]127.0.0.1:port/path`: the box's own loopback address, the only address the chain ever uses. */
function loopbackUrl(i: RtspLogin, path: string): string {
  if (!PATH_RE.test(path)) throw new RangeError('pip: bad path');
  const port = i.rtspPort ?? 8554;
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new RangeError('pip: bad port');
  let auth = '';
  if (i.rtspUser !== undefined || i.rtspPass !== undefined) {
    if (!USER_RE.test(i.rtspUser ?? '') || !PASS_RE.test(i.rtspPass ?? '')) throw new RangeError('pip: bad rtsp login');
    auth = `${i.rtspUser}:${i.rtspPass}@`;
  }
  return `rtsp://${auth}127.0.0.1:${port}/${path}`;
}

/**
 * One input, plain NV12 limited-range BT.709 frames of `size` on stdout. `decode`:
 *   'qsv'      graphics-chip decode and conversion (the design's feeder);
 *   'system'   graphics-chip decode into system memory, no conversion session (less memory);
 *   'software' no graphics chip at all (much less memory, more processor).
 */
export function feederArgs(i: FeederInput): string[] {
  checkSize(i.size);
  const url = loopbackUrl(i, i.path);
  const { w, h } = i.size;
  const decode = i.decode ?? 'qsv';
  const hw = ['-init_hw_device', 'qsv=hw', '-filter_hw_device', 'hw'];
  const dec = {
    qsv: [...hw, '-hwaccel', 'qsv', '-hwaccel_device', 'hw', '-hwaccel_output_format', 'qsv', '-c:v', 'h264_qsv', '-async_depth', '1'],
    system: [...hw, '-c:v', 'h264_qsv', '-async_depth', '1'],
    software: ['-threads', '1'],
  }[decode];
  // vpp_qsv, not scale_qsv: scale_qsv leaves a full-range picture full range
  const vf =
    decode === 'qsv'
      ? `vpp_qsv=w=${w}:h=${h}:format=nv12:out_range=tv:out_color_matrix=bt709:out_color_primaries=bt709:out_color_transfer=bt709,hwdownload,format=nv12`
      : `scale=${w}:${h}:out_range=tv:out_color_matrix=bt709,format=nv12`;
  return [
    '-hide_banner', '-loglevel', 'error', '-nostdin', ...dec,
    // the software decoder must not show the broken frames before its first key frame
    '-fflags', 'nobuffer', '-flags', decode === 'software' ? '+low_delay-output_corrupt' : 'low_delay', '-probesize', '32768', '-analyzeduration', '0',
    '-rtsp_transport', 'tcp', '-timeout', '5000000', '-i', url, '-map', '0:v:0',
    ...(decode === 'qsv' ? [] : ['-filter_threads', '1']), '-vf', vf,
    '-fps_mode', 'passthrough', '-f', 'rawvideo', '-pix_fmt', 'nv12', '-flush_packets', '1', 'pipe:1',
  ];
}

/** ONE raw input (the finished frames), picture only, to `out` (or nowhere), a key frame every second, no B frames. */
export function encoderArgs(i: EncoderInput): string[] {
  checkSize(i.size);
  if (!Number.isInteger(i.fps) || i.fps < 1 || i.fps > 60) throw new RangeError('pip: bad frame rate');
  const sink = i.sink ?? 'rtsp';
  const url = sink === 'rtsp' ? loopbackUrl(i, i.out) : null;
  return [
    '-hide_banner', '-loglevel', 'warning', '-nostats',
    '-f', 'rawvideo', '-pixel_format', 'nv12', '-video_size', `${i.size.w}x${i.size.h}`, '-framerate', String(i.fps), '-i', 'pipe:0',
    '-vf', 'setparams=range=tv:colorspace=bt709:color_primaries=bt709:color_trc=bt709',
    '-an', '-c:v', 'h264_qsv', '-b:v', '5M', '-maxrate', '5M', '-g', String(i.fps), '-bf', '0', '-async_depth', '1',
    ...(url === null ? ['-f', 'null', '-'] : ['-f', 'rtsp', '-rtsp_transport', 'tcp', url]),
  ];
}

/* ------------------------------------------------------------------ the clock */

export type PumpEvent = { ev: string; at: number } & Record<string, unknown>;

/** What the clock uses of a child process (a real ChildProcess has all of it). */
export interface PumpChild {
  pid?: number;
  stdout: { on(ev: 'data', fn: (d: Buffer) => void): unknown } | null;
  stderr: { on(ev: 'data', fn: (d: Buffer) => void): unknown } | null;
  stdin: { writable: boolean; write(b: Buffer | string, cb?: (e?: Error | null) => void): unknown; on(ev: 'error', fn: () => void): unknown } | null;
  /** The fourth pipe (index 3) of a cropping feeder carries the small pictures for the detector. */
  stdio?: ArrayLike<{ on(ev: 'data', fn: (d: Buffer) => void): unknown } | null | undefined>;
  kill(sig?: NodeJS.Signals): boolean;
  once(ev: 'exit' | 'error', fn: (...a: unknown[]) => void): unknown;
}
export type PumpSpawn = (cmd: string, args: string[], opts: SpawnOptions) => PumpChild;

export interface PumpConfig {
  ffmpeg: string;
  rtsp: { port: number; user: string; pass: string };
  paths: { main: string; small: string | null; out: string };
  width: number;
  height: number;
  fps: 25 | 30;
  corner: PipCorner;
  /** `lean`: in the layout it starts in, the main picture is decoded into system memory (1080p only) and the small one in software. */
  feeders: 'lean' | 'qsv';
  /** The person model: the main picture is cropped to the preacher (the detector is started by the clock). */
  framingModel?: string;
}

export interface PipPumpOptions extends Omit<PumpConfig, 'rtsp' | 'framingModel'> {
  rtsp?: PumpConfig['rtsp'];
  /**
   * The crop of the main picture: the rig that decides the window and talks to the detector, and the paths whose picture may
   * be cropped (a camera; a slide or laptop picture that becomes the main one after a swap is not).
   */
  crop?: { rig: FramingRig; paths: readonly string[] };
  /** Told when the Box says the main camera changed (`reframe`): the picture size must be read again (the entry file does it). */
  onReframe?: () => void;
  spawn?: PumpSpawn;
  now?: () => number;
  /** Runs `fn` after `ms`; returns the function that cancels it. */
  setTimer?: (fn: () => void, ms: number) => () => void;
  emit?: (e: PumpEvent) => void;
  log?: (line: string) => void;
  killAfterMs?: number;
  /** The probe replaces the argument lists (generated pictures, no network). */
  args?: {
    feeder?: (i: { role: 'main' | 'small'; path: string; size: { w: number; h: number }; decode: FeederDecode }) => string[];
    encoder?: (i: { size: { w: number; h: number }; fps: number }) => string[];
  };
}

interface Tracked {
  child: PumpChild | null;
  gone: boolean;
}

interface Feeder extends Tracked {
  role: 'main' | 'small';
  path: string;
  reader: FrameReader;
  queue: MainQueue | null;
  startedAt: number;
  lastAt: number;
  dead: boolean;
  retryAt: number;
  /** This feeder crops (it was started with the crop arguments) and the window it started with. */
  cropStart: CropRect | null;
  cropSink: CommandSink | null;
  /** Started with the graphics-chip filters (decode 'qsv', no crop): the kind that may be found unusable. */
  qsv: boolean;
  /** Its error text named a graphics-chip filter failure. */
  qsvFailed: boolean;
}

interface Encoder extends Tracked {
  pool: Buffer[];
  startedAt: number;
  ended: boolean;
}

/** Text ffmpeg writes when the graphics-chip filters cannot work on this machine. */
export const QSV_FILTER_FAILED = /qsv|texture|vpp|80070057|Error (?:re)?initializing filters?|Failed to inject frame/i;

const maskLogin = (s: string): string => s.replace(/(rtsp:\/\/[^:/\s]+:)[^@\s]+@/g, '$1***@');

export class PipPump {
  private readonly o: PipPumpOptions;
  /** The crop of the main picture now: it can be set, changed or taken away while the clock runs (the camera became ready or changed). */
  private crop: PipPumpOptions['crop'];
  private readonly W: number;
  private readonly H: number;
  private readonly SW: number;
  private readonly SH: number;
  private readonly period: number;
  private readonly now: () => number;
  private readonly setTimer: (fn: () => void, ms: number) => () => void;
  private readonly spawn: PumpSpawn;
  private readonly env: NodeJS.ProcessEnv;
  private readonly black: Buffer;

  private readonly gate = new SmallGate();
  private readonly live = new Set<Tracked>();
  private readonly feeders: { main: Feeder | null; small: Feeder | null } = { main: null, small: null };
  private paths: { main: string; small: string | null };
  private corner: PipCorner;
  private hidden = false;
  private stopping = false;
  private failed = false;
  private started = false;
  private cancelTick: (() => void) | null = null;
  private onEmpty: (() => void) | null = null;

  private swapState: { at: number; main: Feeder; small: Feeder } | null = null;
  private swapMs: number | null = null;
  /** A graphics-chip feeder ended without one whole frame: its filters do not work on this machine, so every feeder is 'system'. */
  private qsvUnusable = false;

  private enc: Encoder | null = null;
  private encoderLaunches = 0;
  private encRetryAt = 0;
  private encFailures: number[] = [];

  private startedAt = 0;
  private t0: number | null = null;
  private done = 0;
  private framesWritten = 0;
  private repeatedMain = 0;
  private lateMain = 0;
  private skippedBefore = 0;
  private late = 0;
  private givenUp = 0;
  private lastWriteAt = 0;
  private maxGapMs = 0;
  private mainPicture: Buffer | null = null;
  private mainCount = 0;
  private mainLastAt = 0;
  private smallCount = 0;
  private smallLastAt = 0;

  constructor(o: PipPumpOptions) {
    this.o = o;
    this.crop = o.crop;
    checkSize({ w: o.width, h: o.height });
    if (!CORNERS.includes(o.corner)) throw new RangeError('pip: unknown corner');
    if (o.fps !== 25 && o.fps !== 30) throw new RangeError('pip: bad frame rate');
    for (const p of [o.paths.main, o.paths.out, ...(o.paths.small === null ? [] : [o.paths.small])]) if (!PATH_RE.test(p)) throw new RangeError('pip: bad path');
    this.W = o.width;
    this.H = o.height;
    const r = cornerRect('br', this.W, this.H);
    this.SW = r.w;
    this.SH = r.h;
    this.period = 1000 / o.fps;
    this.now = o.now ?? Date.now;
    this.setTimer =
      o.setTimer ??
      ((fn, ms) => {
        const h = setTimeout(fn, ms);
        return () => clearTimeout(h);
      });
    this.spawn = o.spawn ?? (((cmd, args, opts) => realSpawn(cmd, args, opts)) as PumpSpawn);
    this.env = childEnv();
    this.black = blackNv12(this.W, this.H);
    this.paths = { main: o.paths.main, small: o.paths.small };
    this.corner = o.corner;
  }

  /* ---------------------------------------------------------------- events and children */

  private emit(ev: string, extra: Record<string, unknown> = {}): void {
    this.o.emit?.({ ev, at: Math.round(this.now()), ...extra });
  }

  private log(line: string): void {
    this.o.log?.(maskLogin(line));
  }

  private launch(args: string[], stdio: Array<'ignore' | 'pipe'>, what: string): Tracked {
    const tr: Tracked = { child: null, gone: false };
    try {
      const c = this.spawn(this.o.ffmpeg, args, { stdio, windowsHide: true, env: this.env });
      tr.child = c;
      this.live.add(tr);
      c.stderr?.on('data', (d) => this.log(`[${what}] ${d.toString()}`));
    } catch {
      tr.gone = true;
    }
    return tr;
  }

  /** Calls `fn` once when the child has ended (or could not start). */
  private watch(tr: Tracked, fn: (code: unknown) => void): void {
    if (tr.child === null) {
      queueMicrotask(() => fn(null));
      return;
    }
    const end = (code?: unknown): void => {
      if (tr.gone) return;
      tr.gone = true;
      this.live.delete(tr);
      fn(code);
      if (this.live.size === 0) this.onEmpty?.();
    };
    tr.child.once('exit', end);
    tr.child.once('error', end);
  }

  private killTracked(tr: Tracked): void {
    if (tr.child !== null && !tr.gone) {
      try {
        tr.child.kill('SIGKILL');
      } catch {
        /* already gone */
      }
    }
  }

  /* ---------------------------------------------------------------- feeders */

  private decodeFor(role: 'main' | 'small', path: string): FeederDecode {
    if (this.o.feeders === 'lean' && role === 'small' && path === this.o.paths.small) return 'software';
    if (this.o.feeders === 'lean' && role === 'main' && path === this.o.paths.main && this.W === 1920) return 'system';
    return this.qsvUnusable ? 'system' : 'qsv';
  }

  /** role: 'main' or 'small' (fixes the size). The role of a feeder never changes. */
  private startFeeder(role: 'main' | 'small', path: string): Feeder {
    const size = role === 'main' ? { w: this.W, h: this.H } : { w: this.SW, h: this.SH };
    const decode = this.decodeFor(role, path);
    const crop = this.crop;
    const cropStart = role === 'main' && crop !== undefined && !this.o.args?.feeder && crop.paths.includes(path) ? crop.rig.startRect() : null;
    const login = { rtspPort: this.o.rtsp?.port, rtspUser: this.o.rtsp?.user, rtspPass: this.o.rtsp?.pass };
    const args = this.o.args?.feeder
      ? this.o.args.feeder({ role, path, size, decode })
      : cropStart !== null && crop !== undefined
        ? framingFeederArgs({ path, src: crop.rig.src, out: size, decode: decode === 'software' ? 'software' : 'system', start: cropStart, ...login })
        : feederArgs({ path, size, decode, ...login });
    const tr = this.launch(args, cropStart === null ? ['ignore', 'pipe', 'pipe'] : ['pipe', 'pipe', 'pipe', 'pipe'], `feeder ${role} ${path}`);
    const f = Object.assign(tr, {
      role,
      path,
      reader: new FrameReader(nv12Size(size.w, size.h), role === 'main' ? MAIN_BUFFERS : 2),
      queue: role === 'main' ? new MainQueue() : null,
      startedAt: this.now(),
      lastAt: 0,
      dead: false,
      retryAt: 0,
      cropStart,
      cropSink: null,
      qsv: decode === 'qsv' && cropStart === null && !this.o.args?.feeder,
      qsvFailed: false,
    }) as Feeder;
    if (f.qsv) {
      f.child?.stderr?.on('data', (d) => {
        if (QSV_FILTER_FAILED.test(d.toString())) f.qsvFailed = true;
      });
    }
    f.child?.stdout?.on('data', (d) => this.onFeederData(f, d));
    if (cropStart !== null && crop !== undefined) {
      // crop commands go to its standard input; its fourth pipe carries the small pictures for the detector
      f.child?.stdin?.on('error', () => {});
      f.cropSink = { get writable(): boolean { return !f.dead && f.child?.stdin?.writable === true; }, write: (text: string) => f.child?.stdin?.write(text) };
      f.child?.stdio?.[3]?.on('data', (d) => {
        if (this.feeders.main === f && !f.dead) crop.rig.onDetectFrames(d);
      });
    }
    this.watch(f, () => this.end(f));
    return f;
  }

  private onFeederData(f: Feeder, d: Buffer): void {
    if (f.dead) return;
    const first = f.reader.frames === 0;
    if (!f.reader.push(d, f.queue ? (frame) => f.queue!.push(frame) : undefined)) return;
    f.lastAt = this.now();
    if (this.feeders[f.role] !== f) return;
    if (f.role === 'main') {
      this.mainCount++;
      this.mainLastAt = f.lastAt;
    } else {
      if (first) this.emit('small_first_frame', { startedAt: Math.round(f.startedAt) });
      this.smallCount++;
      this.smallLastAt = f.lastAt;
      this.gate.frame(f.lastAt);
    }
  }

  /** A feeder that is no longer wanted (a swap done or given up, a changed source): no event, no retry. */
  private retire(f: Feeder): void {
    f.dead = true;
    this.killTracked(f);
  }

  /** The feeder of a role has ended or gone silent. The main one is started again later; the small one waits for the Box. */
  private end(f: Feeder): void {
    if (f.dead) return;
    f.dead = true;
    this.killTracked(f);
    f.retryAt = this.now() + FEEDER_RETRY_MS;
    if (this.stopping) return;
    if (f.qsv && f.reader.frames === 0 && f.qsvFailed) {
      // never one whole frame and ffmpeg gave the graphics-chip error text: the filters do not work here; start it again at once without them
      if (!this.qsvUnusable) {
        this.qsvUnusable = true;
        this.emit('feeder_qsv_fallback', { role: f.role });
      }
      this.restartPlain(f);
      return;
    }
    if (this.feeders[f.role] !== f) return;
    if (f.role === 'small') {
      if (this.gate.down(this.now()) !== null) this.emit('small_lost', { why: 'feeder ended', lastFrameAt: Math.round(this.smallLastAt) });
      this.emit('small_feeder_ended');
    } else {
      this.emit('main_feeder_ended');
    }
  }

  /** The feeder `f` is started again in the same place (wanted picture or a swap under way), now without the graphics-chip filters. */
  private restartPlain(f: Feeder): void {
    const s = this.swapState;
    if (this.feeders[f.role] === f) this.feeders[f.role] = this.startFeeder(f.role, f.path);
    else if (s !== null && s[f.role] === f) s[f.role] = this.startFeeder(f.role, f.path);
  }

  private superviseMain(t: number): void {
    const f = this.feeders.main;
    if (!f) return;
    if (f.dead) {
      if (t >= f.retryAt) this.feeders.main = this.startFeeder('main', this.paths.main);
    } else if (t - Math.max(f.startedAt, f.lastAt) > FEEDER_DEAD_MS) {
      this.emit('feeder_silent', { role: 'main' });
      this.end(f);
    }
  }

  /** The crop follows the feeder that is the main picture now: attached while it crops, let go otherwise. */
  private syncCrop(): void {
    const c = this.crop;
    if (c === undefined) return;
    const f = this.feeders.main;
    if (f && !f.dead && f.cropSink !== null && f.cropStart !== null) c.rig.attach(f.cropSink, f.cropStart);
    else c.rig.detach();
  }

  private superviseSmall(t: number): void {
    const f = this.feeders.small;
    if (f && !f.dead && t - Math.max(f.startedAt, f.lastAt) > FEEDER_DEAD_MS) {
      this.emit('feeder_silent', { role: 'small' });
      this.end(f);
    }
  }

  private superviseSwap(t: number): void {
    const s = this.swapState;
    if (!s) return;
    if (s.main.reader.latest && s.small.reader.latest) {
      const old = [this.feeders.main, this.feeders.small];
      this.skippedBefore += this.feeders.main?.queue?.skipped ?? 0;
      s.main.queue?.keep(2);
      this.feeders.main = s.main;
      this.feeders.small = s.small;
      this.paths = { main: s.main.path, small: s.small.path };
      this.mainCount++;
      this.mainLastAt = t;
      this.smallLastAt = s.small.lastAt;
      this.gate.force(t);
      this.swapMs = Math.round(t - s.at);
      this.swapState = null;
      for (const f of old) if (f) this.retire(f);
      this.emit('swapped', { ms: this.swapMs, main: this.paths.main, small: this.paths.small });
    } else if (t - s.at > SWAP_GIVE_UP_MS) {
      this.retire(s.main);
      this.retire(s.small);
      this.swapState = null;
      this.emit('swap_given_up');
    }
  }

  /* ---------------------------------------------------------------- encoder */

  private startEncoder(t: number): void {
    const size = nv12Size(this.W, this.H);
    const pool = Array.from({ length: OUT_BUFFERS }, () => Buffer.alloc(size));
    const args = this.o.args?.encoder
      ? this.o.args.encoder({ size: { w: this.W, h: this.H }, fps: this.o.fps })
      : encoderArgs({ out: this.o.paths.out, size: { w: this.W, h: this.H }, fps: this.o.fps, rtspPort: this.o.rtsp?.port, rtspUser: this.o.rtsp?.user, rtspPass: this.o.rtsp?.pass });
    const tr = this.launch(args, ['pipe', 'ignore', 'pipe'], 'encoder');
    const enc = Object.assign(tr, { pool, startedAt: t, ended: false }) as Encoder;
    enc.child?.stdin?.on('error', () => {});
    this.enc = enc;
    this.encoderLaunches++;
    this.watch(enc, (code) => this.encoderEnded(enc, code));
  }

  private encoderEnded(enc: Encoder, code: unknown): void {
    if (enc.ended || this.stopping) return;
    enc.ended = true;
    const t = this.now();
    if (t - enc.startedAt >= ENCODER_STABLE_MS) this.encFailures = [];
    this.encFailures = [...this.encFailures.filter((x) => t - x <= ENCODER_FAIL_WINDOW_MS), t];
    this.emit('encoder_ended', { code: typeof code === 'number' ? code : null });
    if (this.encFailures.length >= ENCODER_MAX_FAILURES) {
      this.failed = true;
      this.cancelTick?.();
      this.cancelTick = null;
      for (const tr of [...this.live]) this.killTracked(tr);
      this.emit('failed', { why: 'encoder' });
      return;
    }
    this.encRetryAt = t + Math.min(ENCODER_BACKOFF_MAX_MS, ENCODER_BACKOFF_BASE_MS * 2 ** (this.encFailures.length - 1));
  }

  /** One finished frame to the encoder; false when no output buffer is free (its pipe is stalled) or there is no encoder. */
  private writeFrame(): boolean {
    const enc = this.enc;
    const main = this.feeders.main;
    if (!enc || enc.gone || enc.ended || !main?.queue || !enc.child?.stdin?.writable) return false;
    const buf = enc.pool.pop();
    if (!buf) return false;
    const next = main.queue.take();
    if (next) this.mainPicture = next;
    else if (this.mainPicture) {
      this.repeatedMain++;
      // for information: a main frame overdue by more than half a period
      if (this.now() - this.mainLastAt > 1.5 * this.period) this.lateMain++;
    }
    buf.set(this.mainPicture ?? this.black);
    const small = this.feeders.small?.reader.latest;
    if (this.gate.shown && !this.hidden && small) {
      const r = cornerRect(this.corner, this.W, this.H);
      copyNv12(buf, this.W, this.H, small, this.SW, this.SH, r.x, r.y);
    }
    const t = this.now();
    if (this.lastWriteAt > 0) this.maxGapMs = Math.max(this.maxGapMs, t - this.lastWriteAt);
    this.lastWriteAt = t;
    this.framesWritten++;
    enc.child.stdin.write(buf, () => enc.pool.push(buf));
    return true;
  }

  /* ---------------------------------------------------------------- the tick */

  start(): void {
    if (this.started) return;
    this.started = true;
    this.startedAt = this.now();
    this.feeders.main = this.startFeeder('main', this.paths.main);
    if (this.paths.small !== null) this.feeders.small = this.startFeeder('small', this.paths.small);
    this.tick();
  }

  /** One step of the clock. Called by its own timer; tests call it by hand. */
  tick(): void {
    if (this.stopping || this.failed || !this.started) return;
    const t = this.now();
    this.superviseMain(t);
    this.superviseSmall(t);
    this.superviseSwap(t);
    if (this.crop !== undefined) {
      this.syncCrop();
      this.crop.rig.tick();
    }
    const g = this.gate.update(t);
    if (g === 'lost') {
      this.emit('small_lost', { why: 'no frame', lastFrameAt: Math.round(this.smallLastAt) });
      if (this.feeders.small) this.end(this.feeders.small);
    } else if (g === 'shown') {
      this.emit('small_shown');
    }
    if ((!this.enc || this.enc.gone || this.enc.ended) && t >= this.encRetryAt && (this.mainCount >= 2 || t - this.startedAt > 5000)) {
      this.startEncoder(t);
      // a restarted encoder does not get the frames of the time it was away
      if (this.t0 !== null) this.done = Math.max(this.done, Math.floor((t - this.t0) / this.period));
    }
    if (this.t0 === null && this.enc) this.t0 = t;
    if (this.t0 !== null) {
      const due = Math.floor((t - this.t0) / this.period) + 1;
      // a slot that could not be written is written as soon as a buffer is free, so the frame count keeps to the wall clock
      while (this.done < due && this.writeFrame()) this.done++;
      if (this.done < due) this.late++;
      if (due - this.done > MAX_OWED) {
        this.givenUp += due - this.done - MAX_OWED;
        this.done = due - MAX_OWED;
      }
    }
    const next = this.t0 === null ? this.period : Math.max(1, this.t0 + (Math.floor((this.now() - this.t0) / this.period) + 1) * this.period - this.now());
    this.cancelTick?.();
    this.cancelTick = this.setTimer(() => this.tick(), next);
  }

  /* ---------------------------------------------------------------- commands */

  setCorner(c: PipCorner): void {
    if (!CORNERS.includes(c)) throw new RangeError('pip: unknown corner');
    this.corner = c;
  }

  hide(): void {
    this.hidden = true;
  }

  show(): void {
    this.hidden = false;
  }

  /** Starts two new feeders with the sizes exchanged; the change is made on one tick when both deliver. */
  swap(): void {
    const small = this.feeders.small;
    if (this.swapState || !small || this.paths.small === null || this.stopping) return;
    this.swapState = {
      at: this.now(),
      main: this.startFeeder('main', this.paths.small),
      small: this.startFeeder('small', this.paths.main),
    };
  }

  /** `null`: stop feeder B and show no small picture. A path: start feeder B on it (it returns after steady frames). */
  setSmall(path: string | null): void {
    if (path !== null && !PATH_RE.test(path)) throw new RangeError('pip: bad path');
    if (this.stopping) return;
    const cur = this.feeders.small;
    if (path !== null && cur && !cur.dead && this.paths.small === path) return;
    if (cur) this.retire(cur);
    this.feeders.small = null;
    this.paths.small = path;
    this.gate.reset();
    if (path !== null) this.feeders.small = this.startFeeder('small', path);
  }

  /**
   * The crop of the main picture is set (its size became known, or the main camera changed to one of another size), or taken
   * away (`undefined`). The old rig is let go; a main feeder whose way of working no longer fits (it crops and must not, or the
   * other way round) is ended, and the clock starts it again with the right arguments.
   */
  setCrop(c: PipPumpOptions['crop']): void {
    if (this.stopping) {
      c?.rig.stop();
      return;
    }
    const old = this.crop;
    if (old === c) return;
    this.crop = c;
    old?.rig.stop();
    const f = this.feeders.main;
    if (f && !f.dead && this.started) {
      const wants = c !== undefined && !this.o.args?.feeder && c.paths.includes(f.path);
      if ((f.cropStart !== null) !== wants || (wants && f.cropStart !== null && old !== undefined)) this.end(f);
    }
    this.emit('crop_set', { crop: c !== undefined });
  }

  /** The main camera changed: the old crop (the old size) goes at once; the entry file reads the new size and sets the new crop. */
  private reframe(): void {
    if (this.crop === undefined && this.o.onReframe === undefined) return;
    this.setCrop(undefined);
    this.o.onReframe?.();
  }

  /** One command line from the Box. Unknown or malformed lines are answered with `bad_command`. */
  command(line: string): void {
    const a = line.trim().split(/\s+/);
    const [cmd, arg] = a;
    try {
      if (cmd === 'corner' && a.length === 2 && CORNERS.includes(arg as PipCorner)) this.setCorner(arg as PipCorner);
      else if (cmd === 'hide' && a.length === 1) this.hide();
      else if (cmd === 'show' && a.length === 1) this.show();
      else if (cmd === 'swap' && a.length === 1) this.swap();
      else if (cmd === 'reframe' && a.length === 1) this.reframe();
      else if (cmd === 'small' && a.length === 2) this.setSmall(arg === 'off' ? null : arg!);
      else if (cmd === 'status' && a.length === 1) return this.emitStatus();
      else if (cmd === 'quit' && a.length === 1) {
        this.emit('quit');
        void this.stop();
        return;
      } else return void this.emit('bad_command');
    } catch {
      return void this.emit('bad_command');
    }
    this.emit('ack', { cmd: line.trim() });
  }

  /* ---------------------------------------------------------------- status and stop */

  status() {
    const alive = (f: Feeder | null): number | null => (f && !f.dead ? (f.child?.pid ?? null) : null);
    return {
      written: this.framesWritten,
      repeatedMain: this.repeatedMain,
      lateMain: this.lateMain,
      skippedMain: this.skippedBefore + (this.feeders.main?.queue?.skipped ?? 0),
      late: this.late,
      givenUp: this.givenUp,
      maxGapMs: Math.round(this.maxGapMs),
      mainFrames: this.mainCount,
      smallFrames: this.smallCount,
      corner: this.corner,
      hidden: this.hidden,
      smallShown: this.gate.shown,
      encoderLaunches: this.encoderLaunches,
      failed: this.failed,
      fps: this.o.fps,
      swapMs: this.swapMs,
      paths: { ...this.paths },
      stallMs: SMALL_STALL_MS,
      framing: this.crop?.rig.status() ?? null,
      pids: {
        feederMain: alive(this.feeders.main),
        feederSmall: alive(this.feeders.small),
        encoder: this.enc && !this.enc.gone ? (this.enc.child?.pid ?? null) : null,
      },
    };
  }

  emitStatus(): void {
    this.emit('status', { ...this.status(), rssMB: Math.round(process.memoryUsage().rss / 1048576) });
  }

  /** Ends every child. Resolves when they have gone, or after the limit. Safe to call twice. */
  stop(): Promise<void> {
    this.stopping = true;
    this.cancelTick?.();
    this.cancelTick = null;
    this.crop?.rig.stop();
    for (const tr of [...this.live]) this.killTracked(tr);
    if (this.live.size === 0) return Promise.resolve();
    return new Promise<void>((resolve) => {
      const cancel = this.setTimer(() => {
        this.onEmpty = null;
        resolve();
      }, this.o.killAfterMs ?? KILL_AFTER_MS);
      this.onEmpty = () => {
        cancel();
        this.onEmpty = null;
        resolve();
      };
    });
  }
}

/* ------------------------------------------------------------------ the entry file */

/** Reads the arguments (`--key value`) and the login from the environment. Throws on anything that is not right. */
export function parsePumpArgs(argv: readonly string[], env: NodeJS.ProcessEnv): PumpConfig {
  const known = ['ffmpeg', 'main', 'small', 'out', 'width', 'height', 'fps', 'corner', 'feeders', 'framing-model'];
  const a: Record<string, string> = {};
  if (argv.length % 2 !== 0) throw new RangeError('pip: arguments come in pairs');
  for (let i = 0; i < argv.length; i += 2) {
    const k = argv[i]!.replace(/^--/, '');
    if (!argv[i]!.startsWith('--') || !known.includes(k) || a[k] !== undefined) throw new RangeError('pip: unknown argument');
    a[k] = argv[i + 1]!;
  }
  const m = BASE_RE.exec(env.PIP_RTSP_BASE ?? '');
  if (!m) throw new RangeError('pip: no loopback login in the environment');
  const port = Number(m[3]);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new RangeError('pip: bad port');
  const fps = Number(a.fps ?? 25);
  if (fps !== 25 && fps !== 30) throw new RangeError('pip: bad frame rate');
  const width = Number(a.width);
  const height = Number(a.height);
  checkSize({ w: width, h: height });
  const corner = (a.corner ?? 'br') as PipCorner;
  if (!CORNERS.includes(corner)) throw new RangeError('pip: unknown corner');
  const feeders = a.feeders ?? 'lean';
  if (feeders !== 'lean' && feeders !== 'qsv') throw new RangeError('pip: bad feeder choice');
  if (!a.ffmpeg) throw new RangeError('pip: no ffmpeg');
  const main = a.main ?? 'surau-cam';
  const small = a.small ?? null;
  const out = a.out ?? 'surau-pip';
  for (const p of [main, out, ...(small === null ? [] : [small])]) if (!PATH_RE.test(p)) throw new RangeError('pip: bad path');
  const framingModel = a['framing-model'];
  if (framingModel !== undefined && (framingModel.length === 0 || framingModel.length > 1024 || framingModel.includes('\0'))) throw new RangeError('pip: bad framing model');
  return { ffmpeg: a.ffmpeg, rtsp: { port, user: m[1]!, pass: m[2]! }, paths: { main, small, out }, width, height, fps, corner, feeders, ...(framingModel !== undefined ? { framingModel } : {}) };
}

type PumpCrop = NonNullable<PipPumpOptions['crop']>;

/** What `buildCrop` needs from the world (a test gives stand-ins). */
export interface CropDeps {
  probe: () => Promise<PictureSize | null>;
  /** The rig of one camera size, with the detector started in the background. */
  makeRig: (size: PictureSize, emit: (ev: string, extra?: Record<string, unknown>) => void) => FramingRig;
}

/**
 * The crop of the main picture: the camera's size is read first. Null while the stream cannot be read (a camera that is not
 * publishing yet): the caller tries again, the live never waits for it.
 */
export async function buildCrop(cfg: Pick<PumpConfig, 'framingModel' | 'paths'>, emit: (e: PumpEvent) => void, deps: CropDeps): Promise<PumpCrop | undefined> {
  if (cfg.framingModel === undefined) return undefined;
  const at = (ev: string, extra: Record<string, unknown> = {}): void => emit({ ev, at: Date.now(), ...extra });
  const size = await deps.probe();
  if (size === null) return undefined;
  const rig = deps.makeRig(size, at);
  at('framing_on', { src: `${size.w}x${size.h}` });
  return { rig, paths: [cfg.paths.main] };
}

/** The real probe and rig: one short ffmpeg run on the loopback address, and a detector started in the background. */
function realCropDeps(cfg: PumpConfig, log: (l: string) => void): CropDeps {
  return {
    probe: () => probeVideoSize(cfg.ffmpeg, loopbackUrl({ rtspPort: cfg.rtsp.port, rtspUser: cfg.rtsp.user, rtspPass: cfg.rtsp.pass }, cfg.paths.main), childEnv()),
    makeRig: (size, at) => {
      let rig: FramingRig | null = null;
      const sup = new DetectorSupervisor({
        modelPath: cfg.framingModel as string,
        onPeople: (m) => rig?.onPeople(m.people),
        onLost: () => rig?.onLost(),
        onGiveUp: () => rig?.onGiveUp(),
        onReady: () => rig?.onBack(),
        log: (l) => log(maskLogin(l)),
      });
      rig = new FramingRig({ src: size, link: { sendFrame: (f) => sup.sendFrame(f), stop: () => sup.stop() }, now: () => Date.now(), emit: at });
      // the live never waits for the detector: it starts in the background and the window stays on the whole picture until it answers
      void sup.start().then((ok) => {
        at(ok ? 'framing_detector_ready' : 'framing_detector_failed');
      });
      return rig;
    },
  };
}

/** How often, and for how long, the picture size is asked for again while the camera is not publishing yet. */
export const CROP_RETRY_MS = 2000;
export const CROP_RETRY_FOR_MS = 30_000;

/**
 * Brings the crop to the clock once the camera's size is known: tries now, then every `everyMs` for `forMs` (bounded), and
 * says `framing_off` only when that time is spent. A newer `run` (the main camera changed) ends the older one; a crop made
 * for an older run is let go.
 */
export class CropKeeper {
  private gen = 0;
  private readonly o: { build: () => Promise<PumpCrop | undefined>; apply: (c: PumpCrop) => void; at: (ev: string, extra?: Record<string, unknown>) => void; sleep?: (ms: number) => Promise<void>; everyMs?: number; forMs?: number };

  constructor(o: CropKeeper['o']) {
    this.o = o;
  }

  /** `failed`: attempts already made and failed (the first, made before the clock started, counts as one). */
  async run(failed = 0): Promise<void> {
    const my = ++this.gen;
    const every = this.o.everyMs ?? CROP_RETRY_MS;
    const attempts = Math.ceil((this.o.forMs ?? CROP_RETRY_FOR_MS) / every);
    const sleep = this.o.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
    for (let i = failed; i <= attempts; i++) {
      if (i > 0) await sleep(every);
      if (my !== this.gen) return;
      let c: PumpCrop | undefined;
      try {
        c = await this.o.build();
      } catch {
        c = undefined;
      }
      if (my !== this.gen) {
        c?.rig.stop();
        return;
      }
      if (c !== undefined) {
        this.o.apply(c);
        return;
      }
    }
    this.o.at('framing_off', { why: 'picture size unknown' });
  }

  cancel(): void {
    this.gen++;
  }
}

async function main(): Promise<void> {
  const cfg = parsePumpArgs(process.argv.slice(2), process.env);
  // the children get a bare environment; nothing else needs the login in this one
  delete process.env.PIP_RTSP_BASE;
  function quit(): void {
    void pump?.stop().then(() => setTimeout(() => process.exit(0), 100));
    if (pump === null) setTimeout(() => process.exit(0), 100);
  }
  const send = (e: PumpEvent): void => {
    process.stdout.write(`${JSON.stringify(e)}\n`);
    if (e.ev === 'failed') setTimeout(() => process.exit(3), 300);
    if (e.ev === 'quit') quit();
  };
  const log = (l: string): void => void process.stderr.write(l.endsWith('\n') ? l : `${l}\n`);
  let pump: PipPump | null = null;
  process.stdout.on('error', quit);
  process.stdin.on('end', quit);
  process.stdin.on('error', quit);
  const deps = realCropDeps(cfg, log);
  const keeper = new CropKeeper({
    build: () => buildCrop(cfg, send, deps),
    apply: (c) => pump?.setCrop(c),
    at: (ev, extra) => send({ ev, at: Date.now(), ...extra }),
  });
  // the size is read once before the clock starts, so the first feeder already crops; a camera that is not ready never holds the live
  const crop = await buildCrop(cfg, send, deps).catch(() => undefined);
  pump = new PipPump({
    ...cfg,
    emit: send,
    log,
    ...(crop !== undefined ? { crop } : {}),
    onReframe: () => {
      // the path was only now pointed at the new camera: the first look at its size is a little later
      if (cfg.framingModel !== undefined) void keeper.run(1);
    },
  });
  const running = pump;
  process.on('exit', () => void running.stop());
  let buf = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (d: string) => {
    buf += d;
    if (buf.length > 4096) buf = '';
    let i: number;
    while ((i = buf.indexOf('\n')) >= 0) {
      running.command(buf.slice(0, i));
      buf = buf.slice(i + 1);
    }
  });
  running.start();
  if (cfg.framingModel !== undefined && crop === undefined) void keeper.run(1);
  setInterval(() => running.emitStatus(), 500);
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  main().catch((e: unknown) => {
    process.stderr.write(`${e instanceof Error ? e.message : 'pip: the frame clock could not start'}\n`);
    process.exit(2);
  });
}
