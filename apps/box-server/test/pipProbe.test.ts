import { EventEmitter } from 'node:events';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nv12Size } from '../src/live/pipFrame.ts';
import { pipProbeArgs, probePip, runPipChain } from '../src/live/pipProbe.ts';
import type { PumpChild, PumpSpawn } from '../src/live/pipPump.ts';

class Fake extends EventEmitter {
  pid = 1;
  stdout = new EventEmitter();
  stderr = new EventEmitter();
  killed = false;
  writes = 0;
  timer: ReturnType<typeof setInterval> | null = null;
  stdin = {
    writable: true,
    on: (): void => {},
    write: (_b: Buffer, cb?: () => void): boolean => {
      this.writes++;
      cb?.();
      return true;
    },
  };
  kill(): boolean {
    this.killed = true;
    if (this.timer) clearInterval(this.timer);
    queueMicrotask(() => this.emit('exit', null, 'SIGKILL'));
    return true;
  }
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('pipProbeArgs', () => {
  it('generates both pictures, runs the real encoder and writes to the null output, with no address', () => {
    const p = pipProbeArgs();
    for (const a of [p.main, p.small]) {
      expect(a).toContain('lavfi');
      expect(a).toContain('rawvideo');
      expect(a.at(-1)).toBe('pipe:1');
    }
    expect(p.encoder).toContain('h264_qsv');
    expect(p.encoder).toContain('pipe:0');
    expect(p.encoder.slice(-3)).toEqual(['-f', 'null', '-']);
    for (const a of [...p.main, ...p.small, ...p.encoder]) {
      expect(a).not.toContain('://');
      expect(a).not.toMatch(/\d+\.\d+\.\d+\.\d+/);
    }
  });
  it('both pictures are generated at the main size (the frame clock makes the small one itself)', () => {
    const p = pipProbeArgs({ w: 1280, h: 720 });
    expect(p.main.join(' ')).toContain('size=1280x720');
    expect(p.small.join(' ')).toContain('size=1280x720');
    expect(p.small.join(' ')).not.toContain('size=332x186');
  });
});

describe('probePip', () => {
  it('android answers reason android without spawning', async () => {
    const run = vi.fn(async () => true);
    expect(await probePip('ffmpeg', 'android', run)).toEqual({ ok: false, reason: 'android' });
    expect(run).not.toHaveBeenCalled();
  });
  it('a failing run answers reason encoder', async () => {
    expect(await probePip('ffmpeg', 'win32', async () => false)).toEqual({ ok: false, reason: 'encoder' });
  });
  it('a run that throws answers reason encoder', async () => {
    expect(
      await probePip('ffmpeg', 'win32', async () => {
        throw new Error('spawn ENOENT');
      }),
    ).toEqual({ ok: false, reason: 'encoder' });
  });
  it('a passing run answers ok', async () => {
    const run = vi.fn(async () => true);
    expect(await probePip('C:/tools/ffmpeg.exe', 'win32', run)).toEqual({ ok: true });
    expect(run).toHaveBeenCalledWith('C:/tools/ffmpeg.exe');
  });
});

describe('runPipChain (the real chain with fake processes)', () => {
  function chain(onSpawn: (f: Fake, args: string[]) => void) {
    const kids: Fake[] = [];
    const spawn: PumpSpawn = (_cmd, args) => {
      const f = new Fake();
      kids.push(f);
      onSpawn(f, args);
      return f as unknown as PumpChild;
    };
    return { kids, spawn };
  }
  const feeds = (f: Fake, args: string[]): void => {
    const m = /size=(\d+)x(\d+)/.exec(args.join(' '))!;
    const frame = Buffer.alloc(nv12Size(Number(m[1]), Number(m[2])), 128);
    f.timer = setInterval(() => f.stdout.emit('data', frame), 40);
  };

  it('two generated pictures, the frame clock and the encoder run for the trial time, then everything is ended', async () => {
    const c = chain((f, args) => {
      if (!args.includes('pipe:0')) feeds(f, args);
    });
    const p = runPipChain('ffmpeg', { spawn: c.spawn, durationMs: 2500 });
    await vi.advanceTimersByTimeAsync(3500);
    expect(await p).toBe(true);
    expect(c.kids).toHaveLength(3);
    const enc = c.kids.find((k) => k.writes > 0)!;
    expect(enc.writes).toBeGreaterThanOrEqual(40);
    expect(c.kids.every((k) => k.killed)).toBe(true);
  });

  it('an encoder that ends fails the trial', async () => {
    const c = chain((f, args) => {
      if (args.includes('pipe:0')) queueMicrotask(() => f.emit('exit', 1, null));
      else feeds(f, args);
    });
    const p = runPipChain('ffmpeg', { spawn: c.spawn, durationMs: 2500 });
    await vi.advanceTimersByTimeAsync(3500);
    expect(await p).toBe(false);
    // the encoders ended by themselves; the feeders were killed
    expect(c.kids.filter((k) => k.timer !== null && !k.killed)).toHaveLength(0);
  });

  it('feeders that deliver nothing fail the trial', async () => {
    const c = chain(() => {});
    const p = runPipChain('ffmpeg', { spawn: c.spawn, durationMs: 2500 });
    await vi.advanceTimersByTimeAsync(9000);
    expect(await p).toBe(false);
  });

  it('a slow start (feeders deliver only after 2.5 s) still passes: frames are counted from when the encoder started', async () => {
    const c = chain((f, args) => {
      if (!args.includes('pipe:0')) setTimeout(() => feeds(f, args), 2500);
    });
    const p = runPipChain('ffmpeg', { spawn: c.spawn, durationMs: 2500 });
    await vi.advanceTimersByTimeAsync(9000);
    expect(await p).toBe(true);
    expect(c.kids.every((k) => k.killed)).toBe(true);
  });

  it('one encoder restart inside the warm-up is accepted', async () => {
    let encoders = 0;
    const c = chain((f, args) => {
      if (args.includes('pipe:0')) {
        if (++encoders === 1) queueMicrotask(() => f.emit('exit', 1, null));
      } else feeds(f, args);
    });
    const p = runPipChain('ffmpeg', { spawn: c.spawn, durationMs: 2500 });
    await vi.advanceTimersByTimeAsync(9000);
    expect(await p).toBe(true);
    expect(encoders).toBe(2);
  });

  it('an encoder that keeps ending fails fast, well inside the bound', async () => {
    const c = chain((f, args) => {
      if (args.includes('pipe:0')) queueMicrotask(() => f.emit('exit', 1, null));
      else feeds(f, args);
    });
    let done = false;
    const p = runPipChain('ffmpeg', { spawn: c.spawn, durationMs: 2500 }).then((r) => ((done = true), r));
    await vi.advanceTimersByTimeAsync(6000);
    expect(done).toBe(true);
    expect(await p).toBe(false);
  });

  it('an encoder that ends after it had started fails the trial', async () => {
    const c = chain((f, args) => {
      if (args.includes('pipe:0')) setTimeout(() => f.emit('exit', 1, null), 1500);
      else feeds(f, args);
    });
    const p = runPipChain('ffmpeg', { spawn: c.spawn, durationMs: 2500 });
    await vi.advanceTimersByTimeAsync(9000);
    expect(await p).toBe(false);
  });

  it('the abort signal ends the trial at once with false, also during the warm-up', async () => {
    const ac = new AbortController();
    const c = chain(() => {});
    const p = runPipChain('ffmpeg', { spawn: c.spawn, durationMs: 2500, signal: ac.signal });
    await vi.advanceTimersByTimeAsync(500);
    ac.abort();
    await vi.advanceTimersByTimeAsync(100);
    expect(await p).toBe(false);
    expect(c.kids.every((k) => k.killed)).toBe(true);
  });

  it('a spawn that throws fails the trial', async () => {
    const p = runPipChain('ffmpeg', {
      spawn: () => {
        throw new Error('ENOENT');
      },
      durationMs: 2500,
    });
    await vi.advanceTimersByTimeAsync(100);
    expect(await p).toBe(false);
  });
});
