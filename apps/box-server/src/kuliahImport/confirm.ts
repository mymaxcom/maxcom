import type { DatabaseSync } from 'node:sqlite';
import { KI_LIMITS, cleanText, dateOf, newId, tzOf } from '@surau/core';
import type { Draft, KiSlot } from '@surau/core';
import { ContentError, getItem, listItems, putItemIn } from '../content/store.ts';
import { bumpVersion, getSettings } from '../settingsStore.ts';
import { StorageFullError, putSurauAsset } from '../surau/storage.ts';
import { jobDir, readJobFile, removeJobFiles } from './files.ts';
import { getJob, newImportId } from './store.ts';

/** A refusal with the code and detail the route sends. */
export class KiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly detail?: Record<string, string | number>;
  constructor(status: number, code: string, detail?: Record<string, string | number>) {
    super(code);
    this.name = 'KiError';
    this.status = status;
    this.code = code;
    if (detail !== undefined) this.detail = detail;
  }
}

export interface ConfirmBody {
  sha256: string;
  newLecturers: { key: string; name: string; faceIndex?: number }[];
  rows: { id: string; date: string; slot: KiSlot; time: string; label: string; topic?: string; lecturer: { id: string } | { newKey: string } }[];
}

export interface ConfirmResult { importId: string; lectures: number; newLecturers: number; skippedDuplicate: number; dateFrom: string; dateTo: string; repeated: boolean }

const SLOTS: readonly string[] = ['subuh', 'zohor', 'asar', 'maghrib', 'isyak', 'lain'];
const KEY_RE = /^[a-z0-9]{1,8}$/;
const ROW_ID_RE = /^r\d{1,3}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_NEW_LECTURERS = 40;
const MAX_ROWS = 120;
const DATE_WINDOW_DAYS = 400;

const isPlain = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const invalid = (field: string, row?: string): KiError => new KiError(400, 'invalid', { field, ...(row !== undefined ? { row } : {}) });

/** The day number of an ISO date, or null when it is not a real calendar date. */
function dayNumber(date: unknown): number | null {
  if (typeof date !== 'string' || !DATE_RE.test(date)) return null;
  const y = Number(date.slice(0, 4));
  const m = Number(date.slice(5, 7));
  const d = Number(date.slice(8, 10));
  const t = Date.UTC(y, m - 1, d);
  const back = new Date(t);
  if (back.getUTCFullYear() !== y || back.getUTCMonth() !== m - 1 || back.getUTCDate() !== d) return null;
  return t / 86_400_000;
}

/** The body, field by field. Unknown keys are ignored and never copied. */
export function parseConfirmBody(body: unknown): ConfirmBody {
  if (!isPlain(body)) throw invalid('body');
  if (typeof body.sha256 !== 'string') throw invalid('sha256');
  if (!Array.isArray(body.newLecturers) || body.newLecturers.length > MAX_NEW_LECTURERS) throw invalid('newLecturers');
  if (!Array.isArray(body.rows) || body.rows.length > MAX_ROWS) throw invalid('rows');
  const newLecturers: ConfirmBody['newLecturers'] = [];
  const keys = new Set<string>();
  for (const n of body.newLecturers as unknown[]) {
    if (!isPlain(n) || typeof n.key !== 'string' || !KEY_RE.test(n.key) || keys.has(n.key)) throw invalid('newLecturers');
    if (typeof n.name !== 'string') throw invalid('newLecturers');
    if (n.faceIndex !== undefined && (!Number.isInteger(n.faceIndex) || (n.faceIndex as number) < 0 || (n.faceIndex as number) >= MAX_NEW_LECTURERS)) throw invalid('faceIndex');
    keys.add(n.key);
    newLecturers.push({ key: n.key, name: n.name, ...(n.faceIndex !== undefined ? { faceIndex: n.faceIndex as number } : {}) });
  }
  const rows: ConfirmBody['rows'] = [];
  const ids = new Set<string>();
  for (const r of body.rows as unknown[]) {
    if (!isPlain(r) || typeof r.id !== 'string' || !ROW_ID_RE.test(r.id) || ids.has(r.id)) throw invalid('rows');
    ids.add(r.id);
    if (typeof r.date !== 'string') throw invalid('date', r.id);
    if (typeof r.slot !== 'string' || !SLOTS.includes(r.slot)) throw invalid('slot', r.id);
    if (typeof r.time !== 'string' || !TIME_RE.test(r.time)) throw invalid('time', r.id);
    if (typeof r.label !== 'string') throw invalid('label', r.id);
    if (r.topic !== undefined && r.topic !== null && typeof r.topic !== 'string') throw invalid('topic', r.id);
    const l = r.lecturer;
    let lecturer: { id: string } | { newKey: string };
    if (isPlain(l) && typeof l.id === 'string' && l.id !== '' && l.id.length <= 100 && l.newKey === undefined) lecturer = { id: l.id };
    else if (isPlain(l) && typeof l.newKey === 'string' && KEY_RE.test(l.newKey) && l.id === undefined) lecturer = { newKey: l.newKey };
    else throw invalid('lecturer', r.id);
    rows.push({ id: r.id, date: r.date, slot: r.slot as KiSlot, time: r.time, label: r.label, ...(typeof r.topic === 'string' ? { topic: r.topic } : {}), lecturer });
  }
  return { sha256: body.sha256, newLecturers, rows };
}

