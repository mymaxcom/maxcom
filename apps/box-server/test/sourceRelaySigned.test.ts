import { createPublicKey, verify } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { klInstant } from '@surau/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { revokeDevice } from '../src/auth/devices.ts';
import { openDb } from '../src/db.ts';
import { verifyP256 } from '../src/auth/crypto.ts';
import { CameraStore } from '../src/live/camera.ts';
import { SourceStore } from '../src/live/sourceStore.ts';
import { relayAad, sealToBox, SEALED_RE } from '../src/sync/cameraRelayCrypto.ts';
import { CameraSecretSync } from '../src/sync/cameraSecretBox.ts';
import { jwkThumbprint, RELAY_SIG_PREFIX, relaySigMessage } from '../src/sync/relaySignature.ts';
import { SOURCE_RELAY_PLAIN_MAX } from '../src/sync/sourceRelayCloud.ts';
import { storeLink } from '../src/sync/linkStore.ts';
import { generateSyncKeyPair, saveSyncKey } from '../src/sync/syncKey.ts';
import { loginAs } from './authHelpers.ts';
import type { Login } from './authHelpers.ts';
import { buildCloud, CLOUD_URL } from './support/fakeCloud.ts';
import type { TestCloud } from './support/fakeCloud.ts';
import { startLiveHarness } from './support/liveHarness.ts';
import type { LiveHarness } from './support/liveHarness.ts';
import { insertSite } from './support/sites.ts';

// A relayed change must be signed by an enrolled phone of this surau whose person may change live settings (gate
// finding X14): the cloud holds the box's public key and could otherwise seal a change itself.

const BOX_ID = 'aaaa000000000001';
const LIST = '/api/live/sources';
const CAMERA = '/api/live/camera';
const RTSP = 'rtsp://10.168.1.20:554/main';

const closers: Array<() => Promise<void>> = [];
afterEach(async () => {
  vi.restoreAllMocks();
  for (const c of closers.splice(0)) await c();
});

interface Rig {
  cloud: TestCloud;
  h: LiveHarness;
  store: SourceStore;
  sync: CameraSecretSync;
  admin: { authorization: string };
  /** An active phone of this surau on the box whose person holds live:settings. */
  dev: Login;
  logs: string[];
}

async function rig(): Promise<Rig> {
  const clock = { t: klInstant('2026-12-10', '10:00').getTime(), now: (): Date => new Date(clock.t) };
  const cloud = buildCloud('boxid0001', { now: clock.now });
  closers.push(cloud.close);
  const logs: string[] = [];
  for (const m of ['log', 'info', 'warn', 'error', 'debug'] as const) {
    vi.spyOn(console, m).mockImplementation((...a: unknown[]) => void logs.push(a.map(String).join(' ')));
  }
  const h = await startLiveHarness({ app: { cloud: { url: CLOUD_URL }, sync: { auto: false, fetchImpl: cloud.fetch } } });
  closers.push(h.close);
  const site = insertSite(cloud.app.surau.db, { boxId: BOX_ID, surauId: 'sdm' });
  const pair = generateSyncKeyPair();
  saveSyncKey(h.dataDir, { ...pair, cloudUrl: CLOUD_URL, siteToken: site.token, wakeSecret: 'wake-secret-1', linkedAt: '2026-11-05T00:00:00.000Z' });
  cloud.app.surau.db.prepare('UPDATE sites SET public_jwk = ?, box_features = ? WHERE box_id = ?').run(JSON.stringify(pair.publicJwk), 'video,videoSources', BOX_ID);
  const store = new SourceStore(h.dataDir, { boxIps: ['10.168.1.40'], now: clock.now });
  const sync = new CameraSecretSync({ db: h.app.surau.db, dataDir: h.dataDir, now: clock.now, boxIps: ['10.168.1.40'], fetchImpl: cloud.fetch, boxId: BOX_ID, auto: false, sourceStore: store });
  const admin = await loginAs(cloud.app, 'live');
  const dev = await loginAs(h.app, 'live');
  boxKey = jwkThumbprint(pair.publicJwk);
  return { cloud, h, store, sync, admin: admin.headers, dev, logs };
}

/** The thumbprint of the box key the phone sealed to (the rig's current sync key); signed into every body. */
let boxKey = '';

