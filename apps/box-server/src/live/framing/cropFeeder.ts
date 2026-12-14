import type { RtspLogin } from '../pipPump.ts';
import { DETECT_FPS, DETECT_SIZE } from './detectorProtocol.ts';
import type { CropRect, PictureSize } from './framingTypes.ts';

/**
 * The crop path of the feeder (design-preacher-framing.md, "How it fits the live chain"). Two parts, both pure:
 *
 *   framingFeederArgs  the ffmpeg arguments of a feeder that decodes the camera picture once, splits it, crops and scales
 *                      one branch to the output size (NV12 on stdout, as the existing feeder) and sends a small BGR copy at
 *                      two frames a second on file descriptor 3 (for the detector). Standard input stays open.
 *   cropCommands /     the text that moves the crop of the RUNNING program: one line a changed number, written to its
 *   CropCommandWriter  standard input. Nothing is restarted when the window moves.
 *
 * The line format (`c`, then `<filter> <time> <command> <value>`) is the program's own interactive command; it was proven
 * on a laptop build and must be proven with the shipped build (bench run A5). It is kept in one place, LINE.
 */

export const CROP_LABEL = 'crop@frame';
/** The largest zoom the design allows (2.5 times). */
export const MAX_ZOOM = 2.5;

const PATH_RE = /^[A-Za-z0-9_-]{1,64}$/;
const USER_RE = /^[A-Za-z0-9_-]{1,64}$/;
const PASS_RE = /^[A-Za-z0-9]{8,128}$/;
const ASPECT_TOLERANCE = 0.02;

export type CropFeederDecode = 'system' | 'software';

export interface CropFeederInput extends RtspLogin {
  path: string;
  /** The camera picture. */
  src: PictureSize;
  /** The finished picture's size (720p). */
  out: PictureSize;
  decode?: CropFeederDecode;
  /** The window to start with (default the whole picture): a feeder started again keeps its window. */
  start?: CropRect;
}

function checkSize(s: PictureSize): void {
  for (const v of [s.w, s.h]) if (!Number.isInteger(v) || v < 2 || v > 7680 || v % 2 !== 0) throw new RangeError('framing: bad frame size');
}

/** `rtsp://[user:pass@]127.0.0.1:port/path`: the Box's own loopback address, as the frame clock's feeders use. */
function loopbackUrl(i: RtspLogin, path: string): string {
  if (!PATH_RE.test(path)) throw new RangeError('framing: bad path');
  const port = i.rtspPort ?? 8554;
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new RangeError('framing: bad port');
  let auth = '';
  if (i.rtspUser !== undefined || i.rtspPass !== undefined) {
    if (!USER_RE.test(i.rtspUser ?? '') || !PASS_RE.test(i.rtspPass ?? '')) throw new RangeError('framing: bad rtsp login');
    auth = `${i.rtspUser}:${i.rtspPass}@`;
  }
  return `rtsp://${auth}127.0.0.1:${port}/${path}`;
}

export function fullRect(src: PictureSize): CropRect {
  return { x: 0, y: 0, w: src.w, h: src.h };
}

/** Throws a RangeError unless `r` is a whole, even window inside the camera picture, the picture's shape, at most `maxZoom` in. */
export function validateCropRect(r: CropRect, src: PictureSize, maxZoom = MAX_ZOOM): void {
  for (const v of [r.x, r.y, r.w, r.h]) if (!Number.isInteger(v) || v % 2 !== 0) throw new RangeError('framing: bad crop window');
  if (r.x < 0 || r.y < 0 || r.w <= 0 || r.h <= 0 || r.x + r.w > src.w || r.y + r.h > src.h) throw new RangeError('framing: crop window outside the picture');
  if (src.h / r.h > maxZoom + 1e-9) throw new RangeError('framing: crop window past the zoom limit');
  if (Math.abs(r.w / r.h - src.w / src.h) > ASPECT_TOLERANCE * (src.w / src.h)) throw new RangeError('framing: crop window has the wrong shape');
}

