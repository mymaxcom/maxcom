import { EventEmitter } from 'node:events';
import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PassThrough } from 'node:stream';
import { afterEach, describe, expect, it } from 'vitest';
import { createServer } from 'node:http';
import type { Server } from 'node:http';
import { TrialAborted, createTrialRunner, timeHealth, trialArgs, FrameClock } from '../src/live/capabilityTrial.ts';
import type { SpawnLike, TrialSpec } from '../src/live/capabilityTrial.ts';

/** A stand-in ffmpeg child: the test writes frame lines and decides when (and whether) it ends. */
class FakeChild extends EventEmitter {
  stdout = new PassThrough();
  stderr = new PassThrough();
  exitCode: number | null = null;
  signalCode: string | null = null;
  kills: string[] = [];
  /** When false, SIGTERM is ignored (a stuck process): only SIGKILL ends it. */
  obeysTerm = true;
  kill(sig: string = 'SIGTERM'): boolean {
    this.kills.push(sig);
    if (sig === 'SIGKILL' || this.obeysTerm) setTimeout(() => this.end(null, sig), 5);
    return true;
  }
  end(code: number | null, sig: string | null = null): void {
    if (this.exitCode !== null || this.signalCode !== null) return;
    this.exitCode = code;
    this.signalCode = sig;
    this.stdout.end();
    this.stderr.end();
    this.emit('close', code, sig);
  }
  frames(n: number): void {
    let t = '';
    for (let i = 0; i < n; i++) t += `0,          ${i},          ${i},        1,    12345, 0x1234abcd\n`;
    this.stdout.write(t);
  }
}

interface Spawned {
  cmd: string;
  args: readonly string[];
  cwd: string | undefined;
  child: FakeChild;
}

function fakeSpawn(onSpawn: (c: FakeChild) => void): { spawnFn: SpawnLike; calls: Spawned[] } {
  const calls: Spawned[] = [];
  const spawnFn: SpawnLike = (cmd, args, opts) => {
    const child = new FakeChild();
    calls.push({ cmd, args, cwd: typeof opts.cwd === 'string' ? opts.cwd : undefined, child });
    setTimeout(() => onSpawn(child), 1);
    return child as never;
  };
  return { spawnFn, calls };
}

const roots: string[] = [];
function tmpRoot(): string {
  const d = mkdtempSync(join(tmpdir(), 'cap-trial-test-'));
  roots.push(d);
  return d;
}
afterEach(() => {
  for (const d of roots.splice(0)) rmSync(d, { recursive: true, force: true });
});

const REENCODE: TrialSpec = { kind: 'reencode', encoder: 'libx264', seconds: 10 };