/** The signed plaintext a phone seals: `{v:2, body, sig}` over `maxcom-relay-sig-v1|<kind>|` + body. */
async function signed(signer: Login, kind: 'source' | 'camera', body: Record<string, unknown>, deviceId = signer.deviceId): Promise<string> {
  const text = JSON.stringify({ boxKey, ...body, deviceId });
  return JSON.stringify({ v: 2, body: text, sig: await signer.sign(relaySigMessage(kind, text)) });
}

const sourceView = async (r: Rig) => (await r.cloud.app.inject({ method: 'GET', url: LIST, headers: r.admin })).json() as { relay: { key: Record<string, string>; seq: number } };
const cameraView = async (r: Rig) => (await r.cloud.app.inject({ method: 'GET', url: CAMERA, headers: r.admin })).json() as { relay: { key: Record<string, string>; seq: number } };

/** Queues one new source; [plain] builds the sealed plaintext for the number the cloud hands out. */
async function sendSource(r: Rig, plain: (seq: number) => Promise<string> | string): Promise<number> {
  const v = await sourceView(r);
  const seq = v.relay.seq;
  const sealed = sealToBox(v.relay.key, await plain(seq), relayAad(BOX_ID, seq));
  const res = await r.cloud.app.inject({ method: 'POST', url: LIST, headers: r.admin, payload: { boxId: BOX_ID, seq, sealed } });
  expect(res.statusCode).toBe(200);
  return seq;
}

async function sendCamera(r: Rig, plain: (seq: number) => Promise<string> | string): Promise<number> {
  const v = await cameraView(r);
  const seq = v.relay.seq;
  const sealed = sealToBox(v.relay.key, await plain(seq), relayAad(BOX_ID, seq));
  const res = await r.cloud.app.inject({ method: 'PUT', url: CAMERA, headers: r.admin, payload: { boxId: BOX_ID, seq, sealed } });
  expect(res.statusCode).toBe(200);
  return seq;
}

/** The failure code the cloud shows the phone for the last change of that relay. */
async function cloudFailure(r: Rig, kind: 'source' | 'camera'): Promise<string | null> {
  const v = (await r.cloud.app.inject({ method: 'GET', url: kind === 'source' ? LIST : CAMERA, headers: r.admin })).json() as { failure: { code: string } | string | null };
  return typeof v.failure === 'string' ? v.failure : (v.failure?.code ?? null);
}

/** The last number the box kept for that relay (null: none). */
const boxSeq = (r: Rig, kind: 'source' | 'camera'): string | null => {
  const row = r.h.app.surau.db.prepare('SELECT value FROM sync_state WHERE key = ?').get(`${kind}_relay_seq`);
  return row === undefined ? null : String(row.value);
};

const boxResult = (r: Rig, key: 'source_relay_result' | 'camera_relay_result') =>
  JSON.parse(String(r.h.app.surau.db.prepare('SELECT value FROM sync_state WHERE key = ?').get(key)?.value ?? '{}')) as { seq?: number; ok?: boolean; code?: string };

const source = (name: string) => ({ name, kind: 'ipCamera', type: 'rtsp', url: RTSP });

