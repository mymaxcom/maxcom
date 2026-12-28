// The real visibility of a running YouTube live: what a person changes on YouTube during the live is read from there,
// used and told at once; a failed, slow or unknown answer changes nothing.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { LiveStatus } from '@surau/core';
import type { LiveSessionsDeps, YoutubeLeg } from '../src/live/sessions.ts';
import { withBroadcastLog } from '../src/live/youtube/boxLeg.ts';
import { putFeature } from '../src/settingsStore.ts';
import { loginAs } from './authHelpers.ts';
import { startBody, startLiveHarness } from './support/liveHarness.ts';
import type { LiveHarness } from './support/liveHarness.ts';

const LAN = '10.168.1.40';
const VID = 'dQw4w9WgXcQ';
const EVERY = 25;
type Answer = { privacyStatus: string | null } | null;

const harnesses: LiveHarness[] = [];
afterEach(async () => {
  vi.restoreAllMocks();
  for (const h of harnesses.splice(0)) await h.close();
});

interface FakeLeg extends YoutubeLeg {
  signed: boolean;
  made: number;
  asked: string[];
  completed: string[];
  answer: () => Promise<Answer>;
}

function fakeLeg(): FakeLeg {
  const leg: FakeLeg = {
    signed: true,
    made: 0,
    asked: [],
    completed: [],
    answer: async () => null,
    signedIn: () => leg.signed,
    createBroadcastFor: async () => {
      leg.made++;
      return { broadcastId: VID, watchUrl: `https://youtu.be/${VID}`, key: 'abcd-efgh-ijkl-mnop-qrst' };
    },
    complete: async (id) => void leg.completed.push(id),
    status: (): LiveStatus['youtube'] => ({ signedIn: leg.signed, channelTitle: 'Surau', broadcastId: null, state: 'none', health: null, watchUrl: null, lastError: null }),
    videoStatus: (id) => {
      leg.asked.push(id);
      return leg.answer();
    },
  };
  return leg;
}

const says = (privacyStatus: string | null) => async (): Promise<Answer> => ({ privacyStatus });
const tick = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function rig(privacy: 'private' | 'unlisted' | 'public', o: { graceMs?: number; leg?: FakeLeg; readMs?: LiveSessionsDeps['privacyReadMs'] } = {}) {
  const yt = o.leg ?? fakeLeg();
  const h = await startLiveHarness({
    live: { monitorMs: 3_600_000, youtube: yt, privacyReadMs: o.readMs ?? { firstMs: EVERY, everyMs: EVERY }, youtubeGraceMs: o.graceMs ?? 0 },
  });
  harnesses.push(h);
  putFeature(h.app.surau.db, 'liveYoutube', { enabled: true, privacy }, 'test', undefined, 'sdm');
  const user = await loginAs(h.app, 'live');
  const sessions = h.app.liveSessions!;
  const post = (url: string, payload: object) => h.app.inject({ method: 'POST', url, headers: user.headers, payload, remoteAddress: LAN });
  const start = async (over: Record<string, unknown> = {}) => {
    const res = await post('/api/live/start', startBody(h, { outputs: { kiosk: true, youtube: true }, youtubeVia: 'device', ...over }));
    expect(res.statusCode).toBe(200);
    return res;
  };
  const up = () => vi.waitFor(() => expect(sessions.noticeView().active).toBe(true));
  const reads = async (n: number) => {
    const from = yt.asked.length;
    await vi.waitFor(() => expect(yt.asked.length).toBeGreaterThanOrEqual(from + n), { timeout: 5000 });
  };
  const stop = async () => {
    expect((await post('/api/live/stop', {})).statusCode).toBe(200);
    await sessions.settled();
  };
  return { h, yt, sessions, post, start, stop, up, reads };
}

const events = (h: LiveHarness): string[] => {
  try {
    return readFileSync(join(h.dataDir, 'live', 'live.log'), 'utf8').split('\n').filter((l) => l.includes('youtube_privacy'));
  } catch {
    return [];
  }
};

