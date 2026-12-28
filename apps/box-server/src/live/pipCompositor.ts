import { spawn } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import type { PipCorner } from '@surau/core';
import { childEnv } from './childEnv.ts';
import { URL_LOGIN_RE, rtspUrl } from './mixer.ts';
import type { SpawnFn } from './mixer.ts';
import { CORNERS, SMALL_BACK_STABLE_MS, SMALL_STALL_MS } from './pipFrame.ts';
import type { X264Preset } from './pipPump.ts';
import type { YtWant } from './ytLayout.ts';

export { SMALL_BACK_STABLE_MS, SMALL_STALL_MS };
export { encoderArgs, feederArgs } from './pipPump.ts';

/**
 * The Box's side of the two-picture chain: starts the frame clock (`pipPump.ts`, a process of its own), supervises it and
 * sends it commands. The clock owns the two feeders and the encoder, so corner, hide, show, swap and the small picture's
 * loss and return never start or end the encoder or the join.
 */

/** `surau-cam2` is where the small picture is pulled to; `surau-pip` is the finished picture the join reads. */
export const PIP_PATHS = { small: 'surau-cam2', out: 'surau-pip' } as const;
/** The two pictures in one, with the sound of the live: read by the YouTube relay only, never by a TV. */
export const YT_PIP_PATH = 'surau-pip-yt';

/** What YouTube shows of the two pictures now, the same as the TVs. */
export interface YtShown {
  /** The kinds are those of the picture that is large now and of the one that is small now. */
  view: YtWant;
  smallPath: string;
  /** The picture of the small path is the large one. */
  swapped: boolean;
  /** The small one is hidden: the large one fills the frame. */
  alone: boolean;
  /** The paths that carry a 16:9 wall camera now. */
  wide: readonly string[];
}

export interface PipLayout {
  mainPath: string;
  smallPath: string | null;
  corner: PipCorner;
  out: { w: number; h: number };
  fps?: 25 | 30;
  /** `lean` (default) keeps memory down in the starting layout; `qsv` decodes both pictures on the graphics chip. */
  feeders?: 'lean' | 'qsv';
  /** The person model file: the main picture is cropped to the preacher (a camera main picture only). */
  framingModel?: string;
  /** Where the finished picture goes (default `surau-pip`). */
  outPath?: string;
  /** The picture for YouTube: laid out as the TVs, encoded by x264, with the sound of the main path. */
  yt?: { shown: YtShown; preset: X264Preset };
}

export type PipState = 'off' | 'two' | 'mainOnly' | 'retrying' | 'failed';

export interface PipStatus {
  state: PipState;
  smallLost: boolean;
  /** Starts of the frame clock process. */
  launches: number;
  /** The longest gap between two finished frames since the clock started, as the clock measured it. */
  lastGapMs: number | null;
  /** Starts of the encoder: 1 for a whole live unless it failed. */
  encoderLaunches: number;
  fps: number | null;
  repeatedMain: number;
  swapMs: number | null;
  /** What the crop of the main picture is doing, as the clock last said it; null while it does not crop. */
  framing: PipFramingStatus | null;
  /** With sound: main frames that wait for the encoder (25 is one second behind). Absent on a chain without sound. */
  owed?: number;
  /** With sound: finished frames of the last seconds against the clock (1 keeps up); null while it is too early to say. */
  speed?: number | null;
  /** For YouTube: how many layout changes needed a new main feeder; each started the encoder again. */
  newMains?: number;
}

export interface PipFramingStatus {
  mode: string;
  zoom: number;
  fill: number | null;
  underfilled: boolean;
  detector: string;
}

export interface PipCompositorOptions {
  ffmpegPath: string;
  rtspPort?: number;
  rtspUser?: string;
  rtspPass?: string;
  /** One line of log, already redacted. */
  log: (line: string) => void;
  /** Is the small source publishing and ready to be read? Asked while the small picture is lost. */
  smallReady: () => Promise<boolean>;
  /** The chain failed for good (ten failures in five minutes): the owner steps the live down to one picture. */
  onFailed?: () => void;
  spawn?: SpawnFn;
  now?: () => number;
  /** The entry file of the frame clock and the program that runs it (the Node the Box runs on). */
  pumpEntry?: string;
  nodePath?: string;
  readyPollMs?: number;
  backoffBaseMs?: number;
  backoffMaxMs?: number;
  maxFailures?: number;
  stableMs?: number;
  killAfterMs?: number;
}