describe('trialArgs: fixed arguments, generated pictures only', () => {
  it('reencode: one 1080p test picture, libx264 at the live bitrate, frames counted on standard output', () => {
    const a = trialArgs(REENCODE);
    expect(a).toContain('-nostdin');
    expect(a.join(' ')).toContain('-re -f lavfi -i testsrc2=size=1920x1080:rate=25');
    expect(a.filter((x) => x === '-i').length).toBe(1);
    expect(a.slice(a.indexOf('-c:v'), a.indexOf('-c:v') + 2)).toEqual(['-c:v', 'libx264']);
    expect(a).toContain('3500k');
    expect(a.slice(a.indexOf('-t'), a.indexOf('-t') + 2)).toEqual(['-t', '10']);
    expect(a.slice(-5)).toEqual(['-flush_packets', '1', '-f', 'framecrc', 'pipe:1']);
    expect(a).not.toContain('-filter_complex');
  });

  it('pip: two pictures scaled with fast_bilinear to the side sizes, joined on 1280x720, encoded by libx264 with the preset', () => {
    const a = trialArgs({ kind: 'pip', encoder: 'libx264', preset: 'superfast', seconds: 25 });
    expect(a.filter((x) => x === '-i').length).toBe(2);
    const g = a[a.indexOf('-filter_complex') + 1]!;
    expect(g).toContain('scale=960:720');
    expect(g).toContain('scale=320:180');
    expect(g).toContain('flags=fast_bilinear');
    expect(g).toContain('1280x720');
    expect(g).toContain('setparams=range=tv:colorspace=bt709');
    expect(g).not.toContain('qsv');
    expect(a).not.toContain('-init_hw_device');
    expect(a).not.toContain('-filter_hw_device');
    expect(a).not.toContain('-re');
    expect(a.slice(a.indexOf('-c:v'), a.indexOf('-c:v') + 2)).toEqual(['-c:v', 'libx264']);
    const line = a.join(' ');
    expect(line).toContain('-preset superfast');
    expect(line).toContain('-tune zerolatency');
    expect(line).toContain('-b:v 3300k');
    expect(line).toContain('-bf 0');
    expect(line).not.toMatch(/h264_qsv|h264_mf/);
  });

  it('pip with ultrafast: the same chain with the ultrafast preset', () => {
    const a = trialArgs({ kind: 'pip', encoder: 'libx264', preset: 'ultrafast', seconds: 25 });
    expect(a.join(' ')).toContain('-preset ultrafast');
    expect(a.join(' ')).toContain('scale=960:720');
    expect(a.join(' ')).toContain('scale=320:180');
    expect(a.slice(a.indexOf('-c:v'), a.indexOf('-c:v') + 2)).toEqual(['-c:v', 'libx264']);
  });

  it('nothing reaches the network or a file: no address, no output path but standard output', () => {
    for (const spec of [REENCODE, { kind: 'pip', encoder: 'libx264', preset: 'superfast', seconds: 25 }, { kind: 'pip', encoder: 'libx264', preset: 'ultrafast', seconds: 25 }] as TrialSpec[]) {
      const a = trialArgs(spec);
      expect(a.join(' ')).not.toMatch(/:\/\/|rtsp|rtmp|srt|http/);
      expect(a[a.length - 1]).toBe('pipe:1');
    }
  });

  it('refuses anything outside the fixed set (an encoder name or a length from elsewhere never reaches the command line)', () => {
    expect(() => trialArgs({ kind: 'pip', encoder: 'h264_qsv' as never, preset: 'superfast', seconds: 25 } as never)).toThrow();
    expect(() => trialArgs({ kind: 'pip', encoder: 'h264_mf' as never, preset: 'superfast', seconds: 25 } as never)).toThrow();
    expect(() => trialArgs({ kind: 'pip', encoder: 'libx264', preset: 'fast' as never, seconds: 25 } as never)).toThrow();
    expect(() => trialArgs({ kind: 'pip', encoder: 'libx264; rm' as never, preset: 'superfast', seconds: 25 } as never)).toThrow();
    expect(() => trialArgs({ kind: 'reencode', encoder: 'h264_qsv', seconds: 0 })).toThrow();
    expect(() => trialArgs({ kind: 'reencode', encoder: 'libx264', seconds: 31 })).toThrow();
    expect(() => trialArgs({ kind: 'other' as never, encoder: 'libx264', seconds: 10 })).toThrow();
  });
});

describe('FrameClock', () => {
  it('counts the frame lines (not the header) and the longest gap between arrivals', () => {
    const c = new FrameClock();
    c.feed('#tb 0: 1/25\n#media_type 0: video\n0, 0, 0, 1, 10, 0x1\n0, 1,', 1000);
    c.feed(' 1, 1, 10, 0x2\n', 1040);
    c.feed('0, 2, 2, 1, 10, 0x3\n0, 3, 3, 1, 10, 0x4\n', 1400);
    expect(c.frames).toBe(4);
    expect(c.longestGapMs()).toBe(360);
  });

  it('fewer than two frames: no gap', () => {
    const c = new FrameClock();
    expect(c.longestGapMs()).toBeNull();
    c.feed('0, 0, 0, 1, 10, 0x1\n', 5);
    expect(c.longestGapMs()).toBeNull();
  });
});

