import { monitorEventLoopDelay } from 'node:perf_hooks';

/*
 * The event-loop delay of this process, read cheaply by the per-request timing log and the live guard: one histogram,
 * rolled each second, keeps the p99 and the p90 of the last whole second. The p99 of a second of about 50 samples is its
 * largest sample, so the guard reads the p90: one pause is not a slow Box, a loop that is late all second is. The
 * histogram is native code; the roll is one timer that does not hold the process open.
 */

export interface LoopDelayReader {
  /** p99 of the last whole second, in ms; null before the first second has passed. */
  p99Ms(): number | null;
  /** p90 of the last whole second, in ms (the guard's reading); null before the first second has passed. */
  p90Ms?(): number | null;
}

const ROLL_MS = 1_000;

function toMs(ns: number): number {
  return Math.round((ns / 1e6) * 10) / 10;
}

export class LoopDelayMonitor implements LoopDelayReader {
  private readonly h: ReturnType<typeof monitorEventLoopDelay>;
  private timer: NodeJS.Timeout | null = null;
  private last: number | null = null;
  private last90: number | null = null;

  constructor() {
    this.h = monitorEventLoopDelay({ resolution: 20 });
  }

  start(): void {
    if (this.timer !== null) return;
    this.h.enable();
    this.timer = setInterval(() => this.roll(), ROLL_MS);
    this.timer.unref();
  }

  stop(): void {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
    this.h.disable();
  }

  p99Ms(): number | null {
    return this.last;
  }

  p90Ms(): number | null {
    return this.last90;
  }

  private roll(): void {
    try {
      // an empty histogram (a blocked second has no sample yet) reads 0: keep the maximum then
      const p = this.h.count > 0 ? this.h.percentile(99) : this.h.max;
      const p90 = this.h.count > 0 ? this.h.percentile(90) : this.h.max;
      this.last = Number.isFinite(p) ? toMs(p) : null;
      this.last90 = Number.isFinite(p90) ? toMs(p90) : null;
      this.h.reset();
    } catch {
      this.last = null;
      this.last90 = null;
    }
  }
}

let shared: LoopDelayMonitor | null = null;

/** The one monitor of this process, started on first use. */
export function sharedLoopDelay(): LoopDelayMonitor {
  if (shared === null) {
    shared = new LoopDelayMonitor();
    shared.start();
  }
  return shared;
}

/** A histogram for one measurement (the trial): p99 and max of everything since it was made, in ms. */
export function startLoopDelayWindow(): { finish(): { p99Ms: number | null; maxMs: number | null } } {
  const h = monitorEventLoopDelay({ resolution: 10 });
  h.enable();
  return {
    finish() {
      h.disable();
      if (h.count === 0) return { p99Ms: null, maxMs: null };
      return { p99Ms: toMs(h.percentile(99)), maxMs: toMs(h.max) };
    },
  };
}
