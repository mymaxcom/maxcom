import { readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { META, boxYoutube, googleError, googleJson } from './support/youtubeHarness.ts';
import type { BoxYoutube } from './support/youtubeHarness.ts';

/** V4 and V5: a broadcast is never left open by a crash or a quick stop. The scripted Google only; nothing leaves the process. */

const open: BoxYoutube[] = [];
const box = (): BoxYoutube => {
  const b = boxYoutube();
  open.push(b);
  return b;
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-08T12:00:00.000Z'));
});
afterEach(() => {
  for (const b of open.splice(0)) b.close();
  vi.useRealTimers();
});

describe('V4: a sign-in that cannot be read at start-up leaves the open broadcast waiting to be ended', () => {
  it('the record is marked ending and the next sign-in closes the broadcast', async () => {
    const b = box();
    await b.svc.createBroadcastFor({ sessionId: 's1', meta: META });
    // the box crashed mid-live; at the next start the token file is unreadable
    rmSync(b.tokenPath, { force: true });
    const again = b.reopen();
    await again.recover();
    expect(again.signedIn()).toBe(false);
    expect(again.hasOpenBroadcast()).toBe(true);
    const file = JSON.parse(readFileSync(join(b.dir, 'live', 'youtube-open.json'), 'utf8')) as { broadcasts: Record<string, { ending?: boolean }> };
    expect(Object.values(file.broadcasts).map((r) => r.ending)).toEqual([true]);
    // a person signs in again: the broadcast is closed by the retry, not at some later restart
    b.g.intercept = (c) => {
      if (c.path === '/device/code') return googleJson(200, { device_code: 'device-code-TEST', user_code: 'USER-1', expires_in: 1800, interval: 5 });
      if (c.path === '/token' && c.body.includes('device_code')) return googleJson(200, { access_token: 'access-new', refresh_token: 'refresh-new-TEST', expires_in: 3600 });
      return undefined;
    };
    await again.begin('user:admin');
    await vi.advanceTimersByTimeAsync(5_000);
    expect(again.signedIn()).toBe(true);
    await vi.advanceTimersByTimeAsync(0);
    expect(again.hasOpenBroadcast()).toBe(false);
  });
});

describe('V5: "not live yet" is not "already ended"', () => {
  it('an invalidTransition on a broadcast that is not complete keeps it open and it is closed on a later pass', async () => {
    const b = box();
    const made = await b.svc.createBroadcastFor({ sessionId: 's1', meta: META });
    b.g.lifeCycle = 'liveStarting';
    b.g.intercept = (c) => (c.path.endsWith('/liveBroadcasts/transition') ? googleError(403, 'invalidTransition') : undefined);
    await expect(b.svc.complete(made.broadcastId)).rejects.toBeDefined();
    expect(b.svc.hasOpenBroadcast()).toBe(true);
    expect(b.g.count('DELETE', '/liveStreams')).toBe(0);
    // it went live meanwhile: the next pass completes it
    b.g.lifeCycle = 'live';
    b.g.intercept = null;
    await vi.advanceTimersByTimeAsync(60_000);
    expect(b.svc.hasOpenBroadcast()).toBe(false);
  });

  it('an invalidTransition on a broadcast that reads complete is done', async () => {
    const b = box();
    const made = await b.svc.createBroadcastFor({ sessionId: 's1', meta: META });
    b.g.lifeCycle = 'complete';
    b.g.intercept = (c) => (c.path.endsWith('/liveBroadcasts/transition') ? googleError(403, 'invalidTransition') : undefined);
    await b.svc.complete(made.broadcastId);
    expect(b.svc.hasOpenBroadcast()).toBe(false);
  });
});

/** Quota units as Google counts them: list 1, transition 50, delete 50. */
function units(b: BoxYoutube): number {
  let n = 0;
  for (const c of b.g.calls) {
    if (!c.path.includes('/youtube/')) continue;
    if (c.method === 'GET') n += 1;
    else if (c.method === 'POST' && c.path.endsWith('/transition')) n += 50;
    else if (c.method === 'DELETE') n += 50;
  }
  return n;
}

describe('closing tries grow their wait and keep it across a restart', () => {
  it('a broadcast that never closes costs a small part of the daily quota in 24 hours', async () => {
    const b = box();
    const made = await b.svc.createBroadcastFor({ sessionId: 's1', meta: META });
    b.g.intercept = (c) => (c.path.endsWith('/liveBroadcasts/transition') ? googleError(500, 'backendError') : undefined);
    const before = units(b);
    await expect(b.svc.complete(made.broadcastId)).rejects.toBeDefined();
    await vi.advanceTimersByTimeAsync(24 * 3_600_000);
    const spent = units(b) - before;
    expect(b.svc.hasOpenBroadcast()).toBe(true);
    expect(spent, 'units in 24h').toBeLessThan(2000);
    // still closed in the end once Google answers
    b.g.intercept = null;
    await vi.advanceTimersByTimeAsync(3_600_000 + 60_000);
    expect(b.svc.hasOpenBroadcast()).toBe(false);
  });

  it('the first retry comes after a minute; a restart keeps the wait it had reached', async () => {
    const b = box();
    const made = await b.svc.createBroadcastFor({ sessionId: 's1', meta: META });
    b.g.intercept = (c) => (c.path.endsWith('/liveBroadcasts/transition') ? googleError(500, 'backendError') : undefined);
    await expect(b.svc.complete(made.broadcastId)).rejects.toBeDefined();
    await vi.advanceTimersByTimeAsync(60_000);
    const t1 = b.g.count('POST', '/liveBroadcasts/transition');
    expect(t1).toBe(2); // the first try and the one after a minute
    await vi.advanceTimersByTimeAsync(60_000);
    expect(b.g.count('POST', '/liveBroadcasts/transition')).toBe(t1); // now it waits longer
    const again = b.reopen();
    await again.recover();
    expect(b.g.count('POST', '/liveBroadcasts/transition')).toBe(t1); // a restart does not start over at a minute
    expect(again.hasOpenBroadcast()).toBe(true);
  });

  it('a broadcast still starting is not sent the 50 unit transition', async () => {
    const b = box();
    const made = await b.svc.createBroadcastFor({ sessionId: 's1', meta: META });
    b.g.lifeCycle = 'liveStarting';
    await expect(b.svc.complete(made.broadcastId)).rejects.toBeDefined();
    await vi.advanceTimersByTimeAsync(10 * 60_000);
    expect(b.g.count('POST', '/liveBroadcasts/transition')).toBe(0);
    b.g.lifeCycle = 'live';
    await vi.advanceTimersByTimeAsync(3_600_000);
    expect(b.svc.hasOpenBroadcast()).toBe(false);
  });
});

