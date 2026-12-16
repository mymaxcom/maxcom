import { EventEmitter } from 'node:events';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { MODEL_SHA256, modelPath, verifyModel } from '../src/live/framing/modelCheck.ts';
import { loadNativeOrt } from '../src/live/framing/nativeOrt.ts';
import { DetectorError, OnnxPersonDetector, startCheck } from '../src/live/framing/personDetector.ts';
import type { PersonDetector } from '../src/live/framing/personDetector.ts';
import { DETECT_SIZE, frameBytes } from '../src/live/framing/detectorProtocol.ts';
import { DetectorServer, RestartBudget } from '../src/live/framing/detectorLink.ts';
import { DetectorSupervisor, RemotePersonDetector } from '../src/live/framing/detectorSupervisor.ts';
import type { DetectorChild } from '../src/live/framing/detectorSupervisor.ts';
import { FramingService } from '../src/live/framing/framingService.ts';
import type { PersonBox } from '../src/live/framing/framingTypes.ts';

const FRAME = Buffer.alloc(frameBytes(DETECT_SIZE.w, DETECT_SIZE.h), 90);
const tmp: string[] = [];
const closers: Array<() => Promise<void> | void> = [];

afterEach(async () => {
  for (const c of closers.splice(0)) await c();
  for (const d of tmp.splice(0)) rmSync(d, { recursive: true, force: true });
});

function tempFile(name: string, bytes: Buffer | string): string {
  const d = mkdtempSync(join(tmpdir(), 'maxcom-framing-'));
  tmp.push(d);
  const p = join(d, name);
  writeFileSync(p, bytes);
  return p;
}

describe('the model file', () => {
  it('the shipped model has the pinned SHA-256', async () => {
    expect(await verifyModel(modelPath())).toBe('ok');
    expect(MODEL_SHA256).toMatch(/^[0-9a-f]{64}$/);
  });
  it('a missing file, and a changed file, are refused', async () => {
    expect(await verifyModel(join(tmpdir(), 'maxcom-no-such-model.onnx'))).toBe('missing');
    expect(await verifyModel(tempFile('m.onnx', 'not the model'))).toBe('mismatch');
  });
  it('the detector refuses a model whose hash is not the one it was given', async () => {
    const d = new OnnxPersonDetector({ modelPath: tempFile('m.onnx', 'not the model'), expectedSha256: MODEL_SHA256, loadRuntime: () => Promise.reject(new Error('must not get here')) });
    await expect(d.load()).rejects.toMatchObject({ code: 'model_unusable' });
  });
});

describe('the real model through the real runtime (Windows x64 binary of the package)', () => {
  it.skipIf(process.platform !== 'win32' || process.arch !== 'x64')('loads once, takes 416 square, answers [1,3549,85] (rows of 4 box numbers, object score, 80 classes, person first)', async () => {
    const ort = loadNativeOrt();
    const session = await ort.InferenceSession.create(modelPath(), { executionProviders: ['cpu'], intraOpNumThreads: 1, interOpNumThreads: 1 });
    const name = session.inputNames[0]!;
    const out = await session.run({ [name]: new ort.Tensor('float32', new Float32Array(3 * 416 * 416).fill(114), [1, 3, 416, 416]) });
    const t = out[session.outputNames[0]!]!;
    expect(Array.from(t.dims ?? [])).toEqual([1, 3549, 85]);
    expect(t.data.length).toBe(3549 * 85);
    await session.release?.();
  });

  it.skipIf(process.platform !== 'win32' || process.arch !== 'x64')('the detector class loads it with the hash check and finds nobody in a grey picture', async () => {
    const d = new OnnxPersonDetector({ modelPath: modelPath(), expectedSha256: MODEL_SHA256 });
    closers.push(() => d.close());
    const r = await startCheck(d, { limitMs: 10_000 });
    expect(r.ok).toBe(true);
    expect(await d.detect(FRAME, DETECT_SIZE.w, DETECT_SIZE.h)).toEqual([]);
  });
});

