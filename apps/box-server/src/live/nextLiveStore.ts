import { chmodSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { parseNextLivePatch } from '@surau/core';
import type { LiveNextLive } from '@surau/core';

/*
 * What the surau chose for its next live (package N1): picture, sound, TV, recording, the small picture, its corner and its layout. <data>/state/live-next.json,
 * written atomically, local to the Box (the choice is per Box, like the live itself). Only the keys that were chosen are
 * kept: a key left out follows its default (the TV and the picture default to on and the phone; no small picture, corner bottom right; recording starts from the
 * recording setting). The YouTube choice is not stored here: it is the surau's `liveYoutube.nextLiveOn`.
 * No address, key or login is ever in it: a picture is a source id.
 */

export type NextLiveChosen = Partial<Pick<LiveNextLive, 'picture' | 'sound' | 'tv' | 'recording' | 'small' | 'corner' | 'layout'>>;

export const NEXT_LIVE_FILE_VERSION = 1;

export function nextLivePath(dataDir: string): string {
  return join(dataDir, 'state', 'live-next.json');
}

export interface NextLiveStore {
  get(): NextLiveChosen;
  /** Merges the chosen keys and writes the file; returns what is kept now. */
  set(patch: NextLiveChosen): NextLiveChosen;
  /** Forgets the chosen keys (they follow their defaults again) and writes the file; returns what is kept now. */
  unset(keys: ReadonlyArray<keyof NextLiveChosen>): NextLiveChosen;
}

function read(file: string): NextLiveChosen {
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return {};
  }
  if (typeof raw !== 'object' || raw === null || (raw as { version?: unknown }).version !== NEXT_LIVE_FILE_VERSION) return {};
  const { version: _version, ...rest } = raw as Record<string, unknown>;
  // an unknown key or a bad value of a hand-edited file is dropped, never trusted
  const kept: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(rest)) {
    const one = parseNextLivePatch({ [k]: v });
    if (one !== null && k !== 'youtube') kept[k] = (one as Record<string, unknown>)[k];
  }
  return kept as NextLiveChosen;
}

/** A file-backed store; with no data folder (unit tests of the app) the choices live in memory. */
export function createNextLiveStore(dataDir: string | null): NextLiveStore {
  const file = dataDir === null ? null : nextLivePath(dataDir);
  let current: NextLiveChosen = file === null ? {} : read(file);
  const write = (next: NextLiveChosen): void => {
    if (file !== null) {
      mkdirSync(dirname(file), { recursive: true });
      const tmp = `${file}.${process.pid}.tmp`;
      try {
        writeFileSync(tmp, JSON.stringify({ version: NEXT_LIVE_FILE_VERSION, ...next }), { mode: 0o600 });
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
    current = next;
  };
  return {
    get: () => ({ ...current }),
    set(patch) {
      write({ ...current, ...patch });
      return { ...current };
    },
    unset(keys) {
      const next: NextLiveChosen = { ...current };
      for (const k of keys) delete next[k];
      write(next);
      return { ...current };
    },
  };
}
