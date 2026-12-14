// A stop asked while the live is still being made: answered at once, the live is over for everyone, and the start, when it
// lets go, leaves nothing behind (MediaMTX users, the camera pull, the passphrase, a broadcast).
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FirewallState } from '../src/live/firewall.ts';
import { startRig } from './support/liveStartRig.ts';
import type { StartRig } from './support/liveStartRig.ts';

const closers: Array<() => Promise<void>> = [];
const releases: Array<() => void> = [];
afterEach(async () => {
  for (const f of releases.splice(0)) f();
  for (const c of closers.splice(0)) await c();
  vi.restoreAllMocks();
});
const rig = (extra: Parameters<typeof startRig>[0] = {}): StartRig => {
  const r = startRig({ cleanupWaitMs: 300, ...extra });
  closers.push(r.close);
  return r;
};

const STOPPED = { status: 409, code: 'live_busy' };
/** Fails when the promise takes longer than the second a stop may take. */
const soon = async <T>(p: Promise<T>): Promise<T> => {
  let t: NodeJS.Timeout | undefined;
  const late = new Promise<never>((_, rej) => (t = setTimeout(() => rej(new Error('took longer than 1 s')), 1000)));
  try {
    return await Promise.race([p, late]);
  } finally {
    clearTimeout(t);
  }
};
const pause = (ms = 5): Promise<void> => new Promise((r) => setTimeout(r, ms));
const never = (): Promise<never> => new Promise<never>(() => undefined);
/** A start whose outcome the test reads later. */
const outcome = (p: Promise<unknown>): Promise<unknown> => p.then(() => 'started', (e: unknown) => e);

async function over(r: StartRig, id: string): Promise<void> {
  expect(r.s.current()).toBeNull();
  expect(r.s.status().session).toBeNull();
  expect(r.s.kioskLive()).toMatchObject({ live: false, kuliah: null });
  await r.s.settled();
  expect([...r.users]).toEqual([]);
  expect(r.paths.get('surau')?.srtPublishPassphrase ?? '').toBe('');
  expect(r.store.open()).toEqual([]);
  expect(r.events.filter((e) => e.kind === 'session_stop' && e.fields.session === id)).toHaveLength(1);
  expect(r.rows(id).filter((x) => x.stoppedAt !== undefined)).toHaveLength(1);
}

