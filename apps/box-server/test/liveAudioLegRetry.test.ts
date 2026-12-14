import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { LiveStartRequest } from '@surau/core';
import { LiveSessions } from '../src/live/sessions.ts';
import { putFeature } from '../src/settingsStore.ts';
import { startLiveHarness } from './support/liveHarness.ts';
import type { LiveHarness } from './support/liveHarness.ts';

vi.setConfig({ testTimeout: 40_000 });

const harnesses: LiveHarness[] = [];
const dirs: string[] = [];
afterEach(async () => {
  for (const h of harnesses.splice(0)) await h.close();
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

async function until(cond: () => boolean, ms = 25_000): Promise<void> {
  const end = Date.now() + ms;
  while (!cond()) {
    if (Date.now() > end) throw new Error('timeout waiting for condition');
    await new Promise((r) => setTimeout(r, 10));
  }
}

const STUB = `
const fs = require('node:fs');
const path = require('node:path');
const dir = __dirname;
fs.appendFileSync(path.join(dir, 'argv.log'), JSON.stringify(process.argv.slice(2)) + '\\n');
let mode = { mode: 'run' };
try { mode = JSON.parse(fs.readFileSync(path.join(dir, 'mode.json'), 'utf8')); } catch {}
if (mode.mode === 'die') { process.stderr.write('input failed\\n'); process.exit(1); }
const tick = () => process.stdout.write('bitrate=900.0kbits/s\\nspeed=1.00x\\ndrop_frames=0\\nprogress=continue\\n');
tick();
setInterval(tick, 30);
process.on('SIGTERM', () => process.exit(0));
`;

async function rig() {
  const dir = mkdtempSync(join(tmpdir(), 'surau-v3-'));
  dirs.push(dir);
  writeFileSync(join(dir, 'stub-ffmpeg.cjs'), STUB);
  writeFileSync(join(dir, 'mode.json'), JSON.stringify({ mode: 'die' }));
  const h = await startLiveHarness({ live: { monitorMs: 20 } });
  harnesses.push(h);
  putFeature(h.app.surau.db, 'liveOnKiosk', { audio: true }, 'test', undefined, 'sdm');
  const sessions = new LiveSessions({
    db: h.app.surau.db,
    now: h.clock.now,
    runtime: h.app.liveRuntime,
    onKiosk: () => undefined,
    dataDir: h.dataDir,
    monitorMs: 20,
    relayOptions: { ffmpegPath: process.execPath, argsPrefix: [join(dir, 'stub-ffmpeg.cjs')], pollMs: 10, backoffBaseMs: 5, backoffMaxMs: 20, killAfterMs: 500, maxFailures: 2 },
  });
  const req: LiveStartRequest = { kuliahId: h.kuliahId, source: 'android', outputs: { kiosk: true, youtube: false }, youtubeVia: 'device' };
  const runs = (): number => (existsSync(join(dir, 'argv.log')) ? readFileSync(join(dir, 'argv.log'), 'utf8').split('\n').filter((l) => l !== '').length : 0);
  return { h, sessions, req, runs, setMode: (m: 'run' | 'die') => writeFileSync(join(dir, 'mode.json'), JSON.stringify({ mode: m })) };
}

describe('V3: the TV sound leg comes back by itself', () => {
  it('warns while the leg is failed, retries on a timer with the picture up, and caps the retries', async () => {
    const a = await rig();
    a.h.fake.setReady(true, { sourceType: 'srtConn', sourceId: 'c1' });
    await a.sessions.start(a.req, 'user:t', 'dev1', '127.0.0.1');
    await until(() => a.runs() >= 2);
    await until(() => a.sessions.status().warnings?.includes('tv_sound_failed') === true);
    // before the wait is over no new leg is made
    await new Promise((r) => setTimeout(r, 150));
    const settled = a.runs();
    expect(a.sessions.kioskPath()).toBe('surau');
    // the picture never dropped; time passes, the sound is fixable: the leg is replaced and runs
    a.setMode('run');
    a.h.clock.t += 61_000;
    await until(() => a.sessions.kioskPath() === 'surau-kiosk');
    expect(a.runs()).toBeGreaterThan(settled);
    expect(a.sessions.status().warnings?.includes('tv_sound_failed')).toBe(false);
    await a.sessions.shutdown();
  });

  it('a leg that keeps failing is retried a bounded number of times, once per wait', async () => {
    const a = await rig();
    a.h.fake.setReady(true, { sourceType: 'srtConn', sourceId: 'c1' });
    await a.sessions.start(a.req, 'user:t', 'dev1', '127.0.0.1');
    await until(() => a.runs() >= 2);
    const used = (): number => (a.sessions as unknown as { session: { audioRetries: number } }).session.audioRetries;
    // one wait is made to pass at a time; the retries stop at the cap whatever time does
    for (let i = 0; i < 60 && used() < 10; i++) {
      a.h.clock.t += 61_000;
      await new Promise((r) => setTimeout(r, 300));
    }
    expect(used()).toBe(10);
    // wait until no run has started for a while
    let last = -1;
    while (last !== a.runs()) {
      last = a.runs();
      await new Promise((r) => setTimeout(r, 1000));
    }
    const settled = a.runs();
    // 1 first leg + at most 10 retries, each at most 2 runs
    expect(settled).toBeLessThanOrEqual(2 * 11);
    a.h.clock.t += 61_000;
    await new Promise((r) => setTimeout(r, 1000));
    expect(a.runs()).toBe(settled);
    await a.sessions.shutdown();
  });
});
