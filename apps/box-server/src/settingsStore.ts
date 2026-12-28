import type { DatabaseSync } from 'node:sqlite';
import { MAX_TVS, PACKS_MAX_BYTES, THEME_STYLE_MAX_BYTES, decide, isFeatureKey, isoInstantMs, offsetMinutes, resolveSettings, tvCount, tzOf, validateFeatureSettings } from '@surau/core';
import type { FeatureKey, FeatureSettings, FieldStamp, Settings } from '@surau/core';
import { deviceOfRev, revOf } from './sync/meta.ts';
import type { ChangeMeta } from './sync/meta.ts';

export class SettingsError extends Error {
  readonly errors: string[];

  constructor(errors: string[]) {
    super(errors.length > 0 ? errors.join('; ') : 'invalid settings');
    this.name = 'SettingsError';
    this.errors = errors;
  }
}

type Plain = Record<string, unknown>;
type Stored = Partial<Record<string, Partial<FeatureSettings>>>;

const isPlain = (v: unknown): v is Plain =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

/** Settings whose object value is one thing (an adjusted image) and replaces the old value whole. */
const ATOMIC_KEYS: ReadonlySet<string> = new Set(['logo']);
/** Row-level maps (`themeStyle.styles`, `themeStyle.packs`, `tvProfiles.tvs`) whose every entry (one theme, one pack, one TV) is atomic, so two editors on different entries never erase each other. A removed TV stays as `null` so the removal syncs. */
const ENTRY_MAPS: ReadonlySet<string> = new Set(['styles', 'packs', 'tvs']);

/** A key that holds one whole value; `path` is the dot path of the value, `key` its own name. */
const isAtomic = (path: string, key: string): boolean => ATOMIC_KEYS.has(key) || ENTRY_MAPS.has(path.split('.')[0]!) && path.includes('.') && path.split('.').length === 2;

function deepMerge(base: Plain, patch: Plain, prefix = ''): Plain {
  const out: Plain = { ...base };
  for (const [key, value] of Object.entries(patch)) {
    const path = prefix === '' ? key : `${prefix}.${key}`;
    const current = out[key];
    out[key] = isPlain(value) && isPlain(current) && !isAtomic(path, key) ? deepMerge(current, value, path) : clone(value);
  }
  return out;
}

function readStored(db: DatabaseSync, surauId: string): Stored {
  const out: Stored = {};
  const rows = db.prepare('SELECT feature, json FROM settings WHERE surau_id = ?').all(surauId);
  for (const row of rows) {
    const feature = row.feature;
    const json = row.json;
    if (typeof feature !== 'string' || typeof json !== 'string') continue;
    try {
      const parsed: unknown = JSON.parse(json);
      if (isPlain(parsed)) out[feature] = parsed as Partial<FeatureSettings>;
    } catch {
      // A corrupt row is skipped, not thrown.
    }
  }
  return out;
}

function readFeatureRow(db: DatabaseSync, key: FeatureKey, surauId: string): Plain | undefined {
  const row = db.prepare('SELECT json FROM settings WHERE surau_id = ? AND feature = ?').get(surauId, key);
  if (row === undefined || typeof row.json !== 'string') return undefined;
  try {
    const parsed: unknown = JSON.parse(row.json);
    return isPlain(parsed) ? parsed : undefined;
  } catch {
    return undefined;
  }
}

export function getSettings(db: DatabaseSync, surauId: string): Settings {
  return resolveSettings(readStored(db, surauId));
}

export function getVersion(db: DatabaseSync, surauId: string): number {
  const row = db.prepare('SELECT value FROM meta WHERE surau_id = ? AND key = ?').get(surauId, 'version');
  const value = row !== undefined && typeof row.value === 'string' ? Number(row.value) : 0;
  return Number.isFinite(value) ? Math.trunc(value) : 0;
}

export function bumpVersion(db: DatabaseSync, surauId: string): number {
  const next = getVersion(db, surauId) + 1;
  db.prepare(
    'INSERT INTO meta (surau_id, key, value) VALUES (?, ?, ?) ON CONFLICT(surau_id, key) DO UPDATE SET value = excluded.value',
  ).run(surauId, 'version', String(next));
  return next;
}