describe('a relayed source change must be signed by a phone of this surau that may change live settings', () => {
  it('a v2 message signed by an active live:settings phone is applied, and the history names the phone', async () => {
    const r = await rig();
    await sendSource(r, (seq) => signed(r.dev, 'source', { seq, boxId: BOX_ID, op: 'put', source: source('Dewan') }));
    expect(await r.sync.sources!.relayPoll()).toBe('applied');
    expect(r.store.list().map((s) => s.name)).toEqual(['Dewan']);
    const row = r.h.app.surau.db.prepare("SELECT actor, device_id FROM change_log WHERE entity = 'live-source' ORDER BY id DESC LIMIT 1").get();
    expect(row).toMatchObject({ actor: 'cloud-relay', device_id: r.dev.deviceId });
    // a later delete is signed the same way
    const id = r.store.list()[0]!.id;
    const v = await sourceView(r);
    const sealed = sealToBox(v.relay.key, await signed(r.dev, 'source', { seq: v.relay.seq, boxId: BOX_ID, op: 'delete', source: { id } }), relayAad(BOX_ID, v.relay.seq));
    expect((await r.cloud.app.inject({ method: 'DELETE', url: `${LIST}/${id}`, headers: r.admin, payload: { boxId: BOX_ID, seq: v.relay.seq, sealed } })).statusCode).toBe(200);
    expect(await r.sync.sources!.relayPoll()).toBe('applied');
    expect(r.store.list()).toHaveLength(0);
  });

  it('refuses with `unsigned` every message that is not signed by such a phone, and changes nothing', async () => {
    const r = await rig();
    const db = r.h.app.surau.db;
    const other = await loginAs(r.h.app, 'live');
    const ajk = await loginAs(r.h.app, 'ajk');
    const gone = await loginAs(r.h.app, 'live');
    revokeDevice(db, gone.deviceId, 'test');
    const idle = await loginAs(r.h.app, 'live');
    db.prepare('UPDATE users SET active = 0 WHERE id = ?').run(idle.userId);
    const away = await loginAs(r.h.app, 'live');
    db.prepare("UPDATE devices SET surau_id = 'kolej' WHERE id = ?").run(away.deviceId);
    const body = (seq: number) => ({ seq, boxId: BOX_ID, op: 'put', source: source('Salah') });
    const flip = (s: string) => (s.startsWith('A') ? `B${s.slice(1)}` : `A${s.slice(1)}`);

    const cases: Array<[string, (seq: number) => Promise<string> | string]> = [
      ['v1, the form an older app sends', (seq) => JSON.stringify(body(seq))],
      ['a bad signature', async (seq) => {
        const w = JSON.parse(await signed(r.dev, 'source', body(seq))) as { v: number; body: string; sig: string };
        return JSON.stringify({ ...w, sig: flip(w.sig) });
      }],
      ['signed by another phone', (seq) => signed(other, 'source', body(seq), r.dev.deviceId)],
      ['an unknown phone', (seq) => signed(r.dev, 'source', body(seq), 'no-such-device')],
      ['a removed phone', (seq) => signed(gone, 'source', body(seq))],
      ['a person without live:settings', (seq) => signed(ajk, 'source', body(seq))],
      ['a deactivated person', (seq) => signed(idle, 'source', body(seq))],
      ['a phone of another surau', (seq) => signed(away, 'source', body(seq))],
      ['the body names another number', (seq) => signed(r.dev, 'source', body(seq + 5))],
      ['the body names another box', (seq) => signed(r.dev, 'source', { ...body(seq), boxId: 'bbbb000000000002' })],
      ['a camera signature shown as a source one', (seq) => signed(r.dev, 'camera', body(seq))],
      ['the cloud sealed it itself with a made-up signature', (seq) =>
        JSON.stringify({ v: 2, body: JSON.stringify({ ...body(seq), deviceId: r.dev.deviceId }), sig: 'A'.repeat(86) })],
      ['signed for another box key (sealed to a key the cloud swapped in, then sealed again)', (seq) => signed(r.dev, 'source', { ...body(seq), boxKey: jwkThumbprint(generateSyncKeyPair().publicJwk) })],
      ['no box key in the body', (seq) => signed(r.dev, 'source', { ...body(seq), boxKey: undefined })],
      ['an extra member in the wrapper', async (seq) => JSON.stringify({ ...JSON.parse(await signed(r.dev, 'source', body(seq))), extra: 1 })],
    ];
    for (const [what, plain] of cases) {
      const seq = await sendSource(r, plain);
      expect(await r.sync.sources!.relayPoll(), what).toBe('refused');
      expect(r.store.list(), what).toHaveLength(0);
      // the cloud keeps the code as it is, so the phone can show its text
      expect(await cloudFailure(r, 'source'), what).toBe('unsigned');
      // a message not proven by a phone spends no number (X2): the box keeps none for it
      expect(boxSeq(r, 'source'), what).toBeNull();
      expect(boxResult(r, 'source_relay_result'), what).toEqual({});
      void seq;
    }
    // nothing of the body or the keys reached a log line
    expect(r.logs.join('\n')).not.toContain('Salah');
    // the seq logic is unchanged: the next signed change is applied
    await sendSource(r, (seq) => signed(r.dev, 'source', { seq, boxId: BOX_ID, op: 'put', source: source('Dewan') }));
    expect(await r.sync.sources!.relayPoll()).toBe('applied');
  });
});

