// The notice of a live when the cloud does not take it: tried again after about 15 s, at most 4 times (7 for a live that
// found the cloud asleep), then by the heartbeat; one waiting retry at a time. A sleeping cloud (503) is also woken.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { openDb } from '../src/db.ts';
import { LiveNoticeBoxLink, NOTICE_HEARTBEAT_MS, NOTICE_RETRIES, NOTICE_RETRY_MS, NOTICE_WAKE_AGAIN_MS, NOTICE_WAKE_TRIES, NOTICE_WAKING_RETRIES } from '../src/sync/liveNoticeBoxLink.ts';
import { generateSyncKeyPair, saveSyncKey } from '../src/sync/syncKey.ts';
import { CLOUD_URL } from './support/fakeCloud.ts';

const closers: Array<() => void> = [];
beforeEach(() => void vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] }));
afterEach(() => {
  vi.useRealTimers();
  for (const c of closers.splice(0).reverse()) c();
});

function rig() {
  const dataDir = mkdtempSync(join(tmpdir(), 'notice-retry-'));
  const db = openDb(':memory:');
  saveSyncKey(dataDir, { ...generateSyncKeyPair(), cloudUrl: CLOUD_URL, siteToken: 'site-token-1', wakeSecret: 'wake-secret-1', linkedAt: '2026-11-05T00:00:00.000Z' });
  const r = {
    status: 0, // 0: no answer
    /** How long the cloud takes to answer (the box gives up after 8 s). */
    takes: 0,
    running: 0,
    most: 0,
    view: { active: true, videoId: 'dQw4w9WgXcQ', privacy: 'public' } as Record<string, unknown>,
    puts: [] as Array<Record<string, unknown>>,
    wakes: 0,
    wake: async (): Promise<boolean> => true,
    link: null as unknown as LiveNoticeBoxLink,
    wait: async (ms: number) => {
      await vi.advanceTimersByTimeAsync(ms);
      await r.link.flush();
    },
    change: async (view?: Record<string, unknown>) => {
      if (view !== undefined) r.view = view;
      r.link.changed();
      await r.link.flush();
    },
  };
  r.link = new LiveNoticeBoxLink({
    db,
    dataDir,
    view: () => r.view,
    wake: () => {
      r.wakes++;
      return r.wake();
    },
    fetchImpl: (async (_u: unknown, init?: RequestInit) => {
      r.puts.push(JSON.parse(String(init?.body)) as Record<string, unknown>);
      r.most = Math.max(r.most, ++r.running);
      if (r.takes > 0) await new Promise((resolve) => setTimeout(resolve, r.takes));
      r.running--;
      if (r.status === 0) throw new Error('timeout');
      return new Response('{}', { status: r.status });
    }) as typeof fetch,
  });
  r.link.start();
  closers.push(() => rmSync(dataDir, { recursive: true, force: true }), () => db.close(), () => r.link.stop());
  return r;
}

describe('a notice the cloud did not take', () => {
  it('is sent again after 15 s; when it is taken nothing more waits', async () => {
    const r = rig();
    await r.change();
    expect(r.puts).toHaveLength(1);
    await r.wait(NOTICE_RETRY_MS - 1);
    expect(r.puts).toHaveLength(1);
    r.status = 200;
    await r.wait(1);
    expect(r.puts).toHaveLength(2);
    expect(r.link.lastOutcome()).toBe('ok');
    await r.wait(NOTICE_RETRY_MS * 3);
    expect(r.puts).toHaveLength(2);
  });

  it('is tried 4 times, then only by the heartbeat', async () => {
    const r = rig();
    r.status = 500;
    await r.change();
    await r.wait(NOTICE_HEARTBEAT_MS - 1);
    expect(r.puts).toHaveLength(1 + NOTICE_RETRIES);
    await r.wait(1);
    expect(r.puts).toHaveLength(2 + NOTICE_RETRIES);
    await r.wait(NOTICE_HEARTBEAT_MS - 1);
    expect(r.puts).toHaveLength(2 + NOTICE_RETRIES);
  });

  it('is not sent again by a publish that says the same; a different notice goes at once and starts its own count', async () => {
    const r = rig();
    for (let i = 0; i < 3; i++) await r.change();
    expect(r.puts).toHaveLength(1);
    expect(vi.getTimerCount()).toBe(2); // the heartbeat and one retry
    await r.wait(NOTICE_RETRY_MS);
    expect(r.puts).toHaveLength(2);
    await r.change({ ...r.view, privacy: 'private' });
    expect(vi.getTimerCount()).toBe(2);
    r.puts.length = 0;
    await r.wait(NOTICE_RETRY_MS * NOTICE_RETRIES);
    expect(r.puts).toHaveLength(NOTICE_RETRIES);
    expect(r.puts.every((p) => p.privacy === 'private')).toBe(true);
  });

  it('an end the cloud did not hear is sent again, also when the start got no answer (it may have arrived)', async () => {
    for (const startStatus of [200, 0]) {
      const r = rig();
      r.status = startStatus;
      await r.change();
      r.status = 0;
      await r.change({ active: false });
      expect(r.puts[r.puts.length - 1]).toEqual({ active: false });
      const n = r.puts.length;
      r.status = 200;
      await r.wait(NOTICE_RETRY_MS);
      expect(r.puts.slice(n)).toEqual([{ active: false }]);
      await r.wait(NOTICE_HEARTBEAT_MS);
      expect(r.puts).toHaveLength(n + 1);
    }
  });

  it('a change that failed and was taken back is told again (the cloud may hold the failed one)', async () => {
    const r = rig();
    r.status = 200;
    const open = r.view;
    await r.change({ ...open, privacy: 'private' });
    r.status = 0;
    await r.change(open);
    r.status = 200;
    await r.change({ ...open, privacy: 'private' });
    expect(r.puts.map((p) => p.privacy)).toEqual(['private', 'public', 'private']);
  });

  it('an old cloud is not tried again, and a stop leaves no timer', async () => {
    const r = rig();
    r.status = 404;
    await r.change();
    await r.wait(NOTICE_RETRY_MS * 2);
    expect(r.puts).toHaveLength(1);
    r.status = 0;
    await r.change({ ...r.view, privacy: 'private' });
    expect(vi.getTimerCount()).toBe(2);
    r.link.stop();
    expect(vi.getTimerCount()).toBe(0);
    await r.change();
    expect(vi.getTimerCount()).toBe(0);
  });
});

