import { afterEach, describe, expect, it, vi } from 'vitest';
import { startLiveHarness } from './support/liveHarness.ts';

/** V7 follow-up: the background list refresh of the box microphones stops with the app and never throws after it. */

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('a closed app leaves no running timer behind', () => {
  it('thirty seconds and more after close, nothing throws out of a timer', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    const errors: unknown[] = [];
    const on = (e: unknown): void => void errors.push(e);
    process.on('uncaughtException', on);
    process.on('unhandledRejection', on);
    try {
      const h = await startLiveHarness();
      await h.close();
      await vi.advanceTimersByTimeAsync(120_000);
      await new Promise((r) => setImmediate(r));
      expect(errors).toEqual([]);
    } finally {
      process.off('uncaughtException', on);
      process.off('unhandledRejection', on);
    }
  });
});