describe('a relayed camera change must be signed the same way', () => {
  it('a v2 camera change is applied and names the phone; v1, a source signature and an unsealed clear are refused', async () => {
    const r = await rig();
    const cam = () => new CameraStore(r.h.dataDir).get();
    // v1
    await sendCamera(r, (seq) => JSON.stringify({ seq, boxId: BOX_ID, url: RTSP }));
    expect(await r.sync.relayPoll()).toBe('refused');
    expect(await cloudFailure(r, 'camera')).toBe('unsigned');
    expect(cam()).toBeNull();
    expect((await r.cloud.app.inject({ method: 'GET', url: CAMERA, headers: r.admin })).json()).toMatchObject({ failure: 'unsigned' });
    // a source signature over the same body
    await sendCamera(r, (seq) => signed(r.dev, 'source', { seq, boxId: BOX_ID, op: 'put', url: RTSP }));
    expect(await r.sync.relayPoll()).toBe('refused');
    expect(await cloudFailure(r, 'camera')).toBe('unsigned');
    // signed for the camera
    await sendCamera(r, (seq) => signed(r.dev, 'camera', { seq, boxId: BOX_ID, op: 'put', url: RTSP, username: 'viewer', password: 'jauh123Rahsia' }));
    expect(await r.sync.relayPoll()).toBe('applied');
    expect(cam()).toEqual({ url: RTSP, username: 'viewer', password: 'jauh123Rahsia' });
    const row = r.h.app.surau.db.prepare("SELECT device_id FROM change_log WHERE entity = 'live-camera' ORDER BY id DESC LIMIT 1").get();
    expect(row).toMatchObject({ device_id: r.dev.deviceId });
    // a clear with no seal (an older app, or a row an older cloud queued): nothing proves a phone asked for it
    expect((await r.cloud.app.inject({ method: 'DELETE', url: CAMERA, headers: r.admin })).statusCode).toBe(400);
    const v = await cameraView(r);
    r.cloud.app.surau.db.prepare("UPDATE camera_relay SET seq = ?, op = 'delete', sealed = NULL, state = 'pending'").run(v.relay.seq);
    expect(await r.sync.relayPoll()).toBe('refused');
    expect(await cloudFailure(r, 'camera')).toBe('unsigned');
    expect(cam()).not.toBeNull();
  });

  it('a signed clear is applied; an unsigned sealed clear is refused and the camera stays', async () => {
    const r = await rig();
    const cam = () => new CameraStore(r.h.dataDir).get();
    const clear = async (plain: (seq: number) => Promise<string> | string) => {
      const v = await cameraView(r);
      const seq = v.relay.seq;
      const sealed = sealToBox(v.relay.key, await plain(seq), relayAad(BOX_ID, seq));
      return r.cloud.app.inject({ method: 'DELETE', url: CAMERA, headers: r.admin, payload: { boxId: BOX_ID, seq, sealed } });
    };
    await sendCamera(r, (seq) => signed(r.dev, 'camera', { seq, boxId: BOX_ID, op: 'put', url: RTSP }));
    expect(await r.sync.relayPoll()).toBe('applied');
    // v1, and a put signature shown as a clear
    for (const plain of [(seq: number) => JSON.stringify({ seq, boxId: BOX_ID, op: 'delete' }), (seq: number) => signed(r.dev, 'camera', { seq, boxId: BOX_ID, op: 'put', url: RTSP })]) {
      expect((await clear(plain)).statusCode).toBe(200);
      expect(await r.sync.relayPoll()).toBe('refused');
      expect(await cloudFailure(r, 'camera')).toBe('unsigned');
      expect(cam()).not.toBeNull();
    }
    const ok = await clear((seq) => signed(r.dev, 'camera', { seq, boxId: BOX_ID, op: 'delete' }));
    expect(ok.statusCode).toBe(200);
    expect(ok.json()).toMatchObject({ pending: true });
    expect(await r.sync.relayPoll()).toBe('applied');
    expect(cam()).toBeNull();
    const row = r.h.app.surau.db.prepare("SELECT entity_id, device_id FROM change_log WHERE entity = 'live-camera' ORDER BY id DESC LIMIT 1").get();
    expect(row).toMatchObject({ entity_id: 'clear', device_id: r.dev.deviceId });
  });
});

