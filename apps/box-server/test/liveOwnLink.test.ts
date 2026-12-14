// The watch link, the broadcast and the YouTube state in the live status are the RUNNING live's own, never those of the
// broadcast the YouTube service still holds from the live before it.
import { afterEach, describe, expect, it } from 'vitest';
import type { LiveStatus } from '@surau/core';
import type { YoutubeLeg } from '../src/live/sessions.ts';
import { YoutubeError } from '../src/live/youtube/oauth.ts';
import { META, boxYoutube, googleJson } from './support/youtubeHarness.ts';
import type { BoxYoutube } from './support/youtubeHarness.ts';
import { startRig } from './support/liveStartRig.ts';
import type { StartRig } from './support/liveStartRig.ts';

const closers: Array<() => Promise<void> | void> = [];
afterEach(async () => {
  for (const c of closers.splice(0).reverse()) await c();
});

/** A leg that keeps its last broadcast, as the Box's YouTube service does; `gate` holds the next create, `fail` refuses it. */
function leg(): YoutubeLeg & { view: LiveStatus['youtube']; gate: Promise<void> | null; fail: boolean; completed: string[] } {
  let n = 0;
  const self = {
    view: { signedIn: true, channelTitle: 'Surau', broadcastId: null, state: 'none', health: null, watchUrl: null, lastError: null } as LiveStatus['youtube'],
    gate: null as Promise<void> | null,
    fail: false,
    completed: [] as string[],
    signedIn: () => true,
    createBroadcastFor: async () => {
      if (self.gate !== null) await self.gate;
      if (self.fail) {
        self.view = { ...self.view, state: 'error', lastError: 'quota' };
        throw new YoutubeError('quota', 403);
      }
      const id = `broadcast-${String.fromCharCode(65 + n++)}`;
      self.view = { ...self.view, broadcastId: id, watchUrl: `https://youtu.be/${id}`, state: 'live', health: 'good', lastError: null };
      return { broadcastId: id, watchUrl: `https://youtu.be/${id}`, key: 'abcd-efgh-ijkl-mnop-qrst' };
    },
    complete: async (id: string) => {
      self.completed.push(id);
      if (self.view.broadcastId === id) self.view = { ...self.view, state: 'complete', health: null };
    },
    status: () => self.view,
  };
  return self;
}

const YT = { outputs: { kiosk: true, youtube: true } };
const A = { broadcastId: 'broadcast-A', watchUrl: 'https://youtu.be/broadcast-A' };
const B = { broadcastId: 'broadcast-B', watchUrl: 'https://youtu.be/broadcast-B' };
const NONE = { broadcastId: null, watchUrl: null };
const settle = (): Promise<void> => new Promise((r) => setTimeout(r, 5));

/** Live A ran with its broadcast and was stopped. */
async function afterA(graceMs = 0): Promise<{ r: StartRig; yt: ReturnType<typeof leg> }> {
  const yt = leg();
  const r = startRig({ youtube: yt, youtubeGraceMs: graceMs });
  closers.push(r.close);
  await r.start(YT);
  await settle();
  expect(r.s.status().youtube).toMatchObject({ ...A, state: 'live', health: 'good' });
  await r.s.stop(undefined, 'user:starter');
  return { r, yt };
}

