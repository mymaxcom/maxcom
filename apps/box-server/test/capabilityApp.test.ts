// 2026.12.1 Box capability in the app: the health field, the admin's routes, the report to the cloud and the timing log.
import { generateKeyPairSync } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import type { BoxFacts, TrialNumbers } from '@surau/core';
import { buildApp } from '../src/app.ts';
import { BOX_REPORT_HEADERS, FEATURES_HEADER } from '../src/sync/agent.ts';
import type { TrialRunner } from '../src/live/capabilityTrial.ts';
import { capabilityPath } from '../src/live/capabilityStore.ts';
import { requestLogPath } from '../src/requestTiming.ts';
import { LOCAL_SURAU_ID } from '../src/tenant.ts';
import { loginAs } from './authHelpers.ts';

const apps: FastifyInstance[] = [];
const dirs: string[] = [];
afterEach(async () => {
  for (const a of apps.splice(0)) await a.close();
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

const STRONG: BoxFacts = { platform: 'win32', logicalProcessors: 8, memoryBytes: 16 * 1024 ** 3, ffmpeg: true, libx264: true, hardwareEncoder: 'h264_qsv' };
const FP = { app: '2026.12.1', ffmpeg: '1-1', encoders: 'libx264,h264_qsv', cpu: 'c', memoryMb: 16384, graphics: null, trial: 3 };

function makeBox(runs: string[] = []): { app: FastifyInstance; dir: string } {
  const dir = mkdtempSync(join(tmpdir(), 'cap-app-'));
  dirs.push(dir);
  const runTrial: TrialRunner = async (_f, spec) => {
    runs.push(spec.kind);
    const n = spec.seconds * 25;
    return { outcome: 'done', encoder: spec.encoder, seconds: spec.seconds, framesIn: n, framesOut: n, longestGapMs: 40, loopDelayP99Ms: 8, healthWorstMs: 15, freeMemoryMinBytes: 2 ** 32, elapsedMs: 1 } satisfies TrialNumbers;
  };
  const app = buildApp(join(dir, 'surau.db'), { dataDir: dir, capability: { runTrial, ffmpegPath: () => 'C:/tools/ffmpeg/ffmpeg.exe', gather: async () => ({ facts: STRONG, fingerprint: FP }), startQuietMs: 0, tickMs: 3_600_000 } });
  apps.push(app);
  return { app, dir };
}

async function until(cond: () => boolean, ms = 3000): Promise<void> {
  const end = Date.now() + ms;
  while (!cond()) {
    if (Date.now() > end) throw new Error('timeout');
    await new Promise((r) => setTimeout(r, 10));
  }
}

describe('the capability in the health answer', () => {
  it('a signed-in caller gets the level, the reasons, the numbers; an anonymous one nothing', async () => {
    const { app } = makeBox();
    await app.ready();
    const admin = await loginAs(app, 'admin');
    await until(() => BOX_REPORT_HEADERS[FEATURES_HEADER]!.includes('boxLevel'));
    const h = (await app.inject({ method: 'GET', url: '/api/health', headers: admin.headers })).json();
    expect(h.capability).toMatchObject({ level: 'reencode', refused: [{ level: 'pip', reason: 'not_measured' }], measuredAt: null, limit: null, unreliable: false, numbers: null, facts: { processors: 8, memoryMb: 16384, hardwareEncoder: 'h264_qsv' } });
    const anon = (await app.inject({ method: 'GET', url: '/api/health' })).json();
    expect(anon).not.toHaveProperty('capability');
    // the level travels to the cloud with the features, as one letters-only word
    expect(BOX_REPORT_HEADERS[FEATURES_HEADER]).toMatch(/(^|,)boxLevelReencode(,|$)/);
    expect(BOX_REPORT_HEADERS[FEATURES_HEADER]).toMatch(/^[A-Za-z]{1,30}(?:,[A-Za-z]{1,30}){0,19}$/);
  });

  it('a box without live tools and without the test hook has no capability field (as before)', async () => {
    const app = buildApp(':memory:');
    apps.push(app);
    const admin = await loginAs(app, 'admin');
    const h = (await app.inject({ method: 'GET', url: '/api/health', headers: admin.headers })).json();
    expect(h).not.toHaveProperty('capability');
  });
});

describe('PUT /api/box/capability/limit', () => {
  it('the admin lowers the level and clears the limit; written to the change log; stored', async () => {
    const { app, dir } = makeBox();
    await app.ready();
    const admin = await loginAs(app, 'admin');
    await until(() => BOX_REPORT_HEADERS[FEATURES_HEADER]!.includes('boxLevel'));
    const r = await app.inject({ method: 'PUT', url: '/api/box/capability/limit', headers: admin.headers, payload: { limit: 'basic' } });
    expect(r.statusCode).toBe(200);
    expect(r.json().capability).toMatchObject({ level: 'basic', limit: 'basic', refused: [{ level: 'reencode', reason: 'limited_by_admin' }, { level: 'pip', reason: 'not_measured' }] });
    expect(JSON.parse(readFileSync(capabilityPath(dir), 'utf8')).adminLimit).toBe('basic');
    // the live status reads re-encode as not possible now
    expect(app.liveSessions.relayReencodeCapable()).toBe(false);
    const row = app.surau.db.prepare("SELECT actor, entity, before_json, after_json FROM change_log WHERE entity = 'box' ORDER BY id DESC LIMIT 1").get() as Record<string, string>;
    expect(row.actor).toBe(`user:${admin.userId}`);
    expect(JSON.parse(row.before_json!)).toEqual({ capabilityLimit: null });
    expect(JSON.parse(row.after_json!)).toEqual({ capabilityLimit: 'basic' });
    const back = await app.inject({ method: 'PUT', url: '/api/box/capability/limit', headers: admin.headers, payload: { limit: null } });
    expect(back.json().capability).toMatchObject({ level: 'reencode', limit: null });
  });

  it('refuses a bad body, refuses a person without settings:write, and is rate limited', async () => {
    const { app } = makeBox();
    await app.ready();
    const admin = await loginAs(app, 'admin');
    const ajk = await loginAs(app, 'ajk');
    await until(() => BOX_REPORT_HEADERS[FEATURES_HEADER]!.includes('boxLevel'));
    for (const payload of [{ limit: 'turbo' }, { limit: 'basic', x: 1 }, ['basic']]) {
      const r = await app.inject({ method: 'PUT', url: '/api/box/capability/limit', headers: admin.headers, payload });
      expect(r.statusCode).toBe(400);
    }
    expect((await app.inject({ method: 'PUT', url: '/api/box/capability/limit', headers: ajk.headers, payload: { limit: 'basic' } })).statusCode).toBe(403);
    expect((await app.inject({ method: 'PUT', url: '/api/box/capability/limit', payload: { limit: 'basic' }, remoteAddress: '10.168.1.77' })).statusCode).toBe(401);
    let last = 0;
    for (let i = 0; i < 21; i++) last = (await app.inject({ method: 'PUT', url: '/api/box/capability/limit', headers: admin.headers, payload: { limit: i % 2 === 0 ? 'basic' : null } })).statusCode;
    expect(last).toBe(429);
  });
});

describe('POST /api/box/capability/measure', () => {
  it('only the MAXCOM Administrator; the trial runs when the Box is idle; written to the change log; rate limited', async () => {
    const runs: string[] = [];
    const { app } = makeBox(runs);
    await app.ready();
    const admin = await loginAs(app, 'admin');
    const sa = await loginAs(app, ['superadmin', 'admin']);
    expect((await app.inject({ method: 'POST', url: '/api/box/capability/measure', headers: admin.headers })).statusCode).toBe(403);
    const r = await app.inject({ method: 'POST', url: '/api/box/capability/measure', headers: sa.headers });
    expect(r.statusCode).toBe(202);
    expect(r.json().capability.measuring).toBe('queued');
    await until(() => runs.length >= 2);
    expect(runs).toEqual(['reencode', 'pip']);
    await until(() => (app.liveSessions as unknown as { relayReencodeCapable(): boolean }) !== null && JSON.stringify(BOX_REPORT_HEADERS).includes('boxLevelPip'));
    const h = (await app.inject({ method: 'GET', url: '/api/health', headers: sa.headers })).json();
    expect(h.capability).toMatchObject({ level: 'pip', refused: [] });
    expect(h.capability.numbers.pip.framesOut).toBe(300);
    expect(h.capability.numbers.pip.encoder).toBe('libx264');
    const row = app.surau.db.prepare("SELECT after_json FROM change_log WHERE entity = 'box' ORDER BY id DESC LIMIT 1").get() as Record<string, string>;
    expect(JSON.parse(row.after_json!)).toEqual({ capability: 'measure' });
    expect((await app.inject({ method: 'POST', url: '/api/box/capability/measure', headers: sa.headers })).statusCode).toBe(202);
    expect((await app.inject({ method: 'POST', url: '/api/box/capability/measure', headers: sa.headers })).statusCode).toBe(202);
    expect((await app.inject({ method: 'POST', url: '/api/box/capability/measure', headers: sa.headers })).statusCode).toBe(429);
  });

  it('a box that measures nothing answers 404 to an allowed caller', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'cap-app-none-'));
    dirs.push(dir);
    const app = buildApp(join(dir, 'surau.db'), { dataDir: dir });
    apps.push(app);
    const sa = await loginAs(app, ['superadmin', 'admin']);
    const r = await app.inject({ method: 'POST', url: '/api/box/capability/measure', headers: sa.headers });
    expect(r.statusCode).toBe(404);
    expect(r.json().code).toBe('capability_unavailable');
    // "tiada" read as "not measured yet"; this Box cannot measure at all
    expect(r.json().errors).toEqual(['Ukuran keupayaan tidak tersedia pada Box ini']);
  });
});

