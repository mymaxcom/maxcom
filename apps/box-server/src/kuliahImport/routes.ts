import { createHash } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { KI_LIMITS, safeFileName, tzOf } from '@surau/core';
import { can, OPS_ROLES } from '@surau/core';
import type { Role } from '@surau/core';
import { identityCan, tooMany } from '../auth/authz.ts';
import type { Limiters } from '../auth/authz.ts';
import { authLog } from '../auth/sessions.ts';
import { parseRoles } from '../auth/users.ts';
import { registerKuliahBoxRelay } from './boxRelay.ts';
import type { BoxRelayDeps } from './boxRelay.ts';
import { RELAY_PREFIX, relayHeadersPlausible, verifyRelay } from './relaySign.ts';
import type { ChangeBus } from '../events.ts';
import { reqSurau } from '../reqSurau.ts';
import { getSettings, getVersion } from '../settingsStore.ts';
import { confirmJob, KiError } from './confirm.ts';
import { featureOff, jobDir, makeJobDir, readJobFile, removeJobFiles, writeJobFile } from './files.ts';
import { ImportPipeline } from './pipeline.ts';
import { portErrorOf } from './ports.ts';
import type { KuliahImportPorts } from './ports.ts';
import { admitJob, quotaView } from './quota.ts';
import { activeJobOf, deleteUsage, getJob, newJobId, readyJobOf, updateJobIf, userNameOf, viewOf } from './store.ts';
import type { FileKind } from './store.ts';
import { undoImport } from './undo.ts';

export interface KuliahRouteDeps {
  db: DatabaseSync;
  dataDir: string;
  bus: ChangeBus;
  now: () => Date;
  role: 'box' | 'cloud';
  actorOf: (request: FastifyRequest) => string;
  deviceOf: (request: FastifyRequest) => string | undefined;
  ports: KuliahImportPorts;
  pipeline: ImportPipeline | null;
  globalPerDay: number;
  /** The request limits (`kuliahImport`: how often a surau may start a read, counted before any work). */
  limiters: Limiters;
  /** A box only: what the signed relay to the cloud needs. Absent: the box answers `409 cloud_only` as before. */
  relay?: Omit<BoxRelayDeps, 'db' | 'dataDir' | 'now'> | undefined;
}

const BODY_LIMIT = KI_LIMITS.pdfBytes + 1024;
const CONFIRM_BODY_LIMIT = 256 * 1024;
const HOOK_BODY_LIMIT = 64 * 1024;
const ID_RE = /^[0-9a-z]{20}$/;
/** Upload bodies are read whole into memory: at most this many at once for one surau and in total (the rest are turned away unread). */
const BODIES_PER_SURAU = 2;
const BODIES_TOTAL = 12;
/** A slot not given back (a connection that never ended cleanly) is ignored after this long. */
const BODY_SLOT_STALE_MS = 120_000;

/** The text of each code, for people (Malaysian BM). */
const MSG: Record<string, string> = {
  cloud_only: 'Hanya di awan MAXCOM',
  forbidden: 'Anda tiada kebenaran untuk ini',
  not_found: 'Tidak dijumpai',
  feature_off: 'Import jadual dimatikan buat sementara waktu',
  reader_unavailable: 'Perkhidmatan membaca jadual belum tersedia',
  server_busy: 'Pelayan sedang sibuk. Cuba sebentar lagi.',
  busy: 'Satu jadual sedang dibaca untuk surau ini',
  limit_day: 'Had fail untuk hari ini sudah dicapai',
  limit_month: 'Had fail untuk bulan ini sudah dicapai',
  limit_global: 'Perkhidmatan sedang sibuk hari ini. Cuba lagi esok.',
  unsupported_type: 'Fail ini bukan gambar atau PDF yang boleh dibaca',
  empty: 'Fail kosong',
  too_large: 'Fail terlalu besar',
  pdf_unavailable: 'Fail PDF belum boleh dibaca. Ambil gambar jadual.',
  not_retryable: 'Bacaan ini tidak boleh dicuba lagi',
  already_done: 'Bacaan ini sudah selesai',
  invalid: 'Senarai tidak sah',
  sha_mismatch: 'Fail berubah sejak semakan. Semak semula.',
  not_ready: 'Jadual belum siap dibaca',
  expired: 'Masa menyemak sudah tamat. Muat naik semula.',
  row_blocked: 'Penceramah yang dipilih untuk satu baris sudah tiada',
  nothing_to_save: 'Tiada kuliah baharu untuk disimpan',
  storage_full: 'Ruang simpanan surau penuh',
  already_undone: 'Import ini sudah dibatalkan',
  undo_blocked: 'Satu kuliah telah diubah selepas import ini',
  clock: 'Jam MAXCOM Kiosk Box tidak tepat. Semak tarikh dan masa Box.',
  replay: 'Permintaan ini sudah diterima',
};

