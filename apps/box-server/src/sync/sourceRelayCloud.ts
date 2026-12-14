import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { MERGED_SOURCES_FEATURE, VIDEO_SOURCES_MAX, boxLevelOfFeatures } from '@surau/core';
import type { BoxLevel } from '@surau/core';
import { actorOf, deviceOf } from '../actor.ts';
import { createRateLimiter } from '../auth/ratelimit.ts';
import type { RateLimiter } from '../auth/ratelimit.ts';
import { reqSurau } from '../reqSurau.ts';
import { SEALED_RE } from './cameraRelayCrypto.ts';
import { cleanSourceBackup, deriveSourceSecretKey, readSourceBackups } from './sourceSecretCloud.ts';
import type { SourceBackup } from './sourceSecretCloud.ts';
import { enqueueCameraMark } from './workerOutbox.ts';

/**
 * The cloud's half of "change a video source from anywhere" (plan 2026.12.1, Task 10). SECURITY code. It follows the
 * saved camera's relay (`cameraRelayCloud.ts`) with one change: one message is ONE source.
 *
 *  - The phone seals `{ seq, boxId, op, source }` to the BOX's public key (`cameraRelayCrypto.ts`, the same seal and the
 *    same cap). The cloud keeps and relays the sealed text; it holds no key that opens it and never reads an address,
 *    a login or a name. A delete is sealed too, so the cloud cannot turn a message into a delete or point it at
 *    another source (the box checks the sealed source id against the id the cloud filed it under).
 *  - One row per surau and source (`source_relay`); the number `seq` is one counter per surau (a new change takes the
 *    highest number + 1) and is part of what the phone seals, so a value cannot be played again, to another box, or
 *    under another number. The box applies only a number above the last it applied.
 *  - What the phone reads back is the masked list: the box's own backup rows, newer acknowledgements on top. Never a
 *    password, passphrase, stream id or inbound key (a push source says `hasKey: true`).
 *  - A change is `pending` until the box acknowledges it on a check (a few minutes). A refusal is a short fixed code.
 *  - A queued change marks the box at the Worker (the same mark as the camera's: the box's signed `GET /dirty` says
 *    `camera: true` and the box runs a waking cycle, which looks for both). The mark is cleared only when neither the
 *    camera nor a source change still waits for that box (`enqueueCameraMark`).
 *  - The change history keeps only that a change was queued or acknowledged, by whom, and its number.
 */

/** The longest plain text the seal can carry: the cap of the ciphertext (`RELAY_CIPHER_MAX`, 4800 characters) is 3600 bytes. */
export const SOURCE_RELAY_PLAIN_MAX = 3600;

export interface SourceRelayCloudDeps {
  role: 'box' | 'cloud';
  db: DatabaseSync;
  now: () => Date;
  masterKey: Buffer | null;
  clock?: () => number;
}

const MSG = {
  notFound: 'not found',
  badRequest: 'Permintaan tidak sah',
  noBox: 'Box belum disambung ke awan, jadi sumber video hanya boleh ditetapkan di Wi-Fi surau.',
  stale: 'Tetapan sumber video telah berubah. Cuba lagi.',
  busy: 'Terlalu banyak perubahan sedang menunggu. Cuba lagi sebentar lagi.',
  tooMany: 'Terlalu banyak percubaan. Cuba sebentar lagi.',
  boxOld: 'Box surau ini belum boleh menerima perubahan sumber video. Kemas kini perisian Box dahulu.',
  atSurau: 'Perkara ini hanya boleh dibuat di Wi-Fi surau.',
} as const;

const BOX_ID_RE = /^[0-9a-f]{16}$/;
const SOURCE_ID_RE = /^s[a-z0-9]{8}$/;
const ROW_ID_RE = /^(external|s[a-z0-9]{8})$/;
const PENDING_MAX = 16;
const KEEP_ROWS = 16;
/** What a box may say about why it did not apply a change: a fixed vocabulary. */
const FAIL_CODES = new Set(['bad_address', 'bad_login', 'password_again', 'bad_name', 'name_taken', 'sources_full', 'not_found', 'in_use', 'unreadable', 'unsigned', 'stale', 'error']);

interface Row {
  sourceId: string;
  seq: number;
  op: 'put' | 'delete';
  sealed: string | null;
  boxId: string;
  state: 'pending' | 'applied' | 'failed';
  code: string | null;
  display: SourceBackup | null;
  ackedAt: string | null;
}

const isRec = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

