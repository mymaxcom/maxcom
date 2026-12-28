import { describe, expect, it } from 'vitest';
import { YoutubePip } from '../src/live/youtubePip.ts';
import type { YoutubePipFacts } from '../src/live/youtubePip.ts';
import type { YtShown } from '../src/live/pipCompositor.ts';

const SHOWN: YtShown = {
  view: { layout: 'side', corner: 'br', bare: false, mainKind: 'camera', smallKind: 'camera' },
  smallPath: 'surau-cam2', swapped: false, alone: false, wide: ['surau-yt', 'surau-cam2'],
};

/* The two pictures on YouTube: when the second chain starts, when the relay reads it, and when it is given up. */

class FakeChain {
  calls: string[] = [];
  layout: Record<string, unknown> | null = null;
  shown: YtShown[] = [];
  st = { state: 'two', owed: 0, speed: 1 as number | null, newMains: 0 };
  start(l: Record<string, unknown>): void {
    this.layout = l;
    this.calls.push('start');
  }
  setView(v: YtShown): void { this.calls.push('view'); this.shown.push(v); }
  setColumn(f: string | null): void { this.calls.push(`column ${f}`); }
  status() { return this.st; }
  async stop(): Promise<void> { this.calls.push('stop'); }
}

function rig() {
  const chains: FakeChain[] = [];
  const relay: string[] = [];
  const gaveUp: string[] = [];
  const details: unknown[] = [];
  const order: string[] = [];
  const y = new YoutubePip({
    make: () => {
      const c = new FakeChain();
      const stop = c.stop.bind(c);
      c.stop = async () => { order.push('stop'); await stop(); };
      chains.push(c);
      return c as never;
    },
    setRelay: (on) => { relay.push(on ? 'both' : 'main'); order.push(on ? 'both' : 'main'); f.onAir = on; },
    onGiveUp: (why, detail) => { gaveUp.push(why); details.push(detail); },
    preset: () => 'ultrafast',
  });
  const f: YoutubePipFacts = {
    nowMs: 1_000_000,
    want: SHOWN,
    mainPath: 'surau-yt', mainReady: true, mainBytes: 1000, smallReady: true, outReady: false, onAir: false, relayRunning: true, loopMs: 5, cpuBusy: false, relaySlow: false, relaySpeed: null,
  };
  const step = async (over: Partial<YoutubePipFacts> = {}, ms = 2000): Promise<void> => {
    Object.assign(f, over);
    f.nowMs += ms;
    f.mainBytes += over.mainBytes === undefined ? 1000 : 0;
    y.step(f);
    await Promise.resolve();
    await Promise.resolve();
  };
  /** Past the settling time after the relay changed to the finished picture. */
  const settle = async (): Promise<void> => { for (let i = 0; i < 5; i++) await step(); };
  return { y, f, step, settle, chains, relay, gaveUp, details, order };
}

