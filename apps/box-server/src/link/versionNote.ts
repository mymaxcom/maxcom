import type { DatabaseSync, StatementSync } from 'node:sqlite';

/** The header a follower box sends with its calls to the main box: its own software version. */
export const LINK_VERSION_HEADER = 'x-box-version';

/** The same shape the link hello accepts for a box's release (`YYYY.M.N`), and no longer than that can be. */
const RELEASE_RE = /^\d{1,4}\.\d{1,2}\.\d{1,3}$/;
const MAX_LEN = 16;

/** The version in a header value, or null when it is missing, repeated, too long or not a version. */
export function parseBoxVersion(v: unknown): string | null {
  return typeof v === 'string' && v.length <= MAX_LEN && RELEASE_RE.test(v) ? v : null;
}

/** How many boxes' last noted versions are kept in memory per database (the oldest goes first). */
const KNOWN_CAP = 500;

interface Noter {
  update: StatementSync;
  read: StatementSync;
  /** device_id -> the version this process last found stored (or stored) for it. */
  known: Map<string, string>;
}

const noters = new WeakMap<DatabaseSync, Noter>();

function noterOf(db: DatabaseSync): Noter {
  let n = noters.get(db);
  if (n === undefined) {
    n = {
      update: db.prepare('UPDATE linked_boxes SET version = ? WHERE device_id = ? AND removed_at IS NULL AND version <> ?'),
      read: db.prepare('SELECT version FROM linked_boxes WHERE device_id = ? AND removed_at IS NULL'),
      known: new Map(),
    };
    noters.set(db, n);
  }
  return n;
}

/**
 * Keeps `linked_boxes.version` current. Called with the identity the request authenticated as: only a TV cookie
 * that is the linked box's own device token changes that box's row, and only a valid version string is stored.
 * A caller that sends none (an older follower), or anything that is not a version, leaves the stored value as it is.
 * A follower sends its version with every call: once this process has seen the stored value equal to it, the same
 * version again costs no database call at all.
 */
export function noteFollowerVersion(db: DatabaseSync, auth: { kind: string; deviceId?: string | null; via?: string } | null | undefined, header: unknown): void {
  if (auth === null || auth === undefined || auth.kind !== 'kiosk' || auth.via !== 'cookie' || typeof auth.deviceId !== 'string') return;
  const version = parseBoxVersion(header);
  if (version === null) return;
  try {
    const n = noterOf(db);
    if (n.known.get(auth.deviceId) === version) return;
    const changed = Number(n.update.run(version, auth.deviceId, version).changes) > 0;
    // nothing changed: either the row already holds this version (remember it) or there is no such row (remember nothing)
    const stored = changed ? version : (n.read.get(auth.deviceId) as { version?: unknown } | undefined)?.version;
    if (stored !== version) return;
    n.known.delete(auth.deviceId);
    n.known.set(auth.deviceId, version);
    if (n.known.size > KNOWN_CAP) {
      const oldest = n.known.keys().next().value;
      if (oldest !== undefined) n.known.delete(oldest);
    }
  } catch {
    // a missing row or table never fails the follower's call
  }
}
