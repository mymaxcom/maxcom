#!/usr/bin/env node
// Bench prototype of the two-picture frame clock (design-pip-v2.md, sections 2 and 3). NOT product code: Task 12 writes the
// product module only after the bench passes.
//
// The main picture goes through a short queue (MainQueue): one frame in reserve, a constant +40 ms, so that a frame arriving
// a little before or after its tick is neither repeated nor skipped.
//
// One process of its own. Two feeder ffmpeg (one input each, h264_qsv decode, plain NV12 limited BT.709 on stdout, main at
// the output size and small at the size of its corner rectangle), one encoder ffmpeg (ONE raw input, h264_qsv, picture
// only). One finished frame per tick whatever the feeders do.
//
// CLI: node pip-pump-proto.mjs --ffmpeg <exe> [--main surau-cam] [--small surau-cam2] [--out surau-pip]
//        [--out-size 1080|720] [--fps 25] [--corner br] [--feeders lean|qsv]
//   `lean` (default) keeps the chain's memory down in the layout it starts in: main decoded into system memory (1080p
//   output only), small decoded in software. Any other pairing (after a swap) and `qsv` use the graphics-chip feeder.
//   Run it with node --max-semi-space-size=1 --max-old-space-size=48 (the bench does).
//   The RTSP base with the loopback box login comes in the environment: PIP_RTSP_BASE=rtsp://box:<pass>@127.0.0.1:<port>
// Standard input, one command a line: corner tl|tr|bl|br, hide, show, swap, status, quit. The end of the input ends it.
// Standard output, one JSON line per event ({ev, at (epoch ms), ...}); a `status` line twice a second.

import { spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export const SMALL_STALL_MS = 700;
export const SMALL_STEADY_MS = 1000;
export const GUARD_STEADY_MS = 5000;
export const GUARD_LOSSES = 3;
export const GUARD_WINDOW_MS = 60_000;
/** A feeder with no whole frame for this long is ended and started again. */
const FEEDER_DEAD_MS = 8000;
const FEEDER_RETRY_MS = 500;
/** The small feeder tries again sooner (its return is timed), but not for ever at that pace. */
const SMALL_RETRY_MS = 100;
const SMALL_QUICK_RETRIES = 50;
/** Main frames waiting for their tick, at most. */
const MAIN_QUEUE = 3;
/** Queued frames, one being written into, one being shown: none of these is overwritten. */
const MAIN_BUFFERS = MAIN_QUEUE + 2;
const SWAP_GIVE_UP_MS = 8000;
/** Frame slots that may be written late (10 s at 25 fps); more than that are given up. */
const MAX_OWED = 250;
/** Output buffers: the only queue between the clock and the encoder, so memory cannot grow when its pipe stalls. */
const OUT_BUFFERS = 3;
export const CORNERS = ['tl', 'tr', 'bl', 'br'];

export const epoch = () => performance.timeOrigin + performance.now();

/* ------------------------------------------------------------------ pure parts */

const even = (n) => Math.floor(n / 2) * 2;

/** Same rule as pipRect of packages/core/src/live/videoSources.ts (copied so that this file runs on its own). */
export function pipRect(corner, w, h) {
  if (!CORNERS.includes(corner)) throw new RangeError('unknown corner');
  const pw = even(w * 0.26);
  const ph = even((pw * h) / w);
  const mx = even((w * 32) / 1920);
  const top = even((h * 310) / 1080);
  const bottom = even((h * 170) / 1080);
  const x = corner === 'tl' || corner === 'bl' ? mx : even(w - mx - pw);
  const y = corner === 'tl' || corner === 'tr' ? top : even(h - bottom - ph);
  return { x, y, w: pw, h: ph };
}

export const nv12Size = (w, h) => (w * h * 3) / 2;

/** Copies the whole NV12 picture `src` (sw x sh) into `dst` (dw x dh) with its left top corner at x, y (all even). */
export function copyNv12(dst, dw, dh, src, sw, sh, x, y) {
  for (const v of [dw, dh, sw, sh, x, y]) if (!Number.isInteger(v) || v < 0 || v % 2 !== 0) throw new RangeError('nv12: even whole numbers only');
  if (x + sw > dw || y + sh > dh) throw new RangeError('nv12: the picture would leave the frame');
  if (dst.length !== nv12Size(dw, dh) || src.length !== nv12Size(sw, sh)) throw new RangeError('nv12: wrong buffer size');
  for (let r = 0; r < sh; r++) dst.set(src.subarray(r * sw, (r + 1) * sw), (y + r) * dw + x);
  const du = dw * dh;
  const su = sw * sh;
  for (let r = 0; r < sh / 2; r++) dst.set(src.subarray(su + r * sw, su + (r + 1) * sw), du + (y / 2 + r) * dw + x);
}

export function blackNv12(w, h) {
  const b = Buffer.alloc(nv12Size(w, h), 128);
  b.fill(16, 0, w * h);
  return b;
}

/**
 * Whole frames from a byte stream, in a ring of buffers: `latest` is the newest whole frame, and a whole frame is written
 * again only after `buffers - 1` newer ones were started. A half frame at the end of a feeder is simply never shown.
 */
export class FrameReader {
  constructor(size, buffers = 2) {
    if (!Number.isInteger(size) || size <= 0 || !Number.isInteger(buffers) || buffers < 2) throw new RangeError('frame size');
    this.size = size;
    this.ring = Array.from({ length: buffers }, () => Buffer.alloc(size));
    this.next = 0;
    this.fill = this.ring[0];
    this.at = 0;
    this.latest = null;
    this.frames = 0;
  }
  /** Returns the number of frames completed by this chunk; each is handed to `onFrame`. */
  push(chunk, onFrame) {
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
        this.fill = this.ring[this.next];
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
  constructor() {
    this.q = [];
    this.primed = false;
    this.empty = 0;
    this.deep = 0;
    this.skipped = 0;
  }
  push(frame) {
    if (this.q.length === MAIN_QUEUE) {
      this.q.shift();
      this.skipped++;
    }
    this.q.push(frame);
  }
  take() {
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
  /** Keeps only the newest `n` (a swap: the new main feeder has been running unshown). */
  keep(n) {
    while (this.q.length > n) this.q.shift();
  }
}

/**
 * Whether the small picture is shown (design section 3, rules 2 to 4). Times in ms, given by the caller.
 * `frame` for each small frame, `down` when its feeder ends, `update` once a tick.
 */
export class SmallGate {
  constructor() {
    this.shown = false;
    this.lastFrame = null;
    this.steadySince = null;
    this.losses = [];
    this.guarded = false;
  }
  frame(t) {
    if (this.lastFrame === null || t - this.lastFrame > SMALL_STALL_MS) this.steadySince = t;
    this.lastFrame = t;
  }
  lose(t) {
    if (!this.shown) return null;
    this.shown = false;
    this.losses = [...this.losses.filter((x) => t - x < GUARD_WINDOW_MS), t];
    if (this.losses.length >= GUARD_LOSSES) this.guarded = true;
    return 'lost';
  }
  down(t) {
    const e = this.lose(t);
    this.lastFrame = null;
    this.steadySince = null;
    return e;
  }
  need(t) {
    if (this.guarded && t - this.losses.at(-1) >= GUARD_WINDOW_MS) this.guarded = false;
    return this.guarded ? GUARD_STEADY_MS : SMALL_STEADY_MS;
  }
  /** Returns 'lost', 'shown' or null. */
  update(t) {
    if (this.lastFrame === null) return null;
    if (t - this.lastFrame > SMALL_STALL_MS) {
      this.steadySince = null;
      return this.lose(t);
    }
    if (!this.shown && this.steadySince !== null && t - this.steadySince >= this.need(t)) {
      this.shown = true;
      return 'shown';
    }
    return null;
  }
  /** After a swap: the new small feeder already delivers, no wait. */
  force(t) {
    this.shown = true;
    this.lastFrame = t;
    this.steadySince = t;
  }
}

/* ------------------------------------------------------------------ argument lists */

/**
 * One input, plain NV12 limited BT.709 at w x h. `decode`:
 *   'qsv'      graphics-chip decode and VPP conversion (the design's feeder);
 *   'system'   graphics-chip decode into system memory, no VPP session; the software scale does nothing when the source is
 *              already w x h limited range (less memory);
 *   'software' no graphics chip at all (design "Risks": feeder B decodes in software; much less memory, more processor).
 */
export function feederArgs({ url, w, h, decode = 'qsv' }) {
  const hw = ['-init_hw_device', 'qsv=hw', '-filter_hw_device', 'hw'];
  const dec = {
    qsv: [...hw, '-hwaccel', 'qsv', '-hwaccel_device', 'hw', '-hwaccel_output_format', 'qsv', '-c:v', 'h264_qsv', '-async_depth', '1'],
    system: [...hw, '-c:v', 'h264_qsv', '-async_depth', '1'],
    software: ['-threads', '1'],
  }[decode];
  // vpp_qsv, not scale_qsv: scale_qsv leaves a full-range picture full range (checked on the pinned build)
  const vf = decode === 'qsv'
    ? `vpp_qsv=w=${w}:h=${h}:format=nv12:out_range=tv:out_color_matrix=bt709:out_color_primaries=bt709:out_color_transfer=bt709,hwdownload,format=nv12`
    : `scale=${w}:${h}:out_range=tv:out_color_matrix=bt709,format=nv12`;
  return ['-hide_banner', '-loglevel', 'error', '-nostdin', ...dec,
    // the software decoder must not show the broken frames before its first key frame
    '-fflags', 'nobuffer', '-flags', decode === 'software' ? '+low_delay-output_corrupt' : 'low_delay', '-probesize', '32768', '-analyzeduration', '0',
    '-rtsp_transport', 'tcp', '-timeout', '5000000', '-i', url, '-map', '0:v:0',
    ...(decode === 'qsv' ? [] : ['-filter_threads', '1']), '-vf', vf,
    '-fps_mode', 'passthrough', '-f', 'rawvideo', '-pix_fmt', 'nv12', '-flush_packets', '1', 'pipe:1'];
}

export function encoderArgs({ url, w, h, fps }) {
  return ['-hide_banner', '-loglevel', 'warning', '-nostats',
    '-f', 'rawvideo', '-pixel_format', 'nv12', '-video_size', `${w}x${h}`, '-framerate', String(fps), '-i', 'pipe:0',
    '-vf', 'setparams=range=tv:colorspace=bt709:color_primaries=bt709:color_trc=bt709',
    '-an', '-c:v', 'h264_qsv', '-b:v', '5M', '-maxrate', '5M', '-g', String(fps), '-bf', '0', '-async_depth', '1',
    '-f', 'rtsp', '-rtsp_transport', 'tcp', url];
}

/* ------------------------------------------------------------------ the clock */

function run(o) {
  const W = o.size === 720 ? 1280 : 1920;
  const H = o.size === 720 ? 720 : 1080;
  const { w: SW, h: SH } = pipRect('br', W, H);
  const period = 1000 / o.fps;
  const url = (p) => `${o.base}/${p}`;
  const mask = (s) => s.replace(/(rtsp:\/\/[^:/\s]+:)[^@\s]+@/g, '$1***@');
  const emit = (ev, extra = {}) => process.stdout.write(`${JSON.stringify({ ev, at: Math.round(epoch()), ...extra })}\n`);

  const gate = new SmallGate();
  let corner = o.corner;
  let hidden = false;
  let stopping = false;
  const live = new Set();
  const black = blackNv12(W, H);
  let mainPicture = null;
  let mainCount = 0;
  let mainLastAt = 0;
  let smallCount = 0;
  let smallLastAt = 0;

  const feeders = { main: null, small: null };
  let paths = { main: o.main, small: o.small };
  let swap = null;
  let swapMs = null;

  let enc = null;
  let pool = [];
  let encoderLaunches = 0;
  let encRetryAt = 0;
  let encFailures = 0;
  let t0 = null;
  let slot = 0;
  let written = 0;
  let repeatedMain = 0;
  let lateMain = 0;
  let skippedBefore = 0;
  let smallFails = 0;
  let late = 0;
  let givenUp = 0;
  const startedAt = epoch();

  function child(args, stdio, what) {
    const c = spawn(o.ffmpeg, args, { stdio, windowsHide: true });
    live.add(c);
    c.gone = false;
    const end = () => { c.gone = true; live.delete(c); };
    c.once('exit', end);
    c.once('error', end);
    c.stderr?.on('data', (d) => process.stderr.write(`[${what}] ${mask(d.toString())}`));
    return c;
  }
  const kill = (f) => {
    if (f?.child && !f.child.gone) f.child.kill('SIGKILL');
  };

  /** role: 'main' or 'small' (fixes the size). The role of a feeder never changes. */
  function startFeeder(role, path) {
    const [w, h] = role === 'main' ? [W, H] : [SW, SH];
    const f = { role, path, reader: new FrameReader(nv12Size(w, h), role === 'main' ? MAIN_BUFFERS : 2), queue: role === 'main' ? new MainQueue() : null, startedAt: epoch(), lastAt: 0, dead: false, child: null, retryAt: 0 };
    let decode = 'qsv';
    if (o.feeders === 'lean' && role === 'small' && path === o.small) decode = 'software';
    if (o.feeders === 'lean' && role === 'main' && path === o.main && W === 1920) decode = 'system';
    f.child = child(feederArgs({ url: url(path), w, h, decode }), ['ignore', 'pipe', 'pipe'], `feeder ${role} ${path}`);
    f.child.stdout.on('data', (d) => {
      const first = f.reader.frames === 0;
      if (!f.reader.push(d, f.queue ? (frame) => f.queue.push(frame) : undefined)) return;
      f.lastAt = epoch();
      if (feeders[f.role] !== f) return;
      if (f.role === 'main') {
        mainCount++;
        mainLastAt = f.lastAt;
      } else {
        smallFails = 0;
        if (first) emit('small_first_frame', { startedAt: Math.round(f.startedAt) });
        smallCount++;
        smallLastAt = f.lastAt;
        gate.frame(f.lastAt);
      }
    });
    const down = () => {
      if (f.dead) return;
      f.dead = true;
      f.retryAt = epoch() + (f.role === 'small' && smallFails++ < SMALL_QUICK_RETRIES ? SMALL_RETRY_MS : FEEDER_RETRY_MS);
      if (stopping || feeders[f.role] !== f) return;
      if (f.role === 'small' && gate.down(epoch())) emit('small_lost', { why: 'feeder ended', lastFrameAt: Math.round(smallLastAt) });
      if (f.role === 'main') emit('main_feeder_ended');
    };
    f.child.once('exit', down);
    f.child.once('error', down);
    return f;
  }

  function startEncoder() {
    const size = nv12Size(W, H);
    const mine = Array.from({ length: OUT_BUFFERS }, () => Buffer.alloc(size));
    pool = mine;
    const c = child(encoderArgs({ url: url(o.out), w: W, h: H, fps: o.fps }), ['pipe', 'ignore', 'pipe'], 'encoder');
    c.stdin.on('error', () => {});
    c.mine = mine;
    let ended = false;
    const retry = (code) => {
      if (ended || stopping) return;
      ended = true;
      encFailures++;
      encRetryAt = epoch() + Math.min(30_000, 2000 * encFailures);
      emit('encoder_ended', { code: typeof code === 'number' ? code : null });
    };
    c.once('exit', retry);
    c.once('error', retry);
    enc = c;
    encoderLaunches++;
  }

  /** One finished frame to the encoder; false when no output buffer is free (its pipe is stalled). */
  function writeFrame() {
    if (!enc || enc.gone || !enc.stdin.writable) return false;
    const mine = enc.mine;
    const buf = mine.pop();
    if (!buf) return false;
    // one queued main frame for each frame written
    const next = feeders.main.queue.take();
    if (next) mainPicture = next;
    else if (mainPicture) {
      repeatedMain++;
      // for information: `late` is a main frame overdue by more than half a period
      if (epoch() - mainLastAt > 1.5 * period) lateMain++;
    }
    buf.set(mainPicture ?? black);
    const small = feeders.small?.reader.latest;
    if (gate.shown && !hidden && small) {
      const r = pipRect(corner, W, H);
      copyNv12(buf, W, H, small, SW, SH, r.x, r.y);
    }
    enc.stdin.write(buf, () => mine.push(buf));
    return true;
  }

  function superviseFeeder(role, t) {
    const f = feeders[role];
    if (f.dead) {
      if (t >= f.retryAt) feeders[role] = startFeeder(role, paths[role]);
    } else if (t - Math.max(f.startedAt, f.lastAt) > FEEDER_DEAD_MS) {
      emit('feeder_silent', { role });
      kill(f);
    }
  }

  function superviseSwap(t) {
    if (!swap) return;
    if (swap.main.reader.latest && swap.small.reader.latest) {
      const old = [feeders.main, feeders.small];
      skippedBefore += feeders.main.queue.skipped;
      swap.main.queue.keep(2);
      feeders.main = swap.main;
      feeders.small = swap.small;
      paths = { main: swap.main.path, small: swap.small.path };
      mainCount++;
      mainLastAt = t;
      smallLastAt = swap.small.lastAt;
      gate.force(t);
      swapMs = Math.round(t - swap.at);
      swap = null;
      for (const f of old) kill(f);
      emit('swapped', { ms: swapMs, main: paths.main, small: paths.small });
    } else if (t - swap.at > SWAP_GIVE_UP_MS) {
      kill(swap.main);
      kill(swap.small);
      swap = null;
      emit('swap_given_up');
    }
  }

  function tick() {
    if (stopping) return;
    const t = epoch();
    superviseFeeder('main', t);
    superviseFeeder('small', t);
    superviseSwap(t);
    const g = gate.update(t);
    if (g === 'lost') emit('small_lost', { why: 'no frame', lastFrameAt: Math.round(smallLastAt) });
    else if (g === 'shown') emit('small_shown');
    if ((!enc || enc.gone) && t >= encRetryAt && (mainCount >= 2 || t - startedAt > 5000)) startEncoder();
    if (t0 === null && enc) t0 = t;
    if (t0 !== null) {
      const due = Math.floor((t - t0) / period) + 1;
      if (due > slot) {
        slot = due;
      }
      // a slot that could not be written is written as soon as a buffer is free, so the frame count keeps to the wall clock
      while (written < due && writeFrame()) written++;
      if (written < due) late++;
      if (due - written > MAX_OWED) {
        givenUp += due - written - MAX_OWED;
        written = due - MAX_OWED;
      }
    }
    const next = t0 === null ? period : Math.max(1, t0 + slot * period - epoch());
    setTimeout(tick, next);
  }

  function status() {
    emit('status', {
      written, repeatedMain, lateMain, skippedMain: skippedBefore + feeders.main.queue.skipped, late, givenUp, mainFrames: mainCount, smallFrames: smallCount, corner, hidden, smallShown: gate.shown,
      encoderLaunches, fps: o.fps, swapMs, paths,
      rssMB: Math.round(process.memoryUsage().rss / 1048576),
      pids: {
        pump: process.pid,
        feederMain: feeders.main.dead ? null : feeders.main.child.pid,
        feederSmall: feeders.small.dead ? null : feeders.small.child.pid,
        encoder: enc && !enc.gone ? enc.pid : null,
        all: [...live].map((c) => c.pid),
      },
    });
  }

  function command(line) {
    const [cmd, arg] = line.trim().split(/\s+/);
    if (cmd === 'corner' && CORNERS.includes(arg)) corner = arg;
    else if (cmd === 'hide') hidden = true;
    else if (cmd === 'show') hidden = false;
    else if (cmd === 'swap') {
      if (!swap) swap = { at: epoch(), main: startFeeder('main', paths.small), small: startFeeder('small', paths.main) };
    } else if (cmd === 'status') status();
    else if (cmd === 'quit') return quit();
    else return emit('bad_command');
    emit('ack', { cmd: line.trim() });
  }

  function quit() {
    if (stopping) return;
    stopping = true;
    for (const c of live) c.kill('SIGKILL');
    setTimeout(() => process.exit(0), 300);
  }

  process.on('exit', () => {
    for (const c of live) c.kill('SIGKILL');
  });
  process.stdout.on('error', quit);
  let buf = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (d) => {
    buf += d;
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      command(buf.slice(0, i));
      buf = buf.slice(i + 1);
    }
  });
  process.stdin.on('end', quit);
  process.stdin.on('error', quit);

  feeders.main = startFeeder('main', paths.main);
  feeders.small = startFeeder('small', paths.small);
  setInterval(status, 500);
  tick();
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const a = {};
  const argv = process.argv.slice(2);
  for (let i = 0; i + 1 < argv.length; i += 2) a[argv[i].replace(/^--/, '')] = argv[i + 1];
  const base = process.env.PIP_RTSP_BASE;
  const corner = a.corner ?? 'br';
  const size = Number(a['out-size'] ?? 1080);
  const fps = Number(a.fps ?? 25);
  const feeders = a.feeders ?? 'lean';
  const pathOk = (p) => /^[A-Za-z0-9_-]+$/.test(p ?? 'x');
  if (!a.ffmpeg || !base || !/^rtsp:\/\/[^@/]+@127\.0\.0\.1:\d+$/.test(base) || !pathOk(a.main) || !pathOk(a.small) || !pathOk(a.out) || !['lean', 'qsv'].includes(feeders) || !CORNERS.includes(corner) || (size !== 1080 && size !== 720) || (fps !== 25 && fps !== 30)) {
    console.error('usage: PIP_RTSP_BASE=rtsp://box:<pass>@127.0.0.1:<port> node pip-pump-proto.mjs --ffmpeg <exe> [--main p] [--small p] [--out p] [--out-size 1080|720] [--fps 25|30] [--corner br]');
    process.exit(2);
  }
  run({ ffmpeg: a.ffmpeg, base, main: a.main ?? 'surau-cam', small: a.small ?? 'surau-cam2', out: a.out ?? 'surau-pip', size, fps, corner, feeders });
}