describe('the trial runner', () => {
  it('measures a run that ends by itself: frames in and out, gaps, the health each second, the free memory; the temp folder is gone', async () => {
    const root = tmpRoot();
    const { spawnFn, calls } = fakeSpawn((c) => {
      c.frames(100);
      setTimeout(() => {
        c.frames(150);
        c.end(0);
      }, 60);
    });
    let healthAsked = 0;
    const run = createTrialRunner({ spawnFn, tmpRoot: root, sampleMs: 10, healthGet: async () => { healthAsked++; return 12; }, freeMemory: () => 900 * 1024 * 1024 });
    const n = await run('C:/tools/ffmpeg.exe', REENCODE, { deadlineMs: 2000, signal: new AbortController().signal, healthUrl: () => 'http://127.0.0.1:1/api/health' });
    expect(n.outcome).toBe('done');
    expect(n.framesIn).toBe(250);
    expect(n.framesOut).toBe(250);
    expect(n.longestGapMs).toBeGreaterThanOrEqual(40);
    expect(n.encoder).toBe('libx264');
    expect(n.seconds).toBe(10);
    expect(n.freeMemoryMinBytes).toBe(900 * 1024 * 1024);
    expect(healthAsked).toBeGreaterThan(0);
    expect(n.healthWorstMs).toBe(12);
    expect(n.loopDelayP99Ms).not.toBeNull();
    // the shipped ffmpeg with the fixed arguments, run in a temp folder that is removed afterwards
    expect(calls[0]!.cmd).toBe('C:/tools/ffmpeg.exe');
    expect(calls[0]!.args).toEqual(trialArgs(REENCODE));
    expect(calls[0]!.cwd!.startsWith(root)).toBe(true);
    expect(existsSync(calls[0]!.cwd!)).toBe(false);
    expect(readdirSync(root)).toEqual([]);
  });

  it('the unpaced pip run is timed from its first frame: the start of ffmpeg does not lower the speed', async () => {
    const spawnFn: SpawnLike = () => {
      const c = new FakeChild();
      setTimeout(() => {
        c.frames(1);
        setTimeout(() => {
          c.frames(299);
          c.end(0);
        }, 100);
      }, 400);
      return c as never;
    };
    const n = await createTrialRunner({ spawnFn, tmpRoot: tmpRoot() })('ffmpeg', { kind: 'pip', encoder: 'libx264', preset: 'superfast', seconds: 12 }, { deadlineMs: 5000, signal: new AbortController().signal, healthUrl: () => null });
    expect(n.outcome).toBe('done');
    expect(n.elapsedMs).toBeGreaterThan(0);
    expect(n.elapsedMs).toBeLessThan(350);
  });

  it('no server to ask: the health is not measured (null), never a failure', async () => {
    const { spawnFn } = fakeSpawn((c) => {
      c.frames(10);
      c.end(0);
    });
    const run = createTrialRunner({ spawnFn, tmpRoot: tmpRoot(), sampleMs: 5 });
    const n = await run('ffmpeg', REENCODE, { deadlineMs: 1000, signal: new AbortController().signal, healthUrl: () => null });
    expect(n.healthWorstMs).toBeNull();
  });

  it('the hard limit kills a run that does not end, also one that ignores the first signal; outcome timeout', async () => {
    const root = tmpRoot();
    let child: FakeChild | null = null;
    const { spawnFn } = fakeSpawn((c) => {
      child = c;
      c.obeysTerm = false;
      c.frames(30);
    });
    const run = createTrialRunner({ spawnFn, tmpRoot: root, sampleMs: 10, killGraceMs: 50 });
    const t0 = Date.now();
    const n = await run('ffmpeg', REENCODE, { deadlineMs: 120, signal: new AbortController().signal, healthUrl: () => null });
    expect(n.outcome).toBe('timeout');
    expect(n.framesOut).toBe(30);
    expect(child!.kills).toEqual(['SIGTERM', 'SIGKILL']);
    expect(child!.signalCode).toBe('SIGKILL');
    expect(Date.now() - t0).toBeLessThan(1500);
    expect(readdirSync(root)).toEqual([]);
  });

  it('an abort (a live starts, the server closes) kills the child and throws TrialAborted; nothing is left on disk', async () => {
    const root = tmpRoot();
    let child: FakeChild | null = null;
    const { spawnFn } = fakeSpawn((c) => {
      child = c;
      c.frames(5);
    });
    const ac = new AbortController();
    const run = createTrialRunner({ spawnFn, tmpRoot: root, sampleMs: 10 });
    const p = run('ffmpeg', REENCODE, { deadlineMs: 5000, signal: ac.signal, healthUrl: () => null });
    setTimeout(() => ac.abort(), 40);
    await expect(p).rejects.toBeInstanceOf(TrialAborted);
    expect(child!.kills[0]).toBe('SIGTERM');
    expect(child!.exitCode !== null || child!.signalCode !== null).toBe(true);
    expect(readdirSync(root)).toEqual([]);
  });

  it('an abort before the start never spawns', async () => {
    const { spawnFn, calls } = fakeSpawn(() => undefined);
    const ac = new AbortController();
    ac.abort();
    const run = createTrialRunner({ spawnFn, tmpRoot: tmpRoot() });
    await expect(run('ffmpeg', REENCODE, { deadlineMs: 5000, signal: ac.signal, healthUrl: () => null })).rejects.toBeInstanceOf(TrialAborted);
    expect(calls).toEqual([]);
  });

  it('a failing exit (the encoder would not open) is outcome error; a spawn that throws is outcome error too', async () => {
    const a = fakeSpawn((c) => {
      c.stderr.write('Error while opening encoder\n');
      c.end(1);
    });
    const n = await createTrialRunner({ spawnFn: a.spawnFn, tmpRoot: tmpRoot() })('ffmpeg', REENCODE, { deadlineMs: 1000, signal: new AbortController().signal, healthUrl: () => null });
    expect(n.outcome).toBe('error');
    const root = tmpRoot();
    const throwing: SpawnLike = () => {
      throw new Error('ENOENT');
    };
    const m = await createTrialRunner({ spawnFn: throwing, tmpRoot: root })('nope', REENCODE, { deadlineMs: 1000, signal: new AbortController().signal, healthUrl: () => null });
    expect(m.outcome).toBe('error');
    expect(m.framesOut).toBe(0);
    expect(readdirSync(root)).toEqual([]);
  });

  it('an error event of the child (missing file) is outcome error and does not throw', async () => {
    const { spawnFn } = fakeSpawn((c) => {
      c.emit('error', new Error('spawn ENOENT'));
      c.end(null);
    });
    const n = await createTrialRunner({ spawnFn, tmpRoot: tmpRoot() })('ffmpeg', REENCODE, { deadlineMs: 1000, signal: new AbortController().signal, healthUrl: () => null });
    expect(n.outcome).toBe('error');
  });
});

