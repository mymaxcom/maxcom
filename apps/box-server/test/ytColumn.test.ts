// The still column of the YouTube picture: the hidden Edge that draws it and the one-use code of its page.
import { EventEmitter } from 'node:events';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import Fastify from 'fastify';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { classifyRequest } from '../src/auth/authz.ts';
import { clearYtColumns, ytColumnDir, YtColumn, findEdge } from '../src/live/ytColumn.ts';
import type { YtColumnOptions } from '../src/live/ytColumn.ts';
import { YtPageCodes, registerYtColumnRoute } from '../src/live/ytPage.ts';

const NV12 = 320 * 540 * 1.5;
const PAGE = 'http://127.0.0.1:8787/?view=yt-column';

interface Call { cmd: string; args: string[]; opts: Record<string, unknown>; child: EventEmitter & { pid: number; kill: () => boolean } }

let dir: string;
let calls: Call[];
let ready: string[];
let logs: string[];
let codes: YtPageCodes;
/** What the fakes do: Edge's exit code (null = hangs), whether the page asked for its data, what ffmpeg writes. */
let edge: { code: number | null; asks: boolean };
let frame: Buffer;

function goodFrame(): Buffer {
  const b = Buffer.alloc(NV12, 128);
  b[0] = 16;
  return b;
}

const fakeSpawn = ((cmd: string, args: string[], opts: Record<string, unknown>) => {
  const child = Object.assign(new EventEmitter(), { pid: 4000 + calls.length, kill: () => true });
  calls.push({ cmd, args, opts, child });
  if (cmd === 'msedge.exe') {
    const shot = args.find((a) => a.startsWith('--screenshot='))!.slice('--screenshot='.length);
    const code = new URL(args.at(-1)!).hash.slice('#code='.length);
    if (edge.code !== null) {
      setTimeout(() => {
        if (edge.asks) codes.take(code);
        writeFileSync(shot, 'png');
        child.emit('close', edge.code);
      }, 100);
    }
  } else if (cmd === 'ffmpeg.exe') {
    setTimeout(() => {
      writeFileSync(args.at(-1)!, frame);
      child.emit('close', 0);
    }, 50);
  }
  return child;
}) as unknown as NonNullable<YtColumnOptions['spawn']>;

function make(o: Partial<YtColumnOptions> = {}): YtColumn {
  return new YtColumn({
    edgePath: 'msedge.exe', ffmpegPath: 'ffmpeg.exe', pageUrl: PAGE, dir, codes,
    onReady: (f) => ready.push(f), spawn: fakeSpawn, log: (l) => logs.push(l), ...o,
  });
}
const run = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const edges = () => calls.filter((c) => c.cmd === 'msedge.exe');

beforeEach(() => {
  vi.useFakeTimers();
  dir = mkdtempSync(join(tmpdir(), 'ytcol-'));
  calls = [];
  ready = [];
  logs = [];
  codes = new YtPageCodes();
  edge = { code: 0, asks: true };
  frame = goodFrame();
});
afterEach(() => {
  vi.useRealTimers();
  rmSync(dir, { recursive: true, force: true });
});

