import { afterEach, describe, expect, it } from 'vitest';
import type { DatabaseSync } from 'node:sqlite';
import { openDb } from '../src/db.ts';
import { trimChangeLog } from '../src/sync/trim.ts';

const dbs: DatabaseSync[] = [];
afterEach(() => { for (const d of dbs.splice(0)) d.close(); });

const NOW = new Date('2026-12-01T00:00:00.000Z');
const ago = (days: number): string => new Date(NOW.getTime() - days * 86_400_000).toISOString();

function fresh(): DatabaseSync {
  const db = openDb(':memory:');
  dbs.push(db);
  return db;
}

function add(db: DatabaseSync, surau: string, entity: string, entityId: string, days: number, after: string | null = '{}'): number {
  const r = db.prepare(
    `INSERT INTO change_log (surau_id, at, actor, entity, entity_id, before_json, after_json, origin, edited_at, rev)
     VALUES (?, ?, 'x', ?, ?, NULL, ?, 'local', ?, 'r')`,
  ).run(surau, ago(days), entity, entityId, after, ago(days));
  return Number(r.lastInsertRowid);
}

const ids = (db: DatabaseSync): number[] => db.prepare('SELECT id FROM change_log ORDER BY id').all().map((r) => Number(r.id));

describe('M6: the clean-up keeps the latest row of each item per surau', () => {
  it('a surau whose only row for an item is old keeps it when another surau has a newer row of the same item', () => {
    const db = fresh();
    const a = add(db, 'sdm', 'settings', 'language', 500);
    const b = add(db, 'surau-b', 'settings', 'language', 10);
    trimChangeLog(db, 'cloud', NOW);
    expect(ids(db)).toEqual([a, b]);
  });

  it('still removes an older row of the same item in the same surau', () => {
    const db = fresh();
    const a1 = add(db, 'sdm', 'settings', 'language', 500);
    const a2 = add(db, 'sdm', 'settings', 'language', 450);
    const b = add(db, 'surau-b', 'settings', 'language', 10);
    trimChangeLog(db, 'cloud', NOW);
    expect(ids(db)).toEqual([a2, b]);
    expect(ids(db)).not.toContain(a1);
  });
});

describe('M7: finance history is not cleaned up', () => {
  it('old finance rows (entries, month closes, audit rows) stay after the retention period', () => {
    const db = fresh();
    const m1 = add(db, 'sdm', 'finance:month', '2026-01', 600, '{"status":"closed"}');
    const late = add(db, 'sdm', 'finance:month', '2026-01', 500, '{"lateEntry":{"id":"e1"}}');
    const m2 = add(db, 'sdm', 'finance:month', '2026-01', 10, '{"status":"closed"}');
    const view = add(db, 'sdm', 'finance:view', 'entries', 700, null);
    const other = add(db, 'sdm', 'content:penceramah', 'p1', 700);
    const other2 = add(db, 'sdm', 'content:penceramah', 'p1', 5);
    trimChangeLog(db, 'cloud', NOW);
    const left = ids(db);
    expect(left).toEqual(expect.arrayContaining([m1, late, m2, view, other2]));
    expect(left).not.toContain(other);
  });
});
