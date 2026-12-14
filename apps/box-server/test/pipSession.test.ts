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

  it('begin pulls the small source to surau-cam2, starts the chain over surau-cam at 720p, and hands the log the secrets', async () => {
    const { pip, compositor, patches, secrets } = rig();
    expect(pip.picturePath()).toBeNull();
    expect(pip.extraDelayMs()).toBe(0);
    await pip.begin({ path: 'surau-cam', ref: A }, B, 'tr');
    expect(patches).toEqual([{ name: 'surau-cam2', patch: { source: `${URL_B}#${B}`, sourceOnDemand: false, rtspTransport: 'tcp' } }]);
    expect(compositor.started).toEqual({ mainPath: 'surau-cam', smallPath: PIP_PATHS.small, corner: 'tr', out: { ...PIP_OUT } });
    expect(secrets).toContain('Cam-Pa55word9');
    expect(pip.picturePath()).toBe('surau-pip');
    expect(pip.extraDelayMs()).toBe(PIP_EXTRA_DELAY_MS);
    expect(pip.smallSourceId()).toBe(B);
    expect(pip.mainRef()).toBe(A);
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

  it('corner, hide and show are commands: the chain is not started again and the join path stays', async () => {
    const { pip, compositor } = rig();
    await pip.begin({ path: 'surau-cam', ref: A }, B, 'br');
    await pip.apply({ corner: 'tl' }, { mainRef: A });
    await pip.apply({ show: false }, { mainRef: A });
    expect(pip.status((r) => r)).toMatchObject({ corner: 'tl', show: false, small: { ref: B, state: 'hidden' } });
    await pip.apply({ show: true }, { mainRef: A });
    expect(compositor.calls).toEqual(['start', 'corner tl', 'hide', 'show']);
    expect(pip.picturePath()).toBe('surau-pip');
    expect(pip.status((r) => r)).toMatchObject({ corner: 'tl', show: true, small: { ref: B, state: 'received' } });
  });

  it('a hidden small picture does not raise the lost state; a lost one shows as lost while it is shown', async () => {
    const { pip, compositor } = rig();
    await pip.begin({ path: 'surau-cam', ref: A }, B, 'br');
    compositor.st = { ...compositor.st, smallLost: true };
    expect(pip.smallLost()).toBe(true);
    expect(pip.status((r) => r).small).toMatchObject({ state: 'lost' });
    await pip.apply({ show: false }, { mainRef: A });
    expect(pip.smallLost()).toBe(false);
    expect(pip.status((r) => r).small).toMatchObject({ state: 'hidden' });
    compositor.st = { ...compositor.st, smallLost: false };
    await pip.apply({ show: true }, { mainRef: A });
    expect(pip.smallLost()).toBe(false);
  });

  it('swap sends one command, waits for the status to show it, then main and small change places; the chain is not started again', async () => {
    const { pip, compositor, patches, setSleepHook } = rig();
    await pip.begin({ path: 'surau-cam', ref: A }, B, 'br');
    patches.length = 0;
    // the frame clock reports the swap on its second look
    let looks = 0;
    setSleepHook(() => {
      if (++looks === 2) compositor.st = { ...compositor.st, swapMs: 120 };
    });
    await pip.apply({ swap: true }, { mainRef: A });
    expect(compositor.calls).toEqual(['start', 'swap']);
    expect(pip.mainRef()).toBe(B);
    expect(pip.smallSourceId()).toBe(A);
    expect(pip.status((r) => r).small).toMatchObject({ ref: A });
    // the camera's own path and the sound plan are never touched: no patch of surau-cam
    expect(patches).toEqual([]);
    expect(pip.picturePath()).toBe('surau-pip');
  });

  it('a swap that does not show in 4 s is answered anyway; the layout stays, and a late swap is taken when the status shows it', async () => {
    const { pip, compositor, tick } = rig();
    await pip.begin({ path: 'surau-cam', ref: A }, B, 'br');
    await pip.apply({ swap: true }, { mainRef: A });
    expect(pip.mainRef()).toBe(A);
    // a second tap while the first is still on its way changes nothing
    await pip.apply({ swap: true }, { mainRef: A });
    expect(compositor.calls.filter((c) => c === 'swap')).toHaveLength(1);
    compositor.st = { ...compositor.st, swapMs: 300 };
    expect(pip.mainRef()).toBe(B);
    expect(pip.status((r) => r).small).toMatchObject({ ref: A });
    expect(pip.isSwapped()).toBe(true);
    void tick;
  });

  it('a small picture chosen again: surau-cam2 is pointed at it and the chain is told; the same as main is picture_same', async () => {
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
    await r.pip.apply({ small: C }, { mainRef: A });
    expect(r.patches.map((p) => p.name)).toEqual(['surau-cam2']);
    expect(r.compositor.calls).toEqual(['start', `small ${PIP_PATHS.small}`]);
    expect(r.pip.smallSourceId()).toBe(C);
    expect(compositor.calls).toEqual(['start']);
  });

  it('small null takes the small picture away: the feeder stops, surau-cam2 is freed, the chain and the join path stay', async () => {
    const { pip, compositor, patches } = rig();
    await pip.begin({ path: 'surau-cam', ref: A }, B, 'br');
    patches.length = 0;
    await pip.apply({ small: null }, { mainRef: A });
    expect(compositor.calls).toEqual(['start', 'small off']);
    expect(patches).toEqual([{ name: 'surau-cam2', patch: { source: 'publisher' } }]);
    expect(pip.picturePath()).toBe('surau-pip');
    expect(pip.smallSourceId()).toBeNull();
    expect(pip.status((r) => r)).toMatchObject({ small: null, show: false });
    // a small picture again goes in by command
    await pip.apply({ small: B }, { mainRef: A });
    expect(compositor.calls.at(-1)).toBe(`small ${PIP_PATHS.small}`);
    expect(compositor.calls.filter((c) => c === 'start')).toHaveLength(1);
  });

  it('a start with no small picture runs the chain for the main picture alone, and apply on a chain that is off is refused', async () => {
    const { pip, compositor } = rig();
    await expect(pip.apply({ corner: 'tl' }, { mainRef: A })).rejects.toMatchObject({ code: 'pip_unavailable' });
    await pip.begin({ path: 'surau-cam', ref: A }, null, 'br');
    expect(compositor.started?.smallPath).toBeNull();
    expect(pip.status((r) => r).small).toBeNull();
    await expect(pip.apply({ swap: true }, { mainRef: A })).rejects.toMatchObject({ code: 'bad_request' });
  });

  it('end stops the chain once, switches the join path off and is safe twice; stepDown does the same without waiting', async () => {
    const { pip, compositor } = rig();
    await pip.begin({ path: 'surau-cam', ref: A }, B, 'br');
    await pip.end();
    await pip.end();
    expect(compositor.calls.filter((c) => c === 'stop')).toHaveLength(1);
    expect(pip.picturePath()).toBeNull();
    expect(pip.extraDelayMs()).toBe(0);
    expect(pip.active()).toBe(false);
    const r = rig();
    await r.pip.begin({ path: 'surau-cam', ref: A }, B, 'br');
    r.pip.stepDown();
    expect(r.pip.picturePath()).toBeNull();
    expect(r.compositor.calls).toContain('stop');
  });

  it('a new main camera tells the chain to read its picture size again (gate fix M1); the same one does not', async () => {
    const { pip, compositor } = rig({ lookup: () => ({ ...lookup, offered: () => true }) });
    await pip.begin({ path: 'surau-cam', ref: A }, B, 'br', { framingModel: 'p.onnx' });
    pip.noteMain(A);
    expect(compositor.calls).not.toContain('reframe');
    pip.noteMain(C);
    expect(compositor.calls.filter((c) => c === 'reframe')).toHaveLength(1);
  });

  it('stepDown lets surau-cam2 go of the small camera (gate fix M5)', async () => {
    const r = rig({ lookup: () => ({ ...lookup, offered: () => true }) });
    await r.pip.begin({ path: 'surau-cam', ref: A }, B, 'br');
    expect(r.patches.at(-1)!.name).toBe('surau-cam2');
    r.pip.stepDown();
    await Promise.resolve();
    expect(r.patches.at(-1)).toEqual({ name: 'surau-cam2', patch: { source: 'publisher' } });
  });

  it('changeMain: not swapped it is for the caller to patch surau-cam; swapped it patches surau-cam2; the small picture is refused', async () => {
    const { pip, compositor, patches, setSleepHook } = rig({ lookup: () => ({ ...lookup, offered: () => true }) });
    await pip.begin({ path: 'surau-cam', ref: A }, B, 'br');
    patches.length = 0;
    await expect(pip.changeMain(B)).rejects.toMatchObject({ code: 'picture_same' });
    expect(await pip.changeMain(C)).toBe(false);
    pip.noteMain(C);
    expect(pip.mainRef()).toBe(C);
    expect(patches).toEqual([]);
    setSleepHook(() => {
      compositor.st = { ...compositor.st, swapMs: 90 };
    });
    await pip.apply({ swap: true }, { mainRef: C });
    expect(pip.mainRef()).toBe(B);
    expect(await pip.changeMain(A)).toBe(true);
    expect(patches.map((p) => p.name)).toEqual(['surau-cam2']);
    expect(pip.mainRef()).toBe(A);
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
});
