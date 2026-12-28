import type { DatabaseSync } from 'node:sqlite';
import { getSettings } from '../settingsStore.ts';
import { LOCAL_SURAU_ID } from '../tenant.ts';
import { BOX_REPORT_HEADERS, cloudFetch } from './agent.ts';
import { loadSyncKey, normaliseCloudUrl } from './syncKey.ts';

/**
 * The box's half of "the live notice away from the surau" (release 2026.11.16; cloud half `liveNoticeCloud.ts`).
 *
 * While this box is linked to the cloud it tells the cloud the public notice of its running live: when the live
 * starts, when the notice text is edited, when it ends (`{ active: false }`), and about every 2 minutes while it runs
 * (the cloud lets a notice lapse after 5 minutes without one). The payload is exactly the notice view the app already
 * receives, with the picture marked not available; never a credential, a stream key, a camera address or a device id.
 *
 * A push that fails (no network, an error) is tried again after about 15 s, at most 4 times for the same notice, then
 * by the heartbeat; a different notice goes at once.
 *
 * A sleeping cloud answers 503 and is not started by ordinary requests, so a running notice that gets 503 also asks
 * for the wake (the signed POST /wake). A wake can be lost without the box knowing, so a cloud that still answers 503
 * a minute later is asked again, at most 3 times for one live (its start time and video). The notice of such a live is
 * tried 7 times (105 s, a cloud needs 60 to 90 s to start). The wake is never waited for. The live's ticks (about every
 * 2 s) never send a notice again that was not taken, and at most one push waits behind the running one. Every outcome is
 * short and logged once; a push never throws, never waits for the live and never changes it.
 */

const TIMEOUT_MS = 8_000;
/** How often a running live is told to the cloud again. */
export const NOTICE_HEARTBEAT_MS = 120_000;
/** A failed push is tried again after this long, this many times. */
export const NOTICE_RETRY_MS = 15_000;
export const NOTICE_RETRIES = 4;
/** More times for the notice of a live that found the cloud asleep: it then arrives within 2 minutes. */
export const NOTICE_WAKING_RETRIES = 7;
/** The most times one live asks for the wake, and how long one that was sent gets before the next. */
export const NOTICE_WAKE_TRIES = 3;
export const NOTICE_WAKE_AGAIN_MS = 60_000;
/** The most wakes of one hour for the whole box, so lives started again and again do not keep the cloud up. */
export const NOTICE_WAKES_AN_HOUR = 6;
/** The first wake of a live is still asked for up to this many wakes in the hour: a new live is not held up by the ones before it. */
export const NOTICE_FIRST_WAKES_AN_HOUR = 12;
const PATH = '/api/sync/live-notice';

export type NoticeOutcome = 'ok' | 'skipped' | 'old_cloud' | 'refused' | 'failed';

export interface LiveNoticeBoxLinkOptions {
  db: DatabaseSync;
  dataDir: string;
  /** The notice view of the box now (what `GET /api/live/notice` answers on the box). */
  view: () => Record<string, unknown>;
  fetchImpl?: typeof fetch | undefined;
  cloudUrl?: string | null | undefined;
  /** Starts a sleeping cloud; false when it could not be asked. Left out: nothing is asked. */
  wake?: (() => Promise<boolean>) | undefined;
  /** One short line for the box's log (a changed outcome). */
  log?: ((message: string) => void) | undefined;
  /** Run the heartbeat and retry timers (default true). Tests drive `cycle` themselves. */
  auto?: boolean | undefined;
}

/** Who asks for a push, the weakest first: a publish that may hold nothing new, the retry timer, the heartbeat. */
const CHANGE = 0;
const RETRY = 1;
const BEAT = 2;

