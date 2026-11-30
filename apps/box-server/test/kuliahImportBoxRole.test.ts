import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.ts';
import type { KuliahImportPorts } from '../src/kuliahImport/ports.ts';
import { ROUTE_PERMISSIONS } from '../src/auth/authz.ts';
import { loginAs } from './authHelpers.ts';
import type { Login } from './authHelpers.ts';
import { png } from './support/kuliahImportRig.ts';

const calls: string[] = [];
const spyPorts: KuliahImportPorts = {
  sniff: () => { calls.push('sniff'); return 'png'; },
  prepare: async () => { calls.push('prepare'); throw new Error('no'); },
  reader: {
    async start() { calls.push('start'); return { runId: 'run_x' }; },
    async poll() { calls.push('poll'); return { state: 'running' }; },
    async fetchResult() { calls.push('fetchResult'); return {}; },
    async stop() { calls.push('stop'); },
    async cleanup() { calls.push('cleanup'); },
    verifyHook() { calls.push('verifyHook'); return null; },
  },
  crop: () => { calls.push('crop'); return null; },
};

let dir = '';
let app: FastifyInstance;
let admin: Login;

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), 'surau-box-ki-'));
  // an option handed to a box is ignored: nothing runs, nothing is called
  app = buildApp(join(dir, 'box.db'), { dataDir: dir, role: 'box', kuliahImport: { ports: spyPorts, tickMs: 50, sweepMs: 50 } });
  await app.ready();
  admin = await loginAs(app, 'admin');
});
afterAll(async () => {
  await app.close();
  rmSync(dir, { recursive: true, force: true });
});

const kuliahRules = ROUTE_PERMISSIONS.filter((r) => r.sample.startsWith('/api/kuliah/'));
const relayRules = ROUTE_PERMISSIONS.filter((r) => r.sample.startsWith('/api/sync/kuliah-relay/'));

describe('the box role', () => {
  it('lists every route of the import in the permission table', () => {
    expect(kuliahRules.map((r) => `${r.method} ${r.sample}`)).toHaveLength(10);
    expect(relayRules.map((r) => `${r.method} ${r.sample}`)).toHaveLength(10);
  });

  it('on a box that is not linked every kuliah import route answers 409 cloud_not_linked (b2 relay) and the hook 404', async () => {
    for (const rule of kuliahRules) {
      const upload = rule.method === 'POST' && rule.sample.endsWith('/jobs');
      const confirm = rule.sample.endsWith('/confirm');
      const res = await app.inject({
        method: rule.method, url: rule.sample, headers: { ...admin.headers, ...(upload ? { 'content-type': 'application/octet-stream' } : {}) },
        ...(upload ? { payload: png() } : confirm ? { payload: { sha256: 'x' } } : {}),
      });
      expect(res.statusCode, `${rule.method} ${rule.sample}`).toBe(409);
      expect(res.json()).toMatchObject({ code: 'cloud_not_linked', errors: ['Surau ini belum dipautkan ke awan MAXCOM'] });
    }
    const hook = await app.inject({ method: 'POST', url: '/api/hooks/reader', headers: { 'content-type': 'application/json', 'webhook-id': 'm1' }, payload: '{}' });
    expect(hook.statusCode).toBe(404);
  });

  it('on the box role no table row is written and no port is called', async () => {
    await new Promise((r) => setTimeout(r, 150)); // longer than the shortened timers above
    const db = app.surau.db;
    for (const t of ['kuliah_import_jobs', 'kuliah_import_usage', 'kuliah_imports', 'kuliah_import_items', 'kuliah_import_hooks']) {
      expect(Number(db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get()!.n), t).toBe(0);
    }
    expect(calls).toEqual([]);
    expect(app.kuliahImport.pipeline).toBeNull();
    expect(readdirSync(dir)).not.toContain('kuliah-import');
  });

  it('a box without a session or with a role that may not write content never reaches the import', async () => {
    const anon = await app.inject({ method: 'GET', url: '/api/kuliah/import/state', remoteAddress: '10.168.1.77' });
    expect(anon.statusCode).toBe(401);
    const ajk = await loginAs(app, 'treasurer');
    const res = await app.inject({ method: 'GET', url: '/api/kuliah/import/state', headers: ajk.headers });
    expect(res.statusCode).toBe(403);
  });
});
