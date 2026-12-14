import { EventEmitter } from 'node:events';
import { describe, expect, it } from 'vitest';
import type { PipCorner } from '@surau/core';
import { cornerRect, nv12Size } from '../src/live/pipFrame.ts';
import { PipPump, QSV_FILTER_FAILED, encoderArgs, feederArgs, parsePumpArgs } from '../src/live/pipPump.ts';
import type { PumpChild, PumpEvent, PumpSpawn } from '../src/live/pipPump.ts';

const W = 192;
const H = 108;
const SMALL = cornerRect('br', W, H);
const PASS = 'Passw0rd12';

class FakeChild extends EventEmitter {
  pid = 1000;
  stdout = new EventEmitter();
  stderr = new EventEmitter();
  killed = false;
  ignoreKill = false;
  stall = false;
  writes = 0;
  written: Buffer[] = [];
  stdin = {
    writable: true,
    on: (): void => {},
    write: (b: Buffer, cb?: () => void): boolean => {
      this.writes++;
      this.written.push(Buffer.from(b));
      if (!this.stall) cb?.();
      return true;
    },
  };
  kill(): boolean {
    if (this.ignoreKill) return true;
    if (!this.killed) {
      this.killed = true;
      queueMicrotask(() => this.emit('exit', null, 'SIGKILL'));
    }
    return true;
  }
  die(code = 1): void {
    this.emit('exit', code, null);
  }
}

interface Spawned {
  cmd: string;
  args: string[];
  env: NodeJS.ProcessEnv | undefined;
  c: FakeChild;
  kind: 'encoder' | 'feeder';
  path: string;
}

function rig(over: Record<string, unknown> = {}) {
  const now = { t: 1_000_000 };
  const kids: Spawned[] = [];
  const events: PumpEvent[] = [];
  const timers: Array<{ fn: () => void; ms: number }> = [];
  let pid = 100;
  const spawn: PumpSpawn = (cmd, args, opts) => {
    const c = new FakeChild();
    c.pid = ++pid;
    const url = args.find((a) => a.startsWith('rtsp://')) ?? '';
    const kind = args.includes('pipe:0') ? 'encoder' : 'feeder';
    kids.push({ cmd, args, env: opts.env, c, kind, path: url.slice(url.lastIndexOf('/') + 1) });
    return c as unknown as PumpChild;
  };
  const pump = new PipPump({
    ffmpeg: 'ffmpeg-test',
    rtsp: { port: 8554, user: 'box', pass: PASS },
    paths: { main: 'surau-cam', small: 'surau-cam2', out: 'surau-pip' },
    width: W,
    height: H,
    fps: 25,
    corner: 'br',
    feeders: 'lean',
    spawn,
    now: () => now.t,
    setTimer: (fn, ms) => {
      const t = { fn, ms };
      timers.push(t);
      return () => {
        t.fn = () => {};
      };
    },
    emit: (e) => events.push(e),
    killAfterMs: 1234,
    ...over,
  });
  const feeders = (path: string): Spawned[] => kids.filter((k) => k.kind === 'feeder' && k.path === path);
  const encoders = (): Spawned[] => kids.filter((k) => k.kind === 'encoder');
  const bigFrame = (v: number): Buffer => {
    const b = Buffer.alloc(nv12Size(W, H), 128);
    b.fill(v, 0, W * H);
    return b;
  };
  const smallFrame = (v: number): Buffer => {
    const b = Buffer.alloc(nv12Size(SMALL.w, SMALL.h), 128);
    b.fill(v, 0, SMALL.w * SMALL.h);
    return b;
  };
  const r = {
    now,
    kids,
    events,
    timers,
    pump,
    feeders,
    encoders,
    main: (v: number, c: FakeChild = feeders('surau-cam')[0]!.c): void => void c.stdout.emit('data', bigFrame(v)),
    small: (v: number, c: FakeChild = feeders('surau-cam2')[0]!.c): void => void c.stdout.emit('data', smallFrame(v)),
    smallOf: (v: number, c: FakeChild): void => void c.stdout.emit('data', smallFrame(v)),
    step(ms = 40): void {
      now.t += ms;
      pump.tick();
    },
    /** Steps of 40 ms; main every step, small every step when `small` is given. */
    run(ms: number, o: { main?: number; small?: number } = {}): void {
      for (let t = 0; t < ms; t += 40) {
        if (o.main !== undefined) r.main(o.main);
        if (o.small !== undefined) r.small(o.small);
        r.step(40);
      }
    },
    lastOut: (): Buffer => encoders().at(-1)!.c.written.at(-1)!,
    evs: (name: string): PumpEvent[] => events.filter((e) => e.ev === name),
  };
  return r;
}
type Rig = ReturnType<typeof rig>;