const isRec = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Only the public fields, in a fixed order; the picture is never available away from the surau. */
export function noticePayload(view: Record<string, unknown>): Record<string, unknown> {
  if (view.active !== true) return { active: false };
  const k = isRec(view.kuliah) ? view.kuliah : null;
  return {
    active: true,
    videoId: view.videoId ?? null,
    watchUrl: view.watchUrl ?? null,
    startedAt: view.startedAt ?? null,
    kuliah: k === null ? null : { title: k.title ?? null, speaker: k.speaker ?? null, time: k.time ?? null },
    editedText: view.editedText ?? null,
    editedBy: view.editedBy ?? null,
    editedAt: view.editedAt ?? null,
    frame: false,
    // so the cloud keeps the video of a private live off the surau website
    ...(view.privacy === 'public' || view.privacy === 'unlisted' || view.privacy === 'private' ? { privacy: view.privacy } : {}),
  };
}

const INACTIVE = JSON.stringify({ active: false });

export class LiveNoticeBoxLink {
  private readonly o: LiveNoticeBoxLinkOptions;
  private readonly fetchImpl: typeof fetch;
  /** The text the cloud last took (null: nothing taken yet, or not known because a push failed on the way). */
  private sent: string | null = null;
  /** The cloud may hold a running notice: one was taken, or a push failed that may still have reached it. */
  private mayBeActive = false;
  /** The notice the cloud did not take last (failed, refused, no such route); only a retry or the heartbeat sends it again. */
  private untaken: string | null = null;
  /** Its one waiting retry and how many it has had. */
  private retry: NodeJS.Timeout | null = null;
  private retries = 0;
  /** The last live that found the cloud asleep, and its wake: when it was last asked (null: not, or not sent), how many times. */
  private asleep: { live: string; askedAt: number | null; tries: number } | null = null;
  /** The one push that waits behind the running one. */
  private waiting: { by: number } | null = null;
  /** When the wakes of the last hour were asked. */
  private wakes: number[] = [];
  private chain: Promise<void> = Promise.resolve();
  private outcome: NoticeOutcome = 'skipped';
  private timer: NodeJS.Timeout | null = null;

  constructor(o: LiveNoticeBoxLinkOptions) {
    this.o = o;
    this.fetchImpl = o.fetchImpl ?? cloudFetch(o.dataDir);
  }

  /** How the last push went. */
  lastOutcome(): NoticeOutcome {
    return this.outcome;
  }

  private link(): { token: string; base: string } | null {
    try {
      if (getSettings(this.o.db, LOCAL_SURAU_ID).cloudSync.enabled !== true) return null;
      const key = loadSyncKey(this.o.dataDir);
      if (key === null) return null;
      const override = this.o.cloudUrl ? normaliseCloudUrl(this.o.cloudUrl) : null;
      return { token: key.siteToken, base: override ?? key.cloudUrl };
    } catch {
      return null;
    }
  }

  private set(o: NoticeOutcome): void {
    const changed = o !== this.outcome;
    this.outcome = o;
    if (changed && o !== 'ok' && o !== 'skipped') {
      try {
        this.o.log?.(`live notice to the cloud: ${o}`);
      } catch {
        /* a broken log never matters */
      }
    }
  }

  private clearRetry(): void {
    if (this.retry !== null) clearTimeout(this.retry);
    this.retry = null;
    this.untaken = null;
    this.retries = 0;
  }

  /** A running notice got 503: asks for the wake, unless this live did within the last minute. Never waits, never throws. */
  private askWake(live: string): void {
    if (this.asleep?.live !== live) this.asleep = { live, askedAt: null, tries: 0 };
    const a = this.asleep;
    const wake = this.o.wake;
    if (wake === undefined || a.tries >= NOTICE_WAKE_TRIES || (a.askedAt !== null && Date.now() - a.askedAt < NOTICE_WAKE_AGAIN_MS)) return;
    const at = Date.now();
    this.wakes = this.wakes.filter((w) => w <= at && at - w < 3_600_000);
    if (this.wakes.length >= (a.tries === 0 ? NOTICE_FIRST_WAKES_AN_HOUR : NOTICE_WAKES_AN_HOUR)) return;
    this.wakes.push(at);
    const giveBack = (): void => {
      const i = this.wakes.indexOf(at);
      if (i >= 0) this.wakes.splice(i, 1);
    };
    a.askedAt = at;
    a.tries++;
    void Promise.resolve()
      .then(wake)
      .then(
        (sent) => {
          if (sent) return;
          // nothing was sent (no cloud link at this moment): this one does not count
          a.askedAt = null;
          a.tries--;
          giveBack();
        },
        () => {
          a.askedAt = null;
          giveBack();
        },
      );
  }

