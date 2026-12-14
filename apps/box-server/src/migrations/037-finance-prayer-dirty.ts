import type { DatabaseSync } from 'node:sqlite';

export const migration = { name: '037-finance-prayer-dirty', up };

/**
 * The cloud's "has news" trigger now also fires for the finance rows and the prayer rows that travel in the feed.
 * The audit-only finance rows (view, report, read, refused) are not in the list, and a row written by the box it
 * would be sent to is still skipped, so a box never wakes the cloud for what it just applied.
 * Only the trigger is replaced: no table is rewritten, and an older build keeps working with the new trigger.
 * Safe to run twice.
 */
function up(db: DatabaseSync): void {
  const on = "(SELECT value FROM sync_state WHERE key = 'worker_outbox') = '1'";
  const now = "strftime('%Y-%m-%dT%H:%M:%fZ', 'now')";
  db.exec(`
    DROP TRIGGER IF EXISTS worker_outbox_dirty;
    CREATE TRIGGER worker_outbox_dirty AFTER INSERT ON change_log
    WHEN ${on} AND (NEW.entity LIKE 'content:%' OR NEW.entity IN ('settings', 'users', 'user', 'devices', 'device',
        'finance:entry', 'finance:fund', 'finance:perihal', 'finance:month', 'finance:photo',
        'prayer:official', 'prayer:import', 'prayer:correction'))
    BEGIN
      INSERT INTO worker_outbox (kind, key, body, created_at)
        SELECT 'dirty', 'dirty/' || box_id, json_object('seq', NEW.id), ${now}
          FROM sites
         WHERE linked_at IS NOT NULL AND revoked_at IS NULL AND token_hash IS NOT NULL AND NEW.origin <> 'box:' || box_id
           AND (sites.surau_id = NEW.surau_id OR (NEW.surau_id = '*' AND NEW.entity IN ('users', 'user', 'devices', 'device')))
      ON CONFLICT(key) DO UPDATE SET
        kind = 'dirty',
        body = json_object('seq', max(NEW.id, COALESCE(json_extract(worker_outbox.body, '$.seq'), 0))),
        attempts = CASE WHEN worker_outbox.state = 'failed' THEN 0 ELSE worker_outbox.attempts END,
        next_at = CASE WHEN worker_outbox.state = 'failed' THEN '' ELSE worker_outbox.next_at END,
        state = 'pending',
        rev = worker_outbox.rev + 1;
    END;
  `);
}
