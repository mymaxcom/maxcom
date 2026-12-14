import { mkdtempSync, rmSync } from 'node:fs';
import type { IncomingMessage } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createChangeBus } from '../src/events.ts';
import { createFollowCache } from '../src/follow/cache.ts';
import { createMirror } from '../src/follow/mirror.ts';
import type { Mirror } from '../src/follow/mirror.ts';
import type { FollowRecord, FollowStore } from '../src/follow/store.ts';

const A1 = 'https://10.168.50.10:8443';
const rec: FollowRecord = {
  v: 1, linkId: 'a'.repeat(32), masterBoxId: 'b'.repeat(16), masterKeyFp: 'c'.repeat(16),
  masterPub: { kty: 'EC', crv: 'P-256', x: 'x'.repeat(43), y: 'y'.repeat(43) },
  masterCa: 'ab'.repeat(32), masterName: 'Surau', addresses: [A1], token: 'T'.repeat(40),
  deviceId: 'dev', linkedAt: '2026-11-20T10:00:00.000Z', hadStore: false,
};
const follow: FollowStore = { read: () => rec, present: () => true, write: () => undefined, setAddresses: () => undefined, clear: () => undefined };

const res = (status: number, body: unknown): IncomingMessage => {
  const buf = Buffer.from(JSON.stringify(body));
  return Object.assign(Readable.from([buf]), { statusCode: status, headers: { 'content-type': 'application/json', 'content-length': String(buf.length) } }) as unknown as IncomingMessage;
};

let dir = '';
let mirror: Mirror | null = null;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'follow-resume-')); });
afterEach(async () => { await mirror?.stop(); rmSync(dir, { recursive: true, force: true }); });

describe('H8: a follower whose copy failed keeps following', () => {
  it('resume() brings the mirror loop back after an accepted order was not carried out', async () => {
    let orderAsks = 0;
    const client = {
      async request() { return res(401, { errors: ['sign in'] }); },
      async json() { orderAsks++; return { status: 200, json: { order: 'standalone' } }; },
    };
    mirror = createMirror({
      follow, client, cache: createFollowCache({ dir, freeBytes: () => 10 ** 12 }), bus: createChangeBus(), boxId: 'd'.repeat(16),
      now: () => new Date(), sleep: (ms, signal) => new Promise<void>((r) => { signal?.addEventListener('abort', () => r(), { once: true }); void ms; setTimeout(r, 5); }),
      random: () => 0.5, log: () => undefined, onOrder: () => (orderAsks === 1),
    });
    mirror.start();
    await vi.waitFor(() => expect(mirror!.state().removed).toBe(true));
    expect(orderAsks).toBe(1);
    mirror.resume();
    await vi.waitFor(() => expect(orderAsks).toBeGreaterThan(1));
    expect(mirror.state().removed).toBe(false);
  });
});

describe('H8: resume() is safe', () => {
  const build = () => {
    let asks = 0;
    const client = { async request() { return res(401, {}); }, async json() { asks++; return { status: 200, json: { order: 'standalone' } }; } };
    const m = createMirror({
      follow, client, cache: createFollowCache({ dir, freeBytes: () => 10 ** 12 }), bus: createChangeBus(), boxId: 'd'.repeat(16),
      now: () => new Date(), sleep: (_ms, signal) => new Promise<void>((r) => { signal?.addEventListener('abort', () => r(), { once: true }); setTimeout(r, 5); }),
      random: () => 0.5, log: () => undefined, onOrder: () => asks === 1,
    });
    return { m, asks: () => asks };
  };
  it('does not start again when stop() came in between', async () => {
    const b = build(); mirror = b.m;
    mirror.start();
    await vi.waitFor(() => expect(mirror!.state().removed).toBe(true));
    mirror.resume();
    await mirror.stop();
    await new Promise((r) => setTimeout(r, 60));
    expect(mirror.state().removed).toBe(true);
    expect(b.asks()).toBe(1);
  });
  it('two resume() calls start one loop', async () => {
    const b = build(); mirror = b.m;
    mirror.start();
    await vi.waitFor(() => expect(mirror!.state().removed).toBe(true));
    mirror.resume(); mirror.resume();
    await vi.waitFor(() => expect(b.asks()).toBeGreaterThan(1));
    await mirror.stop();
    const n = b.asks();
    await new Promise((r) => setTimeout(r, 40));
    expect(b.asks()).toBe(n);
  });
});
