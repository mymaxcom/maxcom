import type { DatabaseSync } from 'node:sqlite';

export const migration = { name: '035-live-notice', up };

/**
 * The live notice away from the surau: the surau's box pushes the public notice view (no credential, no address of a
 * camera) and the cloud keeps the latest one per surau, so a phone that is not on the surau Wi-Fi still sees that a
 * live is running. One row per surau; `updated_at` is when the cloud took it (a row older than 5 minutes reads as no
 * live). Made on every role (a box leaves it empty). Safe to run twice.
 */
function up(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS live_notice (
      surau_id TEXT NOT NULL PRIMARY KEY,
      json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )
  `);
}
