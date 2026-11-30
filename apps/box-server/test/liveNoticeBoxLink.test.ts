import { afterEach, describe, expect, it } from 'vitest';
import { generateSyncKeyPair, saveSyncKey } from '../src/sync/syncKey.ts';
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