describe('the phone and the box sign the same bytes', () => {
  // A fixed device key, box key, bodies and signatures, shared with apps/surau-app/test/sync/camera_relay_seal_test.dart.
  const pub = { kty: 'EC', crv: 'P-256', x: 'XszHBqLyXNRoTpE3yRKSsblidbu6mMTDbvk1EZH6j8Q', y: 'uRBGHlzCqKRHiVEAQ6jCU2OMjzawsAd_vjIfRpYO2ZA' };
  const box = { kty: 'EC', crv: 'P-256', x: '_3cj-DakG4KtizzNP0ZmsiA6N2jVMtLgLYY9iZNxEUg', y: 'RsoTz1uetxQljH94us22AGtsGHfpQERE_jECHeqtlN0' };
  const thumb = '-jZr7TI6H2AIfJaMoeXv4ek_uBBrn6PkpvJHiLxA2sU';
  const bodyOf = (name: string) =>
    `{"seq":3,"boxId":"aaaa000000000001","op":"put","source":{"name":"${name}","kind":"ipCamera","type":"rtsp","url":"rtsp://10.168.1.20:554/main"},"boxKey":"${thumb}","deviceId":"dev-vector-1"}`;
  // [body, made here, made by the phone]
  const vectors: Array<[string, string, string]> = [
    [bodyOf('Dewan'), 'j4HznxNQu_OAgCcrzKdpj78Xgk34EfHE3YPYByeAZZT34VcwK6b0iZ2gP96lko4tf-cy8augalY_52d4yjqpWw', 'ls5yfj9uZRVuBLaXfje5bu3oW3sdltkdBkL7-imqkiQDFyD-kGjeKCXEQukVDkz7onU0nCrV6QsClBqgAG1Vsw'],
    [bodyOf('كاميرا المنبر'), 'sbesUll_SBHLD8Mmz71DDv9DFxWxzRS3fKHylolT196Izz4PJI0h4fVYnCn5GCU6TAPD0_cOKh8TE9crabJ33g', '0ota-74871gq-6FCzBcUqjPzeXVxr_npmbWs0NIG7_ybbb6bCs_edNr_H0Lep4fxS5oBJTbkyo1g4U9cyZnlZw'],
  ];

  it('the box key thumbprint is RFC 7638 (SHA-256 of crv, kty, x, y), base64url', () => {
    expect(jwkThumbprint(box)).toBe(thumb);
    expect(jwkThumbprint({ ...box, d: 'ignored' } as never)).toBe(thumb);
  });

  it('the signed message is the prefix, the kind and the body text (UTF-8, an Arabic name included)', () => {
    expect(RELAY_SIG_PREFIX).toBe('maxcom-relay-sig-v1');
    for (const [body] of vectors) {
      expect(relaySigMessage('source', body).toString('utf8')).toBe(`maxcom-relay-sig-v1|source|${body}`);
      expect(relaySigMessage('camera', body).toString('utf8')).toBe(`maxcom-relay-sig-v1|camera|${body}`);
    }
    expect(relaySigMessage('source', vectors[1]![0]).length).toBe(Buffer.byteLength(`maxcom-relay-sig-v1|source|${vectors[1]![0]}`, 'utf8'));
  });

  it('a signature made here and one made by the phone both verify over those bytes, and not under the other kind', () => {
    const key = createPublicKey({ key: pub, format: 'jwk' });
    for (const [body, fromBox, fromPhone] of vectors) {
      for (const sig of [fromBox, fromPhone]) {
        expect(verifyP256(pub, relaySigMessage('source', body), Buffer.from(sig, 'base64url'))).toBe(true);
        expect(verifyP256(pub, relaySigMessage('camera', body), Buffer.from(sig, 'base64url'))).toBe(false);
      }
      // the same check with the plain node verifier
      expect(verify('sha256', relaySigMessage('source', body), { key, dsaEncoding: 'ieee-p1363' }, Buffer.from(fromBox, 'base64url'))).toBe(true);
    }
  });
});

