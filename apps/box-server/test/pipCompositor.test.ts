import { EventEmitter } from 'node:events';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PIP_PATHS, PipCompositor, YT_PIP_PATH, SMALL_BACK_STABLE_MS, SMALL_STALL_MS, encoderArgs, feederArgs } from '../src/live/pipCompositor.ts';
import type { PipLayout, YtShown } from '../src/live/pipCompositor.ts';
import type { SpawnFn } from '../src/live/mixer.ts';
import { parsePumpArgs } from '../src/live/pipPump.ts';

const PASS = 'Passw0rd12';

class FakeProc extends EventEmitter {
  pid = 4000;
  stdout = new EventEmitter();
  stderr = new EventEmitter();
  killed = false;
  ignoreQuit = false;
  lines: string[] = [];
  writes: string[] = [];
  stdin = {
    writable: true,
    destroyed: false,
    write: (s: string): boolean => {
      this.writes.push(s);
      for (const l of s.split('\n')) if (l !== '') this.lines.push(l);
      if (!this.ignoreQuit && s.trim() === 'quit') queueMicrotask(() => this.emit('exit', 0, null));
      return true;
    },
  };
  kill(): boolean {
    this.killed = true;
    queueMicrotask(() => this.emit('exit', null, 'SIGKILL'));
    return true;
  }
  say(o: Record<string, unknown>): void {
    this.stdout.emit('data', Buffer.from(`${JSON.stringify({ at: Date.now(), ...o })}\n`));
  }
}

interface Launch {
  cmd: string;
  args: string[];
  env: NodeJS.ProcessEnv | undefined;
  p: FakeProc;
}

const LAYOUT: PipLayout = { mainPath: 'surau-cam', smallPath: PIP_PATHS.small, corner: 'br', out: { w: 1920, h: 1080 } };
const SHOWN: YtShown = {
  view: { layout: 'side', corner: 'br', bare: false, mainKind: 'camera', smallKind: 'screen' },
  smallPath: PIP_PATHS.small, swapped: false, alone: false, wide: ['surau'],
};
const YT: PipLayout = { mainPath: 'surau', smallPath: PIP_PATHS.small, corner: 'br', out: { w: 1280, h: 720 }, outPath: YT_PIP_PATH, yt: { shown: SHOWN, preset: 'superfast' } };

