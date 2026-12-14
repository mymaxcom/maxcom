import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createLinkWork } from '../src/link/work.ts';

const MIN = 60_000;

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

function follower() {
  const finish = vi.fn<(outcome: string) => void>();
  const session = { id: 'L'.repeat(32), role: 'scan', answers: { master: 'show' }, peerHello: {}, ownHello: {} } as never;
  const work = createLinkWork({
    sessions: () => ({ markWorking: () => true, current: () => ({ id: 'L'.repeat(32) }), finish }) as never,
    now: () => new Date(),
  } as never);
  work.onAgreed(session);
  return { work, finish };
}

describe('H5: the box that gives its store waits as long as the other box keeps calling', () => {
  it('ends the wait when the peer is silent for 10 minutes', () => {
    const { finish } = follower();
    vi.advanceTimersByTime(11 * MIN);
    expect(finish).toHaveBeenCalledWith('failed');
  });

  it('does not end the session while the peer keeps calling past 10 minutes', () => {
    const { work, finish } = follower();
    for (let i = 0; i < 6; i++) {
      vi.advanceTimersByTime(8 * MIN);
      work.peerActive('L'.repeat(32));
    }
    expect(finish).not.toHaveBeenCalled();
    vi.advanceTimersByTime(11 * MIN);
    expect(finish).toHaveBeenCalledWith('failed');
  });
});

describe('H5: bytes taken by the peer count as activity', () => {
  it('touches at most once per interval while data flows, never when stalled', async () => {
    const { PassThrough } = await import('node:stream');
    const { countActivity } = await import('../src/link/work.ts');
    let t = 0;
    const touch = vi.fn();
    const s = new PassThrough();
    countActivity(s, touch, 5000, () => t);
    s.write('a'); await Promise.resolve();
    t = 1000; s.write('b'); await Promise.resolve();
    expect(touch).not.toHaveBeenCalled();
    t = 6000; s.write('c'); await Promise.resolve();
    t = 7000; s.write('d'); await Promise.resolve();
    expect(touch).toHaveBeenCalledTimes(1);
    // stalled: no data, no touch, and the wait still ends
    vi.advanceTimersByTime(60 * MIN);
    expect(touch).toHaveBeenCalledTimes(1);
  });
});
