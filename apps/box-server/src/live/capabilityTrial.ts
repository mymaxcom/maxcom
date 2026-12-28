import { spawn } from 'node:child_process';
import type { ChildProcess, SpawnOptions } from 'node:child_process';
import http from 'node:http';
import { freemem, tmpdir } from 'node:os';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import type { HardwareEncoder, TrialNumbers } from '@surau/core';
import { childEnv } from './childEnv.ts';
import { startLoopDelayWindow } from './loopDelay.ts';
import type { X264Preset } from './pipPump.ts';
import { ytLayout } from './ytLayout.ts';

/*
 * The capability trial (design-box-capability.md): the shipped ffmpeg encodes generated pictures (lavfi test sources:
 * no camera, no network, no file) the way the live would, while this process times its own ordinary work. The output
 * is a frame checksum line per encoded frame on standard output, so frames out and the gaps between them are read as
 * they arrive. The arguments are fixed: only the trial kind, one encoder of a fixed set and a bounded length choose them.
 */

export type TrialKind = 'reencode' | 'pip';
export type TrialEncoder = 'libx264' | HardwareEncoder;

export type TrialSpec =
  | { kind: 'reencode'; encoder: TrialEncoder; seconds: number }
  | { kind: 'pip'; encoder: 'libx264'; preset: X264Preset; seconds: number };

const RATE = 25;
const PICTURE = `testsrc2=size=1920x1080:rate=${RATE}`;
/** The colour label the compositor puts on both pictures (bench-pip.mjs). */
const LABEL = 'setparams=range=tv:colorspace=bt709:color_primaries=bt709:color_trc=bt709';
/** The size of the live's finished two-picture frame (PIP_OUT in pipSession.ts). */
const OUT = { w: 1280, h: 720 };
/** The side layout at the default corner (bottom right): large 960x720 left, small 320x180 top right, column under it. */
const SIDE = ytLayout({ layout: 'side', corner: 'br', bare: false, mainKind: 'camera', smallKind: 'camera' });
/** The live's own YouTube bitrate (sessions.ts relayMaxKbps) for reencode; the compositor's for two pictures. */
const REENCODE_KBPS = 3500;
const PICTURE_KBPS = 3300;
const ENCODERS: ReadonlySet<string> = new Set(['libx264', 'h264_qsv', 'h264_mf']);

/** The ffmpeg arguments of one trial. Throws on anything outside the fixed set. */
export function trialArgs(spec: TrialSpec): string[] {
  if (spec.kind !== 'reencode' && spec.kind !== 'pip') throw new Error('trial: unknown kind');
  if (!ENCODERS.has(spec.encoder)) throw new Error('trial: unknown encoder');
  if (!Number.isInteger(spec.seconds) || spec.seconds < 1 || spec.seconds > 30) throw new Error('trial: bad length');
  const head = ['-hide_banner', '-loglevel', 'error', '-nostdin'];
  const input = ['-re', '-f', 'lavfi', '-i', PICTURE];
  const out = ['-flush_packets', '1', '-f', 'framecrc', 'pipe:1'];
  const t = ['-t', String(spec.seconds)];
  if (spec.kind === 'reencode') {
    // the relay's own re-encode arguments (relay.ts), without the brightness lift
    const k = REENCODE_KBPS;
    const enc =
      spec.encoder === 'libx264'
        ? ['-c:v', 'libx264', '-preset', 'veryfast', '-tune', 'zerolatency', '-force_key_frames', 'expr:gte(t,n_forced*2)', '-sc_threshold', '0', '-x264-params', 'nal-hrd=cbr', '-b:v', `${k}k`, '-minrate', `${k}k`, '-maxrate', `${k}k`, '-bufsize', `${k * 2}k`, '-pix_fmt', 'yuv420p']
        : ['-c:v', spec.encoder, '-b:v', `${k}k`, '-maxrate', `${k}k`, '-bufsize', `${k * 2}k`, '-g', '50', '-pix_fmt', 'nv12'];
    return [...head, ...input, ...t, ...enc, ...out];
  }
  if (spec.encoder !== 'libx264') throw new Error('trial: unknown encoder');
  if (spec.preset !== 'superfast' && spec.preset !== 'ultrafast') throw new Error('trial: unknown preset');
  // the new chain the live runs (pipPump.ts): both pictures scaled once to their finished sizes with fast_bilinear, put side
  // by side on a 1280x720 picture (the column stays plain black), then libx264 in software. Without -re the run measures
  // how many times faster than real time the chain encodes. No graphics-chip filter or encoder is used.
  const graph = [
    `color=c=black:s=${OUT.w}x${OUT.h}:r=${RATE}[bg]`,
    `[0:v]scale=${SIDE.large.w}:${SIDE.large.h}:flags=fast_bilinear,${LABEL}[m]`,
    `[1:v]scale=${SIDE.small.w}:${SIDE.small.h}:flags=fast_bilinear,${LABEL}[s]`,
    `[bg][m]overlay=x=${SIDE.large.x}:y=${SIDE.large.y}[b]`,
    `[b][s]overlay=x=${SIDE.small.x}:y=${SIDE.small.y},format=nv12[v]`,
  ].join(';');
  const enc = [
    '-c:v', 'libx264', '-preset', spec.preset, '-tune', 'zerolatency',
    '-b:v', `${PICTURE_KBPS}k`, '-maxrate', `${PICTURE_KBPS}k`, '-bufsize', `${PICTURE_KBPS}k`,
    '-g', String(RATE), '-bf', '0',
  ];
  const liveInput = ['-f', 'lavfi', '-i', PICTURE];
  return [...head, ...liveInput, ...liveInput, '-filter_complex', graph, '-map', '[v]', ...t, ...enc, ...out];
}

