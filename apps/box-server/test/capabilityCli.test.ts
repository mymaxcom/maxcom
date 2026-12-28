import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import type { BoxFacts, TrialNumbers } from '@surau/core';
import { runCapabilityCli } from '../src/cli/capability.ts';
import type { CapabilityCliDeps } from '../src/cli/capability.ts';
import { TrialAborted } from '../src/live/capabilityTrial.ts';
import type { TrialRunner } from '../src/live/capabilityTrial.ts';
import { readCapability } from '../src/live/capabilityStore.ts';

const CLI = join(import.meta.dirname, '../src/cli/capability.ts');
const dirs: string[] = [];
function dir(): string {
  const d = mkdtempSync(join(tmpdir(), 'cap-cli-'));
  dirs.push(d);
  return d;
}
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

const STRONG: BoxFacts = { platform: 'win32', logicalProcessors: 8, memoryBytes: 16 * 1024 ** 3, ffmpeg: true, libx264: true, hardwareEncoder: 'h264_qsv' };
const WEAK: BoxFacts = { platform: 'win32', logicalProcessors: 2, memoryBytes: 2 * 1024 ** 3, ffmpeg: true, libx264: true, hardwareEncoder: 'none' };
const FP = { app: '2026.12.1', ffmpeg: '1-1', encoders: 'libx264,h264_qsv', cpu: 'c', memoryMb: 1, graphics: null, trial: 3 };

const pass: TrialRunner = async (_f, spec) => {
  const n = spec.seconds * 25;
  return { outcome: 'done', encoder: spec.encoder, seconds: spec.seconds, framesIn: n, framesOut: n, longestGapMs: 50, loopDelayP99Ms: 10, healthWorstMs: null, freeMemoryMinBytes: 2 ** 31, elapsedMs: 1 } satisfies TrialNumbers;
};

function run(argv: string[], over: Partial<CapabilityCliDeps> = {}): Promise<{ code: number; out: string[] }> {
  const out: string[] = [];
  return runCapabilityCli(argv, { out: (l) => out.push(l), ffmpegPath: () => 'C:/x/ffmpeg.exe', gather: async () => ({ facts: STRONG, fingerprint: FP }), runTrial: pass, ...over }).then((code) => ({ code, out }));
}

describe('capability --measure / --show (the command the installer calls)', () => {
  it('measures, stores and prints the level, the reasons and the numbers; exit 0', async () => {
    const d = dir();
    const r = await run(['--measure', '--data', d]);
    expect(r.code).toBe(0);
    expect(r.out).toContain('level: pip');
    expect(r.out.some((l) => l.startsWith('reencode trial: done'))).toBe(true);
    expect(r.out.some((l) => l.startsWith('pip trial: done'))).toBe(true);
    expect(readCapability(d)?.level).toBe('pip');
    expect(readCapability(d)?.youtubePreset).toBe('superfast');
    const s = await run(['--show', '--data', d]);
    expect(s.code).toBe(0);
    expect(s.out).toContain('level: pip');
  });

  it('--show waits for the facts: a Box that was never measured still shows what its facts allow', async () => {
    const r = await run(['--show', '--data', dir()], { gather: async () => ({ facts: WEAK, fingerprint: FP }) });
    expect(r.code).toBe(0);
    expect(r.out).toContain('level: reencode');
  });

  it('a weak Box exits 0 exactly like a strong one', async () => {
    const r = await run(['--measure', '--data', dir()], { gather: async () => ({ facts: WEAK, fingerprint: FP }) });
    expect(r.code).toBe(0);
    expect(r.out).toContain('level: reencode');
    expect(r.out).toContain('refused: pip no_hardware_encoder');
  });

  it('a failing trial, a failing gather or a thrown error: exit 0, not measured', async () => {
    const boom: TrialRunner = async () => {
      throw new Error('x');
    };
    expect((await run(['--measure', '--data', dir()], { runTrial: boom })).code).toBe(0);
    const g = await run(['--measure', '--data', dir()], { gather: async () => { throw new Error('y'); } });
    expect(g.code).toBe(0);
    expect(g.out).toContain('level: not_measured');
  });

  it('the hard limit: a trial that never ends is killed and the command still answers 0 in time', async () => {
    let aborted = false;
    const hang: TrialRunner = (_f, _s, ctx) =>
      new Promise((_res, rej) => {
        ctx.signal.addEventListener('abort', () => { aborted = true; rej(new TrialAborted()); }, { once: true });
      });
    const t0 = Date.now();
    const r = await run(['--measure', '--data', dir()], { runTrial: hang, hardLimitMs: 200 });
    expect(r.code).toBe(0);
    expect(aborted).toBe(true);
    expect(Date.now() - t0).toBeLessThan(5_000);
    expect(r.out).toContain('trial: not_measured (time_limit)');
  });

  it('the total hard limit is 60 s at most', async () => {
    const { CLI_HARD_LIMIT_MS } = await import('../src/cli/capability.ts');
    expect(CLI_HARD_LIMIT_MS).toBeLessThanOrEqual(60_000);
  });

  it('wrong arguments: exit 2 with the usage', async () => {
    for (const argv of [[], ['--measure', '--show'], ['--bogus'], ['--measure', '--data'], ['show']]) {
      const r = await run(argv);
      expect(r.code, argv.join(' ')).toBe(2);
      expect(r.out.join('\n')).toContain('usage:');
    }
  });
});

/** Runs the real command line as a child with stdin closed: no prompt, no window, no wait for input. */
function child(args: string[], env: NodeJS.ProcessEnv = {}): Promise<{ code: number | null; stdout: string; ms: number }> {
  return new Promise((resolve) => {
    const t0 = Date.now();
    const c = spawn(process.execPath, [CLI, ...args], { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, TEMP: process.env.TEMP, TMP: process.env.TMP, ...env } });
    let stdout = '';
    c.stdout.on('data', (b: Buffer) => (stdout += b.toString()));
    c.on('close', (code) => resolve({ code, stdout, ms: Date.now() - t0 }));
  });
}

describe('the real command line (silent install rule)', () => {
  it('--measure with no ffmpeg installed answers at once with exit 0 and needs no input', { timeout: 60_000 }, async () => {
    const d = dir();
    const tools = join(d, 'tools');
    mkdirSync(tools);
    const r = await child(['--measure', '--data', join(d, 'data'), '--tools', tools]);
    expect(r.code).toBe(0);
    expect(r.stdout).toContain('level: basic');
    expect(r.stdout).toContain('refused: reencode no_ffmpeg');
    expect(r.ms).toBeLessThan(60_000);
  });

  it('--show with nothing stored: exit 0', { timeout: 60_000 }, async () => {
    const d = dir();
    const r = await child(['--show', '--data', d]);
    expect(r.code).toBe(0);
    // the facts are read first, so even a Box never measured shows what they allow
    expect(r.stdout).toMatch(/^level: /m);
    expect(r.stdout).toContain('measured: never');
  });

  it('a wrong argument: exit 2', { timeout: 60_000 }, async () => {
    const r = await child(['--nonsense']);
    expect(r.code).toBe(2);
  });
});