export type FieldStamps = Record<string, FieldStamp>;

/**
 * Dot-joined paths of every field of a settings value; an atomic key (the logo), one entry of a row-level map
 * (`styles.<theme>`, `packs.<name>`) and any non-object value is one field.
 */
export function leafPaths(value: Plain, prefix = ''): string[] {
  const out: string[] = [];
  for (const [key, v] of Object.entries(value)) {
    const path = prefix === '' ? key : `${prefix}.${key}`;
    if (isPlain(v) && !isAtomic(path, key) && Object.keys(v).length > 0) out.push(...leafPaths(v, path));
    else out.push(path);
  }
  return out;
}

function getPath(value: Plain, path: string): unknown {
  let cur: unknown = value;
  for (const k of path.split('.')) {
    if (!isPlain(cur)) return undefined;
    cur = cur[k];
  }
  return cur;
}

function setPath(target: Plain, path: string, v: unknown): void {
  const keys = path.split('.');
  let cur = target;
  for (const k of keys.slice(0, -1)) {
    const next = cur[k];
    if (isPlain(next)) cur = next;
    else {
      const made: Plain = {};
      cur[k] = made;
      cur = made;
    }
  }
  cur[keys[keys.length - 1]!] = clone(v);
}

const beats = (a: FieldStamp, b: FieldStamp): boolean =>
  decide({ kind: 'settings.put', current: { rev: '', editedAt: b.editedAt, deviceId: b.deviceId, deletedAt: null }, op: a }).apply;

/** The stamps of a stored row, with every field the row holds covered (a field without a stamp takes the row's own). */
export function readFieldStamps(db: DatabaseSync, key: string, surauId: string): FieldStamps {
  const row = db.prepare('SELECT json, rev, edited_at, updated_at, field_stamps FROM settings WHERE surau_id = ? AND feature = ?').get(surauId, key);
  if (row === undefined) return {};
  const fallback: FieldStamp = {
    editedAt: typeof row.edited_at === 'string' ? row.edited_at : String(row.updated_at),
    deviceId: deviceOfRev(typeof row.rev === 'string' ? row.rev : null) ?? 'local',
  };
  const out: FieldStamps = {};
  try {
    const parsed: unknown = JSON.parse(String(row.json));
    if (isPlain(parsed)) for (const p of leafPaths(parsed)) out[p] = fallback;
  } catch {
    return {};
  }
  if (typeof row.field_stamps === 'string') {
    try {
      const st: unknown = JSON.parse(row.field_stamps);
      if (isPlain(st)) {
        // A stamp kept for a whole map (`styles`, from before each theme was its own field) covers the entries that have none of their own.
        for (const map of ENTRY_MAPS) {
          const old = st[map];
          if (isPlain(old) && typeof old.editedAt === 'string' && typeof old.deviceId === 'string') {
            for (const p of Object.keys(out)) if (p.startsWith(`${map}.`) && !(p in st)) out[p] = { editedAt: old.editedAt, deviceId: old.deviceId };
          }
        }
        for (const [p, v] of Object.entries(st)) {
          if (p in out && isPlain(v) && typeof v.editedAt === 'string' && typeof v.deviceId === 'string') {
            out[p] = { editedAt: v.editedAt, deviceId: v.deviceId };
          }
        }
      }
    } catch {
      // corrupt stamps fall back to the row's own
    }
  }
  return out;
}

const STAMP_PATH = /^[A-Za-z0-9_.-]{1,200}$/;
const STAMP_DEVICE = /^[A-Za-z0-9_-]{1,100}$/;

/**
 * Check field stamps that arrived from outside: at most 500, plain paths, an ISO time (normalized through
 * `normalise`, which clamps the future) and a plain device id each. Null when anything is off.
 */
export function sanitizeStamps(raw: unknown, normalise: (t: string) => string): FieldStamps | null {
  if (!isPlain(raw)) return null;
  const entries = Object.entries(raw);
  if (entries.length > 500) return null;
  const out: FieldStamps = {};
  for (const [path, v] of entries) {
    if (!STAMP_PATH.test(path) || !isPlain(v)) return null;
    if (Object.keys(v).some((k) => k !== 'editedAt' && k !== 'deviceId')) return null;
    if (typeof v.editedAt !== 'string' || isoInstantMs(v.editedAt) === null) return null;
    if (typeof v.deviceId !== 'string' || !STAMP_DEVICE.test(v.deviceId)) return null;
    out[path] = { editedAt: normalise(v.editedAt), deviceId: v.deviceId };
  }
  return out;
}

