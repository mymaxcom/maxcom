import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.ts';
import { setOutboxOn } from '../src/sync/workerOutbox.ts';
import { buildCloud } from './support/fakeCloud.ts';
import type { TestCloud } from './support/fakeCloud.ts';
import { insertSite } from './support/sites.ts';

const BOX = 'a1b2c3d4e5f60718';
const OTHER = 'b1b2c3d4e5f60718';
const dirs: string[] = [];
const clouds: TestCloud[] = [];
afterEach(async () => {
  for (const c of clouds.splice(0)) await c.close();
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

function addLog(db: import('node:sqlite').DatabaseSync, surau: string, entity: string, entityId: string, origin: string): void {
  db.prepare(
    `INSERT INTO change_log (surau_id, at, actor, entity, entity_id, before_json, after_json, origin, edited_at, rev)
     VALUES (?, '2026-12-01T00:00:00.000Z', 'x', ?, ?, NULL, '{}', ?, '2026-12-01T00:00:00.000Z', 'r')`,
  ).run(surau, entity, entityId, origin);
}

describe('H1: finance and prayer rows start a sync', () => {
  it('the box counts its own finance and prayer rows as pending, never audit rows or applied rows', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'surau-h1-'));
    dirs.push(dir);
    const box = buildApp(join(dir, 'box.db'), { dataDir: dir });
    try {
      const db = box.surau.db;
      const agent = box.syncAgent!;
      const base = agent.status().pendingOut;
      addLog(db, 'sdm', 'finance:view', 'v1', 'local');
      addLog(db, 'sdm', 'finance:report', 'r1', 'local');
      addLog(db, 'sdm', 'finance:entry', 'e0', 'cloud');
      addLog(db, 'sdm', 'prayer:official', 'WLY01:2027', 'cloud');
      expect(agent.status().pendingOut).toBe(base);
      addLog(db, 'sdm', 'finance:entry', 'e1', 'local');
      addLog(db, 'sdm', 'finance:month', '2026-12', 'app');
      addLog(db, 'sdm', 'prayer:official', 'WLY01:2027', 'local');
      addLog(db, 'sdm', 'prayer:correction', 'c1', 'local');
      expect(agent.status().pendingOut).toBe(base + 4);
    } finally {
      await box.close();
    }
  });

  it('the cloud marks the surau boxes dirty for finance and prayer rows, but not for audit rows or the sender box', async () => {
    const cloud = buildCloud(BOX, { workerOutbox: { auto: false } });
    clouds.push(cloud);
    const db = cloud.app.surau.db;
    insertSite(db, { boxId: BOX });
    setOutboxOn(db, true);
    const dirty = (): number => Number(db.prepare("SELECT COUNT(*) AS n FROM worker_outbox WHERE kind = 'dirty'").get()?.n ?? 0);
    addLog(db, 'sdm', 'finance:view', 'v1', 'local');
    addLog(db, 'sdm', 'finance:report', 'r1', 'local');
    addLog(db, 'sdm', 'finance:refused', 'x1', 'local');
    addLog(db, 'sdm', 'finance:entry', 'e0', `box:${BOX}`);
    addLog(db, 'sdm', 'prayer:official', 'WLY01:2027', `box:${BOX}`);
    addLog(db, 'other', 'finance:entry', 'e9', 'app');
    expect(dirty()).toBe(0);
    addLog(db, 'sdm', 'finance:entry', 'e1', 'app');
    expect(dirty()).toBe(1);
    db.exec('DELETE FROM worker_outbox');
    addLog(db, 'sdm', 'prayer:official', 'WLY01:2027', 'local');
    expect(dirty()).toBe(1);
    db.exec('DELETE FROM worker_outbox');
    addLog(db, 'sdm', 'finance:month', '2026-12', `box:${OTHER}`);
    expect(dirty()).toBe(1);
  });
});