/** The monitor of a running live publishes about every 2 s, whether anything changed or not. */
describe('a long outage while the live ticks', () => {
  const TICK = 2_000;
  const ticks = async (r: ReturnType<typeof rig>, ms: number) => {
    for (let t = 0; t < ms; t += TICK) {
      r.link.changed();
      await vi.advanceTimersByTimeAsync(TICK);
    }
  };

  for (const [name, status, takes] of [['answers 503 at once', 503, 0], ['does not answer (8 s each)', 0, 8_000]] as const) {
    it(`a cloud that ${name}: the retries and the heartbeats only, never two at once, and no queue left`, async () => {
      const r = rig();
      Object.assign(r, { status, takes });
      await ticks(r, 10 * 60_000);
      const beats = (10 * 60_000) / NOTICE_HEARTBEAT_MS;
      const retries = status === 503 ? NOTICE_WAKING_RETRIES : NOTICE_RETRIES;
      expect(r.puts.length).toBeGreaterThanOrEqual(1 + retries);
      expect(r.puts.length).toBeLessThanOrEqual(1 + retries + beats);
      expect(r.wakes).toBe(status === 503 ? NOTICE_WAKE_TRIES : 0);
      expect(r.most).toBe(1);

      // the live ends offline: told at once, a few retries, then by the heartbeat
      const n = r.puts.length;
      r.view = { active: false };
      await ticks(r, NOTICE_HEARTBEAT_MS);
      const ends = r.puts.slice(n).filter((p) => p.active === false);
      expect(ends.length).toBeGreaterThanOrEqual(NOTICE_RETRIES);
      expect(ends.length).toBeLessThanOrEqual(2 + NOTICE_RETRIES);

      // the cloud is back: told by the next heartbeat, then silence
      Object.assign(r, { status: 200, takes: 0 });
      await ticks(r, NOTICE_HEARTBEAT_MS + 10_000);
      expect(r.link.lastOutcome()).toBe('ok');
      expect(r.puts[r.puts.length - 1]).toEqual({ active: false });
      const after = r.puts.length;
      await ticks(r, NOTICE_HEARTBEAT_MS * 2);
      expect(r.puts).toHaveLength(after);
    });
  }

  it('at most one push waits behind the running one, and it tells the newest notice', async () => {
    const r = rig();
    Object.assign(r, { status: 200, takes: 5_000 });
    r.link.changed();
    await vi.advanceTimersByTimeAsync(0);
    for (let i = 0; i < 50; i++) {
      r.view = { ...r.view, editedText: `teks ${i}` };
      r.link.changed();
      void r.link.cycle();
    }
    await vi.advanceTimersByTimeAsync(60_000);
    expect(r.puts.map((p) => p.editedText)).toEqual([null, 'teks 49']);
  });

  it('an old cloud (404) and one that refuses (400) are not asked at every tick', async () => {
    for (const status of [404, 400]) {
      const r = rig();
      r.status = status;
      await ticks(r, NOTICE_HEARTBEAT_MS - TICK);
      expect(r.puts).toHaveLength(1);
    }
  });
});

