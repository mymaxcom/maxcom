import { spawn as realSpawn } from 'node:child_process';
import type { SpawnOptions } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { childEnv } from '../childEnv.ts';
import { DETECT_SIZE, TOKEN_RE } from './detectorProtocol.ts';
import type { DetectorMessage } from './detectorProtocol.ts';
import { DetectorClient, RestartBudget } from './detectorLink.ts';
import { DetectorError } from './personDetector.ts';
import type { DetectorErrorCode, PersonDetector } from './personDetector.ts';
import type { PersonBox } from './framingTypes.ts';

/**
 * Runs the person detector as a process of its own (`detectorMain.ts`, the Box's own Node) and keeps the link to it:
 *   token        32 random letters and digits, in the environment of the process, never in its arguments;
 *   start        spawn, wait for its `listening` line, connect (the link says `ready` when the model is loaded);
 *   lost         the process or the link ended: `onLost` (the live goes to the whole picture), and a new start within the
 *                budget (3 in 10 minutes, then `onGiveUp` and the live stays wide);
 *   stop         closes its standard input (that ends it) and kills it.
 * The detector failing is never a failure of the live chain.
 */

const LISTEN_WAIT_MS = 8000;
const RESTART_DELAY_MS = 1000;
const ERROR_CODES: readonly string[] = ['model_missing', 'runtime_missing', 'model_unusable', 'not_loaded', 'bad_output', 'bad_frame'];

/** What the supervisor uses of a child process (a real one has all of it). */
export interface DetectorChild {
  pid?: number;
  stdout: { on(ev: 'data', fn: (d: Buffer) => void): unknown } | null;
  stderr: { on(ev: 'data', fn: (d: Buffer) => void): unknown } | null;
  stdin: { end(): unknown; destroy?(): unknown } | null;
  kill(sig?: NodeJS.Signals): boolean;
  once(ev: 'exit' | 'error', fn: (...a: unknown[]) => void): unknown;
}
export type DetectorSpawn = (cmd: string, args: string[], opts: SpawnOptions & { env: NodeJS.ProcessEnv }) => DetectorChild;

export interface DetectorSupervisorOptions {
  modelPath: string;
  /** The Node that runs the detector (default: the Node the Box runs on). */
  nodePath?: string;
  entry?: string;
  spawn?: DetectorSpawn;
  budget?: RestartBudget;
  now?: () => number;
  setTimer?: (fn: () => void, ms: number) => () => void;
  startWaitMs?: number;
  restartDelayMs?: number;
  onPeople?: (m: Extract<DetectorMessage, { ev: 'people' }>) => void;
  /** The detector answered one picture with an error (its code). */
  onError?: (code: string) => void;
  /** The link ended after it was ready (or the process ended): the window holds and eases out. */
  onLost?: () => void;
  /** The model is loaded and the link is ready (after the first start and after every restart). */
  onReady?: () => void;
  /** The restart budget is spent: the live stays on the whole picture. */
  onGiveUp?: () => void;
  log?: (line: string) => void;
}

export function newDetectorToken(): string {
  for (;;) {
    const t = randomBytes(24).toString('base64url').replace(/[^A-Za-z0-9]/g, '');
    if (t.length >= 24 && TOKEN_RE.test(t)) return t;
  }
}

export class DetectorSupervisor {
  private readonly o: DetectorSupervisorOptions;
  private readonly now: () => number;
  private readonly setTimer: (fn: () => void, ms: number) => () => void;
  private readonly budget: RestartBudget;
  private child: DetectorChild | null = null;
  private client: DetectorClient | null = null;
  private stopped = false;
  private cancelRestart: (() => void) | null = null;
  private lastErr: string | null = null;
  private generation = 0;
  private lostFor = -1;

  constructor(o: DetectorSupervisorOptions) {
    this.o = o;
    this.now = o.now ?? (() => Date.now());
    this.setTimer =
      o.setTimer ??
      ((fn, ms) => {
        const h = setTimeout(fn, ms);
        return () => clearTimeout(h);
      });
    this.budget = o.budget ?? new RestartBudget();
  }

