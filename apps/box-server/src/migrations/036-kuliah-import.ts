import type { DatabaseSync } from 'node:sqlite';

export const migration = { name: '036-kuliah-import', up };

/**
 * The lecture timetable import (cloud use only, never fed to sync): the jobs, the usage that counts against the
 * quota, the import records that can be undone, what each import wrote, and the webhook ids already seen. Made on
 * every role (a box leaves them empty). Safe to run twice.
 */
function up(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS kuliah_import_jobs (
      surau_id TEXT NOT NULL,
      id TEXT NOT NULL,
      status TEXT NOT NULL,
      stage TEXT NOT NULL,
      file_name TEXT NOT NULL,
      kind TEXT NOT NULL,
      sha256 TEXT NOT NULL,
      bytes INTEGER NOT NULL,
      pages_json TEXT,
      text_layer INTEGER NOT NULL DEFAULT 0,
      created_by TEXT NOT NULL,
      device_id TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      attempt INTEGER NOT NULL DEFAULT 0,
      run_id TEXT,
      run_started_at TEXT,
      last_poll_at TEXT,
      failure_code TEXT,
      draft_json TEXT,
      faces_json TEXT,
      usage_json TEXT,
      import_id TEXT,
      PRIMARY KEY (surau_id, id)
    );
    CREATE INDEX IF NOT EXISTS idx_kij_status ON kuliah_import_jobs (status);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_kij_run ON kuliah_import_jobs (run_id) WHERE run_id IS NOT NULL;

    CREATE TABLE IF NOT EXISTS kuliah_import_usage (
      surau_id TEXT NOT NULL,
      job_id TEXT NOT NULL,
      at TEXT NOT NULL,
      PRIMARY KEY (surau_id, job_id)
    );
    CREATE INDEX IF NOT EXISTS idx_kiu_at ON kuliah_import_usage (at);

    CREATE TABLE IF NOT EXISTS kuliah_imports (
      surau_id TEXT NOT NULL,
      id TEXT NOT NULL,
      job_id TEXT NOT NULL,
      file_name TEXT NOT NULL,
      sha256 TEXT NOT NULL,
      lectures INTEGER NOT NULL,
      new_lecturers INTEGER NOT NULL,
      skipped_duplicate INTEGER NOT NULL,
      date_from TEXT NOT NULL,
      date_to TEXT NOT NULL,
      actor TEXT NOT NULL,
      actor_name TEXT NOT NULL,
      device_id TEXT,
      created_at TEXT NOT NULL,
      undone_at TEXT,
      undone_by TEXT,
      PRIMARY KEY (surau_id, id)
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_ki_job ON kuliah_imports (surau_id, job_id);

    CREATE TABLE IF NOT EXISTS kuliah_import_items (
      surau_id TEXT NOT NULL,
      import_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      item_id TEXT NOT NULL,
      written_at TEXT NOT NULL,
      PRIMARY KEY (surau_id, import_id, kind, item_id)
    );

    CREATE TABLE IF NOT EXISTS kuliah_import_hooks (
      id TEXT PRIMARY KEY,
      at TEXT NOT NULL
    );
  `);
}
