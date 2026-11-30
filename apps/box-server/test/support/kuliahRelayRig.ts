import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { vi } from 'vitest';
import { buildApp } from '../../src/app.ts';
import { runCloudLink } from '../../src/cli/cloudLink.ts';
import { issueLinkCode } from '../../src/sync/sites.ts';
import { loadSyncKey } from '../../src/sync/syncKey.ts';
import { putFeature } from '../../src/settingsStore.ts';
import { LOCAL_SURAU_ID } from '../../src/tenant.ts';
import type { SyncKeyData } from '../../src/sync/syncKey.ts';
import { signRelay } from '../../src/kuliahImport/relaySign.ts';
import { HDR_NONCE, HDR_SIG, HDR_TS } from '../../src/sync/boxCall.ts';
import { loginAs, TEST_PIN } from '../authHelpers.ts';
import type { Login } from '../authHelpers.ts';
import { CLOUD_URL } from './fakeCloud.ts';
import { FakeWorker } from './fakeWorker.ts';
import { buildRig, SURAU_A } from './kuliahImportRig.ts';
import type { Rig, RigOptions } from './kuliahImportRig.ts';

/**
 * A real cloud (the import rig) and a real box linked to it through the real link steps. The box's `fetch` goes through
 * a fake Worker (wake, sleep state) into the cloud app with `inject`. One clock drives both apps. Every request the box
 * sends is recorded; a test may answer one itself with `intercept`.
 */

export interface WireCall {
  method: string;
  /** Path with its query. */
  url: string;
  path: string;
  headers: Record<string, string>;
  body: Buffer;
  status: number;
  /** The request was answered by `intercept`, never reaching the cloud. */
  intercepted: boolean;
  /** The redirect mode the box asked for. */
  redirect: string | undefined;
}

export const RELAY = '/api/sync/kuliah-relay';
const LOG_LEVELS = ['trace', 'debug', 'info', 'warn', 'error', 'fatal'] as const;
const CONSOLE_LEVELS = ['log', 'info', 'warn', 'error', 'debug'] as const;

export interface RelayWorld {
  rig: Rig;
  cloud: FastifyInstance;
  cloudDb: Rig['db'];
  box: FastifyInstance;
  boxDir: string;
  boxId: string;
  worker: FakeWorker;
  key: SyncKeyData;
  /** A Pentadbir of the box whose id also exists in the surau on the cloud. */
  admin: Login;
  calls: WireCall[];
  relayCalls: () => WireCall[];
  intercept: { fn: ((c: { method: string; url: string; path: string; headers: Record<string, string>; n: number }) => Response | Promise<Response | undefined> | undefined) | null };
  /** Every line logged by either app (app.log) or printed to the console while the world was open. */
  logs: string[];
  clock: { ms: number };
  /** Calls the box as a person (null: no session). */
  asBox(who: Login | null, method: 'GET' | 'POST', url: string, payload?: unknown, headers?: Record<string, string>): Promise<{ status: number; json: Record<string, any>; body: Buffer; headers: Record<string, any> }>;
  uploadBox(who: Login | null, bytes: Buffer, name?: string): Promise<{ status: number; json: Record<string, any>; headers: Record<string, any> }>;
  /** A person on the box AND (same id) in the cloud's surau A, with the given roles. */
  person(roles: Parameters<typeof loginAs>[1], o?: { cloudRoles?: string[] | null; cloudActive?: boolean; cloudSurau?: string }): Promise<Login>;
  /** Signs and sends one relayed call straight to the cloud app as the box would (for the door tests). */
  direct(o: DirectOpts): Promise<{ status: number; json: Record<string, any>; body: Buffer; headers: Record<string, any> }>;
  close(): Promise<void>;
}

export interface DirectOpts {
  method?: 'GET' | 'POST';
  /** Path under the relay prefix with its query, e.g. `/import/state`. */
  sub: string;
  userId: string;
  body?: Buffer;
  /** Bearer token to present (default: the box's own site token; null: none). */
  token?: string | null;
  /** The signing key (default: the box's sync key). */
  signWith?: SyncKeyData['privateJwk'];
  /** The box id inside the signature (default: the real one). */
  signBoxId?: string;
  /** The person inside the signature (default: userId). */
  signUserId?: string;
  /** The path with query inside the signature (default: the one sent). */
  signPath?: string;
  signMethod?: string;
  /** The body inside the signature (default: the one sent). */
  signBody?: Buffer;
  at?: Date;
  nonce?: string;
  /** Header changes applied after signing. */
  headers?: Record<string, string | undefined>;
  /** Session headers of a person instead of the bearer (a person's session on the relay door). */
  session?: Login;
}

