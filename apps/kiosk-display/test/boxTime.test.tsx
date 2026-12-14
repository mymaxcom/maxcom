import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/preact';
import { useBoxState } from '../src/data/boxState.ts';
import { useNow } from '../src/data/clock.ts';
import { resetBoxTimeForTest } from '../src/data/boxTime.ts';

const MIN = 60_000;
const START = Date.parse('2026-11-03T07:52:00.000Z');

/** A TV beside a box: `off` is the box's clock minus the TV's clock, `delay` how long an answer takes, `down` no answer. */
const box = { off: 0, delay: 20, down: false, once: null as null | { off?: number; delay?: number } };
let polls = 0;
const fetchBox = (async () => {
  polls += 1;
  const { off, delay } = { off: box.off, delay: box.delay, ...box.once };
  box.once = null;
  if (box.down) throw new TypeError('box off');
  // the box reads its clock at the start: a slow answer carries an old time
  const serverTime = new Date(Date.now() + off).toISOString();
  await new Promise((r) => setTimeout(r, delay));
  return new Response(JSON.stringify({ boxId: '0123456789abcdef', state: 'active', serverTime }));
}) as unknown as typeof fetch;

const tv = () => renderHook(() => {
  useBoxState({ fetchImpl: fetchBox });
  return useNow();
});
const run = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
/** The time on the TV is its own clock plus `ms` (the screen ticks once a second, so it may be one second old). */
const expectShift = (r: ReturnType<typeof tv>, ms: number): void => {
  expect(Math.abs(r.result.current.getTime() - Date.now() - ms)).toBeLessThan(1100);
};

beforeEach(() => {
  vi.useFakeTimers({ now: START });
  window.history.replaceState(null, '', '/');
  sessionStorage.clear();
  resetBoxTimeForTest();
  Object.assign(box, { off: 0, delay: 20, down: false, once: null });
  polls = 0;
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  sessionStorage.clear();
  resetBoxTimeForTest();
  window.history.replaceState(null, '', '/');
});

describe('the TV counts on the box time (M14)', () => {
  it.each([['slow', 7 * MIN], ['five hours behind (no clock battery)', 5 * 60 * MIN], ['fast', -4 * MIN]])('a TV whose clock is %s is corrected within half a minute', async (_n, off) => {
    box.off = off;
    const r = tv();
    await run(30_000);
    expectShift(r, off);
    expect(r.result.current.getTime() % 1000).toBeLessThan(50);
  });

  it('a TV whose clock is right is never touched, also by a second of difference or slow answers', async () => {
    const r = tv();
    for (const [off, delay] of [[0, 20], [900, 20], [-900, 20], [0, 1800], [0, 7000]] as const) {
      Object.assign(box, { off, delay });
      await run(6 * MIN);
      expect(Math.abs(r.result.current.getTime() - Date.now())).toBeLessThan(1000);
    }
    expect(sessionStorage.length).toBe(0);
  });

  it('one wrong or slow answer changes nothing', async () => {
    const r = tv();
    await run(2 * MIN);
    for (const once of [{ off: 3 * 60 * MIN }, { off: -5 * MIN }, { delay: 30_000 }]) {
      box.once = once;
      for (let i = 0; i < 240; i++) {
        await run(1000);
        expectShift(r, 0);
      }
    }
  });

  it('answers that do not agree with each other change nothing', async () => {
    const r = tv();
    for (let i = 0; i < 30; i++) {
      box.off = (i % 2 ? 1 : 2) * 5 * MIN;
      await run(5020);
      expectShift(r, 0);
    }
  });

  it('a corrected TV keeps the right time with the box off, also after the daily reload', async () => {
    box.off = 7 * MIN;
    const r = tv();
    await run(30_000);
    box.down = true;
    await run(60 * MIN);
    expectShift(r, 7 * MIN);
    r.unmount();
    resetBoxTimeForTest(); // the page is loaded again: only what the browser keeps is left
    expectShift(tv(), 7 * MIN);
  });

  it('the TV own clock being set right ends the correction at once, also with the box off', async () => {
    box.off = 7 * MIN;
    const r = tv();
    await run(30_000);
    box.down = true;
    vi.setSystemTime(Date.now() + 7 * MIN);
    await run(2000);
    expectShift(r, 0);
  });

  it('a box that lost hours (no clock battery, no Internet yet) does not take a TV back with it', async () => {
    box.off = -3 * 60 * MIN;
    const r = tv();
    await run(10 * MIN);
    expectShift(r, 0);
    // and it is not asked every few seconds for ever
    expect(polls).toBeLessThan(15);
  });

  it('follows the box back when the box own clock is put right', async () => {
    box.off = 20 * MIN;
    const r = tv();
    await run(30_000);
    expectShift(r, 20 * MIN);
    box.off = 0;
    await run(3 * MIN);
    expectShift(r, 0);
  });

  it('a proof page with a fixed ?now= keeps it', async () => {
    window.history.replaceState(null, '', '/?now=2026-11-03T15:52:00%2B08:00');
    box.off = 7 * MIN;
    const r = tv();
    await run(30_000);
    expectShift(r, 0);
  });
});
