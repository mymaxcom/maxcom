import { afterEach, describe, expect, it, vi } from 'vitest';
import { putFeature } from '../src/settingsStore.ts';
import { LiveNoticeBoxLink } from '../src/sync/liveNoticeBoxLink.ts';
import { generateSyncKeyPair, saveSyncKey } from '../src/sync/syncKey.ts';
import { LOCAL_SURAU_ID } from '../src/tenant.ts';
import { loginAs } from './authHelpers.ts';
import { buildCloud, CLOUD_URL } from './support/fakeCloud.ts';
import type { TestCloud } from './support/fakeCloud.ts';
import { startBody, startLiveHarness } from './support/liveHarness.ts';
import type { LiveHarness } from './support/liveHarness.ts';
import { insertSite } from './support/sites.ts';

/**
 * The box's half of "the live notice away from the surau": while this box is linked to the cloud it tells the cloud
 * the public notice of its live (start, edit, about every 2 minutes while it runs, end). A failed push is a short
 * outcome, never a failure of the live.
 */

const LAN = '10.168.1.40';
const VID = 'dQw4w9WgXcQ';
const WATCH = `https://www.youtube.com/live/${VID}`;

const closers: Array<() => Promise<void>> = [];
afterEach(async () => {
  for (const c of closers.splice(0)) await c();
});

interface Rig {
  h: LiveHarness;
  cloud: TestCloud;
  hook: { impl: typeof fetch };
  puts: Array<Record<string, unknown>>;
}

async function rig(o: { linked?: boolean } = {}): Promise<Rig> {
  const cloud = buildCloud('boxid0001');
  const puts: Array<Record<string, unknown>> = [];
  const hook = { impl: cloud.fetch };
  const h = await startLiveHarness({
    app: {
      cloud: { url: CLOUD_URL },
      sync: {
        auto: false,
        fetchImpl: ((i: Parameters<typeof fetch>[0], n?: RequestInit) => {
          if (String(i).endsWith('/api/sync/live-notice') && typeof n?.body === 'string') puts.push(JSON.parse(n.body) as Record<string, unknown>);
          return hook.impl(i, n);
        }) as typeof fetch,
      },
    },
  });
  closers.push(h.close, cloud.close);
  if (o.linked !== false) {
    const site = insertSite(cloud.app.surau.db, { boxId: h.app.surau.boxId });
    const keys = generateSyncKeyPair();
    saveSyncKey(h.dataDir, { ...keys, cloudUrl: CLOUD_URL, siteToken: site.token, wakeSecret: 'wake-secret-1', linkedAt: '2026-11-05T00:00:00.000Z' });
    cloud.app.surau.db.prepare('UPDATE sites SET public_jwk = ? WHERE box_id = ?').run(JSON.stringify(keys.publicJwk), h.app.surau.boxId);
  }
  return { h, cloud, hook, puts };
}

/** A YouTube live is running on the box (the link is set on the session, as the YouTube leg would). */
async function startLive(r: Rig) {
  const user = await loginAs(r.h.app, 'live');
  const res = await r.h.app.inject({ method: 'POST', url: '/api/live/start', headers: user.headers, payload: startBody(r.h), remoteAddress: LAN });
  expect(res.statusCode).toBe(200);
  const s = r.h.app.liveSessions as unknown as { session: { watchUrl: string | null; broadcastId: string | null } };
  s.session.watchUrl = `https://www.youtube.com/watch?v=${VID}`;
  s.session.broadcastId = VID;
  r.h.app.liveSessions!.publishKiosk();
  return user;
}

const noticeLink = (r: Rig) => r.h.app.liveNoticeLink!;
const cloudView = async (r: Rig) => {
  const admin = await loginAs(r.cloud.app, 'admin');
  return (await r.cloud.app.inject({ method: 'GET', url: '/api/live/notice', headers: admin.headers })).json() as Record<string, unknown>;
};

