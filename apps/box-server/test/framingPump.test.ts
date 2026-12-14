import { EventEmitter } from 'node:events';
import { describe, expect, it } from 'vitest';
import { PipCompositor } from '../src/live/pipCompositor.ts';
import type { SpawnFn } from '../src/live/mixer.ts';
import { CropKeeper, PipPump, buildCrop, parsePumpArgs } from '../src/live/pipPump.ts';
import type { PumpChild, PumpEvent, PumpSpawn } from '../src/live/pipPump.ts';
import { nv12Size } from '../src/live/pipFrame.ts';
import { FramingRig } from '../src/live/framing/framingRig.ts';
import { DETECT_SIZE, frameBytes } from '../src/live/framing/detectorProtocol.ts';
import { parseVideoSize, probeVideoSize } from '../src/live/framing/probeSize.ts';
import type { PersonBox } from '../src/live/framing/framingTypes.ts';

const SRC = { w: 1920, h: 1080 };
const W = 192;
const H = 108;
const PASS = 'Passw0rd12';
const DET = frameBytes(DETECT_SIZE.w, DETECT_SIZE.h);

class Kid extends EventEmitter {
  pid = 1;
  stdout = new EventEmitter();
  stderr = new EventEmitter();
  fd3 = new EventEmitter();
  stdio = [null, null, null, this.fd3];
  killed = false;
  texts: string[] = [];
  stdin = {
    writable: true,
    on: (): void => {},
    write: (b: Buffer | string, cb?: () => void): boolean => {
      this.texts.push(typeof b === 'string' ? b : '');
      cb?.();
      return true;
    },
  };
  kill(): boolean {
    if (!this.killed) {
      this.killed = true;
      queueMicrotask(() => this.emit('exit', null, 'SIGKILL'));
    }
    return true;
  }
}

interface Launched {
  args: string[];
  stdio: unknown;
  c: Kid;
  path: string;
  encoder: boolean;
}

function setup(withCrop: boolean) {
  const now = { t: 5_000_000 };
  const launched: Launched[] = [];
  const events: PumpEvent[] = [];
  const sent: Buffer[] = [];
  let stopped = 0;
  const rig = new FramingRig({
    src: SRC,
    now: () => now.t,
    emit: (ev) => void events.push({ ev, at: now.t }),
    link: {
      sendFrame: (f) => {
        sent.push(Buffer.from(f));
        return true;
      },
      stop: () => void stopped++,
    },
  });
  const spawn: PumpSpawn = (_cmd, args, opts) => {
    const c = new Kid();
    c.pid = 100 + launched.length;
    const url = args.find((a) => a.startsWith('rtsp://')) ?? '';
    launched.push({ args, stdio: (opts as { stdio?: unknown }).stdio, c, path: url.slice(url.lastIndexOf('/') + 1), encoder: args.includes('pipe:0') });
    return c as unknown as PumpChild;
  };
  const pump = new PipPump({
    ffmpeg: 'ffmpeg-test',
    rtsp: { port: 8554, user: 'box', pass: PASS },
    paths: { main: 'surau-cam', small: null, out: 'surau-pip' },
    width: W,
    height: H,
    fps: 25,
    corner: 'br',
    feeders: 'lean',
    spawn,
    now: () => now.t,
    setTimer: () => () => {},
    emit: (e) => events.push(e),
    ...(withCrop ? { crop: { rig, paths: ['surau-cam'] } } : {}),
  });
  const feeder = (path: string): Launched | undefined => launched.filter((l) => !l.encoder && l.path === path).at(-1);
  const nv12 = Buffer.alloc(nv12Size(W, H), 128);
  return {
    now,
    pump,
    rig,
    launched,
    events,
    sent,
    feeder,
    stopped: () => stopped,
    step(ms = 40): void {
      now.t += ms;
      pump.tick();
    },
    mainFrame(path = 'surau-cam'): void {
      feeder(path)!.c.stdout.emit('data', nv12);
    },
    run(ms: number, o: { people?: PersonBox[]; everyMs?: number } = {}): void {
      for (let t = 0; t < ms; t += 40) {
        this.mainFrame();
        if (o.people !== undefined && Math.round(t / 40) % Math.round((o.everyMs ?? 500) / 40) === 0) rig.onPeople(o.people);
        this.step(40);
      }
    },
  };
}

