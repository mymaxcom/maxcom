import type { DatabaseSync } from 'node:sqlite';

export const migration = { name: '040-public-items', up };

/**
 * The surau website items (release 2026.12.2): one row per surau and item, each with its own code (sealed, with its
 * hash beside it; both NULL while the item is off). Made on every role; a box leaves it empty.
 *
 * Triggers, so that no write path can forget them:
 *  - `dirty` is set on the items that are on when something they publish changes (change_log, the pushed live notice,
 *    a picture arriving or leaving, a suspension, a sleep, a box linked or revoked). The publisher
 *    (publicItems/publisher.ts) reads and clears it.
 *  - a code that goes away (off, changed, surau deleted) queues the removal at the edge and drops its pending puts. A
 *    removal is queued also while the outbox is off, and waits there until it is on.
 *  - a public picture goes with its source.
 *
 * `photos` holds the picture ids of the last document queued and `doc_hash` its content. `public_pictures` keeps the
 * public version of a picture, made once per source and adjustment: `waiting` to be made, `ready`, or `failed` (also
 * the mark set before a try, so that a picture that stops the process is never tried again). The Worker outbox learns `feed_put`, `feed_photo`,
 * `feed_photo_delete` and `feed_delete`; rebuilt as in 024. Safe to run twice.
 */
