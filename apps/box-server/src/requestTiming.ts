import { appendFile, mkdir, rename, stat } from 'node:fs/promises';
import { join } from 'node:path';
import type { FastifyInstance } from 'fastify';
import type { LoopDelayReader } from './live/loopDelay.ts';

/*
 * The per-request timing log of the Box (design-box-capability.md): one line per answered request with the method,
 * the route PATTERN, the status, the milliseconds and the event-loop delay of that moment. Never the path asked, a
 * query string, a header, a body, a token or a camera address. On always and cheap: the hook only pushes a short line
 * into a bounded buffer; a timer writes the buffer out, never awaited by a request. One older file is kept.
 */

export function requestLogPath(dataDir: string): string {
  return join(dataDir, 'logs', 'requests.log');
}

export interface RequestTimingOptions {
  dataDir: string;
  loopDelay: LoopDelayReader;
  /** The file rolls over past this size (default 2 MB). */
  maxBytes?: number;
  /** The buffer is written out this often (default 2 s). */
  flushMs?: number;
  /** Lines held between two writes at most (default 2000); more are dropped and counted. */
  maxBuffered?: number;
  now?: () => Date;
}

const FIELD = /[^A-Za-z0-9/:_.*-]/g;

export class RequestTimingLog {
  private readonly o: RequestTimingOptions;
  private readonly path: string;
  private buf: string[] = [];
  private writing: Promise<void> = Promise.resolve();
  private size: number | null = null;
  private timer: NodeJS.Timeout | null = null;
  /** Lines lost to a full buffer or a failed write. */
  dropped = 0;

  constructor(o: RequestTimingOptions) {
    this.o = o;
    this.path = requestLogPath(o.dataDir);
    this.timer = setInterval(() => this.flush(), o.flushMs ?? 2_000);
    this.timer.unref();
  }

  /** Adds one line; never throws, never waits. */
  record(method: string, route: string, status: number, ms: number): void {
    try {
      if (this.buf.length >= (this.o.maxBuffered ?? 2_000)) {
        this.dropped++;
        return;
      }
      const loop = this.o.loopDelay.p99Ms();
      const at = (this.o.now ?? (() => new Date()))().toISOString();
      const m = method.slice(0, 10).replace(FIELD, '_');
      const r = route.slice(0, 120).replace(FIELD, '_') || '-';
      const s = Number.isInteger(status) ? status : 0;
      const t = Number.isFinite(ms) ? Math.round(ms * 10) / 10 : -1;
      this.buf.push(`${at} ${m} ${r} ${s} ${t}ms loop=${loop === null ? '-' : loop}\n`);
    } catch {
      this.dropped++;
    }
  }

  /** Starts writing what is buffered (chained after any write in progress); never throws. */
  flush(): void {
    if (this.buf.length === 0) return;
    const text = this.buf.join('');
    this.buf = [];
    this.writing = this.writing.then(() => this.write(text)).catch(() => undefined);
  }

  /** Resolves when every write started so far has ended. */
  idle(): Promise<void> {
    return this.writing;
  }

  /** Writes what is left and stops the timer. */
  async close(): Promise<void> {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
    this.flush();
    await this.writing;
  }

  private async write(text: string): Promise<void> {
    const max = this.o.maxBytes ?? 2 * 1024 * 1024;
    const len = Buffer.byteLength(text);
    try {
      await mkdir(join(this.o.dataDir, 'logs'), { recursive: true, mode: 0o700 });
      if (this.size === null) {
        try {
          this.size = (await stat(this.path)).size;
        } catch {
          this.size = 0;
        }
      }
      if (this.size > 0 && this.size + len > max) {
        try {
          await rename(this.path, `${this.path}.1`);
        } catch {
          /* rotation is best effort */
        }
        this.size = 0;
      }
      await appendFile(this.path, text, { mode: 0o600 });
      this.size += len;
    } catch {
      this.dropped += text.split('\n').length - 1;
      this.size = null;
    }
  }
}

/** One line per answered request (the route pattern Fastify matched; `-` when none did). */
export function registerRequestTiming(app: FastifyInstance, log: RequestTimingLog): void {
  app.addHook('onResponse', (request, reply, done) => {
    try {
      const route = request.routeOptions?.url;
      log.record(request.method, typeof route === 'string' && route !== '' ? route : '-', reply.statusCode, reply.elapsedTime);
    } catch {
      /* the log never touches a request */
    }
    done();
  });
}
