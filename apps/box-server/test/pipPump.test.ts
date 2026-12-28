import { spawnSync } from 'node:child_process';
import { EventEmitter } from 'node:events';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it, vi } from 'vitest';
import type { PipCorner } from '@surau/core';
import { cornerRect, nv12Size, scaleNv12Into } from '../src/live/pipFrame.ts';
import { PipPump, QSV_FILTER_FAILED, encoderArgs, feederArgs, parsePumpArgs, sizedFeederArgs, withSoundEncoderArgs } from '../src/live/pipPump.ts';
import type { FeederOut, PumpChild, PumpEvent, PumpSpawn } from '../src/live/pipPump.ts';
import type { YtWant } from '../src/live/ytLayout.ts';
import { FramingRig } from '../src/live/framing/framingRig.ts';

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
  /** The fourth pipe (the sound of the YouTube picture). */
  stdio = [null, null, null, Object.assign(new EventEmitter(), { got: [] as Buffer[], writable: true, write(this: { got: Buffer[] }, b: Buffer): boolean { this.got.push(b); return true; } })];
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
  // every feeder delivers frames of the main size; the clock makes the small picture itself
  const smallFrame = bigFrame;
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

  it('a gap in the small frames keeps the last good frame in the corner: no blink, the feeder is not ended', () => {
    const r = withSmallShown();
    const cam2 = r.feeders('surau-cam2')[0]!.c;
    r.run(2500, { main: 10 });
    expect(r.evs('small_lost')).toHaveLength(0);
    expect(lumaAt(r.lastOut(), 'br')).toBe(200);
    expect(r.pump.status().smallShown).toBe(true);
    expect(cam2.killed).toBe(false);
    // frames come back: nothing was hidden, nothing to wait for
    r.run(80, { main: 10, small: 180 });
    expect(lumaAt(r.lastOut(), 'br')).toBe(180);
    expect(r.evs('small_lost')).toHaveLength(0);
    expect(r.evs('small_shown')).toHaveLength(1);
  });

  it('3 s without a small frame hides the picture and says small_lost; the feeder is still not ended', () => {
    const r = withSmallShown();
    const cam2 = r.feeders('surau-cam2')[0]!.c;
    r.run(3120, { main: 10 });
    expect(r.evs('small_lost')).toHaveLength(1);
    expect(r.evs('small_lost')[0]!.why).toBe('no frame');
    expect(lumaAt(r.lastOut(), 'br')).toBe(10);
    expect(r.pump.status().smallShown).toBe(false);
    expect(cam2.killed).toBe(false);
    expect(r.evs('small_feeder_ended')).toHaveLength(0);
    expect(r.feeders('surau-cam2')).toHaveLength(1);
    expect(r.encoders()).toHaveLength(1);
    // 1 s of steady frames and it is shown again
    r.run(960, { main: 10, small: 150 });
    expect(lumaAt(r.lastOut(), 'br')).toBe(10);
    r.run(120, { main: 10, small: 150 });
    expect(r.evs('small_shown')).toHaveLength(2);
    expect(lumaAt(r.lastOut(), 'br')).toBe(150);
    expect(r.pump.status().encoderLaunches).toBe(1);
  });

  it('8 s without any small frame ends the small feeder (small_feeder_ended) and the clock does not start it again', () => {
    const r = withSmallShown();
    const cam2 = r.feeders('surau-cam2')[0]!.c;
    r.run(7800, { main: 10 });
    expect(cam2.killed).toBe(false);
    r.run(600, { main: 10 });
    expect(cam2.killed).toBe(true);
    expect(r.evs('small_feeder_ended')).toHaveLength(1);
    expect(r.evs('small_lost')).toHaveLength(1);
    r.run(3000, { main: 10 });
    expect(r.feeders('surau-cam2')).toHaveLength(1);
    expect(r.encoders()).toHaveLength(1);
    expect(r.pump.status().encoderLaunches).toBe(1);
  });

  it('the small corner is the downscale of the small feeder frame (clean, not a picked pixel)', () => {
    const r = started();
    const pattern = Buffer.alloc(nv12Size(W, H));
    for (let i = 0; i < pattern.length; i++) pattern[i] = (i * 7 + (i >> 4)) & 255;
    const cam2 = r.feeders('surau-cam2')[0]!.c;
    for (let t = 0; t < 1200; t += 40) {
      r.main(10);
      cam2.stdout.emit('data', pattern);
      r.step(40);
    }
    const expected = Buffer.alloc(nv12Size(SMALL.w, SMALL.h));
    scaleNv12Into(expected, SMALL.w, SMALL.h, pattern, W, H);
    const out = r.lastOut();
    for (let y = 0; y < SMALL.h; y++) {
      expect(out.subarray((SMALL.y + y) * W + SMALL.x, (SMALL.y + y) * W + SMALL.x + SMALL.w).equals(expected.subarray(y * SMALL.w, (y + 1) * SMALL.w))).toBe(true);
    }
    for (let y = 0; y < SMALL.h / 2; y++) {
      const o = W * H + (SMALL.y / 2 + y) * W + SMALL.x;
      const e = SMALL.w * SMALL.h + y * SMALL.w;
      expect(out.subarray(o, o + SMALL.w).equals(expected.subarray(e, e + SMALL.w))).toBe(true);
    }
    // outside the corner it is the main picture
    expect(OUTSIDE(out)).toBe(10);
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
    const PAIRS: Array<[string, string]> = [
      ['surau-cam', 'surau-cam2'],
      ['surau-cam', 'surau-in'],
      ['surau-in', 'surau-cam2'],
    ];

    for (const [pm, ps] of PAIRS) {
      it(`${pm} / ${ps}: swaps places both ways at once, without a new process`, () => {
        const r = rig({ paths: { main: pm, small: ps, out: 'surau-pip' } });
        r.pump.start();
        const m = r.feeders(pm)[0]!.c;
        const s = r.feeders(ps)[0]!.c;
        const feed = (): void => {
          r.main(10, m);
          r.main(200, s);
        };
        for (let t = 0; t < 1200; t += 40) {
          feed();
          r.step();
        }
        expect(r.evs('small_shown')).toHaveLength(1);
        expect(OUTSIDE(r.lastOut())).toBe(10);
        expect(lumaAt(r.lastOut(), 'br')).toBe(200);
        const spawned = r.kids.length;
        r.pump.swap();
        feed();
        r.step();
        expect(r.kids.length).toBe(spawned);
        expect(r.evs('swapped')).toHaveLength(1);
        expect(r.evs('swapped')[0]).toMatchObject({ main: ps, small: pm });
        expect(OUTSIDE(r.lastOut())).toBe(200);
        expect(lumaAt(r.lastOut(), 'br')).toBe(10);
        expect(r.pump.status().paths).toEqual({ main: ps, small: pm });
        expect(r.pump.status().swapMs).not.toBeNull();
        expect(m.killed || s.killed).toBe(false);
        expect(r.evs('small_lost')).toHaveLength(0);
        // and back
        r.pump.swap();
        feed();
        r.step();
        expect(r.kids.length).toBe(spawned);
        expect(r.evs('swapped')).toHaveLength(2);
        expect(r.evs('swapped')[1]).toMatchObject({ main: pm, small: ps });
        expect(OUTSIDE(r.lastOut())).toBe(10);
        expect(lumaAt(r.lastOut(), 'br')).toBe(200);
        expect(r.pump.status().paths).toEqual({ main: pm, small: ps });
        expect(r.pump.status().encoderLaunches).toBe(1);
        for (let t = 0; t < 400; t += 40) {
          feed();
          r.step();
        }
        expect(OUTSIDE(r.lastOut())).toBe(10);
        expect(lumaAt(r.lastOut(), 'br')).toBe(200);
      });
    }

    it('the corner after a swap is the downscale of the former main picture', () => {
      const r = withSmallShown();
      const m = r.feeders('surau-cam')[0]!.c;
      const s = r.feeders('surau-cam2')[0]!.c;
      const pattern = Buffer.alloc(nv12Size(W, H));
      for (let i = 0; i < pattern.length; i++) pattern[i] = (i * 5 + (i >> 3)) & 255;
      r.pump.swap();
      for (let i = 0; i < 6; i++) {
        m.stdout.emit('data', pattern);
        r.main(77, s);
        r.step();
      }
      const expected = Buffer.alloc(nv12Size(SMALL.w, SMALL.h));
      scaleNv12Into(expected, SMALL.w, SMALL.h, pattern, W, H);
      const out = r.lastOut();
      for (let y = 0; y < SMALL.h; y++) {
        expect(out.subarray((SMALL.y + y) * W + SMALL.x, (SMALL.y + y) * W + SMALL.x + SMALL.w).equals(expected.subarray(y * SMALL.w, (y + 1) * SMALL.w))).toBe(true);
      }
      expect(OUTSIDE(out)).toBe(77);
    });

    it('swaps even when the small feeder has not delivered a frame yet', () => {
      const r = started();
      const spawned = r.kids.length;
      r.pump.swap();
      r.run(80, { main: 10 });
      expect(r.kids.length).toBe(spawned);
      expect(r.evs('swapped')).toHaveLength(1);
      expect(r.pump.status().paths).toEqual({ main: 'surau-cam2', small: 'surau-cam' });
      // the new main (the old small feeder) starts to deliver: its picture takes over
      const cam2 = r.feeders('surau-cam2')[0]!.c;
      for (let t = 0; t < 400; t += 40) {
        r.main(10);
        r.main(77, cam2);
        r.step();
      }
      expect(OUTSIDE(r.lastOut())).toBe(77);
      expect(lumaAt(r.lastOut(), 'br')).toBe(10);
    });

    it('does nothing while there is no small picture', () => {
      const r = started({ paths: { main: 'surau-cam', small: null, out: 'surau-pip' } });
      const spawned = r.kids.length;
      r.pump.swap();
      r.run(80, { main: 10 });
      expect(r.kids.length).toBe(spawned);
      expect(r.evs('swapped')).toHaveLength(0);
      expect(r.pump.status().paths).toEqual({ main: 'surau-cam', small: null });
    });

    it('a second swap before the tick is ignored', () => {
      const r = withSmallShown();
      const n = r.kids.length;
      r.pump.swap();
      r.pump.swap();
      r.run(80, { main: 10, small: 200 });
      expect(r.kids.length).toBe(n);
      expect(r.evs('swapped')).toHaveLength(1);
    });

    it('the new main feeder that ends after a swap is started again on its own path', () => {
      const r = withSmallShown();
      r.pump.swap();
      r.run(80, { main: 10, small: 200 });
      const cam2 = r.feeders('surau-cam2')[0]!.c;
      cam2.die();
      r.run(200, { main: 10 });
      expect(r.evs('main_feeder_ended')).toHaveLength(1);
      expect(r.feeders('surau-cam2')).toHaveLength(1);
      r.run(600, { main: 10 });
      expect(r.feeders('surau-cam2')).toHaveLength(2);
      expect(r.feeders('surau-cam')).toHaveLength(1);
      // the restarted one is the former small path, so it is decoded in software, as before the swap
      expect(r.feeders('surau-cam2')[1]!.args).not.toContain('h264_qsv');
      const again = r.feeders('surau-cam2')[1]!.c;
      r.main(99, again);
      r.main(99, again);
      r.run(120, { main: 10 });
      expect(OUTSIDE(r.lastOut())).toBe(99);
      expect(r.encoders()).toHaveLength(1);
    });

    it('a feeder is decoded by its path, not by its role: the same arguments before and after a swap', () => {
      const r = withSmallShown();
      const before = r.kids.filter((k) => k.kind === 'feeder').map((k) => [k.path, k.args.includes('h264_qsv')]);
      r.pump.swap();
      r.run(80, { main: 10, small: 200 });
      expect(r.kids.filter((k) => k.kind === 'feeder').map((k) => [k.path, k.args.includes('h264_qsv')])).toEqual(before);
      expect(before).toEqual([['surau-cam', true], ['surau-cam2', false]]);
    });

    it('the crop follows the cropping camera: let go while it is the small picture, attached again when it is main', () => {
      const frames: Buffer[] = [];
      const fr = new FramingRig({ src: { w: 1920, h: 1080 }, now: () => 0, link: { sendFrame: (f) => { frames.push(Buffer.from(f)); return true; }, stop: () => {} } });
      const r = withSmallShown({ crop: { rig: fr, paths: ['surau-cam'] } });
      const cam = r.feeders('surau-cam')[0]!;
      expect(cam.args.join(' ')).toContain('crop@frame');
      expect(fr.status().crop).toBe(true);
      const spawned = r.kids.length;
      r.pump.swap();
      r.run(80, { main: 10, small: 200 });
      expect(r.kids.length).toBe(spawned);
      expect(fr.status().crop).toBe(false);
      r.pump.swap();
      r.run(80, { main: 10, small: 200 });
      expect(r.kids.length).toBe(spawned);
      expect(fr.status().crop).toBe(true);
      expect(cam.c.killed).toBe(false);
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

    it("the phone's picture never goes through the graphics-chip scaler (it stretches); a camera still does", () => {
      for (const paths of [{ main: 'surau-cam', small: 'surau-in', out: 'surau-pip' }, { main: 'surau-in', small: 'surau-cam2', out: 'surau-pip' }]) {
        const r = rig({ feeders: 'qsv', paths });
        r.pump.start();
        expect(plain(r.feeders('surau-in')[0]!)).toBe(true);
        const cam = paths.main === 'surau-in' ? 'surau-cam2' : 'surau-cam';
        expect(r.feeders(cam)[0]!.args.some((x) => x.includes('vpp_qsv'))).toBe(true);
      }
    });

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
      // frames from the new pair, then a swap: no process is started, the plain feeders stay
      for (let i = 0; i < 40; i++) {
        r.main(10, r.feeders('surau-cam')[1]!.c);
        r.smallOf(200, r.feeders('surau-cam2')[1]!.c);
        r.step();
      }
      const n = r.kids.length;
      r.pump.swap();
      r.run(80, {});
      expect(r.kids.length).toBe(n);
      expect(r.evs('swapped')).toHaveLength(1);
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
    r.run(80, { main: 10, small: 200 });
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
    expect(a).toEqual(expect.arrayContaining(['libx264', 'superfast', '5M']));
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
    r.run(80, { main: 10, small: 200 });
    const n = r.kids.length;
    expect(n).toBe(3);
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
  it('feederArgs at another size uses that size', () => {
    const a = feederArgs({ path: 'surau-cam2', size: { w: 498, h: 280 }, decode: 'software', ...login });
    expect(a.join(' ')).toContain('scale=498:280');
  });
  it('feederArgs keeps the aspect ratio of the source and pads with black, for system and software decode', () => {
    for (const decode of ['system', 'software'] as const) {
      const vf = feederArgs({ path: 'surau-in', size: { w: 1280, h: 720 }, decode, ...login });
      const f = vf[vf.indexOf('-vf') + 1]!;
      expect(f).toBe(
        'scale=1280:720:force_original_aspect_ratio=decrease:force_divisible_by=2:out_range=tv:out_color_matrix=bt709,pad=1280:720:(ow-iw)/2:(oh-ih)/2:color=black,setsar=1,format=nv12',
      );
      // the scale comes first, the pad after it, and the frame leaves as NV12 at the full size
      expect(f.indexOf('scale=')).toBeLessThan(f.indexOf('pad='));
      expect(f.endsWith('format=nv12')).toBe(true);
    }
  });
  it('feederArgs with the graphics-chip filters still scales to the full size (it is for 16:9 cameras)', () => {
    const a = feederArgs({ path: 'surau-cam', size: { w: 1280, h: 720 }, decode: 'qsv', ...login });
    expect(a[a.indexOf('-vf') + 1]).toContain('vpp_qsv=w=1280:h=720');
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

describe('the feeders that give finished sizes', () => {
  const login = { rtspPort: 8554, rtspUser: 'box', rtspPass: PASS };
  const outs: FeederOut[] = [
    { name: 'full', w: 1280, h: 720, fit: 'cover', pipe: 1 },
    { name: 'large', w: 960, h: 720, fit: 'fill', pipe: 4 },
    { name: 'small', w: 320, h: 180, fit: 'contain', pipe: 5 },
  ];
  const make = (over: Partial<Parameters<typeof sizedFeederArgs>[0]> = {}): string[] => sizedFeederArgs({ path: 'surau', fps: 25, outs, sound: false, ...login, ...over });
  const graph = (a: string[]): string => a[a.indexOf('-filter_complex') + 1]!;
  /** The filters of output n, without its labels. */
  const chain = (a: string[], n: number): string => graph(a).split(';').find((c) => c.endsWith(`[o${n}]`))!.slice(`[s${n}]`.length, -`[o${n}]`.length);

  it('reads one input and splits it once into as many pictures as are asked for', () => {
    for (const n of [1, 2, 3]) {
      const a = make({ outs: outs.slice(0, n) });
      expect(a.filter((x) => x === '-i')).toHaveLength(1);
      expect(graph(a).match(/split=(\d+)/)![1]).toBe(String(n));
      expect(graph(a).match(/split/g)).toHaveLength(1);
      expect(a.filter((x) => x === 'rawvideo')).toHaveLength(n);
    }
    const a = make();
    expect(a.filter((x) => x.startsWith('pipe:'))).toEqual(['pipe:1', 'pipe:4', 'pipe:5']);
    for (let n = 0; n < 3; n++) {
      for (const want of ['flags=fast_bilinear', 'out_range=tv', 'out_color_matrix=bt709', 'format=nv12']) expect(chain(a, n)).toContain(want);
    }
    expect(a.join(' ')).toContain('-map [o1] -fps_mode passthrough -f rawvideo -pix_fmt nv12 -flush_packets 1 pipe:4');
  });

  it('cover scales up and cuts, contain scales down and fills with black, fill only scales', () => {
    const one = (fit: FeederOut['fit']): string => chain(make({ outs: [{ name: 'large', w: 960, h: 720, fit, pipe: 1 }] }), 0);
    expect(one('cover')).toMatch(/^scale=960:720:force_original_aspect_ratio=increase:.*,crop=960:720,/);
    expect(one('contain')).toMatch(/^scale=960:720:force_original_aspect_ratio=decrease:.*,pad=960:720:\(ow-iw\)\/2:\(oh-ih\)\/2:color=black,/);
    expect(one('fill')).toMatch(/^scale=960:720:flags=/);
    for (const no of ['crop', 'pad', 'force_original_aspect_ratio']) expect(one('fill')).not.toContain(no);
  });

  it('the whole frame and the 320x180 small picture show an upright camera whole; beside the column and full height stay cover', () => {
    const small = (w: number, h: number, name: FeederOut['name'] = 'small'): string => chain(make({ outs: [{ name, w, h, fit: 'cover', pipe: 5 }] }), 0);
    expect(small(320, 180)).toContain("if(gt(ih,iw),min(320/iw,180/ih),max(320/iw,180/ih))");
    expect(small(320, 180)).toContain('crop=');
    expect(small(320, 180)).toContain('pad=320:180:');
    expect(small(320, 720)).not.toContain('gt(ih,iw)');
    expect(small(320, 720)).toContain('force_original_aspect_ratio=increase');
    expect(small(960, 720, 'large')).not.toContain('gt(ih,iw)');
    expect(small(1280, 720, 'full')).toContain('if(gt(ih,iw),min(1280/iw,720/ih),max(1280/iw,720/ih))');
    expect(small(1280, 720, 'full')).toContain('pad=1280:720:');
  });

  it('decodes on the chip into system memory, or without it', () => {
    expect(make()).toContain('h264_qsv');
    expect(make()).not.toContain('-hwaccel');
    expect(make({ decode: 'software' })).not.toContain('h264_qsv');
    expect(make({ decode: 'software' })).not.toContain('-init_hw_device');
  });

  it('with sound: a steady pace from the reader\'s zero and the sound copied on the fourth pipe', () => {
    const a = make({ sound: true });
    expect(graph(a)).toMatch(/^\[0:v:0\]fps=25:start_time=0,split=3/);
    expect(a.join(' ')).toContain('-map 0:a:0 -c:a copy -flush_packets 1 -f nut pipe:3');
    for (const no of ['-probesize', 'nobuffer', 'low_delay']) expect(a).not.toContain(no);
    const quiet = make();
    expect(graph(quiet)).not.toContain('fps=');
    expect(quiet).not.toContain('pipe:3');
    expect(quiet).toContain('nobuffer');
  });

  it('refuses a bad path, size, pipe or list', () => {
    const out = outs[0]!;
    const bad: Array<Partial<Parameters<typeof sizedFeederArgs>[0]>> = [
      { path: 'a/b' },
      { fps: 0 },
      { outs: [] },
      { outs: [{ ...out, w: 961 }] },
      { outs: [{ ...out, h: 0 }] },
      { outs: [{ ...out, pipe: 3 }] },
      { outs: [{ ...out, pipe: 0 }] },
      { outs: [out, { ...outs[1]!, pipe: 1 }] },
      { outs: [{ ...out, fit: 'x' as FeederOut['fit'] }] },
    ];
    for (const b of bad) expect(() => make(b), JSON.stringify(b)).toThrow(RangeError);
  });

  it('the login is masked in the clock\'s log', () => {
    const lines: string[] = [];
    const args = make();
    const r = rig({ log: (l: string) => lines.push(l), args: { feeder: () => args } });
    r.pump.start();
    r.kids[0]!.c.stderr.emit('data', Buffer.from(`${args[args.indexOf('-i') + 1]}: refused\n`));
    expect(lines.join(' ')).toContain('rtsp://box:***@127.0.0.1');
    expect(lines.join(' ')).not.toContain(PASS);
  });

  const ffmpeg = spawnSync('ffmpeg', ['-version']).status === 0;
  it.skipIf(!ffmpeg)('real ffmpeg: an upright 720x1280 picture is whole in 320x180 and fills 320x720', () => {
    /** The luma of one white picture of `w` by `h` through the small picture's own filters. */
    const luma = (w: number, h: number, src: string): Buffer => {
      const a = make({ outs: [{ name: 'small', w, h, fit: 'cover', pipe: 5 }] });
      const run = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', `color=white:s=${src}:r=25`, '-filter_complex', graph(a), '-map', '[o0]', '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'nv12', 'pipe:1']);
      expect(run.stderr.toString()).toBe('');
      expect(run.stdout.length).toBe(nv12Size(w, h));
      return run.stdout.subarray(0, w * h);
    };
    const row = (y: Buffer, w: number, at: number): number[] => [2, w / 2, w - 3].map((x) => y[at * w + x]!);
    const upright = row(luma(320, 180, '720x1280'), 320, 90);
    expect(upright[0]).toBeLessThan(20);
    expect(upright[1]).toBeGreaterThan(230);
    expect(upright[2]).toBeLessThan(20);
    // a wide camera still fills the small picture
    for (const v of row(luma(320, 180, '1440x1080'), 320, 2)) expect(v).toBeGreaterThan(230);
    for (const v of row(luma(320, 720, '720x1280'), 320, 2)) expect(v).toBeGreaterThan(230);
  }, 60_000);
});

describe('the encoder of the picture for YouTube is x264', () => {
  const login = { rtspPort: 8554, rtspUser: 'box', rtspPass: PASS };
  const base = { out: 'surau-pip-yt', size: { w: 1280, h: 720 }, fps: 25, ...login };

  it('encodes with the given preset at the fixed rate, a key frame every second, the sound copied', () => {
    for (const preset of ['superfast', 'ultrafast'] as const) {
      const e = withSoundEncoderArgs({ ...base, preset }).join(' ');
      expect(e).toContain(`-c:v libx264 -preset ${preset} -tune zerolatency -b:v 3300k -maxrate 3300k -bufsize 3300k -g 25 -bf 0`);
      expect(e).not.toContain('qsv');
      expect(e).not.toContain('-async_depth');
      expect(e).toContain('-c:a copy -muxdelay 0 -f rtsp');
      expect(e).toContain('-map 0:v:0 -map 1:a:0');
      expect(e).toContain('-copyts');
    }
  });

  it('refuses another preset, a bad path and a bad size', () => {
    expect(() => withSoundEncoderArgs({ ...base, preset: 'medium' as 'superfast' })).toThrow(RangeError);
    expect(() => withSoundEncoderArgs({ ...base, out: 'a b', preset: 'superfast' })).toThrow(RangeError);
    expect(() => withSoundEncoderArgs({ ...base, size: { w: 1, h: 720 }, preset: 'superfast' })).toThrow(RangeError);
  });
});

describe('the picture for YouTube laid out as the TV', () => {
  const YW = 1280;
  const YH = 720;
  const side: YtWant = { layout: 'side', corner: 'tr', bare: false, mainKind: 'camera', smallKind: 'camera' };
  const corner: YtWant = { ...side, layout: 'corner', corner: 'br' };

  /** A child with all six pipes; only the newest written frame is kept (1.4 MB each). */
  class YtChild extends FakeChild {
    override stdio = [null, null, null, ...[3, 4, 5].map(() => Object.assign(new EventEmitter(), { got: [] as Buffer[], writable: true, write(this: { got: Buffer[] }, b: Buffer): boolean { this.got.push(b); return true; } }))] as unknown as FakeChild['stdio'];
    waiting: Array<() => void> | null = null;
    override stdin = {
      writable: true,
      on: (): void => {},
      write: (b: Buffer, cb?: () => void): boolean => {
        this.writes++;
        this.written = [Buffer.from(b)];
        if (this.waiting) this.waiting.push(cb!);
        else cb?.();
        return true;
      },
    };
  }

  const frames = new Map<string, Buffer>();
  /** One grey picture, made once. */
  const grey = (w: number, h: number, v: number): Buffer => {
    const key = `${w}x${h}:${v}`;
    let b = frames.get(key);
    if (!b) {
      b = Buffer.alloc(nv12Size(w, h), v + 1);
      b.fill(v, 0, w * h);
      frames.set(key, b);
    }
    return b;
  };
  /** The pictures a feeder was started with: pipe and size, read from its arguments. */
  function outsOf(k: Spawned): Array<{ pipe: number; w: number; h: number; chain: string }> {
    const graph = k.args[k.args.indexOf('-filter_complex') + 1]!;
    return k.args.filter((a) => /^pipe:[145]$/.test(a)).map((p, n) => {
      const chain = graph.split(';').find((c) => c.endsWith(`[o${n}]`))!;
      const m = /pad=(\d+):(\d+)/.exec(chain) ?? /crop=(\d+):(\d+)/.exec(chain) ?? /scale=(\d+):(\d+)/.exec(chain)!;
      return { pipe: Number(p.slice(5)), w: Number(m[1]), h: Number(m[2]), chain };
    });
  }

  function ytRig(want: YtWant = side, o: { wide?: string[]; swapped?: boolean; small?: string | null } = {}) {
    const kids: Spawned[] = [];
    const spawn: PumpSpawn = (cmd, args, opts) => {
      const c = new YtChild();
      const url = args.find((a) => a.startsWith('rtsp://')) ?? '';
      kids.push({ cmd, args, env: opts.env, c, kind: args.includes('pipe:0') ? 'encoder' : 'feeder', path: url.slice(url.lastIndexOf('/') + 1) });
      return c as unknown as PumpChild;
    };
    const r = rig({
      paths: { main: 'surau', small: o.small === undefined ? 'surau-cam2' : o.small, out: 'surau-pip-yt' },
      width: YW, height: YH, withSound: true, spawn,
      yt: { want, preset: 'superfast', fullIsWide: o.wide ?? ['surau', 'surau-cam2'], ...(o.swapped === undefined ? {} : { swapped: o.swapped }) },
    });
    const feeders = (path: string): Spawned[] => kids.filter((k) => k.kind === 'feeder' && k.path === path);
    const encoders = (): Spawned[] => kids.filter((k) => k.kind === 'encoder');
    const pipe = (k: Spawned, n: number): EventEmitter & { got: Buffer[] } => (n === 1 ? k.c.stdout : (k.c.stdio as unknown as EventEmitter[])[n]) as EventEmitter & { got: Buffer[] };
    /** One frame on every pipe of this feeder. */
    const send = (k: Spawned, v: number): void => {
      for (const p of outsOf(k)) pipe(k, p.pipe).emit('data', grey(p.w, p.h, v));
    };
    const main = (v = 80): void => send(feeders('surau').at(-1)!, v);
    const small = (v = 200): void => send(feeders('surau-cam2').at(-1)!, v);
    return {
      ...r, kids, feeders, encoders, pipe, send, main, small,
      both(ms: number, m = 80, s = 200): void {
        for (let t = 0; t < ms; t += 40) {
          small(s);
          main(m);
          r.step(40);
        }
      },
      alone(ms: number, m = 80): void {
        for (let t = 0; t < ms; t += 40) {
          main(m);
          r.step(40);
        }
      },
      at: (x: number, y: number): number => encoders().at(-1)!.c.written.at(-1)![y * YW + x]!,
      chromaAt: (x: number, y: number): number => encoders().at(-1)!.c.written.at(-1)![YW * YH + (y / 2) * YW + x]!,
      writes: (): number => encoders().at(-1)!.c.writes,
    };
  }
  function shown(want?: YtWant, o?: Parameters<typeof ytRig>[1]): ReturnType<typeof ytRig> {
    const r = ytRig(want, o);
    r.pump.start();
    r.both(1200);
    expect(r.evs('small_shown')).toHaveLength(1);
    return r;
  }
  const dir = mkdtempSync(join(tmpdir(), 'maxcom-pump-test-'));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));
  const columnFile = (name: string, v: number, size = nv12Size(320, 540)): string => {
    const f = join(dir, name);
    writeFileSync(f, Buffer.alloc(size, v));
    return f;
  };

  it('side right: main, small and column stand in their own places, luma and chroma', async () => {
    const r = shown();
    // a path with a space, as under Program Files
    r.pump.command(`column ${columnFile('my column.nv12', 40)}`);
    await vi.waitFor(() => expect(r.evs('column_set')).toHaveLength(1));
    r.both(40);
    expect([r.at(10, 10), r.at(959, 719), r.at(960, 0), r.at(970, 10), r.at(1279, 179), r.at(960, 180), r.at(970, 300), r.at(1279, 719)]).toEqual([80, 80, 200, 200, 200, 40, 40, 40]);
    expect([r.chromaAt(958, 718), r.chromaAt(960, 0), r.chromaAt(1278, 178), r.chromaAt(960, 180)]).toEqual([81, 201, 201, 40]);
  });

  it('side left is the mirror; it is a new place only, so no process starts', () => {
    const r = shown();
    const n = r.kids.length;
    r.pump.command(`layout ${JSON.stringify({ ...side, corner: 'bl' })}`);
    r.both(40);
    expect([r.at(10, 10), r.at(319, 179), r.at(320, 10), r.at(1270, 700), r.at(10, 300)]).toEqual([200, 200, 80, 80, 16]);
    expect(r.kids).toHaveLength(n);
  });

  it('1,500 frames with a steady small source: every one has the small picture', () => {
    const r = shown();
    const n = r.writes();
    let without = 0;
    for (let i = 0; i < 1500; i++) {
      r.both(40);
      if (r.at(970, 10) !== 200 || r.at(10, 10) !== 80) without++;
    }
    expect(without).toBe(0);
    expect(r.writes()).toBe(n + 1500);
  });

  it('a small source with gaps under 3 s stays, on its last frame', () => {
    const r = shown();
    for (let i = 0; i < 20; i++) {
      r.small();
      r.alone(1000);
      expect(r.at(970, 10)).toBe(200);
    }
    expect(r.evs('small_lost')).toHaveLength(0);
  });

  it('no small pixel stands left of x 960, and none of the main one right of it', () => {
    const r = shown();
    const f = r.encoders()[0]!.c.written[0]!;
    for (let y = 0; y < YH; y++) {
      const row = f.subarray(y * YW, (y + 1) * YW);
      expect(row.subarray(0, 960).every((v) => v === 80)).toBe(true);
      expect(row.subarray(960).includes(80)).toBe(false);
    }
  });

  it('swap: the next frame has the two exchanged, nothing starts, the sound stays with the main path', () => {
    const r = shown();
    const n = r.kids.length;
    const writes = r.writes();
    r.pump.command('swap');
    r.pump.command(`layout ${JSON.stringify(side)}`);
    r.both(40);
    expect([r.at(10, 10), r.at(970, 10)]).toEqual([200, 80]);
    expect(r.kids).toHaveLength(n);
    // the pace is still one frame for each main frame
    r.both(400);
    expect(r.writes()).toBe(writes + 11);
    r.pipe(r.feeders('surau')[0]!, 3).emit('data', Buffer.from('main sound'));
    expect(Buffer.concat(r.pipe(r.encoders()[0]!, 3).got).toString()).toBe('main sound');
    // without sound of its own: the small feeder is never asked for any
    expect(r.feeders('surau-cam2')[0]!.args).not.toContain('pipe:3');
  });

  it('small lost: the main picture alone on the whole frame at 3 s, back after a steady second', () => {
    const r = shown();
    r.alone(3000);
    expect(r.at(970, 10)).toBe(200);
    r.alone(80);
    expect([r.at(10, 10), r.at(970, 10), r.at(970, 700)]).toEqual([80, 80, 80]);
    r.both(960);
    expect(r.at(970, 10)).toBe(80);
    r.both(120);
    expect(r.at(970, 10)).toBe(200);
  });

  it('small lost while swapped: the main path alone, full screen, nothing of the small one left', () => {
    const r = shown();
    r.pump.command('swap');
    r.both(80);
    const writes = r.writes();
    r.alone(3200);
    const f = r.encoders()[0]!.c.written[0]!;
    expect(f.subarray(0, YW * YH).every((v) => v === 80)).toBe(true);
    expect(f.subarray(YW * YH).every((v) => v === 81)).toBe(true);
    expect(r.writes()).toBe(writes + 80);
  });

  it('hide shows the large picture alone, as on the TV: the main path, or after a swap the small one', () => {
    const r = shown();
    r.pump.command('hide');
    r.both(40);
    expect([r.at(10, 10), r.at(970, 10)]).toEqual([80, 80]);
    r.pump.command('swap');
    const n = r.writes();
    r.both(40);
    expect([r.at(10, 10), r.at(970, 10), r.at(1279, 719)]).toEqual([200, 200, 200]);
    // the main path still counts
    expect(r.writes()).toBe(n + 1);
    // it is lost: the main path, never its old frame
    r.alone(3200);
    expect(r.at(10, 10)).toBe(80);
    r.both(1300);
    r.pump.command('show');
    r.both(40);
    expect([r.at(10, 10), r.at(970, 10)]).toEqual([200, 80]);
  });

  it('wide: another source behind the same path is asked for the pictures it needs', () => {
    const r = shown();
    // a phone that may stand upright instead of the wall camera on the small path
    r.pump.command('wide surau');
    r.both(1300);
    expect(outsOf(r.feeders('surau-cam2').at(-1)!).map((o) => [o.w, o.h])).toEqual([[1280, 720], [960, 720], [320, 180]]);
    expect(r.feeders('surau')).toHaveLength(1);
    expect(r.encoders()).toHaveLength(1);
    // none at all: the main one too, with a new encoder
    r.pump.command('wide');
    r.step(40);
    r.both(80);
    expect(outsOf(r.feeders('surau').at(-1)!).map((o) => o.w)).toEqual([1280, 960, 320]);
    expect(r.evs('layout_set').at(-1)).toMatchObject({ newMain: true });
    const n = r.kids.length;
    r.pump.command('wide');
    r.pump.command('wide a/b');
    r.both(80);
    expect(r.kids).toHaveLength(n);
    expect(r.evs('bad_command')).toHaveLength(1);
  });

  it('a main frame that arrives while the chain ends starts no new encoder', () => {
    const r = shown();
    void r.pump.stop();
    r.encoders()[0]!.c.emit('exit', 0, null);
    r.main();
    expect(r.encoders()).toHaveLength(1);
  });

  it('the sound bytes reach the encoder unchanged and in order, those from before it started too', () => {
    const r = ytRig();
    r.pump.start();
    const from = r.pipe(r.feeders('surau')[0]!, 3);
    from.emit('data', Buffer.from('head'));
    r.main();
    from.emit('data', Buffer.from('more'));
    expect(Buffer.concat(r.pipe(r.encoders()[0]!, 3).got).toString()).toBe('headmore');
  });

  it('writes one finished frame for each main frame, whatever the wall clock does', () => {
    const r = ytRig();
    r.pump.start();
    r.step(4000);
    expect(r.encoders()).toHaveLength(0);
    for (let i = 1; i <= 10; i++) r.main(i);
    expect(r.writes()).toBe(10);
    r.step(5000);
    expect(r.writes()).toBe(10);
    r.main(11);
    expect(r.writes()).toBe(11);
    expect(r.at(10, 10)).toBe(11);
  });

  it('the encoder ends: its feeder goes too, and the wait after a failure is kept', async () => {
    const r = shown();
    r.encoders()[0]!.c.die();
    expect(r.feeders('surau')[0]!.c.killed).toBe(true);
    await Promise.resolve();
    r.step(600);
    expect(r.feeders('surau')).toHaveLength(1);
    r.step(1600);
    expect(r.feeders('surau')).toHaveLength(2);
    r.pipe(r.feeders('surau')[1]!, 3).emit('data', Buffer.from('new'));
    r.main();
    expect(Buffer.concat(r.pipe(r.encoders()[1]!, 3).got).toString()).toBe('new');
  });

  it('information off: a small camera takes the whole side; a small screen leaves black under it, nothing old', () => {
    const r = shown({ ...side, bare: true });
    expect([r.at(970, 10), r.at(970, 700), r.at(10, 700)]).toEqual([200, 200, 80]);
    const s = shown({ ...side, bare: true, smallKind: 'screen' }, { wide: ['surau'] });
    s.alone(3200);
    expect(s.at(970, 700)).toBe(80);
    s.both(1300);
    expect([s.at(970, 10), s.at(970, 700)]).toEqual([200, 16]);
  });

  it('corner: the small picture stands in the corner of the whole main picture', () => {
    const r = shown(corner);
    const c = cornerRect('br', YW, YH);
    expect([r.at(10, 10), r.at(c.x, c.y), r.at(c.x + c.w - 1, c.y + c.h - 1), r.at(c.x - 1, c.y), r.at(c.x, c.y + c.h)]).toEqual([80, 200, 200, 80, 80]);
    r.pump.command('corner tl');
    r.both(40);
    expect([r.at(c.x, c.y), r.at(cornerRect('tl', YW, YH).x, cornerRect('tl', YW, YH).y)]).toEqual([80, 200]);
  });

  it('the pictures each source is asked for', () => {
    const r = ytRig({ ...side, mainKind: 'screen' }, { wide: ['surau-cam2'] });
    r.pump.start();
    const screen = outsOf(r.feeders('surau')[0]!);
    expect(screen.map((o) => [o.pipe, o.w, o.h])).toEqual([[1, 1280, 720], [4, 960, 720], [5, 320, 180]]);
    expect(screen[0]!.chain).toContain('decrease');
    // the large side of a laptop is stretched, nothing lost
    expect(screen[1]!.chain).not.toMatch(/crop|pad|force_original/);
    expect(screen[2]!.chain).toContain('decrease');
    // a wall camera has no large one: that is the middle of the whole; as the main path it has both small sizes from the start
    expect(outsOf(r.feeders('surau-cam2')[0]!).map((o) => [o.w, o.h])).toEqual([[1280, 720], [320, 180]]);
    const w = ytRig();
    w.pump.start();
    expect(outsOf(w.feeders('surau')[0]!).map((o) => [o.pipe, o.w, o.h])).toEqual([[1, 1280, 720], [4, 320, 180], [5, 332, 186]]);
    expect(r.feeders('surau')[0]!.args).toContain('pipe:3');
    // swapped at the start: the kinds are those of what is large and small NOW
    const s = ytRig({ ...side, mainKind: 'screen' }, { wide: [], swapped: true });
    s.pump.start();
    expect(outsOf(s.feeders('surau-cam2')[0]!)[1]!.chain).not.toMatch(/crop/);
    expect(outsOf(s.feeders('surau')[0]!)[1]!.chain).toMatch(/crop=960:720/);
  });

  it('a wall camera on the large side is the middle of its whole picture', () => {
    const r = shown();
    const cols = Buffer.alloc(nv12Size(YW, YH), 128);
    for (let y = 0; y < YH; y++) for (let x = 0; x < YW; x++) cols[y * YW + x] = x >> 3;
    r.pipe(r.feeders('surau')[0]!, 1).emit('data', cols);
    expect([r.at(0, 5), r.at(959, 5)]).toEqual([160 >> 3, 1119 >> 3]);
  });

  it('two wall cameras: no change of layout starts the main one or the encoder again; information and side start nothing', () => {
    const r = shown();
    for (const w of [corner, { ...side, bare: true }, { ...corner, corner: 'tl' as const }, side]) {
      r.pump.command(`layout ${JSON.stringify(w)}`);
      r.both(120);
      const c = w.layout === 'corner' ? cornerRect(w.corner, YW, YH) : { x: 970, y: 10 };
      expect(r.at(c.x, c.y)).toBe(200);
      // swapped the small path is large: its places are there too
      r.pump.command('swap');
      r.both(40);
      expect([r.at(640, 5), r.at(c.x, c.y)]).toEqual([200, 80]);
      r.pump.command('swap');
    }
    expect([r.feeders('surau').length, r.encoders().length]).toEqual([1, 1]);
    // side to corner, corner to side, side to corner, corner to side
    expect(r.feeders('surau-cam2')).toHaveLength(5);
    const n = r.kids.length;
    for (const w of [{ ...side, bare: true }, { ...side, corner: 'tl' as const }, side]) {
      r.pump.command(`layout ${JSON.stringify(w)}`);
      r.both(80);
    }
    expect(r.kids).toHaveLength(n);
  });

  it('a phone as the small picture: a new layout waits for its new feeder, the old layout stays meanwhile', () => {
    const r = shown(side, { wide: ['surau'] });
    const old = r.feeders('surau-cam2')[0]!;
    r.pump.command(`layout ${JSON.stringify(corner)}`);
    r.step(40);
    expect(r.feeders('surau-cam2')).toHaveLength(2);
    const next = r.feeders('surau-cam2')[1]!;
    const c = cornerRect('br', YW, YH);
    for (let i = 0; i < 50; i++) {
      r.send(old, 200);
      r.main();
      r.step(40);
      expect([r.at(970, 10), r.at(10, 10)]).toEqual([200, 80]);
    }
    expect(old.c.killed).toBe(false);
    r.send(next, 201);
    r.step(40);
    r.main();
    expect([r.at(970, 10), r.at(c.x, c.y)]).toEqual([80, 201]);
    expect(old.c.killed).toBe(true);
    expect(r.feeders('surau')).toHaveLength(1);
    expect(r.encoders()).toHaveLength(1);
    expect(r.evs('small_lost')).toHaveLength(0);
  });

  it('a change that is taken back before the new feeder is there keeps the running one', () => {
    const r = shown(side, { wide: ['surau'] });
    r.pump.command(`layout ${JSON.stringify(corner)}`);
    r.step(40);
    r.pump.command(`layout ${JSON.stringify(side)}`);
    r.step(40);
    expect(r.feeders('surau-cam2')[1]!.c.killed).toBe(true);
    expect(r.feeders('surau-cam2')[0]!.c.killed).toBe(false);
    r.send(r.feeders('surau-cam2')[0]!, 199);
    r.main();
    expect(r.at(970, 10)).toBe(199);
  });

  it('a laptop as the main picture: the small feeder first, then the main one with a new encoder and its own sound', () => {
    const r = shown({ ...side, mainKind: 'screen' }, { wide: [] });
    const [m0, s0] = [r.feeders('surau')[0]!, r.feeders('surau-cam2')[0]!];
    const old = (): void => {
      r.send(s0, 200);
      r.send(m0, 80);
      r.step(40);
    };
    r.pump.command(`layout ${JSON.stringify({ ...corner, mainKind: 'screen' })}`);
    old();
    expect([r.feeders('surau').length, r.feeders('surau-cam2').length]).toEqual([1, 2]);
    const s1 = r.feeders('surau-cam2')[1]!;
    r.send(s1, 201);
    old();
    expect(r.feeders('surau')).toHaveLength(2);
    const m1 = r.feeders('surau')[1]!;
    r.pipe(m1, 3).emit('data', Buffer.from('head'));
    old();
    expect(r.encoders()).toHaveLength(1);
    expect(r.at(970, 10)).toBe(200);
    r.send(m1, 81);
    r.step(40);
    expect(r.encoders()).toHaveLength(2);
    expect([m0, s0, r.encoders()[0]!].map((k) => k.c.killed)).toEqual([true, true, true]);
    r.pipe(m1, 3).emit('data', Buffer.from('more'));
    r.pipe(m0, 3).emit('data', Buffer.from('old'));
    expect(Buffer.concat(r.pipe(r.encoders()[1]!, 3).got).toString()).toBe('headmore');
    expect(r.writes()).toBe(1);
    const c = cornerRect('br', YW, YH);
    expect([r.at(10, 10), r.at(c.x, c.y)]).toEqual([81, 201]);
    expect(r.evs('encoder_ended')).toHaveLength(0);
  });

  it('a new feeder that fails is tried again, the old layout stays, and no main feeder is kept waiting for it', async () => {
    const r = shown({ ...side, mainKind: 'screen' }, { wide: [] });
    const [m0, s0] = [r.feeders('surau')[0]!, r.feeders('surau-cam2')[0]!];
    const old = (ms: number): void => {
      for (let t = 0; t < ms; t += 40) {
        r.send(s0, 200);
        r.send(m0, 80);
        r.step(40);
      }
    };
    r.pump.command(`layout ${JSON.stringify({ ...corner, mainKind: 'screen' })}`);
    old(40);
    r.feeders('surau-cam2')[1]!.c.die();
    old(600);
    expect(r.feeders('surau-cam2')).toHaveLength(3);
    r.send(r.feeders('surau-cam2')[2]!, 201);
    old(40);
    expect(r.feeders('surau')).toHaveLength(2);
    r.feeders('surau-cam2')[2]!.c.die();
    old(40);
    expect(r.feeders('surau')[1]!.c.killed).toBe(true);
    // the next one gives nothing at all: ended after 8 s and tried again
    old(600);
    expect(r.feeders('surau-cam2')).toHaveLength(4);
    old(9000);
    expect(r.feeders('surau-cam2')).toHaveLength(5);
    expect([r.at(10, 10), r.at(970, 10)]).toEqual([80, 200]);
    expect([m0.c.killed, s0.c.killed, r.encoders().length]).toEqual([false, false, 1]);
    expect(r.evs('small_feeder_ended')).toHaveLength(0);
    await r.pump.stop();
    expect(r.kids.every((k) => k.c.killed)).toBe(false); // the ones that died by themselves were not killed again
    expect(r.kids.filter((k) => !k.c.killed)).toHaveLength(2);
  });

  it('a new small source after `layout` in the same write starts one feeder, with the right pictures', () => {
    const r = shown(side, { wide: ['surau'] });
    r.pump.command(`layout ${JSON.stringify({ ...side, smallKind: 'screen' })}`);
    r.pump.command('small surau-src');
    r.both(0);
    r.step(40);
    r.step(40);
    expect(r.feeders('surau-src')).toHaveLength(1);
    expect(r.feeders('surau-cam2')).toHaveLength(1);
    expect(outsOf(r.feeders('surau-src')[0]!)[2]!.chain).toContain('decrease');
  });

  it('pieces of frames on the three pipes never mix, whichever pipe is ahead', () => {
    const r = shown({ ...side, mainKind: 'screen' }, { wide: ['surau-cam2'] });
    const m = r.feeders('surau')[0]!;
    const n = r.writes();
    const parts = outsOf(m).map((p) => ({ p: r.pipe(m, p.pipe), data: Buffer.concat([1, 2, 3, 4].map((v) => grey(p.w, p.h, 80 + v))), at: 0, size: nv12Size(p.w, p.h) }));
    const seen: number[] = [];
    let writes = n;
    for (let turn = 0; parts.some((p) => p.at < p.data.length); turn++) {
      const p = parts[turn % 3]!;
      p.p.emit('data', p.data.subarray(p.at, p.at + 65_536 - turn));
      p.at += 65_536 - turn;
      if (r.writes() !== writes) {
        writes = r.writes();
        seen.push(r.at(10, 10));
        expect(r.at(950, 710)).toBe(r.at(10, 10));
      }
    }
    // the large picture is the one shown: each of its frames once, in order
    expect(seen).toEqual([81, 82, 83, 84]);
    expect(r.writes()).toBe(n + 4);
  });

  it('the count of written frames stays the time of the main path when another of its pictures is shown', () => {
    const r = shown({ ...side, mainKind: 'screen' }, { wide: ['surau-cam2'] });
    const m = r.feeders('surau')[0]!;
    const n = r.writes();
    // one frame is only half there: the whole and the small picture arrived, the large one is still on its way
    for (const p of [1, 5]) r.pipe(m, p).emit('data', grey(p === 1 ? 1280 : 320, p === 1 ? 720 : 180, 90));
    expect(r.writes()).toBe(n);
    r.pump.command('swap');
    r.pipe(m, 4).emit('data', grey(960, 720, 90));
    for (let i = 1; i <= 10; i++) r.send(m, 90 + i);
    expect(r.writes()).toBe(n + 11);
    expect(r.at(970, 10)).toBe(100);
  });

  it('a stalled encoder pipe: three buffers, no queue, and the count is made up', () => {
    const r = shown();
    const enc = r.encoders()[0]!.c as YtChild;
    const n = enc.writes;
    enc.waiting = [];
    for (let i = 0; i < 40; i++) r.both(40);
    expect(enc.writes).toBe(n + 3);
    expect(r.pump.status().owed).toBe(37);
    while (enc.waiting.length > 0) enc.waiting.shift()!();
    expect(enc.writes).toBe(n + 40);
    expect(r.pump.status().owed).toBe(0);
  });

  it('the main feeder ends: the pair starts again from zero with the same pictures', () => {
    const r = shown();
    r.feeders('surau')[0]!.c.die();
    r.step(600);
    expect(r.feeders('surau')).toHaveLength(2);
    r.both(80);
    expect(r.encoders()).toHaveLength(2);
    expect(r.writes()).toBe(2);
    expect(outsOf(r.feeders('surau')[1]!).map((o) => o.w)).toEqual([1280, 320, 332]);
  });

  it('the encoder is x264 with the given preset', () => {
    const a = shown().encoders()[0]!.args.join(' ');
    expect(a).toContain('-c:v libx264 -preset superfast');
    expect(a).not.toContain('qsv');
  });

  it('column: a wrong or missing file keeps the old one; empty is plain again; the newest wins', async () => {
    const r = shown();
    const good = columnFile('a.nv12', 40);
    r.pump.command(`column ${good}`);
    await vi.waitFor(() => expect(r.evs('column_set')).toHaveLength(1));
    r.pump.command(`column ${columnFile('short.nv12', 50, 100)}`);
    r.pump.command(`column ${join(dir, 'none.nv12')}`);
    await vi.waitFor(() => expect(r.evs('column_failed')).toHaveLength(1));
    r.both(40);
    expect(r.at(970, 300)).toBe(40);
    r.pump.command(`column ${good}`);
    r.pump.command('column');
    r.both(40);
    expect(r.at(970, 300)).toBe(16);
    await new Promise((f) => setTimeout(f, 50));
    r.both(40);
    expect(r.at(970, 300)).toBe(16);
    expect(JSON.stringify(r.evs('column_failed'))).not.toContain('none.nv12');
  });

  it('refuses bad commands and options', () => {
    const r = shown();
    const n = r.kids.length;
    for (const l of ['layout', 'layout {', 'layout null', 'layout []', `layout ${JSON.stringify({ ...side, layout: 'x' })}`, `layout ${JSON.stringify({ ...side, corner: 'zz' })}`, `layout ${JSON.stringify({ ...side, bare: 1 })}`, `layout ${JSON.stringify({ ...side, mainKind: 'tv' })}`]) r.pump.command(l);
    expect(r.evs('bad_command')).toHaveLength(8);
    r.both(80);
    expect(r.at(970, 10)).toBe(200);
    expect(r.kids).toHaveLength(n);
    // a clock without this layout knows neither command
    const plain = rig();
    plain.pump.command(`layout ${JSON.stringify(side)}`);
    plain.pump.command('column');
    plain.pump.command('wide');
    expect(plain.evs('bad_command')).toHaveLength(3);
    const yt = { want: side, preset: 'superfast' as const, fullIsWide: [] };
    expect(() => rig({ yt, withSound: true })).toThrow(RangeError);
    expect(() => rig({ yt, width: 1280, height: 720 })).toThrow(RangeError);
    // and the sound comes with this layout only
    expect(() => rig({ withSound: true, width: 1280, height: 720 })).toThrow(RangeError);
    expect(() => rig({ yt: { ...yt, preset: 'slow' }, withSound: true, width: 1280, height: 720 })).toThrow(RangeError);
  });

  it('parsePumpArgs reads the layout', () => {
    const env = { PIP_RTSP_BASE: `rtsp://box:${PASS}@127.0.0.1:8554` };
    const argv = ['--ffmpeg', 'f', '--main', 'surau', '--small', 'surau-cam2', '--width', '1280', '--height', '720', '--sound', 'main'];
    const yt = ['--layout', JSON.stringify(side)];
    expect(() => parsePumpArgs(argv, env)).toThrow(RangeError);
    expect(parsePumpArgs(argv.slice(0, -2), env)).not.toHaveProperty('yt');
    expect(parsePumpArgs(argv.slice(0, -2), env)).not.toHaveProperty('withSound');
    expect(parsePumpArgs([...argv, ...yt], env).withSound).toBe(true);
    expect(() => parsePumpArgs([...argv.slice(0, -1), 'x', ...yt], env)).toThrow(RangeError);
    expect(parsePumpArgs([...argv, ...yt], env).yt).toEqual({ want: side, preset: 'superfast', fullIsWide: [], swapped: false });
    expect(parsePumpArgs([...argv, ...yt, '--preset', 'ultrafast', '--wide', 'surau,surau-cam2', '--swapped', 'yes'], env).yt).toEqual({ want: side, preset: 'ultrafast', fullIsWide: ['surau', 'surau-cam2'], swapped: true });
    for (const bad of [['--layout', '{}'], ['--layout', 'x'], [...yt, '--preset', 'slow'], [...yt, '--wide', 'a/b'], [...yt, '--swapped', 'no'], ['--preset', 'superfast'], ['--wide', 'surau']]) expect(() => parsePumpArgs([...argv, ...bad], env)).toThrow(RangeError);
    expect(() => parsePumpArgs([...argv.slice(0, -2), ...yt], env)).toThrow(RangeError);
  });
});