/** How many times faster than real time a trial ran (output seconds of picture per wall second). */
export function trialSpeed(n: TrialNumbers): number {
  return n.elapsedMs > 0 ? (n.framesOut / RATE) / (n.elapsedMs / 1000) : 0;
}

/** Counts the frame lines of ffmpeg's framecrc output as they arrive and keeps the longest gap between two. */
export class FrameClock {
  frames = 0;
  private partial = '';
  /** When the first frame line arrived; null before it. */
  firstMs: number | null = null;
  private last: number | null = null;
  private gap: number | null = null;

  feed(text: string, atMs: number): void {
    const lines = (this.partial + text).split('\n');
    this.partial = lines.pop() ?? '';
    for (const l of lines) {
      if (l === '' || l.startsWith('#')) continue;
      this.frames++;
      this.firstMs ??= atMs;
      if (this.last !== null) this.gap = Math.max(this.gap ?? 0, atMs - this.last);
      this.last = atMs;
    }
  }

  longestGapMs(): number | null {
    return this.gap === null ? null : Math.round(this.gap);
  }
}

export class TrialAborted extends Error {
  constructor() {
    super('trial aborted');
    this.name = 'TrialAborted';
  }
}

export interface TrialContext {
  /** Hard limit of this run from the spawn; the child is killed then. */
  deadlineMs: number;
  /** A live starting, the server closing: the child is killed and the run throws TrialAborted. */
  signal: AbortSignal;
  /** The local health address to time each second; null: no server to ask (the health is not measured). */
  healthUrl: () => string | null;
}

export type TrialRunner = (ffmpegPath: string, spec: TrialSpec, ctx: TrialContext) => Promise<TrialNumbers>;

export type SpawnLike = (cmd: string, args: readonly string[], opts: SpawnOptions) => ChildProcess;

export interface TrialRunnerDeps {
  spawnFn?: SpawnLike;
  /** Where the temp folder of a run is made (default: the system temp folder). */
  tmpRoot?: string;
  /** One sample (health, free memory) this often (default 1000). */
  sampleMs?: number;
  /** After SIGTERM, SIGKILL follows this long later (default 2000). */
  killGraceMs?: number;
  /** Times one health request; null when nothing answers. */
  healthGet?: (url: string) => Promise<number | null>;
  freeMemory?: () => number;
}

const HEALTH_TIMEOUT_MS = 1_000;

/** Times one GET of the local health: ms to the end of the answer; the timeout when it did not answer in time or the connection broke; null when nothing listens. */
export function timeHealth(url: string): Promise<number | null> {
  return new Promise((resolve) => {
    const t0 = performance.now();
    let done = false;
    let deadline: NodeJS.Timeout | null = null;
    let req: http.ClientRequest | null = null;
    const finish = (v: number | null): void => {
      if (done) return;
      done = true;
      if (deadline !== null) clearTimeout(deadline);
      resolve(v);
    };
    try {
      req = http.get(url, { agent: false, timeout: HEALTH_TIMEOUT_MS, headers: { Connection: 'close' } }, (res) => {
        res.resume();
        res.on('end', () => finish(Math.round(performance.now() - t0)));
        // a broken answer is a slow one, never a fast one
        res.on('error', () => finish(HEALTH_TIMEOUT_MS));
      });
      req.on('timeout', () => {
        req?.destroy();
        finish(HEALTH_TIMEOUT_MS);
      });
      req.on('error', (e: NodeJS.ErrnoException) => finish(e.code === 'ECONNREFUSED' ? null : HEALTH_TIMEOUT_MS));
      // the socket timeout is an idle timeout: an answer that keeps trickling needs a total limit as well
      deadline = setTimeout(() => {
        req?.destroy();
        finish(HEALTH_TIMEOUT_MS);
      }, HEALTH_TIMEOUT_MS * 2);
      deadline.unref();
    } catch {
      finish(null);
    }
  });
}

