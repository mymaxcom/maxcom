import { chmodSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

/*
 * The admin's choice of the automatic framing (the one switch of the gear page): `<data>/state/auto-frame.json`, written
 * atomically, local to this Box (whether a Box can crop is a fact of this Box, so the choice is not a surau setting that
 * other Boxes would receive). `null` is "never chosen": the framing is on wherever the Box offers it.
 */

export const AUTO_FRAME_FILE_VERSION = 1;

export function autoFramePath(dataDir: string): string {
  return join(dataDir, 'state', 'auto-frame.json');
}

/** The admin's choice of the two pictures on YouTube, kept the same way: whether a Box can is a fact of that Box. */
export function youtubePipPath(dataDir: string): string {
  return join(dataDir, 'state', 'youtube-pip.json');
}

export interface AutoFramePref {
  get(): boolean | null;
  set(on: boolean): void;
}

function read(file: string): boolean | null {
  try {
    const raw: unknown = JSON.parse(readFileSync(file, 'utf8'));
    if (typeof raw !== 'object' || raw === null || (raw as { version?: unknown }).version !== AUTO_FRAME_FILE_VERSION) return null;
    const on = (raw as { on?: unknown }).on;
    return typeof on === 'boolean' ? on : null;
  } catch {
    return null;
  }
}

/** A file-backed choice; with no data folder (unit tests of the app) it lives in memory. */
export function createAutoFramePref(dataDir: string | null, pathOf: (dataDir: string) => string = autoFramePath): AutoFramePref {
  const file = dataDir === null ? null : pathOf(dataDir);
  let current: boolean | null = file === null ? null : read(file);
  return {
    get: () => current,
    set(on) {
      if (file !== null) {
        mkdirSync(dirname(file), { recursive: true });
        const tmp = `${file}.${process.pid}.tmp`;
        try {
          writeFileSync(tmp, JSON.stringify({ version: AUTO_FRAME_FILE_VERSION, on }), { mode: 0o600 });
          try {
            chmodSync(tmp, 0o600);
          } catch {
            /* a platform without modes */
          }
          renameSync(tmp, file);
        } catch (error) {
          rmSync(tmp, { force: true });
          throw error;
        }
      }
      current = on;
    },
  };
}