function send(reply: FastifyReply, status: number, code: string, detail?: Record<string, string | number>): FastifyReply {
  reply.header('Cache-Control', 'no-store');
  return reply.code(status).send({ errors: [MSG[code] ?? MSG.invalid], code, ...(detail !== undefined ? { detail } : {}) });
}

/** The people's name of an actor string (`user:<id>`). */
function nameOfActor(db: DatabaseSync, actor: unknown): string | null {
  if (typeof actor !== 'string' || !actor.startsWith('user:')) return null;
  return userNameOf(db, actor.slice(5));
}

function guessKind(fileName: string): FileKind {
  const n = fileName.toLowerCase();
  return n.endsWith('.pdf') ? 'pdf' : n.endsWith('.png') ? 'png' : 'jpeg';
}

type Handler = (request: FastifyRequest, reply: FastifyReply) => Promise<unknown>;

/**
 * The routes of the lecture timetable import. Only the cloud does the work. A box (2026.11.16 b2) linked to the cloud
 * carries every route there over its signed relay (boxRelay.ts); a box without `relay` answers `409 cloud_only`.
 * The webhook is 404 on a box. A box never touches an import table.
 *
 * On the cloud each handler is reached two ways: by a person's own session at /api/kuliah/..., and by a linked box at
 * /api/sync/kuliah-relay/... acting for a person (relayCheck below). Both end in the same handler with the same
 * per-surau limits, quotas and permission rule.
 */