// The opt-in run of the real shipped ffmpeg: MAXCOM_TEST_FFMPEG=<path of ffmpeg.exe>. Skipped otherwise.
const REAL = process.env.MAXCOM_TEST_FFMPEG?.trim() || null;
describe.skipIf(REAL === null)('the trial with the real ffmpeg (MAXCOM_TEST_FFMPEG)', () => {
  it('reencode for 3 s with libx264, then pip for 5 s with libx264 superfast', { timeout: 60_000 }, async () => {
    const run = createTrialRunner({});
    const re = await run(REAL!, { kind: 'reencode', encoder: 'libx264', seconds: 3 }, { deadlineMs: 15_000, signal: new AbortController().signal, healthUrl: () => null });
    console.log('real reencode trial:', JSON.stringify(re));
    expect(re.outcome).toBe('done');
    expect(re.framesOut).toBeGreaterThan(0);
    const pip = await run(REAL!, { kind: 'pip', encoder: 'libx264', preset: 'superfast', seconds: 5 }, { deadlineMs: 20_000, signal: new AbortController().signal, healthUrl: () => null });
    console.log('real pip trial:', JSON.stringify(pip));
    expect(['done', 'timeout']).toContain(pip.outcome);
  });
});

describe('timeHealth: only a closed port is "nothing listens"', () => {
  let server: Server | null = null;
  afterEach(() => {
    server?.closeAllConnections();
    server?.close();
    server = null;
  });
  const listen = (h: Parameters<typeof createServer>[1]): Promise<string> =>
    new Promise((res) => {
      server = createServer(h!);
      server.listen(0, '127.0.0.1', () => res(`http://127.0.0.1:${(server!.address() as { port: number }).port}/api/health`));
    });

  it('a connection that is cut counts as the slow value, not as a fast answer', async () => {
    const url = await listen((req) => void req.socket.destroy());
    expect(await timeHealth(url)).toBe(1_000);
  });

  it('an answer that keeps trickling is ended by a total deadline', async () => {
    const url = await listen((_req, res) => {
      res.writeHead(200);
      const t = setInterval(() => res.write('x'), 300);
      res.on('close', () => clearInterval(t));
    });
    const t0 = Date.now();
    expect(await timeHealth(url)).toBe(1_000);
    expect(Date.now() - t0).toBeLessThan(3_500);
  });

  it('a closed port is null', async () => {
    const url = await listen(() => undefined);
    server!.closeAllConnections();
    await new Promise<void>((r) => server!.close(() => r()));
    expect(await timeHealth(url)).toBeNull();
  });
});