  /** The push of `text` failed: it is tried again soon, a few times; a different notice starts its own count. */
  private failed(text: string, live: string | null): void {
    this.set('failed');
    // the cloud may have taken it although no good answer came back
    this.sent = null;
    if (text !== INACTIVE) this.mayBeActive = true;
    if (text !== this.untaken) this.clearRetry();
    this.untaken = text;
    // not started, or stopped meanwhile
    if (this.timer === null || this.retry !== null || this.retries >= (live !== null && this.asleep?.live === live ? NOTICE_WAKING_RETRIES : NOTICE_RETRIES)) return;
    this.retries++;
    this.retry = setTimeout(() => {
      this.retry = null;
      void this.enqueue(RETRY);
    }, NOTICE_RETRY_MS);
    this.retry.unref();
  }

  /** One push of the notice as it is now. Never throws. */
  private async push(by: number): Promise<void> {
    let text: string | null = null;
    // the running live this notice is about (null: the end of one)
    let live: string | null = null;
    try {
      const payload = noticePayload(this.o.view());
      text = JSON.stringify(payload);
      const active = payload.active === true;
      if (active) live = JSON.stringify([payload.startedAt, payload.videoId]);
      // nothing to say: the same text the cloud already took (a running live repeats it as the heartbeat), or an end
      // that nobody was told the start of
      if (active ? by !== BEAT && text === this.sent : !this.mayBeActive) return;
      if (by === CHANGE && text === this.untaken) return;
      const link = this.link();
      if (link === null) {
        this.clearRetry();
        this.set('skipped');
        return;
      }
      const res = await this.fetchImpl(`${link.base}${PATH}`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${link.token}`, 'Content-Type': 'application/json', ...BOX_REPORT_HEADERS },
        body: text,
        redirect: 'manual',
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      // the answer is not read: nothing the cloud says matters here
      void res.body?.cancel().catch(() => undefined);
      if (res.status === 200) {
        this.clearRetry();
        this.sent = text;
        this.mayBeActive = active;
        // awake: if it falls asleep again later in the same live, it is woken again
        if (this.asleep !== null) this.asleep.tries = 0;
        this.set('ok');
      } else if (res.status === 404) {
        // a cloud from before this release has no such route: the box carries on as before
        this.clearRetry();
        this.untaken = text;
        this.set('old_cloud');
      } else if (res.status === 400) {
        this.clearRetry();
        this.untaken = text;
        this.set('refused');
      } else {
        if (res.status === 503 && live !== null) this.askWake(live);
        this.failed(text, live);
      }
    } catch {
      if (text === null) this.set('failed');
      else this.failed(text, live);
    }
  }

  /** One push after the running one; it reads the notice when its turn comes, so one waiting push speaks for all. */
  private enqueue(by: number): Promise<void> {
    if (this.waiting !== null) {
      this.waiting.by = Math.max(this.waiting.by, by);
      return this.chain;
    }
    const mine = { by };
    this.waiting = mine;
    this.chain = this.chain.then(() => {
      this.waiting = null;
      return this.push(mine.by);
    });
    return this.chain;
  }

  /** The live's state may have changed (start, end, edit): tells the cloud when the notice differs from what it has. */
  changed(): void {
    void this.enqueue(CHANGE);
  }

  /** The heartbeat: a running live is told again, an end the cloud has not heard is told again. */
  cycle(): Promise<void> {
    return this.enqueue(BEAT);
  }

  /** Waits for the pushes asked for so far. */
  flush(): Promise<void> {
    return this.chain;
  }

  start(): void {
    if (this.o.auto === false || this.timer !== null) return;
    this.timer = setInterval(() => void this.cycle(), NOTICE_HEARTBEAT_MS);
    this.timer.unref();
  }

  stop(): void {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
    this.clearRetry();
  }
}