/** Pixel of the picture's luma at the middle of the corner rectangle, and at a point far outside it. */
function lumaAt(frame: Buffer, corner: PipCorner): number {
  const r = cornerRect(corner, W, H);
  return frame[(r.y + r.h / 2) * W + r.x + r.w / 2]!;
}
const OUTSIDE = (frame: Buffer): number => frame[2 * W + 2]!;

function started(over: Record<string, unknown> = {}): Rig {
  const r = rig(over);
  r.pump.start();
  r.main(1);
  r.main(2);
  r.pump.tick();
  return r;
}

function withSmallShown(over: Record<string, unknown> = {}): Rig {
  const r = started(over);
  r.run(1200, { main: 10, small: 200 });
  expect(r.evs('small_shown')).toHaveLength(1);
  return r;
}

describe('the frame clock', () => {
  it('starts two feeders, then the encoder once the main picture flows, and writes the first frame at once', () => {
    const r = rig();
    r.pump.start();
    expect(r.feeders('surau-cam')).toHaveLength(1);
    expect(r.feeders('surau-cam2')).toHaveLength(1);
    expect(r.encoders()).toHaveLength(0);
    r.main(1);
    r.pump.tick();
    expect(r.encoders()).toHaveLength(0);
    r.main(2);
    r.pump.tick();
    expect(r.encoders()).toHaveLength(1);
    expect(r.lastOut()[0]).toBe(1);
    expect(r.lastOut()).toHaveLength(nv12Size(W, H));
  });

  it('writes one finished frame per tick whatever the feeders do', () => {
    const r = started();
    const enc = r.encoders()[0]!.c;
    expect(enc.writes).toBe(1);
    r.pump.tick();
    expect(enc.writes).toBe(1);
    for (let i = 1; i <= 20; i++) {
      // the main feeder is quiet on some ticks and bursts on others; the small one never sends
      if (i % 3 === 0) r.main(i);
      if (i % 7 === 0) {
        r.main(100 + i);
        r.main(100 + i);
      }
      r.step(40);
      expect(enc.writes).toBe(1 + i);
    }
    expect(r.pump.status().repeatedMain).toBeGreaterThan(0);
    expect(r.pump.status().encoderLaunches).toBe(1);
  });

  it('puts the small picture in its corner only after steady frames, main everywhere else', () => {
    const r = started();
    r.run(800, { main: 10, small: 200 });
    expect(lumaAt(r.lastOut(), 'br')).toBe(10);
    r.run(400, { main: 10, small: 200 });
    expect(r.evs('small_shown')).toHaveLength(1);
    expect(lumaAt(r.lastOut(), 'br')).toBe(200);
    expect(OUTSIDE(r.lastOut())).toBe(10);
    expect(lumaAt(r.lastOut(), 'tl')).toBe(10);
  });

  it('no small frame for SMALL_STALL_MS leaves the small picture out, the encoder is not started again', () => {
    const r = withSmallShown();
    const cam2 = r.feeders('surau-cam2')[0]!.c;
    r.run(640, { main: 10 });
    expect(r.evs('small_lost')).toHaveLength(0);
    expect(lumaAt(r.lastOut(), 'br')).toBe(200);
    r.run(160, { main: 10 });
    expect(r.evs('small_lost')).toHaveLength(1);
    expect(lumaAt(r.lastOut(), 'br')).toBe(10);
    expect(r.pump.status().smallShown).toBe(false);
    // the silent feeder is ended and not started again by the clock: the Box decides when it comes back
    expect(cam2.killed).toBe(true);
    r.run(3000, { main: 10 });
    expect(r.feeders('surau-cam2')).toHaveLength(1);
    expect(r.encoders()).toHaveLength(1);
    expect(r.pump.status().encoderLaunches).toBe(1);
    expect(r.evs('small_feeder_ended').length).toBeGreaterThan(0);
  });

  it('feeder B exit does the same', () => {
    const r = withSmallShown();
    r.feeders('surau-cam2')[0]!.c.die();
    r.run(80, { main: 10 });
    expect(r.evs('small_lost')).toHaveLength(1);
    expect(lumaAt(r.lastOut(), 'br')).toBe(10);
    expect(r.encoders()).toHaveLength(1);
    expect(r.feeders('surau-cam2')).toHaveLength(1);
    expect(r.pump.status().encoderLaunches).toBe(1);
  });

  it('small steady for 1 s shows it again', () => {
    const r = withSmallShown();
    r.feeders('surau-cam2')[0]!.c.die();
    r.run(80, { main: 10 });
    r.pump.setSmall('surau-cam2');
    expect(r.feeders('surau-cam2')).toHaveLength(2);
    const back = r.feeders('surau-cam2')[1]!.c;
    for (let t = 0; t < 960; t += 40) {
      r.main(10);
      r.smallOf(150, back);
      r.step(40);
    }
    expect(lumaAt(r.lastOut(), 'br')).toBe(10);
    for (let t = 0; t < 120; t += 40) {
      r.main(10);
      r.smallOf(150, back);
      r.step(40);
    }
    expect(r.evs('small_shown')).toHaveLength(2);
    expect(lumaAt(r.lastOut(), 'br')).toBe(150);
    expect(r.encoders()).toHaveLength(1);
  });

  it('three losses in 60 s raise the steady time to 5 s', () => {
    const r = withSmallShown();
    let cam2 = r.feeders('surau-cam2')[0]!.c;
    const lose = (): void => {
      cam2.die();
      r.run(80, { main: 10 });
      r.pump.setSmall('surau-cam2');
      cam2 = r.feeders('surau-cam2').at(-1)!.c;
    };
    const deliver = (ms: number): void => {
      for (let t = 0; t < ms; t += 40) {
        r.main(10);
        r.smallOf(150, cam2);
        r.step(40);
      }
    };
    lose();
    deliver(1200);
    expect(r.evs('small_shown')).toHaveLength(2);
    lose();
    deliver(1200);
    expect(r.evs('small_shown')).toHaveLength(3);
    lose();
    // that was the third loss: 1.2 s of steady frames is no longer enough
    deliver(1200);
    expect(r.evs('small_shown')).toHaveLength(3);
    expect(lumaAt(r.lastOut(), 'br')).toBe(10);
    deliver(4000);
    expect(r.evs('small_shown')).toHaveLength(4);
    expect(lumaAt(r.lastOut(), 'br')).toBe(150);
  });

  it('corner, hide and show change the next frame and start nothing', () => {
    const r = withSmallShown();
    const spawned = r.kids.length;
    r.pump.setCorner('tl');
    r.run(40, { main: 10, small: 200 });
    expect(lumaAt(r.lastOut(), 'tl')).toBe(200);
    expect(lumaAt(r.lastOut(), 'br')).toBe(10);
    r.pump.hide();
    r.run(40, { main: 10, small: 200 });
    expect(lumaAt(r.lastOut(), 'tl')).toBe(10);
    expect(r.evs('small_lost')).toHaveLength(0);
    r.pump.show();
    r.run(40, { main: 10, small: 200 });
    expect(lumaAt(r.lastOut(), 'tl')).toBe(200);
    r.pump.setCorner('tr');
    r.run(40, { main: 10, small: 200 });
    expect(lumaAt(r.lastOut(), 'tr')).toBe(200);
    expect(r.kids.length).toBe(spawned);
    expect(r.pump.status().corner).toBe('tr');
  });

  it('a loss while hidden raises nothing and the picture stays hidden when it returns', () => {
    const r = withSmallShown();
    r.pump.hide();
    r.feeders('surau-cam2')[0]!.c.die();
    r.run(80, { main: 10 });
    r.pump.setSmall('surau-cam2');
    const back = r.feeders('surau-cam2')[1]!.c;
    for (let t = 0; t < 1400; t += 40) {
      r.main(10);
      r.smallOf(150, back);
      r.step(40);
    }
    expect(lumaAt(r.lastOut(), 'br')).toBe(10);
    r.pump.show();
    r.run(40, { main: 10 });
    r.smallOf(150, back);
    r.run(40, { main: 10 });
    expect(lumaAt(r.lastOut(), 'br')).toBe(150);
  });

  it('small off stops feeder B and leaves the encoder and the main picture running', () => {
    const r = withSmallShown();
    r.pump.setSmall(null);
    expect(r.feeders('surau-cam2')[0]!.c.killed).toBe(true);
    r.run(200, { main: 10 });
    expect(lumaAt(r.lastOut(), 'br')).toBe(10);
    expect(r.evs('small_lost')).toHaveLength(0);
    r.run(3000, { main: 10 });
    expect(r.feeders('surau-cam2')).toHaveLength(1);
    expect(r.encoders()).toHaveLength(1);
  });

  describe('swap', () => {
    it('starts two new feeders, changes on one tick when both deliver, then ends the old pair', () => {
      const r = withSmallShown();
      const oldMain = r.feeders('surau-cam')[0]!.c;
      const oldSmall = r.feeders('surau-cam2')[0]!.c;
      r.pump.swap();
      // the new pair: the old small source as main at full size, the old main source as small
      const newMain = r.feeders('surau-cam2')[1]!.c;
      const newSmall = r.feeders('surau-cam')[1]!.c;
      expect(r.encoders()).toHaveLength(1);
      const feed = (): void => {
        r.main(10, oldMain);
        r.smallOf(200, oldSmall);
      };
      feed();
      r.step();
      expect(oldMain.killed || oldSmall.killed).toBe(false);
      r.main(77, newMain);
      r.main(77, newMain);
      feed();
      r.step();
      // only one of the two new feeders delivers: nothing changes
      expect(lumaAt(r.lastOut(), 'br')).toBe(200);
      expect(OUTSIDE(r.lastOut())).toBe(10);
      expect(r.evs('swapped')).toHaveLength(0);
      r.smallOf(88, newSmall);
      r.main(77, newMain);
      feed();
      r.step();
      expect(r.evs('swapped')).toHaveLength(1);
      expect(OUTSIDE(r.lastOut())).toBe(77);
      expect(lumaAt(r.lastOut(), 'br')).toBe(88);
      expect(oldMain.killed).toBe(true);
      expect(oldSmall.killed).toBe(true);
      expect(newMain.killed).toBe(false);
      expect(newSmall.killed).toBe(false);
      expect(r.pump.status().swapMs).not.toBeNull();
      expect(r.pump.status().paths).toEqual({ main: 'surau-cam2', small: 'surau-cam' });
      expect(r.encoders()).toHaveLength(1);
      expect(r.pump.status().encoderLaunches).toBe(1);
    });

    it('a swap whose new feeder never delivers is given up after 8 s and the old layout stays', () => {
      const r = withSmallShown();
      r.pump.swap();
      const newMain = r.feeders('surau-cam2')[1]!.c;
      const newSmall = r.feeders('surau-cam')[1]!.c;
      r.main(77, newMain);
      r.main(77, newMain);
      r.run(7800, { main: 10, small: 200 });
      expect(r.evs('swap_given_up')).toHaveLength(0);
      r.run(400, { main: 10, small: 200 });
      expect(r.evs('swap_given_up')).toHaveLength(1);
      expect(newMain.killed).toBe(true);
      expect(newSmall.killed).toBe(true);
      expect(r.feeders('surau-cam')[0]!.c.killed).toBe(false);
      expect(OUTSIDE(r.lastOut())).toBe(10);
      expect(lumaAt(r.lastOut(), 'br')).toBe(200);
      expect(r.pump.status().paths).toEqual({ main: 'surau-cam', small: 'surau-cam2' });
      expect(r.evs('swapped')).toHaveLength(0);
    });

    it('a second swap while one is going is ignored', () => {
      const r = withSmallShown();
      r.pump.swap();
      const n = r.kids.length;
      r.pump.swap();
      expect(r.kids.length).toBe(n);
    });
  });

  it('main lost repeats the last frame and restarts feeder A', () => {
    const r = withSmallShown();
    const camA = r.feeders('surau-cam')[0]!.c;
    camA.die();
    const writes = r.encoders()[0]!.c.writes;
    const repeated = r.pump.status().repeatedMain;
    r.run(400, { small: 200 });
    expect(r.encoders()[0]!.c.writes).toBe(writes + 10);
    expect(OUTSIDE(r.lastOut())).toBe(10);
    expect(r.pump.status().repeatedMain).toBeGreaterThan(repeated);
    expect(r.feeders('surau-cam')).toHaveLength(1);
    r.run(200, { small: 200 });
    expect(r.feeders('surau-cam')).toHaveLength(2);
    const camB = r.feeders('surau-cam')[1]!.c;
    r.main(99, camB);
    r.main(99, camB);
    r.run(120, { small: 200 });
    expect(OUTSIDE(r.lastOut())).toBe(99);
    expect(r.encoders()).toHaveLength(1);
    expect(r.evs('main_feeder_ended')).toHaveLength(1);
  });

  it('a feeder that sends nothing for 8 s is ended and started again', () => {
    const r = started();
    r.run(8200, { small: 200 });
    expect(r.feeders('surau-cam')[0]!.c.killed).toBe(true);
    r.run(1000, { small: 200 });
    expect(r.feeders('surau-cam').length).toBeGreaterThan(1);
  });

  describe('graphics-chip filters that do not work on this machine', () => {
    const plain = (k: Spawned): boolean => !k.args.includes('-hwaccel_output_format') && k.args.some((x) => x.startsWith('scale=')) && !k.args.some((x) => x.includes('vpp_qsv'));

    const qsvErr = (k: Spawned): void => void k.c.stderr.emit('data', Buffer.from('[Parsed_scale_qsv_0 @ 0000] Could not create the texture (80070057)\n'));

    it('a graphics-chip feeder that ends with no whole frame is started again at once without the filters, and so is every later one', () => {
      const r = rig({ feeders: 'qsv' });
      r.pump.start();
      expect(r.feeders('surau-cam')[0]!.args).toContain('-hwaccel_output_format');
      expect(r.feeders('surau-cam2')[0]!.args).toContain('-hwaccel_output_format');
      qsvErr(r.feeders('surau-cam')[0]!);
      r.feeders('surau-cam')[0]!.c.die();
      expect(r.feeders('surau-cam')).toHaveLength(2);
      expect(plain(r.feeders('surau-cam')[1]!)).toBe(true);
      expect(r.evs('feeder_qsv_fallback')).toHaveLength(1);
      expect(r.evs('feeder_qsv_fallback')[0]!.role).toBe('main');
      // the small one goes the same way, and the event is not given a second time
      qsvErr(r.feeders('surau-cam2')[0]!);
      r.feeders('surau-cam2')[0]!.c.die();
      expect(r.feeders('surau-cam2')).toHaveLength(2);
      expect(plain(r.feeders('surau-cam2')[1]!)).toBe(true);
      expect(r.evs('feeder_qsv_fallback')).toHaveLength(1);
      // frames from the new pair, then a swap: its new feeders are plain too
      for (let i = 0; i < 40; i++) {
        r.main(10, r.feeders('surau-cam')[1]!.c);
        r.smallOf(200, r.feeders('surau-cam2')[1]!.c);
        r.step();
      }
      r.pump.swap();
      expect(plain(r.feeders('surau-cam2')[2]!)).toBe(true);
      expect(plain(r.feeders('surau-cam')[2]!)).toBe(true);
      expect(r.evs('feeder_qsv_fallback')).toHaveLength(1);
    });

    it('a graphics-chip feeder that sent nothing for 8 s and gave the error text counts the same', () => {
      const r = rig({ feeders: 'qsv' });
      r.pump.start();
      qsvErr(r.feeders('surau-cam')[0]!);
      r.run(8200);
      expect(r.evs('feeder_qsv_fallback')).toHaveLength(1);
      expect(r.feeders('surau-cam').some((k) => plain(k))).toBe(true);
    });

    it('the 8 s silence path with no error text does not trigger the fallback', () => {
      const r = rig({ feeders: 'qsv' });
      r.pump.start();
      r.run(8200);
      expect(r.evs('feeder_qsv_fallback')).toHaveLength(0);
      expect(r.feeders('surau-cam').some((k) => plain(k))).toBe(false);
    });

    it('a graphics-chip feeder that ends with no frame and no error text keeps the filters, after the normal retry delay for main', () => {
      const r = rig({ feeders: 'qsv' });
      r.pump.start();
      r.feeders('surau-cam')[0]!.c.stderr.emit('data', Buffer.from('Connection refused\n'));
      r.feeders('surau-cam')[0]!.c.die();
      expect(r.evs('feeder_qsv_fallback')).toHaveLength(0);
      expect(r.feeders('surau-cam')).toHaveLength(1);
      r.run(1500, { small: 200 });
      expect(r.evs('feeder_qsv_fallback')).toHaveLength(0);
      expect(r.feeders('surau-cam').length).toBeGreaterThan(1);
      expect(r.feeders('surau-cam')[1]!.args).toContain('-hwaccel_output_format');
    });

    it('the error text pattern matches the known filter failures and not a plain connection error', () => {
      expect(QSV_FILTER_FAILED.test('Could not create the texture (80070057)')).toBe(true);
      expect(QSV_FILTER_FAILED.test('Error reinitializing filters!')).toBe(true);
      expect(QSV_FILTER_FAILED.test('Server returned 404 Not Found')).toBe(false);
    });

    it('a graphics-chip feeder that had frames and then died is started again as before, with the filters', () => {
      const r = rig({ feeders: 'qsv' });
      r.pump.start();
      r.main(1);
      r.main(2);
      r.pump.tick();
      r.feeders('surau-cam')[0]!.c.die();
      r.run(700, { small: 200 });
      expect(r.feeders('surau-cam')).toHaveLength(2);
      expect(r.feeders('surau-cam')[1]!.args).toContain('-hwaccel_output_format');
      expect(r.evs('feeder_qsv_fallback')).toHaveLength(0);
    });
  });

  it('no address, key or password in any argument except the loopback box login', () => {
    const r = withSmallShown();
    r.pump.swap();
    for (const k of r.kids) {
      for (const a of k.args) {
        if (a.includes('://')) expect(a).toMatch(/^rtsp:\/\/box:Passw0rd12@127\.0\.0\.1:8554\/[A-Za-z0-9_-]+$/);
        else expect(a).not.toContain(PASS);
        expect(a).not.toMatch(/\b(?:\d{1,3}\.){3}\d{1,3}\b(?<!127\.0\.0\.1)/);
      }
      expect(k.env?.PIP_RTSP_BASE).toBeUndefined();
      expect(JSON.stringify(k.env ?? {})).not.toContain(PASS);
    }
  });

  it('the encoder gets plain frames on its one input and writes picture only', () => {
    const r = started();
    const a = r.encoders()[0]!.args;
    expect(a).toContain('pipe:0');
    expect(a).toContain('-an');
    expect(a).toContain('h264_qsv');
    expect(a.filter((x) => x === '-i')).toHaveLength(1);
    expect(a[a.indexOf('-video_size') + 1]).toBe(`${W}x${H}`);
    expect(a.at(-1)).toBe(`rtsp://box:${PASS}@127.0.0.1:8554/surau-pip`);
  });

  it('ten failures in five minutes is failed', () => {
    const r = started();
    for (let i = 1; i <= 10; i++) {
      expect(r.pump.status().failed).toBe(false);
      r.encoders().at(-1)!.c.die(1);
      let guard = 0;
      while (!r.pump.status().failed && r.encoders().length < i + 1 && guard++ < 100) {
        r.main(5);
        r.small(5);
        r.step(1000);
      }
    }
    expect(r.encoders()).toHaveLength(10);
    expect(r.pump.status().failed).toBe(true);
    expect(r.evs('failed')).toHaveLength(1);
    r.run(40_000, { main: 5 });
    expect(r.encoders()).toHaveLength(10);
  });

  it('a run of a minute clears the failure streak', () => {
    const r = started();
    for (let i = 0; i < 12; i++) {
      r.encoders().at(-1)!.c.die(1);
      const n = r.encoders().length;
      let guard = 0;
      while (r.encoders().length === n && guard++ < 100) {
        r.main(5);
        r.step(1000);
      }
      for (let t = 0; t < 65; t++) {
        r.main(5);
        r.step(1000);
      }
    }
    expect(r.pump.status().failed).toBe(false);
  });

  it('stop ends all processes within the limit', async () => {
    const r = withSmallShown();
    r.pump.swap();
    const n = r.kids.length;
    expect(n).toBe(5);
    await r.pump.stop();
    expect(r.kids.every((k) => k.c.killed)).toBe(true);
    r.step(40);
    expect(r.kids).toHaveLength(n);
  });

  it('stop gives up waiting for a process that will not end, after the limit', async () => {
    const r = started();
    r.kids.forEach((k) => (k.c.ignoreKill = true));
    let done = false;
    const p = r.pump.stop().then(() => (done = true));
    await Promise.resolve();
    expect(done).toBe(false);
    r.timers.filter((t) => t.ms === 1234).forEach((t) => t.fn());
    await p;
    expect(done).toBe(true);
  });

  it('a stalled encoder pipe drops frames instead of growing memory', () => {
    const r = started();
    const enc = r.encoders()[0]!.c;
    enc.stall = true;
    for (let i = 0; i < 400; i++) {
      r.main(3);
      r.step(40);
    }
    // only the output buffers are ever in flight; frames beyond the owed limit are given up
    expect(enc.writes).toBeLessThanOrEqual(1 + 3);
    expect(r.pump.status().givenUp).toBeGreaterThan(0);
    expect(r.pump.status().written).toBeLessThanOrEqual(1 + 3);
  });

  it('status reports the counters the Box shows', () => {
    const r = withSmallShown();
    const s = r.pump.status();
    expect(s).toMatchObject({ fps: 25, encoderLaunches: 1, corner: 'br', hidden: false, smallShown: true, failed: false, swapMs: null });
    expect(s.written).toBeGreaterThan(20);
    expect(s.maxGapMs).toBeGreaterThan(0);
  });

  it('commands from standard input drive the same calls', () => {
    const r = withSmallShown();
    r.pump.command('corner tl');
    r.pump.command('hide');
    r.run(40, { main: 10, small: 200 });
    expect(lumaAt(r.lastOut(), 'tl')).toBe(10);
    r.pump.command('show');
    r.run(40, { main: 10, small: 200 });
    expect(lumaAt(r.lastOut(), 'tl')).toBe(200);
    r.pump.command('bad nonsense');
    expect(r.evs('bad_command')).toHaveLength(1);
    r.pump.command('corner xx');
    expect(r.evs('bad_command')).toHaveLength(2);
    r.pump.command('small a b c');
    expect(r.evs('bad_command')).toHaveLength(3);
    r.pump.command('small bad;path');
    expect(r.evs('bad_command')).toHaveLength(4);
    r.pump.command('status');
    expect(r.evs('status').length).toBeGreaterThan(0);
  });
});