describe('YtColumn', () => {
  it('draws with a hidden Edge: own profile, only the loopback page, no login', async () => {
    process.env.SURAU_KIOSK_TOKEN = 'f'.repeat(64);
    try {
      make().update('a');
      await run(200);
    } finally {
      delete process.env.SURAU_KIOSK_TOKEN;
    }
    const { args, opts } = edges()[0]!;
    expect(args).toContain('--headless=new');
    expect(args).toContain('--window-size=480,810');
    expect(args).toContain(`--user-data-dir=${join(dir, 'profile')}`);
    expect(args.filter((a) => a.includes('://'))).toEqual([expect.stringMatching(/^http:\/\/127\.0\.0\.1:8787\/\?view=yt-column#code=[0-9a-f]{64}$/)]);
    expect(args.join(' ')).not.toMatch(/token|password|cookie|@/i);
    expect(JSON.stringify(opts)).not.toContain('f'.repeat(64));
    expect(ready).toEqual([join(dir, 'column.nv12')]);
    const ff = calls.find((c) => c.cmd === 'ffmpeg.exe')!;
    expect(ff.args.join(' ')).toContain('crop=480:810:0:0,scale=320:540,format=nv12');
  });

  it('refuses a page that is not on 127.0.0.1', async () => {
    for (const pageUrl of ['http://localhost:8787/', 'https://127.0.0.1/', 'http://user:pw@127.0.0.1:8787/', 'http://127.0.0.1.evil.example/', 'nonsense']) {
      make({ pageUrl }).update('a');
    }
    await run(200);
    expect(calls).toEqual([]);
  });

  it('kills Edge and its children after 15 s', async () => {
    edge.code = null;
    make().update('a');
    await run(14_900);
    expect(calls).toHaveLength(1);
    await run(200);
    expect(calls[1]).toMatchObject({ cmd: 'taskkill', args: ['/PID', '4000', '/T', '/F'] });
    calls[0]!.child.emit('close', 1);
    await run(10);
    expect(ready).toEqual([]);
    expect(logs).toHaveLength(1);
  });

  it('one draw at a time, at most one per 5 s, the newest key wins, the same key draws nothing', async () => {
    const col = make();
    col.update('a');
    col.update('b');
    col.update('c');
    await run(10);
    expect(edges()).toHaveLength(1);
    await run(4000);
    expect(edges()).toHaveLength(1);
    await run(2000);
    expect(edges()).toHaveLength(2);
    expect(ready).toHaveLength(2);
    col.update('c');
    await run(20_000);
    expect(edges()).toHaveLength(2);
    col.update('d');
    await run(200);
    expect(edges()).toHaveLength(3);
  });

  it('a key that changes back while waiting draws nothing', async () => {
    const col = make();
    col.update('a');
    await run(200);
    col.update('b');
    col.update('a');
    await run(20_000);
    expect(edges()).toHaveLength(1);
  });

  it.each([
    ['Edge missing', () => {}, { edgePath: null }],
    ['non-zero exit', () => { edge.code = 1; }, {}],
    ['page never asked for its words', () => { edge.asks = false; }, {}],
    ['short frame', () => { frame = Buffer.alloc(100); }, {}],
    ['blank page', () => { frame = Buffer.alloc(NV12, 128); }, {}],
  ] as const)('%s: onReady is not called and the log says it once', async (_n, set, o) => {
    set();
    const col = make(o);
    col.update('a');
    await run(6000);
    col.update('b');
    await run(6000);
    expect(ready).toEqual([]);
    expect(logs).toHaveLength(1);
  });

  it('a draw that fails is tried again twice, 30 s apart, for the same words; new words start afresh', async () => {
    const col = make();
    edge.code = 1;
    col.update('a');
    await run(200);
    col.update('a');
    await run(29_000);
    expect(edges()).toHaveLength(1);
    await run(1500);
    expect(edges()).toHaveLength(2);
    await run(30_500);
    expect(edges()).toHaveLength(3);
    await run(120_000);
    col.update('a');
    await run(120_000);
    expect(edges()).toHaveLength(3);
    // other words do not wait for the 30 s, and have their own two tries
    col.update('b');
    await run(200);
    expect(edges()).toHaveLength(4);
    col.update('c');
    await run(5100);
    expect(edges()).toHaveLength(5);
    edge.code = 0;
    await run(31_000);
    expect(edges()).toHaveLength(6);
    expect(ready).toHaveLength(1);
    await run(120_000);
    expect(edges()).toHaveLength(6);
    expect(logs).toHaveLength(1);
  });

  it('stop() while a try waits: nothing is drawn any more', async () => {
    const col = make();
    edge.code = 1;
    col.update('a');
    await run(200);
    await col.stop();
    await run(120_000);
    expect(edges()).toHaveLength(1);
  });

  it('finds Edge in the two program folders of Windows, else null', () => {
    const env = { 'ProgramFiles(x86)': 'C:\\PF86', ProgramFiles: 'C:\\PF' };
    const p86 = 'C:\\PF86\\Microsoft\\Edge\\Application\\msedge.exe';
    const p64 = 'C:\\PF\\Microsoft\\Edge\\Application\\msedge.exe';
    expect(findEdge('win32', env, () => true)).toBe(p86);
    expect(findEdge('win32', env, (f) => f === p64)).toBe(p64);
    expect(findEdge('win32', env, () => false)).toBeNull();
    expect(findEdge('win32', {}, () => true)).toBeNull();
    for (const p of ['android', 'linux'] as const) expect(findEdge(p, env, () => true)).toBeNull();
  });

  it('each live has a folder of its own: a late end of one leaves the picture of the next; a start clears what is left', async () => {
    const [first, second] = [make({ dir: ytColumnDir(dir) }), make({ dir: ytColumnDir(dir) })];
    first.update('a');
    await run(200);
    second.update('b');
    await run(200);
    expect(ready).toHaveLength(2);
    await first.stop();
    expect(existsSync(ready[0]!)).toBe(false);
    expect(existsSync(ready[1]!)).toBe(true);
    clearYtColumns(dir);
    expect(existsSync(join(dir, 'live', 'yt-column'))).toBe(false);
    expect(existsSync(dir)).toBe(true);
  });

  it('stop() kills a running draw and removes the profile and files', async () => {
    const col = make();
    col.update('a');
    await run(200);
    edge.code = null;
    await run(5000);
    col.update('b');
    await run(10);
    const stopping = col.stop();
    expect(calls.at(-1)!.cmd).toBe('taskkill');
    edges()[1]!.child.emit('close', 1);
    await stopping;
    expect(existsSync(join(dir, 'column.nv12'))).toBe(false);
    expect(existsSync(join(dir, 'column.png'))).toBe(false);
    expect(existsSync(join(dir, 'profile'))).toBe(false);
    col.update('c');
    await run(20_000);
    expect(edges()).toHaveLength(2);
    expect(logs).toEqual([]);
  });
});

describe('the column page code', () => {
  it('is good once, for 60 s', () => {
    let at = 1000;
    const c = new YtPageCodes(() => at);
    const code = c.issue();
    expect(c.taken(code)).toBe(false);
    expect(c.take(code)).toBe(true);
    expect(c.taken(code)).toBe(true);
    expect(c.take(code)).toBe(false);
    const late = c.issue();
    at += 60_001;
    expect(c.take(late)).toBe(false);
    expect(c.take(undefined)).toBe(false);
    expect(c.take('nope')).toBe(false);
  });

  it('the route answers only a loopback request with a good code', async () => {
    const app = Fastify();
    const c = new YtPageCodes();
    registerYtColumnRoute(app, { codes: c, data: () => ({ settings: { a: 1 }, logo: null, kuliah: null }) });
    const get = (headers: Record<string, string>, remoteAddress = '127.0.0.1') =>
      app.inject({ method: 'GET', url: '/api/live/yt-column', headers, remoteAddress });
    expect((await get({})).statusCode).toBe(404);
    const code = c.issue();
    expect((await get({ 'x-yt-code': code }, '10.168.1.9')).statusCode).toBe(404);
    expect((await get({ 'x-yt-code': code, 'x-forwarded-for': '1.2.3.4' })).statusCode).toBe(404);
    const ok = await get({ 'x-yt-code': code });
    expect(ok.statusCode).toBe(200);
    expect(ok.json()).toEqual({ settings: { a: 1 }, logo: null, kuliah: null });
    expect(ok.headers['cache-control']).toBe('no-store');
    expect((await get({ 'x-yt-code': code })).statusCode).toBe(404);
    expect((await app.inject({ method: 'POST', url: '/api/live/yt-column' })).statusCode).toBe(404);
    await app.close();
    expect(classifyRequest('GET', '/api/live/yt-column')).toEqual({ kind: 'rule', permission: 'public' });
    expect(classifyRequest('POST', '/api/live/yt-column')).toEqual({ kind: 'unlisted' });
  });
});