  get ready(): boolean {
    return this.client?.ready === true;
  }

  get exhausted(): boolean {
    return this.budget.exhausted;
  }

  /** The last code the detector gave when it could not load (`model_missing` and so on), or null. */
  lastError(): string | null {
    return this.lastErr;
  }

  /** Starts the process and the link. True when the model is loaded and the detector answers. Never throws. */
  async start(): Promise<boolean> {
    if (this.stopped) return false;
    const gen = ++this.generation;
    this.lastErr = null;
    const token = newDetectorToken();
    const entry = this.o.entry ?? fileURLToPath(new URL('./detectorMain.ts', import.meta.url));
    let child: DetectorChild;
    try {
      child = (this.o.spawn ?? (realSpawn as unknown as DetectorSpawn))(this.o.nodePath ?? process.execPath, [entry, '--port', String(await freePortHint()), '--model', this.o.modelPath], {
        stdio: ['pipe', 'pipe', 'pipe'],
        windowsHide: true,
        env: { ...childEnv(), DETECTOR_TOKEN: token },
      });
    } catch (e) {
      this.o.log?.(`framing: the detector could not start (${(e as Error).message})`);
      return false;
    }
    this.child = child;
    child.stderr?.on('data', (d) => {
      for (const l of d.toString('utf8').split(/\r?\n/)) if (l.trim() !== '') this.o.log?.(`framing: ${l.slice(0, 300)}`);
    });
    let exited = false;
    const onExit = (): void => {
      if (exited) return;
      exited = true;
      if (this.child === child) this.child = null;
      if (gen === this.generation && !this.stopped) this.lost();
    };
    child.once('exit', onExit);
    child.once('error', onExit);

    const port = await new Promise<number | null>((resolve) => {
      let buf = '';
      let done = false;
      const finish = (p: number | null): void => {
        if (done) return;
        done = true;
        cancel();
        resolve(p);
      };
      const cancel = this.setTimer(() => finish(null), this.o.startWaitMs ?? LISTEN_WAIT_MS);
      child.stdout?.on('data', (d) => {
        if (done) return;
        buf += d.toString('utf8');
        const nl = buf.indexOf('\n');
        if (nl === -1) return void (buf.length > 4096 && finish(null));
        try {
          const m = JSON.parse(buf.slice(0, nl)) as { ev?: unknown; port?: unknown };
          finish(m.ev === 'listening' && typeof m.port === 'number' && Number.isInteger(m.port) ? m.port : null);
        } catch {
          finish(null);
        }
      });
      child.once('exit', () => finish(null));
    });
    if (port === null || gen !== this.generation || this.stopped) {
      if (gen === this.generation) this.killChild();
      return false;
    }
    const client = new DetectorClient({ port, token });
    this.client = client;
    client.onMessage = (m) => {
      if (m.ev === 'people') this.o.onPeople?.(m);
      else if (m.ev === 'error') {
        if (ERROR_CODES.includes(m.code)) this.lastErr = m.code;
        this.o.onError?.(m.code);
      }
    };
    client.onClose = () => {
      if (this.client === client && gen === this.generation && !this.stopped) this.lost();
    };
    try {
      await client.connect();
    } catch {
      if (this.client === client) this.client = null;
      client.close();
      if (gen === this.generation) this.killChild();
      return false;
    }
    const ok = !this.stopped && gen === this.generation;
    if (ok) this.o.onReady?.();
    return ok;
  }

  /** One picture to the detector (416 by 234, BGR). False when it was not sent. */
  sendFrame(frame: Buffer): boolean {
    const c = this.client;
    if (c === null || !c.ready) return false;
    try {
      return c.sendFrame(frame);
    } catch {
      return false;
    }
  }

