import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance, FastifyReply, FastifyRequest, RouteHandlerMethod } from 'fastify';
import { canonicalJson, validateContent } from '@surau/core';
import { actorOf } from '../actor.ts';
import { openSecret, sealSecret } from '../auth/crypto.ts';
import { logChange, tx } from '../auth/users.ts';
import { getItem } from '../content/store.ts';
import { surauAsleepFor } from '../auth/authz.ts';
import type { AuthContext, Limiters } from '../auth/authz.ts';
import { createRateLimiter } from '../auth/ratelimit.ts';
import { relayBody, relayKnock, relayPerson } from '../kuliahImport/relayDoor.ts';
import { LinkError } from '../link/session.ts';
import { pinProver } from '../link/routes.ts';
import { reqSurau } from '../reqSurau.ts';
import { feedOnItsWay, outboxOn } from '../sync/workerOutbox.ts';
import { MAX_POSTS, PUBLIC_ITEMS, isPostKind, isPublicItem, showablePosts } from './documents.ts';
import type { PostKind, PublicItem } from './documents.ts';
import { codeHash, newCode } from './publisher.ts';
import type { PublicPublisher } from './publisher.ts';
import { isPublicRelayPath, PUBLIC_RELAY_PREFIX, publicRelayNeeds } from './relayPaths.ts';

/**
 * "Laman web surau": the Pentadbir turns each item on or off, changes its address and limits the websites that may
 * show its card. The work is the cloud's; a box carries these routes there, signed, for its own web pages and apps
 * (kuliahImport/boxRelay.ts registers them on a box), and the cloud runs them as that person. Every change needs the PIN where the app lock is on; a
 * wrong one counts toward the person's own lock. Turning off is never limited. The posts of the item `hebahan` are
 * marked one by one here too, by everyone who may edit posts, with the same PIN and limits of their own (new marks
 * only); what those routes answer never holds the item's code or address.
 */

export const FEED_ORIGIN = 'https://feed.mymaxcom.my';
const MAX_SITES = 10;
const CHANGES_AN_HOUR = 20;
const MARKS_AN_HOUR = 60;
const MARKS_A_DAY = 100;
const MARKS_A_DAY_EACH = 50;
/** Of the day's marks, the last ones are kept for people who made none of the earlier ones. */
const MARKS_KEPT = 20;
/** The most "Tidak" times a surau keeps (publisher.ts drops them after NO_KEPT_MS). */
const MAX_NOES = 200;
/** The oldest a repeated request may say it is. */
const MAX_ASKED_AGO_MS = 3_600_000;
/** The largest body a box relays (boxRelay.ts sends no more). */
const RELAY_BODY_LIMIT = 256 * 1024;
const HOST_RE = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/;

/** https origins only, as `https://host[:port]`; null when any entry is something else. */
export function cleanSites(v: unknown): string[] | null {
  if (!Array.isArray(v) || v.length > MAX_SITES) return null;
  const out = new Set<string>();
  for (const raw of v) {
    if (typeof raw !== 'string' || raw.length > 200) return null;
    let u: URL;
    try {
      u = new URL(raw.trim());
    } catch {
      return null;
    }
    // the host goes into a frame-ancestors header at the edge: plain names only
    if (u.protocol !== 'https:' || u.username !== '' || u.password !== '' || u.pathname !== '/' || u.search !== '' || u.hash !== '' || !HOST_RE.test(u.hostname)) return null;
    out.add(u.origin);
  }
  return [...out];
}

/** A post as a content PUT would store it, without the stamps, for comparing by value; null when it is not valid. */
function cleanPost(kind: PostKind, id: string, v: unknown): string | null {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return null;
  const checked = validateContent(kind, { id, ...v });
  return checked.ok ? canonicalJson({ ...checked.value, updatedAt: undefined, updatedBy: undefined }) : null;
}

export interface PublicItemRouteDeps {
  role: 'box' | 'cloud';
  db: DatabaseSync;
  now: () => Date;
  limiters: Limiters;
  sealKey: Buffer | null;
  publisher: PublicPublisher;
}