describe('the box tells the cloud about its live notice', () => {
  it('pushes on start, edit, heartbeat and end', async () => {
    const r = await rig();
    expect(r.puts).toHaveLength(0);
    const user = await startLive(r);
    await noticeLink(r).flush();
    expect(r.puts).toHaveLength(1);
    expect(r.puts[0]).toMatchObject({ active: true, videoId: VID, watchUrl: WATCH, frame: false });
    expect(await cloudView(r)).toMatchObject({ active: true, videoId: VID, frame: false });

    // nothing changed: no new push from a plain publish
    r.h.app.liveSessions!.publishKiosk();
    await noticeLink(r).flush();
    expect(r.puts).toHaveLength(1);

    // an edit
    const edit = await r.h.app.inject({ method: 'PATCH', url: '/api/live/notice', headers: user.headers, payload: { editedText: `Sila kongsi ${WATCH}` }, remoteAddress: LAN });
    expect(edit.statusCode).toBe(200);
    await noticeLink(r).flush();
    expect(r.puts).toHaveLength(2);
    expect(await cloudView(r)).toMatchObject({ active: true, editedText: `Sila kongsi ${WATCH}` });

    // the heartbeat sends the same notice again while the live runs
    await noticeLink(r).cycle();
    expect(r.puts).toHaveLength(3);
    expect(r.puts[2]).toEqual(r.puts[1]);

    // the end
    const stop = await r.h.app.inject({ method: 'POST', url: '/api/live/stop', headers: user.headers, payload: {}, remoteAddress: LAN });
    expect(stop.statusCode).toBe(200);
    await noticeLink(r).flush();
    expect(r.puts[r.puts.length - 1]).toEqual({ active: false });
    expect(await cloudView(r)).toEqual({ active: false });
    // with no live there is nothing to repeat
    const n = r.puts.length;
    await noticeLink(r).cycle();
    expect(r.puts).toHaveLength(n);

    // nothing secret is in anything sent
    expect(JSON.stringify(r.puts)).not.toMatch(/rtsp|streamKey|token|password|deviceId/i);
  });

  it('a failing push does not disturb the session', async () => {
    const r = await rig();
    // an old cloud (no route) and a cloud that is down
    for (const impl of [
      (async () => new Response('{}', { status: 404 })) as unknown as typeof fetch,
      (async () => {
        throw new Error('network down');
      }) as unknown as typeof fetch,
      (async () => new Response('{}', { status: 500 })) as unknown as typeof fetch,
    ]) {
      r.hook.impl = impl;
      const user = await startLive(r);
      await noticeLink(r).flush();
      const status = await r.h.app.inject({ method: 'GET', url: '/api/live/status', headers: user.headers, remoteAddress: LAN });
      expect(status.statusCode).toBe(200);
      expect(r.h.app.liveSessions!.noticeView()).toMatchObject({ active: true, videoId: VID });
      expect(noticeLink(r).lastOutcome()).not.toBe('ok');
      await noticeLink(r).cycle();
      await r.h.app.inject({ method: 'POST', url: '/api/live/stop', headers: user.headers, payload: {}, remoteAddress: LAN });
      await noticeLink(r).flush();
    }
    // the cloud answers again: the next round tells it, nothing else is needed
    r.hook.impl = r.cloud.fetch;
    await startLive(r);
    await noticeLink(r).flush();
    await noticeLink(r).cycle();
    expect(noticeLink(r).lastOutcome()).toBe('ok');
    expect(await cloudView(r)).toMatchObject({ active: true, videoId: VID });
  });

  it('the ticks of a real live do not send a failed notice again, and do not queue behind one that hangs', async () => {
    const r = await rig();
    r.hook.impl = (async () => new Response('{}', { status: 503 })) as unknown as typeof fetch;
    const published = vi.spyOn(r.h.app.liveSessions!, 'publishKiosk');
    const ticks = async (n: number) => {
      const from = published.mock.calls.length;
      await vi.waitFor(() => expect(published.mock.calls.length).toBeGreaterThanOrEqual(from + n), { timeout: 10_000 });
    };
    const user = await startLive(r);
    await ticks(20);
    await noticeLink(r).flush();
    expect(r.puts).toHaveLength(1);

    // the cloud hangs: the heartbeat waits for it, the ticks add nothing
    let release: () => void = () => undefined;
    r.hook.impl = (() => new Promise<Response>((resolve) => (release = () => resolve(new Response('{}', { status: 503 }))))) as unknown as typeof fetch;
    void noticeLink(r).cycle();
    await ticks(20);
    expect(r.puts).toHaveLength(2);

    // ended meanwhile, and the cloud is back
    await r.h.app.inject({ method: 'POST', url: '/api/live/stop', headers: user.headers, payload: {}, remoteAddress: LAN });
    r.hook.impl = r.cloud.fetch;
    release();
    await noticeLink(r).flush();
    expect(r.puts.slice(2)).toEqual([{ active: false }]);
    expect(noticeLink(r).lastOutcome()).toBe('ok');
  });

  it('not linked to the cloud means no push', async () => {
    const r = await rig({ linked: false });
    await startLive(r);
    await noticeLink(r).flush();
    await noticeLink(r).cycle();
    expect(r.puts).toHaveLength(0);
    expect(noticeLink(r).lastOutcome()).toBe('skipped');
    expect(await cloudView(r)).toEqual({ active: false });
  });
});

