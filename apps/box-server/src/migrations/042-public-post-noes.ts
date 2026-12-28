import type { DatabaseSync } from 'node:sqlite';

export const migration = { name: '042-public-post-noes', up };

/**
 * A "Tidak" on a post that is not marked for the website (publicItems/routes.ts), with the time it was asked, so that an
 * older "Ya" that is still being resent is refused. Kept 48 hours, on the cloud only. Safe to run twice.
 */
function up(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS public_post_noes (
      surau_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      item_id TEXT NOT NULL,
      asked_at TEXT NOT NULL,
      PRIMARY KEY (surau_id, kind, item_id)
    )
  `);
}