/** A privacy value never travels later than the watch address it belongs to. */
describe('a new watch address with a new privacy', () => {
  const next = { active: true, videoId: 'aaaaaaaaaaa', watchUrl: 'https://www.youtube.com/live/aaaaaaaaaaa', privacy: 'private' };

  it('goes in one push, also when the cloud takes it only on a retry', async () => {
    for (const first of [200, 503]) {
      const r = rig();
      r.status = first;
      await r.change();
      r.status = 0;
      await r.change(next);
      r.status = 200;
      await r.wait(NOTICE_RETRY_MS);
      for (const p of r.puts.filter((x) => x.videoId === next.videoId)) expect(p).toMatchObject(next);
      expect(r.puts.filter((x) => x.videoId !== next.videoId).every((x) => x.privacy === 'public')).toBe(true);
      expect(r.puts[r.puts.length - 1]).toMatchObject(next);
    }
  });
});

describe('a cloud that sleeps', () => {
  const live = { active: true, videoId: 'dQw4w9WgXcQ', startedAt: '2026-12-24T01:55:00.000Z', privacy: 'public' };
  const asleep = () => {
    const r = rig();
    Object.assign(r, { status: 503, view: live });
    return r;
  };

  it('has the notice within 2 minutes when it needs 90 s to start; the wake is repeated once, after a minute', async () => {
    const r = asleep();
    r.wake = async () => {
      setTimeout(() => (r.status = 200), 90_000);
      return true;
    };
    await r.change();
    await r.wait(90_000 - 1);
    expect(r.link.lastOutcome()).toBe('failed');
    await r.wait(NOTICE_RETRY_MS);
    expect(r.link.lastOutcome()).toBe('ok');
    expect(r.wakes).toBe(2);
  });

  it('is not asked twice within a minute, also after an edit; then again while it still sleeps, at most 3 times a live', async () => {
    const r = asleep();
    await r.change();
    await r.change({ ...live, editedText: 'teks' });
    await r.wait(NOTICE_WAKE_AGAIN_MS - 1);
    expect(r.wakes).toBe(1);
    await r.wait(NOTICE_RETRY_MS);
    expect(r.wakes).toBe(2);
    await r.wait(NOTICE_HEARTBEAT_MS * 5);
    expect(r.wakes).toBe(NOTICE_WAKE_TRIES);
    await r.change({ active: false });
    await r.wait(NOTICE_HEARTBEAT_MS);
    expect(r.wakes).toBe(NOTICE_WAKE_TRIES);
    await r.change({ ...live, startedAt: '2026-12-25T01:55:00.000Z' });
    expect(r.wakes).toBe(NOTICE_WAKE_TRIES + 1);
  });

  it('a wake that throws is asked again, at most 3 times; nothing reaches the caller', async () => {
    for (const wake of [async (): Promise<boolean> => Promise.reject(new Error('no')), () => { throw new Error('no'); }]) {
      const r = asleep();
      r.wake = wake as () => Promise<boolean>;
      await r.change();
      await r.wait(NOTICE_HEARTBEAT_MS * 5);
      expect(r.wakes).toBe(NOTICE_WAKE_TRIES);
    }
  });

  it('a wake that could not be sent does not count: it works once the link is back', async () => {
    const r = asleep();
    r.wake = async () => false;
    await r.change();
    await r.wait(NOTICE_HEARTBEAT_MS * 5);
    expect(r.wakes).toBeGreaterThan(NOTICE_WAKE_TRIES);
    r.wake = async () => {
      r.status = 200;
      return true;
    };
    await r.wait(NOTICE_HEARTBEAT_MS * 2);
    expect(r.link.lastOutcome()).toBe('ok');
  });

  it('is woken again when it falls asleep later in the same live', async () => {
    const r = asleep();
    await r.change();
    await r.wait(NOTICE_HEARTBEAT_MS * 5);
    expect(r.wakes).toBe(NOTICE_WAKE_TRIES);
    r.status = 200;
    await r.wait(NOTICE_HEARTBEAT_MS);
    expect(r.link.lastOutcome()).toBe('ok');
    r.status = 503;
    await r.wait(NOTICE_HEARTBEAT_MS);
    expect(r.wakes).toBe(NOTICE_WAKE_TRIES + 1);
  });

  it('a wake that never ends holds nothing up', async () => {
    const r = asleep();
    r.wake = () => new Promise<boolean>(() => undefined);
    await r.change();
    await r.wait(NOTICE_HEARTBEAT_MS);
    expect(r.puts.length).toBe(1 + NOTICE_WAKING_RETRIES + 1);
    expect(r.wakes).toBeLessThanOrEqual(NOTICE_WAKE_TRIES);
  });

  it('nothing else wakes it: the end of a live, 400, 401, 404, 409, 500 or no network', async () => {
    for (const status of [400, 401, 404, 409, 500, 0]) {
      const r = asleep();
      r.status = status;
      await r.change();
      await r.wait(NOTICE_HEARTBEAT_MS);
      expect(r.wakes, String(status)).toBe(0);
    }
    const r = asleep();
    r.status = 200;
    await r.change();
    r.status = 503;
    await r.change({ active: false });
    await r.wait(NOTICE_HEARTBEAT_MS);
    expect(r.wakes).toBe(0);
  });
});
