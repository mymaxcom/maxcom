import { chmodSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { dirname } from 'node:path';
import type { BoxLevel } from '@surau/core';
import { RemotePersonDetector } from './detectorSupervisor.ts';
import { decideAutoFrame } from './framingCapability.ts';
import type { AutoFrameDecision, FramingPlatform } from './framingCapability.ts';
import { verifyModel } from './modelCheck.ts';
import type { ModelState } from './modelCheck.ts';
import { startCheck } from './personDetector.ts';
import type { PersonDetector, StartCheckResult } from './personDetector.ts';

/**
 * The Box's side of the automatic framing: runs the start check of the detector once (two minutes after the Box started,
 * never beside a live), keeps the answer in memory, and says what the Box can offer (`decision()`). The check runs the real
 * path, a detector process of its own, so the Box server itself never holds the model or the runtime.
 *
 * The answer is kept in `statePath` (a file with the answer and the identity it was made for: the model's hash, the runtime's
 * version and the Box's version). A Box that starts with the same identity takes the kept answer at once, so the gear row is
 * not `not_checked` after every restart; a kept success is not checked again, a kept failure is tried again after the quiet
 * time. Any change of the identity forgets the kept answer.
 */

export const FRAMING_STATE_VERSION = 1;

export interface FramingIdentity {
  model: string;
  runtime: string;
  box: string;
}

function sameIdentity(a: unknown, b: FramingIdentity): boolean {
  if (typeof a !== 'object' || a === null) return false;
  const x = a as Record<string, unknown>;
  return x.model === b.model && x.runtime === b.runtime && x.box === b.box;
}

const REASONS = ['model_missing', 'runtime_missing', 'model_unusable', 'too_slow', 'detect_failed', 'bad_output'];

function validResult(v: unknown): v is StartCheckResult {
  if (typeof v !== 'object' || v === null) return false;
  const r = v as Record<string, unknown>;
  if (typeof r.ms !== 'number' || !Number.isFinite(r.ms)) return false;
  if (r.ok === true) return true;
  return r.ok === false && typeof r.reason === 'string' && REASONS.includes(r.reason);
}

const QUIET_MS = 120_000;
const RETRY_MS = 60_000;
/** The check waits longer than the design's 3 s for a cold start of the process; the answer's own time is what is recorded. */
const CHECK_LIMIT_MS = 8000;

export interface FramingServiceOptions {
  modelPath: string;
  platform: () => FramingPlatform;
  /** The level the Box measured, as far as this feature is concerned: `pip` when two pictures are offered, else below. */
  level: () => BoxLevel;
  /** Logical CPU threads of the Box (default `os.cpus().length`); fewer than 8 is a weak Box and the row is grey. */
  threads?: () => number;
  /** A live is open. */
  isLive: () => boolean;
  /** The detector the check runs (default: the detector process). */
  makeDetector?: () => PersonDetector;
  verify?: (path: string) => Promise<ModelState>;
  setTimer?: (fn: () => void, ms: number) => () => void;
  quietMs?: number;
  retryMs?: number;
  limitMs?: number;
  nodePath?: string;
  /** Where the answer is kept between Box starts (`<data>/state/framing-check.json`); absent: kept in memory only. */
  statePath?: string;
  /** What the answer was made for; a kept answer of another identity is dropped. Required with `statePath`. */
  identity?: () => Promise<FramingIdentity>;
  log?: (line: string) => void;
}

export class FramingService {
  private readonly o: FramingServiceOptions;
  private result: StartCheckResult | null = null;
  private running: Promise<StartCheckResult | null> | null = null;
  private cancel: (() => void) | null = null;
  private stopped = false;

  constructor(o: FramingServiceOptions) {
    this.o = o;
  }

  private timer(fn: () => void, ms: number): () => void {
    if (this.o.setTimer) return this.o.setTimer(fn, ms);
    const h = setTimeout(fn, ms);
    h.unref?.();
    return () => clearTimeout(h);
  }

  /** The model file the detector processes load. */
  model(): string {
    return this.o.modelPath;
  }

  /** The last start check, or null while it has not run. */
  check(): StartCheckResult | null {
    return this.result;
  }

  decision(): AutoFrameDecision {
    return decideAutoFrame({ platform: this.o.platform(), level: this.o.level(), threads: (this.o.threads ?? (() => cpus().length))(), check: this.result });
  }

  /** Takes the kept answer when it was made for this model, runtime and Box version. Never throws. */
  async restore(): Promise<void> {
    const { statePath, identity } = this.o;
    if (statePath === undefined || identity === undefined || this.result !== null) return;
    try {
      const raw = JSON.parse(readFileSync(statePath, 'utf8')) as { version?: unknown; identity?: unknown; result?: unknown };
      if (raw.version !== FRAMING_STATE_VERSION || !validResult(raw.result)) return;
      if (!sameIdentity(raw.identity, await identity())) return;
      if (this.result === null) this.result = raw.result;
    } catch {
      /* no file, a damaged file or an identity that cannot be read: the check runs as before */
    }
  }

  private async keep(r: StartCheckResult): Promise<void> {
    const { statePath, identity } = this.o;
    if (statePath === undefined || identity === undefined) return;
    try {
      const id = await identity();
      mkdirSync(dirname(statePath), { recursive: true });
      const tmp = `${statePath}.${process.pid}.tmp`;
      try {
        writeFileSync(tmp, JSON.stringify({ version: FRAMING_STATE_VERSION, identity: id, result: r }), { mode: 0o600 });
        try {
          chmodSync(tmp, 0o600);
        } catch {
          /* a platform without modes */
        }
        renameSync(tmp, statePath);
      } catch (error) {
        rmSync(tmp, { force: true });
        throw error;
      }
    } catch {
      this.o.log?.('framing: the check answer could not be kept (it is checked again at the next start)');
    }
  }

  /** Schedules the check: after the quiet time, and again later while a live is open. Nothing on a Box that cannot or that holds a kept success. */
  async start(): Promise<void> {
    if (this.stopped) return;
    // with no file to read the timer is set at once (the Box's own tests count on that)
    if (this.o.statePath !== undefined) {
      await this.restore();
      if (this.stopped || this.result?.ok === true) return;
    }
    this.cancel = this.timer(() => this.attempt(), this.o.quietMs ?? QUIET_MS);
  }

  stop(): void {
    this.stopped = true;
    this.cancel?.();
    this.cancel = null;
  }

  private attempt(): void {
    this.cancel = null;
    if (this.stopped || this.o.platform() !== 'windows') return;
    if (this.o.isLive()) {
      this.cancel = this.timer(() => this.attempt(), this.o.retryMs ?? RETRY_MS);
      return;
    }
    void this.runCheck().catch(() => undefined);
  }

  /** Runs the check now (the scheduler and the tests). One at a time. Android and unknown platforms are not checked. */
  runCheck(): Promise<StartCheckResult | null> {
    if (this.running !== null) return this.running;
    if (this.o.platform() !== 'windows') return Promise.resolve(null);
    this.running = (async (): Promise<StartCheckResult | null> => {
      try {
        const t0 = Date.now();
        const state = await (this.o.verify ?? verifyModel)(this.o.modelPath);
        if (state !== 'ok') {
          this.result = { ok: false, reason: state === 'missing' ? 'model_missing' : 'model_unusable', ms: Date.now() - t0 };
        } else {
          const det = this.o.makeDetector?.() ?? new RemotePersonDetector({ modelPath: this.o.modelPath, ...(this.o.nodePath !== undefined ? { nodePath: this.o.nodePath } : {}), ...(this.o.log !== undefined ? { log: this.o.log } : {}) });
          try {
            this.result = await startCheck(det, { limitMs: this.o.limitMs ?? CHECK_LIMIT_MS });
          } finally {
            await det.close?.().catch(() => undefined);
          }
        }
        await this.keep(this.result);
        this.o.log?.(`framing: start check ${this.result.ok ? 'passed' : `failed (${this.result.reason})`} in ${this.result.ms} ms`);
        return this.result;
      } finally {
        this.running = null;
      }
    })();
    return this.running;
  }
}