const stand: PersonBox = { x: 0.45, y: 0.3, w: 0.1, h: 0.4, score: 0.9 };

describe('the main feeder with the crop', () => {
  it('uses the crop arguments, opens standard input and a fourth pipe, and keeps no -nostdin', () => {
    const s = setup(true);
    s.pump.start();
    const f = s.feeder('surau-cam')!;
    expect(f.args.join(' ')).toContain('crop@frame=w=1920:h=1080:x=0:y=0');
    expect(f.args).toContain('pipe:3');
    expect(f.args).not.toContain('-nostdin');
    expect(f.stdio).toEqual(['pipe', 'pipe', 'pipe', 'pipe']);
    expect(f.args.join(' ')).toContain(`scale=${W}:${H}`);
  });

  it('without the crop option the feeder is the plain one, exactly as before', () => {
    const s = setup(false);
    s.pump.start();
    const f = s.feeder('surau-cam')!;
    expect(f.args).toContain('-nostdin');
    expect(f.args).not.toContain('pipe:3');
    expect(f.stdio).toEqual(['ignore', 'pipe', 'pipe']);
  });

  it('a path that is not in the crop list gets a plain feeder', () => {
    const s = setup(true);
    const noCrop = new PipPump({ ffmpeg: 'f', paths: { main: 'surau-in', small: null, out: 'surau-pip' }, width: W, height: H, fps: 25, corner: 'br', feeders: 'lean', rtsp: { port: 8554, user: 'box', pass: PASS }, spawn: (_c, a, o) => {
      const k = new Kid();
      s.launched.push({ args: a, stdio: (o as { stdio?: unknown }).stdio, c: k, path: 'surau-in', encoder: a.includes('pipe:0') });
      return k as unknown as PumpChild;
    }, now: () => s.now.t, setTimer: () => () => {}, crop: { rig: s.rig, paths: ['surau-cam'] } });
    noCrop.start();
    expect(s.feeder('surau-in')!.args).toContain('-nostdin');
  });

  it('the pictures of its fourth pipe reach the detector link one whole picture at a time, only while it is the main feeder', () => {
    const s = setup(true);
    s.pump.start();
    s.step();
    const f = s.feeder('surau-cam')!;
    const half = Buffer.alloc(DET / 2, 7);
    f.c.fd3.emit('data', half);
    expect(s.sent.length).toBe(0);
    f.c.fd3.emit('data', half);
    expect(s.sent.length).toBe(1);
    expect(s.sent[0]!.length).toBe(DET);
  });

  it('writes the crop numbers that change to the feeder standard input while a preacher is followed, every number inside the picture', () => {
    const s = setup(true);
    s.pump.start();
    s.run(2000);
    const f = s.feeder('surau-cam')!;
    expect(f.c.texts.length).toBe(0);
    s.run(14_000, { people: [stand], everyMs: 500 });
    const lines = f.c.texts.join('').split('\n').filter((l) => l !== '');
    expect(lines.length).toBeGreaterThan(0);
    for (const l of lines) expect(l).toMatch(/^ccrop@frame -1 [xywh] \d+$/);
    const st = s.pump.status().framing!;
    expect(['easingIn', 'tracking']).toContain(st.mode);
    expect(st.zoom).toBeGreaterThan(1.2);
    expect(st.detector).toBe('up');
  });

  it('a feeder started again starts from the window the clock has and takes over the commands', () => {
    const s = setup(true);
    s.pump.start();
    s.run(14_000, { people: [stand] });
    const first = s.feeder('surau-cam')!;
    const was = s.rig.startRect();
    expect(was.w).toBeLessThan(SRC.w);
    first.c.emit('exit', 1, null);
    s.run(1200);
    const second = s.feeder('surau-cam')!;
    expect(second).not.toBe(first);
    expect(second.args.join(' ')).toContain(`crop@frame=w=${s.rig.startRect().w}:h=${s.rig.startRect().h}`);
    const before = second.c.texts.length;
    s.run(2000, { people: [stand] });
    // the new feeder started at (about) the window it should have: it is told only what changed since, never all four numbers again at once
    const lines = second.c.texts.slice(before).join('').split('\n').filter((l) => l !== '');
    expect(lines.length).toBeLessThan(40);
  });

  it('the status line carries the crop state, and null without a crop', () => {
    const s = setup(true);
    s.pump.start();
    s.step();
    expect(s.pump.status().framing).toMatchObject({ mode: 'wide', zoom: 1, crop: true });
    expect(setup(false).pump.status().framing).toBeNull();
  });

  it('stopping the clock stops the detector link', async () => {
    const s = setup(true);
    s.pump.start();
    void s.pump.stop();
    expect(s.stopped()).toBe(1);
  });
});

