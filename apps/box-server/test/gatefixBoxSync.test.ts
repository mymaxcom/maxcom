import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createConnection } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { klInstant } from '@surau/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CameraStore, CameraError } from '../src/live/camera.ts';
import { DetectorClient, DetectorServer } from '../src/live/framing/detectorLink.ts';
import { helloLine } from '../src/live/framing/detectorProtocol.ts';
import { OnnxPersonDetector } from '../src/live/framing/personDetector.ts';
import type { OrtLike } from '../src/live/framing/personDetector.ts';
import { sha256Of } from '../src/live/framing/modelCheck.ts';
import { SourceStore } from '../src/live/sourceStore.ts';
import { BOX_REPORT_HEADERS, FEATURES_HEADER, setBoxMainFeatures, setBoxMergedFeature } from '../src/sync/agent.ts';
import { SourceSecretSync } from '../src/sync/sourceSecretBox.ts';
import { buildCloud } from './support/fakeCloud.ts';
import { insertSite } from './support/sites.ts';

// Gate fixes of 2026.12.1 (box sync, detector, build): S1/Q9, S2, M2, Q11, Q10, S3, S4.

const LAN = '10.168.1.40';
const CAM = 'rtsp://10.168.1.21:554/main';
const OTHER_HOST = 'rtsp://10.168.1.99:554/main';

