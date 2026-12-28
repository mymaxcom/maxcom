import { describe, expect, it } from 'vitest';
import { PIP_PATHS } from '../src/live/pipCompositor.ts';
import type { PipLayout, PipStatus } from '../src/live/pipCompositor.ts';
import { PIP_EXTRA_DELAY_MS, PIP_OUT, PipCapabilityCache, PipRefusal, PipSession } from '../src/live/pipSession.ts';
import type { PipCompositorLike, PipSessionOptions } from '../src/live/pipSession.ts';
import type { SourceLookup } from '../src/live/sourceSelect.ts';
import type { PipCapability } from '../src/live/pipProbe.ts';

const A = 's11111111';
const B = 's22222222';
const C = 's33333333';
const URL_B = 'rtsp://camuser:Cam-Pa55word9@10.168.1.62:554/b';

class FakeCompositor implements PipCompositorLike {
  calls: string[] = [];
  started: PipLayout | null = null;
  st: PipStatus = { state: 'two', smallLost: false, launches: 1, lastGapMs: null, encoderLaunches: 1, fps: 25, repeatedMain: 0, swapMs: null, framing: null };
  start(l: PipLayout): void {
    this.calls.push('start');
    this.started = l;
  }
  setCorner(c: string): void {
    this.calls.push(`corner ${c}`);
  }
  hideSmall(): void {
    this.calls.push('hide');
  }
  showSmall(): void {
    this.calls.push('show');
  }
  swap(): void {
    this.calls.push('swap');
  }
  setSmall(p: string | null): void {
    this.calls.push(`small ${p ?? 'off'}`);
  }
  status(): PipStatus {
    return this.st;
  }
  reframe(): void {
    this.calls.push('reframe');
  }
  async stop(): Promise<void> {
    this.calls.push('stop');
  }
}

const lookup: SourceLookup = {
  camera: (id) => (id === A || id === B || id === C ? ({ get: () => ({ url: URL_B }), lastTest: null } as never) : null),
  pull: (id, transport) => (id === A || id === B || id === C ? { patch: { source: `${URL_B}#${id}`, sourceOnDemand: false, rtspTransport: transport }, secrets: ['Cam-Pa55word9'] } : null),
  name: (id) => ({ [A]: 'Dewan', [B]: 'Slaid', [C]: 'Pintu' })[id] ?? '',
  offered: (id) => id !== C,
};

function rig(over: Partial<PipSessionOptions> = {}, cap: PipCapability | null = { ok: true }) {
  const compositor = new FakeCompositor();
  const patches: Array<{ name: string; patch: Record<string, unknown> }> = [];
  const secrets: string[] = [];
  let t = 1_000;
  const pip = new PipSession({
    compositor,
    api: () => ({ pathsPatch: async (name, patch) => void patches.push({ name, patch }) }),
    lookup: () => lookup,
    capability: () => cap,
    now: () => t,
    secrets: (v) => void secrets.push(...v),
    // each wait of a swap moves the clock on and, when told to, lets the frame clock report the swap
    sleep: async (ms) => {
      t += ms;
      sleepHook?.();
    },
    ...over,
  });
  let sleepHook: (() => void) | null = null;
  return { pip, compositor, patches, secrets, setSleepHook: (f: () => void) => void (sleepHook = f), tick: (ms: number) => void (t += ms) };
}

