import { test } from 'node:test';
import assert from 'node:assert';
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LIMITS, PROFILES, evaluateLimits, parseArgs, parseRequestsLog, percentile, summarise } from './load-live.mjs';

// Tests of the pure parts of the load-test harness (scripts/test/load-live.mjs). The full run starts a real Box, MediaMTX and
// ffmpeg and takes minutes, so it is opt in: MAXCOM_LOADTEST=1 runs a short idle smoke of the real thing.

const HERE = dirname(fileURLToPath(import.meta.url));

test('percentile is nearest rank and safe on empty input', () => {
  assert.strictEqual(percentile([], 95), null);
  assert.strictEqual(percentile([7], 99), 7);
  const xs = Array.from({ length: 100 }, (_, i) => i + 1);
  assert.strictEqual(percentile(xs, 50), 50);
  assert.strictEqual(percentile(xs, 95), 95);
  assert.strictEqual(percentile(xs, 99), 99);
  assert.strictEqual(percentile([5, 1, 3], 100), 5);
});

test('summarise gives count, percentiles, max, errors and timeouts', () => {
  const s = summarise({ ms: [10, 20, 30, 40], errors: 1, timeouts: 2 });
  assert.deepStrictEqual({ n: s.n, p50: s.p50, max: s.max, errors: s.errors, timeouts: s.timeouts }, { n: 4, p50: 20, max: 40, errors: 1, timeouts: 2 });
  assert.strictEqual(summarise({ ms: [], errors: 0, timeouts: 0 }).p95, null);
});

test('the request log is read line by line and a bad line is skipped', () => {
  const text = [
    '2026-12-10T01:00:00.000Z GET /api/live/status 200 3.5ms loop=1.2',
    '2026-12-10T01:00:01.000Z POST /api/live/stop 200 40ms loop=-',
    'garbage',
    '2026-12-10T01:00:02.000Z GET /api/live/status 200 5ms loop=250.5',
  ].join('\n');
  const rows = parseRequestsLog(text, '2026-12-10T01:00:00.500Z');
  assert.strictEqual(rows.length, 2);
  assert.deepStrictEqual(rows.map((r) => r.route), ['POST /api/live/stop', 'GET /api/live/status']);
  assert.strictEqual(rows[1].loop, 250.5);
  assert.strictEqual(rows[0].loop, null);
});

test('the limits are fixed in the script and judged as the investigation states them', () => {
  assert.deepStrictEqual(LIMITS, { statusP95: 100, statusP99: 300, stopP99: 1000, healthP95: 300, loopMax: 200, reopenApi: 3000, timeouts: 0 });
  const good = evaluateLimits(LIMITS, { statusP95: 20, statusP99: 50, stopP99: 400, healthP95: 80, loopMax: 40, reopenApiMax: 900, timeouts: 0 });
  assert.ok(good.every((l) => l.verdict === 'PASS'), JSON.stringify(good));
  const bad = evaluateLimits(LIMITS, { statusP95: 100, statusP99: 301, stopP99: null, healthP95: 299, loopMax: 200, reopenApiMax: 3000, timeouts: 1 });
  const by = Object.fromEntries(bad.map((l) => [l.id, l.verdict]));
  assert.deepStrictEqual(by, { statusP95: 'FAIL', statusP99: 'FAIL', stopP99: 'N/A', healthP95: 'PASS', loopMax: 'FAIL', reopenApi: 'FAIL', timeouts: 'FAIL' });
});

test('profiles are the ones the investigation names, and the arguments are read', () => {
  assert.deepStrictEqual(PROFILES, { surau: { tvs: 2, phones: 3 }, medium: { tvs: 4, phones: 8 }, large: { tvs: 8, phones: 16 } });
  const a = parseArgs(['--profile', 'medium', '--minutes', '2', '--idle', '--cpu-limit', '30']);
  assert.deepStrictEqual({ profile: a.profile, minutes: a.minutes, idle: a.idle, cpuLimit: a.cpuLimit }, { profile: 'medium', minutes: 2, idle: true, cpuLimit: 30 });
  assert.throws(() => parseArgs(['--profile', 'huge']), /profile/);
  assert.throws(() => parseArgs(['--minutes', '0']), /minutes/);
  assert.throws(() => parseArgs(['--nonsense']), /nonsense/);
});

test('opt in: a short real idle run against a real Box passes its own checks', { skip: process.env.MAXCOM_LOADTEST !== '1', timeout: 300_000 }, () => {
  const r = spawnSync(process.execPath, [join(HERE, 'load-live.mjs'), '--profile', 'surau', '--minutes', '0.5', '--idle'], { encoding: 'utf8', timeout: 280_000 });
  assert.ok(r.stdout.includes('Client side') && r.stdout.includes('Server side'), r.stdout + r.stderr);
  assert.strictEqual(r.status === 0 || r.status === 1, true, `exit ${r.status}: ${r.stderr}`);
});