describe('the two pictures on YouTube', () => {
  it('nothing wanted: no process, the relay is not touched', async () => {
    const r = rig();
    for (let i = 0; i < 5; i++) await r.step({ want: null });
    expect(r.chains).toHaveLength(0);
    expect(r.relay).toEqual([]);
  });

  it('starts on the path the relay reads today, with its sound, and the relay changes only when the finished picture is there', async () => {
    const r = rig();
    await r.step();
    expect(r.chains[0]!.layout).toEqual({ mainPath: 'surau-yt', smallPath: 'surau-cam2', corner: 'br', out: { w: 1280, h: 720 }, outPath: 'surau-pip-yt', yt: { shown: SHOWN, preset: 'ultrafast' } });
    expect(r.relay).toEqual([]);
    await r.step({ outReady: true });
    await r.step();
    expect(r.relay).toEqual(['both']);
    expect(r.chains).toHaveLength(1);
  });

  it('waits for the relay, the main picture and the small one before it starts', async () => {
    for (const k of ['relayRunning', 'mainReady', 'smallReady'] as const) {
      const r = rig();
      await r.step({ [k]: false });
      expect(r.chains, k).toHaveLength(0);
      await r.step({ [k]: true });
      expect(r.chains, k).toHaveLength(1);
    }
  });

  it('a change on the TV during the live is one call to the running chain and starts no new one', async () => {
    const r = rig();
    await r.step();
    await r.step({ outReady: true });
    // the same again, as a new object each round
    await r.step({ want: structuredClone(SHOWN) });
    expect(r.chains[0]!.calls).toEqual(['start']);
    const corner: YtShown = { ...SHOWN, view: { ...SHOWN.view, layout: 'corner', corner: 'tl' } };
    await r.step({ want: corner });
    await r.step({ smallReady: false });
    expect(r.chains[0]!.calls).toEqual(['start', 'view']);
    // several at once: still one call
    const all: YtShown = { ...SHOWN, swapped: true, smallPath: 'surau-in', view: { ...SHOWN.view, mainKind: 'screen' }, wide: [] };
    await r.step({ want: all });
    expect(r.chains[0]!.shown).toEqual([corner, all]);
    expect(r.chains).toHaveLength(1);
    expect(r.relay).toEqual(['both']);
  });

  it('the column: handed on when it is ready, and to a chain that starts later', async () => {
    const r = rig();
    r.y.setColumn('a.nv12');
    await r.step();
    r.y.setColumn('b.nv12');
    expect(r.chains[0]!.calls).toEqual(['start', 'column a.nv12', 'column b.nv12']);
    await r.step({ want: null });
    await r.step({ want: SHOWN });
    expect(r.chains[1]!.calls).toEqual(['start', 'column b.nv12']);
  });

  it('a layout that starts the encoder again: the relay stays, no loss is counted and nothing is behind for 15 s', async () => {
    const r = rig();
    await r.step();
    await r.step({ outReady: true });
    await r.settle();
    for (let i = 1; i <= 4; i++) {
      Object.assign(r.chains[0]!.st, { newMains: i, speed: 0.4 });
      await r.step({ outReady: false });
      await r.step();
      for (let k = 0; k < 4; k++) await r.step({ outReady: true });
      r.chains[0]!.st.speed = 1;
      for (let k = 0; k < 4; k++) await r.step();
    }
    expect(r.gaveUp).toEqual([]);
    expect(r.relay).toEqual(['both']);
    // one that is not back after the 15 s: the main picture, and it is a loss
    r.chains[0]!.st.newMains = 5;
    for (let i = 0; i < 8; i++) await r.step({ outReady: false });
    expect(r.relay).toEqual(['both']);
    await r.step();
    expect(r.relay).toEqual(['both', 'main']);
    for (let i = 0; i < 2; i++) {
      await r.step({ outReady: true });
      await r.step({ outReady: false });
    }
    expect(r.gaveUp).toEqual(['lost']);
  });

  it('hidden or switched off: the relay goes back to the main picture first, then the chain stops; it comes back when wanted again', async () => {
    const r = rig();
    await r.step();
    await r.step({ outReady: true });
    const want = r.f.want;
    await r.step({ want: null });
    expect(r.order).toEqual(['both', 'main', 'stop']);
    await r.step({ want, outReady: false });
    expect(r.chains).toHaveLength(2);
    expect(r.gaveUp).toEqual([]);
  });

  it.each([
    ['frames that wait for the encoder', { owed: 60, speed: 1 }, {}, 'behind'],
    ['a chain slower than the clock', { owed: 0, speed: 0.7 }, {}, 'behind'],
    ['a slow Box', { owed: 0, speed: 1 }, { loopMs: 150 }, 'box_slow'],
    ['a relay that encodes again and falls behind', { owed: 0, speed: 1 }, { relaySlow: true }, 'behind'],
  ])('%s for 5 s: back to the main picture, once, and not tried again in this live', async (_n, st, facts, why) => {
    const r = rig();
    await r.step();
    await r.step({ outReady: true });
    await r.settle();
    Object.assign(r.chains[0]!.st, st);
    await r.step(facts);
    await r.step();
    expect(r.gaveUp).toEqual([]);
    // one good reading starts the count again
    Object.assign(r.chains[0]!.st, { owed: 0, speed: 1 });
    await r.step({ loopMs: 5, relaySlow: false });
    Object.assign(r.chains[0]!.st, st);
    await r.step(facts);
    await r.step();
    expect(r.gaveUp).toEqual([]);
    await r.step();
    await r.step();
    expect(r.gaveUp).toEqual([why]);
    expect(r.order).toEqual(['both', 'main', 'stop']);
    for (let i = 0; i < 20; i++) await r.step({ outReady: false });
    expect(r.chains).toHaveLength(1);
    expect(r.gaveUp).toHaveLength(1);
  });

  it('the first 10 s after the relay changed to the finished picture are not counted as behind (our own restart)', async () => {
    const r = rig();
    await r.step();
    await r.step({ outReady: true });
    r.chains[0]!.st.speed = 0.5;
    r.chains[0]!.st.owed = 40;
    for (let i = 0; i < 5; i++) await r.step({ relaySlow: true });
    Object.assign(r.chains[0]!.st, { speed: 1, owed: 0 });
    for (let i = 0; i < 10; i++) await r.step({ relaySlow: false });
    expect(r.gaveUp).toEqual([]);
  });

  it('a Box that is really too slow is still given up, within 16 s of the change, and the cause is told with its numbers', async () => {
    const r = rig();
    await r.step();
    await r.step({ outReady: true });
    Object.assign(r.chains[0]!.st, { speed: 0.7, owed: 40 });
    for (let i = 0; i < 8; i++) await r.step({ relaySpeed: 0.8, relaySlow: true });
    expect(r.gaveUp).toEqual(['behind']);
    expect(r.details).toEqual([{ cause: 'relay_slow+owed+chain_speed', owed: 40, chainSpeed: 0.7, relaySpeed: 0.8 }]);
  });

  it('a slow loop counts at once after the change: the settling time does not cover it', async () => {
    const r = rig();
    await r.step();
    await r.step({ outReady: true });
    for (let i = 0; i < 4; i++) await r.step({ loopMs: 150 });
    expect(r.gaveUp).toEqual(['box_slow']);
  });

  it('a main picture that stands still is not a slow chain', async () => {
    const r = rig();
    await r.step();
    await r.step({ outReady: true });
    r.chains[0]!.st.speed = 0;
    for (let i = 0; i < 10; i++) await r.step({ mainBytes: r.f.mainBytes });
    expect(r.gaveUp).toEqual([]);
  });

  it('a busy processor counts only after the chain itself ran for the whole window', async () => {
    const r = rig();
    await r.step({ cpuBusy: true });
    await r.step({ outReady: true });
    expect(r.gaveUp).toEqual([]);
    for (let i = 0; i < 14; i++) await r.step();
    expect(r.gaveUp).toEqual(['cpu']);
  });

  it('a chain that never delivers is given up after 30 s, but not while the main picture is away', async () => {
    const r = rig();
    await r.step();
    for (let i = 0; i < 40; i++) await r.step({ mainReady: false });
    expect(r.gaveUp).toEqual([]);
    for (let i = 0; i < 17; i++) await r.step({ mainReady: true });
    expect(r.gaveUp).toEqual(['not_ready']);
    expect(r.relay).toEqual([]);
  });

  it('a chain that drops while the main picture is there: the main picture at once, back when it delivers, given up at the third time', async () => {
    const r = rig();
    await r.step();
    for (let i = 0; i < 3; i++) {
      await r.step({ outReady: true });
      await r.step({ outReady: false });
    }
    expect(r.relay).toEqual(['both', 'main', 'both', 'main', 'both', 'main']);
    expect(r.gaveUp).toEqual(['lost']);
  });

  it('the main picture that drops is no fault of the chain', async () => {
    const r = rig();
    await r.step();
    for (let i = 0; i < 6; i++) {
      await r.step({ outReady: true, mainReady: true });
      await r.step({ outReady: false, mainReady: false });
    }
    expect(r.gaveUp).toEqual([]);
  });

  it('the main picture that started again and is back before the finished one is no fault of the chain either', async () => {
    const r = rig();
    await r.step();
    for (let i = 0; i < 6; i++) {
      await r.step({ outReady: true });
      await r.step({ outReady: false, mainBytes: 10 }); // the count went back: a new main picture
      await r.step();
    }
    expect(r.gaveUp).toEqual([]);
    // without a restart of the main picture the same gap is the chain's own
    for (let i = 0; i < 6; i++) await r.step({ outReady: true });
    for (let i = 0; i < 3; i++) {
      await r.step({ outReady: true });
      await r.step({ outReady: false });
    }
    expect(r.gaveUp).toEqual(['lost']);
  });

  it('a frame clock that failed for good is given up; the end of the live stops it without a word', async () => {
    const r = rig();
    await r.step();
    r.chains[0]!.st.state = 'failed';
    await r.step();
    expect(r.gaveUp).toEqual(['failed']);
    const e = rig();
    await e.step();
    await e.y.end();
    expect(e.chains[0]!.calls).toEqual(['start', 'stop']);
    expect(e.gaveUp).toEqual([]);
    await e.step();
    expect(e.chains).toHaveLength(1);
  });
});