/** The patch without the fields that already hold exactly that value in the stored row. A non-object patch is returned as it is. */
function withoutUnchanged(patch: unknown, stored: Plain | undefined): unknown {
  if (!isPlain(patch) || stored === undefined) return patch;
  const out: Plain = {};
  for (const path of leafPaths(patch)) {
    const mine = getPath(patch, path);
    if (JSON.stringify(mine) === JSON.stringify(getPath(stored, path))) continue;
    setPath(out, path, mine);
  }
  return out;
}

/** G3: a device's clock may be off by at most this much and still be corrected; a larger offset is cut to it. */
export const MAX_CLOCK_OFFSET_MS = 24 * 3_600_000;

/**
 * G3: the stamp of a device's edit, corrected by the device's own measure of its clock (`clockOffsetMs` on the body
 * of `POST /api/sync/ops`: the box clock minus the device clock). A phone whose clock is behind no longer loses its
 * save to an older stored value. The offset is bounded, and the stamp never passes the box's own clock, so an offset
 * cannot buy more than a fresh edit made now would. Anything that is not a whole number leaves the stamp as it is.
 */
export function correctedStamp(editedAt: string, clockOffsetMs: unknown, now: Date): string {
  const t = Date.parse(editedAt);
  if (typeof clockOffsetMs !== 'number' || !Number.isInteger(clockOffsetMs) || clockOffsetMs === 0 || Number.isNaN(t)) return editedAt;
  const offset = Math.max(-MAX_CLOCK_OFFSET_MS, Math.min(MAX_CLOCK_OFFSET_MS, clockOffsetMs));
  return new Date(Math.min(t + offset, now.getTime())).toISOString();
}

/**
 * G8: a replicated entry from a newer box or cloud may carry a setting this version does not know. The unknown
 * fields are left out and the rest of the entry lands, instead of the whole entry being refused. Returns the patch
 * without the paths the validator named as unknown, or null when there is none to drop.
 */
function withoutUnknown(patch: unknown, errors: readonly string[]): Plain | null {
  const SUFFIX = ' is not a known setting';
  const unknown = errors.filter((e) => e.endsWith(SUFFIX)).map((e) => e.slice(0, -SUFFIX.length));
  if (!isPlain(patch) || unknown.length === 0) return null;
  const out = clone(patch) as Plain;
  for (const path of unknown) {
    const keys = path.split('.');
    let cur: unknown = out;
    for (const k of keys.slice(0, -1)) cur = isPlain(cur) ? cur[k] : undefined;
    if (isPlain(cur)) delete cur[keys[keys.length - 1]!];
  }
  return out;
}

/**
 * Field paths of a replicated settings entry that this build does not know (a newer peer sent them). `putFeatureIn`
 * leaves them out and applies the rest; the caller uses this to keep the entry for the day the fields are known.
 */
export function unknownSettingFields(key: string, patch: unknown): string[] {
  if (!isFeatureKey(key) || !isPlain(patch)) return [];
  const SUFFIX = ' is not a known setting';
  const result = validateFeatureSettings(key, patch, undefined);
  if (result.ok) return [];
  return result.errors.filter((e) => e.endsWith(SUFFIX)).map((e) => e.slice(0, -SUFFIX.length));
}

export interface PutFeatureResult {
  /** False only when a synced edit had fields and none of them was newer than what the row holds. */
  applied: boolean;
  /** Field paths of a synced edit that lost to a newer stored stamp (the rest of the edit landed). */
  skipped: string[];
}

/**
 * Write a feature patch, field by field; the caller owns the transaction. A local write (no `meta.rev`) always
 * lands and stamps its fields at least a millisecond after what they replace. A synced edit takes each field
 * only when its stamp (`opts.fieldStamps[path]`, else the edit's own) is newer than the field's stored stamp
 * (a same-instant tie goes to the greater device id), so edits to different fields both survive in any order.
 * A patch that changes nothing does not write, log or bump the version, except that stamps that moved are kept.
 */
