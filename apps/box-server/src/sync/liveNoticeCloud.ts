import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { createRateLimiter } from '../auth/ratelimit.ts';
import type { RateLimiter } from '../auth/ratelimit.ts';
import { reqSurau } from '../reqSurau.ts';

/**
 * The cloud's half of "the live notice away from the surau" (release 2026.11.16; box half `liveNoticeBoxLink.ts`).
 *
 *  - The surau's box pushes the public notice view of its running live (`PUT /api/sync/live-notice`); the cloud keeps
 *    the latest one per surau and `GET /api/live/notice` answers from it, so a phone that is not on the surau Wi-Fi
 *    still sees that a live is running and can share the link.
 *  - Nothing secret travels: the video id, the link built from it, the start time, the lecture title, speaker and
 *    time, the edited text and who and when. The picture is never held here (`frame` is always false). Every field is
 *    cleaned and capped, unknown fields are dropped, and the surau is the linked site's, never the body's.
 *  - A row not renewed for 5 minutes reads as no live (a box that died mid-live must not leave a banner forever); the
 *    box renews it about every 2 minutes while a live runs.
 */

/** A row older than this reads as "no live". */
export const NOTICE_STALE_MS = 5 * 60_000;
const TITLE_MAX = 100;
const NAME_MAX = 80;
const TEXT_MAX = 1000;
const VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
// the same characters the box refuses in an edited text (tab, newline and carriage return stay)
// eslint-disable-next-line no-control-regex
const TEXT_CTRL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;
/** Invisible characters, but not the word joiner the app puts after a dot inside a title, so that WhatsApp makes no link of it. */
const TEXT_HIDDEN = /(?!(?<=\.)\u2060(?=[\p{L}\p{N}]))\p{Cf}/gu;
// eslint-disable-next-line no-control-regex
const LINE_CTRL = /[\u0000-\u001f\u007f]/g;
const MSG = { notFound: 'not found', badRequest: 'Permintaan tidak sah', tooMany: 'Terlalu banyak percubaan. Cuba sebentar lagi.', atSurau: 'Notis siaran hanya boleh diubah di Wi-Fi surau.' } as const;

export const NOTICE_AT_SURAU_MSG = MSG.atSurau;

const isRec = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** One short line: format and control characters removed, trimmed, cut to `max` characters. */
function cleanLine(v: unknown, max: number): string | null | 'bad' {
  if (v === null || v === undefined) return null;
  if (typeof v !== 'string') return 'bad';
  const t = Array.from(v.replace(LINE_CTRL, '').replace(/\p{Cf}/gu, '').trim()).slice(0, max).join('');
  return t === '' ? null : t;
}

function cleanIso(v: unknown): string | null | 'bad' {
  if (v === null || v === undefined) return null;
  if (typeof v !== 'string' || v.length > 40) return 'bad';
  const ms = Date.parse(v);
  return Number.isFinite(ms) ? new Date(ms).toISOString() : 'bad';
}

/** The notice view as it is kept, or null when the body cannot be cleaned into one. Never carries a field not listed here. */
export function cleanNotice(body: unknown): Record<string, unknown> | null {
  if (!isRec(body)) return null;
  if (typeof body.active !== 'boolean') return null;
  if (!body.active) return { active: false };
  if (typeof body.videoId !== 'string' || !VIDEO_ID_RE.test(body.videoId)) return null;
  const startedAt = cleanIso(body.startedAt);
  if (startedAt === 'bad' || startedAt === null) return null;
  let kuliah: { title: string | null; speaker: string | null; time: string | null } | null = null;
  if (body.kuliah !== null && body.kuliah !== undefined) {
    if (!isRec(body.kuliah)) return null;
    const title = cleanLine(body.kuliah.title, TITLE_MAX);
    const speaker = cleanLine(body.kuliah.speaker, TITLE_MAX);
    if (title === 'bad' || speaker === 'bad') return null;
    const time = typeof body.kuliah.time === 'string' && TIME_RE.test(body.kuliah.time) ? body.kuliah.time : null;
    kuliah = { title, speaker, time };
  }
  let editedText: string | null = null;
  if (body.editedText !== null && body.editedText !== undefined) {
    if (typeof body.editedText !== 'string') return null;
    editedText = Array.from(body.editedText.replace(TEXT_CTRL, '').replace(TEXT_HIDDEN, '')).slice(0, TEXT_MAX).join('');
    if (editedText.trim() === '') editedText = null;
  }
  const editedBy = cleanLine(body.editedBy, NAME_MAX);
  const editedAt = cleanIso(body.editedAt);
  if (editedBy === 'bad' || editedAt === 'bad') return null;
  return {
    active: true,
    videoId: body.videoId,
    // the link is built here from the id: whatever the body said is never kept
    watchUrl: `https://www.youtube.com/live/${body.videoId}`,
    startedAt,
    kuliah,
    editedText,
    editedBy: editedText === null ? null : editedBy,
    editedAt: editedText === null ? null : editedAt,
    frame: false,
    // for the website item only (never answered to a phone): absent from an older box
    ...(body.privacy === 'public' || body.privacy === 'unlisted' || body.privacy === 'private' ? { privacy: body.privacy } : {}),
  };
}

