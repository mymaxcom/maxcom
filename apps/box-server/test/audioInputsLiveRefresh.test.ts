import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AudioInputs } from '../src/live/audioInputs.ts';
import type { Runner } from '../src/live/audioInputs.ts';

const WITH_MIC = ['[in#0 @ 1] "Microphone Array (Test Digital Microphones)" (audio)', 'Error opening input file dummy.', ''].join('\r\n');
const NO_MIC = ['[in#0 @ 1] "Integrated Camera" (video)', 'Error opening input file dummy.', ''].join('\r\n');

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

function rig(live: () => boolean) {
  let output = WITH_MIC;
  const calls = { n: 0 };
  const run: Runner = async () => {
    calls.n++;
    return { ok: false, output } as Awaited<ReturnType<Runner>>;
  };
  const inputs = new AudioInputs({ ffmpegPath: () => 'ffmpeg', platform: 'windows', run, isLive: live });
  return { inputs, calls, unplug: () => void (output = NO_MIC) };
}

describe('V7: during a live the box microphone list is looked at again', () => {
  it('a microphone unplugged mid-live shows as gone to the check that lifts a bench', async () => {
    const r = rig(() => true);
    await r.inputs.list();
    expect(r.inputs.boxInput()).not.toBeNull();
    r.unplug();
    await vi.advanceTimersByTimeAsync(70_000);
    expect(r.inputs.boxInput()).toBeNull();
    r.inputs.stopLiveRefresh();
  });

  it('with no live running nothing is listed in the background', async () => {
    const r = rig(() => false);
    await r.inputs.list();
    const n = r.calls.n;
    await vi.advanceTimersByTimeAsync(120_000);
    expect(r.calls.n).toBe(n);
    r.inputs.stopLiveRefresh();
  });

  it('after stopLiveRefresh the timer never calls isLive again, and an isLive that throws never escapes', async () => {
    let calls = 0;
    const r = rig(() => {
      calls++;
      throw new Error('database is not open');
    });
    await vi.advanceTimersByTimeAsync(31_000); // the callback ran and threw: nothing escaped
    expect(calls).toBe(1);
    r.inputs.stopLiveRefresh();
    await vi.advanceTimersByTimeAsync(120_000);
    expect(calls).toBe(1);
  });
});