describe('PipSession', () => {
  it('canPip says why not: no answer or a failed trial is encoder, android is android, a pass is ok', () => {
    expect(rig({}, null).pip.canPip()).toEqual({ ok: false, reason: 'encoder' });
    expect(rig({}, { ok: false, reason: 'android' }).pip.canPip()).toEqual({ ok: false, reason: 'android' });
    expect(rig({}, { ok: false, reason: 'encoder' }).pip.canPip()).toEqual({ ok: false, reason: 'encoder' });
    expect(rig().pip.canPip()).toEqual({ ok: true });
  });

  it('b9 begin pulls the small source to surau-cam2 and starts NO frame clock: the join keeps the main picture path, and the secrets reach the log', async () => {
    const { pip, compositor, patches, secrets } = rig();
    expect(pip.picturePath()).toBeNull();
    expect(pip.extraDelayMs()).toBe(0);
    await pip.begin({ path: 'surau-cam', ref: A }, B, 'tr');
    expect(patches).toEqual([{ name: 'surau-cam2', patch: { source: `${URL_B}#${B}`, sourceOnDemand: false, rtspTransport: 'tcp' } }]);
    expect(compositor.calls).toEqual([]);
    expect(secrets).toContain('Cam-Pa55word9');
    expect(pip.active()).toBe(true);
    expect(pip.picturePath()).toBeNull();
    expect(pip.clockOn()).toBe(false);
    expect(pip.extraDelayMs()).toBe(0);
    expect(pip.smallSourceId()).toBe(B);
    expect(pip.mainRef()).toBe(A);
    expect(pip.smallPlayerPath()).toBe(PIP_PATHS.small);
    expect(pip.tvSmall()).toEqual({ key: expect.stringContaining(B), corner: 'tr', swapped: false, layout: 'corner' });
  });

  it('b9 begin with preacher framing starts the frame clock over the main camera with NO small picture; the join reads surau-pip', async () => {
    const { pip, compositor } = rig();
    await pip.begin({ path: 'surau-cam', ref: A }, B, 'tr', { framingModel: 'p.onnx' });
    expect(compositor.started).toEqual({ mainPath: 'surau-cam', smallPath: null, corner: 'tr', out: { ...PIP_OUT }, framingModel: 'p.onnx' });
    expect(pip.picturePath()).toBe('surau-pip');
    expect(pip.extraDelayMs()).toBe(PIP_EXTRA_DELAY_MS);
    expect(pip.clockOn()).toBe(true);
    // the small picture is still there for the TV
    expect(pip.tvSmall()).toMatchObject({ corner: 'tr', swapped: false });
    await pip.apply({ small: null }, { mainRef: A });
    await pip.apply({ small: B }, { mainRef: A });
    await pip.apply({ corner: 'tl', show: false }, { mainRef: A });
    await pip.apply({ show: true }, { mainRef: A });
    expect(compositor.calls).toEqual(['start']);
  });

  it('begin refuses before anything starts: same picture, unknown or hidden source, a box that cannot', async () => {
    const r = rig();
    await expect(r.pip.begin({ path: 'surau-cam', ref: A }, A, 'br')).rejects.toMatchObject({ code: 'picture_same' });
    await expect(r.pip.begin({ path: 'surau-cam', ref: A }, 's99999999', 'br')).rejects.toMatchObject({ code: 'source_not_found' });
    await expect(r.pip.begin({ path: 'surau-cam', ref: A }, C, 'br')).rejects.toMatchObject({ code: 'camera_off' });
    await expect(rig({}, { ok: false, reason: 'encoder' }).pip.begin({ path: 'surau-cam', ref: A }, B, 'br')).rejects.toBeInstanceOf(PipRefusal);
    expect(r.compositor.calls).toEqual([]);
    expect(r.patches).toEqual([]);
    expect(r.pip.picturePath()).toBeNull();
  });

  it('b9 corner, hide and show are state only: no command to a frame clock; the TV is told only while the small picture is shown', async () => {
    const { pip, compositor } = rig();
    await pip.begin({ path: 'surau-cam', ref: A }, B, 'br');
    await pip.apply({ corner: 'tl' }, { mainRef: A });
    await pip.apply({ show: false }, { mainRef: A });
    expect(pip.status((r) => r)).toMatchObject({ corner: 'tl', show: false, small: { ref: B, state: 'hidden' } });
    expect(pip.tvSmall()).toBeNull();
    await pip.apply({ show: true }, { mainRef: A });
    expect(compositor.calls).toEqual([]);
    expect(pip.status((r) => r)).toMatchObject({ corner: 'tl', show: true, small: { ref: B, state: 'received' } });
    expect(pip.tvSmall()).toMatchObject({ corner: 'tl', swapped: false });
  });

  it('a hidden small picture does not raise the lost state; a lost one (told by the session) shows as lost while it is shown', async () => {
    const { pip } = rig();
    await pip.begin({ path: 'surau-cam', ref: A }, B, 'br');
    pip.setSmallLost(true);
    expect(pip.smallLost()).toBe(true);
    expect(pip.status((r) => r).small).toMatchObject({ state: 'lost' });
    await pip.apply({ show: false }, { mainRef: A });
    expect(pip.smallLost()).toBe(false);
    expect(pip.status((r) => r).small).toMatchObject({ state: 'hidden' });
    pip.setSmallLost(false);
    await pip.apply({ show: true }, { mainRef: A });
    expect(pip.smallLost()).toBe(false);
  });

  it('b9 swap is immediate state: main and small change places at once, no command, no wait, surau-cam2 untouched, a second swap swaps back', async () => {
    const { pip, compositor, patches } = rig();
    await pip.begin({ path: 'surau-cam', ref: A }, B, 'br');
    patches.length = 0;
    const key = pip.tvSmall()!.key;
    await pip.apply({ swap: true }, { mainRef: A });
    expect(compositor.calls).toEqual([]);
    expect(pip.mainRef()).toBe(B);
    expect(pip.smallSourceId()).toBe(A);
    expect(pip.isSwapped()).toBe(true);
    expect(pip.status((r) => r).small).toMatchObject({ ref: A });
    expect(pip.tvSmall()).toEqual({ key, corner: 'br', swapped: true, layout: 'corner' });
    // the picture the TV's second player reads is the same after a swap
    expect(pip.smallPlayerPath()).toBe(PIP_PATHS.small);
    expect(patches).toEqual([]);
    expect(pip.picturePath()).toBeNull();
    await pip.apply({ swap: true }, { mainRef: A });
    expect(pip.mainRef()).toBe(A);
    expect(pip.isSwapped()).toBe(false);
    expect(pip.tvSmall()!.swapped).toBe(false);
  });

  it('a small picture chosen again: surau-cam2 is pointed at it, the TV key changes; the same as main is picture_same', async () => {
    const { pip, compositor, patches } = rig();
    await pip.begin({ path: 'surau-cam', ref: A }, B, 'br');
    patches.length = 0;
    await expect(pip.apply({ small: A }, { mainRef: A })).rejects.toMatchObject({ code: 'picture_same' });
    await pip.apply({ small: 's33333333' }, { mainRef: A }).catch(() => undefined);
    expect(patches).toEqual([]);
    // C is not offered: refused with nothing changed
    expect(pip.smallSourceId()).toBe(B);
    const r = rig({ lookup: () => ({ ...lookup, offered: () => true }) });
    await r.pip.begin({ path: 'surau-cam', ref: A }, B, 'br');
    r.patches.length = 0;
    const before = r.pip.tvSmall()!.key;
    await r.pip.apply({ small: C }, { mainRef: A });
    expect(r.patches.map((p) => p.name)).toEqual(['surau-cam2']);
    expect(r.compositor.calls).toEqual([]);
    expect(r.pip.smallSourceId()).toBe(C);
    expect(r.pip.tvSmall()!.key).not.toBe(before);
    expect(compositor.calls).toEqual([]);
  });

  it('small null takes the small picture away: surau-cam2 is freed, the TV is told nothing, a small picture again goes in by state', async () => {
    const { pip, compositor, patches } = rig();
    await pip.begin({ path: 'surau-cam', ref: A }, B, 'br');
    patches.length = 0;
    await pip.apply({ small: null }, { mainRef: A });
    expect(compositor.calls).toEqual([]);
    expect(patches).toEqual([{ name: 'surau-cam2', patch: { source: 'publisher' } }]);
    expect(pip.smallSourceId()).toBeNull();
    expect(pip.smallPlayerPath()).toBeNull();
    expect(pip.tvSmall()).toBeNull();
    expect(pip.status((r) => r)).toMatchObject({ small: null, show: false });
    await pip.apply({ small: B }, { mainRef: A });
    expect(pip.tvSmall()).toMatchObject({ swapped: false });
    expect(compositor.calls).toEqual([]);
  });

  it('a small picture taken away or replaced while swapped puts the swap back first', async () => {
    const { pip } = rig({ lookup: () => ({ ...lookup, offered: () => true }) });
    await pip.begin({ path: 'surau-cam', ref: A }, B, 'br');
    await pip.apply({ swap: true }, { mainRef: A });
    await pip.apply({ small: C }, { mainRef: A });
    expect(pip.isSwapped()).toBe(false);
    expect(pip.mainRef()).toBe(A);
    expect(pip.smallSourceId()).toBe(C);
    await pip.apply({ swap: true }, { mainRef: A });
    await pip.apply({ small: null }, { mainRef: A });
    expect(pip.isSwapped()).toBe(false);
    expect(pip.mainRef()).toBe(A);
  });

  it('a start with framing and no small picture runs the clock for the main picture alone; apply on a session that is off is refused', async () => {
    const { pip, compositor } = rig();
    await expect(pip.apply({ corner: 'tl' }, { mainRef: A })).rejects.toMatchObject({ code: 'pip_unavailable' });
    await pip.begin({ path: 'surau-cam', ref: A }, null, 'br', { framingModel: 'p.onnx' });
    expect(compositor.started?.smallPath).toBeNull();
    expect(pip.status((r) => r).small).toBeNull();
    expect(pip.tvSmall()).toBeNull();
    await expect(pip.apply({ swap: true }, { mainRef: A })).rejects.toMatchObject({ code: 'bad_request' });
  });

  it('end stops the frame clock once (when there was one), switches the join path off and is safe twice; stepDown drops only the clock', async () => {
    const { pip, compositor } = rig();
    await pip.begin({ path: 'surau-cam', ref: A }, B, 'br', { framingModel: 'p.onnx' });
    await pip.end();
    await pip.end();
    expect(compositor.calls.filter((c) => c === 'stop')).toHaveLength(1);
    expect(pip.picturePath()).toBeNull();
    expect(pip.extraDelayMs()).toBe(0);
    expect(pip.active()).toBe(false);
    // no clock: nothing to stop
    const n = rig();
    await n.pip.begin({ path: 'surau-cam', ref: A }, B, 'br');
    await n.pip.end();
    expect(n.compositor.calls).toEqual([]);
    // the clock failed: the join goes back to the main path; the small picture stays on for the TV
    const r = rig();
    await r.pip.begin({ path: 'surau-cam', ref: A }, B, 'br', { framingModel: 'p.onnx' });
    r.pip.stepDown();
    expect(r.pip.picturePath()).toBeNull();
    expect(r.compositor.calls).toContain('stop');
    expect(r.pip.active()).toBe(true);
    expect(r.pip.tvSmall()).toMatchObject({ corner: 'br' });
  });

  it('a new main camera tells the frame clock to read its picture size again (gate fix M1); the same one does not', async () => {
    const { pip, compositor } = rig({ lookup: () => ({ ...lookup, offered: () => true }) });
    await pip.begin({ path: 'surau-cam', ref: A }, B, 'br', { framingModel: 'p.onnx' });
    pip.noteMain(A);
    expect(compositor.calls).not.toContain('reframe');
    pip.noteMain(C);
    expect(compositor.calls.filter((c) => c === 'reframe')).toHaveLength(1);
  });

  it('stepDown of a clock with no small picture ends the session and lets surau-cam2 go (gate fix M5)', async () => {
    const r = rig({ lookup: () => ({ ...lookup, offered: () => true }) });
    await r.pip.begin({ path: 'surau-cam', ref: A }, B, 'br', { framingModel: 'p.onnx' });
    await r.pip.apply({ small: null }, { mainRef: A });
    r.patches.length = 0;
    r.pip.stepDown();
    expect(r.pip.active()).toBe(false);
  });

  it('changeMain: not swapped it is for the caller to patch surau-cam; swapped it patches surau-cam2; the small picture is refused', async () => {
    const { pip, patches } = rig({ lookup: () => ({ ...lookup, offered: () => true }) });
    await pip.begin({ path: 'surau-cam', ref: A }, B, 'br');
    patches.length = 0;
    await expect(pip.changeMain(B)).rejects.toMatchObject({ code: 'picture_same' });
    expect(await pip.changeMain(C)).toBe(false);
    pip.noteMain(C);
    expect(pip.mainRef()).toBe(C);
    expect(patches).toEqual([]);
    await pip.apply({ swap: true }, { mainRef: C });
    expect(pip.mainRef()).toBe(B);
    const key = pip.tvSmall()!.key;
    expect(await pip.changeMain(A)).toBe(true);
    expect(patches.map((p) => p.name)).toEqual(['surau-cam2']);
    expect(pip.mainRef()).toBe(A);
    // the second player's source changed: the TV reconnects it
    expect(pip.tvSmall()!.key).not.toBe(key);
  });

  it('the phone as the small picture: the TV reads surau-in and the key differs from a saved source', async () => {
    const a = rig();
    await a.pip.begin({ path: 'surau-cam', ref: A }, 'phone', 'br');
    expect(a.patches).toEqual([]);
    expect(a.pip.smallPlayerPath()).toBe('surau-in');
    const b = rig();
    await b.pip.begin({ path: 'surau-cam', ref: A }, B, 'br');
    expect(a.pip.tvSmall()!.key).not.toBe(b.pip.tvSmall()!.key);
  });
});

