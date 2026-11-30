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
 * A push that fails (no network, an older cloud without the route, an error) is a short outcome that is logged once
 * and tried again by the next change or heartbeat; it never throws, never waits for the live and never changes it.
 */

const TIMEOUT_MS = 8_000;
/** How often a running live is told to the cloud again. */
export const NOTICE_HEARTBEAT_MS = 120_000;
const PATH = '/api/sync/live-notice';

export type NoticeOutcome = 'ok' | 'skipped' | 'old_cloud' | 'refused' | 'failed';

export interface LiveNoticeBoxLinkOptions {
  db: DatabaseSync;
  dataDir: string;
  /** The notice view of the box now (what `GET /api/live/notice` answers on the box). */
  view: () => Record<string, unknown>;
  fetchImpl?: typeof fetch | undefined;
  cloudUrl?: string | null | undefined;
  /** One short line for the box's log (a changed outcome). */
  log?: ((message: string) => void) | undefined;
  /** Run the heartbeat timer (default true). Tests drive `cycle` themselves. */
  auto?: boolean | undefined;
}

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
  };
}

const INACTIVE = JSON.stringify({ active: false });

export class LiveNoticeBoxLink {
  private readonly o: LiveNoticeBoxLinkOptions;
  private readonly fetchImpl: typeof fetch;
  /** The text the cloud last took (null: nothing taken in this process start). */
  private sent: string | null = null;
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

  /** One push of the notice as it is now. Never throws. */
  private async push(force: boolean): Promise<void> {
    try {
      const payload = noticePayload(this.o.view());
      const text = JSON.stringify(payload);
      const active = payload.active === true;
      // nothing to say: the same text the cloud already took (a running live repeats it as the heartbeat), or an end
      // that nobody was told the start of
      if (active ? !force && text === this.sent : this.sent === null || this.sent === INACTIVE) return;
      const link = this.link();
      if (link === null) {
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
        this.sent = text;
        this.set('ok');
      } else if (res.status === 404) {
        // a cloud from before this release has no such route: the box carries on as before
        this.set('old_cloud');
      } else if (res.status === 400) {
        this.set('refused');
      } else {
        this.set('failed');
      }
    } catch {
      this.set('failed');
    }
  }

  private enqueue(force: boolean): Promise<void> {
    this.chain = this.chain.then(() => this.push(force));
    return this.chain;
  }

  /** The live's state may have changed (start, end, edit): tells the cloud when the notice differs from what it has. */
  changed(): void {
    void this.enqueue(false);
  }

  /** The heartbeat: a running live is told again, an end the cloud has not heard is told again. */
  cycle(): Promise<void> {
    return this.enqueue(true);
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
  }
}
