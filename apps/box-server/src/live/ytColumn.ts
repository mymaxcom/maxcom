/**
 * The column under the small picture of the YouTube live: a still picture of the TV page's own column, drawn by Edge
 * without a window and handed on as raw NV12, 320x540. It is drawn again only when `update` gets a new key (the
 * words, theme or logo changed), one draw at a time. The live never waits for it: when Edge is missing or a draw
 * fails, `onReady` is not called and the plain column stays.
 */
import { spawn as nodeSpawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, rmdirSync } from 'node:fs';
import { join, win32 } from 'node:path';
import { childEnv } from './childEnv.ts';
import type { YtPageCodes } from './ytPage.ts';

export interface YtColumnOptions {
  edgePath: string | null;
  ffmpegPath: string;
  /** `http://127.0.0.1:<port>/?view=yt-column`; anything else is never opened. */
  pageUrl: string;
  /** A folder of this object's own: Edge's throwaway profile and the pictures. */
  dir: string;
  codes: YtPageCodes;
  /** A finished picture: `dir/column.nv12`, 320x540 NV12. */
  onReady: (file: string) => void;
  spawn?: typeof nodeSpawn;
  now?: () => number;
  log: (l: string) => void;
}

export const YT_COLUMN_BYTES = (320 * 540 * 3) / 2;
const TIMEOUT_MS = 15_000;
const MIN_GAP_MS = 5_000;
/** A draw that failed is tried again for the same words: this often, this far apart (a Box that was busy just then). */
const RETRIES = 2;
const RETRY_MS = 30_000;

/** Edge of this Windows Box, in either program folder; null when it is not there (or on Android). */
export function findEdge(platform: NodeJS.Platform = process.platform, env: NodeJS.ProcessEnv = process.env, exists: (file: string) => boolean = existsSync): string | null {
  if (platform !== 'win32') return null;
  for (const dir of [env['ProgramFiles(x86)'], env.ProgramFiles]) {
    if (!dir) continue;
    const file = win32.join(dir, 'Microsoft', 'Edge', 'Application', 'msedge.exe');
    if (exists(file)) return file;
  }
  return null;
}

/** What Edge needs of the environment on top of the bare one of the live helpers; the box's own variables stay out. */
function edgeEnv(): NodeJS.ProcessEnv {
  const env = childEnv();
  for (const k of ['SystemDrive', 'ProgramData', 'ProgramFiles', 'ProgramFiles(x86)', 'ALLUSERSPROFILE', 'USERPROFILE', 'APPDATA', 'LOCALAPPDATA']) {
    const v = process.env[k];
    if (v !== undefined) env[k] = v;
  }
  return env;
}

function loopbackPage(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === 'http:' && u.hostname === '127.0.0.1' && u.username === '' && u.password === '';
  } catch {
    return false;
  }
}

/** A folder of its own for each live: a late end of one live must not take away the picture of the next. */
export const ytColumnDir = (dataDir: string): string => join(dataDir, 'live', 'yt-column', randomBytes(6).toString('hex'));

/** What a box that was switched off during a live left behind. Only at start, before any live. */
export function clearYtColumns(dataDir: string): void {
  try {
    rmSync(join(dataDir, 'live', 'yt-column'), { recursive: true, force: true });
  } catch {
    // tried again at the next start
  }
}

export class YtColumn {
  private wanted: string | null = null;
  private drawn: string | null = null;
  private drawing: Promise<void> | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private lastStart = -Infinity;
  private retries = 0;
  private retryAt = -Infinity;
  private kill: (() => void) | null = null;
  private stopped = false;
  private said = false;

  private readonly o: YtColumnOptions;

  constructor(o: YtColumnOptions) {
    this.o = o;
  }

  update(key: string): void {
    if (this.stopped) return;
    if (key !== this.wanted) {
      // other words do not wait for the next try of the old ones
      this.retries = 0;
      this.retryAt = -Infinity;
      if (this.timer !== null) clearTimeout(this.timer);
      this.timer = null;
    }
    this.wanted = key;
    this.next();
  }

  async stop(): Promise<void> {
    this.stopped = true;
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
    this.kill?.();
    await this.drawing;
    this.remove('profile', 'column.png', 'column.tmp', 'column.nv12');
    try {
      rmdirSync(this.o.dir);
    } catch {
      // never made, or something else is in it
    }
  }

