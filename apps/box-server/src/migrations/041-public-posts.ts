import type { DatabaseSync } from 'node:sqlite';

export const migration = { name: '041-public-posts', up };

/**
 * The `hebahan` website item: the posters, special programmes and announcements a surau shows on its website. A row in
 * `public_posts` means "show this one"; no row means no, which is the start for every post. Kept on the cloud only (a
 * box leaves it empty) and never part of the content itself, so an older box or app cannot lose or change it.
 *
 * Triggers: the item is marked to be published again when a mark, one of the three kinds, or a picture changes, and a
 * post that is deleted loses its mark (one that comes back starts at no). `public_pictures.slot` says which kind of
 * picture was made: a poster is kept larger than a speaker. Safe to run twice.
 */
function up(db: DatabaseSync): void {
  const kinds = "('poster', 'programKhas', 'pengumuman')";
  const dirty = (surau: string): string => `UPDATE public_items SET dirty = 1 WHERE surau_id = ${surau} AND code_hash IS NOT NULL AND item = 'hebahan';`;
  const unmark = 'DELETE FROM public_posts WHERE surau_id = OLD.surau_id AND kind = OLD.kind AND item_id = OLD.id;';
  if (db.prepare("SELECT 1 AS x FROM pragma_table_info('public_pictures') WHERE name = 'slot'").get() === undefined) {
    db.exec("ALTER TABLE public_pictures ADD COLUMN slot TEXT NOT NULL DEFAULT 'penceramah'");
  }
  db.exec(`
    CREATE TABLE IF NOT EXISTS public_posts (
      surau_id TEXT NOT NULL,
      kind TEXT NOT NULL CHECK (kind IN ${kinds}),
      item_id TEXT NOT NULL,
      marked_at TEXT NOT NULL,
      PRIMARY KEY (surau_id, kind, item_id)
    );

    CREATE TRIGGER IF NOT EXISTS public_posts_marked AFTER INSERT ON public_posts
    BEGIN ${dirty('NEW.surau_id')} END;
    CREATE TRIGGER IF NOT EXISTS public_posts_unmarked AFTER DELETE ON public_posts
    BEGIN ${dirty('OLD.surau_id')} END;

    CREATE TRIGGER IF NOT EXISTS public_posts_changed AFTER INSERT ON change_log
    WHEN NEW.entity IN ('content:poster', 'content:programKhas', 'content:pengumuman')
    BEGIN ${dirty('NEW.surau_id')} END;

    CREATE TRIGGER IF NOT EXISTS public_posts_picture AFTER INSERT ON surau_assets
    BEGIN ${dirty('NEW.surau_id')} END;
    CREATE TRIGGER IF NOT EXISTS public_posts_picture_gone AFTER DELETE ON surau_assets
    BEGIN ${dirty('OLD.surau_id')} END;

    CREATE TRIGGER IF NOT EXISTS public_posts_deleted AFTER UPDATE OF deleted_at ON content_items
    WHEN NEW.deleted_at IS NOT NULL AND OLD.kind IN ${kinds}
    BEGIN ${unmark} END;
    CREATE TRIGGER IF NOT EXISTS public_posts_removed AFTER DELETE ON content_items
    WHEN OLD.kind IN ${kinds}
    BEGIN ${unmark} END;
  `);
}
