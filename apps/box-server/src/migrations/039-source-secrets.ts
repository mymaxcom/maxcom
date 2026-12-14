import type { DatabaseSync } from 'node:sqlite';

export const migration = { name: '039-source-secrets', up };

/**
 * The cloud's sealed backup of one surau's saved video sources (plan 2026.12.1, Task 10). One row per surau and
 * source; `sealed` is the AES-256-GCM value of the cloud's own key (HKDF label `source-secret`), so the database file
 * alone never shows a name or an address. A row never holds a password, a passphrase, a stream id or an inbound key.
 * A box never reads this table. The older `camera_secrets` table (one row per surau) is untouched and means the saved
 * camera `external`.
 */
function up(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS source_secrets (
      surau_id TEXT NOT NULL,
      source_id TEXT NOT NULL,
      sealed TEXT NOT NULL,
      box_id TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (surau_id, source_id)
    )
  `);
}