/* ------------------------------------------------------------------ the supervisor */

class FakeChild extends EventEmitter implements DetectorChild {
  stdout = new EventEmitter();
  stderr = new EventEmitter();
  stdin = { ended: false, end: () => void (this.stdin.ended = true), destroy: () => void (this.stdin.ended = true) };
  killed = false;
  kill(): boolean {
    this.killed = true;
    queueMicrotask(() => this.emit('exit', 0));
    return true;
  }
}

/** Starts a real DetectorServer (fake detector inside) the way the detector process would, and says `listening`. */
function serverSpawn(make: () => PersonDetector, opts: { listen?: boolean } = {}) {
  const spawned: Array<{ child: FakeChild; env: NodeJS.ProcessEnv; args: string[]; server: DetectorServer | null }> = [];
  const spawn = (cmd: string, args: string[], o: { env: NodeJS.ProcessEnv }): DetectorChild => {
    const child = new FakeChild();
    const rec = { child, env: o.env, args, server: null as DetectorServer | null };
    spawned.push(rec);
    if (opts.listen !== false) {
      const server = new DetectorServer({ detector: make(), token: o.env.DETECTOR_TOKEN ?? '' });
      rec.server = server;
      closers.push(() => server.close());
      void server.listen(0).then((port) => child.stdout.emit('data', Buffer.from(`${JSON.stringify({ ev: 'listening', port })}\n`)));
    }
    return child;
  };
  return { spawn, spawned };
}

const person: PersonBox = { x: 0.3, y: 0.1, w: 0.2, h: 0.7, score: 0.9 };
const fakeDetector = (people: PersonBox[] = [person]): PersonDetector => ({ load: () => Promise.resolve(), detect: () => Promise.resolve(people) });

describe('the detector supervisor', () => {
  it('starts the process with a long random token in the environment only, connects, and passes frames and answers', async () => {
    const { spawn, spawned } = serverSpawn(() => fakeDetector());
    const got: unknown[] = [];
    const sup = new DetectorSupervisor({ modelPath: 'M.onnx', spawn, onPeople: (m) => got.push(m.people) });
    closers.push(() => sup.stop());
    expect(await sup.start()).toBe(true);
    const env = spawned[0]!.env.DETECTOR_TOKEN ?? '';
    expect(env).toMatch(/^[A-Za-z0-9]{24,}$/);
    expect(spawned[0]!.args.join(' ')).not.toContain(env);
    expect(spawned[0]!.args).toContain('--model');
    expect(sup.sendFrame(FRAME)).toBe(true);
    await new Promise((r) => setTimeout(r, 100));
    expect(got).toEqual([[person]]);
  });

  it('a detector that cannot load ends the start with the reason it gave', async () => {
    const { spawn } = serverSpawn(() => ({ load: () => Promise.reject(new DetectorError('model_missing')), detect: () => Promise.resolve([]) }));
    const sup = new DetectorSupervisor({ modelPath: 'M.onnx', spawn });
    closers.push(() => sup.stop());
    expect(await sup.start()).toBe(false);
    expect(sup.lastError()).toBe('model_missing');
  });

  it('a process that never says listening is given up after the wait', async () => {
    const { spawn, spawned } = serverSpawn(() => fakeDetector(), { listen: false });
    const sup = new DetectorSupervisor({ modelPath: 'M.onnx', spawn, startWaitMs: 60 });
    closers.push(() => sup.stop());
    expect(await sup.start()).toBe(false);
    expect(spawned[0]!.child.killed).toBe(true);
  });

  it('stop closes its standard input, ends the process and the link', async () => {
    const { spawn, spawned } = serverSpawn(() => fakeDetector());
    const sup = new DetectorSupervisor({ modelPath: 'M.onnx', spawn });
    await sup.start();
    sup.stop();
    expect(spawned[0]!.child.stdin.ended).toBe(true);
    expect(spawned[0]!.child.killed).toBe(true);
    expect(sup.sendFrame(FRAME)).toBe(false);
  });

  it('a process that ends by itself is told as lost and started again, at most 3 times in 10 minutes, then it gives up', async () => {
    const { spawn, spawned } = serverSpawn(() => fakeDetector());
    let lost = 0;
    let gaveUp = 0;
    const timers: Array<() => void> = [];
    const sup = new DetectorSupervisor({
      modelPath: 'M.onnx',
      spawn,
      budget: new RestartBudget(3, 600_000),
      now: () => 1000,
      restartDelayMs: 7,
      setTimer: (fn, ms) => {
        // the wait for `listening` is not a restart: only the restart delay is kept
        if (ms === 7) timers.push(fn);
        return () => {};
      },
      onLost: () => lost++,
      onGiveUp: () => gaveUp++,
    });
    closers.push(() => sup.stop());
    expect(await sup.start()).toBe(true);
    for (let i = 0; i < 3; i++) {
      spawned[spawned.length - 1]!.child.emit('exit', 1);
      await new Promise((r) => setTimeout(r, 20));
      expect(timers.length).toBe(i + 1);
      timers[i]!();
      await new Promise((r) => setTimeout(r, 150));
    }
    expect(spawned.length).toBe(4);
    expect(lost).toBe(3);
    spawned[3]!.child.emit('exit', 1);
    await new Promise((r) => setTimeout(r, 20));
    expect(lost).toBe(4);
    expect(gaveUp).toBe(1);
    expect(timers.length).toBe(3);
    expect(sup.exhausted).toBe(true);
  });
});

