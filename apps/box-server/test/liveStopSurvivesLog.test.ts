import { afterEach, describe, expect, it, vi } from 'vitest';
import type { LiveStartRequest } from '@surau/core';
import { LiveSessions } from '../src/live/sessions.ts';
import { startLiveHarness } from './support/liveHarness.ts';
import type { LiveHarness } from './support/liveHarness.ts';

vi.setConfig({ testTimeout: 40_000 });

const harnesses: LiveHarness[] = [];
afterEach(async () => {
  vi.restoreAllMocks();
  for (const h of harnesses.splice(0)) await h.close();
});

describe('V6: a failed log row never stops the clean-up of a live', () => {
  it('stop still removes the publisher user when the change_log write throws', async () => {
    const h = await startLiveHarness({ live: { monitorMs: 20 } });
    harnesses.push(h);
    const sessions = new LiveSessions({ db: h.app.surau.db, now: h.clock.now, runtime: h.app.liveRuntime, onKiosk: () => undefined, dataDir: h.dataDir, monitorMs: 20 });
    const req: LiveStartRequest = { kuliahId: h.kuliahId, source: 'android', outputs: { kiosk: true, youtube: false }, youtubeVia: 'device' };
    const r = await sessions.start(req, 'user:t', 'dev1', '127.0.0.1');
    const id = r.session.id;
    const users = (): Array<{ user: string }> => h.fake.global.authInternalUsers as Array<{ user: string }>;
    expect(users().some((u) => u.user === `pub-${id}`)).toBe(true);

    const real = h.app.surau.db.prepare.bind(h.app.surau.db);
    vi.spyOn(h.app.surau.db, 'prepare').mockImplementation(((sql: string) => {
      if (/INSERT INTO change_log/i.test(sql)) throw new Error('database or disk is full');
      return real(sql);
    }) as typeof h.app.surau.db.prepare);

    await expect(sessions.stop(id, 'user:t')).resolves.toEqual({ stopped: true });
    expect(sessions.status().session).toBeNull();
    expect(users().some((u) => u.user === `pub-${id}`)).toBe(false);
  });
});
