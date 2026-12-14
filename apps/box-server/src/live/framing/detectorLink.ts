import { createServer, connect } from 'node:net';
import type { Server, Socket } from 'node:net';
import { timingSafeEqual } from 'node:crypto';
import { FrameReader } from '../pipFrame.ts';
import { DETECT_SIZE, LineSplitter, TOKEN_RE, encodeMessage, frameBytes, helloLine, parseHello, parseMessage } from './detectorProtocol.ts';
import type { DetectorMessage } from './detectorProtocol.ts';
import { DetectorError } from './personDetector.ts';
import type { PersonDetector } from './personDetector.ts';

/**
 * Both ends of the loopback link of the person detector (the wire is in detectorProtocol.ts).
 *   DetectorServer   runs in the detector process: takes frames, answers one JSON line each. While it is busy only the
 *                    newest frame waits, older ones are dropped, so a slow detector never builds a queue.
 *   DetectorClient   runs in the Box server (the frame clock's side): connects with the token, sends frames, hands the
 *                    answers to `onMessage`.
 *   RestartBudget    the Box starts a failed detector again at most 3 times in 10 minutes, then the live stays wide.
 * Only 127.0.0.1 is ever bound or dialled.
 */

const LOOPBACK = '127.0.0.1';
const HELLO_MAX = 256;
const HELLO_WAIT_MS = 3000;
const MAX_CONSECUTIVE_ERRORS = 3;
const MAX_WAITING = 4;
const CONNECT_WAIT_MS = 5000;

export interface DetectorServerOptions {
  detector: PersonDetector;
  token: string;
  frameW?: number;
  frameH?: number;
  now?: () => number;
  log?: (line: string) => void;
}

export interface DetectorStats {
  frames: number;
  dropped: number;
  errors: number;
}

export class DetectorServer {
  private readonly o: DetectorServerOptions;
  private readonly w: number;
  private readonly h: number;
  private readonly size: number;
  private readonly now: () => number;
  private readonly server: Server;
  private active: Socket | null = null;
  private readonly waiting = new Set<Socket>();
  private frames = 0;
  private dropped = 0;
  private errors = 0;

  constructor(o: DetectorServerOptions) {
    if (!TOKEN_RE.test(o.token)) throw new RangeError('detector: bad token');
    this.o = o;
    this.w = o.frameW ?? DETECT_SIZE.w;
    this.h = o.frameH ?? DETECT_SIZE.h;
    this.size = frameBytes(this.w, this.h);
    this.now = o.now ?? (() => Date.now());
    this.server = createServer((s) => this.onConnection(s));
  }

  /** Listens on the loopback address; `0` takes a free port. Returns the port. */
  listen(port = 0): Promise<number> {
    return new Promise((resolve, reject) => {
      this.server.once('error', reject);
      this.server.listen(port, LOOPBACK, () => {
        this.server.off('error', reject);
        resolve((this.server.address() as { port: number }).port);
      });
    });
  }

  address(): string {
    return (this.server.address() as { address: string } | null)?.address ?? '';
  }

  stats(): DetectorStats {
    return { frames: this.frames, dropped: this.dropped, errors: this.errors };
  }

  async close(): Promise<void> {
    this.active?.destroy();
    for (const w of this.waiting) w.destroy();
    await new Promise<void>((r) => this.server.close(() => r()));
    await this.o.detector.close?.();
  }

  private onConnection(s: Socket): void {
    s.on('error', () => {});
    // a connection takes the one active slot only after a valid hello; until then it waits here, a few at most, each closed
    // after HELLO_WAIT_MS, so an idle socket never keeps the real client out
    if (this.waiting.size >= MAX_WAITING) {
      s.destroy();
      return;
    }
    this.waiting.add(s);
    s.once('close', () => {
      this.waiting.delete(s);
      if (this.active === s) this.active = null;
    });
    s.setNoDelay(true);
    let hello = Buffer.alloc(0);
    let phase: 'hello' | 'frames' = 'hello';
    const helloTimer = setTimeout(() => s.destroy(), HELLO_WAIT_MS);
    s.once('close', () => clearTimeout(helloTimer));

    const reader = new FrameReader(this.size, 2);
    let pending: Buffer | null = null;
    let busy = false;
    let seq = 0;
    let bad = 0;

    const write = (m: DetectorMessage): void => {
      if (!s.destroyed && s.writable) s.write(encodeMessage(m));
    };
    const run = async (frame: Buffer): Promise<void> => {
      busy = true;
      const t0 = this.now();
      try {
        const people = await this.o.detector.detect(frame, this.w, this.h);
        bad = 0;
        this.frames++;
        write({ ev: 'people', seq: ++seq, ms: this.now() - t0, people });
      } catch {
        this.errors++;
        bad++;
        write({ ev: 'error', code: 'detect_failed' });
        if (bad >= MAX_CONSECUTIVE_ERRORS) s.end();
      }
      busy = false;
      const next = pending;
      pending = null;
      if (next !== null && !s.destroyed) void run(next);
    };
    const onFrame = (f: Buffer): void => {
      const copy = Buffer.from(f);
      if (busy) {
        if (pending !== null) this.dropped++;
        pending = copy;
      } else void run(copy);
    };

    s.on('data', (chunk: Buffer) => {
      if (phase === 'frames') {
        reader.push(chunk, onFrame);
        return;
      }
      hello = Buffer.concat([hello, chunk]);
      const nl = hello.indexOf(0x0a);
      if (nl === -1) {
        if (hello.length > HELLO_MAX) s.destroy();
        return;
      }
      const given = parseHello(hello.subarray(0, nl).toString('latin1'));
      const rest = hello.subarray(nl + 1);
      if (given === null || !sameToken(given, this.o.token)) {
        s.destroy();
        return;
      }
      if (this.active !== null) {
        s.destroy();
        return;
      }
      this.active = s;
      this.waiting.delete(s);
      clearTimeout(helloTimer);
      phase = 'frames';
      this.o.detector.load().then(
        () => {
          write({ ev: 'ready', w: this.w, h: this.h });
          if (rest.length > 0) reader.push(rest, onFrame);
        },
        (e: unknown) => {
          write({ ev: 'error', code: e instanceof DetectorError ? e.code : 'model_unusable' });
          s.end();
        },
      );
    });
  }
}