export async function buildRelayWorld(o: RigOptions = {}): Promise<RelayWorld> {
  const rig = await buildRig(o);
  const clock = rig.clock;
  const now = (): Date => new Date(clock.ms);
  const boxDir = mkdtempSync(join(tmpdir(), 'surau-relaybox-'));
  const calls: WireCall[] = [];
  const intercept: RelayWorld['intercept'] = { fn: null };
  const worker = new FakeWorker(rig.cloud.fetch, () => clock.ms);
  const logs: string[] = [];

  const wire = (async (input: Parameters<typeof fetch>[0], init?: RequestInit): Promise<Response> => {
    const u = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url);
    const method = (init?.method ?? 'GET').toUpperCase();
    const headers: Record<string, string> = {};
    new Headers(init?.headers).forEach((v, k) => { headers[k] = v; });
    const body = init?.body === undefined || init.body === null ? Buffer.alloc(0) : Buffer.from(init.body as Uint8Array);
    const n = calls.filter((c) => c.method === method && c.path === u.pathname).length + 1;
    const record: WireCall = { method, url: u.pathname + u.search, path: u.pathname, headers, body, status: 0, intercepted: false, redirect: init?.redirect };
    calls.push(record);
    const early = await intercept.fn?.({ method, url: record.url, path: u.pathname, headers, n });
    if (early !== undefined) {
      record.intercepted = true;
      record.status = early.status;
      return early;
    }
    const res = await worker.fetch(input, init);
    record.status = res.status;
    return res;
  }) as typeof fetch;

  const box = buildApp(join(boxDir, 'box.db'), {
    dataDir: boxDir,
    now,
    cloud: { url: CLOUD_URL },
    sync: { fetchImpl: wire, sleep: () => new Promise((r) => setTimeout(r, 1)), initialDelayMs: 600_000 },
  });
  const boxId = box.surau.boxId;
  // the box's own cloud rows (the link) go to surau A of the cloud
  const { code } = issueLinkCode({ db: rig.db, now }, { boxId, name: 'Surau Contoh Alpha', target: { surauId: SURAU_A } });
  const lines: string[] = [];
  const exit = await runCloudLink(['--data', boxDir, '--db', join(boxDir, 'box.db'), 'link', CLOUD_URL, code], { out: (l) => lines.push(l), err: (l) => lines.push(l) }, worker.fetch);
  if (exit !== 0) throw new Error(`link failed: ${lines.join(' | ')}`);
  const key = loadSyncKey(boxDir)!;
  worker.setSecret(boxId, key.wakeSecret);
  box.surau.db.prepare("INSERT OR REPLACE INTO sync_state (key, value) VALUES ('youtube_handover', '{\"state\":\"done\"}')").run();
  calls.length = 0;

  // log capture: every app.log level of both apps and the console
  const spies: Array<{ mockRestore: () => void }> = [];
  const fmt = (args: unknown[]): string => args.map((a) => (typeof a === 'string' ? a : (() => { try { return JSON.stringify(a); } catch { return String(a); } })())).join(' ');
  for (const app of [box, rig.app]) {
    for (const lv of LOG_LEVELS) {
      const fn = (app.log as unknown as Record<string, unknown>)[lv];
      if (typeof fn !== 'function') continue;
      spies.push((vi.spyOn(app.log as never, lv as never) as unknown as { mockImplementation: (f: never) => { mockRestore: () => void } }).mockImplementation(((...a: unknown[]) => {
        // Fastify's own request lines go to the no-op logger (logger: false) with the raw request object as an argument; only
        // the app's own lines count
        if (a.some((x) => x === 'incoming request' || x === 'request completed')) return;
        logs.push(`${lv}: ${fmt(a)}`);
      }) as never));
    }
  }
  for (const lv of CONSOLE_LEVELS) spies.push(vi.spyOn(console, lv).mockImplementation(((...a: unknown[]) => { logs.push(`console.${lv}: ${fmt(a)}`); }) as never));

  const asBox: RelayWorld['asBox'] = async (who, method, url, payload, headers = {}) => {
    const res = await box.inject({
      method, url, headers: { ...(who !== null ? who.headers : {}), ...headers }, ...(who === null ? { remoteAddress: '10.168.1.77' } : {}),
      ...(payload !== undefined ? { payload: payload as object } : {}),
    });
    let json: Record<string, any> = {};
    try { json = res.json() as Record<string, any>; } catch { json = {}; }
    return { status: res.statusCode, json, body: res.rawPayload, headers: res.headers };
  };
  const uploadBox: RelayWorld['uploadBox'] = async (who, bytes, name = 'jadual.png') => {
    const res = await box.inject({
      method: 'POST', url: `/api/kuliah/import/jobs?name=${encodeURIComponent(name)}`,
      headers: { ...(who !== null ? who.headers : {}), 'content-type': 'application/octet-stream' }, payload: bytes, ...(who === null ? { remoteAddress: '10.168.1.77' } : {}),
    });
    let json: Record<string, any> = {};
    try { json = res.json() as Record<string, any>; } catch { json = {}; }
    return { status: res.statusCode, json, headers: res.headers };
  };

  const person: RelayWorld['person'] = async (roles, po = {}) => {
    const who = await loginAs(box, roles, TEST_PIN);
    const row = box.surau.db.prepare('SELECT name, roles_json FROM users WHERE id = ?').get(who.userId)!;
    if (po.cloudRoles !== null) {
      rig.db.prepare('INSERT INTO users (id, name, roles_json, active, created_at, created_by, surau_id) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
        who.userId, String(row.name), po.cloudRoles !== undefined ? JSON.stringify(po.cloudRoles) : String(row.roles_json), po.cloudActive === false ? 0 : 1,
        new Date(clock.ms).toISOString(), 'test', po.cloudSurau ?? SURAU_A,
      );
    }
    return who;
  };

  const direct: RelayWorld['direct'] = async (d) => {
    const method = d.method ?? 'GET';
    const path = `${RELAY}${d.sub}`;
    const body = d.body ?? Buffer.alloc(0);
    const nonce = d.nonce ?? randomBytes(24).toString('base64url');
    const signed = signRelay(d.signWith ?? key.privateJwk, {
      method: d.signMethod ?? method, path: d.signPath ?? path, boxId: d.signBoxId ?? boxId, userId: d.signUserId ?? d.userId,
      body: d.signBody ?? body, now: d.at ?? now(), nonce,
    });
    const headers: Record<string, string> = { ...signed, 'x-maxcom-acting-user': d.userId };
    if (d.session === undefined) {
      const token = d.token === undefined ? key.siteToken : d.token;
      if (token !== null) headers.authorization = `Bearer ${token}`;
    } else Object.assign(headers, d.session.headers);
    if (method === 'POST') headers['content-type'] = 'application/octet-stream';
    for (const [k, v] of Object.entries(d.headers ?? {})) {
      if (v === undefined) delete headers[k]; else headers[k] = v;
    }
    const res = await rig.app.inject({ method, url: path, headers, remoteAddress: '203.0.113.9', ...(method === 'POST' ? { payload: body } : {}) });
    let json: Record<string, any> = {};
    try { json = res.json() as Record<string, any>; } catch { json = {}; }
    return { status: res.statusCode, json, body: res.rawPayload, headers: res.headers };
  };

  const admin = await person('admin');
  const world: RelayWorld = {
    rig, cloud: rig.app, cloudDb: rig.db, box, boxDir, boxId, worker, key, admin, calls,
    relayCalls: () => calls.filter((c) => c.path.startsWith(RELAY)),
    intercept, logs, clock, asBox, uploadBox, person, direct,
    close: async () => {
      for (const s of spies) s.mockRestore();
      await box.close().catch(() => undefined);
      await rig.close();
      rmSync(boxDir, { recursive: true, force: true });
    },
  };
  return world;
}