  stop(): void {
    this.stopped = true;
    this.generation++;
    this.cancelRestart?.();
    this.cancelRestart = null;
    this.client?.close();
    this.client = null;
    this.killChild();
  }

  /* ---------------------------------------------------------------- internals */

  private killChild(): void {
    const c = this.child;
    this.child = null;
    if (c === null) return;
    try {
      c.stdin?.end();
    } catch {
      /* already closed */
    }
    // a bare kill is sent at once: the process ends with its input, this only makes sure
    try {
      c.kill('SIGKILL');
    } catch {
      /* already gone */
    }
  }

  private lost(): void {
    if (this.lostFor === this.generation) return;
    this.lostFor = this.generation;
    this.client?.close();
    this.client = null;
    this.killChild();
    this.o.onLost?.();
    if (this.stopped) return;
    if (!this.budget.take(this.now())) {
      this.o.log?.('framing: the detector failed too often, this live stays on the whole picture');
      this.o.onGiveUp?.();
      return;
    }
    this.cancelRestart = this.setTimer(() => {
      this.cancelRestart = null;
      if (!this.stopped) void this.start();
    }, this.o.restartDelayMs ?? RESTART_DELAY_MS);
  }
}

/** A free loopback port to ask the process to listen on. */
async function freePortHint(): Promise<number> {
  const { createServer } = await import('node:net');
  return new Promise<number>((resolve, reject) => {
    const s = createServer();
    s.once('error', reject);
    s.listen(0, '127.0.0.1', () => {
      const p = (s.address() as { port: number }).port;
      s.close(() => resolve(p));
    });
  });
}

/**
 * The detector process behind the `PersonDetector` interface, so that the Box's start check runs the real path: a process,
 * the link, the model in that process. `detect` sends one picture and waits for the next answer.
 */
export class RemotePersonDetector implements PersonDetector {
  private readonly sup: DetectorSupervisor;
  private waiting: { resolve: (p: PersonBox[]) => void; reject: (e: Error) => void } | null = null;
  private readonly waitMs: number;

  constructor(o: Omit<DetectorSupervisorOptions, 'onPeople' | 'onLost' | 'onGiveUp' | 'onError' | 'budget'> & { answerWaitMs?: number }) {
    this.waitMs = o.answerWaitMs ?? 3000;
    this.sup = new DetectorSupervisor({
      ...o,
      budget: new RestartBudget(0),
      onPeople: (m) => {
        const w = this.waiting;
        this.waiting = null;
        w?.resolve(m.people);
      },
      onLost: () => this.fail(),
      onError: (code) => {
        if (code === 'detect_failed') this.fail();
      },
    });
  }

  private fail(): void {
    const w = this.waiting;
    this.waiting = null;
    w?.reject(new DetectorError('detect_failed'));
  }

  async load(): Promise<void> {
    if (this.sup.ready) return;
    if (!(await this.sup.start())) {
      const c = this.sup.lastError();
      this.sup.stop();
      throw new DetectorError((c !== null && ERROR_CODES.includes(c) ? c : 'model_unusable') as DetectorErrorCode);
    }
  }

  detect(frame: Buffer, w: number, h: number): Promise<PersonBox[]> {
    if (w !== DETECT_SIZE.w || h !== DETECT_SIZE.h) return Promise.reject(new DetectorError('bad_frame'));
    return new Promise<PersonBox[]>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.waiting = null;
        reject(new DetectorError('detect_failed', 'no answer'));
      }, this.waitMs);
      this.waiting = {
        resolve: (p) => {
          clearTimeout(timer);
          resolve(p);
        },
        reject: (e) => {
          clearTimeout(timer);
          reject(e);
        },
      };
      if (!this.sup.sendFrame(frame)) {
        clearTimeout(timer);
        this.waiting = null;
        reject(new DetectorError('detect_failed', 'not sent'));
      }
    });
  }

  close(): Promise<void> {
    this.sup.stop();
    return Promise.resolve();
  }
}
