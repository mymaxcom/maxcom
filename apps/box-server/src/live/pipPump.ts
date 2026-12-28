import { spawn as realSpawn } from 'node:child_process';
import type { SpawnOptions } from 'node:child_process';
import { readFile, stat } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import type { PipCorner } from '@surau/core';
import { childEnv } from './childEnv.ts';
import { ytAlone, ytLayout } from './ytLayout.ts';
import type { Fit, PicKind, YtLayout, YtWant } from './ytLayout.ts';
import { framingFeederArgs } from './framing/cropFeeder.ts';
import { DetectorSupervisor } from './framing/detectorSupervisor.ts';
import { FramingRig } from './framing/framingRig.ts';
import { probeVideoSize } from './framing/probeSize.ts';
import type { CommandSink } from './framing/cropFeeder.ts';
import type { CropRect, PictureSize } from './framing/framingTypes.ts';
import { PHONE_PICTURE_PATH } from './pipSession.ts';
import { CORNERS, FrameReader, MainQueue, SMALL_HOLD_MS, SmallGate, blackNv12, copyNv12, cornerRect, cropNv12Into, nv12Size, scaleNv12Into } from './pipFrame.ts';

/**
 * The frame clock of the two-picture live. It runs as a process of its own (started by the Box server with the Node the Box
 * runs on) and owns three ffmpeg children: one feeder for each picture (one input each, plain NV12 frames of the MAIN size on
 * the pipe) and one encoder (one raw input, picture only). Every 1/fps second it writes ONE finished frame to the encoder: the
 * newest main frame with the newest small frame, scaled down by the clock itself, copied into its corner. Because both feeders
 * deliver the main size, a swap is an exchange of the two roles on one tick: no process starts, the pictures always swap, the
 * same way for every kind of source. Nothing in the chain waits for the small picture, so a corner change, hide, show, a
 * lost small picture or its return is a change of a number here and never starts the encoder again.
 *
 * Standard input, one command a line: `corner tl|tr|bl|br`, `hide`, `show`, `swap`, `small <path>`, `small off`, `status`,
 * `quit`. Standard output: one JSON line per event ({ev, at, ...}) and a `status` line twice a second. The RTSP login of
 * the Box (loopback only) comes in the environment (PIP_RTSP_BASE), never in the arguments.
 *
 * The picture for YouTube laid out as the TV (`yt`) works another way: each feeder gives its picture in every size the layout
 * may need, each on its own pipe, and the clock only copies rows into place. There the two feeders keep their roles (the main
 * one brings the pace and the sound) and a swap only changes which of the two is large. Two more commands: `layout <json>`
 * (a YtWant, the kinds are those of what is large and small NOW) and `column <file>` (raw NV12, 320x540; no file = plain).
 * `wide <path,path>` names the paths of the 16:9 wall cameras anew when another source is behind a path (none = no path).
 * When more than one changes, they are sent in one write in this order: `swap`, `wide`, `layout`, `small`.
 *
 * The small feeder is not started again by the clock when it ends or goes silent: the Box watches the small source and
 * sends `small <path>` when it is ready (the clock says `small_feeder_ended`).
 */

/** A feeder with no whole frame for this long is ended (the main one is then started again). */
const FEEDER_DEAD_MS = 8000;
const FEEDER_RETRY_MS = 500;
/** Queued main frames, one being written into, one being shown: none of these is overwritten. */
const MAIN_BUFFERS = 5;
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

/** The picture for YouTube, and the column of the side layout in it (ytLayout.ts). */
const YT_W = 1280;
const YT_H = 720;
const COL_W = 320;
const COL_H = 540;
/** Whole pictures a small feeder keeps: the newest and the one being written into. The clock copies the newest at once. */
const LATEST_BUFFERS = 2;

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

/** A picture of any shape fitted inside `w` by `h` with black bars, never stretched. */
const fitFilter = (w: number, h: number): string =>
  `scale=${w}:${h}:force_original_aspect_ratio=decrease:force_divisible_by=2:out_range=tv:out_color_matrix=bt709,pad=${w}:${h}:(ow-iw)/2:(oh-ih)/2:color=black,setsar=1,format=nv12`;

/**
 * One input, plain NV12 limited-range BT.709 frames of `size` on stdout (a picture of another shape is fitted inside it
 * with black bars, never stretched). `decode`:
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
  // vpp_qsv, not scale_qsv: scale_qsv leaves a full-range picture full range. It does not keep the aspect ratio: it is only
  // used for a camera (16:9); the phone's picture (`surau-in`) and the lean pictures go through the scale and pad below.
  const vf =
    decode === 'qsv'
      ? `vpp_qsv=w=${w}:h=${h}:format=nv12:out_range=tv:out_color_matrix=bt709:out_color_primaries=bt709:out_color_transfer=bt709,hwdownload,format=nv12`
      : fitFilter(w, h);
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
    // x264, not the graphics chip: on a UHD 605 the chip sent an old frame now and then (3 to 11 of 225)
    '-an', '-c:v', 'libx264', '-preset', 'superfast', '-tune', 'zerolatency', '-b:v', '5M', '-maxrate', '5M', '-bufsize', '5M', '-g', String(i.fps), '-bf', '0',
    ...(url === null ? ['-f', 'null', '-'] : ['-f', 'rtsp', '-rtsp_transport', 'tcp', url]),
  ];
}

/** One picture a feeder gives: its finished size, how the source is put into it, and the pipe it goes out on. */
export interface FeederOut {
  name: 'full' | 'large' | 'small';
  w: number;
  h: number;
  fit: Fit;
  pipe: number;
}

/** Pipe 3 carries the sound; the pictures have these. */
const PICTURE_PIPES: readonly number[] = [1, 4, 5];

