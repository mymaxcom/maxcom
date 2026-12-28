import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { DatabaseSync } from 'node:sqlite';
import { buildDayIntervals, computeKioskState, dateOf, hijriForDisplay, tzOf, videoSlotSeconds } from '@surau/core';
import type { Phase } from '@surau/core';
import { createRateLimiter } from '../auth/ratelimit.ts';
import type { ChangeBus } from '../events.ts';
import { tvIdOf } from '../kioskTv.ts';
import { addDays as addCalendarDays, resolveDays } from '../prayer/resolve.ts';
import { getSettings } from '../settingsStore.ts';
import { getItem } from './store.ts';

/** The phases where the TV leaves its rotation, so a video cannot show: the prayer ones and syuruk, isyraq and dhuha. */
export const PLAY_NOW_REFUSED_PHASES: readonly Phase[] = ['azanCountdown', 'masukWaktu', 'iqamah', 'solat', 'khutbah', 'tarawih', 'syuruk', 'isyraq', 'dhuha'];

export interface PlayNowDeps {
  db: DatabaseSync;
  bus: ChangeBus;
  now: () => Date;
  /** True while a live is on the TV. */
  liveOnTv: () => boolean;
  surauOf: (request: FastifyRequest) => string;
  /** The TVs that have their event stream open now (`self` for the box's own): the ones a play-now reaches. */
  tvsOn?: () => string[];
  /** A test pins the phase; the box computes it from the surau's prayer times. */
  phaseOf?: (surauId: string, at: Date) => Phase;
}

/** The phase the TV is in now (the same function the kiosk runs on the same days and settings). */
export function phaseNow(db: DatabaseSync, surauId: string, at: Date): Phase {
  const settings = getSettings(db, surauId);
  const tz = tzOf(settings);
  const today = dateOf(at, tz);
  const days = resolveDays(db, settings, addCalendarDays(today, -1), addCalendarDays(today, 2), surauId);
  // the Islamic day starts at Maghrib (tarawih belongs to the new month), as the kiosk reads it
  const month = hijriForDisplay(at, days, settings.hijriDate.adjustDays, 'maghrib', tz)?.m;
  return computeKioskState(at, days, settings, month).phase;
}

/** When the next refused phase after `at` starts (the TV drops the video then). */
function nextPrayerStartMs(db: DatabaseSync, surauId: string, at: Date): number {
  try {
    const settings = getSettings(db, surauId);
    const today = dateOf(at, tzOf(settings));
    let next = Infinity;
    for (const day of resolveDays(db, settings, today, addCalendarDays(today, 1), surauId)) {
      const month = hijriForDisplay(at, [day], settings.hijriDate.adjustDays, 'maghrib', tzOf(settings))?.m;
      for (const i of buildDayIntervals(day, settings, month)) {
        const start = i.start.getTime();
        if (start > at.getTime() && start < next && PLAY_NOW_REFUSED_PHASES.includes(i.phase)) next = start;
      }
    }
    return next;
  } catch {
    return Infinity; // no prayer data: only the other rules end it
  }
}

/** What play-now started on a surau's TV. In memory: a restarted box forgets it (play-now then offers play again). */
interface Playing {
  itemId: string;
  startedAt: string;
  /** The next prayer phase at the time of the press. */
  prayerAtMs: number;
  /** The TVs the press reached that have not yet reported the end. */
  waiting: Set<string>;
}

/** A TV reports at most this many ends a minute. */
export const PLAY_NOW_REPORTS_PER_MIN = 30;

/**
 * `POST /api/content/video/<id>/play-now` (role: content:write). The TV shows that video item at once, then goes back to
 * the rotation. Refused 409 `prayer_phase` in a refused phase and 409 `live_running`
 * while a live is on the TV; 404 for an unknown item; 200 `{ startsAt }`. The box tells the kiosk with the `play-now`
 * event (`{ itemId }`); a second press replaces the first on the TV.
 */