function sameToken(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export interface DetectorClientOptions {
  port: number;
  token: string;
  frameW?: number;
  frameH?: number;
}

export class DetectorClient {
  ready = false;
  onMessage: ((m: DetectorMessage) => void) | null = null;
  onClose: (() => void) | null = null;
  private readonly o: DetectorClientOptions;
  private readonly size: number;
  private socket: Socket | null = null;
  private sent = 0;
  private skipped = 0;

  constructor(o: DetectorClientOptions) {
    if (!Number.isInteger(o.port) || o.port < 1 || o.port > 65535) throw new RangeError('detector: bad port');
    this.o = o;
    this.size = frameBytes(o.frameW ?? DETECT_SIZE.w, o.frameH ?? DETECT_SIZE.h);
  }

  /** Resolves when the detector says `ready` (the model is loaded); rejects when the link closes first or takes too long. */
  connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      const s = connect({ port: this.o.port, host: LOOPBACK });
      this.socket = s;
      s.setNoDelay(true);
      const lines = new LineSplitter();
      let settled = false;
      const fail = (e: Error): void => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        reject(e);
      };
      const timer = setTimeout(() => {
        fail(new Error('detector: no answer'));
        s.destroy();
      }, CONNECT_WAIT_MS);
      s.on('error', (e) => fail(e));
      s.on('close', () => {
        const was = this.ready;
        this.ready = false;
        fail(new Error('detector: link closed'));
        if (was) this.onClose?.();
      });
      s.on('connect', () => s.write(helloLine(this.o.token)));
      s.on('data', (chunk: Buffer) => {
        const got = lines.push(chunk);
        if (got === null) {
          s.destroy();
          return;
        }
        for (const line of got) {
          const m = parseMessage(line);
          if (m === null) continue;
          if (m.ev === 'ready' && !this.ready) {
            this.ready = true;
            if (!settled) {
              settled = true;
              clearTimeout(timer);
              resolve();
            }
          }
          this.onMessage?.(m);
        }
      });
    });
  }

  /** Sends one frame. False when it was not sent (not ready, or the link is still full of the last one). */
  sendFrame(frame: Buffer): boolean {
    if (frame.length !== this.size) throw new RangeError('detector: bad frame size');
    const s = this.socket;
    if (!this.ready || s === null || s.destroyed || s.writableNeedDrain) {
      this.skipped++;
      return false;
    }
    this.sent++;
    s.write(frame);
    return true;
  }

  counts(): { sent: number; skipped: number } {
    return { sent: this.sent, skipped: this.skipped };
  }

  close(): void {
    this.socket?.destroy();
  }
}

/** At most 3 starts of a failed detector in 10 minutes; after that the live stays on the whole picture. */
export class RestartBudget {
  private readonly times: number[] = [];
  private spent = false;

  private readonly max: number;
  private readonly windowMs: number;

  constructor(max = 3, windowMs = 600_000) {
    this.max = max;
    this.windowMs = windowMs;
  }

  get exhausted(): boolean {
    return this.spent;
  }

  take(nowMs: number): boolean {
    if (this.spent) return false;
    while (this.times.length > 0 && nowMs - this.times[0]! >= this.windowMs) this.times.shift();
    if (this.times.length >= this.max) {
      this.spent = true;
      return false;
    }
    this.times.push(nowMs);
    return true;
  }
}

export interface DetectorArgs {
  port: number;
  model: string;
  token: string;
}

/** `--port N --model PATH`, the token from the environment (DETECTOR_TOKEN), never from the arguments. */
export function parseDetectorArgs(argv: readonly string[], env: NodeJS.ProcessEnv): DetectorArgs {
  let port: number | null = null;
  let model: string | null = null;
  for (let i = 0; i < argv.length; i += 2) {
    const k = argv[i];
    const v = argv[i + 1];
    if (v === undefined) throw new RangeError('detector: missing value');
    if (k === '--port') port = Number(v);
    else if (k === '--model') model = v;
    else throw new RangeError('detector: unknown argument');
  }
  if (port === null || !Number.isInteger(port) || port < 1 || port > 65535) throw new RangeError('detector: bad port');
  if (model === null || model.length === 0 || model.length > 1024 || model.includes('\0')) throw new RangeError('detector: bad model path');
  const token = env.DETECTOR_TOKEN ?? '';
  if (!TOKEN_RE.test(token)) throw new RangeError('detector: bad token');
  return { port, model, token };
}