describe('the start check through the supervisor (the way the Box runs it)', () => {
  it('passes when the process loads and answers a test picture', async () => {
    const { spawn } = serverSpawn(() => fakeDetector([]));
    const remote = new RemotePersonDetector({ modelPath: 'M.onnx', spawn });
    const r = await startCheck(remote, { limitMs: 3000 });
    expect(r.ok).toBe(true);
    await remote.close();
  });
  it('says model_missing, runtime_missing and model_unusable as the process told them', async () => {
    for (const code of ['model_missing', 'runtime_missing', 'model_unusable'] as const) {
      const { spawn } = serverSpawn(() => ({ load: () => Promise.reject(new DetectorError(code)), detect: () => Promise.resolve([]) }));
      const remote = new RemotePersonDetector({ modelPath: 'M.onnx', spawn });
      const r = await startCheck(remote, { limitMs: 3000 });
      expect(r).toMatchObject({ ok: false, reason: code });
      await remote.close();
    }
  });
  it('says detect_failed when the answer is an error, and too_slow when it does not come', async () => {
    const bad = serverSpawn(() => ({ load: () => Promise.resolve(), detect: () => Promise.reject(new Error('x')) }));
    const r1 = await startCheck(new RemotePersonDetector({ modelPath: 'M.onnx', spawn: bad.spawn }), { limitMs: 3000 });
    expect(r1).toMatchObject({ ok: false, reason: 'detect_failed' });
    const slow = serverSpawn(() => ({ load: () => Promise.resolve(), detect: () => new Promise(() => {}) }));
    const r2 = await startCheck(new RemotePersonDetector({ modelPath: 'M.onnx', spawn: slow.spawn }), { limitMs: 300 });
    expect(r2).toMatchObject({ ok: false, reason: 'too_slow' });
  });
});