describe('the cloud shows the level the surau box reported', () => {
  it('from the features word of the linked box; no numbers', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'cap-cloud-'));
    dirs.push(dir);
    const app = buildApp(join(dir, 'cloud.db'), { dataDir: dir, role: 'cloud', boxId: 'c'.repeat(16) });
    apps.push(app);
    const admin = await loginAs(app, 'admin');
    const before = (await app.inject({ method: 'GET', url: '/api/health', headers: admin.headers })).json();
    expect(before).not.toHaveProperty('capability');
    const { publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
    const jwk = publicKey.export({ format: 'jwk' });
    app.surau.db
      .prepare("INSERT INTO sites (surau_id, box_id, name, token_hash, linked_at, role, public_jwk, box_features) VALUES (?, ?, 'Box', 'h', '2026-12-01T00:00:00.000Z', 'primary', ?, ?)")
      .run(LOCAL_SURAU_ID, 'ab'.repeat(8), JSON.stringify({ kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y }), 'video,videoSources,boxLevelReencode');
    const h = (await app.inject({ method: 'GET', url: '/api/health', headers: admin.headers })).json();
    expect(h.capability).toEqual({ level: 'reencode', refused: [], measuredAt: null, limit: null, unreliable: false, measuring: null, numbers: null, facts: null, reported: true });
  });
});

describe('the timing log of a box', () => {
  it('a box with a data folder writes one line per request with the route pattern only', async () => {
    const { app, dir } = makeBox();
    await app.ready();
    await app.inject({ method: 'GET', url: '/api/health?secret=abc' });
    await app.inject({ method: 'GET', url: '/api/live/recordings/abcdef123456/file' });
    await app.close();
    apps.splice(apps.indexOf(app), 1);
    expect(existsSync(requestLogPath(dir))).toBe(true);
    const text = readFileSync(requestLogPath(dir), 'utf8');
    expect(text).toMatch(/ GET \/api\/health 200 /);
    expect(text).toMatch(/ GET \/api\/live\/recordings\/:liveId\/file 40[13] /);
    expect(text).not.toContain('abcdef123456');
    expect(text).not.toContain('secret');
  });
});
