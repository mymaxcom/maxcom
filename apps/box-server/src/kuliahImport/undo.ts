import type { DatabaseSync } from 'node:sqlite';
import { deleteItemIn, getItem, listItems } from '../content/store.ts';
import { bumpVersion } from '../settingsStore.ts';
import { KiError } from './confirm.ts';
import { userNameOf } from './store.ts';

export interface UndoResult { ok: true; lecturesRemoved: number; lecturersRemoved: number; lecturersKept: number }

/** The name shown for who last changed an item (`user:<id>` from the content store). */
function whoOf(db: DatabaseSync, updatedBy: unknown): string {
  if (typeof updatedBy !== 'string') return 'Pengguna';
  return updatedBy.startsWith('user:') ? userNameOf(db, updatedBy.slice(5)) : 'Pengguna';
}

/**
 * Takes an import back, in one transaction. Refused when a lecture it wrote was edited since (its stamp is no longer
 * the one this import wrote). A lecturer another lecture now uses, or that was edited, stays. Rows that were there
 * before the import are never in its list, so they are never touched. A picture stays in the asset store.
 */
export function undoImport(db: DatabaseSync, surauId: string, importId: string, actor: string, now: Date): UndoResult {
  db.exec('BEGIN IMMEDIATE');
  try {
    const rec = db.prepare('SELECT * FROM kuliah_imports WHERE surau_id = ? AND id = ?').get(surauId, importId);
    if (rec === undefined) throw new KiError(404, 'not_found');
    if (typeof rec.undone_at === 'string') throw new KiError(409, 'already_undone');
    const items = db.prepare('SELECT kind, item_id, written_at FROM kuliah_import_items WHERE surau_id = ? AND import_id = ?').all(surauId, importId)
      .map((r) => ({ kind: String(r.kind), id: String(r.item_id), writtenAt: String(r.written_at) }));

    const lectures = items.filter((x) => x.kind === 'kuliah').map((x) => ({ x, live: getItem(db, 'kuliah', x.id, surauId) })).filter((y) => y.live !== null);
    const changed = lectures.filter((y) => y.live!.updatedAt !== y.x.writtenAt)
      .sort((a, b) => a.live!.date.localeCompare(b.live!.date) || a.x.id.localeCompare(b.x.id));
    if (changed.length > 0) {
      const first = changed[0]!.live!;
      throw new KiError(409, 'undo_blocked', { itemId: first.id, date: first.date, by: whoOf(db, first.updatedBy), at: first.updatedAt ?? '' });
    }
    for (const y of lectures) deleteItemIn(db, 'kuliah', y.x.id, actor, undefined, surauId);

    const stillNamed = new Set(listItems(db, 'kuliah', {}, surauId).map((k) => k.penceramahId));
    let removed = 0;
    let kept = 0;
    for (const x of items.filter((it) => it.kind === 'penceramah')) {
      const live = getItem(db, 'penceramah', x.id, surauId);
      if (live === null) continue;
      if (stillNamed.has(x.id) || live.updatedAt !== x.writtenAt) { kept += 1; continue; }
      deleteItemIn(db, 'penceramah', x.id, actor, undefined, surauId);
      removed += 1;
    }
    db.prepare('UPDATE kuliah_imports SET undone_at = ?, undone_by = ? WHERE surau_id = ? AND id = ?').run(now.toISOString(), actor, surauId, importId);
    bumpVersion(db, surauId);
    db.exec('COMMIT');
    return { ok: true, lecturesRemoved: lectures.length, lecturersRemoved: removed, lecturersKept: kept };
  } catch (e) {
    try { db.exec('ROLLBACK'); } catch { /* already rolled back */ }
    throw e;
  }
}