const dirs: string[] = [];
const closers: Array<() => Promise<void> | void> = [];
afterEach(async () => {
  vi.restoreAllMocks();
  setBoxMainFeatures(false);
  setBoxMergedFeature(false);
  for (const c of closers.splice(0)) await c();
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

const tmp = (): string => {
  const d = mkdtempSync(join(tmpdir(), 'gatefix-box-'));
  dirs.push(d);
  return d;
};

const codeOf = (fn: () => unknown): string | null => {
  try {
    fn();
    return null;
  } catch (e) {
    return e instanceof CameraError ? e.code : 'other';
  }
};

function syncDb(): DatabaseSync {
  const db = new DatabaseSync(':memory:');
  closers.push(() => db.close());
  db.exec('CREATE TABLE sync_state (key TEXT PRIMARY KEY, value TEXT)');
  db.exec('CREATE TABLE change_log (surau_id TEXT, at TEXT, actor TEXT, entity TEXT, entity_id TEXT, before_json TEXT, after_json TEXT, device_id TEXT)');
  return db;
}

type Call = { status: number; json: Record<string, unknown> } | null;

function sourceSync(o: { merged?: boolean; call?: (method: string, body: unknown, path: string) => Promise<Call> }): { sync: SourceSecretSync; store: SourceStore; db: DatabaseSync; bodies: unknown[] } {
  const dir = tmp();
  const db = syncDb();
  if (o.merged === true) db.prepare("INSERT INTO sync_state (key, value) VALUES ('source_merged', '1')").run();
  const store = new SourceStore(dir, { boxIps: [LAN], now: () => klInstant('2026-12-13', '10:00') });
  const bodies: unknown[] = [];
  const sync = new SourceSecretSync({
    db,
    dataDir: dir,
    now: () => klInstant('2026-12-13', '10:00'),
    store,
    linked: () => true,
    call: async (method, body, path) => {
      if (method === 'PUT') bodies.push(body);
      return o.call !== undefined ? o.call(method, body, path) : { status: 200, json: { stored: 1 } };
    },
  });
  return { sync, store, db, bodies };
}

const flag = (db: DatabaseSync): string | null => {
  const row = db.prepare("SELECT value FROM sync_state WHERE key = 'source_merged'").get();
  return row === undefined ? null : String(row.value);
};

describe('S1/Q9: a relayed camera change that is refused leaves the camera as it was', () => {
  it('a name already used by another source refuses the whole change and the old address stays', () => {
    const { sync, store } = sourceSync({ merged: true });
    store.legacy().save({ url: CAM, username: 'viewer', password: 'lihat123Rahsia' });
    store.create({ name: 'Kamera dewan', kind: 'ipCamera', type: 'rtsp', url: 'rtsp://10.168.1.22:554/main' });
    const before = store.get('external')!.camera!;
    const apply = (src: Record<string, unknown>) => (sync as unknown as { applyCamera(op: 'put', s: Record<string, unknown>, d: string): unknown }).applyCamera('put', src, 'dev1');
    expect(() => apply({ name: 'Kamera dewan', url: 'rtsp://10.168.1.25:554/other', username: 'viewer', password: 'lain456Baru' })).toThrow(expect.objectContaining({ code: 'name_taken' }));
    const after = store.get('external')!.camera!;
    expect(after.url).toBe(before.url);
    expect(after.username).toBe(before.username);
    expect(after.password).toBe(before.password);
    // the same change with a free name goes through
    apply({ name: 'Kamera surau', url: 'rtsp://10.168.1.25:554/other', username: 'viewer', password: 'lain456Baru' });
    expect(store.get('external')!.camera!.url).toBe('rtsp://10.168.1.25:554/other');
  });
});

describe('S2: a password left out is not carried to another host', () => {
  it('the camera store refuses another host without a password and keeps it for the same host', () => {
    const cs = new CameraStore(tmp(), { boxIps: [LAN] });
    cs.save({ url: CAM, username: 'viewer', password: 'lihat123Rahsia' });
    expect(codeOf(() => cs.save({ url: OTHER_HOST, username: 'viewer' }))).toBe('password_again');
    expect(cs.get()!.url).toBe(CAM);
    expect(codeOf(() => cs.save({ url: 'rtsp://10.168.1.21:8554/main', username: 'viewer' }))).toBe('password_again');
    // same scheme, host and port: the stored password stands, whatever the path
    cs.save({ url: 'rtsp://10.168.1.21:554/sub', username: 'viewer' });
    expect(cs.get()!.password).toBe('lihat123Rahsia');
    // typing the password again is how another host is saved
    cs.save({ url: OTHER_HOST, username: 'viewer', password: 'baru789Rahsia' });
    expect(cs.get()!.password).toBe('baru789Rahsia');
  });

  it('the source store refuses another host without a password and keeps it for the same host', () => {
    const store = new SourceStore(tmp(), { boxIps: [LAN] });
    const s = store.create({ name: 'Kamera dewan', kind: 'ipCamera', type: 'rtsp', url: CAM, username: 'viewer', password: 'lihat123Rahsia' });
    expect(codeOf(() => store.update(s.id, { url: OTHER_HOST, username: 'viewer' }))).toBe('password_again');
    expect(store.get(s.id)!.camera!.url).toBe(CAM);
    store.update(s.id, { url: 'rtsp://10.168.1.21:554/sub', username: 'viewer' });
    expect(store.get(s.id)!.camera!.password).toBe('lihat123Rahsia');
    store.update(s.id, { url: OTHER_HOST, username: 'viewer', password: 'baru789Rahsia' });
    expect(store.get(s.id)!.camera!.password).toBe('baru789Rahsia');
  });
});

describe('M2: videoSourcesMerged is reported only while the Box merged flag is set', () => {
  it('follows the flag: absent at first, present once the cloud said merged, gone again when it stops saying it', async () => {
    let cloudKnowsMerged = true;
    const { sync, store } = sourceSync({
      call: async (method, body) => {
        if (method !== 'PUT') return { status: 200, json: { sources: [], ...(cloudKnowsMerged ? { merged: true } : {}) } };
        const b = body as { merged?: boolean };
        if (b.merged === true && !cloudKnowsMerged) return { status: 400, json: { code: 'invalid' } };
        return { status: 200, json: { stored: 1, ...(cloudKnowsMerged ? { merged: true } : {}) } };
      },
    });
    setBoxMainFeatures(true);
    const features = (): string => BOX_REPORT_HEADERS[FEATURES_HEADER] ?? '';
    expect(features()).toContain('videoSources');
    expect(features()).not.toContain('videoSourcesMerged');
    store.create({ name: 'Kamera dewan', kind: 'ipCamera', type: 'rtsp', url: 'rtsp://10.168.1.22:554/main' });
    expect(await sync.push()).toBe('stored');
    expect(sync.merged()).toBe(true);
    expect(features()).toContain('videoSourcesMerged');
    // the cloud was put back to an older build
    cloudKnowsMerged = false;
    expect(await sync.push()).toBe('stored');
    expect(sync.merged()).toBe(false);
    expect(features()).not.toContain('videoSourcesMerged');
  });

  it('a Box that starts with the flag already set reports it', () => {
    sourceSync({ merged: true });
    setBoxMainFeatures(true);
    expect(BOX_REPORT_HEADERS[FEATURES_HEADER]).toContain('videoSourcesMerged');
  });
});

describe('Q11: the merged flag is cleared only when the cloud shows it does not know merged', () => {
  const merged400 = (plain: Record<string, unknown>) => async (method: string, body: unknown): Promise<Call> => {
    if (method !== 'PUT') return { status: 200, json: {} };
    return (body as { merged?: boolean }).merged === true ? { status: 400, json: { code: 'invalid' } } : { status: 200, json: plain };
  };

  it('a 400 that a cloud knowing merged gives (a data problem) keeps the flag and the mark', async () => {
    const { sync, db } = sourceSync({ merged: true, call: merged400({ stored: 1, merged: true }) });
    expect(await sync.changed()).toBe('stored');
    expect(flag(db)).toBe('1');
    // the merged list was not delivered, so the change is still marked for the next try
    expect(db.prepare("SELECT 1 AS x FROM sync_state WHERE key = 'source_secret_pending'").get()).toBeDefined();
  });

  it('a 400 followed by a plain answer without merged clears the flag (an older cloud)', async () => {
    const { sync, db } = sourceSync({ merged: true, call: merged400({ stored: 1 }) });
    expect(await sync.push()).toBe('stored');
    expect(flag(db)).toBeNull();
  });

  it('a plain failure after a 400 keeps the flag', async () => {
    const { sync, db } = sourceSync({
      merged: true,
      call: async (method, body) => (method === 'PUT' ? ((body as { merged?: boolean }).merged === true ? { status: 400, json: {} } : { status: 400, json: {} }) : { status: 200, json: {} }),
    });
    expect(await sync.push()).toBe('failed');
    expect(flag(db)).toBe('1');
  });

  it('a 2xx without merged on the merged list clears the flag and the plain list goes at once', async () => {
    const { sync, db, bodies } = sourceSync({ merged: true, call: async () => ({ status: 200, json: { stored: 1 } }) });
    expect(await sync.push()).toBe('stored');
    expect(flag(db)).toBeNull();
    expect(bodies).toHaveLength(2);
    expect((bodies[1] as { merged?: boolean }).merged).toBeUndefined();
  });
});

describe('Q10: the old camera backup row and its one-path mirror are written together', () => {
  it('a mirror that cannot be written leaves no camera_secrets row, and a failed delete keeps the row', async () => {
    const cloud = buildCloud('boxid0001');
    closers.push(cloud.close);
    const site = insertSite(cloud.app.surau.db, { boxId: 'aaaa000000000001', surauId: 'sdm' });
    const db = cloud.app.surau.db;
    const put = () => cloud.app.inject({ method: 'PUT', url: '/api/sync/camera-secret', headers: site.headers, payload: { url: CAM, username: 'viewer', hasPassword: true } });
    const rows = (): number => Number(db.prepare('SELECT COUNT(*) AS n FROM camera_secrets').get()?.n ?? 0);
    expect((await put()).statusCode).toBe(200);
    expect(rows()).toBe(1);
    // break the mirror's table
    db.exec('ALTER TABLE source_secrets RENAME TO source_secrets_gone');
    db.exec('DELETE FROM camera_secrets');
    expect((await put()).statusCode).toBe(500);
    expect(rows()).toBe(0);
    db.exec('ALTER TABLE source_secrets_gone RENAME TO source_secrets');
    expect((await put()).statusCode).toBe(200);
    expect(rows()).toBe(1);
    db.exec('ALTER TABLE source_secrets RENAME TO source_secrets_gone');
    const del = await cloud.app.inject({ method: 'DELETE', url: '/api/sync/camera-secret', headers: { ...site.headers, 'content-type': 'application/json' }, payload: '{}' });
    expect(del.statusCode).toBe(500);
    expect(rows()).toBe(1);
  });
});

describe('S3: an idle early socket does not keep the real client out', () => {
  const TOKEN = 'tok0123456789abcdef';

  it('sockets that never say hello are closed after the wait and never hold the slot', async () => {
    const server = new DetectorServer({ detector: { load: async () => {}, detect: async () => [] }, token: TOKEN, frameW: 416, frameH: 234 });
    closers.push(() => server.close());
    const port = await server.listen(0);
    const idle = Array.from({ length: 3 }, () => createConnection({ port, host: '127.0.0.1' }));
    for (const s of idle) {
      s.on('error', () => {});
      closers.push(() => void s.destroy());
    }
    await new Promise((r) => setTimeout(r, 50));
    const client = new DetectorClient({ port, token: TOKEN });
    closers.push(() => client.close());
    await client.connect();
    expect(client.ready).toBe(true);
  });

  it('a flood of silent sockets is capped, and a valid hello still gets the slot', async () => {
    const server = new DetectorServer({ detector: { load: async () => {}, detect: async () => [] }, token: TOKEN, frameW: 416, frameH: 234 });
    closers.push(() => server.close());
    const port = await server.listen(0);
    const flood = Array.from({ length: 12 }, () => createConnection({ port, host: '127.0.0.1' }));
    for (const s of flood) {
      s.on('error', () => {});
      closers.push(() => void s.destroy());
    }
    await new Promise((r) => setTimeout(r, 100));
    // the cap closed the ones past it at once
    expect(flood.filter((s) => s.destroyed).length).toBeGreaterThanOrEqual(1);
    const wire = createConnection({ port, host: '127.0.0.1' });
    wire.on('error', () => {});
    closers.push(() => void wire.destroy());
    wire.write(helloLine(TOKEN));
    // either the cap refused this one too (flooded) or it was served; a client after the wait always is
    await new Promise((r) => setTimeout(r, 3300));
    const client = new DetectorClient({ port, token: TOKEN });
    closers.push(() => client.close());
    await client.connect();
    expect(client.ready).toBe(true);
  }, 15_000);
});

describe('S4: the model that loads is the model that was hashed', () => {
  it('hands the hashed bytes to the runtime, not the path', async () => {
    const dir = tmp();
    const path = join(dir, 'model.onnx');
    const bytes = Buffer.from('fixture model bytes');
    writeFileSync(path, bytes);
    const seen: unknown[] = [];
    const ort: OrtLike = {
      Tensor: class {} as unknown as OrtLike['Tensor'],
      InferenceSession: {
        async create(model) {
          seen.push(model);
          return { inputNames: ['images'], outputNames: ['output'], async run() { return {}; } };
        },
      },
    };
    const d = new OnnxPersonDetector({ modelPath: path, expectedSha256: sha256Of(bytes), loadRuntime: async () => ort });
    await d.load();
    expect(seen).toHaveLength(1);
    expect(typeof seen[0]).not.toBe('string');
    expect(Buffer.from(seen[0] as Uint8Array).equals(bytes)).toBe(true);
    // a different file is not loaded
    const bad = new OnnxPersonDetector({ modelPath: path, expectedSha256: '0'.repeat(64), loadRuntime: async () => ort });
    await expect(bad.load()).rejects.toMatchObject({ code: 'model_unusable' });
    expect(seen).toHaveLength(1);
  });
});