describe('argument lists', () => {
  const login = { rtspPort: 8554, rtspUser: 'box', rtspPass: PASS };

  it('feederArgs has one loopback input and plain frames on the pipe', () => {
    for (const decode of ['qsv', 'system', 'software'] as const) {
      const a = feederArgs({ path: 'surau-cam', size: { w: 1920, h: 1080 }, decode, ...login });
      expect(a.filter((x) => x === '-i')).toHaveLength(1);
      expect(a[a.indexOf('-i') + 1]).toBe(`rtsp://box:${PASS}@127.0.0.1:8554/surau-cam`);
      expect(a.slice(-5)).toEqual(['-pix_fmt', 'nv12', '-flush_packets', '1', 'pipe:1']);
      expect(a).toContain('rawvideo');
      expect(a).toContain('pipe:1');
      expect(a.join(' ')).toMatch(/(w=)?1920:(h=)?1080/);
      expect(a).toContain('-map');
      expect(a.includes('h264_qsv')).toBe(decode !== 'software');
    }
  });
  it('feederArgs at the small size uses that size', () => {
    const a = feederArgs({ path: 'surau-cam2', size: { w: 498, h: 280 }, decode: 'software', ...login });
    expect(a.join(' ')).toContain('scale=498:280');
  });
  it('feederArgs and encoderArgs refuse a bad path, port, user, password or size', () => {
    const ok = { path: 'surau-cam', size: { w: 498, h: 280 }, ...login };
    expect(() => feederArgs({ ...ok, path: 'a b' })).toThrow(RangeError);
    expect(() => feederArgs({ ...ok, path: 'a/../b' })).toThrow(RangeError);
    expect(() => feederArgs({ ...ok, rtspPort: 0 })).toThrow(RangeError);
    expect(() => feederArgs({ ...ok, rtspUser: 'b@x' })).toThrow(RangeError);
    expect(() => feederArgs({ ...ok, rtspPass: 'short' })).toThrow(RangeError);
    expect(() => feederArgs({ ...ok, size: { w: 499, h: 280 } })).toThrow(RangeError);
    const e = { out: 'surau-pip', size: { w: 1920, h: 1080 }, fps: 25, ...login };
    expect(() => encoderArgs({ ...e, out: 'x;y' })).toThrow(RangeError);
    expect(() => encoderArgs({ ...e, fps: 0 })).toThrow(RangeError);
    expect(() => encoderArgs({ ...e, size: { w: 1921, h: 1080 } })).toThrow(RangeError);
  });
  it('encoderArgs: one raw input, picture only, a key frame every second, no B frames', () => {
    const a = encoderArgs({ out: 'surau-pip', size: { w: 1280, h: 720 }, fps: 30, ...login });
    expect(a.filter((x) => x === '-i')).toHaveLength(1);
    expect(a[a.indexOf('-i') + 1]).toBe('pipe:0');
    expect(a[a.indexOf('-video_size') + 1]).toBe('1280x720');
    expect(a[a.indexOf('-g') + 1]).toBe('30');
    expect(a[a.indexOf('-bf') + 1]).toBe('0');
    expect(a[a.indexOf('-b:v') + 1]).toBe('5M');
    expect(a).toContain('-an');
    expect(a.at(-1)).toBe(`rtsp://box:${PASS}@127.0.0.1:8554/surau-pip`);
  });
  it('encoderArgs to the null sink has no address at all', () => {
    const a = encoderArgs({ out: 'surau-pip', size: { w: 1280, h: 720 }, fps: 25, sink: 'null', ...login });
    expect(a.slice(-3)).toEqual(['-f', 'null', '-']);
    expect(a.join(' ')).not.toContain('rtsp');
    expect(a.join(' ')).not.toContain(PASS);
  });
});