describe('the box wakes a sleeping cloud for its live', () => {
  /** The cloud answers 503 until the wake arrives. */
  function sleeping(r: Rig) {
    const seen = { wakes: 0, awake: false };
    r.hook.impl = (async (i: Parameters<typeof fetch>[0], n?: RequestInit) => {
      if (String(i).endsWith('/wake')) {
        seen.wakes++;
        seen.awake = true;
        return new Response('{}', { status: 200 });
      }
      return seen.awake ? r.cloud.fetch(i, n) : new Response('{}', { status: 503 });
    }) as typeof fetch;
    return seen;
  }

  it('asks through the sync agent, and the notice arrives', async () => {
    const r = await rig();
    const seen = sleeping(r);
    await startLive(r);
    await noticeLink(r).flush();
    await vi.waitFor(() => expect(seen.wakes).toBe(1));
    await noticeLink(r).cycle();
    expect(noticeLink(r).lastOutcome()).toBe('ok');
    expect(await cloudView(r)).toMatchObject({ active: true, videoId: VID });
    expect(seen.wakes).toBe(1);
  });

  it('a new live always gets its first wake, up to 12 in the hour, its second only within 6; a wake that was not sent does not count', async () => {
    const r = await rig();
    let t = Date.parse('2026-12-28T10:00:00Z');
    const clock = vi.spyOn(Date, 'now').mockImplementation(() => t);
    try {
      let live = 0;
      let sends = true;
      let wakes = 0;
      const link = new LiveNoticeBoxLink({
        db: r.h.app.surau.db,
        dataDir: r.h.dataDir,
        view: () => ({ active: true, videoId: VID, startedAt: `live-${live}` }),
        fetchImpl: (async () => new Response('{}', { status: 503 })) as typeof fetch,
        wake: async () => {
          if (sends) wakes++;
          return sends;
        },
        auto: false,
      });
      const next = async () => {
        live++;
        t += 1_000;
        await link.cycle();
        await new Promise((res) => setImmediate(res));
      };
      sends = false;
      for (let i = 0; i < 10; i++) await next();
      sends = true;
      for (let i = 0; i < 5; i++) await next();
      expect(wakes).toBe(5);
      // the same live again after a minute: the sixth, then no seventh for it
      const again = async () => {
        t += 60_000;
        await link.cycle();
        await new Promise((res) => setImmediate(res));
      };
      await again();
      expect(wakes).toBe(6);
      await again();
      expect(wakes).toBe(6);
      await next();
      expect(wakes).toBe(7);
      await again();
      expect(wakes).toBe(7);
      for (let i = 0; i < 10; i++) await next();
      expect(wakes).toBe(12);
      t += 3_600_000;
      await next();
      expect(wakes).toBe(13);
    } finally {
      clock.mockRestore();
    }
  });

  it('asks nothing when cloud sync is off', async () => {
    const r = await rig();
    putFeature(r.h.app.surau.db, 'cloudSync', { enabled: false }, 'test', undefined, LOCAL_SURAU_ID);
    const seen = sleeping(r);
    await startLive(r);
    await noticeLink(r).cycle();
    expect(r.puts).toHaveLength(0);
    expect(seen.wakes).toBe(0);
  });
});