const PATH_RE = /^[A-Za-z0-9_-]{1,64}$/;
/** Keeps the frame clock's own memory down (its buffers are the bulk of it). */
const PUMP_NODE_FLAGS = ['--max-semi-space-size=1', '--max-old-space-size=48'];
const MAX_LINE = 64 * 1024;
/** Frame clock events that go to the live log (and the `framing_` ones); `status` and `ack` come too often and say nothing new. */
const LOGGED_EVENTS = new Set(['swapped', 'swap_given_up', 'small_lost', 'small_shown', 'small_feeder_ended', 'main_feeder_ended', 'feeder_silent', 'encoder_ended', 'failed', 'crop_set', 'layout_set', 'column_set', 'column_failed']);
/** The speed of a chain with sound is measured over this long. */
const SPEED_WINDOW_MS = 6000;
/** The same event name is logged at most once per this long. */
const EVENT_LOG_GAP_MS = 5000;
/** A field with one of these words in its name is never logged. */
const SECRET_KEY_RE = /pass|user|login|secret|token|key|auth|url|addr/i;

function framingOf(v: unknown): PipFramingStatus | null {
  if (typeof v !== 'object' || v === null) return null;
  const f = v as Record<string, unknown>;
  if (typeof f.mode !== 'string' || typeof f.zoom !== 'number' || typeof f.underfilled !== 'boolean' || typeof f.detector !== 'string') return null;
  return { mode: f.mode, zoom: f.zoom, fill: typeof f.fill === 'number' ? f.fill : null, underfilled: f.underfilled, detector: f.detector };
}

function evenSize(v: number): boolean {
  return Number.isInteger(v) && v >= 2 && v <= 7680 && v % 2 === 0;
}

function checkShown(s: YtShown): void {
  if (!CORNERS.includes(s.view.corner)) throw new RangeError('pip: unknown corner');
  if (![s.smallPath, ...s.wide].every((p) => PATH_RE.test(p))) throw new RangeError('pip: bad path');
}

interface Wanted {
  mainPath: string;
  smallPath: string | null;
  corner: PipCorner;
  hidden: boolean;
  out: { w: number; h: number };
  fps: 25 | 30;
  feeders: 'lean' | 'qsv';
  framingModel: string | null;
  outPath: string;
  /** The picture for YouTube; its small path and `alone` are kept in `smallPath` and `hidden` too. */
  yt: { shown: YtShown; preset: X264Preset; column: string | null } | null;
}

export class PipCompositor {
  private readonly o: PipCompositorOptions;
  private readonly now: () => number;
  private wanted: Wanted | null = null;
  private child: ChildProcess | null = null;
  private state: PipState = 'off';
  private launches = 0;
  private startedAt = 0;
  private failures: number[] = [];
  private restartTimer: ReturnType<typeof setTimeout> | null = null;
  private pollTimer: ReturnType<typeof setTimeout> | null = null;
  private polling = false;
  private stopping: Promise<void> | null = null;
  private shown = false;
  private lost = false;
  private encoderLaunches = 0;
  private fps: number | null = null;
  private repeatedMain = 0;
  private swapMs: number | null = null;
  private gapMs: number | null = null;
  private owed = 0;
  private newMains = 0;
  private written: Array<{ at: number; n: number }> = [];
  private framing: PipFramingStatus | null = null;
  private outBuf = '';
  private eventSeen = new Map<string, number>();
  private eventLeftOut = new Map<string, number>();

  constructor(o: PipCompositorOptions) {
    this.o = o;
    this.now = o.now ?? Date.now;
  }