export interface ConfirmInput {
  db: DatabaseSync; dataDir: string; surauId: string; jobId: string; body: unknown;
  actor: string; actorName: string; deviceId: string | null; now: Date;
}

interface Checked {
  id: string; date: string; slot: KiSlot; time: string; label: string; topic: string;
  lecturer: { id: string } | { newKey: string };
}

function recordResult(db: DatabaseSync, surauId: string, jobId: string): ConfirmResult | null {
  const r = db.prepare('SELECT * FROM kuliah_imports WHERE surau_id = ? AND job_id = ?').get(surauId, jobId);
  if (r === undefined) return null;
  return {
    importId: String(r.id), lectures: Number(r.lectures), newLecturers: Number(r.new_lecturers), skippedDuplicate: Number(r.skipped_duplicate),
    dateFrom: String(r.date_from), dateTo: String(r.date_to), repeated: true,
  };
}

/**
 * Writes what the member confirmed: new lecturers (with their pictures) and the lectures, through the content store
 * (so `validateContent` and the change log run), one import record and one item list, all in ONE transaction. Confirm
 * is idempotent: a job already confirmed answers its stored result and writes nothing. Nothing of the draft is trusted:
 * every row is checked again from the body, and a row's lecturer must be a live one of THIS surau or a new one named
 * in the body. The uploaded file and the pictures are removed after the commit.
 */
