import { randomBytes } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { KI_LIMITS } from '@surau/core';
import type { Permission } from '@surau/core';
import { bearerToken, identityCan } from '../auth/authz.ts';
import { resolveSession } from '../auth/sessions.ts';
import { isPublicRelayPath, PUBLIC_RELAY_PREFIX, publicRelayNeeds } from '../publicItems/relayPaths.ts';
import { getSettings } from '../settingsStore.ts';
import { BOX_REPORT_HEADERS } from '../sync/agent.ts';
import { loadSyncKey, normaliseCloudUrl } from '../sync/syncKey.ts';
import { LOCAL_SURAU_ID } from '../tenant.ts';
import { isRelayPath, RELAY_PREFIX, signRelay } from './relaySign.ts';

/**
 * The box's half of the lecture timetable import (release 2026.11.16 b2; decision kuliah-import-box-relay.md).
 * SECURITY scope.
 *
 * The box and the app work without the cloud; reading a timetable picture is a cloud service. On the surau network the
 * app (phone, iPad web app, Windows app) calls its own box at the import's usual paths. The box:
 *   1. checks the person exactly as the cloud does (a signed-in person holding content:write and assets:write);
 *   2. refuses with 409 `cloud_not_linked` when this box is not linked (the app shows how to link);
 *   3. carries the call to `/api/sync/kuliah-relay/...` on its cloud with the site's bearer token and an ES256 signature
 *      over method, path, query, box id, person, time, nonce and body (relaySign.ts); the cloud runs it as that person;
 *   4. passes back only the status, a known content type, Retry-After and the body (size-capped);
 *   5. when the cloud sleeps, sends the signed wake once and answers 503 `waking` with Retry-After (the app waits);
 *      when the cloud cannot be reached, 503 `offline`.
 * The same way carries the surau website pages (`/api/public-items`, `/api/public-posts`; publicItems/relayPaths.ts): a web
 * page of the box may not call the cloud itself. They differ in three things: the person needs the permission of the
 * route, changes go to the cloud one after the other in the order they came, and an older cloud is told apart from one
 * that cannot be reached (404 `cloud_old`). A change that waited its turn is checked again before it goes (the person
 * still there, signed in and allowed), says in `askedAgo` how long it waited, and is answered within CALL_TIMEOUT_MS of
 * its arrival, which is less than the app waits.
 *
 * It never follows a redirect, never logs a token, a body or what the cloud answered, and never changes a local table.
 */

const UPLOAD_LIMIT = KI_LIMITS.pdfBytes + 1024;
const SMALL_LIMIT = 256 * 1024;
const UPLOAD_TIMEOUT_MS = 120_000;
const CALL_TIMEOUT_MS = 25_000;
/** The largest answer passed back (a page picture is at most a few MB). */
const ANSWER_CAP = 16 * 1024 * 1024;
/** Uploads read into memory at once on this box. */
const UPLOADS_AT_ONCE = 2;
/** Relayed calls of any kind in flight at once on this box (each may hold an answer of up to ANSWER_CAP). */
const RELAYS_AT_ONCE = 6;
/** The website pages have counts of their own, one for reads and one for changes: a page still opens while changes wait. */
const PUBLIC_AT_ONCE = 3;
/** A change that waited is not sent when less than this is left of its time. */
const MIN_CALL_MS = 5_000;
/** The largest `askedAgo` the cloud takes (publicItems/routes.ts). */
const MAX_ASKED_AGO_MS = 3_600_000;
/** A slot not given back (a connection that never ended cleanly) is ignored after this long. */
const SLOT_STALE_MS = 180_000;
/** At most one wake per this long. */
const WAKE_EVERY_MS = 30_000;
const PASS_TYPES = new Set(['application/json', 'image/jpeg', 'image/png', 'image/webp']);

