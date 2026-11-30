import { chmodSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { SURAU_ID_RE } from '@surau/core';

/** Work files of the timetable import: `<dataDir>/kuliah-import/<surauId>/<jobId>/`. Nothing in a path comes from a file or the reader. */
export const JOB_ID_RE = /^[0-9a-z]{20}$/;
export const OFF_FILE = 'kuliah-import.off';
export const PAGE_NAME_RE = /^page-[1-6]\.(png|jpg)$/;

const rootOf = (dataDir: string): string => resolve(dataDir, 'kuliah-import');

/** The folder that holds every surau's work folders. */
export const kuliahImportRoot = rootOf;

/** The folder of one surau's work files; throws unless the surau id is well formed. */
export function surauDir(dataDir: string, surauId: string): string {
  if (typeof surauId !== 'string' || !SURAU_ID_RE.test(surauId)) throw new Error('bad surau id');
  const root = rootOf(dataDir);
  const dir = resolve(root, surauId);
  if (!dir.startsWith(root + sep)) throw new Error('path escapes the work folder');
  return dir;
}

/** The folder of one job; throws unless both ids are well formed and the resolved path lies under the root. */
export function jobDir(dataDir: string, surauId: string, jobId: string): string {
  if (typeof jobId !== 'string' || !JOB_ID_RE.test(jobId)) throw new Error('bad job id');
  const base = surauDir(dataDir, surauId);
  const dir = resolve(base, jobId);
  if (!dir.startsWith(base + sep)) throw new Error('path escapes the work folder');
  return dir;
}

export function makeJobDir(dataDir: string, surauId: string, jobId: string): string {
  const dir = jobDir(dataDir, surauId, jobId);
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  try { chmodSync(dir, 0o700); } catch { /* not every file system has modes */ }
  return dir;
}

/** Removes that one job folder only. Never throws. */
export function removeJobFiles(dataDir: string, surauId: string, jobId: string): void {
  try {
    rmSync(jobDir(dataDir, surauId, jobId), { recursive: true, force: true });
  } catch { /* nothing to remove, or a bad id: nothing is touched */ }
}

/** Removes all of one surau's work folders. Never throws. */
export function removeSurauFiles(dataDir: string, surauId: string): void {
  try {
    rmSync(surauDir(dataDir, surauId), { recursive: true, force: true });
  } catch { /* nothing to remove */ }
}

export function writeJobFile(dir: string, name: string, bytes: Buffer): void {
  writeFileSync(join(dir, name), bytes, { mode: 0o600 });
}

/** A file of a job folder by a fixed name (`source.bin`, `text.txt`, a page, a face), or null when it is not there. */
export function readJobFile(dir: string, name: string): Buffer | null {
  if (!/^(source\.bin|text\.txt|page-[1-6]\.(png|jpg)|face-\d{1,2}\.jpg)$/.test(name)) return null;
  const path = join(dir, name);
  return existsSync(path) ? readFileSync(path) : null;
}

/** The feature is off while this file exists (one `existsSync`, so it works without a restart). */
export function featureOff(dataDir: string): boolean {
  return existsSync(join(dataDir, OFF_FILE));
}
