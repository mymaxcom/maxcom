import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Relay } from '../src/live/relay.ts';

vi.setConfig({ testTimeout: 40_000 });

const KEY = 'abcd-efgh-ijkl-mnop-qrst';

/** A stand-in for ffmpeg: the hardware encoder dies on one bad frame (or for another reason, as mode.json says). */
const STUB = `
const fs = require('node:fs');
const path = require('node:path');
const dir = __dirname;
fs.appendFileSync(path.join(dir, 'argv.log'), JSON.stringify(process.argv.slice(2)) + '\\n');
let mode = 'encoder';
try { mode = fs.readFileSync(path.join(dir, 'mode.txt'), 'utf8').trim(); } catch {}
const qsv = process.argv.includes('h264_qsv');
if (qsv && mode === 'encoder') {
  process.stderr.write('[h264_qsv @ 0x1] Invalid FrameType:0.\\n');
  process.stderr.write('Error submitting video frame to the encoder\\n');
  process.exit(1);
}
if (qsv && mode === 'network') {
  process.stderr.write('[h264_qsv @ 0x1] Using the software fallback is not wanted\\n');
  process.stderr.write('[vost#0:0/h264_qsv @ 0x1] Error submitting a packet to the muxer: I/O error\\n');
  process.stderr.write('[vost#0:0/h264_qsv @ 0x1] Task finished with error code: -5 (I/O error)\\n');
  process.stderr.write('Connection to tcp://a.rtmps.youtube.com failed: Connection refused\\n');
  process.exit(1);
}
let sent = 1000;
const tick = () => process.stdout.write('bitrate=900.0kbits/s\\ntotal_size=' + (sent += 500) + '\\nspeed=1.00x\\ndrop_frames=0\\nprogress=continue\\n');
tick();
setInterval(tick, 30);
process.on('SIGTERM', () => process.exit(0));
`;

const dirs: string[] = [];
const relays: Relay[] = [];
afterEach(async () => {
  for (const r of relays.splice(0)) await r.stop();
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

async function until(cond: () => boolean, ms = 5000): Promise<void> {
  const end = Date.now() + ms;
  while (!cond()) {
    if (Date.now() > end) throw new Error('timeout waiting for condition');
    await new Promise((r) => setTimeout(r, 10));
  }
}

function rig(mode: 'encoder' | 'network') {
  const dir = mkdtempSync(join(tmpdir(), 'surau-o6-'));
  dirs.push(dir);
  mkdirSync(join(dir, 'data', 'live'), { recursive: true });
  const script = join(dir, 'stub-ffmpeg.cjs');
  writeFileSync(script, STUB);
  writeFileSync(join(dir, 'mode.txt'), mode);
  const api = { pathGet: async () => ({ ready: true }), authUserAdd: async () => undefined, authUserRemove: async () => undefined };
  const relay = new Relay({
    ffmpegPath: process.execPath,
    argsPrefix: [script],
    api,
    dataDir: join(dir, 'data'),
    sessionId: 'o6sess',
    pollMs: 10,
    readyTimeoutMs: 2000,
    // a long back-off: a restart that waits it would miss the checks below
    backoffBaseMs: 30_000,
    backoffMaxMs: 30_000,
    killAfterMs: 500,
  });
  relays.push(relay);
  const runs = (): string[][] => (existsSync(join(dir, 'argv.log')) ? readFileSync(join(dir, 'argv.log'), 'utf8').split('\n').filter((l) => l !== '').map((l) => JSON.parse(l) as string[]) : []);
  const encoderOf = (a: string[]): string => a[a.indexOf('-c:v') + 1]!;
  return { relay, runs, encoderOf, dir };
}

describe('O6: one bad frame of the hardware low encoder does not leave a broken stream', () => {
  it('a low run that died of an encoder error goes on at once with software x264', async () => {
    const r = rig('encoder');
    r.relay.start({ key: KEY, relayVideo: 'copy', maxBitrateKbps: 2500, lowEncoder: 'h264_qsv' });
    await until(() => r.relay.status().state === 'running');
    r.relay.setQuality('low');
    await until(() => r.runs().length >= 3);
    expect(r.encoderOf(r.runs()[1]!)).toBe('h264_qsv');
    expect(r.encoderOf(r.runs()[2]!)).toBe('libx264');
    await until(() => r.relay.status().state === 'running');
    expect(r.relay.status().quality).toBe('low');
  });

  it('a low run that died of something else (the network) keeps the hardware encoder', async () => {
    const r = rig('network');
    r.relay.start({ key: KEY, relayVideo: 'copy', maxBitrateKbps: 2500, lowEncoder: 'h264_qsv' });
    await until(() => r.relay.status().state === 'running');
    r.relay.setQuality('low');
    await until(() => r.runs().length >= 2);
    await new Promise((x) => setTimeout(x, 1500));
    expect(r.runs().map((a) => a[a.indexOf('-c:v') + 1]).join()).toBe('copy,h264_qsv');
    expect(r.runs().length).toBe(2);
    expect(r.relay.status().state).toBe('retrying');
  });
});