describe('the real detector process', () => {
  it.skipIf(process.platform !== 'win32' || process.arch !== 'x64')('starts with the shipped model and runtime, answers a test picture and ends with its supervisor', async () => {
    const remote = new RemotePersonDetector({ modelPath: modelPath() });
    closers.push(() => remote.close());
    const r = await startCheck(remote, { limitMs: 10_000 });
    expect(r.ok).toBe(true);
    expect(await remote.detect(FRAME, DETECT_SIZE.w, DETECT_SIZE.h)).toEqual([]);
  });
  it('a model that is not the pinned one is refused by the process itself', async () => {
    const remote = new RemotePersonDetector({ modelPath: tempFile('m.onnx', 'not the model') });
    closers.push(() => remote.close());
    expect(await startCheck(remote, { limitMs: 10_000 })).toMatchObject({ ok: false, reason: 'model_unusable' });
  });
});

/* ------------------------------------------------------------------ the Box's service */

describe('the framing service', () => {
  const passing: PersonDetector = fakeDetector([]);
  it('offers nothing until the check ran, then follows the platform, the level and the check', async () => {
    let level: 'basic' | 'pip' = 'pip';
    const svc = new FramingService({
      modelPath: 'M.onnx',
      platform: () => 'windows',
      level: () => level,
      threads: () => 8,
      isLive: () => false,
      makeDetector: () => passing,
      verify: () => Promise.resolve('ok'),
      setTimer: () => () => {},
    });
    expect(svc.decision()).toEqual({ available: false, reason: 'not_checked' });
    await svc.runCheck();
    expect(svc.decision()).toEqual({ available: true, reason: null });
    level = 'basic';
    expect(svc.decision()).toEqual({ available: false, reason: 'level' });
  });

  it('a model whose hash is wrong fails the check as detector_missing without loading anything', async () => {
    let made = 0;
    const svc = new FramingService({
      modelPath: 'M.onnx',
      platform: () => 'windows',
      level: () => 'pip',
      threads: () => 8,
      isLive: () => false,
      makeDetector: () => {
        made++;
        return passing;
      },
      verify: () => Promise.resolve('mismatch'),
      setTimer: () => () => {},
    });
    await svc.runCheck();
    expect(made).toBe(0);
    expect(svc.decision()).toEqual({ available: false, reason: 'detector_missing' });
  });

  it('never checks on Android, and never beside a live: it waits and asks again', async () => {
    const timers: Array<{ fn: () => void; ms: number }> = [];
    let live = true;
    let made = 0;
    const svc = new FramingService({
      modelPath: 'M.onnx',
      platform: () => 'windows',
      level: () => 'pip',
      threads: () => 8,
      isLive: () => live,
      makeDetector: () => {
        made++;
        return passing;
      },
      verify: () => Promise.resolve('ok'),
      setTimer: (fn, ms) => {
        timers.push({ fn, ms });
        return () => {};
      },
      quietMs: 120_000,
      retryMs: 60_000,
    });
    svc.start();
    expect(timers[0]!.ms).toBe(120_000);
    timers[0]!.fn();
    await new Promise((r) => setTimeout(r, 20));
    expect(made).toBe(0);
    expect(timers[1]!.ms).toBe(60_000);
    live = false;
    timers[1]!.fn();
    await new Promise((r) => setTimeout(r, 50));
    expect(made).toBe(1);
    expect(svc.decision().available).toBe(true);

    const android = new FramingService({ modelPath: 'M.onnx', platform: () => 'android', level: () => 'pip', threads: () => 8, isLive: () => false, makeDetector: () => passing, verify: () => Promise.resolve('ok'), setTimer: () => () => {} });
    await android.runCheck();
    expect(android.decision()).toEqual({ available: false, reason: 'android' });

    const weak = new FramingService({ modelPath: 'M.onnx', platform: () => 'windows', level: () => 'pip', threads: () => 4, isLive: () => false, makeDetector: () => passing, verify: () => Promise.resolve('ok'), setTimer: () => () => {} });
    await weak.runCheck();
    expect(weak.decision()).toEqual({ available: false, reason: 'weak' });
  });

  it('the fixture path of the model is the one the Box keeps it at', () => {
    expect(modelPath().replaceAll('\\', '/')).toMatch(/apps\/box-server\/models\/yolox_nano\.onnx$/);
    expect(fileURLToPath(new URL('../models/yolox_nano.onnx', import.meta.url))).toBe(modelPath());
  });
});

