import { randomInt } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { KI_LIMITS } from '@surau/core';
import type { Draft } from '@surau/core';

export type JobStatus = 'queued' | 'reading' | 'ready' | 'failed' | 'confirmed' | 'cancelled' | 'expired';
export type JobStage = 'received' | 'pages' | 'reading' | 'matching' | 'done';
export type FileKind = 'jpeg' | 'png' | 'pdf';
export type FailureCode = 'no_timetable' | 'not_complete' | 'pdf_pages' | 'pdf_unreadable' | 'pdf_encrypted' | 'pdf_unavailable' | 'image_unreadable';

/** A page as kept on the job: file names only (never a path); `onReader` for a PDF page that was made on the reader machine. */
export interface StoredPage { index: number; mime: 'image/png' | 'image/jpeg'; width: number; height: number; name: string; onReader?: true }

export interface JobRow {
  surauId: string; id: string; status: JobStatus; stage: JobStage;
  fileName: string; kind: FileKind; sha256: string; bytes: number;
  pages: StoredPage[] | null; textLayer: boolean;
  createdBy: string; deviceId: string | null; createdAt: string; updatedAt: string; expiresAt: string;
  attempt: number; runId: string | null; runStartedAt: string | null; lastPollAt: string | null;
  failureCode: string | null; draftJson: string | null; facesJson: string | null; usageJson: string | null; importId: string | null;
}

export interface JobView {
  id: string; status: JobStatus; stage: JobStage;
  fileName: string; kind: FileKind; bytes: number; sha256: string;
  pages: { width: number; height: number }[]; createdAt: string; createdByName: string; expiresAt: string;
  failure?: { code: FailureCode; retryable: boolean; detail?: Record<string, number> };
  draft?: Draft; faces?: number; importId?: string;
  /** Number of draft rows of a ready job, sent even when the draft itself is left out. */
  rowCount?: number;
}

const ID_CHARS = '0123456789abcdefghijklmnopqrstuvwxyz';

/** A job id: 20 random characters of [0-9a-z]. */
export function newJobId(): string {
  let out = '';
  for (let i = 0; i < 20; i++) out += ID_CHARS[randomInt(ID_CHARS.length)]!;
  return out;
}

/** An import record id, in the same form. */
export const newImportId = newJobId;

function parseJson(v: unknown): unknown {
  if (typeof v !== 'string') return null;
  try { return JSON.parse(v) as unknown; } catch { return null; }
}

function rowOf(r: Record<string, unknown>): JobRow {
  const pages = parseJson(r.pages_json);
  return {
    surauId: String(r.surau_id), id: String(r.id), status: String(r.status) as JobStatus, stage: String(r.stage) as JobStage,
    fileName: String(r.file_name), kind: String(r.kind) as FileKind, sha256: String(r.sha256), bytes: Number(r.bytes),
    pages: Array.isArray(pages) ? (pages as StoredPage[]) : null, textLayer: Number(r.text_layer) === 1,
    createdBy: String(r.created_by), deviceId: typeof r.device_id === 'string' ? r.device_id : null,
    createdAt: String(r.created_at), updatedAt: String(r.updated_at), expiresAt: String(r.expires_at),
    attempt: Number(r.attempt), runId: typeof r.run_id === 'string' ? r.run_id : null,
    runStartedAt: typeof r.run_started_at === 'string' ? r.run_started_at : null,
    lastPollAt: typeof r.last_poll_at === 'string' ? r.last_poll_at : null,
    failureCode: typeof r.failure_code === 'string' ? r.failure_code : null,
    draftJson: typeof r.draft_json === 'string' ? r.draft_json : null,
    facesJson: typeof r.faces_json === 'string' ? r.faces_json : null,
    usageJson: typeof r.usage_json === 'string' ? r.usage_json : null,
    importId: typeof r.import_id === 'string' ? r.import_id : null,
  };
}