/**
 * The filters that put a source of any shape into `o.w` by `o.h`. The whole frame and a small picture that is wider than
 * high (320x180) show an upright source whole, decided by ffmpeg from the source's own shape; beside the column and in the
 * full-height small one (320x720, information off) it is cut like any other, as the TV page does.
 */
function sizedFilter(o: FeederOut): string {
  const { w, h } = o;
  const scale = (size: string, more = ''): string => `scale=${size}${more}:flags=fast_bilinear:out_range=tv:out_color_matrix=bt709`;
  const bars = `pad=${w}:${h}:(ow-iw)/2:(oh-ih)/2:color=black`;
  const end = 'setsar=1,format=nv12';
  const keep = (how: 'increase' | 'decrease'): string => scale(`${w}:${h}`, `:force_original_aspect_ratio=${how}:force_divisible_by=2`);
  if (o.fit === 'fill') return `${scale(`${w}:${h}`)},${end}`;
  if (o.fit === 'contain') return `${keep('decrease')},${bars},${end}`;
  if (o.name === 'large' || w <= h) return `${keep('increase')},crop=${w}:${h},${end}`;
  // upright: the smaller factor (contain, the pad adds the sides); else the larger one (cover, the crop cuts)
  const f = `if(gt(ih,iw),min(${w}/iw,${h}/ih),max(${w}/iw,${h}/ih))`;
  return `${scale(`w='ceil(iw*${f}/2)*2':h='ceil(ih*${f}/2)*2'`)},crop='min(iw,${w})':'min(ih,${h})',${bars},${end}`;
}

/**
 * One input, read once, and every picture in its finished size (plain NV12, limited range, BT.709), each on its own pipe.
 * With `sound` the pace is a steady `fps` counted from the reader's zero (frame n is at n/fps) and the sound goes out on
 * pipe 3, copied with its own times in the same count. `decode`: 'software' uses no graphics chip; else the chip decodes
 * into system memory.
 */
export function sizedFeederArgs(i: Omit<FeederInput, 'size'> & { fps: number; outs: FeederOut[]; sound: boolean }): string[] {
  const url = loopbackUrl(i, i.path);
  if (!Number.isInteger(i.fps) || i.fps < 1 || i.fps > 60) throw new RangeError('pip: bad frame rate');
  const n = i.outs.length;
  if (n < 1 || new Set(i.outs.map((o) => o.pipe)).size !== n) throw new RangeError('pip: bad pipes');
  for (const o of i.outs) {
    checkSize(o);
    if (!PICTURE_PIPES.includes(o.pipe)) throw new RangeError('pip: bad pipes');
    if (!['cover', 'contain', 'fill'].includes(o.fit)) throw new RangeError('pip: bad fit');
  }
  const software = i.decode === 'software';
  const dec = software ? ['-threads', '1'] : ['-init_hw_device', 'qsv=hw', '-filter_hw_device', 'hw', '-c:v', 'h264_qsv', '-async_depth', '1'];
  // the fast-start reading options lose the times of the sound packets, so never with sound
  const fast = i.sound ? [] : ['-fflags', 'nobuffer', '-flags', software ? '+low_delay-output_corrupt' : 'low_delay', '-probesize', '32768', '-analyzeduration', '0'];
  const graph = [
    `[0:v:0]${i.sound ? `fps=${i.fps}:start_time=0,` : ''}split=${n}${i.outs.map((_, k) => `[s${k}]`).join('')}`,
    ...i.outs.map((o, k) => `[s${k}]${sizedFilter(o)}[o${k}]`),
  ].join(';');
  return [
    '-hide_banner', '-loglevel', 'error', '-nostdin', ...dec, ...fast,
    '-rtsp_transport', 'tcp', '-timeout', '5000000', '-i', url, '-filter_complex_threads', '1', '-filter_complex', graph,
    ...i.outs.flatMap((o, k) => ['-map', `[o${k}]`, '-fps_mode', 'passthrough', '-f', 'rawvideo', '-pix_fmt', 'nv12', '-flush_packets', '1', `pipe:${o.pipe}`]),
    ...(i.sound ? ['-map', '0:a:0', '-c:a', 'copy', '-flush_packets', '1', '-f', 'nut', 'pipe:3'] : []),
  ];
}

/** kbit/s of the joined picture: it goes out over the surau's internet as it is, with its sound within the relay's 3500. */
const YT_PICTURE_KBPS = 3300;

/** `a` (an encoder to RTSP) with a second input, the sound of pipe 3, copied into the output. */
function addSound(a: string[]): string[] {
  const url = a.at(-1)!;
  const videoIn = a.indexOf('-f');
  const filter = a.indexOf('-vf');
  const codec = a.indexOf('-c:v');
  const out = a.lastIndexOf('-f');
  return [
    ...a.slice(0, videoIn), '-copyts', ...a.slice(videoIn, filter),
    '-probesize', '32768', '-analyzeduration', '0', '-f', 'nut', '-i', 'pipe:3', '-map', '0:v:0', '-map', '1:a:0',
    ...a.slice(filter, filter + 2), ...a.slice(codec, out),
    // `-muxdelay 0`: each sound packet goes out at once, else quiet sound is packed together and moves against the picture
    '-c:a', 'copy', '-muxdelay', '0', '-f', 'rtsp', '-rtsp_transport', 'tcp', url,
  ];
}

export type X264Preset = 'superfast' | 'ultrafast';

/**
 * The encoder of the picture for YouTube: the finished frames and, untouched, the sound that came with the main picture.
 */
export function withSoundEncoderArgs(i: Omit<EncoderInput, 'sink'> & { preset: X264Preset }): string[] {
  if (i.preset !== 'superfast' && i.preset !== 'ultrafast') throw new RangeError('pip: bad preset');
  const a = encoderArgs({ ...i, sink: 'rtsp' });
  const rate = `${YT_PICTURE_KBPS}k`;
  a.splice(
    a.indexOf('-c:v'), a.lastIndexOf('-f') - a.indexOf('-c:v'),
    '-c:v', 'libx264', '-preset', i.preset, '-tune', 'zerolatency', '-b:v', rate, '-maxrate', rate, '-bufsize', rate, '-g', String(i.fps), '-bf', '0',
  );
  return addSound(a);
}