export function registerKuliahImportRoutes(app: FastifyInstance, deps: KuliahRouteDeps): void {
  const { db, dataDir, bus, now, role, ports } = deps;
  const pipeline = deps.pipeline;

  if (role === 'box' && deps.relay !== undefined) {
    registerKuliahBoxRelay(app, { db, dataDir, now, ...deps.relay });
    registerReaderHook();
    return;
  }

  /** The person a verified relayed call acts for, by request (cloud only; set by relayCheck before the handler). */
  const relayed = new WeakMap<FastifyRequest, { surauId: string; userId: string }>();
  const actorOf = (request: FastifyRequest): string => {
    const r = relayed.get(request);
    return r !== undefined ? `user:${r.userId}` : deps.actorOf(request);
  };
  const deviceOf = (request: FastifyRequest): string | undefined => (relayed.has(request) ? undefined : deps.deviceOf(request));

  /** Role, permission and kind of identity, in that order. Null when the answer was already sent. */
  const guard = (request: FastifyRequest, reply: FastifyReply): { surauId: string; userId: string } | null => {
    if (role !== 'cloud') { send(reply, 409, 'cloud_only'); return null; }
    const r = relayed.get(request);
    if (r !== undefined) return r;
    if (!identityCan(request.auth, 'assets:write') || !identityCan(request.auth, 'content:write')) { send(reply, 403, 'forbidden'); return null; }
    const a = request.auth;
    if (a === null || a === undefined || a.kind !== 'user') { send(reply, 403, 'forbidden'); return null; }
    return { surauId: reqSurau(request), userId: a.userId };
  };

  /** Every handler, for the relay copy registered at the end (cloud only). */
  const relayRoutes: Array<{ method: 'GET' | 'POST'; sub: string; opts: Record<string, unknown>; handler: Handler }> = [];
  const reg = (target: FastifyInstance, method: 'GET' | 'POST', sub: string, opts: Record<string, unknown>, handler: Handler): void => {
    target.route({ method, url: `/api/kuliah${sub}`, ...opts, handler });
    relayRoutes.push({ method, sub, opts, handler });
  };

  /**
   * The relay's door (cloud, SECURITY): a site identity only (anything else: 404, as an unknown route); the box's
   * signature over method, path, query, box, person, time, nonce and body (relaySign.ts); then the person must be an
   * active person OF THAT SITE'S SURAU whose own roles (ops roles never count) hold content:write and assets:write.
   * The surau is the site's, from its link row, never from the call. Confirm's JSON is parsed only after all that.
   */
  const relayCheck = async (request: FastifyRequest, reply: FastifyReply): Promise<unknown> => {
    const a = request.auth;
    if (role !== 'cloud' || a === null || a === undefined || a.kind !== 'site') return send(reply, 404, 'not_found');
    const raw = Buffer.isBuffer(request.body) ? request.body : Buffer.alloc(0);
    const v = verifyRelay(db, { method: request.method, path: request.raw.url ?? '', boxId: a.boxId, headers: request.headers as Record<string, unknown>, body: raw, now: now() });
    if ('status' in v) {
      authLog(db, now(), 'box_call_refused', false, { detail: `kuliah-relay:${v.code}`, ip: request.ip });
      return send(reply, v.status, v.code === 'replay' ? 'replay' : v.code === 'clock' ? 'clock' : 'forbidden');
    }
    const row = db.prepare('SELECT roles_json, active FROM users WHERE id = ? AND surau_id = ?').get(v.userId, a.surauId);
    // the person's stored roles read as a session reads them (unknown names dropped), minus the ops roles
    const roles: Role[] = parseRoles(row?.roles_json ?? '[]').filter((x) => !(OPS_ROLES as readonly string[]).includes(x));
    if (row === undefined || Number(row.active) !== 1 || !can(roles, 'content:write') || !can(roles, 'assets:write')) {
      authLog(db, now(), 'box_call_refused', false, { detail: 'kuliah-relay:person', ip: request.ip });
      return send(reply, 403, 'forbidden');
    }
    if (request.method === 'POST' && /\/confirm$/.test(request.routeOptions.url ?? '')) {
      try {
        request.body = raw.length === 0 ? null : (JSON.parse(raw.toString('utf8')) as unknown);
      } catch {
        return send(reply, 400, 'invalid');
      }
    } else if (request.method === 'POST' && !/\/import\/jobs$/.test(request.routeOptions.url ?? '')) {
      request.body = null;
    }
    relayed.set(request, { surauId: a.surauId, userId: v.userId });
    return undefined;
  };

  const idOf = (request: FastifyRequest): string | null => {
    const id = (request.params as { id?: unknown }).id;
    return typeof id === 'string' && ID_RE.test(id) ? id : null;
  };

  const pdfOn = (): boolean => ports.reader !== null && ports.pdf !== false;

  /** The refusals every start of a read shares (create and retry): switch, reader, then the work-in-hand limits. */
  const startRefusal = (reply: FastifyReply): FastifyReply | null => {
    if (featureOff(dataDir)) return send(reply, 503, 'feature_off');
    if (ports.reader === null || pipeline === null) return send(reply, 503, 'reader_unavailable');
    return null;
  };

  reg(app, 'GET', '/import/state', {}, async (request, reply) => {
    const g = guard(request, reply);
    if (g === null) return reply;
    const tz = tzOf(getSettings(db, g.surauId));
    const active = activeJobOf(db, g.surauId);
    const ready = readyJobOf(db, g.surauId);
    reply.header('Cache-Control', 'no-store');
    return {
      enabled: !featureOff(dataDir) && ports.reader !== null && pipeline !== null,
      pdf: pdfOn(),
      limits: { imageBytes: KI_LIMITS.imageBytes, pdfBytes: KI_LIMITS.pdfBytes, pdfPages: KI_LIMITS.pdfPages },
      quota: quotaView(db, g.surauId, now(), tz),
      active: active === null ? null : viewOf(db, active, false),
      ready: ready === null ? null : viewOf(db, ready, false),
    };
  });

  /**
   * A member opened the import screen: start the reader VM now so it is ready when a file arrives. Same person check as
   * every import route; nothing is read from the body; the start runs in the background and is limited by the reader
   * client to one call in a short window (a busy surau, or many suraus, cannot make more). Always 202: the answer says
   * nothing about the reader.
   */
  reg(app, 'POST', '/import/warm', { bodyLimit: 1_024 }, async (request, reply) => {
    const g = guard(request, reply);
    if (g === null) return reply;
    const reader = ports.reader;
    // never while the machine is in use for any surau (a start call must not disturb another surau's run)
    if (!featureOff(dataDir) && reader !== null && pipeline !== null && typeof reader.warm === 'function' && pipeline.readerIdle()) {
      void reader.warm().catch(() => undefined);
    }
    reply.header('Cache-Control', 'no-store');
    return reply.code(202).send({ ok: true });
  });

  /** Bodies being read right now, by request; a slot is taken before the body is read and given back when the request ends. */
  const bodies = new Map<FastifyRequest, { surauId: string; at: number }>();
  const takeBodySlot = async (request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply | undefined> => {
    if (role !== 'cloud' || request.tenant === null || request.tenant === undefined) return undefined; // the handler answers cloud_only
    const at = Date.now();
    let mine = 0;
    let all = 0;
    for (const [r, b] of bodies) {
      if (at - b.at > BODY_SLOT_STALE_MS) { bodies.delete(r); continue; }
      all += 1;
      if (b.surauId === request.tenant.surauId) mine += 1;
    }
    if (mine >= BODIES_PER_SURAU || all >= BODIES_TOTAL) {
      reply.header('Retry-After', '5');
      return send(reply, 503, 'server_busy');
    }
    bodies.set(request, { surauId: request.tenant.surauId, at });
    return undefined;
  };
  const giveBodySlot = async (request: FastifyRequest): Promise<void> => { bodies.delete(request); };

  void app.register(async (scope) => {
    // the type header of an upload is never trusted: every body is read as bytes and the bytes decide
    scope.removeAllContentTypeParsers();
    scope.addContentTypeParser('*', { parseAs: 'buffer', bodyLimit: BODY_LIMIT }, (_request, body, done) => done(null, body));

    reg(scope, 'POST', '/import/jobs', { bodyLimit: BODY_LIMIT, onRequest: takeBodySlot, onResponse: giveBodySlot, onRequestAbort: giveBodySlot }, async (request, reply) => {
      const g = guard(request, reply);
      if (g === null) return reply;
      // before any work on the file: a refused file is not counted in the day, so the request limiter is what bounds it
      const hit = deps.limiters.kuliahImport.hit(`s:${g.surauId}`);
      if (!hit.ok) return tooMany(reply, hit.retryAfterSec);
      const refused = startRefusal(reply);
      if (refused !== null) return refused;
      const body: unknown = request.body;
      if (!Buffer.isBuffer(body) || body.length === 0) return send(reply, 400, 'empty');
      let kind: FileKind;
      try {
        kind = ports.sniff(body);
      } catch (e) {
        const pe = portErrorOf(e);
        if (pe === null) throw e;
        const code = pe.code in MSG ? pe.code : 'unsupported_type';
        return send(reply, pe.status === 413 ? 413 : 400, code, pe.code === 'too_large' ? { max: pe.detail?.max ?? KI_LIMITS.imageBytes } : pe.detail);
      }
      if (kind === 'pdf' && !pdfOn()) return send(reply, 503, 'pdf_unavailable');
      if (kind === 'pdf') {
        const pdfHit = deps.limiters.kuliahImportPdf.hit(`s:${g.surauId}`);
        if (!pdfHit.ok) return tooMany(reply, pdfHit.retryAfterSec);
      }

      const q = (request.query as { name?: unknown }).name;
      const settings = getSettings(db, g.surauId);
      const at = now();
      const jobId = newJobId();
      const verdict = admitJob(db, {
        surauId: g.surauId, jobId, fileName: safeFileName(typeof q === 'string' ? q : ''), kind, sha256: createHash('sha256').update(body).digest('hex'),
        bytes: body.length, createdBy: g.userId, deviceId: deviceOf(request) ?? null, now: at, tz: tzOf(settings),
        enabled: !featureOff(dataDir), globalPerDay: deps.globalPerDay,
      });
      if (!verdict.ok) {
        const status = verdict.code === 'busy' ? 409 : verdict.code === 'limit_day' || verdict.code === 'limit_month' ? 429 : 503;
        if (typeof verdict.detail?.resetAt === 'string') {
          reply.header('Retry-After', String(Math.max(1, Math.ceil((Date.parse(verdict.detail.resetAt) - at.getTime()) / 1000))));
        }
        return send(reply, status, verdict.code, verdict.detail);
      }
      try {
        const dir = makeJobDir(dataDir, g.surauId, jobId);
        writeJobFile(dir, 'source.bin', body);
      } catch {
        // the file could not be kept: nothing was started, so nothing counts
        removeJobFiles(dataDir, g.surauId, jobId);
        db.prepare('DELETE FROM kuliah_import_jobs WHERE surau_id = ? AND id = ?').run(g.surauId, jobId);
        deleteUsage(db, g.surauId, jobId);
        return send(reply, 503, 'server_busy');
      }
      pipeline!.kick();
      reply.header('Cache-Control', 'no-store');
      return reply.code(202).send({ job: viewOf(db, getJob(db, g.surauId, jobId)!, false) });
    });
  });

  reg(app, 'GET', '/import/jobs/:id', {}, async (request, reply) => {
    const g = guard(request, reply);
    if (g === null) return reply;
    const id = idOf(request);
    if (id === null || getJob(db, g.surauId, id) === null) return send(reply, 404, 'not_found');
    await pipeline?.pollJob(g.surauId, id);
    const row = getJob(db, g.surauId, id);
    if (row === null) return send(reply, 404, 'not_found');
    reply.header('Cache-Control', 'no-store');
    return { job: viewOf(db, row, true) };
  });

  const sendFile = (reply: FastifyReply, bytes: Buffer, mime: string): FastifyReply => {
    reply.header('Cache-Control', 'no-store');
    reply.header('X-Content-Type-Options', 'nosniff');
    reply.header('Content-Type', mime);
    return reply.send(bytes);
  };
  const LIVE_FILES = new Set(['queued', 'reading', 'ready', 'failed']);

  reg(app, 'GET', '/import/jobs/:id/pages/:n', {}, async (request, reply) => {
    const g = guard(request, reply);
    if (g === null) return reply;
    const id = idOf(request);
    const n = (request.params as { n?: unknown }).n;
    const row = id === null ? null : getJob(db, g.surauId, id);
    if (row === null || typeof n !== 'string' || !/^[1-6]$/.test(n) || !LIVE_FILES.has(row.status)) return send(reply, 404, 'not_found');
    const page = row.pages?.find((p) => p.index === Number(n));
    const bytes = page === undefined ? null : readJobFile(jobDir(dataDir, g.surauId, row.id), page.name);
    if (page === undefined || bytes === null) return send(reply, 404, 'not_found');
    return sendFile(reply, bytes, page.mime);
  });

  reg(app, 'GET', '/import/jobs/:id/faces/:n', {}, async (request, reply) => {
    const g = guard(request, reply);
    if (g === null) return reply;
    const id = idOf(request);
    const n = (request.params as { n?: unknown }).n;
    const row = id === null ? null : getJob(db, g.surauId, id);
    if (row === null || row.status !== 'ready' || typeof n !== 'string' || !/^\d{1,2}$/.test(n)) return send(reply, 404, 'not_found');
    const bytes = readJobFile(jobDir(dataDir, g.surauId, row.id), `face-${Number(n)}.jpg`);
    if (bytes === null) return send(reply, 404, 'not_found');
    return sendFile(reply, bytes, 'image/jpeg');
  });

  reg(app, 'POST', '/import/jobs/:id/retry', {}, async (request, reply) => {
    const g = guard(request, reply);
    if (g === null) return reply;
    const id = idOf(request);
    const row = id === null ? null : getJob(db, g.surauId, id);
    if (row === null) return send(reply, 404, 'not_found');
    const refused = startRefusal(reply);
    if (refused !== null) return refused;
    const view = viewOf(db, row, false);
    const dir = jobDir(dataDir, g.surauId, row.id);
    const filesThere = row.pages !== null && row.pages.every((p) => readJobFile(dir, p.name) !== null);
    if (row.status !== 'failed' || view.failure?.retryable !== true || !filesThere) return send(reply, 409, 'not_retryable');
    const other = activeJobOf(db, g.surauId);
    if (other !== null) return send(reply, 409, 'busy', { jobId: other.id, fileName: other.fileName, by: userNameOf(db, other.createdBy), at: other.createdAt });
    // no usage row: a retry is the same file
    const ok = updateJobIf(db, g.surauId, row.id, ['failed'], {
      status: 'queued', stage: 'pages', attempt: row.attempt + 1, runId: null, runStartedAt: null, lastPollAt: null, failureCode: null,
    }, now());
    if (!ok) return send(reply, 409, 'not_retryable');
    pipeline!.kick();
    reply.header('Cache-Control', 'no-store');
    return reply.code(202).send({ job: viewOf(db, getJob(db, g.surauId, row.id)!, false) });
  });

  reg(app, 'POST', '/import/jobs/:id/cancel', {}, async (request, reply) => {
    const g = guard(request, reply);
    if (g === null) return reply;
    const id = idOf(request);
    if (id === null || getJob(db, g.surauId, id) === null) return send(reply, 404, 'not_found');
    const done = pipeline !== null ? await pipeline.cancel(g.surauId, id) : null;
    if (done === null) return send(reply, 404, 'not_found');
    if (done === false) return send(reply, 409, 'already_done');
    reply.header('Cache-Control', 'no-store');
    return { job: viewOf(db, done, false) };
  });

  reg(app, 'POST', '/import/jobs/:id/confirm', { bodyLimit: CONFIRM_BODY_LIMIT }, async (request, reply) => {
    const g = guard(request, reply);
    if (g === null) return reply;
    const id = idOf(request);
    if (id === null) return send(reply, 404, 'not_found');
    try {
      const result = confirmJob({
        db, dataDir, surauId: g.surauId, jobId: id, body: request.body, actor: actorOf(request),
        actorName: userNameOf(db, g.userId), deviceId: deviceOf(request) ?? null, now: now(),
      });
      if (!result.repeated) bus.emit(getVersion(db, g.surauId), g.surauId);
      reply.header('Cache-Control', 'no-store');
      return result;
    } catch (e) {
      if (e instanceof KiError) return send(reply, e.status, e.code, e.detail);
      throw e;
    }
  });

  const recordOf = (r: Record<string, unknown>): Record<string, unknown> => ({
    id: String(r.id), fileName: String(r.file_name), kind: typeof r.kind === 'string' ? r.kind : guessKind(String(r.file_name)),
    lectures: Number(r.lectures), newLecturers: Number(r.new_lecturers), skippedDuplicate: Number(r.skipped_duplicate),
    dateFrom: String(r.date_from), dateTo: String(r.date_to), byName: String(r.actor_name), createdAt: String(r.created_at),
    undoneAt: typeof r.undone_at === 'string' ? r.undone_at : null, undoneByName: nameOfActor(db, r.undone_by),
  });
  const RECORD_SQL = `SELECT i.*, j.kind AS kind FROM kuliah_imports i LEFT JOIN kuliah_import_jobs j ON j.surau_id = i.surau_id AND j.id = i.job_id`;

  reg(app, 'GET', '/imports', {}, async (request, reply) => {
    const g = guard(request, reply);
    if (g === null) return reply;
    reply.header('Cache-Control', 'no-store');
    return { imports: db.prepare(`${RECORD_SQL} WHERE i.surau_id = ? ORDER BY i.created_at DESC, i.id DESC LIMIT 200`).all(g.surauId).map(recordOf) };
  });

  reg(app, 'GET', '/imports/:id', {}, async (request, reply) => {
    const g = guard(request, reply);
    if (g === null) return reply;
    const id = idOf(request);
    const r = id === null ? undefined : db.prepare(`${RECORD_SQL} WHERE i.surau_id = ? AND i.id = ?`).get(g.surauId, id);
    if (r === undefined) return send(reply, 404, 'not_found');
    const items = db.prepare('SELECT kind, item_id FROM kuliah_import_items WHERE surau_id = ? AND import_id = ? ORDER BY kind, item_id').all(g.surauId, id!)
      .map((x) => ({ kind: String(x.kind), itemId: String(x.item_id) }));
    reply.header('Cache-Control', 'no-store');
    return { ...recordOf(r), items };
  });

  reg(app, 'POST', '/imports/:id/undo', {}, async (request, reply) => {
    const g = guard(request, reply);
    if (g === null) return reply;
    const id = idOf(request);
    if (id === null) return send(reply, 404, 'not_found');
    try {
      const r = undoImport(db, g.surauId, id, actorOf(request), now());
      bus.emit(getVersion(db, g.surauId), g.surauId);
      reply.header('Cache-Control', 'no-store');
      return r;
    } catch (e) {
      if (e instanceof KiError) return send(reply, e.status, e.code, e.detail);
      throw e;
    }
  });

  // The same handlers for a linked box acting for a person. Every body is read as bytes so the signature is checked on
  // exactly what the box signed; relayCheck runs after the body is read and before the handler. Registered on every
  // role (a box without the relay answers 404 there: no site identity exists on a box).
  {
    void app.register(async (scope) => {
      scope.removeAllContentTypeParsers();
      scope.addContentTypeParser('*', { parseAs: 'buffer', bodyLimit: BODY_LIMIT }, (_request, body, done) => done(null, body));
      // before any body is read or an upload slot is taken: only a site, with headers that could verify, in the window
      scope.addHook('onRequest', async (request, reply) => {
        const a = request.auth;
        if (a === null || a === undefined || a.kind !== 'site') return send(reply, 404, 'not_found');
        const p = relayHeadersPlausible(request.headers as Record<string, unknown>, now());
        if (p !== 'ok') {
          authLog(db, now(), 'box_call_refused', false, { detail: `kuliah-relay:${p}`, ip: request.ip });
          return send(reply, 403, p === 'clock' ? 'clock' : 'forbidden');
        }
        return undefined;
      });
      for (const r of relayRoutes) {
        const opts = r.sub === '/import/jobs' ? r.opts : { ...r.opts, bodyLimit: CONFIRM_BODY_LIMIT };
        scope.route({ method: r.method, url: `${RELAY_PREFIX}${r.sub}`, ...opts, preHandler: relayCheck, handler: r.handler });
      }
    });
  }

  registerReaderHook();

  // The webhook of the timetable reader: public, but it acts only for a correctly signed, fresh, unseen delivery.
  function registerReaderHook(): void {
  void app.register(async (scope) => {
    scope.removeAllContentTypeParsers();
    scope.addContentTypeParser('*', { parseAs: 'buffer', bodyLimit: HOOK_BODY_LIMIT }, (_request, body, done) => done(null, body));
    // whatever goes wrong (oversized body, bad bytes) the sender learns nothing but 401
    scope.setErrorHandler((_error, _request, reply) => reply.code(401).send({ error: 'unauthorised' }));

    scope.post('/api/hooks/reader', { bodyLimit: HOOK_BODY_LIMIT }, async (request, reply) => {
      reply.header('Cache-Control', 'no-store');
      if (role !== 'cloud') return reply.code(404).send({ errors: ['not found'] });
      const reader = ports.reader;
      const body: unknown = request.body;
      if (reader === null || pipeline === null || !Buffer.isBuffer(body)) return reply.code(401).send({ error: 'unauthorised' });
      // the signature is checked on the raw bytes, before anything is parsed or looked up
      const ev = reader.verifyHook(body, request.headers, now());
      if (ev === null) return reply.code(401).send({ error: 'unauthorised' });
      const fresh = db.prepare('INSERT OR IGNORE INTO kuliah_import_hooks (id, at) VALUES (?, ?)').run(ev.id, now().toISOString());
      if (Number(fresh.changes) > 0) pipeline.hook(ev);
      return reply.code(204).send();
    });
  });
  }
}