describe('a stop while the start is still being made', () => {
  for (const at of ['userAdd', 'pathsPatch'] as const) {
    it(`MediaMTX is slow (${at}): the stop and the starter are answered at once; what the start made goes when it lets go`, async () => {
      const r = rig();
      const h = r.hold(at);
      const started = outcome(r.start());
      await h.reached;
      const id = r.s.current()!.id;
      expect(await soon(r.s.stop(id, 'user:other', 'stopped', { background: true }))).toEqual({ stopped: true });
      expect(r.s.current()).toBeNull();
      expect(await soon(started)).toMatchObject(STOPPED);
      h.release();
      await over(r, id);
    });
  }

  it('an earlier clean-up is still running: the start is not waited for', async () => {
    const r = rig({ cleanupWaitMs: 5000 });
    await r.start();
    const h = r.hold('userRemove');
    await r.s.stop(undefined, 'user:x', 'stopped', { background: true });
    const started = outcome(r.start());
    const id = r.s.current()!.id;
    expect(await soon(r.s.stop(id, 'user:x', 'stopped', { background: true }))).toEqual({ stopped: true });
    expect(await soon(started)).toMatchObject(STOPPED);
    await h.reached;
    h.release();
    await over(r, id);
  });

  it('a microphone probe that never ends: the live still ends, and no user is ever made for it', async () => {
    let idle = never as () => Promise<void>;
    const r = rig({ audioIdle: () => idle() });
    const started = outcome(r.start());
    await pause();
    const id = r.s.current()!.id;
    await soon(r.s.stop(id, 'user:x'));
    expect(await soon(started)).toMatchObject(STOPPED);
    await over(r, id);
    idle = async () => undefined;
    expect((await soon(r.start())).session.id).not.toBe(id);
  });

  it('a firewall check that never ends: the live still ends and its users go', async () => {
    let check = never as () => Promise<FirewallState>;
    const r = rig({ firewall: { state: () => 'unknown', check: () => check() } as never });
    const started = outcome(r.start());
    await vi.waitFor(() => expect(r.users.size).toBe(1));
    await pause();
    const id = r.s.current()!.id;
    await soon(r.s.stop(id, 'user:x'));
    expect(await soon(started)).toMatchObject(STOPPED);
    await over(r, id);
    check = async () => 'ok';
    expect((await soon(r.start())).session.id).not.toBe(id);
  });

  it('a start that throws after the stop: one answer each, nothing left', async () => {
    const r = rig();
    const h = r.hold('pathsPatch');
    const started = outcome(r.start());
    await h.reached;
    const id = r.s.current()!.id;
    await soon(r.s.stop(id, 'user:x', 'stopped', { background: true }));
    h.fail();
    expect(await soon(started)).toMatchObject(STOPPED);
    await over(r, id);
  });

  it('a start that failed by itself and is cleaning up: the stop does not wait for it either', async () => {
    const r = rig();
    const patch = r.hold('pathsPatch');
    const started = outcome(r.start());
    await patch.reached;
    const id = r.s.current()!.id;
    const remove = r.hold('userRemove');
    patch.fail();
    await remove.reached;
    expect(await soon(r.s.stop(id, 'user:x', 'stopped', { background: true }))).toEqual({ stopped: true });
    expect(await soon(started)).toMatchObject(STOPPED);
    remove.release();
    await over(r, id);
  });

  it('a start that fails with no stop still answers mediamtx_down', async () => {
    const r = rig();
    const h = r.hold('pathsPatch');
    const started = outcome(r.start());
    await h.reached;
    h.fail();
    expect(await soon(started)).toMatchObject({ status: 503, code: 'mediamtx_down' });
    expect(r.s.current()).toBeNull();
    expect([...r.users]).toEqual([]);
  });

  it('a start that never settles does not block the next live for ever, and its late work is undone without touching that live', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const r = rig();
    const h = r.hold('userAdd');
    const started = outcome(r.start());
    await h.reached;
    const first = r.s.current()!.id;
    await soon(r.s.stop(first, 'user:x', 'stopped', { background: true }));
    expect(await soon(started)).toMatchObject(STOPPED);
    const next = await r.start({}, 'dev-2');
    await r.s.settled();
    const pass = r.paths.get('surau')?.srtPublishPassphrase;
    expect(pass).not.toBe('');
    // the hung call lands after all
    h.release();
    await pause(30);
    await r.s.settled();
    expect([...r.users]).toEqual([`pub-${next.session.id}`]);
    expect(r.paths.get('surau')?.srtPublishPassphrase).toBe(pass);
    expect(r.s.current()?.id).toBe(next.session.id);
  });

  it('a new start waits for the clean-up of the stopped one', async () => {
    const r = rig({ cleanupWaitMs: 5000 });
    const h = r.hold('userAdd');
    const started = outcome(r.start());
    await h.reached;
    await soon(r.s.stop(undefined, 'user:x', 'stopped', { background: true }));
    await started;
    let up = false;
    const next = r.start({}, 'dev-2').then((x) => ((up = true), x));
    await pause(50);
    expect(up).toBe(false);
    h.release();
    const b = await soon(next);
    expect([...r.users]).toEqual([`pub-${b.session.id}`]);
  });

  it('two stops: the first ends the live, the second finds none; a wrong id ends nothing', async () => {
    const r = rig();
    const h = r.hold('userAdd');
    const started = outcome(r.start());
    await h.reached;
    const id = r.s.current()!.id;
    expect(await soon(r.s.stop('another-live', 'user:x'))).toEqual({ stopped: false });
    expect(r.s.current()?.id).toBe(id);
    const both = [r.s.stop(id, 'user:x', 'stopped', { background: true }), r.s.stop(id, 'user:y', 'stopped', { background: true })];
    expect(await soon(Promise.all(both))).toEqual([{ stopped: true }, { stopped: false }]);
    h.release();
    await started;
    await over(r, id);
  });

  it('the same device asking again while its start is stopped is answered too, never with the ended live', async () => {
    const r = rig();
    const h = r.hold('userAdd');
    const started = outcome(r.start());
    const again = outcome(r.start());
    await h.reached;
    const id = r.s.current()!.id;
    await soon(r.s.stop(id, 'user:x', 'stopped', { background: true }));
    expect(await soon(started)).toMatchObject(STOPPED);
    expect(await soon(again)).toMatchObject(STOPPED);
    h.release();
    await over(r, id);
  });

  it('the Box closes during a start: bounded, and nothing of the live is left', async () => {
    const r = rig();
    const h = r.hold('userAdd');
    const started = outcome(r.start());
    await h.reached;
    const id = r.s.current()!.id;
    const down = r.s.shutdown();
    expect(await soon(started)).toMatchObject(STOPPED);
    h.release();
    await soon(down);
    await over(r, id);
    expect(r.rows(id).at(-1)).toMatchObject({ reason: 'shutdown', stoppedByDevice: null, byStarter: false });
  });

  it('no broadcast is made for a live stopped while it was being made, and one kept for a restart stays kept', async () => {
    const made: string[] = [];
    const completed: string[] = [];
    const youtube = {
      signedIn: () => true,
      createBroadcastFor: async () => {
        made.push('bc');
        return { broadcastId: `bc${made.length}`, watchUrl: `https://youtu.be/bc${made.length}`, key: 'abcd-efgh-ijkl-mnop-qrst' };
      },
      complete: async (id: string) => void completed.push(id),
      status: () => ({ signedIn: true, channelTitle: null, broadcastId: null, state: 'none' as const, health: null, watchUrl: null, lastError: null }),
    };
    const r = rig({ youtube, youtubeGraceMs: 60_000 });
    const yt = { outputs: { kiosk: true, youtube: true } };
    await r.start(yt);
    await pause();
    await r.s.stop(undefined, 'user:x');
    expect(r.s.lingeringBroadcast()).toBe('bc1');
    const h = r.hold('userAdd');
    const started = outcome(r.start(yt));
    await h.reached;
    const id = r.s.current()!.id;
    await soon(r.s.stop(id, 'user:x', 'stopped', { background: true }));
    h.release();
    await started;
    await over(r, id);
    expect(made).toHaveLength(1);
    expect(completed).toEqual([]);
    expect(r.s.lingeringBroadcast()).toBe('bc1');
  });

  it('a media server that came back during the live is not given the users again after the stop', async () => {
    const r = rig();
    const a = await r.start();
    const h = r.hold('userAdd');
    r.respawn();
    await h.reached;
    const stop = r.s.stop(a.session.id, 'user:x');
    h.release();
    await stop;
    await pause(20);
    expect(r.paths.get('surau')?.srtPublishPassphrase).toBe('');
  });
});

describe('the record of a stop says which device stopped it', () => {
  it('the starter, another device, and the Box itself', async () => {
    const r = rig();
    const cases = [
      { by: 'dev-1', device: 'dev-1', starter: true },
      { by: 'dev-9', device: 'dev-9', starter: false },
      { by: undefined, device: null, starter: false },
    ];
    for (const c of cases) {
      const id = (await r.start()).session.id;
      await r.s.stop(id, 'user:x', 'stopped', c.by === undefined ? {} : { deviceId: c.by });
      expect(r.rows(id).at(-1)).toMatchObject({ reason: 'stopped', stoppedByDevice: c.device, byStarter: c.starter });
      expect(r.events.filter((e) => e.kind === 'session_stop').at(-1)!.fields).toMatchObject({ session: id, stoppedByDevice: c.device, byStarter: c.starter, whileStarting: false });
      // the first row still names the device that ran the live
      expect(r.rows(id)[0]).toMatchObject({ deviceId: 'dev-1' });
    }
  });
});