/** The layout as the Box asks for it, every field checked. */
function checkWant(v: unknown): YtWant {
  const w = (typeof v === 'object' && v !== null ? v : {}) as Record<string, unknown>;
  const kind = (k: unknown): k is PicKind => k === 'camera' || k === 'screen';
  if ((w.layout !== 'side' && w.layout !== 'corner') || !CORNERS.includes(w.corner as PipCorner) || typeof w.bare !== 'boolean' || !kind(w.mainKind) || !kind(w.smallKind)) throw new RangeError('pip: bad layout');
  return { layout: w.layout, corner: w.corner as PipCorner, bare: w.bare, mainKind: w.mainKind, smallKind: w.smallKind };
}

function parseWant(json: string): YtWant {
  let v: unknown;
  try {
    v = JSON.parse(json);
  } catch {
    throw new RangeError('pip: bad layout');
  }
  return checkWant(v);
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
  /** `lean`: the picture that starts as the main one is decoded into system memory (1080p only), the one that starts as the small one (and any later small path) in software, whatever place it has later. */
  feeders: 'lean' | 'qsv';
  /** The person model: the main picture is cropped to the preacher (the detector is started by the clock). */
  framingModel?: string;
  /**
   * The picture for YouTube: the main path's sound goes out with the finished picture. One finished frame is written for each
   * main frame (not by the wall clock), so the delay of the chain never moves the sound against the picture. A swap only
   * exchanges what is large and what is small: the pace and the sound stay with the main path. Always together with `yt`.
   */
  withSound?: boolean;
  /** The picture for YouTube laid out as the TV. Only with `withSound` and 1280x720. */
  yt?: YtOptions;
}

export interface YtOptions {
  /** The kinds are those of the picture that is large now and of the one that is small now. */
  want: YtWant;
  preset: X264Preset;
  /** The paths of 16:9 cameras: their large side is the middle of the whole picture, no size of its own is made for it. */
  fullIsWide: readonly string[];
  /** The clock starts with the small path shown large. */
  swapped?: boolean;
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
    /** `size` is the main size for both roles: the clock makes the small picture itself. */
    feeder?: (i: { role: 'main' | 'small'; path: string; size: { w: number; h: number }; decode: FeederDecode; outs?: FeederOut[]; sound?: boolean }) => string[];
    encoder?: (i: { size: { w: number; h: number }; fps: number }) => string[];
  };
}

interface Tracked {
  child: PumpChild | null;
  gone: boolean;
}

/** One finished picture a feeder of the YouTube layout gives, on its own pipe, so parts of two pictures never mix. */
interface Pic {
  w: number;
  h: number;
  reader: FrameReader;
  /** Only filled for the main path, whose frames are written one for one. */
  queue: MainQueue;
}

/** The YouTube layout with the kinds kept by path, so a swap does not change them. */
interface YtView {
  layout: YtWant['layout'];
  corner: PipCorner;
  bare: boolean;
  kind: { main: PicKind; small: PicKind };
}

interface Feeder extends Tracked {
  /** The place of this picture now; a swap exchanges the roles of the two feeders. */
  role: 'main' | 'small';
  path: string;
  reader: FrameReader;
  /** Every feeder has one, so either may be the main picture at once. */
  queue: MainQueue;
  startedAt: number;
  lastAt: number;
  dead: boolean;
  retryAt: number;
  /** This feeder crops (it was started with the crop arguments) and the window it started with. */
  cropStart: CropRect | null;
  cropRig: FramingRig | null;
  cropSink: CommandSink | null;
  /** Started with the graphics-chip filters (decode 'qsv', no crop): the kind that may be found unusable. */
  qsv: boolean;
  /** Its error text named a graphics-chip filter failure. */
  qsvFailed: boolean;
  /** The YouTube layout: its pictures (the whole one first), what they are, a 16:9 camera, the sound from before it was used. */
  pics: Pic[];
  outsKey: string;
  wide: boolean;
  early: Buffer[];
}

interface Encoder extends Tracked {
  pool: Buffer[];
  startedAt: number;
  ended: boolean;
}

/** Text ffmpeg writes when the graphics-chip filters cannot work on this machine. */
export const QSV_FILTER_FAILED = /qsv|texture|vpp|80070057|Error (?:re)?initializing filters?|Failed to inject frame/i;

