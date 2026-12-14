import { hkdfSync } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { CAMERA_URL_MAX, LEGACY_SOURCE_ID, VIDEO_SOURCES_MAX, VIDEO_SOURCE_KINDS, cameraUrlError, srtUrlError, srtUrlSecrets } from '@surau/core';
import type { VideoSourceKind, VideoSourceMode, VideoSourceType } from '@surau/core';
import { openSecret, sealSecret } from '../auth/crypto.ts';
import { createRateLimiter } from '../auth/ratelimit.ts';
import type { RateLimiter } from '../auth/ratelimit.ts';
import { cameraBackupOf } from '../live/camera.ts';
import type { SourceRecord } from '../live/sourceStore.ts';
import { reqSurau } from '../reqSurau.ts';
import { cleanCameraRecord, deriveCameraSecretKey } from './cameraSecretCloud.ts';
import type { CameraMirror, CameraSecretRecord } from './cameraSecretCloud.ts';

/**
 * The cloud's sealed backup of a surau's saved video sources (plan 2026.12.1, Task 10). SECURITY code.
 *
 *  - Two routes under `/api/sync/source-secret` (`PUT`, `GET`), for the linked site only: a device session, a kiosk or
 *    no session gets 404, and so does a box (the routes exist on the cloud only). `PUT` carries the whole list and
 *    replaces what the surau had; an old cloud answers 404, which the box reads as "not supported yet".
 *  - Every row is keyed by the site's surau (`request.tenant`), never by anything the caller sends: a box of another
 *    surau reads and writes its own rows and cannot name this one.
 *  - A row is `sealSecret(cloudKey, json)` under its own HKDF domain (`source-secret`). The surau id and the source id
 *    are inside the sealed text and checked on open, so a row moved to another surau or source does not open.
 *  - The cloud never holds a camera password, an SRT passphrase or stream id, or an inbound key (a box that sends one
 *    is refused; a password inside an address is dropped before anything is stored). A restored source asks for its
 *    secret again, and a restored push source gets a NEW key on the box.
 *  - Nothing here logs an address, a name or a login. The change history keeps that a backup was stored, by which box.
 *  - The saved camera `external` (release 2026.12.1, N2): a box that says `merged: true` (and a cloud that answers
 *    `merged: true`, which an older cloud never does) sends it as one more row, id `external`, and reads it back with
 *    `?merged=1`. A plain list (any older box) never carries it, never wipes it and never reads it. The old row
 *    (`camera_secrets`) is kept in step on every write, so a box of build 6 or a cloud put back finds the same camera.
 */

export interface SourceBackup {
  id: string;
  name: string;
  kind: VideoSourceKind;
  type: VideoSourceType;
  mode: VideoSourceMode;
  enabled: boolean;
  /** Pull sources: the address without any password, passphrase or stream id. Push sources: ''. */
  url: string;
  username?: string;
  hasPassword: boolean;
  hasKey: boolean;
  /** The box restored this source and waits for the password, or the new key to be copied again. */
  secretNeeded?: true;
}

export interface SourceSecretCloudDeps {
  role: 'box' | 'cloud';
  db: DatabaseSync;
  now: () => Date;
  /** The cloud's master key (32 bytes) or null (the routes then answer 503). */
  masterKey: Buffer | null;
  clock?: () => number;
}

const NAME_MAX = 40;
const FIELD_MAX = 128;
const SOURCE_ID_RE = /^s[a-z0-9]{8}$/;
const BODY_FIELDS = new Set(['id', 'name', 'kind', 'type', 'mode', 'enabled', 'url', 'username', 'hasPassword', 'hasKey', 'secretNeeded']);
// eslint-disable-next-line no-control-regex
const NO_CTRL = /^[^\u0000-\u001f\u007f]*$/;