export function putFeatureIn(
  db: DatabaseSync,
  key: FeatureKey,
  patch: unknown,
  actor: string,
  deviceId: string | undefined,
  meta: ChangeMeta | undefined,
  /** `clockOffsetMs` (G3): the device's clock offset of a signed op, see `correctedStamp`; ignored without `meta.editedAt`. */
  opts: { fieldStamps?: FieldStamps; clockOffsetMs?: number } | undefined,
  surauId: string,
): PutFeatureResult {
  if (!isFeatureKey(key)) throw new SettingsError([`unknown feature ${String(key)}`]);

  const before = readFeatureRow(db, key, surauId);
  // Only what the edit CHANGES is held to the rules: an old stored value (a longer template, a wider range than the
  // rules allow today) must not block a save or a replicated full row that leaves it as it is. Unknown keys and
  // wrong types are never "unchanged", so the shape is still checked. The cross-field rule needs the stored row and
  // is run for local routes and signed ops, not for replicated entries (those carry values already accepted elsewhere).
  let result = validateFeatureSettings(
    key,
    withoutUnchanged(patch, before),
    meta?.trusted === true ? undefined : before ?? {},
  );
  if (!result.ok && meta?.trusted === true) {
    // G8: only a replicated entry; a local route and a device's signed op keep the strict refusal
    const known = withoutUnknown(patch, result.errors);
    if (known !== null) {
      patch = known;
      result = validateFeatureSettings(key, withoutUnchanged(patch, before), undefined);
    }
  }
  if (!result.ok) throw new SettingsError(result.errors);

  const nowDate = new Date();
  const now = nowDate.toISOString();
  const editedAt = meta?.editedAt === undefined ? now : correctedStamp(meta.editedAt, opts?.clockOffsetMs, nowDate);
  const device = meta?.deviceId ?? deviceId;
  const origin = meta?.origin ?? 'local';
  const synced = meta?.rev !== undefined;
  const mine: FieldStamp = { editedAt, deviceId: device ?? 'local' };

  const stamps = readFieldStamps(db, key, surauId);
  const incoming = patch as Plain;
  const leaves = leafPaths(incoming);

  const taken: Plain = {};
  const next: FieldStamps = { ...stamps };
  let landed = 0;
  const skipped: string[] = [];
  for (const path of leaves) {
    const cur = stamps[path];
    let stamp = opts?.fieldStamps?.[path] ?? mine;
    if (cur !== undefined && !beats(stamp, cur)) {
      if (synced) { skipped.push(path); continue; }
      // A local write must beat the stamp it replaces, or the other side would later refuse it.
      stamp = { editedAt: new Date(Math.max(Date.parse(cur.editedAt), Date.parse(editedAt)) + 1).toISOString(), deviceId: stamp.deviceId };
    }
    setPath(taken, path, getPath(incoming, path));
    next[path] = stamp;
    landed += 1;
  }
  if (landed === 0) return { applied: leaves.length === 0, skipped };

  // The row's own edit stamp is the newest of its fields; the rev is the caller's when the caller's edit is it.
  let top: FieldStamp = Object.values(next)[0]!;
  for (const st of Object.values(next)) if (beats(st, top)) top = st;
  const isMine = top.editedAt === mine.editedAt && top.deviceId === mine.deviceId;
  const rev = meta?.rev !== undefined && isMine ? meta.rev : revOf(top.editedAt, { deviceId: top.deviceId });

  const merged = deepMerge(before ?? {}, taken);
  // Each patch is checked for its own entries above; the whole stored map keeps its caps too (the entries add up).
  if (key === 'themeStyle' && meta?.trusted !== true) {
    const size = (v: unknown): number => (isPlain(v) ? Buffer.byteLength(JSON.stringify(v)) : 0);
    if (size(merged.styles) > THEME_STYLE_MAX_BYTES) throw new SettingsError(['styles must be at most 32 KB in all']);
    if (size(merged.packs) > PACKS_MAX_BYTES) throw new SettingsError(['packs must be at most 64 KB in all']);
  }
  // The same for the TVs: each patch holds at most 16, and the whole stored map may too (removed TVs, kept as null, do not count).
  if (key === 'tvProfiles' && meta?.trusted !== true && tvCount(merged.tvs) > MAX_TVS) throw new SettingsError([`tvs may hold at most ${MAX_TVS} TVs in all`]);
  const afterJson = JSON.stringify(merged);
  const stampsJson = JSON.stringify(next);

  // A patch that changes nothing (or is empty) must not write, log or bump the version.
  const unchanged = before === undefined ? Object.keys(merged).length === 0 : JSON.stringify(before) === afterJson;
  if (unchanged) {
    if (before !== undefined && synced) {
      db.prepare('UPDATE settings SET rev = ?, edited_at = ?, origin = ?, field_stamps = ? WHERE surau_id = ? AND feature = ?').run(rev, top.editedAt, origin, stampsJson, surauId, key);
    }
    return { applied: true, skipped };
  }

  db.prepare(
    `INSERT INTO settings (surau_id, feature, json, updated_at, updated_by, rev, edited_at, origin, field_stamps) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(surau_id, feature) DO UPDATE SET
       json = excluded.json,
       updated_at = excluded.updated_at,
       updated_by = excluded.updated_by,
       rev = excluded.rev,
       edited_at = excluded.edited_at,
       origin = excluded.origin,
       field_stamps = excluded.field_stamps`,
  ).run(surauId, key, afterJson, now, actor, rev, top.editedAt, origin, stampsJson);

  db.prepare(
    `INSERT INTO change_log (surau_id, at, actor, entity, entity_id, before_json, after_json, device_id, origin, op_id, edited_at, synced_at, rev, stamps_json)
     VALUES (?, ?, ?, 'settings', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    surauId,
    now,
    actor,
    key,
    before === undefined ? null : JSON.stringify(before),
    afterJson,
    device ?? null,
    origin,
    meta?.opId ?? null,
    top.editedAt,
    meta?.syncedAt ?? null,
    rev,
    stampsJson,
  );

  bumpVersion(db, surauId);
  return { applied: true, skipped };
}

export function putFeature(db: DatabaseSync, key: FeatureKey, patch: unknown, actor: string, deviceId: string | undefined, surauId: string): Settings {
  db.exec('BEGIN IMMEDIATE');
  try {
    putFeatureIn(db, key, patch, actor, deviceId, undefined, undefined, surauId);
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
  return getSettings(db, surauId);
}

export interface SurauPublicInfo {
  name: string;
  kind: 'surau' | 'masjid';
  shortAddress?: string;
  /** The surau's public website (https); omitted when none is set. */
  website?: string;
  /** False when the logo already carries the name (the kiosk and app then leave the text name out). */
  showName: boolean;
  help?: { name?: string; phone?: string; email?: string };
  /** Relative URL of the logo (`/surau-logo?v=...`); omitted when none is set. Added by the route. */
  logo?: string;
  /** Where the surau is (no coordinates): ISO country, city text, IANA zone and its UTC offset now, in minutes. */
  country: string;
  city?: string;
  timezone: string;
  utcOffsetMinutes: number;
}

/** The public identity + help contact: only these fields, empty ones omitted, `help` omitted when all empty. */
export function surauPublicInfo(db: DatabaseSync, at: Date = new Date(), surauId: string): SurauPublicInfo {
  const settings = getSettings(db, surauId);
  const i = settings.surauInfo;
  const tz = tzOf(settings);
  const out: SurauPublicInfo = {
    name: i.name.trim(), kind: i.kind, showName: i.showName,
    country: settings.location.country, timezone: tz, utcOffsetMinutes: offsetMinutes(at, tz),
  };
  const city = settings.location.city.trim();
  if (city !== '') out.city = city;
  const addr = i.shortAddress.trim();
  if (addr !== '') out.shortAddress = addr;
  if (i.website !== '') out.website = i.website;
  const help: NonNullable<SurauPublicInfo['help']> = {};
  if (i.helpName.trim() !== '') help.name = i.helpName.trim();
  if (i.helpPhone.trim() !== '') help.phone = i.helpPhone.trim();
  if (i.helpEmail.trim() !== '') help.email = i.helpEmail.trim();
  if (Object.keys(help).length > 0) out.help = help;
  return out;
}