type SoundPipe = { writable?: boolean; write(b: Buffer): unknown; on(ev: 'error', fn: () => void): unknown };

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
  /** The newest small frame scaled into the corner size, and which frame of which feeder that was. */
  private readonly scaled: Buffer;
  private scaledOf: { f: Feeder; frames: number } | null = null;
  /** The main picture kept at a swap: its feeder carries on as the small picture and overwrites its own buffers. */
  private held: Buffer | null = null;
  /** The paths that started (or were later set) as the small picture: decoded in software wherever they are shown. */
  private readonly smallPaths = new Set<string>();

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

  /** The time `swap` was called; the clock exchanges the two pictures on its next tick. */
  private swapAt: number | null = null;
  private swapMs: number | null = null;
  /** A graphics-chip feeder ended without one whole frame: its filters do not work on this machine, so every feeder is 'system'. */
  private qsvUnusable = false;

  private enc: Encoder | null = null;
  private encoderLaunches = 0;
  private encRetryAt = 0;
  private encFailures: number[] = [];

  /** With sound: main frames that arrived and are not written yet, sound that came before the encoder, large and small exchanged. */
  private owed = 0;
  private soundBefore: Buffer[] = [];
  private inverted = false;

  /** The YouTube layout: the one shown, the one that waits for its feeders, and those feeders. */
  private view: YtView | null = null;
  private nextView: YtView | null = null;
  private readonly pend: { main: Feeder | null; small: Feeder | null } = { main: null, small: null };
  /** The paths of 16:9 cameras now (`YtOptions.fullIsWide`). */
  private wide: readonly string[] = [];
  /** The places of `view`, made again only when it or the swap changes. */
  private lay: YtLayout | null = null;
  private readonly plainColumn: Buffer;
  private column: Buffer | null = null;
  private columnAsk = 0;
  /** Frames written since the main feeder and the encoder began together. */
  private sent = 0;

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
    const yt = o.yt;
    if (o.withSound === true && !yt) throw new RangeError('pip: the sound needs the YouTube layout');
    if (yt) {
      if (o.withSound !== true || this.W !== YT_W || this.H !== YT_H) throw new RangeError('pip: the YouTube layout needs the sound and 1280x720');
      if (yt.preset !== 'superfast' && yt.preset !== 'ultrafast') throw new RangeError('pip: bad preset');
      this.wide = yt.fullIsWide;
      this.inverted = yt.swapped === true;
      this.view = this.viewOf(checkWant(yt.want));
      this.layOut();
    }
    this.black = yt ? Buffer.alloc(0) : blackNv12(this.W, this.H);
    this.scaled = Buffer.alloc(yt ? 0 : nv12Size(this.SW, this.SH));
    this.plainColumn = yt ? blackNv12(COL_W, COL_H) : this.black;
    if (o.paths.small !== null) this.smallPaths.add(o.paths.small);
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

  /** By the path, not by the place: a feeder is never started again because of a swap. */
  private decodeFor(path: string): FeederDecode {
    if (this.o.feeders === 'lean' && this.smallPaths.has(path)) return 'software';
    if (this.o.feeders === 'lean' && path === this.o.paths.main && this.W === 1920) return 'system';
    // vpp_qsv stretches: fine for a camera (16:9), never for the phone's picture (it may be upright); that one is padded.
    if (this.qsvUnusable || path === PHONE_PICTURE_PATH) return 'system';
    return 'qsv';
  }

  /** `role` is the place the picture has now; every feeder delivers frames of the main size. */
  private startFeeder(role: 'main' | 'small', path: string): Feeder {
    if (this.o.yt) return this.startSized(role, path);
    const size = { w: this.W, h: this.H };
    const decode = this.decodeFor(path);
    const crop = this.crop;
    const cropStart = crop !== undefined && !this.o.args?.feeder && crop.paths.includes(path) ? crop.rig.startRect() : null;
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
      reader: new FrameReader(nv12Size(size.w, size.h), MAIN_BUFFERS),
      queue: new MainQueue(),
      startedAt: this.now(),
      lastAt: 0,
      dead: false,
      retryAt: 0,
      cropStart,
      cropRig: cropStart !== null && crop !== undefined ? crop.rig : null,
      cropSink: null,
      qsv: decode === 'qsv' && cropStart === null && !this.o.args?.feeder,
      qsvFailed: false,
      pics: [],
      outsKey: '',
      wide: false,
      early: [],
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
    if (!f.reader.push(d, (frame) => f.queue.push(frame))) return;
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

  /* ---------------------------------------------------------------- the YouTube layout */

  private viewOf(w: YtWant): YtView {
    const kind = this.inverted ? { main: w.smallKind, small: w.mainKind } : { main: w.mainKind, small: w.smallKind };
    return { layout: w.layout, corner: w.corner, bare: w.bare, kind };
  }

  /** The places of the layout shown now. */
  private layOut(): void {
    const v = this.view!;
    const [large, small] = this.inverted ? [v.kind.small, v.kind.main] : [v.kind.main, v.kind.small];
    this.lay = ytLayout({ layout: v.layout, corner: v.corner, bare: v.bare, mainKind: large, smallKind: small });
  }

  /**
   * Every picture the source of a role must give so that it can be large, small or alone at once. The other sides of a
   * 16:9 camera are cut out of its whole picture. As the main path it gives both small sizes always, so no change of layout
   * starts it again: that would end the encoder and break YouTube for a moment.
   */
  private outsFor(role: 'main' | 'small', path: string): { outs: FeederOut[]; wide: boolean } {
    const v = (this.nextView ?? this.view)!;
    const kind = v.kind[role];
    const wide = kind === 'camera' && this.wide.includes(path);
    const at = (over: Partial<YtWant>): YtLayout => ytLayout({ layout: v.layout, corner: v.corner, bare: v.bare, mainKind: kind, smallKind: kind, ...over });
    const outs: FeederOut[] = [{ name: 'full', w: YT_W, h: YT_H, fit: ytAlone(kind).fit, pipe: 1 }];
    const small = (l: YtLayout, pipe: number): void => void outs.push({ name: 'small', w: l.small.w, h: l.small.h, fit: l.smallFit, pipe });
    if (wide && role === 'main') {
      small(at({ layout: 'side', bare: false }), 4);
      small(at({ layout: 'corner' }), 5);
    } else if (wide) small(at({ bare: false }), 5);
    else {
      const l = at({});
      if (l.large.w !== YT_W) outs.push({ name: 'large', w: l.large.w, h: l.large.h, fit: l.largeFit, pipe: 4 });
      small(l, 5);
    }
    return { outs, wide };
  }

  private startSized(role: 'main' | 'small', path: string): Feeder {
    const { outs, wide } = this.outsFor(role, path);
    const sound = role === 'main';
    const decode = this.decodeFor(path);
    const args = this.o.args?.feeder
      ? this.o.args.feeder({ role, path, size: { w: this.W, h: this.H }, decode, outs, sound })
      : sizedFeederArgs({ path, fps: this.o.fps, outs, sound, decode, rtspPort: this.o.rtsp?.port, rtspUser: this.o.rtsp?.user, rtspPass: this.o.rtsp?.pass });
    const stdio: Array<'ignore' | 'pipe'> = ['ignore', 'pipe', 'pipe', sound ? 'pipe' : 'ignore'];
    for (const o of outs) stdio[o.pipe] = 'pipe';
    for (let n = 0; n < stdio.length; n++) stdio[n] ??= 'ignore';
    const tr = this.launch(args, stdio, `feeder ${role} ${path}`);
    const pics: Pic[] = outs.map((o) => ({ w: o.w, h: o.h, reader: new FrameReader(nv12Size(o.w, o.h), sound ? MAIN_BUFFERS : LATEST_BUFFERS), queue: new MainQueue() }));
    const f = Object.assign(tr, {
      role, path, reader: pics[0]!.reader, queue: pics[0]!.queue, startedAt: this.now(), lastAt: 0, dead: false, retryAt: 0,
      cropStart: null, cropRig: null, cropSink: null, qsv: false, qsvFailed: false,
      pics, outsKey: JSON.stringify(outs), wide, early: [],
    }) as Feeder;
    outs.forEach((o, n) => (o.pipe === 1 ? f.child?.stdout : f.child?.stdio?.[o.pipe])?.on('data', (d) => this.onPicture(f, pics[n]!, d)));
    if (sound) f.child?.stdio?.[3]?.on('data', (d) => this.onSound(f, d));
    this.watch(f, () => this.end(f));
    return f;
  }

  /** The picture of `f` that fills a place of this size: made in that size, or cut from the middle of a 16:9 camera's whole one. */
  private picFor(f: Feeder, r: { w: number; h: number }): Pic | null {
    for (const p of f.pics) if (p.w === r.w && p.h === r.h) return p;
    return f.wide ? f.pics[0]! : null;
  }

  /** The small feeder when both pictures are to be shown and both are there in the size of their places; else null. */
  private beside(main: Feeder): Feeder | null {
    const f = this.feeders.small;
    if (!this.gate.shown || this.hidden || !f) return null;
    const l = this.lay!;
    const large = this.picFor(this.inverted ? f : main, l.large);
    const small = this.picFor(this.inverted ? main : f, l.small);
    return large?.reader.latest && small?.reader.latest ? f : null;
  }

  /** The picture of the main path that is shown now: its frames are the ones that are counted and written one for one. */
  private pacePic(main: Feeder): Pic {
    if (this.beside(main) === null) return main.pics[0]!;
    return this.picFor(main, this.inverted ? this.lay!.small : this.lay!.large)!;
  }

  private onPicture(f: Feeder, pic: Pic, d: Buffer): void {
    if (f.dead) return;
    const whole = pic === f.pics[0];
    const first = pic.reader.frames === 0;
    if (!pic.reader.push(d, f.role === 'main' ? (frame) => pic.queue.push(frame) : undefined)) return;
    if (whole) f.lastAt = this.now();
    // a feeder that waits for its layout only collects
    if (this.feeders[f.role] !== f) return;
    if (f.role === 'small') {
      if (!whole) return;
      if (first) this.emit('small_first_frame', { startedAt: Math.round(f.startedAt) });
      this.smallCount++;
      this.smallLastAt = f.lastAt;
      this.gate.frame(f.lastAt);
      return;
    }
    // a frame that was still on its way must not start a new encoder while the chain ends
    if (this.stopping || this.failed) return;
    if (whole) {
      this.mainCount++;
      this.mainLastAt = f.lastAt;
    }
    if (pic === this.pacePic(f)) this.pace(f, pic);
    else pic.queue.keep(1);
  }

  /** Every pipe of a feeder counts the same frames, so what is owed is right whichever of its pictures is shown. */
  private pace(f: Feeder, pic: Pic): void {
    if (this.enc === null || this.enc.gone || this.enc.ended) this.startEncoder(this.now());
    this.owed = Math.max(0, pic.reader.frames - this.sent);
    this.writeOwed();
  }

  /** The finished frame: row copies only. Every pixel is written, because `buf` still holds an older frame. */
  private compose(buf: Buffer, main: Feeder): void {
    const pic = this.pacePic(main);
    // the frame with `owed` newer ones after it; when that one was skipped the newest is shown again
    pic.queue.keep(this.owed + 1);
    const next = pic.queue.next();
    if (next === null) this.repeatedMain++;
    const mainBuf = next ?? pic.reader.latest!;
    const f = this.beside(main);
    if (f === null) {
      // the small one is hidden and it was swapped: the small path's picture is the large one, so it stands alone
      const large = this.hidden && this.inverted && this.gate.shown ? this.feeders.small?.pics[0]?.reader.latest : null;
      (large ?? mainBuf).copy(buf);
      return;
    }
    const l = this.lay!;
    const other = this.picFor(f, this.inverted ? l.large : l.small)!;
    const put = (p: Pic, from: Buffer, r: { x: number; y: number; w: number; h: number }): void => cropNv12Into(buf, YT_W, YT_H, from, p.w, p.h, (p.w - r.w) / 2, (p.h - r.h) / 2, r.w, r.h, r.x, r.y);
    if (this.inverted) {
      put(other, other.reader.latest!, l.large);
      put(pic, mainBuf, l.small);
    } else {
      put(pic, mainBuf, l.large);
      put(other, other.reader.latest!, l.small);
    }
    if (l.column !== null) cropNv12Into(buf, YT_W, YT_H, this.column ?? this.plainColumn, COL_W, COL_H, 0, 0, COL_W, COL_H, l.column.x, l.column.y);
    // no information: under a small screen the side is black, as on the TV
    else if (l.small.h === YT_H - COL_H) cropNv12Into(buf, YT_W, YT_H, this.plainColumn, COL_W, COL_H, 0, 0, COL_W, COL_H, l.small.x, l.small.h);
  }

  /** The feeder of a role runs and gives other pictures than the wanted layout needs. */
  private outdated(role: 'main' | 'small'): boolean {
    const f = this.feeders[role];
    return f !== null && !f.dead && f.outsKey !== JSON.stringify(this.outsFor(role, f.path).outs);
  }

  private dropPending(role: 'main' | 'small'): void {
    const p = this.pend[role];
    this.pend[role] = null;
    if (p && !p.dead) this.retire(p);
  }

  /**
   * One step towards the layout that waits: a feeder whose sizes do not fit gets a second one beside it, the small one first and
   * the main one after it. The old layout stays until both are there, then everything changes on one tick. A changed main feeder
   * brings a new count and new sound times, so the encoder starts again with it.
   */
  private followView(t: number): void {
    if (this.nextView === null) return;
    for (const role of ['small', 'main'] as const) {
      if (!this.outdated(role)) {
        this.dropPending(role);
        continue;
      }
      const f = this.feeders[role]!;
      if (f.pics.every((x) => x.reader.frames === 0)) {
        // it has shown nothing yet: nothing to keep
        this.retire(f);
        this.dropPending(role);
        if (role === 'main') this.soundBefore = [];
        this.feeders[role] = this.startSized(role, f.path);
        continue;
      }
      // a main feeder that waits collects sound and frames, so it never waits for the small one
      const wait = (): void => (role === 'small' ? this.dropPending('main') : undefined);
      let p = this.pend[role];
      if (p && (p.path !== f.path || p.outsKey !== JSON.stringify(this.outsFor(role, f.path).outs))) {
        this.dropPending(role);
        p = null;
      }
      if (p === null || (p.dead && t >= p.retryAt)) {
        this.pend[role] = this.startSized(role, f.path);
        return wait();
      }
      if (!p.dead && t - Math.max(p.startedAt, p.lastAt) > FEEDER_DEAD_MS) this.end(p);
      if (p.dead || p.pics.some((x) => x.reader.latest === null)) return wait();
    }
    const { main, small } = this.pend;
    this.pend.main = null;
    this.pend.small = null;
    this.view = this.nextView;
    this.nextView = null;
    this.layOut();
    if (small) {
      this.retire(this.feeders.small!);
      this.feeders.small = small;
    }
    if (main) {
      this.endPair(t);
      this.feeders.main = main;
      this.soundBefore = main.early;
      main.early = [];
    }
    this.emit('layout_set', { layout: this.view.layout, corner: this.view.corner, bare: this.view.bare, newSmall: small !== null, newMain: main !== null });
    if (main) this.pace(main, this.pacePic(main));
  }

  /** Another layout for YouTube. One that only moves the pictures is in the next frame; new sizes wait for their feeders. */
  setLayout(w: YtWant): void {
    if (!this.o.yt) throw new RangeError('pip: no YouTube layout');
    this.setView(this.viewOf(checkWant(w)));
  }

  private setView(v: YtView): void {
    this.nextView = v;
    if (this.outdated('small') || this.outdated('main')) return;
    this.dropPending('small');
    this.dropPending('main');
    this.view = v;
    this.nextView = null;
    this.layOut();
  }

  /** Another source stands behind a path: the paths of the 16:9 cameras now. A feeder that must give other pictures is replaced. */
  setWide(paths: readonly string[]): void {
    if (!this.o.yt) throw new RangeError('pip: no YouTube layout');
    for (const p of paths) if (!PATH_RE.test(p)) throw new RangeError('pip: bad path');
    this.wide = paths;
    this.setView((this.nextView ?? this.view)!);
  }

  /** The column beside the pictures: a file of raw NV12, 320x540, read once; null: plain. The newest call wins. */
  setColumn(file: string | null): void {
    if (!this.o.yt) throw new RangeError('pip: no YouTube layout');
    const ask = ++this.columnAsk;
    if (file === null) {
      this.column = null;
      return;
    }
    if (file.includes('\0')) throw new RangeError('pip: bad column file');
    const size = nv12Size(COL_W, COL_H);
    const read = async (): Promise<Buffer | null> => ((await stat(file)).size === size ? readFile(file) : null);
    void read().catch(() => null).then((b) => {
      if (ask !== this.columnAsk || this.stopping) return;
      // a file that was still being written is not a picture: the old column stays
      if (b?.length !== size) return this.emit('column_failed');
      this.column = b;
      this.emit('column_set');
    });
  }

  /**
   * The sound of the main path, handed on byte for byte; what comes before the encoder runs waits for it. A stalled encoder is
   * given up within half a minute (`youtubePip.ts`), so what waits here stays far under one megabyte of compressed sound.
   */
  private onSound(f: Feeder, d: Buffer): void {
    if (f.dead) return;
    if (this.pend.main === f) return void f.early.push(d);
    if (this.feeders.main !== f) return;
    const enc = this.enc;
    if (enc === null || enc.gone || enc.ended) this.soundBefore.push(d);
    else this.soundPipe(enc)?.write(d);
  }

  private soundPipe(enc: Encoder): SoundPipe | null {
    const p = enc.child?.stdio?.[3] as unknown as SoundPipe | null | undefined;
    return p != null && p.writable !== false ? p : null;
  }

  /** With sound the count of written frames IS the time of the picture: every main frame is written once, late if it must be. */
  private writeOwed(): void {
    while (this.owed > 0) {
      this.owed--;
      if (!this.writeFrame()) {
        this.owed++;
        return;
      }
    }
  }

  /** With sound the main feeder and the encoder count the same time, so they end together and start together again. */
  private endPair(t: number): void {
    const f = this.feeders.main;
    if (f) {
      if (!f.dead) this.retire(f);
      f.retryAt = Math.max(t + FEEDER_RETRY_MS, this.encRetryAt);
    }
    const enc = this.enc;
    if (enc && !enc.ended) {
      enc.ended = true;
      this.killTracked(enc);
    }
    this.owed = 0;
    this.soundBefore = [];
    this.mainPicture = null;
    this.sent = 0;
    // the next main feeder starts with the pictures of the wanted layout anyway
    this.dropPending('main');
  }

  /** A feeder that is no longer wanted (a changed source): no event, no retry. */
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
      if (this.o.withSound) this.endPair(this.now());
    }
  }

  /** The feeder `f` is started again in the same place, now without the graphics-chip filters. */
  private restartPlain(f: Feeder): void {
    if (this.feeders[f.role] === f) this.feeders[f.role] = this.startFeeder(f.role, f.path);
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

  /**
   * The swap `swap()` asked for: the two feeders exchange their places on this tick. Both deliver frames of the main size,
   * so nothing is started and nothing waits for a key frame; the new small picture is shown at once when it is delivering.
   */
  private applySwap(t: number): void {
    const at = this.swapAt;
    this.swapAt = null;
    const main = this.feeders.main;
    const small = this.feeders.small;
    if (at === null || !main || !small || this.paths.small === null) return;
    // the frames that waited for the main picture are counted for the old main; the new main starts with its newest two
    this.skippedBefore += main.queue.skipped;
    main.queue.skipped = 0;
    small.queue.keep(2);
    small.queue.skipped = 0;
    // the shown main picture is kept here: its feeder goes on writing into the buffer it came from
    if (this.mainPicture) {
      this.held ??= Buffer.alloc(nv12Size(this.W, this.H));
      this.held.set(this.mainPicture);
      this.mainPicture = this.held;
    }
    // a cropping camera that leaves the main place keeps the window it has now, so the crop can take it over again
    if (main.cropStart !== null && main.cropRig !== null && this.crop?.rig === main.cropRig) main.cropStart = main.cropRig.startRect();
    this.feeders.main = small;
    this.feeders.small = main;
    small.role = 'main';
    main.role = 'small';
    this.paths = { main: small.path, small: main.path };
    this.mainCount++;
    this.mainLastAt = small.lastAt > 0 ? small.lastAt : t;
    this.smallLastAt = main.lastAt;
    // the new small picture is shown at once when its feeder delivers; if it has been silent it comes back by the usual rule
    if (!main.dead && main.lastAt > 0 && t - main.lastAt <= SMALL_HOLD_MS) this.gate.force(t);
    else this.gate.reset();
    this.swapMs = Math.round(t - at);
    this.emit('swapped', { ms: this.swapMs, main: this.paths.main, small: this.paths.small });
    // a feeder that crops (or must now crop) in a way that does not fit its new place is ended: the clock starts it again
    const c = this.crop;
    const wants = c !== undefined && !this.o.args?.feeder && c.paths.includes(small.path);
    if (!small.dead && ((small.cropStart !== null) !== wants || (wants && small.cropRig !== c?.rig))) this.end(small);
  }

  /* ---------------------------------------------------------------- encoder */

  private startEncoder(t: number): void {
    const size = nv12Size(this.W, this.H);
    const pool = Array.from({ length: OUT_BUFFERS }, () => Buffer.alloc(size));
    const to = { out: this.o.paths.out, size: { w: this.W, h: this.H }, fps: this.o.fps, rtspPort: this.o.rtsp?.port, rtspUser: this.o.rtsp?.user, rtspPass: this.o.rtsp?.pass };
    const args = this.o.args?.encoder
      ? this.o.args.encoder({ size: { w: this.W, h: this.H }, fps: this.o.fps })
      : this.o.yt
        ? withSoundEncoderArgs({ ...to, preset: this.o.yt.preset })
        : encoderArgs(to);
    const tr = this.launch(args, this.o.withSound ? ['pipe', 'ignore', 'pipe', 'pipe'] : ['pipe', 'ignore', 'pipe'], 'encoder');
    const enc = Object.assign(tr, { pool, startedAt: t, ended: false }) as Encoder;
    enc.child?.stdin?.on('error', () => {});
    this.enc = enc;
    if (this.o.withSound) {
      const pipe = this.soundPipe(enc);
      pipe?.on('error', () => {});
      for (const d of this.soundBefore.splice(0)) pipe?.write(d);
    }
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
    if (this.o.withSound) this.endPair(t);
  }

  /** One finished frame to the encoder; false when no output buffer is free (its pipe is stalled) or there is no encoder. */
  private writeFrame(): boolean {
    const enc = this.enc;
    const main = this.feeders.main;
    if (!enc || enc.gone || enc.ended || !main || !enc.child?.stdin?.writable) return false;
    const buf = enc.pool.pop();
    if (!buf) return false;
    if (this.o.yt) {
      this.compose(buf, main);
      this.sent++;
    } else this.overlay(buf, main);
    const t = this.now();
    if (this.lastWriteAt > 0) this.maxGapMs = Math.max(this.maxGapMs, t - this.lastWriteAt);
    this.lastWriteAt = t;
    this.framesWritten++;
    enc.child.stdin.write(buf, () => {
      enc.pool.push(buf);
      if (this.o.withSound && this.enc === enc) this.writeOwed();
    });
    return true;
  }

  /** The finished frame without `yt`: the main picture with the small one, scaled here, in its corner. */
  private overlay(buf: Buffer, main: Feeder): void {
    const next = main.queue.take();
    if (next) this.mainPicture = next;
    else if (this.mainPicture) {
      this.repeatedMain++;
      // for information: a main frame overdue by more than half a period
      if (this.now() - this.mainLastAt > 1.5 * this.period) this.lateMain++;
    }
    const sf = this.feeders.small;
    buf.set(this.mainPicture ?? this.black);
    if (this.gate.shown && !this.hidden && sf?.reader.latest) {
      // the small picture is the last good frame of its feeder, scaled once per new frame
      if (this.scaledOf === null || this.scaledOf.f !== sf || this.scaledOf.frames !== sf.reader.frames) {
        scaleNv12Into(this.scaled, this.SW, this.SH, sf.reader.latest, this.W, this.H);
        this.scaledOf = { f: sf, frames: sf.reader.frames };
      }
      const r = cornerRect(this.corner, this.W, this.H);
      copyNv12(buf, this.W, this.H, this.scaled, this.SW, this.SH, r.x, r.y);
    }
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
    if (this.swapAt !== null) this.applySwap(t);
    this.superviseMain(t);
    this.superviseSmall(t);
    this.followView(t);
    if (this.crop !== undefined) {
      this.syncCrop();
      this.crop.rig.tick();
    }
    const g = this.gate.update(t);
    if (g === 'lost') {
      // the feeder is left running: only 8 s of real silence (superviseSmall) or its exit ends it
      this.emit('small_lost', { why: 'no frame', lastFrameAt: Math.round(this.smallLastAt) });
    } else if (g === 'shown') {
      this.emit('small_shown');
    }
    // with sound the main frames set the pace (`onPicture`): the tick only watches over the feeders and the small picture
    if (!this.o.withSound && (!this.enc || this.enc.gone || this.enc.ended) && t >= this.encRetryAt && (this.mainCount >= 2 || t - this.startedAt > 5000)) {
      this.startEncoder(t);
      // a restarted encoder does not get the frames of the time it was away
      if (this.t0 !== null) this.done = Math.max(this.done, Math.floor((t - this.t0) / this.period));
    }
    if (this.t0 === null && this.enc && !this.o.withSound) this.t0 = t;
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
    const v = this.nextView ?? this.view;
    if (v) this.setView({ ...v, corner: c });
  }

  hide(): void {
    this.hidden = true;
  }

  show(): void {
    this.hidden = false;
  }

  /** The two pictures exchange their places on the next tick. No process starts. Without a small picture it does nothing. */
  swap(): void {
    if (this.o.withSound) {
      this.inverted = !this.inverted;
      if (this.view) this.layOut();
      return;
    }
    if (this.swapAt !== null || !this.feeders.small || this.paths.small === null || this.stopping) return;
    this.swapAt = this.now();
  }

  /** `null`: stop feeder B and show no small picture. A path: start feeder B on it (it returns after steady frames). */
  setSmall(path: string | null): void {
    if (path !== null && !PATH_RE.test(path)) throw new RangeError('pip: bad path');
    if (this.stopping) return;
    const cur = this.feeders.small;
    if (path !== null && cur && !cur.dead && this.paths.small === path) return;
    // a swap that was waiting for the tick is dropped: the small picture it would have moved is not the one that is wanted
    this.swapAt = null;
    if (cur) this.retire(cur);
    this.feeders.small = null;
    this.dropPending('small');
    this.paths.small = path;
    this.gate.reset();
    this.scaledOf = null;
    if (path !== null) {
      this.smallPaths.add(path);
      this.feeders.small = this.startFeeder('small', path);
    }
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
      else if (cmd === 'layout') this.setLayout(parseWant(line.trim().slice(cmd.length)));
      else if (cmd === 'wide' && a.length <= 2) this.setWide(arg === undefined ? [] : arg.split(','));
      else if (cmd === 'column') this.setColumn(line.trim().slice(cmd.length).trim() || null);
      else if (cmd === 'status' && a.length === 1) return this.emitStatus();
      else if (cmd === 'quit' && a.length === 1) {
        this.emit('quit');
        void this.stop();
        return;
      } else return void this.emit('bad_command');
    } catch {
      return void this.emit('bad_command');
    }
    this.emit('ack', { cmd: cmd === 'column' ? cmd : line.trim() });
  }

  /* ---------------------------------------------------------------- status and stop */

  status() {
    const alive = (f: Feeder | null): number | null => (f && !f.dead ? (f.child?.pid ?? null) : null);
    return {
      written: this.framesWritten,
      repeatedMain: this.repeatedMain,
      lateMain: this.lateMain,
      skippedMain: this.skippedBefore + (this.feeders.main?.queue?.skipped ?? 0) + (this.feeders.main?.pics.slice(1).reduce((n, p) => n + p.queue.skipped, 0) ?? 0),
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
      ...(this.o.withSound ? { owed: this.owed } : {}),
      paths: { ...this.paths },
      stallMs: SMALL_HOLD_MS,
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
  const known = ['ffmpeg', 'main', 'small', 'out', 'width', 'height', 'fps', 'corner', 'feeders', 'framing-model', 'sound', 'layout', 'preset', 'wide', 'swapped'];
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
  if (a.sound !== undefined && a.sound !== 'main') throw new RangeError('pip: bad sound choice');
  let yt: YtOptions | undefined;
  if (a.layout !== undefined) {
    const preset = a.preset ?? 'superfast';
    if (preset !== 'superfast' && preset !== 'ultrafast') throw new RangeError('pip: bad preset');
    if (a.swapped !== undefined && a.swapped !== 'yes') throw new RangeError('pip: bad swap choice');
    if (a.sound === undefined || width !== YT_W || height !== YT_H) throw new RangeError('pip: the YouTube layout needs the sound and 1280x720');
    const fullIsWide = a.wide === undefined ? [] : a.wide.split(',');
    for (const p of fullIsWide) if (!PATH_RE.test(p)) throw new RangeError('pip: bad path');
    yt = { want: parseWant(a.layout), preset, fullIsWide, swapped: a.swapped !== undefined };
  } else if (a.sound !== undefined || a.preset !== undefined || a.wide !== undefined || a.swapped !== undefined) throw new RangeError('pip: no layout');
  return { ffmpeg: a.ffmpeg, rtsp: { port, user: m[1]!, pass: m[2]! }, paths: { main, small, out }, width, height, fps, corner, feeders, ...(framingModel !== undefined ? { framingModel } : {}), ...(a.sound !== undefined ? { withSound: true } : {}), ...(yt !== undefined ? { yt } : {}) };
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