describe('the real visibility of a running live', () => {
  it('a reused broadcast whose visibility cannot be read is recorded once, without ids', async () => {
    const r = await rig('public', { graceMs: 60_000, readMs: { firstMs: EVERY, everyMs: EVERY, againMs: EVERY } });
    r.yt.answer = says('public');
    await r.start();
    await r.up();
    await r.stop();
    r.yt.answer = says(null);
    await r.start();
    await r.reads(8);
    const found = events(r.h).filter((l) => l.includes('youtube_privacy_unknown'));
    expect(found).toHaveLength(1);
    expect(found[0]).not.toContain(VID);
    expect(r.sessions.noticePrivacy()).toBeNull();
  });

  it('Private made Public on YouTube, and back: the new value is used, the listener is told, the open apps get a new number', async () => {
    const r = await rig('private');
    r.yt.answer = says('private');
    await r.start();
    await r.up();
    await r.reads(2);
    expect(r.sessions.noticePrivacy()).toBe('private');
    expect(r.sessions.noticeRev()).toBeUndefined();
    const told: Array<string | null> = [];
    r.sessions.setNoticeListener(() => told.push(r.sessions.noticePrivacy()));

    r.yt.answer = says('public');
    await vi.waitFor(() => expect(told).toEqual(['public']));
    expect(r.sessions.noticeView()).toMatchObject({ private: false });
    const rev = r.sessions.noticeRev()!;
    expect(r.sessions.kioskLive()).toMatchObject({ noticeRev: rev });

    r.yt.answer = says('private');
    await vi.waitFor(() => expect(told).toEqual(['public', 'private']));
    expect(r.sessions.noticeView()).toMatchObject({ private: true, unlisted: false });
    expect(r.sessions.noticeRev()!).toBeGreaterThan(rev);

    r.yt.answer = says('unlisted');
    await vi.waitFor(() => expect(told).toEqual(['public', 'private', 'unlisted']));
    expect(r.sessions.noticeView()).toMatchObject({ private: false, unlisted: true });

    // the same answer again tells nobody and logs nothing
    await r.reads(3);
    expect(told).toHaveLength(3);
    expect(events(r.h)).toHaveLength(3);
    expect(new Set(r.yt.asked)).toEqual(new Set([VID]));
  });

  it('an unknown, missing or failed answer keeps the last known value', async () => {
    const r = await rig('private');
    await r.start();
    await r.up();
    const answers: Array<() => Promise<Answer>> = [async () => null, says(null), says('PUBLIC'), says(''), async () => Promise.reject(new Error('no network'))];
    for (const a of answers) {
      r.yt.answer = a;
      await r.reads(2);
      expect(r.sessions.noticePrivacy()).toBe('private');
    }
    // it goes on reading after the failures
    r.yt.answer = says('public');
    await vi.waitFor(() => expect(r.sessions.noticePrivacy()).toBe('public'));
  });

  it('signed out nothing is asked; a leg that cannot read leaves everything as it was', async () => {
    const r = await rig('private');
    r.yt.answer = says('public');
    await r.start();
    await r.up();
    r.yt.signed = false;
    await tick(EVERY * 2);
    const n = r.yt.asked.length;
    await tick(EVERY * 4);
    expect(r.yt.asked).toHaveLength(n);

    const plain = fakeLeg();
    delete plain.videoStatus;
    const p = await rig('private', { leg: plain });
    await p.start();
    await p.up();
    await tick(EVERY * 4);
    expect(p.sessions.noticePrivacy()).toBe('private');
  });

  it('a live with no YouTube is never asked about, and turning YouTube on later starts the reading', async () => {
    const r = await rig('private');
    const id = (await r.start({ outputs: { kiosk: true, youtube: false } })).json().session.id as string;
    await tick(EVERY * 4);
    expect(r.yt.asked).toHaveLength(0);
    r.yt.answer = says('public');
    expect((await r.post('/api/live/youtube/start', { sessionId: id })).statusCode).toBe(200);
    await vi.waitFor(() => expect(r.sessions.noticePrivacy()).toBe('public'));
  });

  it('a read that hangs holds up neither the start nor the stop, and its late answer is not used', async () => {
    const r = await rig('private');
    let release: (a: Answer) => void = () => undefined;
    r.yt.answer = () => new Promise<Answer>((resolve) => (release = resolve));
    await r.start();
    await r.up();
    await r.reads(1);
    await r.stop();
    let told = 0;
    r.sessions.setNoticeListener(() => told++);
    release({ privacyStatus: 'public' });
    // the reading ended with the live
    await tick(EVERY * 4);
    expect(r.yt.asked).toHaveLength(1);
    expect(told).toBe(0);
    expect(r.sessions.noticePrivacy()).toBeNull();
  });
});

describe('a read that never answers', () => {
  it('is given up at the limit; the reading goes on and its late answer is not used', async () => {
    const r = await rig('private', { readMs: { firstMs: EVERY, everyMs: EVERY, limitMs: 100 } });
    let late: (a: Answer) => void = () => undefined;
    r.yt.answer = () => new Promise<Answer>((resolve) => (late = resolve));
    await r.start();
    await r.up();
    await r.reads(1);
    const hung = late;
    r.yt.answer = says('unlisted');
    await vi.waitFor(() => expect(r.sessions.noticePrivacy()).toBe('unlisted'), { timeout: 5000 });
    hung({ privacyStatus: 'public' });
    await r.reads(2);
    expect(r.sessions.noticePrivacy()).toBe('unlisted');
    expect(events(r.h)).toHaveLength(1);
  });
});