describe('the status carries the running live its own YouTube link', () => {
  it('no live: the link of the ended one is not handed out', async () => {
    const { r } = await afterA();
    expect(r.s.status()).toMatchObject({ session: null, youtube: { ...NONE, state: 'complete', health: null } });
  });

  it('live B with YouTube off: no link, no state and no health of A, also while A is kept open', async () => {
    const { r, yt } = await afterA(60_000);
    await r.start({ kuliahId: r.otherKuliahId });
    expect(yt.view).toMatchObject({ ...A, state: 'live' });
    expect(r.s.status().youtube).toMatchObject({ ...NONE, state: 'none', health: null, signedIn: true });
    expect(r.s.noticeView()).toEqual({ active: false });
  });

  it('live B with its broadcast still being made: no link, then B', async () => {
    const { r, yt } = await afterA();
    let go = (): void => undefined;
    yt.gate = new Promise<void>((res) => (go = res));
    await r.start(YT);
    expect(r.s.status().youtube).toMatchObject({ ...NONE, state: 'none', health: null });
    go();
    await settle();
    expect(r.s.status().youtube).toMatchObject({ ...B, state: 'live', health: 'good' });
  });

  it('live B whose create fails: no link, the error and its reason are shown', async () => {
    const { r, yt } = await afterA();
    yt.fail = true;
    await r.start(YT);
    await settle();
    const st = r.s.status();
    expect(st.youtube).toMatchObject({ ...NONE, state: 'error', health: null, lastError: 'quota' });
    expect(st.warnings).toContain('youtube_quota');
  });

  it('the same kuliah again inside the grace window carries on with A: there the link is A', async () => {
    const { r } = await afterA(60_000);
    const b = await r.start(YT);
    expect(r.s.status().youtube).toMatchObject({ ...A, state: 'live', health: 'good' });
    expect(r.store.get(b.session.id)?.broadcastIds).toEqual(['broadcast-A']);
  });

  it('YouTube turned on during live B: no link before, B after', async () => {
    const { r } = await afterA();
    const b = await r.start({}, 'dev-1');
    expect(r.s.status().youtube).toMatchObject(NONE);
    await r.s.startYoutube({ sessionId: b.session.id }, { deviceId: 'dev-1', admin: true });
    expect(r.s.status().youtube).toMatchObject(B);
  });

  it('what closing A left behind is not an error of live B, but a sign-in error is always shown', async () => {
    const { r, yt } = await afterA();
    yt.view = { ...yt.view, state: 'error', lastError: 'network' };
    await r.start();
    expect(r.s.status().youtube).toMatchObject({ state: 'none', lastError: null });
    for (const reason of ['reauthorise', 'client_refused', 'clock_wrong', 'live_not_enabled']) {
      yt.view = { ...yt.view, lastError: reason };
      expect(r.s.status().youtube.lastError).toBe(reason);
    }
    // the older failure stands in front of a withdrawn sign-in
    yt.view = { ...yt.view, signedIn: false, lastError: 'network', account: { state: 'signedOut', reason: 'reauthorise', lastGood: null, revokedAt: null } };
    expect(r.s.status().youtube).toMatchObject({ signedIn: false, lastError: 'reauthorise' });
  });

  it('the cloud notice hears of a new broadcast at the next monitor round, not at the heartbeat', async () => {
    const { r } = await afterA();
    const seen: unknown[] = [];
    r.s.setNoticeListener(() => seen.push(r.s.noticeView().watchUrl ?? null));
    await r.start(YT);
    await settle();
    await r.s.tick();
    expect(seen.at(-1)).toBe('https://www.youtube.com/live/broadcast-B');
  });
});

describe('the YouTube service follows the newest live only', () => {
  const box = (): BoxYoutube => {
    const b = boxYoutube();
    closers.push(() => b.close());
    return b;
  };
  /** Holds the stream insert of the next create until the test answers it. */
  const holdInsert = (b: BoxYoutube): { ok: () => void; refuse: () => void } => {
    const real = b.g.fetchImpl;
    let answer: (r: Response | null) => void = () => undefined;
    const gate = new Promise<Response | null>((r) => (answer = r));
    let used = false;
    b.g.fetchImpl = (async (i: Parameters<typeof fetch>[0], init?: RequestInit) => {
      if (!used && String(i).includes('/liveStreams') && init?.method === 'POST') {
        used = true;
        const forced = await gate;
        if (forced !== null) return forced;
      }
      return real(i, init);
    }) as typeof fetch;
    return { ok: () => answer(null), refuse: () => answer(googleJson(500, {})) };
  };

  it('a create of an ended live that answers late does not take the status from the running one', async () => {
    const b = box();
    const held = holdInsert(b);
    const svc = b.reopen({ fetchImpl: b.g.fetchImpl });
    const late = svc.createBroadcastFor({ sessionId: 'old', meta: META });
    await settle();
    const now = await svc.createBroadcastFor({ sessionId: 'new', meta: META });
    held.ok();
    await late;
    expect(svc.status()).toMatchObject({ broadcastId: now.broadcastId, watchUrl: now.watchUrl, state: 'created' });
  });

  it('a create of an ended live that fails late is not an error of the running one', async () => {
    const b = box();
    const held = holdInsert(b);
    const svc = b.reopen({ fetchImpl: b.g.fetchImpl });
    const late = svc.createBroadcastFor({ sessionId: 'old', meta: META });
    late.catch(() => undefined);
    await settle();
    const now = await svc.createBroadcastFor({ sessionId: 'new', meta: META });
    held.refuse();
    await expect(late).rejects.toBeDefined();
    expect(svc.status()).toMatchObject({ broadcastId: now.broadcastId, state: 'created', lastError: null });
  });

  it('an earlier broadcast that cannot be closed is not an error of the running one', async () => {
    const b = box();
    const a = await b.svc.createBroadcastFor({ sessionId: 'old', meta: META });
    const now = await b.svc.createBroadcastFor({ sessionId: 'new', meta: META });
    b.g.intercept = (c) => (c.path.endsWith('/transition') ? 'network' : undefined);
    await expect(b.svc.complete(a.broadcastId)).rejects.toBeDefined();
    expect(b.svc.status()).toMatchObject({ broadcastId: now.broadcastId, state: 'created', lastError: null });
    // it is still owed and closed later
    expect(b.svc.hasOpenBroadcast()).toBe(true);
  });
});