describe('the detector failing never fails the chain', () => {
  it('a lost detector holds the window then eases out; the pump keeps writing frames and nothing is raised', () => {
    const s = setup(true);
    s.pump.start();
    s.run(14_000, { people: [stand] });
    expect(s.pump.status().framing!.zoom).toBeGreaterThan(1.2);
    s.rig.onLost();
    s.run(14_000);
    expect(s.pump.status().framing!.zoom).toBeLessThan(1.05);
    expect(s.events.filter((e) => e.ev === 'failed')).toEqual([]);
    expect(s.pump.status().framing!.detector).toBe('lost');
  });

  it('a detector given up on sends the whole picture for the rest of the live and takes no more pictures', () => {
    const s = setup(true);
    s.pump.start();
    s.run(2000, { people: [stand] });
    s.rig.onGiveUp();
    const n = s.sent.length;
    s.feeder('surau-cam')!.c.fd3.emit('data', Buffer.alloc(DET, 1));
    expect(s.sent.length).toBe(n);
    s.run(14_000);
    expect(s.pump.status().framing).toMatchObject({ detector: 'gone' });
    expect(s.pump.status().framing!.zoom).toBeLessThan(1.05);
    expect(s.events.some((e) => e.ev === 'framing_detector_gone')).toBe(true);
  });
});

describe('the clock arguments and the compositor', () => {
  const env = { PIP_RTSP_BASE: `rtsp://box:${PASS}@127.0.0.1:8554` };
  const base = ['--ffmpeg', 'ffmpeg-test', '--main', 'surau-cam', '--width', '1280', '--height', '720'];
  it('reads --framing-model and leaves it out when not given', () => {
    expect(parsePumpArgs([...base, '--framing-model', 'C:/box/models/yolox_nano.onnx'], env).framingModel).toBe('C:/box/models/yolox_nano.onnx');
    expect(parsePumpArgs(base, env).framingModel).toBeUndefined();
    expect(() => parsePumpArgs([...base, '--framing-model', ''], env)).toThrow(RangeError);
  });

  it('the compositor passes the model to the clock only when the layout names one, and reads the crop status', () => {
    const launches: Array<{ args: string[]; p: EventEmitter & { stdout: EventEmitter } }> = [];
    const spawn = ((_c: string, args: string[]) => {
      const p = Object.assign(new EventEmitter(), { stdout: new EventEmitter(), stderr: new EventEmitter(), stdin: { writable: true, destroyed: false, write: () => true }, kill: () => true, pid: 9 });
      launches.push({ args, p });
      return p;
    }) as unknown as SpawnFn;
    const c = new PipCompositor({ ffmpegPath: 'f', rtspUser: 'box', rtspPass: PASS, spawn, log: () => {}, smallReady: async () => false, pumpEntry: 'pump.ts', nodePath: 'node' });
    c.start({ mainPath: 'surau-cam', smallPath: null, corner: 'br', out: { w: 1280, h: 720 }, framingModel: 'M:/models/yolox_nano.onnx' });
    expect(launches[0]!.args).toContain('--framing-model');
    expect(launches[0]!.args).toContain('M:/models/yolox_nano.onnx');
    expect(c.status().framing).toBeNull();
    launches[0]!.p.stdout.emit('data', Buffer.from(`${JSON.stringify({ ev: 'status', at: 1, framing: { mode: 'tracking', zoom: 1.8, fill: 0.8, underfilled: false, detector: 'up', checks: 4, crop: true } })}\n`));
    expect(c.status().framing).toEqual({ mode: 'tracking', zoom: 1.8, fill: 0.8, underfilled: false, detector: 'up' });
    void c.stop();

    const plain = new PipCompositor({ ffmpegPath: 'f', rtspUser: 'box', rtspPass: PASS, spawn, log: () => {}, smallReady: async () => false, pumpEntry: 'pump.ts', nodePath: 'node' });
    plain.start({ mainPath: 'surau-cam', smallPath: null, corner: 'br', out: { w: 1280, h: 720 } });
    expect(launches[1]!.args).not.toContain('--framing-model');
    void plain.stop();
    expect(() => new PipCompositor({ ffmpegPath: 'f', spawn, log: () => {}, smallReady: async () => false }).start({ mainPath: 'surau-cam', smallPath: null, corner: 'br', out: { w: 1280, h: 720 }, framingModel: '' })).toThrow(RangeError);
  });
});