/** The surau's kept notice with when it was taken; null when there is none, it has ended or it is too old. Never throws. */
export function readLiveNoticeRow(db: DatabaseSync, surauId: string, nowMs: number): { view: Record<string, unknown>; updatedAt: number } | null {
  try {
    const r = db.prepare('SELECT json, updated_at FROM live_notice WHERE surau_id = ?').get(surauId);
    if (r === undefined) return null;
    const at = Date.parse(String(r.updated_at));
    if (!Number.isFinite(at) || nowMs - at > NOTICE_STALE_MS || at - nowMs > NOTICE_STALE_MS) return null;
    const v: unknown = JSON.parse(String(r.json));
    return isRec(v) && v.active === true ? { view: v, updatedAt: at } : null;
  } catch {
    return null;
  }
}

/** What `GET /api/live/notice` answers on the cloud: the surau's kept notice, `{ active: false }` when none or too old. Never throws. */
export function readLiveNotice(db: DatabaseSync, surauId: string, nowMs: number): Record<string, unknown> {
  const row = readLiveNoticeRow(db, surauId, nowMs);
  if (row === null) return { active: false };
  const { privacy, ...view } = row.view;
  return privacy === undefined ? view : { ...view, private: privacy === 'private', unlisted: privacy === 'unlisted' };
}

export interface LiveNoticeCloudDeps {
  role: 'box' | 'cloud';
  db: DatabaseSync;
  now: () => Date;
  clock?: () => number;
  /** Told after a notice is kept (the website item goes out with it, not at the next sweep). */
  onNotice?: (surauId: string) => void;
}

export function registerLiveNoticeCloudRoutes(app: FastifyInstance, deps: LiveNoticeCloudDeps): void {
  const { db, now } = deps;
  const clock = deps.clock === undefined ? {} : { now: deps.clock };
  const limits: RateLimiter = createRateLimiter({ windowMs: 60_000, max: 30, ...clock });
  const send = (reply: FastifyReply, code: number, body: unknown): FastifyReply => reply.code(code).header('Cache-Control', 'no-store').send(body);

  // the route table is one for both roles; on a box this route exists but answers 404 (it is the cloud's)
  app.put(
    '/api/sync/live-notice',
    {
      preHandler: async (_request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply | undefined> =>
        deps.role === 'cloud' ? undefined : send(reply, 404, { errors: [MSG.notFound] }),
    },
    async (request, reply) => {
      const a = request.auth;
      // a linked site of the asking surau only (a device session gets 404); the surau is the site's, never the body's
      const surauId = reqSurau(request);
      const site =
        a != null && a.kind === 'site'
          ? db.prepare('SELECT 1 AS ok FROM sites WHERE box_id = ? AND surau_id = ? AND linked_at IS NOT NULL AND revoked_at IS NULL').get(a.boxId, surauId)
          : undefined;
      if (a == null || a.kind !== 'site' || site === undefined) return send(reply, 404, { errors: [MSG.notFound] });
      const hit = limits.hit(`${surauId}:${a.boxId}`);
      if (!hit.ok) {
        reply.header('Retry-After', String(hit.retryAfterSec));
        return send(reply, 429, { errors: [MSG.tooMany], code: 'too_many' });
      }
      const clean = cleanNotice(request.body);
      if (clean === null) return send(reply, 400, { errors: [MSG.badRequest], code: 'invalid' });
      db.prepare(
        `INSERT INTO live_notice (surau_id, json, updated_at) VALUES (?, ?, ?)
         ON CONFLICT(surau_id) DO UPDATE SET json = excluded.json, updated_at = excluded.updated_at`,
      ).run(surauId, JSON.stringify(clean), now().toISOString());
      deps.onNotice?.(surauId);
      return send(reply, 200, { stored: true });
    },
  );
}