function rig(over: Record<string, unknown> = {}) {
  const launches: Launch[] = [];
  const logs: string[] = [];
  let ready = false;
  const readyCalls = { n: 0 };
  const spawn = ((cmd: string, args: string[], opts: { env?: NodeJS.ProcessEnv }) => {
    const p = new FakeProc();
    p.pid += launches.length;
    launches.push({ cmd, args, env: opts.env, p });
    return p;
  }) as unknown as SpawnFn;
  let failed = 0;
  const c = new PipCompositor({
    ffmpegPath: 'C:/tools/ffmpeg.exe',
    rtspPort: 8554,
    rtspUser: 'box',
    rtspPass: PASS,
    spawn,
    now: () => Date.now(),
    log: (l) => logs.push(l),
    smallReady: async () => {
      readyCalls.n++;
      return ready;
    },
    onFailed: () => void failed++,
    pumpEntry: 'C:/box/src/live/pipPump.ts',
    nodePath: 'C:/node/node.exe',
    ...over,
  });
  return {
    c,
    launches,
    logs,
    readyCalls,
    setReady: (v: boolean): void => void (ready = v),
    failed: () => failed,
    pump: (i = launches.length - 1): FakeProc => launches[i]!.p,
  };
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('PipCompositor', () => {
  it('exports the names the session uses', () => {
    expect(PIP_PATHS).toEqual({ small: 'surau-cam2', out: 'surau-pip' });
    expect(SMALL_STALL_MS).toBe(700);
    expect(SMALL_BACK_STABLE_MS).toBe(1000);
    expect(typeof feederArgs).toBe('function');
    expect(typeof encoderArgs).toBe('function');
  });

  it('starts one frame clock process with the layout in its arguments and the login only in its environment', () => {
    const r = rig();
    expect(r.c.status().state).toBe('off');
    r.c.start(LAYOUT);
    expect(r.launches).toHaveLength(1);
    const l = r.launches[0]!;
    expect(l.cmd).toBe('C:/node/node.exe');
    expect(l.args).toContain('C:/box/src/live/pipPump.ts');
    expect(l.args.some((a) => a.startsWith('--max-old-space-size='))).toBe(true);
    const at = (k: string): string => l.args[l.args.indexOf(k) + 1]!;
    expect(at('--ffmpeg')).toBe('C:/tools/ffmpeg.exe');
    expect(at('--main')).toBe('surau-cam');
    expect(at('--small')).toBe('surau-cam2');
    expect(at('--out')).toBe('surau-pip');
    expect(at('--width')).toBe('1920');
    expect(at('--height')).toBe('1080');
    expect(at('--fps')).toBe('25');
    expect(at('--corner')).toBe('br');
    expect(l.env?.PIP_RTSP_BASE).toBe(`rtsp://box:${PASS}@127.0.0.1:8554`);
    expect(JSON.stringify(l.args)).not.toContain(PASS);
    expect(l.args.join(' ')).not.toContain('://');
    expect(Object.keys(l.env ?? {}).some((k) => /TOKEN|SECRET|KEY/i.test(k))).toBe(false);
    expect(r.c.status().launches).toBe(1);
  });

  it('reframe is a line to the clock only while the chain crops (gate fix M1)', () => {
    const plain = rig();
    plain.c.start(LAYOUT);
    plain.c.reframe();
    expect(plain.pump().lines).not.toContain('reframe');
    const framed = rig();
    framed.c.start({ ...LAYOUT, framingModel: 'C:/models/p.onnx' });
    framed.c.reframe();
    expect(framed.pump().lines).toContain('reframe');
  });

  it('with smallPath null the frame clock gets no small picture', () => {
    const r = rig();
    r.c.start({ ...LAYOUT, smallPath: null });
    expect(r.launches[0]!.args).not.toContain('--small');
  });

  it('refuses a bad layout without starting anything', () => {
    const r = rig();
    expect(() => r.c.start({ ...LAYOUT, mainPath: 'a b' })).toThrow(RangeError);
    expect(() => r.c.start({ ...LAYOUT, out: { w: 1921, h: 1080 } })).toThrow(RangeError);
    expect(() => r.c.start({ ...LAYOUT, corner: 'zz' as never })).toThrow(RangeError);
    expect(r.launches).toHaveLength(0);
  });

  it('logs the graphics-chip fallback of the frame clock once', () => {
    const r = rig();
    r.c.start(LAYOUT);
    r.pump().say({ ev: 'feeder_qsv_fallback', role: 'main' });
    expect(r.logs.filter((l) => l.includes('graphics-chip filters'))).toHaveLength(1);
    expect(r.c.status()).toMatchObject({ state: 'mainOnly' });
  });

  it('reports the state from the events of the frame clock', () => {
    const r = rig();
    r.c.start(LAYOUT);
    expect(r.c.status()).toMatchObject({ state: 'mainOnly', smallLost: false, launches: 1 });
    r.pump().say({ ev: 'small_shown' });
    expect(r.c.status()).toMatchObject({ state: 'two', smallLost: false });
    r.pump().say({ ev: 'status', encoderLaunches: 1, fps: 25, repeatedMain: 7, swapMs: null, maxGapMs: 80 });
    expect(r.c.status()).toMatchObject({ encoderLaunches: 1, fps: 25, repeatedMain: 7, swapMs: null, lastGapMs: 80 });
    r.pump().say({ ev: 'small_lost', why: 'no frame' });
    expect(r.c.status()).toMatchObject({ state: 'mainOnly', smallLost: true });
    r.pump().say({ ev: 'small_shown' });
    expect(r.c.status()).toMatchObject({ state: 'two', smallLost: false });
  });

  it('puts together a line that arrives in pieces and ignores a line that is not JSON', () => {
    const r = rig();
    r.c.start(LAYOUT);
    r.pump().stdout.emit('data', Buffer.from('{"ev":"small_sh'));
    r.pump().stdout.emit('data', Buffer.from('own"}\nnot json\n'));
    expect(r.c.status().state).toBe('two');
  });

  it('corner, hide, show and swap are lines on its input and start nothing', () => {
    const r = rig();
    r.c.start(LAYOUT);
    r.pump().say({ ev: 'small_shown' });
    r.c.setCorner('tl');
    r.c.hideSmall();
    expect(r.c.status().state).toBe('mainOnly');
    expect(r.c.status().smallLost).toBe(false);
    r.c.showSmall();
    r.c.swap();
    expect(r.pump().lines).toEqual(['corner tl', 'hide', 'show', 'swap']);
    expect(r.launches).toHaveLength(1);
    expect(r.c.status().launches).toBe(1);
  });

  it('a lost small picture while hidden raises no loss', () => {
    const r = rig();
    r.c.start(LAYOUT);
    r.pump().say({ ev: 'small_shown' });
    r.c.hideSmall();
    r.pump().say({ ev: 'small_lost' });
    expect(r.c.status().smallLost).toBe(false);
    r.c.showSmall();
    expect(r.c.status().smallLost).toBe(true);
  });

  it('setSmall with a path sends it, null stops feeder B', () => {
    const r = rig();
    r.c.start(LAYOUT);
    r.c.setSmall(null);
    expect(r.c.status().smallLost).toBe(false);
    r.c.setSmall('surau-cam2');
    expect(r.pump().lines).toEqual(['small off', 'small surau-cam2']);
    expect(() => r.c.setSmall('bad path')).toThrow(RangeError);
    expect(() => r.c.setCorner('zz' as never)).toThrow(RangeError);
  });

  it('after a loss the Box waits for the small source and only then brings feeder B back', async () => {
    const r = rig({ readyPollMs: 250 });
    r.c.start(LAYOUT);
    r.pump().say({ ev: 'small_shown' });
    r.pump().say({ ev: 'small_lost', why: 'no frame' });
    await vi.advanceTimersByTimeAsync(1100);
    expect(r.readyCalls.n).toBeGreaterThanOrEqual(3);
    expect(r.pump().lines).toEqual([]);
    r.setReady(true);
    await vi.advanceTimersByTimeAsync(300);
    expect(r.pump().lines).toEqual(['small surau-cam2']);
    // one return, not one a quarter second
    await vi.advanceTimersByTimeAsync(2000);
    expect(r.pump().lines).toEqual(['small surau-cam2']);
    expect(r.launches).toHaveLength(1);
  });

  it('feeder B ending is handled the same way, and a loss is not waited for while the small picture is off', async () => {
    const r = rig({ readyPollMs: 250 });
    r.c.start(LAYOUT);
    r.setReady(true);
    r.pump().say({ ev: 'small_feeder_ended' });
    await vi.advanceTimersByTimeAsync(300);
    expect(r.pump().lines).toEqual(['small surau-cam2']);
    r.c.setSmall(null);
    const n = r.readyCalls.n;
    r.pump().say({ ev: 'small_feeder_ended' });
    await vi.advanceTimersByTimeAsync(2000);
    expect(r.readyCalls.n).toBe(n);
  });

  it('a throwing smallReady counts as not ready', async () => {
    const r = rig({
      readyPollMs: 250,
      smallReady: async () => {
        throw new Error('api down');
      },
    });
    r.c.start(LAYOUT);
    r.pump().say({ ev: 'small_lost' });
    await vi.advanceTimersByTimeAsync(1000);
    expect(r.pump().lines).toEqual([]);
    expect(r.c.status().state).toBe('mainOnly');
  });

  it('a swap is remembered: a restart of the frame clock starts with the new paths, the corner and the hidden flag', async () => {
    const r = rig({ backoffBaseMs: 100 });
    r.c.start(LAYOUT);
    r.pump().say({ ev: 'small_shown' });
    r.c.setCorner('tr');
    r.c.hideSmall();
    r.pump().say({ ev: 'swapped', ms: 1500, main: 'surau-cam2', small: 'surau-cam' });
    r.pump().emit('exit', 1, null);
    expect(r.c.status().state).toBe('retrying');
    await vi.advanceTimersByTimeAsync(150);
    expect(r.launches).toHaveLength(2);
    const a = r.launches[1]!.args;
    expect(a[a.indexOf('--main') + 1]).toBe('surau-cam2');
    expect(a[a.indexOf('--small') + 1]).toBe('surau-cam');
    expect(a[a.indexOf('--corner') + 1]).toBe('tr');
    expect(r.pump(1).lines).toEqual(['hide']);
    expect(r.c.status()).toMatchObject({ launches: 2, swapMs: 1500 });
  });

  it('a frame clock that ends is started again after 2 s, then 4 s, up to 30 s; ten failures in five minutes is failed', async () => {
    const r = rig();
    r.c.start(LAYOUT);
    const waits: number[] = [];
    for (let i = 1; i <= 9; i++) {
      const t0 = Date.now();
      r.pump().emit('exit', 1, null);
      expect(r.c.status().state).toBe('retrying');
      let step = 0;
      while (r.launches.length < i + 1 && step < 400) {
        await vi.advanceTimersByTimeAsync(500);
        step++;
      }
      waits.push(Date.now() - t0);
    }
    expect(waits[0]).toBe(2000);
    expect(waits[1]).toBe(4000);
    expect(waits[2]).toBe(8000);
    expect(waits[3]).toBe(16_000);
    expect(waits[4]).toBe(30_000);
    expect(waits[8]).toBe(30_000);
    expect(r.failed()).toBe(0);
    r.pump().emit('exit', 1, null);
    expect(r.c.status().state).toBe('failed');
    expect(r.failed()).toBe(1);
    await vi.advanceTimersByTimeAsync(120_000);
    expect(r.launches).toHaveLength(10);
  });

  it('a run of a minute clears the failure streak', async () => {
    const r = rig();
    r.c.start(LAYOUT);
    for (let i = 0; i < 14; i++) {
      await vi.advanceTimersByTimeAsync(61_000);
      r.pump().emit('exit', 1, null);
      await vi.advanceTimersByTimeAsync(2100);
    }
    expect(r.c.status().state).not.toBe('failed');
    expect(r.launches).toHaveLength(15);
  });

  it('stop asks the frame clock to quit and ends it', async () => {
    const r = rig();
    r.c.start(LAYOUT);
    await r.c.stop();
    expect(r.pump().lines).toContain('quit');
    expect(r.c.status().state).toBe('off');
    await vi.advanceTimersByTimeAsync(60_000);
    expect(r.launches).toHaveLength(1);
  });

  it('stop ends a frame clock that does not answer quit, within the limit', async () => {
    const r = rig({ killAfterMs: 500 });
    r.c.start(LAYOUT);
    r.pump().ignoreQuit = true;
    let done = false;
    const p = r.c.stop().then(() => (done = true));
    await vi.advanceTimersByTimeAsync(400);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(200);
    await p;
    expect(r.pump().killed).toBe(true);
    expect(r.c.status().state).toBe('off');
  });

  it('stop while it waits to start again cancels the start', async () => {
    const r = rig();
    r.c.start(LAYOUT);
    r.pump().emit('exit', 1, null);
    await r.c.stop();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(r.launches).toHaveLength(1);
    expect(r.c.status().state).toBe('off');
  });

  it('log lines pass through the login redaction', () => {
    const r = rig();
    r.c.start(LAYOUT);
    r.pump().stderr.emit('data', Buffer.from(`[feeder] failed rtsp://box:${PASS}@127.0.0.1:8554/surau-cam\n`));
    expect(r.logs.join('\n')).toContain('rtsp://***@127.0.0.1');
    expect(r.logs.join('\n')).not.toContain(PASS);
  });

  it('W-B: the frame clock state events go to the log as `pip: event <name> k=v`, each name at most once per 5 s with a count of those left out; status and ack stay out', async () => {
    const r = rig();
    r.c.start(LAYOUT);
    const say = (o: Record<string, unknown>): void => r.pump().say(o);
    say({ ev: 'swapped', ms: 42, main: 'surau-cam2', small: 'surau-cam' });
    say({ ev: 'small_lost', why: 'no frame', lastFrameAt: 123 });
    say({ ev: 'small_shown' });
    say({ ev: 'small_feeder_ended' });
    say({ ev: 'main_feeder_ended' });
    say({ ev: 'feeder_silent', role: 'main' });
    say({ ev: 'encoder_ended', code: 1 });
    say({ ev: 'swap_given_up' });
    say({ ev: 'crop_set', crop: true });
    say({ ev: 'framing_on', src: '1920x1080' });
    say({ ev: 'framing_detector_failed' });
    say({ ev: 'failed', why: 'encoder' });
    say({ ev: 'status', fps: 25, encoderLaunches: 1 });
    say({ ev: 'ack', cmd: 'corner tl' });
    say({ ev: 'small_first_frame', startedAt: 1 });
    const lines = r.logs.filter((l) => l.startsWith('pip: event '));
    expect(lines).toContain('pip: event swapped ms=42 main=surau-cam2 small=surau-cam');
    expect(lines).toContain('pip: event small_lost why=no frame lastFrameAt=123');
    expect(lines).toContain('pip: event encoder_ended code=1');
    expect(lines).toContain('pip: event feeder_silent role=main');
    expect(lines).toContain('pip: event small_shown');
    expect(lines).toContain('pip: event framing_on src=1920x1080');
    expect(lines).toContain('pip: event failed why=encoder');
    for (const n of ['small_feeder_ended', 'main_feeder_ended', 'swap_given_up', 'crop_set', 'framing_detector_failed']) expect(lines.some((l) => l.startsWith(`pip: event ${n}`))).toBe(true);
    expect(r.logs.join('\n')).not.toMatch(/event (status|ack|small_first_frame)/);
    // the same name again inside 5 s is left out, and counted on the next line
    const before = r.logs.length;
    say({ ev: 'swapped', ms: 50, main: 'surau-cam', small: 'surau-cam2' });
    say({ ev: 'swapped', ms: 51, main: 'surau-cam2', small: 'surau-cam' });
    expect(r.logs).toHaveLength(before);
    await vi.advanceTimersByTimeAsync(5_100);
    say({ ev: 'swapped', ms: 60, main: 'surau-cam', small: 'surau-cam2' });
    expect(r.logs.at(-1)).toBe('pip: event swapped ms=60 main=surau-cam small=surau-cam2 (2 similar left out)');
  });

  it('W-B: an event line never carries a login or an address', () => {
    const r = rig();
    r.c.start(LAYOUT);
    r.pump().say({ ev: 'small_lost', why: `rtsp://box:${PASS}@127.0.0.1:8554/surau-cam2 gone`, user: 'box', pass: PASS });
    const text = r.logs.join('\n');
    expect(text).toContain('pip: event small_lost');
    expect(text).not.toContain(PASS);
    expect(text).not.toContain('pass=');
  });

  it('no address, key or password in any argument', () => {
    const r = rig();
    r.c.start(LAYOUT);
    for (const l of r.launches) {
      for (const a of l.args) {
        expect(a).not.toContain(PASS);
        expect(a).not.toContain('://');
      }
    }
  });

  it('the speed of a chain with sound reads low while its window still holds its own start (no frame written yet)', () => {
    const r = rig();
    r.c.start(YT);
    // 2 s until the first frame, then 25 frames a second: exactly the speed of the clock
    for (let i = 0; i <= 6; i++) r.pump().say({ ev: 'status', written: Math.max(0, i - 2) * 25, at: 50_000 + i * 1000 });
    expect(r.c.status().speed).toBeCloseTo(4 / 6, 5);
  });

  it('the picture for YouTube: the clock starts with its output path, the sound, the layout, the preset and the wall cameras', () => {
    const r = rig();
    expect(YT_PIP_PATH).toBe('surau-pip-yt');
    r.c.start(YT);
    const args = r.launches[0]!.args;
    const at = (k: string): string | undefined => args[args.indexOf(k) + 1];
    expect(at('--out')).toBe('surau-pip-yt');
    expect(at('--sound')).toBe('main');
    expect(JSON.parse(at('--layout')!)).toEqual(SHOWN.view);
    expect(at('--preset')).toBe('superfast');
    expect(at('--wide')).toBe('surau');
    expect(args).not.toContain('--swapped');
    expect(r.pump().lines).toEqual([]);
    // the clock itself reads these arguments
    const own = args.slice(args.indexOf('--ffmpeg'));
    expect(parsePumpArgs(own, r.launches[0]!.env!)).toMatchObject({ withSound: true, yt: { want: SHOWN.view, preset: 'superfast', fullIsWide: ['surau'], swapped: false } });
    const none = rig();
    none.c.start({ ...YT, yt: { shown: { ...SHOWN, wide: [], swapped: true, alone: true }, preset: 'ultrafast' } });
    const a = none.launches[0]!.args;
    expect(a).not.toContain('--wide');
    expect(a[a.indexOf('--swapped') + 1]).toBe('yes');
    expect(none.pump().lines).toEqual(['hide']);
  });

  it('what changes on the TV goes to the clock in one write: swap, wide, layout, small, hide or show; nothing when nothing changed', () => {
    const r = rig();
    r.c.start(YT);
    r.c.setView(structuredClone(SHOWN));
    expect(r.pump().writes).toEqual([]);
    const corner = { ...SHOWN, view: { ...SHOWN.view, layout: 'corner' as const } };
    r.c.setView(corner);
    expect(r.pump().writes).toEqual([`layout ${JSON.stringify(corner.view)}\n`]);
    const all: YtShown = { view: { ...SHOWN.view, mainKind: 'screen', smallKind: 'camera' }, swapped: true, smallPath: 'surau-in', wide: [], alone: true };
    r.c.setView(all);
    expect(r.pump().writes[1]).toBe(`swap\nwide\nlayout ${JSON.stringify(all.view)}\nsmall surau-in\nhide\n`);
    r.c.setView({ ...all, alone: false });
    expect(r.pump().writes[2]).toBe('show\n');
    expect(r.launches).toHaveLength(1);
    expect(() => r.c.setView({ ...all, smallPath: 'a b' })).toThrow(RangeError);
    expect(() => r.c.setView({ ...all, wide: ['a\nquit'] })).toThrow(RangeError);
  });

  it('a clock that is started again has the layout of now, the swap in its arguments and the column again', async () => {
    const r = rig();
    r.c.start(YT);
    r.c.setColumn('C:/data dir/live/yt-column/column.nv12');
    expect(r.pump().lines).toEqual(['column C:/data dir/live/yt-column/column.nv12']);
    const now: YtShown = { ...SHOWN, swapped: true, view: { ...SHOWN.view, corner: 'tl' }, wide: ['surau', 'surau-cam2'] };
    r.c.setView(now);
    r.pump().emit('exit', 1, null);
    await vi.advanceTimersByTimeAsync(2000);
    expect(r.launches).toHaveLength(2);
    const a = r.launches[1]!.args;
    expect(JSON.parse(a[a.indexOf('--layout') + 1]!)).toEqual(now.view);
    expect(a[a.indexOf('--swapped') + 1]).toBe('yes');
    expect(a[a.indexOf('--wide') + 1]).toBe('surau,surau-cam2');
    // no `swap` line beside the argument: it would swap twice
    expect(r.pump().lines).toEqual(['column C:/data dir/live/yt-column/column.nv12']);
    r.c.setColumn(null);
    expect(r.pump().lines.at(-1)).toBe('column');
  });

  it('a new main feeder is counted, the layout and column events are logged', () => {
    const r = rig();
    r.c.start(YT);
    expect(r.c.status().newMains).toBe(0);
    r.pump().say({ ev: 'layout_set', layout: 'side', corner: 'br', bare: false, newSmall: true, newMain: false });
    expect(r.c.status().newMains).toBe(0);
    r.pump().say({ ev: 'layout_set', layout: 'corner', corner: 'br', bare: false, newSmall: true, newMain: true });
    expect(r.c.status().newMains).toBe(1);
    r.pump().say({ ev: 'column_set' });
    r.pump().say({ ev: 'column_failed' });
    expect(r.logs).toEqual(['pip: event layout_set layout=side corner=br bare=false newSmall=true newMain=false', 'pip: event column_set', 'pip: event column_failed']);
  });

  it('the picture for YouTube: how far it is behind and its speed, afresh after a restart', async () => {
    const r = rig();
    r.c.start(YT);
    r.pump().say({ ev: 'status', owed: 40 });
    expect(r.c.status()).toMatchObject({ owed: 40, speed: null });
    // the speed of the last seconds, by the clock's own times: 25 frames a second is 1
    for (let i = 0; i <= 6; i++) r.pump().say({ ev: 'status', owed: 0, written: 1000 + i * 20, at: 50_000 + i * 1000 });
    expect(r.c.status().speed).toBeCloseTo(0.8, 5);
    r.pump().emit('exit', 1, null);
    await vi.advanceTimersByTimeAsync(2000);
    expect(r.launches).toHaveLength(2);
    expect(r.c.status().owed).toBe(0);
  });

  it('without `yt` the arguments are the ones of the TV picture', () => {
    const r = rig();
    r.c.start(LAYOUT);
    const a = r.launches[0]!.args;
    expect(a[a.indexOf('--out') + 1]).toBe('surau-pip');
    for (const k of ['--sound', '--layout', '--preset', '--wide', '--swapped']) expect(a).not.toContain(k);
    expect(r.c.status()).not.toHaveProperty('owed');
    expect(r.c.status()).not.toHaveProperty('newMains');
    r.c.setView(SHOWN);
    r.c.setColumn('x');
    expect(r.pump().lines).toEqual([]);
  });
});