export { HDR_NONCE, HDR_SIG, HDR_TS };
export const HDR_USER = 'x-maxcom-acting-user';

/** Every table a box must never write for the import. */
export const IMPORT_TABLES = ['kuliah_import_jobs', 'kuliah_import_usage', 'kuliah_imports', 'kuliah_import_items', 'kuliah_import_hooks'] as const;

/**
 * A box with no cloud at all (never linked), for the 409 cloud_not_linked answers. `syncOn` switches cloudSync on with
 * no key (the sign-up state); `calls` records every request the box tries to send (there must be none).
 */
export async function buildBareBox(o: { syncOn?: boolean } = {}): Promise<{ box: FastifyInstance; dir: string; admin: Login; calls: string[]; close: () => Promise<void> }> {
  const dir = mkdtempSync(join(tmpdir(), 'surau-relaybare-'));
  const calls: string[] = [];
  const fetchImpl = (async (input: Parameters<typeof fetch>[0]) => {
    calls.push(String(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url));
    throw new TypeError('fetch failed');
  }) as typeof fetch;
  const box = buildApp(join(dir, 'box.db'), { dataDir: dir, sync: { fetchImpl, initialDelayMs: 600_000 } });
  const admin = await loginAs(box, 'admin', TEST_PIN);
  if (o.syncOn === true) putFeature(box.surau.db, 'cloudSync', { enabled: true }, 'local', undefined, LOCAL_SURAU_ID);
  return { box, dir, admin, calls, close: async () => { await box.close().catch(() => undefined); rmSync(dir, { recursive: true, force: true }); } };
}