export function registerPlayNowRoute(app: FastifyInstance, deps: PlayNowDeps): void {
  const { db, bus } = deps;
  const playing = new Map<string, Playing>();
  const reports = createRateLimiter({ windowMs: 60_000, max: PLAY_NOW_REPORTS_PER_MIN });
  // a box serves one surau: any live on it ends the video, also on a TV set not to show lives
  bus.onLive((live) => {
    if (!live.live) return;
    const ended = [...playing];
    playing.clear();
    for (const [surauId, p] of ended) bus.emitPlayStop(p.itemId, surauId);
  });
  const phaseAt = (surauId: string, at: Date): Phase => {
    // a phase that cannot be worked out (no prayer data) is not a prayer phase: the TV is in its rotation
    try {
      return (deps.phaseOf ?? ((s, t) => phaseNow(db, s, t)))(surauId, at);
    } catch {
      return 'normal';
    }
  };

  /** What plays now, after forgetting a record that a live, a prayer phase, a delete or its own length has ended. */
  const current = (surauId: string): Playing | null => {
    const p = playing.get(surauId);
    if (p === undefined) return null;
    const at = deps.now();
    const item = getItem(db, 'video', p.itemId, surauId);
    const live = deps.liveOnTv();
    if (
      item === null || live || at.getTime() >= p.prayerAtMs || PLAY_NOW_REFUSED_PHASES.includes(phaseAt(surauId, at)) ||
      at.getTime() >= Date.parse(p.startedAt) + videoSlotSeconds(item) * 1000
    ) {
      playing.delete(surauId);
      if (live) bus.emitPlayStop(p.itemId, surauId);
      return null;
    }
    return p;
  };

  app.get('/api/content/play-now', async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    const p = current(deps.surauOf(request));
    return { playing: p === null ? null : { itemId: p.itemId, startedAt: p.startedAt } };
  });

  /** Stops only the item that is playing: a late press never stops another person's new video. */
  app.post('/api/content/video/:id/play-now/stop', async (request) => {
    const { id } = request.params as { id: string };
    const surauId = deps.surauOf(request);
    if (current(surauId)?.itemId !== id) return { stopped: false };
    playing.delete(surauId);
    bus.emitPlayStop(id, surauId);
    return { stopped: true };
  });

  // A TV says that a play-now video ended or could not play. The record stays while another TV that got the press is
  // still connected and has not said the same; a TV that has gone away is not waited for. A follower box's TV counts
  // as one (its report is passed on). The video's maximum length is the last resort.
  app.post('/api/kiosk/play-now/ended', { bodyLimit: 512 }, async (request, reply) => {
    const tv = tvIdOf(request.auth);
    if (tv === null) return { cleared: false }; // a signed-in person, not a TV: nothing is changed
    const limit = reports.hit(tv);
    if (!limit.ok) return reply.code(429).header('Retry-After', String(limit.retryAfterSec)).send({ errors: ['too many reports'] });
    const body = (request.body ?? {}) as { itemId?: unknown; startedAt?: unknown };
    const surauId = deps.surauOf(request);
    const p = playing.get(surauId);
    if (p === undefined || p.itemId !== body.itemId || p.startedAt !== body.startedAt) return { cleared: false };
    p.waiting.delete(tv);
    if ((deps.tvsOn?.() ?? []).some((id) => p.waiting.has(id))) return { cleared: false };
    playing.delete(surauId);
    return { cleared: true };
  });

  app.post('/api/content/video/:id/play-now', async (request, reply) => {
    const { id } = request.params as { id: string };
    const surauId = deps.surauOf(request);
    if (getItem(db, 'video', id, surauId) === null) return reply.code(404).send({ errors: [`video ${id} not found`] });
    const at = deps.now();
    if (PLAY_NOW_REFUSED_PHASES.includes(phaseAt(surauId, at))) {
      return reply.code(409).send({ errors: ['the TV is in a prayer phase'], code: 'prayer_phase' });
    }
    if (deps.liveOnTv()) return reply.code(409).send({ errors: ['a live is on the TV'], code: 'live_running' });
    const startedAt = at.toISOString();
    playing.set(surauId, { itemId: id, startedAt, prayerAtMs: nextPrayerStartMs(db, surauId, at), waiting: new Set(deps.tvsOn?.() ?? []) });
    bus.emitPlayNow(id, surauId, startedAt);
    return { startsAt: startedAt };
  });
}
