import { afterEach, describe, expect, it } from 'vitest';
import { LoopDelayMonitor } from '../src/live/loopDelay.ts';

/* The guard judges the Box "slow" on the p90 of a second, so one pause (a database write, an image resize) is not
   "Box slow" while a loop that is late all second is (audit 2, M2). */

let monitor: LoopDelayMonitor | null = null;
afterEach(() => {
  monitor?.stop();
  monitor = null;
});

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
function block(ms: number): void {
  const end = Date.now() + ms;
  while (Date.now() < end) { /* a synchronous pause */ }
}

describe('LoopDelayMonitor p90', () => {
  it('one 150 ms pause in a second moves the p99 but not the p90', async () => {
    monitor = new LoopDelayMonitor();
    monitor.start();
    await sleep(300);
    block(150);
    await sleep(1_300);
    expect(monitor.p90Ms()).not.toBeNull();
    expect(monitor.p90Ms()!).toBeLessThan(100);
  });

  it('a loop that is late all through the second reads high on the p90', async () => {
    monitor = new LoopDelayMonitor();
    monitor.start();
    const end = Date.now() + 1_600;
    while (Date.now() < end) {
      block(150);
      await sleep(5);
    }
    await sleep(50);
    expect(monitor.p90Ms()!).toBeGreaterThanOrEqual(100);
  });
});