describe('a broadcast held open for a restart', () => {
  const HOUR = 3_600_000;
  /** A live that ended, its broadcast held open and its visibility read once more. */
  const held = async (readMs: LiveSessionsDeps['privacyReadMs']) => {
    const r = await rig('private', { graceMs: 60_000, readMs });
    r.yt.answer = says('private');
    await r.start();
    await r.up();
    await r.stop();
    await vi.waitFor(() => expect(r.yt.asked).toHaveLength(1));
    await tick(5);
    return r;
  };

  it('carried on with: its visibility is not known, and not told, until YouTube has answered', async () => {
    const r = await held({ firstMs: HOUR, everyMs: HOUR, againMs: HOUR });
    let release: (a: Answer) => void = () => undefined;
    r.yt.answer = () => new Promise<Answer>((resolve) => (release = resolve));
    const told: Array<string | null> = [];
    r.sessions.setNoticeListener(() => told.push(r.sessions.noticePrivacy()));
    await r.start();
    expect(r.yt.made).toBe(1);
    expect(r.sessions.noticePrivacy()).toBeNull();
    // the phone's notice is there, without a word on the visibility
    expect(r.sessions.noticeView()).toMatchObject({ active: true, videoId: VID });
    expect(r.sessions.noticeView()).not.toHaveProperty('private');
    await vi.waitFor(() => expect(r.yt.asked).toHaveLength(2));
    // made Public while no live ran
    release({ privacyStatus: 'public' });
    await vi.waitFor(() => expect(r.sessions.noticePrivacy()).toBe('public'));
    expect(r.sessions.noticeView()).toMatchObject({ private: false });
    expect(r.sessions.noticeRev()).toBeGreaterThan(0);
    expect(new Set(told)).toEqual(new Set([null, 'public']));
  });

  it('a first read that gives nothing is made again soon, a few times, then at the usual pace', async () => {
    const r = await held({ firstMs: HOUR, everyMs: HOUR, againMs: EVERY });
    r.yt.answer = async () => null;
    await r.start();
    await vi.waitFor(() => expect(r.yt.asked).toHaveLength(6));
    await tick(EVERY * 6);
    expect(r.yt.asked).toHaveLength(6); // the look at the end, the read at once and four more
    expect(r.sessions.noticePrivacy()).toBeNull();
  });

  it('still not known when that live ends too: the next one makes its own broadcast', async () => {
    const r = await held({ firstMs: HOUR, everyMs: HOUR, againMs: HOUR });
    r.yt.answer = async () => null;
    await r.start();
    await r.stop();
    await r.start();
    await r.up();
    expect(r.yt.made).toBe(2);
    expect(r.yt.completed).toEqual([VID]);
  });

  it('started Private, made Public during the live: a new Private live makes its own broadcast', async () => {
    const r = await rig('private', { graceMs: 60_000 });
    r.yt.answer = says('public');
    await r.start();
    await r.up();
    await vi.waitFor(() => expect(r.sessions.noticePrivacy()).toBe('public'));
    await r.stop();
    await r.start();
    await r.up();
    expect(r.yt.made).toBe(2);
    expect(r.yt.completed).toEqual([VID]);
  });

  it('made Public after the last read of the live: the look at its end still sees it', async () => {
    const r = await rig('private', { graceMs: 60_000, readMs: { firstMs: 3_600_000, everyMs: 3_600_000 } });
    r.yt.answer = says('public');
    await r.start();
    await r.up();
    await r.stop();
    await vi.waitFor(() => expect(r.yt.asked).toHaveLength(1));
    await tick(5);
    await r.start();
    await r.up();
    expect(r.yt.made).toBe(2);
  });

  it('not changed: the same kuliah carries on with the same broadcast, read at once', async () => {
    const r = await rig('private', { graceMs: 60_000, readMs: { firstMs: 3_600_000, everyMs: 3_600_000 } });
    r.yt.answer = says('private');
    await r.start();
    await r.up();
    await r.stop();
    await vi.waitFor(() => expect(r.yt.asked).toHaveLength(1));
    await r.start();
    expect(r.yt.made).toBe(1);
    await vi.waitFor(() => expect(r.yt.asked).toHaveLength(2));
    await vi.waitFor(() => expect(r.sessions.noticePrivacy()).toBe('private'));
  });
});

describe('the box leg with the change log', () => {
  it('passes the read on, and has none when the leg has none', async () => {
    const r = await rig('private');
    r.yt.answer = says('unlisted');
    expect(await withBroadcastLog(r.yt, r.h.app.surau.db).videoStatus!(VID)).toEqual({ privacyStatus: 'unlisted' });
    delete r.yt.videoStatus;
    expect(withBroadcastLog(r.yt, r.h.app.surau.db).videoStatus).toBeUndefined();
  });
});