  /** Starts the chain for a live. The encoder starts once and stays until `stop`. Throws RangeError on a bad layout. */
  start(layout: PipLayout): void {
    if (this.wanted !== null) {
      this.o.log('pip: start ignored, the chain is already on');
      return;
    }
    if (!PATH_RE.test(layout.mainPath) || (layout.smallPath !== null && !PATH_RE.test(layout.smallPath)) || (layout.outPath !== undefined && !PATH_RE.test(layout.outPath))) throw new RangeError('pip: bad path');
    if (!CORNERS.includes(layout.corner)) throw new RangeError('pip: unknown corner');
    if (!evenSize(layout.out.w) || !evenSize(layout.out.h)) throw new RangeError('pip: bad output size');
    if (layout.framingModel !== undefined && (layout.framingModel.length === 0 || layout.framingModel.length > 1024 || layout.framingModel.includes('\0'))) throw new RangeError('pip: bad framing model');
    if (layout.yt !== undefined) checkShown(layout.yt.shown);
    this.wanted = {
      mainPath: layout.mainPath,
      smallPath: layout.smallPath,
      corner: layout.corner,
      hidden: layout.yt?.shown.alone === true,
      out: { ...layout.out },
      fps: layout.fps ?? 25,
      feeders: layout.feeders ?? 'lean',
      framingModel: layout.framingModel ?? null,
      outPath: layout.outPath ?? PIP_PATHS.out,
      yt: layout.yt === undefined ? null : { ...layout.yt, column: null },
    };
    this.failures = [];
    this.stopping = null;
    this.launch();
  }

  setCorner(corner: PipCorner): void {
    if (!CORNERS.includes(corner)) throw new RangeError('pip: unknown corner');
    if (this.wanted) this.wanted.corner = corner;
    this.send(`corner ${corner}`);
  }

  /** The cut: hidden by the admin. Not a loss, so it raises no warning. */
  hideSmall(): void {
    if (this.wanted) this.wanted.hidden = true;
    this.send('hide');
  }

  showSmall(): void {
    if (this.wanted) this.wanted.hidden = false;
    this.send('show');
  }

  /** Main and small change places. Takes effect when the clock reports `swapped` (the status shows `swapMs`). */
  swap(): void {
    this.send('swap');
  }

  /**
   * The picture for YouTube: what the TVs show now. Only what changed is sent, in one write and in this order: the clock
   * reads the kinds of `layout` as those after the swap, and starts each feeder once. Kept, so a restarted clock shows the same.
   */
  setView(s: YtShown): void {
    checkShown(s);
    const w = this.wanted;
    if (w === null || w.yt === null) return;
    const was = w.yt.shown;
    const lines: string[] = [];
    if (s.swapped !== was.swapped) lines.push('swap');
    if (s.wide.join() !== was.wide.join()) lines.push(`wide ${s.wide.join()}`.trim());
    if (JSON.stringify(s.view) !== JSON.stringify(was.view)) lines.push(`layout ${JSON.stringify(s.view)}`);
    if (s.smallPath !== was.smallPath) {
      lines.push(`small ${s.smallPath}`);
      this.stopPoll();
    }
    if (s.alone !== was.alone) lines.push(s.alone ? 'hide' : 'show');
    w.yt.shown = s;
    w.corner = s.view.corner;
    w.smallPath = s.smallPath;
    w.hidden = s.alone;
    if (lines.length > 0) this.send(lines.join('\n'));
  }

  /** The picture for YouTube: the file of the column beside the pictures; null: the plain one. */
  setColumn(file: string | null): void {
    if (this.wanted?.yt == null || (file !== null && /[\r\n\0]/.test(file))) return;
    this.wanted.yt.column = file;
    this.send(file === null ? 'column' : `column ${file}`);
  }

  /**
   * The main camera changed while the chain crops it: the clock drops the crop of the old picture size and reads the new one.
   * Nothing is sent when the chain does not crop.
   */
  reframe(): void {
    if (this.wanted?.framingModel != null) this.send('reframe');
  }