export function registerPublicItemRoutes(app: FastifyInstance, d: PublicItemRouteDeps): void {
  if (d.role !== 'cloud') return;
  const { db } = d;

  /** The person a verified relayed call acts for, by request (set by the relay's door before the handler). */
  const relayed = new WeakMap<FastifyRequest, AuthContext>();
  const actor = (request: FastifyRequest): string => actorOf({ auth: relayed.get(request) ?? request.auth });

  const rowOf = (surauId: string, item: PublicItem): Record<string, unknown> | undefined =>
    db.prepare('SELECT * FROM public_items WHERE surau_id = ? AND item = ?').get(surauId, item);

  const changes = createRateLimiter({ windowMs: 3_600_000, max: CHANGES_AN_HOUR, now: () => d.now().getTime() });
  const marks = createRateLimiter({ windowMs: 3_600_000, max: MARKS_AN_HOUR, now: () => d.now().getTime() });
  const marksADay = createRateLimiter({ windowMs: 24 * 3_600_000, max: MARKS_A_DAY, now: () => d.now().getTime() });
  const marksADayEach = createRateLimiter({ windowMs: 24 * 3_600_000, max: MARKS_A_DAY_EACH, now: () => d.now().getTime() });

  /** Counts one change of the surau. False when the refusal is already sent. */
  function changeOk(surauId: string, reply: FastifyReply): boolean {
    const hit = changes.hit(surauId);
    if (!hit.ok) void fail(reply.header('Retry-After', String(hit.retryAfterSec)), 429, 'too_many_changes');
    return hit.ok;
  }

  const marksOpen = createRateLimiter({ windowMs: 24 * 3_600_000, max: MARKS_A_DAY - MARKS_KEPT, now: () => d.now().getTime() });
  /** Who made one of the earlier marks of the day, from the latest of them. */
  const markedEarly = createRateLimiter({ windowMs: 24 * 3_600_000, max: 1, now: () => d.now().getTime() });

  /** Counts one new mark against the surau and the person. A refusal takes no slot of the other limits. */
  function markOk(surauId: string, actor: string, reply: FastifyReply): boolean {
    const own = `${surauId}\n${actor}`;
    const open = marksOpen.check!(surauId);
    const early = markedEarly.check!(own);
    if (!open.ok && !early.ok) {
      void fail(reply.header('Retry-After', String(Math.min(open.retryAfterSec, early.retryAfterSec))), 429, 'too_many_changes');
      return false;
    }
    const limits = [
      [marks, surauId],
      [marksADay, surauId],
      [marksADayEach, own],
    ] as const;
    for (const [i, [limit, key]] of limits.entries()) {
      const hit = limit.hit(key);
      if (hit.ok) continue;
      for (const [taken, takenKey] of limits.slice(0, i)) taken.release!(takenKey);
      void fail(reply.header('Retry-After', String(hit.retryAfterSec)), 429, 'too_many_changes');
      return false;
    }
    if (open.ok) {
      marksOpen.hit(surauId);
      markedEarly.reset(own);
      markedEarly.hit(own);
    }
    return true;
  }

  /** Keeps when "Tidak" was asked of a post: the latest time, for the newest MAX_NOES posts. */
  function keepNo(surauId: string, kind: PostKind, id: string, askedAt: string): void {
    tx(db, () => {
      db.prepare(
        `INSERT INTO public_post_noes (surau_id, kind, item_id, asked_at) VALUES (?, ?, ?, ?)
           ON CONFLICT (surau_id, kind, item_id) DO UPDATE SET asked_at = MAX(asked_at, excluded.asked_at)`,
      ).run(surauId, kind, id, askedAt);
      db.prepare(
        `DELETE FROM public_post_noes WHERE surau_id = ?1 AND rowid NOT IN
           (SELECT rowid FROM public_post_noes WHERE surau_id = ?1 ORDER BY asked_at DESC, rowid DESC LIMIT ?2)`,
      ).run(surauId, MAX_NOES);
    });
  }

  /** Whether "Tidak" was asked of this post after `askedAt`. */
  const saidNoSince = (surauId: string, kind: PostKind, id: string, askedAt: string): boolean =>
    db.prepare('SELECT 1 AS x FROM public_post_noes WHERE surau_id = ? AND kind = ? AND item_id = ? AND asked_at > ?').get(surauId, kind, id, askedAt) !== undefined;

  /** Whether someone else set or took away this post's mark after `since`. */
  const markedByOtherSince = (surauId: string, post: string, actor: string, since: Date): boolean =>
    db
      .prepare("SELECT 1 AS x FROM change_log WHERE surau_id = ? AND entity = 'public-posts' AND entity_id = ? AND actor <> ? AND edited_at > ? LIMIT 1")
      .get(surauId, post, actor, since.toISOString()) !== undefined;

  /** What became of the item's last document: at the edge, on its way, or refused so far. */
  function stateOf(r: Record<string, unknown>): 'live' | 'waiting' | 'failed' {
    const onItsWay = feedOnItsWay(db, String(r.code_hash));
    if (onItsWay !== null) return onItsWay;
    return typeof r.published_at === 'string' ? 'live' : 'waiting';
  }

  /** The surau's marked posts that it still holds, the first marked first. */
  const markedPosts = (surauId: string): { kind: PostKind; id: string }[] =>
    db
      .prepare(
        `SELECT p.kind AS kind, p.item_id AS id FROM public_posts p
           JOIN content_items c ON c.surau_id = p.surau_id AND c.kind = p.kind AND c.id = p.item_id AND c.deleted_at IS NULL
          WHERE p.surau_id = ? ORDER BY p.marked_at, p.kind, p.item_id`,
      )
      .all(surauId)
      .map((r) => ({ kind: String(r.kind) as PostKind, id: String(r.id) }));

  function view(surauId: string, item: PublicItem): Record<string, unknown> {
    const r = rowOf(surauId, item);
    let code: string | null = null;
    if (d.sealKey !== null && typeof r?.code_sealed === 'string') {
      try {
        code = openSecret(d.sealKey, r.code_sealed);
      } catch {
        // sealed under another key (a moved database): shown as on, the address comes back with a new code
      }
    }
    return {
      item,
      on: typeof r?.code_hash === 'string',
      ...(typeof r?.code_hash === 'string' ? { state: stateOf(r) } : {}),
      ...(code === null ? {} : { api: `${FEED_ORIGIN}/v1/${item}/${code}.json`, embed: `${FEED_ORIGIN}/e/${item}/${code}` }),
      sites: r === undefined ? [] : (JSON.parse(String(r.sites)) as string[]),
      ...(typeof r?.changed_at === 'string' ? { changedAt: r.changed_at } : {}),
      ...(typeof r?.published_at === 'string' ? { publishedAt: r.published_at } : {}),
      ...(item === 'hebahan' ? { marked: showablePosts(db, surauId, d.now()).length } : {}),
    };
  }

  const fail = (reply: FastifyReply, status: number, code: string): FastifyReply =>
    reply.code(status).header('Cache-Control', 'no-store').send({ errors: [code], code });

  /** Every route, for the copy a linked box calls (registered at the end). */
  const routes: Array<{ method: 'GET' | 'POST' | 'PUT'; sub: string; handler: RouteHandlerMethod }> = [];
  const reg = (method: 'GET' | 'POST' | 'PUT', sub: string, handler: RouteHandlerMethod): void => {
    app.route({ method, url: `/api${sub}`, handler });
    routes.push({ method, sub, handler });
  };

  /** The PIN step-up (as linking boxes asks it). False when the refusal is already sent. */
  async function pinOk(request: FastifyRequest, reply: FastifyReply): Promise<boolean> {
    const body = (request.body ?? {}) as { pin?: unknown };
    const prove = pinProver({ db, limiters: d.limiters, now: d.now, surauId: reqSurau(request), lasting: true });
    // a relayed call proves the PIN of the person it acts for: the prover reads the identity from the request
    const person = relayed.get(request);
    const asked = person === undefined ? request : (Object.create(request, { auth: { value: person } }) as FastifyRequest);
    try {
      return typeof (await prove(asked, reply, body.pin)) === 'string';
    } catch (error) {
      if (!(error instanceof LinkError)) throw error;
      void fail(reply, error.status, error.code);
      return false;
    }
  }

  const audit = (request: FastifyRequest, item: PublicItem, event: string): void =>
    logChange(db, actor(request), 'public-items', item, undefined, { event }, undefined, reqSurau(request));

  reg('GET', '/public-items', async (request, reply) => {
    const surauId = reqSurau(request);
    reply.header('Cache-Control', 'no-store');
    return { items: PUBLIC_ITEMS.map((item) => view(surauId, item)) };
  });

  for (const action of ['enable', 'disable', 'rotate'] as const) {
    reg('POST', `/public-items/:item/${action}`, async (request, reply) => {
      const { item } = request.params as { item: string };
      if (!isPublicItem(item)) return fail(reply, 404, 'not_found');
      if (!(await pinOk(request, reply))) return reply;
      if (action !== 'disable' && (d.sealKey === null || !outboxOn(db))) return fail(reply, 409, 'unavailable');
      const surauId = reqSurau(request);
      const on = typeof rowOf(surauId, item)?.code_hash === 'string';
      if (action === 'rotate' && !on) return fail(reply, 409, 'off');
      // enabling an item that is on keeps its address; disabling one that is off changes nothing
      const change = action === 'rotate' || (action === 'enable' ? !on : on);
      if (change) {
        if (action !== 'disable' && !changeOk(surauId, reply)) return reply;
        const code = action === 'disable' ? null : newCode();
        tx(db, () => {
          db.prepare('INSERT OR IGNORE INTO public_items (surau_id, item) VALUES (?, ?)').run(surauId, item);
          db.prepare(
            `UPDATE public_items SET code_sealed = ?, code_hash = ?, changed_at = ?, published_at = NULL, published_month = NULL, doc_hash = NULL, dirty = ?, photos = '[]'
              WHERE surau_id = ? AND item = ?`,
          ).run(
            code === null ? null : sealSecret(d.sealKey!, code),
            code === null ? null : codeHash(item, code),
            d.now().toISOString(),
            code === null ? 0 : 1,
            surauId,
            item,
          );
          audit(request, item, action);
        });
        if (action === 'enable' && item === 'hebahan') d.publisher.firstFill(surauId);
        d.publisher.publish(surauId, item);
      }
      reply.header('Cache-Control', 'no-store');
      return view(surauId, item);
    });
  }

  reg('PUT', '/public-items/:item/sites', async (request, reply) => {
    const { item } = request.params as { item: string };
    if (!isPublicItem(item)) return fail(reply, 404, 'not_found');
    if (!(await pinOk(request, reply))) return reply;
    const sites = cleanSites((request.body as { sites?: unknown } | null)?.sites);
    if (sites === null) return fail(reply, 400, 'bad_sites');
    const surauId = reqSurau(request);
    if (!changeOk(surauId, reply)) return reply;
    tx(db, () => {
      db.prepare('INSERT OR IGNORE INTO public_items (surau_id, item) VALUES (?, ?)').run(surauId, item);
      db.prepare('UPDATE public_items SET sites = ?, dirty = CASE WHEN code_hash IS NULL THEN 0 ELSE 1 END WHERE surau_id = ? AND item = ?').run(
        JSON.stringify(sites),
        surauId,
        item,
      );
      audit(request, item, 'sites');
    });
    d.publisher.publish(surauId, item);
    reply.header('Cache-Control', 'no-store');
    return view(surauId, item);
  });

  reg('GET', '/public-posts', async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    const surauId = reqSurau(request);
    const item = rowOf(surauId, 'hebahan');
    const itemOn = typeof item?.code_hash === 'string';
    const state = itemOn ? stateOf(item!) : 'off';
    return {
      posts: markedPosts(surauId).map((p) => ({ ...p, picture: d.publisher.pictureState(surauId, p.kind, p.id) })),
      itemOn,
      // the same question the auth hook asks before it refuses a write
      asleep: (request.auth?.kind === 'user' || request.auth?.kind === 'site') && surauAsleepFor(db, request.auth),
      // an edit that is still to go out (they go at most every 2 minutes)
      state: state === 'live' && item!.dirty === 1 ? 'waiting' : state,
    };
  });

  reg('PUT', '/public-posts/:kind/:id', async (request, reply) => {
    const { kind, id } = request.params as { kind: string; id: string };
    if (!isPostKind(kind)) return fail(reply, 404, 'not_found');
    // before the PIN is proved: the time that takes is no part of when this was asked
    const arrived = d.now().getTime();
    if (!(await pinOk(request, reply))) return reply;
    const body = (request.body ?? {}) as { show?: unknown; expect?: unknown; askedAgo?: unknown };
    const { show, askedAgo } = body;
    if (typeof show !== 'boolean') return fail(reply, 400, 'bad_request');
    if ('askedAgo' in body && !(typeof askedAgo === 'number' && Number.isInteger(askedAgo) && askedAgo >= 0 && askedAgo <= MAX_ASKED_AGO_MS)) return fail(reply, 400, 'bad_request');
    const surauId = reqSurau(request);
    const marked = db.prepare('SELECT 1 AS x FROM public_posts WHERE surau_id = ? AND kind = ? AND item_id = ?').get(surauId, kind, id) !== undefined;
    // when this was first asked: a repeat says how long ago that was
    const askedAt = new Date(arrived - (typeof askedAgo === 'number' ? askedAgo : 0)).toISOString();
    // an older "Ya" that is still being resent must not undo a later "Tidak", also of a post that has not arrived
    if (show && !marked && saidNoSince(surauId, kind, id, askedAt)) return fail(reply, 409, 'changed_since');
    // looked up in the caller's surau only: a post of another one is simply not there
    const held = show ? getItem(db, kind, id, surauId) : null;
    if (show && held === null) return fail(reply, 404, 'not_synced');
    // every "Tidak" is kept, also of a marked post: the same person's older "Ya" is not stopped by the mark's history
    if (!show) keepNo(surauId, kind, id, askedAt);
    if (show !== marked) {
      const who = actor(request);
      // a repeat of an older request must not undo what someone else chose meanwhile
      if (typeof askedAgo === 'number' && markedByOtherSince(surauId, `${kind}/${id}`, who, new Date(d.now().getTime() - askedAgo))) return fail(reply, 409, 'changed_since');
      // the version the person saved is not here yet: the older one must not become public
      if (show && 'expect' in body) {
        const expected = cleanPost(kind, id, body.expect);
        if (expected === null || expected !== cleanPost(kind, id, held)) return fail(reply, 404, 'not_synced');
      }
      if (show && showablePosts(db, surauId, d.now()).length >= MAX_POSTS) return fail(reply, 409, 'too_many_posts');
      if (show && !markOk(surauId, who, reply)) return reply;
      tx(db, () => {
        // the triggers of migration 041 mark `hebahan` to be published again
        if (show) db.prepare('INSERT INTO public_posts (surau_id, kind, item_id, marked_at) VALUES (?, ?, ?, ?)').run(surauId, kind, id, d.now().toISOString());
        else db.prepare('DELETE FROM public_posts WHERE surau_id = ? AND kind = ? AND item_id = ?').run(surauId, kind, id);
        // the time of the server's own clock: a later repeat is compared with it
        logChange(db, who, 'public-posts', `${kind}/${id}`, undefined, { event: show ? 'show' : 'hide' }, { editedAt: d.now().toISOString() }, surauId);
      });
      d.publisher.publish(surauId, 'hebahan');
    }
    reply.header('Cache-Control', 'no-store');
    return { kind, id, show, ...(show ? { picture: d.publisher.pictureState(surauId, kind, id) } : {}) };
  });

  // The same handlers for a linked box acting for a person. The body is read as bytes, so the signature is checked on
  // exactly what the box signed, and parsed only after the signature and the person's rights.
  const door = { db, now: d.now, label: 'public-relay' };
  void app.register(async (scope) => {
    scope.removeAllContentTypeParsers();
    scope.addContentTypeParser('*', { parseAs: 'buffer', bodyLimit: RELAY_BODY_LIMIT }, (_request, body, done) => done(null, body));
    scope.addHook('onRequest', async (request, reply) => {
      const no = relayKnock(door, request);
      return no === null ? undefined : fail(reply, no.status, no.code);
    });
    scope.addHook('preHandler', async (request, reply) => {
      const v = relayPerson(door, request, { needs: [publicRelayNeeds(request.raw.url ?? '')], pathOk: isPublicRelayPath });
      if ('status' in v) return fail(reply, v.status, v.code);
      const raw = relayBody(request);
      try {
        const body: unknown = raw.length === 0 ? null : JSON.parse(raw.toString('utf8'));
        if (typeof body !== 'object' || Array.isArray(body)) return fail(reply, 400, 'bad_request');
        request.body = body;
      } catch {
        return fail(reply, 400, 'bad_request');
      }
      // no device and no session of the cloud: the box stands in for the device in the log
      relayed.set(request, { kind: 'user', userId: v.userId, deviceId: v.boxId, roles: v.roles, sessionId: '', ops: false });
      return undefined;
    });
    for (const r of routes) scope.route({ method: r.method, url: `${PUBLIC_RELAY_PREFIX}${r.sub}`, bodyLimit: RELAY_BODY_LIMIT, handler: r.handler });
  });
}