describe('the size of the camera picture', () => {
  it('is read from the stream line', () => {
    expect(parseVideoSize('  Stream #0:0: Video: h264 (High), yuv420p(tv, bt709, progressive), 1920x1080 [SAR 1:1 DAR 16:9], 25 fps, 25 tbr')).toEqual({ w: 1920, h: 1080 });
    expect(parseVideoSize('Stream #0:0: Video: h264 (Main), yuvj420p, 1281x721, 30 fps')).toEqual({ w: 1280, h: 720 });
    expect(parseVideoSize('Stream #0:1: Audio: aac, 48000 Hz, stereo')).toBeNull();
    expect(parseVideoSize('Stream #0:0: Video: h264, yuv420p, 10x10')).toBeNull();
    expect(parseVideoSize('')).toBeNull();
  });
  it('is asked of the stream once and the run is ended', async () => {
    const k = Object.assign(new EventEmitter(), { stderr: new EventEmitter(), killed: false, kill() { this.killed = true; return true; } });
    let args: string[] = [];
    const p = probeVideoSize('ffmpeg', 'rtsp://box:Passw0rd12@127.0.0.1:8554/surau-cam', {}, ((_c: string, a: string[]) => {
      args = a;
      queueMicrotask(() => k.stderr.emit('data', Buffer.from('Input #0, rtsp\n  Stream #0:0: Video: h264 (High), yuv420p, 1280x720, 25 fps\n')));
      return k;
    }) as never, 1000);
    expect(await p).toEqual({ w: 1280, h: 720 });
    expect(k.killed).toBe(true);
    expect(args).toContain('-an');
    expect(args).toContain('null');
  });
  it('gives null when the run ends without a picture size, or does not answer in time', async () => {
    const quiet = Object.assign(new EventEmitter(), { stderr: new EventEmitter(), kill: () => true });
    const p1 = probeVideoSize('ffmpeg', 'rtsp://x', {}, (() => {
      queueMicrotask(() => quiet.emit('exit', 1));
      return quiet;
    }) as never, 1000);
    expect(await p1).toBeNull();
    const silent = Object.assign(new EventEmitter(), { stderr: new EventEmitter(), kill: () => true });
    expect(await probeVideoSize('ffmpeg', 'rtsp://x', {}, (() => silent) as never, 30)).toBeNull();
  });
});