  /** A path: pull the small picture from it. `null`: no small picture, feeder B stops. Neither touches the encoder. */
  setSmall(path: string | null): void {
    if (path !== null && !PATH_RE.test(path)) throw new RangeError('pip: bad path');
    if (this.wanted) this.wanted.smallPath = path;
    this.stopPoll();
    if (path === null) {
      this.shown = false;
      this.lost = false;
    }
    this.send(path === null ? 'small off' : `small ${path}`);
  }

  status(): PipStatus {
    const w = this.wanted;
    return {
      state: this.state === 'off' || this.state === 'failed' || this.state === 'retrying' ? this.state : this.shown && w && !w.hidden && w.smallPath !== null ? 'two' : 'mainOnly',
      smallLost: this.lost && !!w && !w.hidden && w.smallPath !== null,
      launches: this.launches,
      lastGapMs: this.gapMs,
      encoderLaunches: this.encoderLaunches,
      fps: this.fps,
      repeatedMain: this.repeatedMain,
      swapMs: this.swapMs,
      framing: this.framing,
      ...(w?.yt ? { owed: this.owed, speed: this.speed(w.fps), newMains: this.newMains } : {}),
    };
  }

  private speed(fps: number): number | null {
    const a = this.written[0];
    const b = this.written.at(-1);
    return a === undefined || b === undefined || b.at - a.at < SPEED_WINDOW_MS * 0.8 ? null : ((b.n - a.n) * 1000) / fps / (b.at - a.at);
  }

  /** Asks the clock to quit, ends it after the limit, and cancels every timer. Safe to call twice. */
  stop(): Promise<void> {
    if (this.stopping) return this.stopping;
    if (this.wanted === null && this.child === null) return Promise.resolve();
    this.wanted = null;
    this.state = 'off';
    this.clearTimers();
    const child = this.child;
    this.child = null;
    this.stopping = new Promise<void>((resolve) => {
      if (child === null) return resolve();
      let done = false;
      const finish = (): void => {
        if (done) return;
        done = true;
        clearTimeout(kill);
        clearTimeout(give);
        resolve();
      };
      child.once('exit', finish);
      child.once('error', finish);
      const limit = this.o.killAfterMs ?? 3000;
      const kill = setTimeout(() => {
        try {
          child.kill('SIGKILL');
        } catch {
          /* already gone */
        }
      }, limit);
      const give = setTimeout(finish, limit + 1000);
      try {
        child.stdin?.write('quit\n');
      } catch {
        /* the pipe is gone; the kill timer ends it */
      }
    }).then(() => {
      this.shown = false;
      this.lost = false;
    });
    return this.stopping;
  }

  /* ---------------------------------------------------------------- the process */