function up(db: DatabaseSync): void {
  const now = "strftime('%Y-%m-%dT%H:%M:%fZ', 'now')";
  const live = 'code_hash IS NOT NULL';
  const kuliah = "item IN ('kuliah-hari-ini', 'kuliah-bulan')";
  const forget = `
      DELETE FROM worker_outbox WHERE key LIKE 'feed/' || OLD.code_hash || '/%';
      INSERT INTO worker_outbox (kind, key, body, created_at)
        VALUES ('feed_delete', 'feed/' || OLD.code_hash, '{}', ${now})
      ON CONFLICT(key) DO UPDATE SET kind = 'feed_delete', body = '{}', state = 'pending', attempts = 0, next_at = '',
        last_error = NULL, rev = worker_outbox.rev + 1;`;
  db.exec('PRAGMA legacy_alter_table = ON');
  try {
    db.exec(`
      CREATE TABLE worker_outbox_040 (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        kind TEXT NOT NULL CHECK (kind IN ('dirty', 'dev_put', 'dev_delete', 'site_put', 'site_delete', 'camera_put', 'camera_delete',
          'feed_put', 'feed_photo', 'feed_photo_delete', 'feed_delete')),
        key TEXT NOT NULL UNIQUE,
        body TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL,
        attempts INTEGER NOT NULL DEFAULT 0,
        next_at TEXT NOT NULL DEFAULT '',
        last_error TEXT,
        state TEXT NOT NULL DEFAULT 'pending' CHECK (state IN ('pending', 'failed')),
        rev INTEGER NOT NULL DEFAULT 1
      );
      INSERT INTO worker_outbox_040 (id, kind, key, body, created_at, attempts, next_at, last_error, state, rev)
        SELECT id, kind, key, body, created_at, attempts, next_at, last_error, state, rev FROM worker_outbox;
      DROP TABLE worker_outbox;
      ALTER TABLE worker_outbox_040 RENAME TO worker_outbox;
    `);
  } finally {
    db.exec('PRAGMA legacy_alter_table = OFF');
  }
  db.exec(`
    CREATE TABLE IF NOT EXISTS public_items (
      surau_id TEXT NOT NULL,
      item TEXT NOT NULL,
      code_sealed TEXT,
      code_hash TEXT UNIQUE,
      sites TEXT NOT NULL DEFAULT '[]',
      changed_at TEXT,
      published_at TEXT,
      published_month TEXT,
      dirty INTEGER NOT NULL DEFAULT 0,
      photos TEXT NOT NULL DEFAULT '[]',
      doc_hash TEXT,
      PRIMARY KEY (surau_id, item)
    );

    CREATE TABLE IF NOT EXISTS public_pictures (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      key TEXT NOT NULL UNIQUE,
      source_id TEXT NOT NULL,
      adjust TEXT,
      state TEXT NOT NULL DEFAULT 'waiting' CHECK (state IN ('waiting', 'ready', 'failed')),
      type TEXT,
      bytes BLOB
    );
    CREATE INDEX IF NOT EXISTS idx_public_pictures_source ON public_pictures (source_id);

    CREATE TRIGGER IF NOT EXISTS public_items_changed AFTER INSERT ON change_log
    WHEN NEW.entity IN ('content:kuliah', 'content:penceramah', 'content:kitab', 'settings', 'prayer_days', 'prayer:official', 'prayer:import', 'prayer:correction')
    BEGIN
      UPDATE public_items SET dirty = 1 WHERE surau_id = NEW.surau_id AND ${live} AND (
        NEW.entity = 'settings'
        OR (NEW.entity LIKE 'prayer%' AND item IN ('solat-hari-ini', 'solat-bulan'))
        OR (NEW.entity LIKE 'content:%' AND ${kuliah}));
    END;

    CREATE TRIGGER IF NOT EXISTS public_items_live_new AFTER INSERT ON live_notice
    BEGIN
      UPDATE public_items SET dirty = 1 WHERE surau_id = NEW.surau_id AND ${live} AND item = 'siaran-langsung';
    END;
    CREATE TRIGGER IF NOT EXISTS public_items_live_again AFTER UPDATE ON live_notice
    BEGIN
      UPDATE public_items SET dirty = 1 WHERE surau_id = NEW.surau_id AND ${live} AND item = 'siaran-langsung';
    END;

    CREATE TRIGGER IF NOT EXISTS public_items_picture AFTER INSERT ON surau_assets
    BEGIN
      UPDATE public_items SET dirty = 1 WHERE surau_id = NEW.surau_id AND ${live} AND ${kuliah};
    END;

    CREATE TRIGGER IF NOT EXISTS public_items_picture_gone AFTER DELETE ON surau_assets
    BEGIN
      UPDATE public_items SET dirty = 1 WHERE surau_id = OLD.surau_id AND ${live} AND ${kuliah};
      DELETE FROM public_pictures WHERE source_id = OLD.asset_id
        AND NOT EXISTS (SELECT 1 FROM surau_assets WHERE asset_id = OLD.asset_id);
    END;

    CREATE TRIGGER IF NOT EXISTS public_items_suspension AFTER UPDATE OF suspended_at, asleep_at ON suraus
    BEGIN
      UPDATE public_items SET dirty = 1 WHERE surau_id = NEW.id AND ${live};
    END;
    CREATE TRIGGER IF NOT EXISTS public_items_site_new AFTER INSERT ON sites
    BEGIN
      UPDATE public_items SET dirty = 1 WHERE surau_id = NEW.surau_id AND ${live};
    END;
    CREATE TRIGGER IF NOT EXISTS public_items_site AFTER UPDATE OF revoked_at, linked_at ON sites
    WHEN NEW.revoked_at IS NOT OLD.revoked_at OR NEW.linked_at IS NOT OLD.linked_at
    BEGIN
      UPDATE public_items SET dirty = 1 WHERE surau_id = NEW.surau_id AND ${live};
    END;

    CREATE TRIGGER IF NOT EXISTS public_items_code_changed AFTER UPDATE OF code_hash ON public_items
    WHEN OLD.code_hash IS NOT NULL AND OLD.code_hash IS NOT NEW.code_hash
    BEGIN${forget}
    END;
    CREATE TRIGGER IF NOT EXISTS public_items_row_removed AFTER DELETE ON public_items
    WHEN OLD.code_hash IS NOT NULL
    BEGIN${forget}
    END;
  `);
  // assets is created by openDb; a bare test database that lacks it has no picture to follow
  if (db.prepare("SELECT 1 AS x FROM sqlite_master WHERE type = 'table' AND name = 'assets'").get() !== undefined) {
    db.exec(`
      CREATE TRIGGER IF NOT EXISTS public_items_source_gone AFTER DELETE ON assets
      BEGIN
        DELETE FROM public_pictures WHERE source_id = OLD.id;
      END;
    `);
  }
}