describe('the framing service keeps its check between Box starts', () => {
  const passing: PersonDetector = fakeDetector([]);
  const IDENT = { model: 'm1', runtime: 'r1', box: 'b1' };
  const make = (statePath: string, identity = IDENT, timers: Array<{ fn: () => void; ms: number }> = [], detector: PersonDetector = passing, made: { n: number } = { n: 0 }): FramingService =>
    new FramingService({
      modelPath: 'M.onnx',
      platform: () => 'windows',
      level: () => 'pip',
      threads: () => 8,
      isLive: () => false,
      makeDetector: () => {
        made.n++;
        return detector;
      },
      verify: () => Promise.resolve('ok'),
      setTimer: (fn, ms) => {
        timers.push({ fn, ms });
        return () => {};
      },
      statePath,
      identity: () => Promise.resolve(identity),
    });
  const stateFile = (): string => join(mkdtempSync(join(tmpdir(), 'maxcom-framing-state-')), 'state', 'framing-check.json');

  it('a passed check is written, and a new Box with the same model, runtime and Box version offers the row at once and does not check again', async () => {
    const file = stateFile();
    await make(file).runCheck();
    const kept = readFileSync(file, 'utf8');
    expect(JSON.parse(kept)).toMatchObject({ version: 1, identity: IDENT, result: { ok: true } });
    const timers: Array<{ fn: () => void; ms: number }> = [];
    const made = { n: 0 };
    const again = make(file, IDENT, timers, passing, made);
    expect(again.decision()).toEqual({ available: false, reason: 'not_checked' });
    await again.start();
    expect(again.decision()).toEqual({ available: true, reason: null });
    expect(timers).toHaveLength(0);
    expect(made.n).toBe(0);
  });

  it('a changed model, runtime or Box version forgets it and schedules the check', async () => {
    const file = stateFile();
    await make(file).runCheck();
    for (const identity of [{ ...IDENT, model: 'm2' }, { ...IDENT, runtime: 'r2' }, { ...IDENT, box: 'b2' }]) {
      const timers: Array<{ fn: () => void; ms: number }> = [];
      const svc = make(file, identity, timers);
      await svc.start();
      expect(svc.decision()).toEqual({ available: false, reason: 'not_checked' });
      expect(timers).toHaveLength(1);
    }
  });

  it('a failed check is shown after a restart but tried again after the quiet time', async () => {
    const file = stateFile();
    const bad: PersonDetector = { load: () => Promise.reject(new DetectorError('runtime_missing', 'x')), detect: () => Promise.resolve([]) } as unknown as PersonDetector;
    await make(file, IDENT, [], bad).runCheck();
    const timers: Array<{ fn: () => void; ms: number }> = [];
    const again = make(file, IDENT, timers);
    await again.start();
    expect(again.decision()).toEqual({ available: false, reason: 'detector_missing' });
    expect(timers).toHaveLength(1);
  });

  it('a damaged or foreign file is ignored, and the file holds no path, address or secret', async () => {
    const file = stateFile();
    mkdirSync(dirname(file), { recursive: true });
    for (const text of ['not json', '{"version":2}', '{"version":1,"identity":{"model":"m1","runtime":"r1","box":"b1"},"result":{"ok":"yes"}}']) {
      writeFileSync(file, text);
      const timers: Array<{ fn: () => void; ms: number }> = [];
      const svc = make(file, IDENT, timers);
      await svc.start();
      expect(svc.decision().reason).toBe('not_checked');
      expect(timers).toHaveLength(1);
    }
    await make(file).runCheck();
    expect(Object.keys(JSON.parse(readFileSync(file, 'utf8'))).sort()).toEqual(['identity', 'result', 'version']);
  });
});
