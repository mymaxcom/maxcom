import type { DatabaseSync } from 'node:sqlite';
import { afterEach, describe, expect, it } from 'vitest';
import { putItem } from '../src/content/store.ts';
import { openDb } from '../src/db.ts';
import { migration } from '../src/migrations/041-public-posts.ts';

const dbs: DatabaseSync[] = [];
afterEach(() => {
  for (const d of dbs.splice(0)) d.close();
});

/** A database as 040 left it: nothing of 041, with speaker pictures already made. */
function before041(): DatabaseSync {
  const db = openDb(':memory:');
  dbs.push(db);
  for (const t of db.prepare("SELECT name FROM sqlite_master WHERE type = 'trigger' AND name LIKE 'public_posts%'").all()) db.exec(`DROP TRIGGER ${String(t.name)}`);
  db.exec('DROP TABLE public_posts; ALTER TABLE public_pictures DROP COLUMN slot');
  db.prepare("INSERT INTO public_pictures (key, source_id, adjust, state, type, bytes) VALUES ('k1', 's1', NULL, 'ready', 'image/jpeg', ?)").run(Buffer.from([1, 2, 3]));
  db.exec("INSERT INTO public_pictures (key, source_id, adjust, state) VALUES ('k2', 's2', '{}', 'waiting'), ('k3', 's3', NULL, 'failed')");
  return db;
}

const schema = (db: DatabaseSync) => db.prepare("SELECT name, sql FROM sqlite_master WHERE name LIKE 'public_%' ORDER BY name").all();

describe('041: posts marked for the website', () => {
  it('keeps the pictures 040 had, as speaker pictures, and may run twice', () => {
    const db = before041();
    const old = db.prepare('SELECT * FROM public_pictures ORDER BY id').all();
    migration.up(db);
    const rows = db.prepare('SELECT * FROM public_pictures ORDER BY id').all();
    expect(rows).toEqual(old.map((r) => ({ ...r, slot: 'penceramah' })));
    db.exec("INSERT INTO public_pictures (key, source_id, slot) VALUES ('k4', 's1', 'poster')");
    putItem(db, 'pengumuman', { id: 'n1', title: 'Satu', body: 'x', from: '2026-12-20', to: '2026-12-30', priority: 1 }, 'local', undefined, 'sdm');
    db.exec("INSERT INTO public_posts (surau_id, kind, item_id, marked_at) VALUES ('sdm', 'pengumuman', 'n1', 'x')");
    const made = schema(db);
    const all = db.prepare('SELECT * FROM public_pictures ORDER BY id').all();
    migration.up(db);
    expect(schema(db)).toEqual(made);
    expect(db.prepare('SELECT * FROM public_pictures ORDER BY id').all()).toEqual(all);
    expect(db.prepare('SELECT COUNT(*) AS n FROM public_posts').get()!.n).toBe(1);
  });

  it('refuses a mark of another kind', () => {
    const db = before041();
    migration.up(db);
    expect(() => db.exec("INSERT INTO public_posts (surau_id, kind, item_id, marked_at) VALUES ('sdm', 'kuliah', 'k1', 'x')")).toThrow();
  });
});