/** ffmpeg arguments of the feeder with the crop. The graphics-chip decode is not allowed: the crop needs the picture in memory. */
export function framingFeederArgs(i: CropFeederInput): string[] {
  checkSize(i.src);
  checkSize(i.out);
  const decode = i.decode ?? 'system';
  if (decode !== 'system' && decode !== 'software') throw new RangeError('framing: bad decode');
  const url = loopbackUrl(i, i.path);
  const start = i.start ?? fullRect(i.src);
  validateCropRect(start, i.src);
  const hw = ['-init_hw_device', 'qsv=hw', '-filter_hw_device', 'hw'];
  const dec = decode === 'system' ? [...hw, '-c:v', 'h264_qsv', '-async_depth', '1'] : ['-threads', '1'];
  const fc =
    `[0:v:0]split=2[full][dsrc];` +
    `[full]${CROP_LABEL}=w=${start.w}:h=${start.h}:x=${start.x}:y=${start.y},` +
    `scale=${i.out.w}:${i.out.h}:out_range=tv:out_color_matrix=bt709,format=nv12[out];` +
    `[dsrc]fps=${DETECT_FPS},scale=${DETECT_SIZE.w}:${DETECT_SIZE.h},format=bgr24[det]`;
  return [
    // no -nostdin: the crop commands come in on standard input
    '-hide_banner', '-loglevel', 'error', ...dec,
    '-fflags', 'nobuffer', '-flags', decode === 'software' ? '+low_delay-output_corrupt' : 'low_delay', '-probesize', '32768', '-analyzeduration', '0',
    '-rtsp_transport', 'tcp', '-timeout', '5000000', '-i', url,
    '-filter_complex', fc, '-filter_threads', '1',
    '-map', '[out]', '-fps_mode', 'passthrough', '-f', 'rawvideo', '-pix_fmt', 'nv12', '-flush_packets', '1', 'pipe:1',
    '-map', '[det]', '-fps_mode', 'passthrough', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-flush_packets', '1', 'pipe:3',
  ];
}

type Key = 'x' | 'y' | 'w' | 'h';

/** One command of the running program, as the text written to its standard input. Only fixed words and whole numbers. */
function line(key: Key, value: number): string {
  return `c${CROP_LABEL} -1 ${key} ${value}\n`;
}

/**
 * The lines that take the crop from `prev` to `next` (all four numbers when `prev` is null), only what changed. Size and
 * place are ordered so that no step in between leaves the picture.
 */
export function cropCommands(prev: CropRect | null, next: CropRect, src: PictureSize, maxZoom = MAX_ZOOM): string[] {
  validateCropRect(next, src, maxZoom);
  if (prev !== null) validateCropRect(prev, src, maxZoom);
  const sizeFirst = prev === null || (prev.x + next.w <= src.w && prev.y + next.h <= src.h);
  const order: Key[] = sizeFirst ? ['w', 'h', 'x', 'y'] : ['x', 'y', 'w', 'h'];
  const out: string[] = [];
  for (const k of order) if (prev === null || prev[k] !== next[k]) out.push(line(k, next[k]));
  return out;
}

/** What the writer needs of the program's standard input (a real child's stdin has it). */
export interface CommandSink {
  writable?: boolean;
  write(text: string): unknown;
}

/** Keeps the window the program has and writes only the differences. */
export class CropCommandWriter {
  private rect: CropRect;
  private readonly sink: CommandSink;
  private readonly src: PictureSize;
  private readonly maxZoom: number;

  constructor(sink: CommandSink, src: PictureSize, maxZoom = MAX_ZOOM) {
    this.sink = sink;
    this.src = src;
    this.maxZoom = maxZoom;
    this.rect = fullRect(src);
  }

  get current(): CropRect {
    return { ...this.rect };
  }

  /** The program was started again with this window. */
  reset(rect: CropRect): void {
    validateCropRect(rect, this.src, this.maxZoom);
    this.rect = { ...rect };
  }

  /** Returns the number of lines written. An invalid window throws and changes nothing; a closed input writes nothing. */
  set(next: CropRect): number {
    const lines = cropCommands(this.rect, next, this.src, this.maxZoom);
    if (this.sink.writable === false) return 0;
    for (const l of lines) this.sink.write(l);
    this.rect = { ...next };
    return lines.length;
  }
}