const MSG: Record<string, string> = {
  forbidden: 'Anda tiada kebenaran untuk ini',
  cloud_old: 'Awan MAXCOM perlu dikemas kini',
  cloud_not_linked: 'Surau ini belum dipautkan ke awan MAXCOM',
  offline: 'Awan MAXCOM tidak dapat dihubungi',
  waking: 'Awan MAXCOM sedang dihidupkan. Sila tunggu sebentar.',
  server_busy: 'Pelayan sedang sibuk. Cuba sebentar lagi.',
  invalid: 'Permintaan tidak sah',
  not_found: 'Tidak dijumpai',
  too_large: 'Fail terlalu besar',
};

function send(reply: FastifyReply, status: number, code: string, retryAfterSec?: number): FastifyReply {
  reply.header('Cache-Control', 'no-store');
  if (retryAfterSec !== undefined) reply.header('Retry-After', String(retryAfterSec));
  return reply.code(status).send({ errors: [MSG[code] ?? MSG.invalid], code });
}

export interface BoxRelayDeps {
  db: DatabaseSync;
  dataDir: string;
  now: () => Date;
  boxId: string;
  /** The signed wake of the sync agent (false: not linked or sync off). */
  wake: () => Promise<boolean>;
  fetchImpl: typeof fetch;
  /** A cloud address that overrides the one stored at link (tests). */
  cloudUrl?: string | null | undefined;
}

/** [method, the path after /api/kuliah as a pattern, the largest body]. Exactly the cloud's routes. */
const ROUTES: Array<[string, string, number]> = [
  ['GET', '/import/state', 0],
  ['POST', '/import/warm', SMALL_LIMIT],
  ['POST', '/import/jobs', UPLOAD_LIMIT],
  ['GET', '/import/jobs/:id', 0],
  ['GET', '/import/jobs/:id/pages/:n', 0],
  ['GET', '/import/jobs/:id/faces/:n', 0],
  ['POST', '/import/jobs/:id/retry', SMALL_LIMIT],
  ['POST', '/import/jobs/:id/cancel', SMALL_LIMIT],
  ['POST', '/import/jobs/:id/confirm', SMALL_LIMIT],
  ['GET', '/imports', 0],
  ['GET', '/imports/:id', 0],
  ['POST', '/imports/:id/undo', SMALL_LIMIT],
];

const PUBLIC_ROUTES: Array<['GET' | 'POST' | 'PUT', string]> = [
  ['GET', '/public-items'],
  ['POST', '/public-items/:item/enable'],
  ['POST', '/public-items/:item/disable'],
  ['POST', '/public-items/:item/rotate'],
  ['PUT', '/public-items/:item/sites'],
  ['GET', '/public-posts'],
  ['PUT', '/public-posts/:kind/:id'],
];

/** One group of routes the box carries: from where, to where, and for whom. */
interface Carried {
  prefix: string;
  relayPrefix: string;
  pathOk: (pathWithQuery: string) => boolean;
  /** The permissions the person needs for a relay path. */
  needs: (path: string) => readonly Permission[];
}

const IMPORT: Carried = { prefix: '/api/kuliah', relayPrefix: RELAY_PREFIX, pathOk: isRelayPath, needs: () => ['assets:write', 'content:write'] };
const PUBLIC: Carried = { prefix: '/api', relayPrefix: PUBLIC_RELAY_PREFIX, pathOk: isPublicRelayPath, needs: (path) => [publicRelayNeeds(path)] };

/** The reason code of an answer of the cloud's own routes; null when it has none. */
function codeOf(bytes: Buffer): string | null {
  try {
    const code = (JSON.parse(bytes.toString('utf8')) as { code?: unknown } | null)?.code;
    return typeof code === 'string' ? code : null;
  } catch {
    return null;
  }
}

/** A change that waited here was asked that much longer ago than its body says. Any other body goes as it came. */
function withWaited(body: Buffer, waitedMs: number): Buffer {
  const waited = Math.round(waitedMs);
  if (waited <= 0) return body;
  try {
    const value = JSON.parse(body.toString('utf8')) as { askedAgo?: unknown } | null;
    const ago = value?.askedAgo;
    // one the cloud would refuse is left for the cloud to refuse
    if (typeof ago !== 'number' || !Number.isInteger(ago) || ago < 0 || ago > MAX_ASKED_AGO_MS) return body;
    return Buffer.from(JSON.stringify({ ...value, askedAgo: Math.min(ago + waited, MAX_ASKED_AGO_MS) }));
  } catch {
    return body;
  }
}