export function ensureSourceRelayTable(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS source_relay (
      surau_id TEXT NOT NULL,
      source_id TEXT NOT NULL,
      seq INTEGER NOT NULL,
      op TEXT NOT NULL,
      sealed TEXT,
      box_id TEXT NOT NULL,
      state TEXT NOT NULL,
      code TEXT,
      display_json TEXT,
      queued_at TEXT NOT NULL,
      acked_at TEXT,
      PRIMARY KEY (surau_id, source_id)
    )
  `);
}

function rowOf(r: Record<string, unknown>): Row {
  let display: SourceBackup | null = null;
  if (typeof r.display_json === 'string') {
    try {
      display = cleanSourceBackup(JSON.parse(r.display_json), { external: true });
    } catch {
      display = null;
    }
  }
  return {
    sourceId: String(r.source_id),
    seq: Number(r.seq),
    op: r.op === 'delete' ? 'delete' : 'put',
    sealed: typeof r.sealed === 'string' ? r.sealed : null,
    boxId: String(r.box_id),
    state: r.state === 'applied' || r.state === 'failed' ? r.state : 'pending',
    code: typeof r.code === 'string' ? r.code : null,
    display,
    ackedAt: typeof r.acked_at === 'string' ? r.acked_at : null,
  };
}

/** The surau's live site with its public key: the box a sealed value is for. Null when none is linked. */
function siteOf(db: DatabaseSync, surauId: string): { boxId: string; jwk: Record<string, string> } | null {
  const rows = db
    .prepare('SELECT box_id, public_jwk FROM sites WHERE surau_id = ? AND linked_at IS NOT NULL AND revoked_at IS NULL AND public_jwk IS NOT NULL ORDER BY linked_at DESC, box_id')
    .all(surauId);
  for (const r of rows) {
    try {
      const j = JSON.parse(String(r.public_jwk)) as Record<string, unknown>;
      if (j.kty === 'EC' && j.crv === 'P-256' && typeof j.x === 'string' && typeof j.y === 'string' && BOX_ID_RE.test(String(r.box_id))) {
        return { boxId: String(r.box_id), jwk: { kty: 'EC', crv: 'P-256', x: j.x, y: j.y } };
      }
    } catch {
      /* next site */
    }
  }
  return null;
}

/** True when this box said it serves the video source routes (`videoSources` in the features it reports). */
function boxHasSources(db: DatabaseSync, boxId: string): boolean {
  const r = db.prepare('SELECT box_features AS f FROM sites WHERE box_id = ?').get(boxId);
  return typeof r?.f === 'string' && r.f.split(',').includes('videoSources');
}

/** True when this box said it also backs up and relays the saved camera on this path (`videoSourcesMerged`). */
function boxHasMerged(db: DatabaseSync, boxId: string): boolean {
  const r = db.prepare('SELECT box_features AS f FROM sites WHERE box_id = ?').get(boxId);
  return typeof r?.f === 'string' && r.f.split(',').includes(MERGED_SOURCES_FEATURE);
}

/**
 * True when the box a change for this surau would be sealed for says it serves the video source routes. One rule for the
 * list a phone reads (`boxHasSources`) and for the cloud's health (`videoSources`), so the page and the relay agree.
 */
export function surauHasSourceBox(db: DatabaseSync, surauId: string): boolean {
  const site = siteOf(db, surauId);
  return site !== null && boxHasSources(db, site.boxId);
}

/** 2026.12.1: the capability level the surau's box (the one `surauHasSourceBox` reads) reported with its features; null when none. */
export function surauBoxLevel(db: DatabaseSync, surauId: string): BoxLevel | null {
  const site = siteOf(db, surauId);
  if (site === null) return null;
  const r = db.prepare('SELECT box_features AS f FROM sites WHERE box_id = ?').get(site.boxId);
  return typeof r?.f === 'string' ? boxLevelOfFeatures(r.f.split(',')) : null;
}

export function registerSourceRelayCloudRoutes(app: FastifyInstance, deps: SourceRelayCloudDeps): void {
  if (deps.role !== 'cloud') {
    // a box has no relay queue: the routes exist (one permission table for both roles) and answer "not found"
    const notHere = async (_request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> =>
      reply.code(404).header('Cache-Control', 'no-store').send({ errors: [MSG.notFound] });
    app.get('/api/sync/source-relay', notHere);
    app.post('/api/sync/source-relay/ack', notHere);
    return;
  }
  const { db, now } = deps;
  ensureSourceRelayTable(db);
  const backupKey = deps.masterKey === null ? null : deriveSourceSecretKey(deps.masterKey);
  const clock = deps.clock === undefined ? {} : { now: deps.clock };
  const writes: RateLimiter = createRateLimiter({ windowMs: 60_000, max: 20, ...clock });
  const reads: RateLimiter = createRateLimiter({ windowMs: 60_000, max: 60, ...clock });
  const polls: RateLimiter = createRateLimiter({ windowMs: 60_000, max: 60, ...clock });

  const send = (reply: FastifyReply, code: number, body: unknown): FastifyReply => reply.code(code).header('Cache-Control', 'no-store').send(body);
  const tooMany = (reply: FastifyReply, retry: number): FastifyReply => {
    reply.header('Retry-After', String(retry));
    return send(reply, 429, { errors: [MSG.tooMany], code: 'too_many' });
  };
  const limitKey = (request: FastifyRequest): string => {
    const a = request.auth;
    return `${reqSurau(request)}:${a != null && a.kind === 'user' ? a.sessionId : request.ip}`;
  };
  const userOnly = (request: FastifyRequest): boolean => request.auth != null && request.auth.kind === 'user';

  const audit = (surauId: string, actor: string, deviceId: string | null, id: string, after: Record<string, unknown>): void => {
    // who and what, never the sealed value or anything of the source
    db.prepare('INSERT INTO change_log (surau_id, at, actor, entity, entity_id, before_json, after_json, device_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(
      surauId,
      now().toISOString(),
      actor,
      'live-source/cloud-relay',
      id,
      null,
      JSON.stringify(after),
      deviceId,
    );
  };

  const rowsOf = (surauId: string): Row[] =>
    db
      .prepare('SELECT * FROM source_relay WHERE surau_id = ? ORDER BY seq')
      .all(surauId)
      .map((r) => rowOf(r));

  /** What the phone sees: the box's backup list, with newer acknowledgements applied on top. Never a secret. */
  function listOf(surauId: string, rows: Row[], withCamera: boolean): Array<Record<string, unknown>> {
    const map = new Map<string, { b: SourceBackup; at: string }>();
    if (backupKey !== null) for (const r of readSourceBackups(db, backupKey, surauId, { external: withCamera })) map.set(r.backup.id, { b: r.backup, at: r.updatedAt });
    for (const row of rows) {
      if (row.state !== 'applied' || row.ackedAt === null) continue;
      // the saved camera shows only to a phone that asked for the merged list
      if (row.sourceId === 'external' && !withCamera) continue;
      if (row.op === 'put' && row.display !== null) {
        const cur = map.get(row.display.id);
        if (cur === undefined || row.ackedAt > cur.at) map.set(row.display.id, { b: row.display, at: row.ackedAt });
      } else if (row.op === 'delete') {
        const cur = map.get(row.sourceId);
        if (cur !== undefined && row.ackedAt > cur.at) map.delete(row.sourceId);
      }
    }
    return [...map.values()].map(({ b }) => ({ ...b, username: b.username ?? null, state: 'unknown', lastTest: null, slot: null, control: null }));
  }

  function view(surauId: string, merged = false): Record<string, unknown> {
    const rows = rowsOf(surauId);
    const site = siteOf(db, surauId);
    const last = rows.length > 0 ? rows[rows.length - 1]! : null;
    const boxMerged = site !== null && boxHasMerged(db, site.boxId);
    return {
      sources: listOf(surauId, rows, merged && boxMerged),
      // the phone may use this path for the saved camera only when the box said so
      merged: boxMerged,
      max: VIDEO_SOURCES_MAX,
      // the box a change would be sealed for: false for an older box (or one that has not reported yet), so the phone says so at once
      boxHasSources: surauHasSourceBox(db, surauId),
      pending: rows.some((r) => r.state === 'pending'),
      failure: last !== null && last.state === 'failed' ? { code: last.code ?? 'error', sourceId: ROW_ID_RE.test(last.sourceId) ? last.sourceId : null } : null,
      // what the phone needs to seal a change: the box, its public key and the number this change takes
      relay: site === null ? null : { boxId: site.boxId, key: site.jwk, seq: (last?.seq ?? 0) + 1 },
    };
  }

  app.get('/api/live/sources', async (request, reply) => {
    if (!userOnly(request)) return send(reply, 404, { errors: [MSG.notFound] });
    const hit = reads.hit(limitKey(request));
    if (!hit.ok) return tooMany(reply, hit.retryAfterSec);
    return send(reply, 200, view(reqSurau(request), (request.query as { merged?: unknown } | undefined)?.merged === '1'));
  });

  const queue = (request: FastifyRequest, reply: FastifyReply, op: 'put' | 'delete', sourceId: string | null): FastifyReply => {
    const b = request.body;
    const invalid = (): FastifyReply => send(reply, 400, { errors: [MSG.badRequest], code: 'invalid' });
    if (!isRec(b) || Object.keys(b).some((k) => k !== 'boxId' && k !== 'seq' && k !== 'sealed')) return invalid();
    if (typeof b.boxId !== 'string' || !BOX_ID_RE.test(b.boxId) || typeof b.seq !== 'number' || !Number.isSafeInteger(b.seq) || b.seq < 1) return invalid();
    if (typeof b.sealed !== 'string' || !SEALED_RE.test(b.sealed)) return invalid();
    const surauId = reqSurau(request);
    const hit = writes.hit(limitKey(request));
    if (!hit.ok) return tooMany(reply, hit.retryAfterSec);
    const site = siteOf(db, surauId);
    if (site === null) return send(reply, 409, { errors: [MSG.noBox], code: 'no_box' });
    // an older box cannot apply it: nothing is queued, so nothing waits for ever
    if (!boxHasSources(db, site.boxId)) return send(reply, 409, { errors: [MSG.boxOld], code: 'box_old' });
    // the saved camera on this path only for a box that said it takes it; otherwise the phone uses the old camera route
    if (sourceId === 'external' && !boxHasMerged(db, site.boxId)) return send(reply, 409, { errors: [MSG.boxOld], code: 'box_old' });
    const rows = rowsOf(surauId);
    const next = (rows.length > 0 ? rows[rows.length - 1]!.seq : 0) + 1;
    // a value sealed for another box, or numbered before the last change, is stale: the phone reads again and seals again
    if (b.boxId !== site.boxId || b.seq !== next) return send(reply, 409, { errors: [MSG.stale], code: 'stale' });
    const key = sourceId ?? `new${next}`;
    if (rows.filter((r) => r.state === 'pending' && r.sourceId !== key).length >= PENDING_MAX) return send(reply, 409, { errors: [MSG.busy], code: 'busy' });
    const at = now().toISOString();
    db.exec('BEGIN IMMEDIATE');
    try {
      db.prepare(
        `INSERT INTO source_relay (surau_id, source_id, seq, op, sealed, box_id, state, code, display_json, queued_at, acked_at)
         VALUES (?, ?, ?, ?, ?, ?, 'pending', NULL, NULL, ?, NULL)
         ON CONFLICT(surau_id, source_id) DO UPDATE SET seq = excluded.seq, op = excluded.op, sealed = excluded.sealed, box_id = excluded.box_id,
           state = 'pending', code = NULL, display_json = NULL, queued_at = excluded.queued_at, acked_at = NULL`,
      ).run(surauId, key, next, op, b.sealed, site.boxId, at);
      // answered rows far behind the newest are not kept (the newest row always stays, so the number never goes back)
      db.prepare("DELETE FROM source_relay WHERE surau_id = ? AND state != 'pending' AND seq < ?").run(surauId, next - KEEP_ROWS);
      // the box learns of it at its next Worker check, even while this cloud sleeps
      enqueueCameraMark(db, site.boxId, true, now());
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
    audit(surauId, actorOf(request), deviceOf(request) ?? null, op === 'put' ? 'queue-save' : 'queue-remove', { seq: next, boxId: site.boxId });
    return send(reply, 200, view(surauId, sourceId === 'external'));
  };

  const idOf = (request: FastifyRequest): string | null => {
    const id = (request.params as { id?: unknown }).id;
    return typeof id === 'string' && ROW_ID_RE.test(id) ? id : null;
  };

  app.post('/api/live/sources', async (request, reply) => {
    if (!userOnly(request)) return send(reply, 404, { errors: [MSG.notFound] });
    return queue(request, reply, 'put', null);
  });

  app.put('/api/live/sources/:id', async (request, reply) => {
    if (!userOnly(request)) return send(reply, 404, { errors: [MSG.notFound] });
    const id = idOf(request);
    // the saved camera `external` is accepted only for a box that reported the merged path (`queue` checks); else `/api/live/camera`
    if (id === null) return send(reply, 400, { errors: [MSG.badRequest], code: 'invalid' });
    return queue(request, reply, 'put', id);
  });

  app.delete('/api/live/sources/:id', async (request, reply) => {
    if (!userOnly(request)) return send(reply, 404, { errors: [MSG.notFound] });
    const id = idOf(request);
    if (id === null) return send(reply, 400, { errors: [MSG.badRequest], code: 'invalid' });
    return queue(request, reply, 'delete', id);
  });

  // A test, the inbound key and its rotation need the box's own network: over the cloud they say so.
  const atSurau = async (request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> => {
    if (!userOnly(request)) return send(reply, 404, { errors: [MSG.notFound] });
    return send(reply, 409, { errors: [MSG.atSurau], code: 'at_surau_only' });
  };
  app.post('/api/live/sources/:id/test', atSurau);
  app.get('/api/live/sources/:id/ingest', atSurau);
  app.post('/api/live/sources/:id/key', atSurau);

  // ---- the box's side: what is waiting for it, and its answer ---------------------------------------------------

  const siteOnly = (request: FastifyRequest, reply: FastifyReply): { boxId: string } | null => {
    const a = request.auth;
    if (a == null || a.kind !== 'site') {
      send(reply, 404, { errors: [MSG.notFound] });
      return null;
    }
    return { boxId: a.boxId };
  };

  app.get('/api/sync/source-relay', async (request, reply) => {
    const site = siteOnly(request, reply);
    if (site === null) return reply;
    const surauId = reqSurau(request);
    const hit = polls.hit(`${surauId}:${site.boxId}`);
    if (!hit.ok) return tooMany(reply, hit.retryAfterSec);
    // the oldest waiting change for this box, and only while it waits
    const found = db.prepare("SELECT * FROM source_relay WHERE surau_id = ? AND box_id = ? AND state = 'pending' ORDER BY seq LIMIT 1").get(surauId, site.boxId);
    if (found === undefined) {
      // nothing waits for this box: a mark left at the Worker would only keep it cycling (kept while the camera's waits)
      enqueueCameraMark(db, site.boxId, false, now());
      return send(reply, 404, { code: 'none' });
    }
    const row = rowOf(found);
    return send(reply, 200, { seq: row.seq, op: row.op, sourceId: row.sourceId, boxId: row.boxId, ...(row.sealed !== null ? { sealed: row.sealed } : {}) });
  });

  app.post('/api/sync/source-relay/ack', async (request, reply) => {
    const site = siteOnly(request, reply);
    if (site === null) return reply;
    const surauId = reqSurau(request);
    const hit = polls.hit(`${surauId}:${site.boxId}`);
    if (!hit.ok) return tooMany(reply, hit.retryAfterSec);
    const b = request.body;
    if (!isRec(b) || typeof b.seq !== 'number' || !Number.isSafeInteger(b.seq) || typeof b.ok !== 'boolean') return send(reply, 400, { errors: [MSG.badRequest], code: 'invalid' });
    const found = db.prepare("SELECT * FROM source_relay WHERE surau_id = ? AND seq = ? AND box_id = ? AND state = 'pending'").get(surauId, b.seq, site.boxId);
    const row = found === undefined ? null : rowOf(found);
    // an old or foreign acknowledgement changes nothing
    if (row === null) return send(reply, 200, { acknowledged: false });
    const display = b.ok && row.op === 'put' ? cleanSourceBackup(b.display, { external: row.sourceId === 'external' }) : null;
    if (b.ok && row.op === 'put' && display === null) return send(reply, 400, { errors: [MSG.badRequest], code: 'invalid' });
    const code = b.ok ? null : typeof b.code === 'string' && FAIL_CODES.has(b.code) ? b.code : 'error';
    const at = now().toISOString();
    db.exec('BEGIN IMMEDIATE');
    try {
      db.prepare("UPDATE source_relay SET state = ?, code = ?, display_json = ?, acked_at = ? WHERE surau_id = ? AND source_id = ? AND seq = ? AND state = 'pending'").run(
        b.ok ? 'applied' : 'failed',
        code,
        display !== null ? JSON.stringify(display) : null,
        at,
        surauId,
        row.sourceId,
        b.seq,
      );
      // answered: the Worker stops telling the box (unless another change still waits for it)
      enqueueCameraMark(db, site.boxId, false, now());
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
    audit(surauId, `site:${site.boxId}`, null, 'ack', { seq: b.seq, ok: b.ok, ...(code !== null ? { code } : {}) });
    return send(reply, 200, { acknowledged: true });
  });
}