const MSG = {
  notFound: 'not found',
  badRequest: 'Permintaan tidak sah',
  unavailable: 'Sandaran sumber video tidak tersedia di awan',
  tooMany: 'Terlalu banyak permintaan. Cuba sebentar lagi.',
} as const;

/** Key of the sealed rows: HKDF of the cloud master key, its own domain. */
export function deriveSourceSecretKey(masterKey: Buffer): Buffer {
  if (!Buffer.isBuffer(masterKey) || masterKey.length !== 32) throw new Error('source secret: bad key');
  return Buffer.from(hkdfSync('sha256', masterKey, Buffer.alloc(0), 'source-secret', 32));
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** An SRT address without its passphrase and stream id (the box keeps them; the backup never carries them). */
export function stripSrtSecrets(url: string): string {
  const q = url.indexOf('?');
  if (q === -1) return url;
  const kept = url
    .slice(q + 1)
    .split('&')
    .filter((p) => {
      const eq = p.indexOf('=');
      let k = eq === -1 ? p : p.slice(0, eq);
      try {
        k = decodeURIComponent(k);
      } catch {
        // the written form is compared
      }
      k = k.toLowerCase();
      return k !== 'passphrase' && k !== 'streamid';
    });
  return kept.length > 0 ? `${url.slice(0, q + 1)}${kept.join('&')}` : url.slice(0, q);
}

/**
 * The backup form of a saved source: never a password, passphrase, stream id or inbound key. A pull address loses its
 * secrets and says `hasPassword`; a push source says `hasKey` only. A source that waits for its secret counts as having one.
 */
export function sourceBackupOf(r: SourceRecord): SourceBackup {
  const base = { id: r.id, name: r.name, kind: r.kind, type: r.type, mode: r.mode, enabled: r.enabled };
  const needed = r.secretNeeded === true ? ({ secretNeeded: true } as const) : {};
  if (r.mode === 'push' || r.camera === undefined) return { ...base, url: '', hasPassword: false, hasKey: true, ...needed };
  if (r.type === 'srt') {
    const url = stripSrtSecrets(r.camera.url);
    return { ...base, url, hasPassword: srtUrlSecrets(r.camera.url).length > 0 || r.secretNeeded === true, hasKey: false, ...needed };
  }
  const b = cameraBackupOf(r.camera);
  return { ...base, url: b.url, ...(b.username !== undefined ? { username: b.username } : {}), hasPassword: b.hasPassword || r.camera.password !== undefined || r.secretNeeded === true, hasKey: false, ...needed };
}

/** The list a box sends: every saved source except the old camera `external`, which only a merged list carries (it is sent first). */
export function sourceBackupsOf(list: readonly SourceRecord[], o: { external?: boolean } = {}): SourceBackup[] {
  return list.filter((s) => s.id !== LEGACY_SOURCE_ID || o.external === true).map((s) => sourceBackupOf(s));
}

const DEFAULT_CAMERA_NAME = 'Kamera';

/** The old camera backup as one row of the merged list. A name or an "offered" switch the row already had is kept by the caller. */
export function externalFromCameraRecord(rec: CameraSecretRecord, keep?: { name: string; enabled: boolean }): SourceBackup {
  return {
    id: LEGACY_SOURCE_ID,
    name: keep?.name ?? DEFAULT_CAMERA_NAME,
    kind: 'ipCamera',
    type: 'rtsp',
    mode: 'pull',
    enabled: keep?.enabled ?? true,
    url: rec.url,
    ...(rec.username !== undefined ? { username: rec.username } : {}),
    hasPassword: rec.hasPassword || rec.passwordNeeded === true,
    hasKey: false,
    ...(rec.passwordNeeded === true ? { secretNeeded: true as const } : {}),
  };
}

/** The merged row as the old camera backup (clean again through the old rules); null when it does not pass them. */
export function cameraRecordFromExternal(b: SourceBackup): CameraSecretRecord | null {
  return cleanCameraRecord({
    url: b.url,
    ...(b.username !== undefined ? { username: b.username } : {}),
    hasPassword: b.hasPassword,
    ...(b.secretNeeded === true ? { passwordNeeded: true } : {}),
  });
}

const MERGE_FLAG = 'source_merge_camera_v1';

function readExternalRow(db: DatabaseSync, key: Buffer, surauId: string): SourceBackup | null {
  const row = db.prepare("SELECT sealed FROM source_secrets WHERE surau_id = ? AND source_id = 'external'").get(surauId);
  if (row === undefined) return null;
  try {
    const j = JSON.parse(openSecret(key, String(row.sealed))) as Record<string, unknown>;
    if (j.surauId !== surauId) return null;
    const { surauId: _s, ...rest } = j;
    const b = cleanSourceBackup(rest, { external: true });
    return b !== null && b.id === LEGACY_SOURCE_ID ? b : null;
  } catch {
    return null;
  }
}

function writeExternalRow(db: DatabaseSync, key: Buffer, surauId: string, boxId: string, b: SourceBackup, at: string): void {
  db.prepare(
    `INSERT INTO source_secrets (surau_id, source_id, sealed, box_id, updated_at) VALUES (?, 'external', ?, ?, ?)
     ON CONFLICT(surau_id, source_id) DO UPDATE SET sealed = excluded.sealed, box_id = excluded.box_id, updated_at = excluded.updated_at`,
  ).run(surauId, sealSecret(key, JSON.stringify({ surauId, ...b })), boxId, at);
}

function writeCameraRow(db: DatabaseSync, camKey: Buffer, surauId: string, boxId: string, rec: CameraSecretRecord, at: string): void {
  db.prepare(
    'INSERT INTO camera_secrets (surau_id, sealed, box_id, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(surau_id) DO UPDATE SET sealed = excluded.sealed, box_id = excluded.box_id, updated_at = excluded.updated_at',
  ).run(surauId, sealSecret(camKey, JSON.stringify({ surauId, ...rec })), boxId, at);
}

function readCameraRow(db: DatabaseSync, camKey: Buffer, surauId: string): { rec: CameraSecretRecord; boxId: string } | null {
  const row = db.prepare('SELECT sealed, box_id FROM camera_secrets WHERE surau_id = ?').get(surauId);
  if (row === undefined) return null;
  try {
    const j = JSON.parse(openSecret(camKey, String(row.sealed))) as Record<string, unknown>;
    if (j.surauId !== surauId) return null;
    const { surauId: _s, ...rest } = j;
    const rec = cleanCameraRecord(rest);
    return rec === null ? null : { rec, boxId: String(row.box_id) };
  } catch {
    return null;
  }
}

/**
 * The cloud's one-time move of the old camera rows into the one path (release 2026.12.1). Each `camera_secrets` row that
 * opens (this surau's, clean) becomes the `external` row of `source_secrets` unless one is there already. The cloud holds both
 * keys, so the row is re-sealed here; no box is involved. The old row stays (a cloud put back finds it). Safe to run twice:
 * nothing is overwritten, and a flag in `sync_state` skips the scan. Never logs a record. Returns the rows made.
 */
export function mergeCameraSecretsIntoSources(db: DatabaseSync, masterKey: Buffer, now: () => Date): number {
  if (db.prepare('SELECT value FROM sync_state WHERE key = ?').get(MERGE_FLAG)?.value === '1') return 0;
  const camKey = deriveCameraSecretKey(masterKey);
  const key = deriveSourceSecretKey(masterKey);
  let made = 0;
  db.exec('BEGIN IMMEDIATE');
  try {
    for (const r of db.prepare('SELECT surau_id FROM camera_secrets').all()) {
      const surauId = String(r.surau_id);
      if (db.prepare("SELECT 1 AS x FROM source_secrets WHERE surau_id = ? AND source_id = 'external'").get(surauId) !== undefined) continue;
      const old = readCameraRow(db, camKey, surauId);
      if (old === null) continue;
      writeExternalRow(db, key, surauId, old.boxId, externalFromCameraRecord(old.rec), now().toISOString());
      made += 1;
    }
    db.prepare('INSERT INTO sync_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(MERGE_FLAG, '1');
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
  return made;
}

/** What the old camera routes call after they wrote or cleared the old row, so the one row follows (name and "offered" kept). */
export function makeCameraMirror(db: DatabaseSync, masterKey: Buffer, now: () => Date): CameraMirror {
  const key = deriveSourceSecretKey(masterKey);
  return {
    put(surauId, boxId, rec) {
      const have = readExternalRow(db, key, surauId);
      writeExternalRow(db, key, surauId, boxId, externalFromCameraRecord(rec, have === null ? undefined : { name: have.name, enabled: have.enabled }), now().toISOString());
    },
    remove(surauId) {
      db.prepare("DELETE FROM source_secrets WHERE surau_id = ? AND source_id = 'external'").run(surauId);
    },
    read(surauId) {
      const b = readExternalRow(db, key, surauId);
      return b === null ? null : cameraRecordFromExternal(b);
    },
  };
}

/**
 * A clean backup record from a body, a stored row or a restore answer, or null. Any field that could hold a secret
 * (anything not listed) refuses the whole record. The address obeys the shared rules; a password inside an rtsp
 * address, or a passphrase or stream id inside an srt one, is dropped here and only `hasPassword` is kept.
 */
export function cleanSourceBackup(v: unknown, o: { external?: boolean } = {}): SourceBackup | null {
  if (!isRecord(v)) return null;
  for (const k of Object.keys(v)) if (!BODY_FIELDS.has(k)) return null;
  if (typeof v.id !== 'string' || !(SOURCE_ID_RE.test(v.id) || (o.external === true && v.id === LEGACY_SOURCE_ID))) return null;
  if (typeof v.name !== 'string') return null;
  const name = v.name.trim();
  if (name.length < 1 || name.length > NAME_MAX || !NO_CTRL.test(name)) return null;
  if (typeof v.kind !== 'string' || !Object.prototype.hasOwnProperty.call(VIDEO_SOURCE_KINDS, v.kind)) return null;
  const kind = v.kind as VideoSourceKind;
  const spec = VIDEO_SOURCE_KINDS[kind];
  if (typeof v.type !== 'string' || !(spec.type as string[]).includes(v.type)) return null;
  const type = v.type as VideoSourceType;
  if (v.mode !== spec.mode) return null;
  // the saved camera is one RTSP camera, nothing else
  if (v.id === LEGACY_SOURCE_ID && (kind !== 'ipCamera' || type !== 'rtsp')) return null;
  if (typeof v.enabled !== 'boolean' || typeof v.hasPassword !== 'boolean' || typeof v.hasKey !== 'boolean') return null;
  if (v.secretNeeded !== undefined && v.secretNeeded !== true) return null;
  const head = { id: v.id, name, kind, type, mode: spec.mode, enabled: v.enabled };
  const needed = v.secretNeeded === true ? ({ secretNeeded: true } as const) : {};
  if (spec.mode === 'push') {
    if ((v.url !== undefined && v.url !== '') || v.username !== undefined || v.hasPassword || !v.hasKey) return null;
    return { ...head, url: '', hasPassword: false, hasKey: true, ...needed };
  }
  if (v.hasKey || typeof v.url !== 'string' || v.url.length > CAMERA_URL_MAX) return null;
  if (type === 'srt') {
    if (v.username !== undefined || srtUrlError(v.url, []) !== null) return null;
    const url = stripSrtSecrets(v.url);
    if (srtUrlError(url, []) !== null) return null;
    return { ...head, url, hasPassword: v.hasPassword || url !== v.url, hasKey: false, ...needed };
  }
  if (cameraUrlError(v.url, []) !== null) return null;
  let separate: string | undefined;
  if (v.username !== undefined) {
    if (typeof v.username !== 'string' || v.username.length > FIELD_MAX || !NO_CTRL.test(v.username)) return null;
    if (v.username !== '') separate = v.username;
  }
  const b = cameraBackupOf({ url: v.url, ...(separate !== undefined ? { username: separate } : {}) });
  if (cameraUrlError(b.url, []) !== null) return null;
  return { ...head, url: b.url, ...(b.username !== undefined ? { username: b.username } : {}), hasPassword: v.hasPassword || b.hasPassword, hasKey: false, ...needed };
}

export function registerSourceSecretCloudRoutes(app: FastifyInstance, deps: SourceSecretCloudDeps): void {
  const { db, now } = deps;
  const key = deps.masterKey === null ? null : deriveSourceSecretKey(deps.masterKey);
  const clock = deps.clock === undefined ? {} : { now: deps.clock };
  const camKey = deps.masterKey === null ? null : deriveCameraSecretKey(deps.masterKey);
  if (deps.role === 'cloud' && deps.masterKey !== null) {
    try {
      mergeCameraSecretsIntoSources(db, deps.masterKey, now);
    } catch {
      // a fixed reason, never a record; the next start tries again
      console.error('source backup: the one-time move of the camera backup did not finish (reason: merge_failed)');
    }
  }
  const writes: RateLimiter = createRateLimiter({ windowMs: 60_000, max: 12, ...clock });
  const reads: RateLimiter = createRateLimiter({ windowMs: 60_000, max: 30, ...clock });

  const notFound = (reply: FastifyReply): FastifyReply => reply.code(404).header('Cache-Control', 'no-store').send({ errors: [MSG.notFound] });
  const gate = { preHandler: async (_request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply | undefined> => (deps.role === 'cloud' ? undefined : notFound(reply)) };
  const siteOnly = (request: FastifyRequest, reply: FastifyReply): { boxId: string } | null => {
    const a = request.auth;
    if (a == null || a.kind !== 'site') {
      notFound(reply);
      return null;
    }
    return { boxId: a.boxId };
  };
  const tooMany = (reply: FastifyReply, retryAfterSec: number): FastifyReply =>
    reply.code(429).header('Retry-After', String(retryAfterSec)).header('Cache-Control', 'no-store').send({ errors: [MSG.tooMany], code: 'too_many' });

  app.put('/api/sync/source-secret', gate, async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    const surauId = reqSurau(request);
    const site = siteOnly(request, reply);
    if (site === null) return reply;
    if (key === null) return reply.code(503).send({ errors: [MSG.unavailable], code: 'unavailable' });
    const hit = writes.hit(`${surauId}:${site.boxId}`);
    if (!hit.ok) return tooMany(reply, hit.retryAfterSec);
    const b = request.body;
    const bad = (): FastifyReply => reply.code(400).send({ errors: [MSG.badRequest], code: 'invalid' });
    if (!isRecord(b) || Object.keys(b).some((k) => k !== 'sources' && k !== 'merged') || !Array.isArray(b.sources)) return bad();
    // `merged: true` is a box that knows the one path (it learned from this cloud's answer first); anything else in it is refused
    if (b.merged !== undefined && b.merged !== true) return bad();
    const merged = b.merged === true;
    if (b.sources.length > VIDEO_SOURCES_MAX + (merged ? 1 : 0)) return bad();
    const clean: SourceBackup[] = [];
    for (const item of b.sources) {
      const c = cleanSourceBackup(item, { external: merged });
      if (c === null) return bad();
      clean.push(c);
    }
    if (clean.filter((c) => c.id !== LEGACY_SOURCE_ID).length > VIDEO_SOURCES_MAX) return bad();
    if (new Set(clean.map((c) => c.id)).size !== clean.length) return bad();
    if (new Set(clean.map((c) => c.name.toLowerCase())).size !== clean.length) return bad();
    const at = now().toISOString();
    db.exec('BEGIN IMMEDIATE');
    try {
      // a plain list is from a box that does not know the camera row: it never wipes it
      db.prepare(merged ? 'DELETE FROM source_secrets WHERE surau_id = ?' : "DELETE FROM source_secrets WHERE surau_id = ? AND source_id != 'external'").run(surauId);
      const ins = db.prepare('INSERT INTO source_secrets (surau_id, source_id, sealed, box_id, updated_at) VALUES (?, ?, ?, ?, ?)');
      for (const c of clean) ins.run(surauId, c.id, sealSecret(key, JSON.stringify({ surauId, ...c })), site.boxId, at);
      if (merged && camKey !== null) {
        // the old camera row follows the one row (a box of build 6, or this cloud put back, finds the same camera)
        const ext = clean.find((c) => c.id === LEGACY_SOURCE_ID);
        const rec = ext === undefined ? null : cameraRecordFromExternal(ext);
        if (rec === null) db.prepare('DELETE FROM camera_secrets WHERE surau_id = ?').run(surauId);
        else writeCameraRow(db, camKey, surauId, site.boxId, rec, at);
      }
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
    // who and what, never a record
    db.prepare('INSERT INTO change_log (surau_id, at, actor, entity, entity_id, before_json, after_json, device_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(
      surauId,
      at,
      `site:${site.boxId}`,
      'live-source/cloud-backup',
      'put',
      null,
      JSON.stringify({ event: 'put', count: clean.length, ...(merged ? { merged: true } : {}) }),
      null,
    );
    return reply.send({ stored: clean.length, merged: true });
  });

  app.get('/api/sync/source-secret', gate, async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    const surauId = reqSurau(request);
    const site = siteOnly(request, reply);
    if (site === null) return reply;
    if (key === null) return reply.code(503).send({ errors: [MSG.unavailable], code: 'unavailable' });
    const hit = reads.hit(`${surauId}:${site.boxId}`);
    if (!hit.ok) return tooMany(reply, hit.retryAfterSec);
    // `?merged=1`: the caller knows the one path and also gets the saved camera (made from the old row when only that exists)
    const wantsCamera = (request.query as { merged?: unknown } | undefined)?.merged === '1';
    if (wantsCamera && camKey !== null) {
      try {
        const have = readExternalRow(db, key, surauId);
        const old = have === null ? readCameraRow(db, camKey, surauId) : null;
        if (old !== null) writeExternalRow(db, key, surauId, old.boxId, externalFromCameraRecord(old.rec), now().toISOString());
      } catch {
        // the plain list still answers
      }
    }
    // `merged: true` is the cloud's half of the handshake: an older cloud never says it
    return reply.send({ sources: readSourceBackups(db, key, surauId, { external: wantsCamera }).map((r) => r.backup), merged: true });
  });
}

/** The surau's stored backups in the order they were sent; a row that does not open or is not this surau's is left out. */
export function readSourceBackups(db: DatabaseSync, key: Buffer, surauId: string, o: { external?: boolean } = {}): Array<{ backup: SourceBackup; updatedAt: string }> {
  const out: Array<{ backup: SourceBackup; updatedAt: string }> = [];
  for (const row of db.prepare('SELECT source_id, sealed, updated_at FROM source_secrets WHERE surau_id = ? ORDER BY rowid').all(surauId)) {
    try {
      const j = JSON.parse(openSecret(key, String(row.sealed))) as Record<string, unknown>;
      if (j.surauId !== surauId) continue;
      const { surauId: _s, ...rest } = j;
      const backup = cleanSourceBackup(rest, { external: o.external === true });
      if (backup === null || backup.id !== String(row.source_id)) continue;
      out.push({ backup, updatedAt: String(row.updated_at) });
    } catch {
      // a row that does not open is as good as none
    }
  }
  return out;
}