describe('every message the phone can legally build fits the relay', () => {
  // The address is ASCII only (core cameraUrl.ts) and at most 400 characters. The name (40) and the login fields (128
  // each) refuse only control characters, so their worst unit is a lone surrogate: written as \udXXX in the body, and
  // that backslash escaped again in the wrapper, it costs 7 bytes. A quote mark costs 4.
  const head = 'rtsp://10.168.1.20:65535/';
  const url = head + 'a'.repeat(400 - head.length);
  const worst = (ch: string) => ({ id: 's1a2b3c4d', name: ch.repeat(40), kind: 'ipCamera', type: 'rtsp', url, username: ch.repeat(128), password: ch.repeat(128), enabled: true });

  it('the largest source and camera messages, with the longest device id and number, are within the sealed cap', () => {
    const pair = generateSyncKeyPair();
    const wrap = (body: Record<string, unknown>) => JSON.stringify({ v: 2, body: JSON.stringify({ ...body, deviceId: 'd'.repeat(100) }), sig: 'A'.repeat(86) });
    const seq = Number.MAX_SAFE_INTEGER;
    const sizes: number[] = [];
    for (const ch of ['"', '\ud800']) {
      const s = worst(ch);
      const source = wrap({ seq, boxId: BOX_ID, op: 'put', source: s });
      const camera = wrap({ seq, boxId: BOX_ID, op: 'put', url, username: s.username, password: s.password });
      for (const plain of [source, camera]) {
        sizes.push(Buffer.byteLength(plain));
        expect(Buffer.byteLength(plain)).toBeLessThanOrEqual(SOURCE_RELAY_PLAIN_MAX);
        expect(sealToBox(pair.publicJwk, plain, relayAad(BOX_ID, seq))).toMatch(SEALED_RE);
      }
    }
    // measured: quotes 2040 / 1775 bytes, lone surrogates (the absolute worst) 2928 / 2543 bytes, under the 3600 cap
    expect(sizes).toEqual([2040, 1775, 2928, 2543]);
    // one byte over the cap is refused by the shape check
    expect(sealToBox(pair.publicJwk, 'x'.repeat(SOURCE_RELAY_PLAIN_MAX + 1), relayAad(BOX_ID, 1))).not.toMatch(SEALED_RE);
  });

  it('a value of the full cap passes every limit on the path: the cloud route, its row, and the box poll answer', async () => {
    const r = await rig();
    // the most the cloud takes: it reaches the box whole (refused there as unsigned, not lost to a size limit)
    await sendSource(r, () => 'x'.repeat(SOURCE_RELAY_PLAIN_MAX));
    expect(await r.sync.sources!.relayPoll()).toBe('refused');
    expect(await cloudFailure(r, 'source')).toBe('unsigned');
    await sendCamera(r, () => 'x'.repeat(SOURCE_RELAY_PLAIN_MAX));
    expect(await r.sync.relayPoll()).toBe('refused');
    expect(await cloudFailure(r, 'camera')).toBe('unsigned');
  });

  it('a long legal source goes through the cloud and is applied by the box', async () => {
    const r = await rig();
    const { id: _, ...input } = worst('"');
    await sendSource(r, (seq) => signed(r.dev, 'source', { seq, boxId: BOX_ID, op: 'put', source: input }));
    expect(await r.sync.sources!.relayPoll()).toBe('applied');
    expect(r.store.list()[0]).toMatchObject({ name: input.name, camera: { url, username: input.username, password: input.password } });
  });
});