export function insertJob(db: DatabaseSync, j: { surauId: string; id: string; fileName: string; kind: FileKind; sha256: string; bytes: number; createdBy: string; deviceId: string | null; now: Date }): void {
  const at = j.now.toISOString();
  db.prepare(
    `INSERT INTO kuliah_import_jobs (surau_id, id, status, stage, file_name, kind, sha256, bytes, created_by, device_id, created_at, updated_at, expires_at)
     VALUES (?, ?, 'queued', 'received', ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(j.surauId, j.id, j.fileName, j.kind, j.sha256, j.bytes, j.createdBy, j.deviceId, at, at, new Date(j.now.getTime() + KI_LIMITS.jobTtlMs).toISOString());
}

export function insertUsage(db: DatabaseSync, surauId: string, jobId: string, now: Date): void {
  db.prepare('INSERT INTO kuliah_import_usage (surau_id, job_id, at) VALUES (?, ?, ?)').run(surauId, jobId, now.toISOString());
}

export function deleteUsage(db: DatabaseSync, surauId: string, jobId: string): void {
  db.prepare('DELETE FROM kuliah_import_usage WHERE surau_id = ? AND job_id = ?').run(surauId, jobId);
}

/** A job of this surau, else null (the id of another surau reads as unknown). */
export function getJob(db: DatabaseSync, surauId: string, id: string): JobRow | null {
  const r = db.prepare('SELECT * FROM kuliah_import_jobs WHERE surau_id = ? AND id = ?').get(surauId, id);
  return r === undefined ? null : rowOf(r);
}

/** Any surau's job by its reader run id (the webhook names only the run). */
export function getJobByRun(db: DatabaseSync, runId: string): JobRow | null {
  const r = db.prepare('SELECT * FROM kuliah_import_jobs WHERE run_id = ?').get(runId);
  return r === undefined ? null : rowOf(r);
}

export function listJobsIn(db: DatabaseSync, statuses: readonly JobStatus[]): JobRow[] {
  const marks = statuses.map(() => '?').join(', ');
  return db.prepare(`SELECT * FROM kuliah_import_jobs WHERE status IN (${marks}) ORDER BY created_at, id`).all(...statuses).map(rowOf);
}

export function activeJobOf(db: DatabaseSync, surauId: string): JobRow | null {
  const r = db.prepare("SELECT * FROM kuliah_import_jobs WHERE surau_id = ? AND status IN ('queued', 'reading') ORDER BY created_at DESC LIMIT 1").get(surauId);
  return r === undefined ? null : rowOf(r);
}

export function readyJobOf(db: DatabaseSync, surauId: string): JobRow | null {
  const r = db.prepare("SELECT * FROM kuliah_import_jobs WHERE surau_id = ? AND status = 'ready' ORDER BY created_at DESC LIMIT 1").get(surauId);
  return r === undefined ? null : rowOf(r);
}

export function countStatus(db: DatabaseSync, status: JobStatus): number {
  return Number(db.prepare('SELECT COUNT(*) AS n FROM kuliah_import_jobs WHERE status = ?').get(status)?.n ?? 0);
}

export type JobPatch = Partial<{
  status: JobStatus; stage: JobStage; pagesJson: string | null; textLayer: boolean; attempt: number; runId: string | null;
  runStartedAt: string | null; lastPollAt: string | null; failureCode: string | null; draftJson: string | null;
  facesJson: string | null; usageJson: string | null; importId: string | null; expiresAt: string;
}>;

const COLUMN: Record<keyof JobPatch, string> = {
  status: 'status', stage: 'stage', pagesJson: 'pages_json', textLayer: 'text_layer', attempt: 'attempt', runId: 'run_id',
  runStartedAt: 'run_started_at', lastPollAt: 'last_poll_at', failureCode: 'failure_code', draftJson: 'draft_json',
  facesJson: 'faces_json', usageJson: 'usage_json', importId: 'import_id', expiresAt: 'expires_at',
};

/**
 * Updates a job only while its status is one of `from` (a job cancelled or expired meanwhile is left alone).
 * Returns false when nothing changed.
 */
export function updateJobIf(db: DatabaseSync, surauId: string, id: string, from: readonly JobStatus[], patch: JobPatch, now: Date): boolean {
  const sets: string[] = ['updated_at = ?'];
  const args: Array<string | number | null> = [now.toISOString()];
  for (const key of Object.keys(patch) as Array<keyof JobPatch>) {
    const v = patch[key];
    if (v === undefined) continue;
    sets.push(`${COLUMN[key]} = ?`);
    args.push(typeof v === 'boolean' ? (v ? 1 : 0) : v);
  }
  const marks = from.map(() => '?').join(', ');
  const r = db.prepare(`UPDATE kuliah_import_jobs SET ${sets.join(', ')} WHERE surau_id = ? AND id = ? AND status IN (${marks})`).run(...args, surauId, id, ...from);
  return Number(r.changes) > 0;
}

/** The failure a job shows the app. Every reader problem is the one plain "could not read, try again". */
export function failureView(row: JobRow): JobView['failure'] | undefined {
  const code = row.failureCode;
  if (code === null) return undefined;
  const usage = parseJson(row.usageJson);
  const detail = typeof usage === 'object' && usage !== null && typeof (usage as { failureDetail?: unknown }).failureDetail === 'object'
    ? ((usage as { failureDetail: Record<string, number> }).failureDetail)
    : undefined;
  const fixed: Record<string, FailureCode> = {
    no_timetable: 'no_timetable', pdf_pages: 'pdf_pages', pdf_unreadable: 'pdf_unreadable', pdf_encrypted: 'pdf_encrypted',
    pdf_unavailable: 'pdf_unavailable', image_unreadable: 'image_unreadable', pdf_timeout: 'pdf_unreadable', image_too_large: 'image_unreadable',
  };
  const shown = fixed[code];
  if (shown !== undefined) return { code: shown, retryable: false, ...(detail !== undefined ? { detail } : {}) };
  return { code: 'not_complete', retryable: row.attempt < KI_LIMITS.maxRetries && row.pages !== null };
}

export function userNameOf(db: DatabaseSync, createdBy: string): string {
  const r = db.prepare('SELECT name FROM users WHERE id = ?').get(createdBy);
  return r !== undefined && typeof r.name === 'string' ? r.name : 'Pengguna';
}

export function viewOf(db: DatabaseSync, row: JobRow, withDraft: boolean): JobView {
  const failure = row.status === 'failed' ? failureView(row) : undefined;
  const faces = parseJson(row.facesJson);
  const view: JobView = {
    id: row.id, status: row.status, stage: row.stage, fileName: row.fileName, kind: row.kind, bytes: row.bytes, sha256: row.sha256,
    pages: (row.pages ?? []).map((p) => ({ width: p.width, height: p.height })),
    createdAt: row.createdAt, createdByName: userNameOf(db, row.createdBy), expiresAt: row.expiresAt,
  };
  if (failure !== undefined) view.failure = failure;
  if (withDraft && row.status === 'ready' && row.draftJson !== null) {
    const draft = parseJson(row.draftJson);
    if (draft !== null) view.draft = draft as Draft;
    view.faces = Array.isArray(faces) ? faces.length : 0;
  }
  if (row.status === 'ready' && row.draftJson !== null) {
    const rows = (parseJson(row.draftJson) as { rows?: unknown } | null)?.rows;
    if (Array.isArray(rows)) view.rowCount = rows.length;
  }
  if (row.importId !== null) view.importId = row.importId;
  return view;
}