describe('PipCapabilityCache', () => {
  it('abort stops a running trial and drops its answer; the trial is run again later (gate fix Q3)', async () => {
    let t = 0;
    let calls = 0;
    const seen: AbortSignal[] = [];
    const cache = new PipCapabilityCache(
      (_p, signal) =>
        new Promise<PipCapability>((resolve) => {
          calls++;
          seen.push(signal!);
          signal!.addEventListener('abort', () => resolve({ ok: true }));
        }),
      () => t,
    );
    expect(cache.peek('f', () => true)).toBeNull();
    await new Promise((r) => setTimeout(r, 0));
    await cache.abort();
    expect(seen[0]!.aborted).toBe(true);
    expect(cache.peek('f', () => false)).toBeNull();
    expect(cache.peek('f', () => true)).toBeNull();
    await new Promise((r) => setTimeout(r, 0));
    expect(calls).toBe(2);
  });

  it('asks once, keeps a pass, and does not start while a live is open', async () => {
    let asked = 0;
    let t = 0;
    const cache = new PipCapabilityCache(async () => (asked++, { ok: true }), () => t);
    expect(cache.peek('ff', () => false)).toBeNull();
    expect(asked).toBe(0);
    expect(cache.peek('ff', () => true)).toBeNull();
    expect(cache.peek('ff', () => true)).toBeNull();
    await new Promise((r) => setTimeout(r, 5));
    expect(cache.peek('ff', () => true)).toEqual({ ok: true });
    t += 3_600_000;
    expect(cache.peek('ff', () => true)).toEqual({ ok: true });
    expect(asked).toBe(1);
  });

  it('a trial that said encoder (or threw) is tried again after the wait; android is final', async () => {
    let asked = 0;
    let t = 0;
    const cache = new PipCapabilityCache(
      async () => {
        asked++;
        if (asked === 1) throw new Error('boom');
        return asked === 2 ? { ok: false, reason: 'encoder' } : { ok: true };
      },
      () => t,
      1000,
    );
    cache.peek('ff', () => true);
    await new Promise((r) => setTimeout(r, 5));
    expect(cache.peek('ff', () => true)).toEqual({ ok: false, reason: 'encoder' });
    expect(asked).toBe(1);
    t += 1001;
    cache.peek('ff', () => true);
    await new Promise((r) => setTimeout(r, 5));
    expect(cache.peek('ff', () => true)).toEqual({ ok: false, reason: 'encoder' });
    t += 1001;
    cache.peek('ff', () => true);
    await new Promise((r) => setTimeout(r, 5));
    expect(cache.peek('ff', () => true)).toEqual({ ok: true });
    const android = new PipCapabilityCache(async () => ({ ok: false, reason: 'android' }), () => t, 1);
    android.peek('ff', () => true);
    await new Promise((r) => setTimeout(r, 5));
    t += 100;
    expect(android.peek('ff', () => true)).toEqual({ ok: false, reason: 'android' });
  });

  it('after an encoder answer it retries at 30 s, 60 s, 2 min, then every retryMs; never two trials at once', async () => {
    let t = 0;
    let asked = 0;
    let inFlight = 0;
    let maxInFlight = 0;
    const cache = new PipCapabilityCache(
      async () => {
        asked++;
        inFlight++;
        maxInFlight = Math.max(maxInFlight, inFlight);
        await new Promise((r) => setTimeout(r, 2));
        inFlight--;
        return { ok: false, reason: 'encoder' };
      },
      () => t,
    );
    const settle = (): Promise<void> => new Promise((r) => setTimeout(r, 10));
    const ask = async (): Promise<void> => {
      cache.peek('ff', () => true);
      cache.peek('ff', () => true);
      await settle();
    };
    await ask();
    expect(asked).toBe(1);
    t += 29_999;
    await ask();
    expect(asked).toBe(1);
    t += 1;
    await ask();
    expect(asked).toBe(2);
    t += 59_999;
    await ask();
    expect(asked).toBe(2);
    t += 1;
    await ask();
    expect(asked).toBe(3);
    t += 119_999;
    await ask();
    expect(asked).toBe(3);
    t += 1;
    await ask();
    expect(asked).toBe(4);
    t += 599_999;
    await ask();
    expect(asked).toBe(4);
    t += 1;
    await ask();
    expect(asked).toBe(5);
    expect(maxInFlight).toBe(1);
  });

  it('the short steps are a constructor option; a pass after a failed trial stays for good', async () => {
    let t = 0;
    let asked = 0;
    const cache = new PipCapabilityCache(async () => (asked++, asked === 1 ? { ok: false, reason: 'encoder' } : { ok: true }), () => t, 600_000, [5_000]);
    cache.peek('ff', () => true);
    await new Promise((r) => setTimeout(r, 5));
    t += 5_000;
    cache.peek('ff', () => true);
    await new Promise((r) => setTimeout(r, 5));
    expect(cache.peek('ff', () => true)).toEqual({ ok: true });
    t += 10_000_000;
    expect(cache.peek('ff', () => true)).toEqual({ ok: true });
    expect(asked).toBe(2);
  });
});
