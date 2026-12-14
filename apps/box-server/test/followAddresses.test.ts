import { mkdtempSync, rmSync } from 'node:fs';
import type { IncomingMessage } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PassThrough, Readable } from 'node:stream';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createChangeBus } from '../src/events.ts';
import { createFollowCache } from '../src/follow/cache.ts';
import { createMirror } from '../src/follow/mirror.ts';
import type { Mirror } from '../src/follow/mirror.ts';
import type { FollowRecord, FollowStore } from '../src/follow/store.ts';
import { boxOrigins } from '../src/setup/stateRoutes.ts';

const IP_OLD = 'https://10.168.50.10:8443';
const NAME = 'https://box1-surau.local:8443';
const KEY_FP = 'c'.repeat(16);
const PUB = { kty: 'EC', crv: 'P-256', x: 'x'.repeat(43), y: 'y'.repeat(43) } as const;
const rec = (addresses: string[]): FollowRecord => ({
  v: 1, linkId: 'a'.repeat(32), masterBoxId: 'b'.repeat(16), masterKeyFp: KEY_FP, masterPub: PUB,
  masterCa: 'ab'.repeat(32), masterName: 'Surau', addresses, token: 'T'.repeat(40),
  deviceId: 'dev', linkedAt: '2026-11-20T10:00:00.000Z', hadStore: false,
});

describe('H6: the box hands out its local name beside its address', () => {
  it('lists the address first and the numbered name second', () => {
    const tls = { ipSan: ['127.0.0.1', '10.168.50.20'], dnsSan: ['localhost', 'box1-surau.local'] } as never;
    expect(boxOrigins(tls, 8443)).toEqual(['https://10.168.50.20:8443', NAME]);
  });
  it('lists the address alone when the certificate has no numbered name, and nothing without a certificate', () => {
    expect(boxOrigins({ ipSan: ['10.168.50.20'], dnsSan: ['localhost'] } as never, 8443)).toEqual(['https://10.168.50.20:8443']);
    expect(boxOrigins(null, 8443)).toEqual([]);
  });
});

let dir = '';
let mirror: Mirror | null = null;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'follow-addr-')); });
afterEach(async () => { await mirror?.stop(); rmSync(dir, { recursive: true, force: true }); });

function run(record: FollowRecord, up: string[], info: Record<string, unknown>) {
  let current = record;
  const setAddresses = vi.fn<(a: string[]) => void>((a) => { current = { ...current, addresses: a }; });
  const follow: FollowStore = { read: () => current, present: () => true, write: () => undefined, setAddresses, clear: () => undefined };
  const json = (body: unknown): IncomingMessage => {
    const buf = Buffer.from(JSON.stringify(body));
    return Object.assign(Readable.from([buf]), { statusCode: 200, headers: { 'content-length': String(buf.length) } }) as unknown as IncomingMessage;
  };
  const client = {
    async request(origin: string, _ca: string, req: { path: string }): Promise<IncomingMessage> {
      if (!up.includes(origin)) throw new Error('unreachable');
      if (req.path === '/api/kiosk/events') return Object.assign(new PassThrough(), { statusCode: 200, headers: {} }) as unknown as IncomingMessage;
      return json({});
    },
    async json(origin: string, _ca: string, req: { path: string }) {
      if (!up.includes(origin)) throw new Error('unreachable');
      return req.path === '/api/box/info' ? { status: 200, json: info } : { status: 404, json: null };
    },
  };
  mirror = createMirror({
    follow, client, cache: createFollowCache({ dir, freeBytes: () => 10 ** 12 }), bus: createChangeBus(), boxId: 'd'.repeat(16),
    now: () => new Date(), sleep: (_ms, signal) => new Promise<void>((r) => { signal?.addEventListener('abort', () => r(), { once: true }); setTimeout(r, 5); }),
    random: () => 0.5, log: () => undefined,
  });
  mirror.start();
  return { setAddresses };
}
const proof = { boxId: 'b'.repeat(16), keyFp: KEY_FP, pub: PUB, localName: 'box1-surau.local' };

describe('H6: the follower finds its main box again after its address changed', () => {
  it('learns the local name once the master has proven its key and box id', async () => {
    const { setAddresses } = run(rec([IP_OLD]), [IP_OLD], proof);
    await vi.waitFor(() => expect(setAddresses).toHaveBeenCalledWith([IP_OLD, NAME]));
  });

  it('after the address is gone, the connection through the name is kept as the first address', async () => {
    const { setAddresses } = run(rec([IP_OLD, NAME]), [NAME], proof);
    await vi.waitFor(() => expect(setAddresses).toHaveBeenCalledWith([NAME, IP_OLD]));
  });

  it('changes nothing when the box behind the address is another box', async () => {
    for (const bad of [{ ...proof, boxId: 'e'.repeat(16) }, { ...proof, keyFp: 'f'.repeat(16) }, { ...proof, pub: { ...PUB, x: 'z'.repeat(43) } }]) {
      const { setAddresses } = run(rec([IP_OLD]), [IP_OLD], bad);
      await new Promise((r) => setTimeout(r, 80));
      expect(setAddresses).not.toHaveBeenCalled();
      await mirror!.stop();
    }
  });
});