export function confirmJob(i: ConfirmInput): ConfirmResult {
  const { db, dataDir, surauId, jobId } = i;
  db.exec('BEGIN IMMEDIATE');
  let committed: ConfirmResult;
  try {
    const job = getJob(db, surauId, jobId);
    if (job === null) throw new KiError(404, 'not_found');
    if (job.status === 'confirmed') {
      const stored = recordResult(db, surauId, jobId);
      if (stored !== null) {
        db.exec('ROLLBACK');
        return stored;
      }
      throw new KiError(409, 'not_ready');
    }
    if (job.status === 'expired') throw new KiError(409, 'expired');
    if (job.status !== 'ready' || job.draftJson === null) throw new KiError(409, 'not_ready');
    if (job.expiresAt <= i.now.toISOString()) throw new KiError(409, 'expired');
    if (typeof (i.body as { sha256?: unknown } | null)?.sha256 === 'string' && (i.body as { sha256: string }).sha256 !== job.sha256) throw new KiError(400, 'sha_mismatch');
    const body = parseConfirmBody(i.body);
    if (body.sha256 !== job.sha256) throw new KiError(400, 'sha_mismatch');

    let draft: Draft;
    try { draft = JSON.parse(job.draftJson) as Draft; } catch { throw new KiError(409, 'not_ready'); }
    const draftRows = new Map(draft.rows.map((r) => [r.id, r]));
    let faces = 0;
    try { const f = JSON.parse(job.facesJson ?? '[]') as unknown; faces = Array.isArray(f) ? f.length : 0; } catch { faces = 0; }

    const today = dateOf(i.now, tzOf(getSettings(db, surauId)));
    const todayNo = dayNumber(today) ?? 0;
    const newByKey = new Map<string, ConfirmBody['newLecturers'][number] & { name: string }>();
    for (const n of body.newLecturers) {
      const name = cleanText(n.name, KI_LIMITS.lecturer);
      if (Array.from(name).length < 3) throw invalid('name');
      if (n.faceIndex !== undefined && n.faceIndex >= faces) throw invalid('faceIndex');
      newByKey.set(n.key, { ...n, name });
    }

    const checked: Checked[] = [];
    for (const r of body.rows) {
      const dr = draftRows.get(r.id);
      if (dr === undefined || !dr.isLecture) throw invalid('id', r.id);
      const no = dayNumber(r.date);
      if (no === null || Math.abs(no - todayNo) > DATE_WINDOW_DAYS) throw invalid('date', r.id);
      const label = cleanText(r.label, KI_LIMITS.label);
      if (label === '') throw invalid('label', r.id);
      const topic = cleanText(r.topic ?? '', KI_LIMITS.topic);
      if ('newKey' in r.lecturer) {
        if (!newByKey.has(r.lecturer.newKey)) throw invalid('lecturer', r.id);
      } else if (getItem(db, 'penceramah', r.lecturer.id, surauId) === null) {
        // gone since the review, or never this surau's: the same answer
        throw new KiError(409, 'row_blocked', { row: r.id });
      }
      checked.push({ id: r.id, date: r.date, slot: r.slot, time: r.time, label, topic, lecturer: r.lecturer });
    }

    // duplicates, against what the surau holds now and among the rows themselves: skipped and counted, never an error
    // a cancelled (batal) lecture is not a duplicate; two "lain" lectures of one lecturer on one day differ by their time
    const slotKey = (date: string, slot: string, time: string): string => `${date}|${slot}${slot === 'lain' ? `@${time}` : ''}`;
    const liveKeys = new Set(listItems(db, 'kuliah', {}, surauId)
      .filter((k) => k.status !== 'batal')
      .map((k) => `${slotKey(k.date, k.slot, k.time)}|${k.penceramahId}`));
    const seen = new Set<string>();
    const keep: Checked[] = [];
    let skipped = 0;
    for (const r of checked) {
      const who = 'id' in r.lecturer ? `id:${r.lecturer.id}` : `new:${r.lecturer.newKey}`;
      const own = `${slotKey(r.date, r.slot, r.time)}|${who}`;
      const dup = ('id' in r.lecturer && liveKeys.has(`${slotKey(r.date, r.slot, r.time)}|${r.lecturer.id}`)) || seen.has(own);
      if (dup) { skipped += 1; continue; }
      seen.add(own);
      keep.push(r);
    }
    if (keep.length === 0) throw new KiError(409, 'nothing_to_save');

    const at = i.now.toISOString();
    const importId = newImportId();
    const written: { kind: 'kuliah' | 'penceramah'; id: string; at: string }[] = [];
    const dir = jobDir(dataDir, surauId, jobId);

    // new lecturers first (the lectures refer to them); only those a kept row uses
    const idOfKey = new Map<string, string>();
    for (const n of body.newLecturers) {
      if (!keep.some((r) => 'newKey' in r.lecturer && r.lecturer.newKey === n.key)) continue;
      const mine = newByKey.get(n.key)!;
      let photoAssetId: string | undefined;
      if (mine.faceIndex !== undefined) {
        const jpeg = readJobFile(dir, `face-${mine.faceIndex}.jpg`);
        if (jpeg !== null) {
          try {
            photoAssetId = putSurauAsset(db, dataDir, jpeg, 'image/jpeg', i.actor, surauId).id;
          } catch (e) {
            if (e instanceof StorageFullError) throw new KiError(413, 'storage_full');
            throw e;
          }
        }
      }
      const id = newId();
      try {
        const put = putItemIn(db, 'penceramah', { id, name: mine.name, ...(photoAssetId !== undefined ? { photoAssetId } : {}) }, i.actor, undefined, surauId);
        written.push({ kind: 'penceramah', id, at: put.item.updatedAt ?? at });
      } catch (e) {
        if (e instanceof ContentError) throw new KiError(400, 'invalid', { field: 'name' });
        throw e;
      }
      idOfKey.set(n.key, id);
    }
    for (const r of keep) {
      const id = newId();
      const penceramahId = 'id' in r.lecturer ? r.lecturer.id : idOfKey.get(r.lecturer.newKey)!;
      try {
        const put = putItemIn(db, 'kuliah', {
          id, date: r.date, slot: r.slot, time: r.time, label: r.label, penceramahId, ...(r.topic !== '' ? { topic: r.topic } : {}), status: 'aktif',
        }, i.actor, undefined, surauId);
        written.push({ kind: 'kuliah', id, at: put.item.updatedAt ?? at });
      } catch (e) {
        if (e instanceof ContentError) throw new KiError(400, 'invalid', { row: r.id });
        throw e;
      }
    }

    const dates = keep.map((r) => r.date).sort();
    const lectures = keep.length;
    const newLecturers = idOfKey.size;
    db.prepare(
      `INSERT INTO kuliah_imports (surau_id, id, job_id, file_name, sha256, lectures, new_lecturers, skipped_duplicate, date_from, date_to, actor, actor_name, device_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(surauId, importId, jobId, job.fileName, job.sha256, lectures, newLecturers, skipped, dates[0]!, dates[dates.length - 1]!, i.actor, i.actorName, i.deviceId, at);
    const item = db.prepare('INSERT INTO kuliah_import_items (surau_id, import_id, kind, item_id, written_at) VALUES (?, ?, ?, ?, ?)');
    for (const w of written) item.run(surauId, importId, w.kind, w.id, w.at);
    db.prepare("UPDATE kuliah_import_jobs SET status = 'confirmed', stage = 'done', import_id = ?, draft_json = NULL, faces_json = NULL, updated_at = ? WHERE surau_id = ? AND id = ?").run(importId, at, surauId, jobId);
    bumpVersion(db, surauId);
    db.exec('COMMIT');
    committed = { importId, lectures, newLecturers, skippedDuplicate: skipped, dateFrom: dates[0]!, dateTo: dates[dates.length - 1]!, repeated: false };
  } catch (e) {
    try { db.exec('ROLLBACK'); } catch { /* already rolled back */ }
    throw e;
  }
  // the uploaded file and the pictures go once the rows are safe
  removeJobFiles(dataDir, surauId, jobId);
  return committed;
}
