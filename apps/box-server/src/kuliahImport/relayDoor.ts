import type { DatabaseSync } from 'node:sqlite';
import type { FastifyRequest } from 'fastify';
import { can, OPS_ROLES } from '@surau/core';
import type { Permission, Role } from '@surau/core';
import { authLog } from '../auth/sessions.ts';
import { parseRoles } from '../auth/users.ts';
import { relayHeadersPlausible, verifyRelay } from './relaySign.ts';

/**
 * The cloud's half of a call relayed by a linked box, shared by the timetable import and the surau website pages.
 * SECURITY scope. A site identity only (anything else: 404, as an unknown route); the box's signature over method,
 * path, query, box, person, time, nonce and body (relaySign.ts); then the person must be an active person OF THAT
 * SITE'S SURAU whose own roles (ops roles never count) hold every permission asked. The surau is the site's, from its
 * link row, never from the call.
 */

export interface RelayRefused {
  status: 403 | 404 | 409;
  code: 'not_found' | 'forbidden' | 'clock' | 'replay';
}

export interface RelayedPerson {
  surauId: string;
  userId: string;
  boxId: string;
  roles: Role[];
}

export interface RelayDoor {
  db: DatabaseSync;
  now: () => Date;
  /** Before the reason in the log rows. */
  label: string;
}

/** Before any body is read: a site, with headers that could verify, in the time window. Null when it may go on. */
export function relayKnock(d: RelayDoor, request: FastifyRequest): RelayRefused | null {
  const a = request.auth;
  if (a === null || a === undefined || a.kind !== 'site') return { status: 404, code: 'not_found' };
  const p = relayHeadersPlausible(request.headers as Record<string, unknown>, d.now());
  if (p === 'ok') return null;
  authLog(d.db, d.now(), 'box_call_refused', false, { detail: `${d.label}:${p}`, ip: request.ip });
  return { status: 403, code: p === 'clock' ? 'clock' : 'forbidden' };
}

/** After the body (the very bytes the box signed) and before the handler: who the call acts for, or the refusal. */
export function relayPerson(
  d: RelayDoor,
  request: FastifyRequest,
  o: { needs: readonly Permission[]; pathOk?: (pathWithQuery: string) => boolean },
): RelayedPerson | RelayRefused {
  const { db, now } = d;
  const a = request.auth;
  if (a === null || a === undefined || a.kind !== 'site') return { status: 404, code: 'not_found' };
  const v = verifyRelay(db, {
    method: request.method, path: request.raw.url ?? '', boxId: a.boxId, headers: request.headers as Record<string, unknown>, body: relayBody(request), now: now(),
    ...(o.pathOk !== undefined ? { pathOk: o.pathOk } : {}),
  });
  if ('status' in v) {
    authLog(db, now(), 'box_call_refused', false, { detail: `${d.label}:${v.code}`, ip: request.ip });
    return { status: v.status, code: v.code === 'replay' ? 'replay' : v.code === 'clock' ? 'clock' : 'forbidden' };
  }
  const row = db.prepare('SELECT roles_json, active FROM users WHERE id = ? AND surau_id = ?').get(v.userId, a.surauId);
  // the person's stored roles read as a session reads them (unknown names dropped), minus the ops roles
  const roles: Role[] = parseRoles(row?.roles_json ?? '[]').filter((x) => !(OPS_ROLES as readonly string[]).includes(x));
  if (row === undefined || Number(row.active) !== 1 || !o.needs.every((p) => can(roles, p))) {
    authLog(db, now(), 'box_call_refused', false, { detail: `${d.label}:person`, ip: request.ip });
    return { status: 403, code: 'forbidden' };
  }
  return { surauId: a.surauId, userId: v.userId, boxId: a.boxId, roles };
}

/** The bytes of a relayed call's body, as they came. */
export const relayBody = (request: FastifyRequest): Buffer => (Buffer.isBuffer(request.body) ? request.body : Buffer.alloc(0));