  private launch(): void {
    const w = this.wanted;
    if (w === null) return;
    this.restartTimer = null;
    const entry = this.o.pumpEntry ?? fileURLToPath(new URL('./pipPump.ts', import.meta.url));
    const args = [
      ...PUMP_NODE_FLAGS, entry,
      '--ffmpeg', this.o.ffmpegPath,
      '--main', w.mainPath,
      ...(w.smallPath === null ? [] : ['--small', w.smallPath]),
      '--out', w.outPath,
      '--width', String(w.out.w),
      '--height', String(w.out.h),
      '--fps', String(w.fps),
      '--corner', w.corner,
      '--feeders', w.feeders,
      ...(w.framingModel === null ? [] : ['--framing-model', w.framingModel]),
      ...(w.yt === null ? [] : [
        '--sound', 'main',
        '--layout', JSON.stringify(w.yt.shown.view),
        '--preset', w.yt.preset,
        ...(w.yt.shown.wide.length === 0 ? [] : ['--wide', w.yt.shown.wide.join()]),
        ...(w.yt.shown.swapped ? ['--swapped', 'yes'] : []),
      ]),
    ];
    // the login of the Box (loopback) goes in the environment, never in an argument
    const base = rtspUrl({ rtspPort: this.o.rtspPort, rtspUser: this.o.rtspUser, rtspPass: this.o.rtspPass }, 'x').replace(/\/x$/, '');
    let child: ChildProcess;
    try {
      child = (this.o.spawn ?? spawn)(this.o.nodePath ?? process.execPath, args, {
        stdio: ['pipe', 'pipe', 'pipe'],
        windowsHide: true,
        env: { ...childEnv(), PIP_RTSP_BASE: base },
      });
    } catch (e) {
      this.o.log(`pip: could not start the frame clock (${(e as Error).message})`);
      this.afterExit();
      return;
    }
    this.child = child;
    this.launches++;
    this.startedAt = this.now();
    this.state = 'mainOnly';
    this.shown = false;
    this.lost = false;
    this.outBuf = '';
    this.framing = null;
    this.owed = 0;
    this.written = [];
    child.stdin?.on?.('error', () => {});
    child.stdout?.on('data', (d: Buffer) => this.onOutput(d));
    child.stderr?.on('data', (d: Buffer) => {
      for (const l of d.toString('utf8').split(/\r?\n/)) if (l.trim() !== '') this.o.log(`pip: ${l.replace(URL_LOGIN_RE, '$1***@')}`);
    });
    let ended = false;
    const end = (): void => {
      if (ended) return;
      ended = true;
      if (this.child !== child) return;
      this.child = null;
      this.stopPoll();
      this.afterExit();
    };
    child.once('exit', end);
    child.once('error', end);
    if (w.hidden) this.send('hide');
    if (w.yt !== null && w.yt.column !== null) this.send(`column ${w.yt.column}`);
  }

  /** An unplanned end of the clock: back off and start again with the layout as it is now, or give up after too many. */
  private afterExit(): void {
    if (this.wanted === null) return;
    const t = this.now();
    if (this.startedAt > 0 && t - this.startedAt >= (this.o.stableMs ?? 60_000)) this.failures = [];
    this.failures = [...this.failures.filter((x) => t - x <= 300_000), t];
    this.shown = false;
    if (this.failures.length >= (this.o.maxFailures ?? 10)) {
      this.state = 'failed';
      this.o.log('pip: the frame clock failed too often, two pictures are off');
      try {
        this.o.onFailed?.();
      } catch {
        /* the owner's step-down must not break the supervisor */
      }
      return;
    }
    this.state = 'retrying';
    const wait = Math.min(this.o.backoffMaxMs ?? 30_000, (this.o.backoffBaseMs ?? 2000) * 2 ** (this.failures.length - 1));
    this.restartTimer = setTimeout(() => this.launch(), wait);
  }

  private send(line: string): void {
    const w = this.child?.stdin;
    if (!w || w.destroyed || !w.writable) return;
    try {
      w.write(`${line}\n`);
    } catch {
      /* the exit event follows */
    }
  }

  private onOutput(d: Buffer): void {
    this.outBuf += d.toString('utf8');
    let i: number;
    while ((i = this.outBuf.indexOf('\n')) >= 0) {
      const line = this.outBuf.slice(0, i);
      this.outBuf = this.outBuf.slice(i + 1);
      this.onLine(line);
    }
    if (this.outBuf.length > MAX_LINE) this.outBuf = '';
  }

