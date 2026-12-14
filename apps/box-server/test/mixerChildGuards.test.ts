import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import type { ChildProcess } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { Relay } from '../src/live/relay.ts';
import { Mixer } from '../src/live/mixer.ts';
import { SoloCombiner } from '../src/live/soloCombiner.ts';

/** V8: a child error that is not a failed start is not the end of the child, and a stop cannot hang on a child that never closes. */

interface Fake extends EventEmitter {
  stdin: PassThrough;
  stdout: PassThrough;
  stderr: PassThrough;
  exitCode: number | null;
  signalCode: string | null;
  pid: number;
  kill: (sig?: string) => boolean;
}

function fakeSpawn(stuck: boolean): { spawnFn: (c: string, a: string[]) => ChildProcess; procs: Fake[] } {
  const procs: Fake[] = [];
  const spawnFn = (): ChildProcess => {
    const f = new EventEmitter() as Fake;
    f.stdin = new PassThrough();
    f.stdout = new PassThrough();
    f.stderr = new PassThrough();
    f.exitCode = null;
    f.signalCode = null;
    f.pid = 4000 + procs.length;
    f.kill = () => {
      if (!stuck) queueMicrotask(() => f.emit('close', 0, null));
      return true;
    };
    procs.push(f);
    return f as unknown as ChildProcess;
  };
  return { spawnFn, procs };
}

const cfg = { unit: 'camera' as const, unitHasAudio: true, unitVolume: 100, added: [{ id: 'deviceMic' as const, initialDelayMs: 1000, volume: 80 }] };
const settle = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const within = async (p: Promise<unknown>, ms: number): Promise<boolean> => Promise.race([p.then(() => true), settle(ms).then(() => false)]);

describe('V8: the mixer', () => {
  it('an error of a child that did start (a failed kill) does not end the run or relaunch it', async () => {
    const { spawnFn, procs } = fakeSpawn(false);
    const m = new Mixer({ ffmpegPath: 'ffmpeg', platform: 'android', headroomMs: 1500, spawnFn, backoffBaseMs: 1 });
    m.start(cfg);
    expect(procs).toHaveLength(1);
    procs[0]!.emit('error', Object.assign(new Error('kill EPERM'), { code: 'EPERM' }));
    await settle(60);
    expect(procs).toHaveLength(1);
    await m.stop();
  });

  it('stop answers even when the child never closes', async () => {
    const { spawnFn } = fakeSpawn(true);
    const m = new Mixer({ ffmpegPath: 'ffmpeg', platform: 'android', headroomMs: 1500, spawnFn, killAfterMs: 20 });
    m.start(cfg);
    expect(await within(m.stop(), 1500)).toBe(true);
  });
});

describe('V8: the solo combiner', () => {
  it('stop answers even when a child never closes', async () => {
    const { spawnFn, procs } = fakeSpawn(true);
    const api = { pathGet: async () => ({ ready: true }) };
    const sc = new SoloCombiner({ ffmpegPath: 'ffmpeg', platform: 'android', headroomMs: 0, pathPollMs: 5, backoffBaseMs: 1, backoffMaxMs: 1, killAfterMs: 20, spawnFn, api });
    sc.start(cfg);
    const end = Date.now() + 2000;
    while (procs.length < 2 && Date.now() < end) await settle(10);
    expect(procs.length).toBe(2);
    expect(await within(sc.stop(), 3500)).toBe(true);
  });
});

describe('V8: the relay', () => {
  it('an error of a child that did start does not end the run or start a second ffmpeg', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'surau-v8-'));
    try {
      mkdirSync(join(dir, 'data', 'live'), { recursive: true });
      const script = join(dir, 'stub.cjs');
      writeFileSync(script, "const fs=require('node:fs');fs.appendFileSync(__dirname+'/n.log','x');setInterval(()=>process.stdout.write('bitrate=900.0kbits/s'+String.fromCharCode(10)+'speed=1.00x'+String.fromCharCode(10)+'progress=continue'+String.fromCharCode(10)),30);process.on('SIGTERM',()=>process.exit(0));");
      const api = { pathGet: async () => ({ ready: true }), authUserAdd: async () => undefined, authUserRemove: async () => undefined };
      const relay = new Relay({ ffmpegPath: process.execPath, argsPrefix: [script], api, dataDir: join(dir, 'data'), sessionId: 'v8sess', pollMs: 10, backoffBaseMs: 5, backoffMaxMs: 5, killAfterMs: 500 });
      relay.start({ key: 'abcd-efgh-ijkl-mnop-qrst', relayVideo: 'copy', maxBitrateKbps: 2500 });
      const end = Date.now() + 3000;
      while (relay.status().state !== 'running' && Date.now() < end) await settle(10);
      expect(relay.status().state).toBe('running');
      const child = (relay as unknown as { child: EventEmitter }).child;
      child.emit('error', Object.assign(new Error('kill EPERM'), { code: 'EPERM' }));
      await settle(300);
      expect(relay.status().restarts).toBe(0);
      expect(relay.status().state).toBe('running');
      await relay.stop();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