describe('parsePumpArgs', () => {
  const base = `rtsp://box:${PASS}@127.0.0.1:8554`;
  const argv = ['--ffmpeg', 'C:/ff/ffmpeg.exe', '--main', 'surau-cam', '--small', 'surau-cam2', '--out', 'surau-pip', '--width', '1920', '--height', '1080', '--fps', '25', '--corner', 'br', '--feeders', 'lean'];

  it('reads the login from the environment, not from the arguments', () => {
    const o = parsePumpArgs(argv, { PIP_RTSP_BASE: base });
    expect(o).toMatchObject({ ffmpeg: 'C:/ff/ffmpeg.exe', rtsp: { port: 8554, user: 'box', pass: PASS }, width: 1920, height: 1080, fps: 25, corner: 'br', feeders: 'lean' });
    expect(o.paths).toEqual({ main: 'surau-cam', small: 'surau-cam2', out: 'surau-pip' });
  });
  it('a small path may be left out', () => {
    const o = parsePumpArgs(argv.filter((_, i) => i < 4 || i > 5), { PIP_RTSP_BASE: base });
    expect(o.paths.small).toBeNull();
  });
  it('refuses an address that is not loopback, a missing login and odd values', () => {
    expect(() => parsePumpArgs(argv, { PIP_RTSP_BASE: `rtsp://box:${PASS}@10.168.1.5:8554` })).toThrow();
    expect(() => parsePumpArgs(argv, { PIP_RTSP_BASE: 'rtsp://127.0.0.1:8554' })).toThrow();
    expect(() => parsePumpArgs(argv, {})).toThrow();
    expect(() => parsePumpArgs(argv.map((a) => (a === 'surau-cam' ? 'a/b' : a)), { PIP_RTSP_BASE: base })).toThrow();
    expect(() => parsePumpArgs(argv.map((a) => (a === '25' ? '24' : a)), { PIP_RTSP_BASE: base })).toThrow();
    expect(() => parsePumpArgs(argv.map((a) => (a === 'br' ? 'zz' : a)), { PIP_RTSP_BASE: base })).toThrow();
  });
});