  private onLine(line: string): void {
    let e: Record<string, unknown>;
    try {
      const v: unknown = JSON.parse(line);
      if (typeof v !== 'object' || v === null) return;
      e = v as Record<string, unknown>;
    } catch {
      return;
    }
    this.logEvent(e);
    switch (e.ev) {
      case 'small_shown':
        this.shown = true;
        this.lost = false;
        this.stopPoll();
        break;
      case 'small_lost':
      case 'small_feeder_ended':
        this.shown = false;
        this.lost = true;
        this.startPoll();
        break;
      case 'swapped':
        if (this.wanted && typeof e.main === 'string' && typeof e.small === 'string') {
          this.wanted.mainPath = e.main;
          this.wanted.smallPath = e.small;
        }
        if (typeof e.ms === 'number') this.swapMs = e.ms;
        break;
      case 'layout_set':
        if (e.newMain === true) this.newMains++;
        break;
      case 'feeder_qsv_fallback':
        // given once by the frame clock: its graphics-chip filters gave no frame, the pictures are made without them
        this.o.log('pip: the graphics-chip filters gave no picture on this machine, the feeders now work without them');
        break;
      case 'status':
        if (typeof e.encoderLaunches === 'number') this.encoderLaunches = e.encoderLaunches;
        if (typeof e.fps === 'number') this.fps = e.fps;
        if (typeof e.repeatedMain === 'number') this.repeatedMain = e.repeatedMain;
        if (typeof e.maxGapMs === 'number') this.gapMs = e.maxGapMs;
        if (typeof e.swapMs === 'number') this.swapMs = e.swapMs;
        if (typeof e.owed === 'number') this.owed = e.owed;
        if (this.wanted?.yt && typeof e.written === 'number' && typeof e.at === 'number') {
          const at = e.at;
          this.written = [...this.written.filter((x) => at - x.at <= SPEED_WINDOW_MS), { at, n: e.written }];
        }
        this.framing = framingOf(e.framing);
        break;
      default:
        break;
    }
  }

  /** One state event of the frame clock as `pip: event <name> k=v ...`, once per name per 5 s (the live log shows what the clock did). */
  private logEvent(e: Record<string, unknown>): void {
    const name = e.ev;
    if (typeof name !== 'string' || !/^[a-z_]{1,40}$/.test(name)) return;
    if (!LOGGED_EVENTS.has(name) && !name.startsWith('framing_')) return;
    const at = this.now();
    const last = this.eventSeen.get(name);
    if (last !== undefined && at - last < EVENT_LOG_GAP_MS) {
      this.eventLeftOut.set(name, (this.eventLeftOut.get(name) ?? 0) + 1);
      return;
    }
    this.eventSeen.set(name, at);
    const n = this.eventLeftOut.get(name);
    this.eventLeftOut.delete(name);
    const pass = this.o.rtspPass ?? '';
    const parts = [`pip: event ${name}`];
    for (const [k, v] of Object.entries(e)) {
      if (k === 'ev' || k === 'at' || !/^[A-Za-z_]{1,30}$/.test(k) || SECRET_KEY_RE.test(k)) continue;
      let text: string;
      if (typeof v === 'number' || typeof v === 'boolean') text = String(v);
      else if (typeof v === 'string') {
        // eslint-disable-next-line no-control-regex
        text = v.replace(/[\u0000-\u001f]+/g, ' ').replace(URL_LOGIN_RE, '$1***@').slice(0, 80);
        if (pass !== '') text = text.split(pass).join('***');
      } else continue;
      parts.push(`${k}=${text}`);
    }
    if (n) parts.push(`(${n} similar left out)`);
    this.o.log(parts.join(' '));
  }

  /* ---------------------------------------------------------------- the small picture's return */

  /** While the small picture is lost the Box watches its source and brings feeder B back when it is ready. */
  private startPoll(): void {
    if (this.polling || this.wanted === null || this.wanted.smallPath === null || this.child === null) return;
    this.polling = true;
    this.schedulePoll();
  }

  private schedulePoll(): void {
    this.pollTimer = setTimeout(() => {
      this.pollTimer = null;
      void this.poll();
    }, this.o.readyPollMs ?? 250);
  }

  private async poll(): Promise<void> {
    let ok = false;
    try {
      ok = await this.o.smallReady();
    } catch {
      ok = false;
    }
    const w = this.wanted;
    if (!this.polling || w === null || w.smallPath === null || this.child === null) {
      this.polling = false;
      return;
    }
    if (ok) {
      this.polling = false;
      this.send(`small ${w.smallPath}`);
    } else {
      this.schedulePoll();
    }
  }

  private stopPoll(): void {
    this.polling = false;
    if (this.pollTimer) clearTimeout(this.pollTimer);
    this.pollTimer = null;
  }

  private clearTimers(): void {
    if (this.restartTimer) clearTimeout(this.restartTimer);
    this.restartTimer = null;
    this.stopPoll();
  }
}