describe('a main camera of another size (gate fix M1)', () => {
  const BIG = { w: 2560, h: 1440 };
  const rigOf = (s: ReturnType<typeof setup>, size: { w: number; h: number }): FramingRig =>
    new FramingRig({ src: size, now: () => s.now.t, link: { sendFrame: () => true, stop: () => {} } });

  it('`reframe` takes the old crop away at once: the feeder starts again plain, never with the old size', () => {
    const s = setup(true);
    let asked = 0;
    const pump = new PipPump({
      ffmpeg: 'ffmpeg-test', rtsp: { port: 8554, user: 'box', pass: PASS }, paths: { main: 'surau-cam', small: null, out: 'surau-pip' }, width: W, height: H, fps: 25, corner: 'br', feeders: 'lean',
      spawn: (_c, a, o) => {
        const k = new Kid();
        k.pid = 300 + s.launched.length;
        s.launched.push({ args: a, stdio: (o as { stdio?: unknown }).stdio, c: k, path: 'surau-cam', encoder: a.includes('pipe:0') });
        return k as unknown as PumpChild;
      },
      now: () => s.now.t, setTimer: () => () => {}, crop: { rig: s.rig, paths: ['surau-cam'] }, onReframe: () => void asked++,
    });
    pump.start();
    const n0 = s.launched.filter((l) => !l.encoder).length;
    expect(s.launched.filter((l) => !l.encoder).at(-1)!.args.join(' ')).toContain('crop@frame=w=1920:h=1080');
    pump.command('reframe');
    expect(asked).toBe(1);
    expect(s.stopped()).toBe(1);
    for (let i = 0; i < 20; i++) {
      s.now.t += 40;
      pump.tick();
    }
    const feeders = s.launched.filter((l) => !l.encoder);
    expect(feeders.length).toBe(n0 + 1);
    expect(feeders.at(-1)!.args.join(' ')).not.toContain('crop@frame');
    expect(feeders.at(-1)!.args).toContain('-nostdin');
    pump.stop();
  });

  it('the crop built for the new camera is built from the new size, never the old one', () => {
    const s = setup(true);
    s.pump.start();
    expect(s.feeder('surau-cam')!.args.join(' ')).toContain('crop@frame=w=1920:h=1080');
    s.pump.setCrop(undefined);
    s.pump.setCrop({ rig: rigOf(s, BIG), paths: ['surau-cam'] });
    for (let i = 0; i < 20; i++) s.step();
    const args = s.feeder('surau-cam')!.args.join(' ');
    expect(args).toContain('crop@frame=w=2560:h=1440');
    expect(args).not.toContain('w=1920:h=1080');
  });

  it('a crop set for a new rig replaces the running one even while the old one still crops', () => {
    const s = setup(true);
    s.pump.start();
    const first = s.feeder('surau-cam')!;
    s.pump.setCrop({ rig: rigOf(s, BIG), paths: ['surau-cam'] });
    expect(s.stopped()).toBe(1);
    for (let i = 0; i < 20; i++) s.step();
    const second = s.feeder('surau-cam')!;
    expect(second).not.toBe(first);
    expect(second.args.join(' ')).toContain('crop@frame=w=2560:h=1440');
  });
});

describe('the picture size is asked for again (gate fix Q2)', () => {
  const cfg = { framingModel: 'm.onnx', paths: { main: 'surau-cam', small: null, out: 'surau-pip' } };

  it('buildCrop answers nothing while the size is unknown, and a crop from the size once it is known', async () => {
    const sizes = [null, { w: 1280, h: 720 }];
    const rig = { stop: () => {} } as unknown as FramingRig;
    const deps = { probe: async () => sizes.shift() ?? null, makeRig: () => rig };
    expect(await buildCrop(cfg, () => {}, deps)).toBeUndefined();
    expect((await buildCrop(cfg, () => {}, deps))?.rig).toBe(rig);
  });

  it('a probe that fails twice then succeeds: the crop is applied, no framing_off is said', async () => {
    let calls = 0;
    const applied: unknown[] = [];
    const events: string[] = [];
    const rig = { stop: () => {} } as unknown as FramingRig;
    const keeper = new CropKeeper({
      build: async () => (++calls < 3 ? undefined : { rig, paths: ['surau-cam'] }),
      apply: (c) => void applied.push(c),
      at: (ev) => void events.push(ev),
      sleep: async () => {},
    });
    await keeper.run();
    expect(calls).toBe(3);
    expect(applied).toHaveLength(1);
    expect(events).not.toContain('framing_off');
  });

  it('a camera that never answers: bounded tries (every 2 s for 30 s), then framing_off once', async () => {
    let calls = 0;
    const slept: number[] = [];
    const events: string[] = [];
    const keeper = new CropKeeper({ build: async () => (void calls++, undefined), apply: () => {}, at: (ev) => void events.push(ev), sleep: async (ms) => void slept.push(ms) });
    await keeper.run(1);
    expect(calls).toBe(15);
    expect(slept.every((ms) => ms === 2000)).toBe(true);
    expect(events).toEqual(['framing_off']);
  });

  it('a newer run (the camera changed) ends the older one and lets its crop go', async () => {
    const stops: number[] = [];
    let release: (() => void) | null = null;
    const gate = new Promise<void>((r) => (release = r));
    let n = 0;
    const applied: number[] = [];
    const keeper = new CropKeeper({
      build: async () => {
        const my = ++n;
        if (my === 1) await gate;
        return { rig: { stop: () => void stops.push(my) } as unknown as FramingRig, paths: ['surau-cam'] };
      },
      apply: () => void applied.push(n),
      at: () => {},
      sleep: async () => {},
    });
    const older = keeper.run();
    await Promise.resolve();
    await keeper.run();
    release!();
    await older;
    expect(applied).toEqual([2]);
    expect(stops).toEqual([1]);
  });
});