  private next(): void {
    if (this.stopped || this.drawing !== null || this.timer !== null) return;
    if (this.wanted === null || this.wanted === this.drawn) return;
    const now = this.o.now ?? Date.now;
    const wait = Math.max(this.lastStart + MIN_GAP_MS, this.retryAt) - now();
    if (wait > 0) {
      this.timer = setTimeout(() => {
        this.timer = null;
        this.next();
      }, wait);
      return;
    }
    this.lastStart = now();
    const key = this.wanted;
    this.drawn = key;
    this.drawing = this.draw().catch((e: unknown) => {
      // a locked profile must not spoil the next draw
      this.remove('profile');
      if (this.wanted === key && this.retries < RETRIES) {
        this.retries++;
        this.retryAt = now() + RETRY_MS;
        this.drawn = null;
      }
      if (this.stopped || this.said) return;
      this.said = true;
      this.o.log(`youtube column not drawn, the plain one stays: ${e instanceof Error ? e.message : String(e)}`);
    }).finally(() => {
      this.drawing = null;
      this.next();
    });
  }

  private remove(...names: string[]): void {
    for (const n of names) {
      try {
        rmSync(join(this.o.dir, n), { recursive: true, force: true, maxRetries: 3, retryDelay: 200 });
      } catch {
        // still held by a dying process
      }
    }
  }

  private async draw(): Promise<void> {
    const { edgePath, ffmpegPath, pageUrl, dir, codes } = this.o;
    if (edgePath === null) throw new Error('Edge not found');
    if (!loopbackPage(pageUrl)) throw new Error('the page is not on 127.0.0.1');
    mkdirSync(dir, { recursive: true });
    this.remove('column.png', 'column.tmp');
    const png = join(dir, 'column.png');
    const tmp = join(dir, 'column.tmp');
    const code = codes.issue();
    await this.run('Edge', edgePath, [
      '--headless=new',
      '--disable-gpu',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-extensions',
      '--hide-scrollbars',
      '--force-device-scale-factor=1',
      // the picture is taken once the page's words and fonts are in, not at its first paint
      '--virtual-time-budget=10000',
      `--user-data-dir=${join(dir, 'profile')}`,
      '--window-size=480,810',
      `--screenshot=${png}`,
      `${pageUrl}#code=${code}`,
    ]);
    if (!codes.taken(code)) throw new Error('the page never asked for its words');
    await this.run('ffmpeg', ffmpegPath, [
      '-hide_banner', '-loglevel', 'error', '-y', '-i', png, '-frames:v', '1',
      '-vf', 'crop=480:810:0:0,scale=320:540,format=nv12', '-f', 'rawvideo', tmp,
    ]);
    const frame = readFileSync(tmp);
    if (frame.length !== YT_COLUMN_BYTES) throw new Error('the picture has the wrong size');
    const first = frame[0];
    if (frame.subarray(0, 320 * 540).every((b) => b === first)) throw new Error('the picture is blank');
    const file = join(dir, 'column.nv12');
    renameSync(tmp, file);
    if (!this.stopped) this.o.onReady(file);
  }

  /** One helper program, ended with its children after 15 s or by `stop()`. */
  private run(name: string, cmd: string, args: string[]): Promise<void> {
    if (this.stopped) return Promise.reject(new Error('stopped'));
    const spawn = this.o.spawn ?? nodeSpawn;
    return new Promise((resolve, reject) => {
      const child = spawn(cmd, args, { stdio: 'ignore', windowsHide: true, env: edgeEnv() });
      let late: Error | null = null;
      let gone: ReturnType<typeof setTimeout> | undefined;
      const end = (error: Error | null): void => {
        clearTimeout(timeout);
        clearTimeout(gone);
        this.kill = null;
        if (error === null) resolve();
        else reject(error);
      };
      const kill = (): void => {
        if (process.platform === 'win32' && child.pid !== undefined) {
          spawn('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true }).on('error', () => child.kill());
        } else child.kill();
      };
      const timeout = setTimeout(() => {
        late = new Error(`${name} took longer than ${TIMEOUT_MS / 1000} s`);
        kill();
        // wait for it to be gone, so its profile is free; not for ever
        gone = setTimeout(() => end(late), 3000);
      }, TIMEOUT_MS);
      this.kill = kill;
      child.on('error', (e) => end(new Error(`${name} did not start: ${e.message}`)));
      child.on('close', (c) => end(late ?? (c === 0 ? null : new Error(`${name} ended with code ${c}`))));
    });
  }
}