describe('a message no phone proved spends no number (X2), and a new link starts the numbers again (X9)', () => {
  const BIG = 1e15;

  it('source: an unsigned message at number 1e15 is refused and keeps no number; the next signed change applies', async () => {
    const r = await rig();
    const v = await sourceView(r);
    // the cloud files a made-up message under a huge number
    const forged = sealToBox(v.relay.key, 'x', relayAad(BOX_ID, BIG));
    r.cloud.app.surau.db
      .prepare("INSERT INTO source_relay (surau_id, source_id, seq, op, sealed, box_id, state, queued_at) VALUES ('sdm', 'new77', ?, 'put', ?, ?, 'pending', 'x')")
      .run(BIG, forged, BOX_ID);
    expect(await r.sync.sources!.relayPoll()).toBe('refused');
    expect(boxSeq(r, 'source')).toBeNull();
    r.cloud.app.surau.db.prepare('DELETE FROM source_relay WHERE seq = ?').run(BIG);
    // the phone's next change, at a small number, still applies
    await sendSource(r, (seq) => signed(r.dev, 'source', { seq, boxId: BOX_ID, op: 'put', source: source('Dewan') }));
    expect(await r.sync.sources!.relayPoll()).toBe('applied');
    expect(r.store.list().map((s) => s.name)).toEqual(['Dewan']);
  });

  it('camera: an unsigned message at number 1e15 is refused and keeps no number; signed number 2 applies', async () => {
    const r = await rig();
    const cam = () => new CameraStore(r.h.dataDir).get();
    await sendCamera(r, (seq) => JSON.stringify({ seq, boxId: BOX_ID, url: RTSP }));
    const v = await cameraView(r);
    r.cloud.app.surau.db.prepare("UPDATE camera_relay SET seq = ?, sealed = ?, state = 'pending'").run(BIG, sealToBox(v.relay.key, 'x', relayAad(BOX_ID, BIG)));
    expect(await r.sync.relayPoll()).toBe('refused');
    expect(boxSeq(r, 'camera')).toBeNull();
    // the cloud numbers honestly again
    r.cloud.app.surau.db.prepare('UPDATE camera_relay SET seq = 1').run();
    const seq = await sendCamera(r, (n) => signed(r.dev, 'camera', { seq: n, boxId: BOX_ID, op: 'put', url: RTSP }));
    expect(seq).toBe(2);
    expect(await r.sync.relayPoll()).toBe('applied');
    expect(cam()?.url).toBe(RTSP);
    expect(boxSeq(r, 'camera')).toBe('2');
  });

  it('a refusal for what the change says (after the signature was proven) still spends its number', async () => {
    const r = await rig();
    const seq = await sendSource(r, (n) => signed(r.dev, 'source', { seq: n, boxId: BOX_ID, op: 'put', source: { name: 'Salah', kind: 'ipCamera', type: 'rtsp', url: 'rtsp://8.8.8.8:554/x' } }));
    expect(await r.sync.sources!.relayPoll()).toBe('refused');
    expect(await cloudFailure(r, 'source')).toBe('bad_address');
    expect(boxSeq(r, 'source')).toBe(String(seq));
  });

  it('the cloud wire op must be the signed op: a signed put filed as a delete is refused', async () => {
    const r = await rig();
    const rec = r.store.create({ name: 'Dewan', kind: 'ipCamera', type: 'rtsp', url: RTSP });
    const v = await sourceView(r);
    const sealed = sealToBox(v.relay.key, await signed(r.dev, 'source', { seq: v.relay.seq, boxId: BOX_ID, op: 'put', source: { id: rec.id, name: 'Lain' } }), relayAad(BOX_ID, v.relay.seq));
    expect((await r.cloud.app.inject({ method: 'DELETE', url: `${LIST}/${rec.id}`, headers: r.admin, payload: { boxId: BOX_ID, seq: v.relay.seq, sealed } })).statusCode).toBe(200);
    expect(await r.sync.sources!.relayPoll()).toBe('refused');
    expect(await cloudFailure(r, 'source')).toBe('unsigned');
    expect(r.store.get(rec.id)?.name).toBe('Dewan');
  });

  it('storing a new link forgets the relay numbers of both relays, as unlink does', () => {
    const dir = mkdtempSync(join(tmpdir(), 'surau-relaylink-'));
    const db = openDb(join(dir, 'box.db'));
    try {
      for (const k of ['camera_relay_seq', 'camera_relay_result', 'source_relay_seq', 'source_relay_result']) {
        db.prepare('INSERT INTO sync_state (key, value) VALUES (?, ?)').run(k, k.endsWith('seq') ? '99' : '{"seq":99,"ok":true}');
      }
      const pair = generateSyncKeyPair();
      storeLink(db, dir, { ...pair, cloudUrl: CLOUD_URL, answer: { siteToken: 't', wakeSecret: 'w', name: 'Surau Contoh', wakeRegistered: false } });
      const left = db.prepare("SELECT key FROM sync_state WHERE key LIKE '%relay%'").all();
      expect(left).toEqual([]);
    } finally {
      db.close();
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
