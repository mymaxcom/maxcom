import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import Fastify from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { RequestTimingLog, registerRequestTiming, requestLogPath } from '../src/requestTiming.ts';

const dirs: string[] = [];
function dataDir(): string {
  const d = mkdtempSync(join(tmpdir(), 'req-timing-'));
  dirs.push(d);
  return d;
}
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

const SECRET = 'tok_ABCDEF0123456789';
const CAMERA = 'rtsp://admin:pw@10.168.1.64:554/stream1';

async function appWithLog(dir: string, o: { maxBytes?: number } = {}) {
  const log = new RequestTimingLog({ dataDir: dir, loopDelay: { p99Ms: () => 7.5 }, flushMs: 60_000, ...o });
  const app = Fastify();
  registerRequestTiming(app, log);
  app.get('/api/things/:id', async () => ({ ok: true }));
  app.post('/api/live/camera', async (request) => ({ got: (request.body as { url?: string }).url?.length ?? 0 }));
  app.get('/api/fail', async (_r, reply) => reply.code(503).send({ code: 'x' }));
  await app.ready();
  return { app, log };
}

describe('the per-request timing log', () => {
  it('writes method, route pattern, status, milliseconds and the event-loop delay; nothing of the request itself', async () => {
    const dir = dataDir();
    const { app, log } = await appWithLog(dir);
    await app.inject({ method: 'GET', url: `/api/things/${SECRET}?token=${SECRET}&cam=${encodeURIComponent(CAMERA)}`, headers: { authorization: `Bearer ${SECRET}`, cookie: `s=${SECRET}` } });
    await app.inject({ method: 'POST', url: '/api/live/camera', payload: { url: CAMERA, password: SECRET } });
    await app.inject({ method: 'GET', url: '/api/fail' });
    await app.inject({ method: 'GET', url: `/nowhere/${SECRET}` });
    await app.close();
    await log.close();
    const text = readFileSync(requestLogPath(dir), 'utf8');
    const lines = text.trim().split('\n');
    expect(lines.length).toBe(4);
    expect(lines[0]).toMatch(/^\d{4}-\d\d-\d\dT[\d:.]+Z GET \/api\/things\/:id 200 \d+(\.\d)?ms loop=7\.5$/);
    expect(lines[1]).toMatch(/ POST \/api\/live\/camera 200 /);
    expect(lines[2]).toMatch(/ GET \/api\/fail 503 /);
    // a path no route matched is written as "-", never the path that was asked
    expect(lines[3]).toMatch(/ GET - 404 /);
    expect(text).not.toContain(SECRET);
    expect(text).not.toContain('rtsp');
    expect(text).not.toContain('192.168');
    expect(text).not.toContain('token');
    expect(text).not.toContain('Bearer');
    expect(text).not.toContain('?');
  });

  it('is buffered: nothing is written on the request path, the lines come with the flush', async () => {
    const dir = dataDir();
    const { app, log } = await appWithLog(dir);
    await app.inject({ method: 'GET', url: '/api/things/1' });
    expect(existsSync(requestLogPath(dir))).toBe(false);
    log.flush();
    await log.idle();
    expect(readFileSync(requestLogPath(dir), 'utf8')).toContain('/api/things/:id');
    await app.close();
    await log.close();
  });

  it('rolls over at its size cap (one older file kept)', async () => {
    const dir = dataDir();
    mkdirSync(join(dir, 'logs'), { recursive: true });
    writeFileSync(requestLogPath(dir), 'x'.repeat(900) + '\n');
    const { app, log } = await appWithLog(dir, { maxBytes: 1000 });
    for (let i = 0; i < 5; i++) await app.inject({ method: 'GET', url: `/api/things/${i}` });
    await app.close();
    await log.close();
    expect(readFileSync(`${requestLogPath(dir)}.1`, 'utf8')).toMatch(/^x+/);
    expect(readFileSync(requestLogPath(dir), 'utf8').trim().split('\n').length).toBe(5);
  });

  it('keeps a bounded buffer: a flood between flushes drops lines (counted) instead of growing', async () => {
    const dir = dataDir();
    const log = new RequestTimingLog({ dataDir: dir, loopDelay: { p99Ms: () => null }, flushMs: 60_000, maxBuffered: 10 });
    for (let i = 0; i < 25; i++) log.record('GET', '/api/x', 200, 1);
    expect(log.dropped).toBe(15);
    await log.close();
    const text = readFileSync(requestLogPath(dir), 'utf8');
    expect(text.trim().split('\n').length).toBe(10);
    expect(text).toContain('loop=-');
  });

  it('a log that cannot write never throws into a request', async () => {
    const dir = dataDir();
    // a file where the logs folder should be
    writeFileSync(join(dir, 'logs'), 'x');
    const { app, log } = await appWithLog(dir);
    const r = await app.inject({ method: 'GET', url: '/api/things/1' });
    expect(r.statusCode).toBe(200);
    log.flush();
    await log.idle();
    await app.close();
    await log.close();
  });

  it('only the fixed shape gets in: an odd method or route is cleaned', () => {
    const dir = dataDir();
    const log = new RequestTimingLog({ dataDir: dir, loopDelay: { p99Ms: () => 1 }, flushMs: 60_000 });
    log.record('GET\nX', '/a b\n/c', 200, 1.234);
    log.flush();
    return log.close().then(() => {
      const t = readFileSync(requestLogPath(dir), 'utf8');
      expect(t.trim().split('\n').length).toBe(1);
      expect(t).toMatch(/ GET_X \/a_b_\/c 200 1\.2ms loop=1$/m);
    });
  });
});