export function registerKuliahBoxRelay(app: FastifyInstance, d: BoxRelayDeps): void {
  // slots by request with their start time; a slot older than SLOT_STALE_MS no longer counts
  const uploadSlots = new Map<FastifyRequest, number>();
  const relaySlots = new Map<FastifyRequest, number>();
  const publicSlots = new Map<FastifyRequest, number>();
  const publicReads = new Map<FastifyRequest, number>();
  const live = (m: Map<FastifyRequest, number>): number => {
    const t = Date.now();
    for (const [r, at] of m) if (t - at > SLOT_STALE_MS) m.delete(r);
    return m.size;
  };
  const release = (request: FastifyRequest): void => {
    uploadSlots.delete(request);
    relaySlots.delete(request);
    publicSlots.delete(request);
    publicReads.delete(request);
  };
  let lastWake = 0;

  const link = (): { token: string; base: string; privateJwk: Parameters<typeof signRelay>[0] } | null => {
    try {
      if (getSettings(d.db, LOCAL_SURAU_ID).cloudSync.enabled !== true) return null;
      const key = loadSyncKey(d.dataDir);
      if (key === null) return null;
      const override = d.cloudUrl ? normaliseCloudUrl(d.cloudUrl) : null;
      return { token: key.siteToken, base: override ?? key.cloudUrl, privateJwk: key.privateJwk };
    } catch {
      return null;
    }
  };

  const wakeOnce = (): void => {
    const t = Date.now();
    if (t - lastWake < WAKE_EVERY_MS) return;
    lastWake = t;
    void d.wake().catch(() => false);
  };

  /** The path of the call at the cloud's door; empty when it is not one of the group. */
  const askedOf = (c: Carried, request: FastifyRequest): string => {
    const raw = request.raw.url ?? '';
    return raw.startsWith(`${c.prefix}/`) ? `${c.relayPrefix}${raw.slice(c.prefix.length)}` : '';
  };
  /** The signed-in person with the rights for this call, else null. */
  const personOf = (c: Carried, request: FastifyRequest): { userId: string } | null => {
    const a = request.auth;
    return a !== null && a !== undefined && a.kind === 'user' && c.needs(askedOf(c, request)).every((p) => identityCan(a, p)) ? a : null;
  };

  const relay = async (c: Carried, request: FastifyRequest, reply: FastifyReply, upload: boolean, waitedMs = 0): Promise<FastifyReply> => {
    const a = personOf(c, request);
    if (a === null) return send(reply, 403, 'forbidden');
    const asked = askedOf(c, request);
    if (!c.pathOk(asked)) return send(reply, 400, 'invalid');
    const l = link();
    if (l === null) return send(reply, 409, 'cloud_not_linked');
    // sign exactly the path and query that go on the wire: the URL parser re-encodes some characters of a query
    // (an apostrophe in a file name becomes %27), and the cloud checks the bytes it receives
    let target: URL;
    try {
      target = new URL(asked, `${l.base}/`);
    } catch {
      return send(reply, 400, 'invalid');
    }
    const path = `${target.pathname}${target.search}`;
    if (!c.pathOk(path) || target.origin !== new URL(l.base).origin) return send(reply, 400, 'invalid');
    const sent: Buffer = Buffer.isBuffer(request.body) ? request.body : Buffer.alloc(0);
    const body = withWaited(sent, waitedMs);
    if (upload && body.length === 0) return send(reply, 400, 'invalid');

    const headers: Record<string, string> = {
      Authorization: `Bearer ${l.token}`,
      ...BOX_REPORT_HEADERS,
      ...signRelay(l.privateJwk, {
        method: request.method, path, boxId: d.boxId, userId: a.userId, body, now: d.now(), nonce: randomBytes(24).toString('base64url'),
      }),
    };
    if (request.method !== 'GET') headers['Content-Type'] = 'application/octet-stream';

    let res: Response;
    try {
      res = await d.fetchImpl(target.toString(), {
        method: request.method,
        headers,
        ...(request.method !== 'GET' ? { body } : {}),
        redirect: 'manual',
        signal: AbortSignal.timeout(upload ? UPLOAD_TIMEOUT_MS : CALL_TIMEOUT_MS - Math.round(waitedMs)),
      });
    } catch {
      return send(reply, 503, 'offline', 30);
    }

    const type = (res.headers.get('content-type') ?? '').split(';')[0]!.trim().toLowerCase();
    const declared = Number(res.headers.get('content-length') ?? '0');
    if (res.status >= 300 && res.status < 400) {
      void res.body?.cancel().catch(() => undefined);
      return send(reply, 503, 'offline', 30);
    }
    if (Number.isFinite(declared) && declared > ANSWER_CAP) {
      void res.body?.cancel().catch(() => undefined);
      return send(reply, 502, 'invalid');
    }
    // read with the cap enforced while reading: an answer with no or a false length cannot fill the box's memory
    let bytes: Buffer;
    try {
      const chunks: Buffer[] = [];
      let size = 0;
      if (res.body !== null) {
        const reader = res.body.getReader();
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          size += value.byteLength;
          if (size > ANSWER_CAP) {
            void reader.cancel().catch(() => undefined);
            return send(reply, 502, 'invalid');
          }
          chunks.push(Buffer.from(value));
        }
      }
      bytes = Buffer.concat(chunks, size);
    } catch {
      return send(reply, 503, 'offline', 30);
    }

    // 404 with no `code`: a cloud from before this release has no relay route; tell the app the cloud cannot be used now
    // rather than "not found". The website pages have a text of their own for it.
    if (res.status === 404 && codeOf(bytes) === null) {
      return c === PUBLIC ? send(reply, 404, 'cloud_old') : send(reply, 503, 'offline', 300);
    }

    // 401 from the cloud on a relayed call means the cloud no longer takes this box (link revoked or replaced), never
    // that the person's own session ended: say the surau is not linked, so the app does not ask them to unlock again
    // (but a wrong PIN for a website change is about that PIN)
    if (res.status === 401 && !(c === PUBLIC && codeOf(bytes) === 'wrong_pin')) return send(reply, 409, 'cloud_not_linked');

    // A 503 that is not the import's own answer (no `code`) comes from the cloud's front door: the cloud sleeps or is
    // starting. Wake it once and tell the app to wait.
    if (res.status === 503) {
      if (type !== 'application/json' || codeOf(bytes) === null) {
        wakeOnce();
        const ra = Number(res.headers.get('retry-after'));
        return send(reply, 503, 'waking', Number.isInteger(ra) && ra > 0 && ra <= 600 ? ra : 15);
      }
    }

    reply.code(res.status);
    reply.header('Cache-Control', 'no-store');
    reply.header('X-Content-Type-Options', 'nosniff');
    const ra = res.headers.get('retry-after');
    if (ra !== null && /^\d{1,6}$/.test(ra)) reply.header('Retry-After', String(Math.min(Number(ra), 86_400)));
    if (PASS_TYPES.has(type)) reply.header('Content-Type', type === 'application/json' ? 'application/json; charset=utf-8' : type);
    else reply.header('Content-Type', 'application/octet-stream');
    return reply.send(bytes);
  };

  /** The last change of the website pages on its way: the next one waits for it, so the last choice wins. */
  let line: Promise<unknown> = Promise.resolve();
  const relayInOrder = (request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> => {
    const came = performance.now();
    // a PUT or POST whose body is read gets no abort hook: the connection itself is asked
    const gone = (): boolean => reply.raw.destroyed || request.raw.socket.destroyed === true;
    /** The change that waited its turn, when it may still go. */
    const turn = async (): Promise<FastifyReply> => {
      // given up by the person while it waited: they were told it failed, so it is not sent
      if (gone()) {
        release(request);
        reply.hijack();
        return reply;
      }
      const waited = performance.now() - came;
      if (!publicSlots.has(request) || CALL_TIMEOUT_MS - waited < MIN_CALL_MS) return send(reply, 503, 'server_busy', 5);
      // as for a new request: the session may have ended, or the role been taken away, while it waited
      const token = bearerToken(request);
      const now = token === null ? null : resolveSession(d.db, token, d.now(), false);
      if (now === null) return send(reply, 401, 'forbidden');
      if (!PUBLIC.needs(askedOf(PUBLIC, request)).every((p) => identityCan(now, p))) return send(reply, 403, 'forbidden');
      return relay(PUBLIC, request, reply, false, waited);
    };
    const mine = line.then(turn).finally(() => {
      // an answer nobody is there for may never end: its place is given back here
      if (gone()) release(request);
    });
    line = mine.catch(() => undefined);
    return mine;
  };

  // the cloud's relay door exists on every role (as the other cloud-only routes do) and is 404 on a box
  for (const [method, sub] of ROUTES) {
    app.route({ method: method as 'GET' | 'POST', url: `${RELAY_PREFIX}${sub}`, handler: async (_request, reply) => send(reply, 404, 'not_found') });
  }
  for (const [method, sub] of PUBLIC_ROUTES) {
    app.route({ method, url: `${PUBLIC_RELAY_PREFIX}${sub}`, handler: async (_request, reply) => send(reply, 404, 'not_found') });
  }

  /** A scope whose routes are carried. */
  const carry = (c: Carried, slots: Map<FastifyRequest, number>, atOnce: number, routes: (scope: FastifyInstance) => void): void => void app.register(async (scope) => {
    // every body is carried as bytes, exactly as the app sent it: the cloud reads and checks it
    scope.removeAllContentTypeParsers();
    scope.addContentTypeParser('*', { parseAs: 'buffer', bodyLimit: UPLOAD_LIMIT }, (_request, body, done) => done(null, body));
    // every relayed call holds a slot from before its body is read until its answer is sent (or the call is dropped)
    scope.addHook('onRequest', async (request, reply) => {
      // the person first: nobody without the rights takes a slot or has a body read
      if (personOf(c, request) === null) return send(reply, 403, 'forbidden');
      if (live(slots) >= atOnce) return send(reply, 503, 'server_busy', 5);
      slots.set(request, Date.now());
      return undefined;
    });
    scope.addHook('onResponse', async (request) => { release(request); });
    scope.addHook('onRequestAbort', async (request) => { release(request); });
    routes(scope);
  });

  carry(IMPORT, relaySlots, RELAYS_AT_ONCE, (scope) => {
    for (const [method, sub, limit] of ROUTES) {
      const upload = method === 'POST' && sub === '/import/jobs';
      const url = `${IMPORT.prefix}${sub}`;
      if (method === 'GET') {
        scope.get(url, (request, reply) => relay(IMPORT, request, reply, false));
        continue;
      }
      scope.post(url, {
        bodyLimit: limit,
        ...(upload
          ? {
            onRequest: async (request: FastifyRequest, reply: FastifyReply) => {
              if (live(uploadSlots) >= UPLOADS_AT_ONCE) return send(reply, 503, 'server_busy', 5);
              uploadSlots.set(request, Date.now());
              return undefined;
            },
            onResponse: async (request: FastifyRequest) => { release(request); },
            onRequestAbort: async (request: FastifyRequest) => { release(request); },
          }
          : {}),
      }, (request, reply) => relay(IMPORT, request, reply, upload));
    }
  });

  for (const read of [true, false]) {
    carry(PUBLIC, read ? publicReads : publicSlots, PUBLIC_AT_ONCE, (scope) => {
      for (const [method, sub] of PUBLIC_ROUTES) {
        if ((method === 'GET') !== read) continue;
        scope.route({
          method, url: `${PUBLIC.prefix}${sub}`, bodyLimit: SMALL_LIMIT,
          handler: read ? (request, reply) => relay(PUBLIC, request, reply, false) : relayInOrder,
        });
      }
    });
  }
}