/** The real runner; every dependency can be replaced for tests. Never leaves a child or a folder behind. */
export function createTrialRunner(deps: TrialRunnerDeps = {}): TrialRunner {
  const spawnFn: SpawnLike = deps.spawnFn ?? ((cmd, args, opts) => spawn(cmd, [...args], opts));
  const sampleMs = deps.sampleMs ?? 1_000;
  const killGraceMs = deps.killGraceMs ?? 2_000;
  const healthGet = deps.healthGet ?? timeHealth;
  const freeMemory = deps.freeMemory ?? freemem;
  return async (ffmpegPath, spec, ctx) => {
    const args = trialArgs(spec);
    if (ctx.signal.aborted) throw new TrialAborted();
    const framesIn = RATE * spec.seconds;
    const dir = mkdtempSync(join(deps.tmpRoot ?? tmpdir(), 'maxcom-trial-'));
    const loop = startLoopDelayWindow();
    const clock = new FrameClock();
    let healthWorst: number | null = null;
    let memMin: number | null = null;
    const pendingHealth = new Set<Promise<void>>();
    const t0 = Date.now();
    const startedAt = performance.now();
    let endedAt: number | null = null;
    let child: ChildProcess | null = null;
    let outcome: TrialNumbers['outcome'] = 'error';
    let aborted = false;
    const timers: NodeJS.Timeout[] = [];
    try {
      outcome = await new Promise<TrialNumbers['outcome']>((resolve) => {
        let settled = false;
        let killedFor: 'timeout' | 'abort' | null = null;
        const settle = (o: TrialNumbers['outcome']): void => {
          if (settled) return;
          settled = true;
          endedAt = performance.now();
          resolve(o);
        };
        const kill = (why: 'timeout' | 'abort'): void => {
          killedFor ??= why;
          const c = child;
          if (c === null || c.exitCode !== null || c.signalCode !== null) {
            settle(why === 'abort' ? 'error' : 'timeout');
            return;
          }
          try {
            c.kill('SIGTERM');
          } catch {
            /* already gone */
          }
          const k = setTimeout(() => {
            try {
              c.kill('SIGKILL');
            } catch {
              /* already gone */
            }
          }, killGraceMs);
          timers.push(k);
          // a child that reports no end even after SIGKILL must not hold the trial: settle a little later regardless
          const last = setTimeout(() => settle('timeout'), killGraceMs + 3_000);
          timers.push(last);
        };
        const onAbort = (): void => {
          aborted = true;
          kill('abort');
        };
        try {
          child = spawnFn(ffmpegPath, args, { cwd: dir, env: childEnv(), stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, shell: false });
        } catch {
          settle('error');
          return;
        }
        ctx.signal.addEventListener('abort', onAbort, { once: true });
        child.stdout?.on('data', (b: Buffer) => clock.feed(b.toString('latin1'), performance.now()));
        // stderr is read and dropped (a full pipe would stall ffmpeg); nothing of it is kept
        child.stderr?.on('data', () => undefined);
        child.on('error', () => {
          if (killedFor === null) settle('error');
        });
        child.on('close', (code: number | null) => {
          ctx.signal.removeEventListener('abort', onAbort);
          if (killedFor === 'timeout') settle('timeout');
          else if (killedFor === 'abort') settle('error');
          else settle(code === 0 ? 'done' : 'error');
        });
        timers.push(setTimeout(() => kill('timeout'), ctx.deadlineMs));
        const sample = (): void => {
          try {
            const m = freeMemory();
            if (Number.isFinite(m)) memMin = memMin === null ? m : Math.min(memMin, m);
          } catch {
            /* not measured */
          }
          const url = ctx.healthUrl();
          if (url === null) return;
          const p = healthGet(url)
            .then((ms) => {
              if (ms !== null) healthWorst = Math.max(healthWorst ?? 0, ms);
            })
            .catch(() => undefined)
            .finally(() => pendingHealth.delete(p));
          pendingHealth.add(p);
        };
        sample();
        const iv = setInterval(sample, sampleMs);
        timers.push(iv);
      });
    } finally {
      for (const t of timers) clearTimeout(t);
      // a health request still on its way is waited for (bounded by its own timeout)
      await Promise.allSettled([...pendingHealth]);
      try {
        rmSync(dir, { recursive: true, force: true });
      } catch {
        /* the folder is in the temp folder; the system cleans it */
      }
    }
    const delay = loop.finish();
    if (aborted) throw new TrialAborted();
    return {
      outcome,
      encoder: spec.encoder,
      seconds: spec.seconds,
      framesIn,
      framesOut: clock.frames,
      longestGapMs: clock.longestGapMs(),
      loopDelayP99Ms: delay.p99Ms,
      healthWorstMs: healthWorst,
      freeMemoryMinBytes: memMin,
      // the unpaced pip run is timed from its first frame to its end: its speed is read from this, without ffmpeg's start
      elapsedMs: spec.kind === 'pip' ? Math.max(1, Math.round((endedAt ?? performance.now()) - (clock.firstMs ?? startedAt))) : Date.now() - t0,
    };
  };
}
