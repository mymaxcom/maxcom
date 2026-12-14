import type { DatabaseSync } from 'node:sqlite';

export const migration = { name: '038-live-session-sources', up };

/**
 * The record of a live names the saved video source that was its main picture and, when there was one, the small
 * picture at the start (2026.12.1). Both are source ids (`external` or `s` and eight characters), nullable and without
 * a CHECK: a row from before this reads as the old single camera. The `video` column stays `phone` or `external`
 * (migration 031's CHECK is not touched). Nothing secret.
 */
function up(db: DatabaseSync): void {
  db.exec('ALTER TABLE live_sessions ADD COLUMN source_id TEXT');
  db.exec('ALTER TABLE live_sessions ADD COLUMN small_source_id TEXT');
}
