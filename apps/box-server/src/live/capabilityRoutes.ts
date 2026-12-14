import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import { parseCapabilityLimit } from '@surau/core';
import { actorOf, deviceOf } from '../actor.ts';
import { createRateLimiter } from '../auth/ratelimit.ts';
import type { RateLimiter } from '../auth/ratelimit.ts';
import { AuthError, MSG, logChange, tx } from '../auth/users.ts';
import { LOCAL_SURAU_ID } from '../tenant.ts';
import type { CapabilityService } from './capability.ts';

/*
 * The admin's routes of the Box capability (the level itself travels in the health answer):
 * - `POST /api/box/capability/measure` (system:write, the MAXCOM Administrator): a new trial, run when the Box is idle.
 * - `PUT /api/box/capability/limit` (settings:write, the admin): `{ "limit": "basic" | "reencode" | null }`, only lowers.
 * Both are written to the change log like the Box name, and rate limited. No value of a request reaches a trial.
 */

export interface CapabilityRouteDeps {
  db: DatabaseSync;
  boxId: string;
  /** Null on a Box that runs no live tools (nothing to measure): both routes answer 404. */
  capability: CapabilityService | null;
  /** Test seam for the limiters' clock. */
  clock?: () => number;
}

const SMALL_BODY = { bodyLimit: 1024 } as const;

const TEXT = {
  unavailable: 'Ukuran keupayaan tidak tersedia pada Box ini',
  notReady: 'Box ini belum selesai membaca butirannya. Sila cuba sebentar lagi',
  badBody: 'Permintaan tidak sah',
} as const;

export function registerCapabilityRoutes(app: FastifyInstance, deps: CapabilityRouteDeps): void {
  const clock = deps.clock === undefined ? {} : { now: deps.clock };
  // a trial is real work for the Box: a few asks per person in 10 minutes, and the trial itself runs one at a time
  const measures: RateLimiter = createRateLimiter({ windowMs: 10 * 60_000, max: 3, ...clock });
  const limits: RateLimiter = createRateLimiter({ windowMs: 60_000, max: 20, ...clock });
  const limited = (l: RateLimiter, key: string): void => {
    const r = l.hit(key);
    if (!r.ok) throw new AuthError(429, 'too_many', MSG.tooMany, r.retryAfterSec);
  };

  app.post('/api/box/capability/measure', SMALL_BODY, async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    const cap = deps.capability;
    if (cap === null) throw new AuthError(404, 'capability_unavailable', TEXT.unavailable);
    const actor = actorOf(request);
    limited(measures, actor);
    const device = deviceOf(request);
    tx(deps.db, () => logChange(deps.db, actor, 'box', deps.boxId, undefined, { capability: 'measure' }, device === undefined ? undefined : { deviceId: device }, LOCAL_SURAU_ID));
    const status = cap.requestMeasure();
    return reply.code(202).send({ capability: status });
  });

  app.put('/api/box/capability/limit', SMALL_BODY, async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    const cap = deps.capability;
    if (cap === null) throw new AuthError(404, 'capability_unavailable', TEXT.unavailable);
    const body = parseCapabilityLimit(request.body);
    if (body === null) throw new AuthError(400, 'bad_body', TEXT.badBody);
    const actor = actorOf(request);
    limited(limits, actor);
    const before = cap.status()?.limit ?? null;
    const status = cap.setLimit(body.limit);
    if (status === null) throw new AuthError(409, 'capability_not_ready', TEXT.notReady);
    if (before !== status.limit) {
      const device = deviceOf(request);
      tx(deps.db, () => logChange(deps.db, actor, 'box', deps.boxId, { capabilityLimit: before }, { capabilityLimit: status.limit }, device === undefined ? undefined : { deviceId: device }, LOCAL_SURAU_ID));
    }
    return { capability: status };
  });
}
