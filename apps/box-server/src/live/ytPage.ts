/**
 * The words of the YouTube picture's column, for the hidden Edge that draws it (ytColumn.ts). Edge has no login and
 * no kiosk cookie: each draw gets a code good once, for 60 s, and only a plain request from this machine is answered.
 */
import { randomBytes } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type { KioskLive, Settings } from '@surau/core';
import type { FastifyInstance } from 'fastify';
import { isDirectLoopback } from '../auth/authz.ts';
import { getSettings } from '../settingsStore.ts';
import { surauLogoUrl } from '../surauLogo.ts';

const CODE_MS = 60_000;

export class YtPageCodes {
  /** code -> when it ends and whether it was used; an ended one is dropped at the next issue. */
  private readonly codes = new Map<string, { until: number; used: boolean }>();

  private readonly now: () => number;

  constructor(now: () => number = Date.now) {
    this.now = now;
  }

  issue(): string {
    for (const [c, e] of this.codes) if (e.until < this.now()) this.codes.delete(c);
    const code = randomBytes(32).toString('hex');
    this.codes.set(code, { until: this.now() + CODE_MS, used: false });
    return code;
  }

  /** True once per code, within its time. */
  take(code: unknown): boolean {
    const e = typeof code === 'string' ? this.codes.get(code) : undefined;
    if (e === undefined || e.used || e.until < this.now()) return false;
    e.used = true;
    return true;
  }

  /** Whether the page asked for its words with this code. */
  taken(code: string): boolean {
    return this.codes.get(code)?.used === true;
  }
}

export interface YtColumnData {
  settings: unknown;
  logo: string | null;
  kuliah: KioskLive['kuliah'];
}

/** Only what the column shows and wears; the same text is the key that says when to draw again. */
export function ytColumnData(db: DatabaseSync, dataDir: string, surauId: string, kuliah: KioskLive['kuliah']): YtColumnData {
  const s: Settings = getSettings(db, surauId);
  return {
    settings: {
      surauInfo: { name: s.surauInfo.name, showName: s.surauInfo.showName },
      kioskTemplate: s.kioskTemplate,
      themeStyle: s.themeStyle,
      language: s.language,
      location: { country: s.location.country },
    },
    logo: surauLogoUrl(db, dataDir, surauId),
    kuliah,
  };
}

export function registerYtColumnRoute(app: FastifyInstance, deps: { codes: YtPageCodes; data: () => YtColumnData }): void {
  app.get('/api/live/yt-column', async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    if (!isDirectLoopback(request) || !deps.codes.take(request.headers['x-yt-code'])) return reply.code(404).send({ errors: ['not found'] });
    return deps.data();
  });
}
