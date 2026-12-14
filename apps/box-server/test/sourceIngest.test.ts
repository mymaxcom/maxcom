import { mkdirSync, mkdtempSync, renameSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import http from 'node:http';
import { MediamtxApi, mediamtxPasswordHash } from '../src/live/mediamtx.ts';
import type { MediamtxPermission } from '../src/live/mediamtx.ts';
import { RTMP_PORT, SLOT_PATH, SLOT_USER, SourceIngest } from '../src/live/sourceIngest.ts';
import type { IngestApi } from '../src/live/sourceIngest.ts';
import { SourceStore } from '../src/live/sourceStore.ts';

/* ---------------------------------------------------------------- a fake MediaMTX API */

interface FakeUser {
  user: string;
  pass: string;
  permissions: MediamtxPermission[];
  ips?: string[];
}

class FakeApi implements IngestApi {
  users = new Map<string, FakeUser>([['box', { user: 'box', pass: 'sha256:boxhash', permissions: [{ action: 'api' }] }]]);
  paths = new Map<string, Record<string, unknown>>();
  global: { rtmp: boolean; rtmpAddress: string } = { rtmp: false, rtmpAddress: ':1935' };
  /** Connections on paths: the RTMP and SRT sessions MediaMTX would list. */
  conns: Array<{ type: 'rtmpConn' | 'srtConn'; id: string; path: string }> = [];
  ready = new Set<string>();
  /** Every call as text, for the order checks and the secret scans. */
  calls: string[] = [];
  /** Plain arguments of every call, to look for secrets. */
  args: string[] = [];
  failWhen: ((call: string) => boolean) | null = null;
  delayMs = 0;
  active = 0;
  maxActive = 0;
  kicked: string[] = [];

  private async enter(call: string, argText: string): Promise<void> {
    this.calls.push(call);
    this.args.push(argText);
    this.active += 1;
    this.maxActive = Math.max(this.maxActive, this.active);
    try {
      if (this.delayMs > 0) await new Promise((r) => setTimeout(r, this.delayMs));
      if (this.failWhen?.(call)) throw new Error('mediamtx api: PATCH failed with status 500');
    } finally {
      this.active -= 1;
    }
  }

  /** What a MediaMTX restart does: every dynamic change is gone, connections drop. */
  restart(): void {
    this.users = new Map([['box', this.users.get('box') as FakeUser]]);
    this.paths = new Map();
    this.global = { rtmp: false, rtmpAddress: ':1935' };
    this.conns = [];
    this.ready.clear();
  }

  async authUserAdd(u: { user: string; pass: string; permissions: MediamtxPermission[]; ips?: string[] }): Promise<void> {
    await this.enter(`add ${u.user}`, JSON.stringify(u));
    this.users.set(u.user, { user: u.user, pass: u.pass, permissions: u.permissions, ...(u.ips !== undefined ? { ips: u.ips } : {}) });
  }

  async authUserRemove(user: string): Promise<void> {
    await this.enter(`remove ${user}`, user);
    this.users.delete(user);
  }

  async pathsPatch(name: string, patch: Record<string, unknown>): Promise<void> {
    await this.enter(`path ${name}`, JSON.stringify(patch));
    this.paths.set(name, { ...(this.paths.get(name) ?? {}), ...patch });
  }

  async globalPatch(patch: Record<string, unknown>): Promise<void> {
    await this.enter(`global ${JSON.stringify(patch)}`, JSON.stringify(patch));
    if (typeof patch.rtmp === 'boolean') this.global.rtmp = patch.rtmp;
    if (typeof patch.rtmpAddress === 'string') this.global.rtmpAddress = patch.rtmpAddress;
  }

  async globalGet(): Promise<Record<string, unknown>> {
    await this.enter('get global', '');
    // like MediaMTX v1.21: a stored password is not given back
    return { ...this.global, authInternalUsers: [...this.users.values()].map((u) => ({ ...u, pass: '<redacted>' })) };
  }

  async connsOf(path: string): Promise<Array<{ type: 'rtmpConn' | 'srtConn'; id: string }>> {
    await this.enter(`conns ${path}`, path);
    return this.conns.filter((c) => c.path === path).map((c) => ({ type: c.type, id: c.id }));
  }

  async kickPublisher(source: { type: string; id: string }): Promise<void> {
    await this.enter(`kick ${source.type}/${source.id}`, JSON.stringify(source));
    this.kicked.push(`${source.type}/${source.id}`);
    this.conns = this.conns.filter((c) => !(c.type === source.type && c.id === source.id));
  }

  async pathGet(name: string): Promise<{ ready: boolean; source: null; readers: number; bytesReceived: number; tracks: string[] }> {
    await this.enter(`get ${name}`, name);
    return { ready: this.ready.has(name), source: null, readers: 0, bytesReceived: 0, tracks: [] };
  }

  srcUsers(): string[] {
    return [...this.users.keys()].filter((k) => k !== 'box').sort();
  }
}

/* ---------------------------------------------------------------- the rig */

const LAN = '10.168.1.20';
let dir = '';
let rigs: SourceIngest[] = [];

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'sourceingest-'));
});
afterEach(() => {
  for (const r of rigs.splice(0)) r.close();
  rmSync(dir, { recursive: true, force: true });
});

interface Rig {
  ingest: SourceIngest;
  api: FakeApi;
  store: SourceStore;
  logs: string[];
  state: { live: boolean; api: FakeApi | null; lan: string; now: number };
  redacted: string[];
}

function rig(o: { lan?: string; retryMs?: number; watchMs?: number; owedPollMs?: number } = {}): Rig {
  const api = new FakeApi();
  const store = new SourceStore(dir, { boxIps: [LAN] });
  const logs: string[] = [];
  const redacted: string[] = [];
  const state = { live: false, api: api as FakeApi | null, lan: o.lan ?? LAN, now: 1_000_000 };
  const ingest = new SourceIngest({
    api: () => state.api,
    store,
    lanHost: () => state.lan,
    liveOpen: () => state.live,
    log: (l) => logs.push(l),
    redact: (v) => redacted.push(...v),
    now: () => state.now,
    retryMs: o.retryMs ?? 10,
    watchMs: o.watchMs ?? 20,
    owedPollMs: o.owedPollMs ?? 20,
  });
  rigs.push(ingest);
  return { ingest, api, store, logs, state, redacted };
}

const laptop = (name = 'Komputer riba'): { name: string; kind: 'laptop'; type: 'rtmp' } => ({ name, kind: 'laptop', type: 'rtmp' });
const srtCam = (name = 'Kamera SRT'): { name: string; kind: 'pushCamera'; type: 'srt' } => ({ name, kind: 'pushCamera', type: 'srt' });

async function until(cond: () => boolean, ms = 3000): Promise<void> {
  const end = Date.now() + ms;
  while (!cond()) {
    if (Date.now() > end) throw new Error('timeout waiting for condition');
    await new Promise((r) => setTimeout(r, 5));
  }
}

/* ---------------------------------------------------------------- tests */

describe('slots and users', () => {
  it('a saved rtmp source adds user src<n> with publish on its path only, password hashed', async () => {
    const r = rig();
    const s = r.store.create(laptop());
    await r.ingest.reconcile();
    expect(r.api.srcUsers()).toEqual([SLOT_USER(s.slot as number)]);
    const u = r.api.users.get('src1') as FakeUser;
    expect(u.permissions).toEqual([{ action: 'publish', path: 'surau-src-1' }]);
    expect(u.pass).toBe(mediamtxPasswordHash(s.key as string));
    expect(u.pass).not.toContain(s.key as string);
    expect(SLOT_PATH(3)).toBe('surau-src-3');
    expect(SLOT_USER(3)).toBe('src3');
    expect(RTMP_PORT).toBe(1935);
  });

  it('no user exists for a free slot, and a deleted or switched off source loses its user', async () => {
    const r = rig();
    const a = r.store.create(laptop('A'));
    const b = r.store.create(srtCam('B'));
    const c = r.store.create(laptop('C'));
    await r.ingest.reconcile();
    expect(r.api.srcUsers()).toEqual(['src1', 'src2', 'src3']);
    r.store.remove(a.id);
    r.store.update(c.id, { enabled: false });
    await r.ingest.reconcile();
    expect(r.api.srcUsers()).toEqual(['src2']);
    for (const n of [1, 3, 4, 5, 6, 7, 8]) expect(r.api.users.has(`src${n}`)).toBe(false);
    expect(b.slot).toBe(2);
  });

  it('a pull source gets no user, and every user permission is one publish on its own slot path', async () => {
    const r = rig();
    r.store.create({ name: 'Kamera IP', kind: 'ipCamera', type: 'rtsp', url: 'rtsp://10.168.1.50/live' });
    r.store.create(laptop('A'));
    r.store.create(srtCam('B'));
    await r.ingest.reconcile();
    expect(r.api.srcUsers()).toEqual(['src1', 'src2']);
    for (const n of [1, 2]) {
      const u = r.api.users.get(`src${n}`) as FakeUser;
      expect(u.permissions).toEqual([{ action: 'publish', path: `surau-src-${n}` }]);
      expect(u.ips).toBeUndefined();
    }
  });

  it('removes a stray inbound user no saved source owns, and leaves the box and session users alone', async () => {
    const r = rig();
    r.api.users.set('src5', { user: 'src5', pass: 'sha256:old', permissions: [{ action: 'publish', path: 'surau-src-5' }] });
    r.api.users.set('src42', { user: 'src42', pass: 'sha256:old', permissions: [{ action: 'publish', path: 'surau' }] });
    r.api.users.set('pub-9', { user: 'pub-9', pass: 'x', permissions: [{ action: 'publish', path: 'surau' }] });
    await r.ingest.reconcile();
    expect([...r.api.users.keys()].sort()).toEqual(['box', 'pub-9']);
  });

  it('keeps a user that already matches without writing it again', async () => {
    const r = rig();
    r.store.create(laptop());
    await r.ingest.reconcile();
    const before = r.api.calls.filter((c) => c === 'add src1').length;
    await r.ingest.reconcile();
    expect(r.api.calls.filter((c) => c === 'add src1').length).toBe(before);
  });
});

describe('passphrases', () => {
  it('an srt push source sets the slot passphrase and never turns rtmp on', async () => {
    const r = rig();
    const s = r.store.create(srtCam());
    await r.ingest.reconcile();
    expect(r.api.paths.get('surau-src-1')?.srtPublishPassphrase).toBe(s.passphrase);
    expect(r.api.global.rtmp).toBe(false);
    expect(r.api.calls.some((c) => c.startsWith('global'))).toBe(false);
  });

  it('an rtmp slot gets a private passphrase nobody is given, so an srt publish to it fails; a free slot has none', async () => {
    const r = rig();
    const s = r.store.create(laptop());
    await r.ingest.reconcile();
    const blocker = r.api.paths.get('surau-src-1')?.srtPublishPassphrase as string;
    expect(blocker.length).toBeGreaterThanOrEqual(10);
    expect(blocker).not.toBe(s.key);
    expect(r.ingest.ingestOf(s.id)).not.toBeNull();
    expect(JSON.stringify(r.ingest.ingestOf(s.id))).not.toContain(blocker);
    expect(r.api.paths.get('surau-src-2')?.srtPublishPassphrase ?? '').toBe('');
  });

  it('a removed srt source gives its slot back with an empty passphrase', async () => {
    const r = rig();
    const s = r.store.create(srtCam());
    await r.ingest.reconcile();
    r.store.remove(s.id);
    await r.ingest.reconcile();
    expect(r.api.paths.get('surau-src-1')?.srtPublishPassphrase).toBe('');
  });

  it('sets the passphrase before the user, so the user never exists on an open slot', async () => {
    const r = rig();
    r.store.create(srtCam());
    await r.ingest.reconcile();
    expect(r.api.calls.indexOf('path surau-src-1')).toBeGreaterThanOrEqual(0);
    expect(r.api.calls.indexOf('path surau-src-1')).toBeLessThan(r.api.calls.indexOf('add src1'));
  });
});

describe('the RTMP listener', () => {
  it('is on with one offered rtmp source, on the surau address, and off after the last is removed or switched off', async () => {
    const r = rig();
    const a = r.store.create(laptop('A'));
    const b = r.store.create(laptop('B'));
    await r.ingest.reconcile();
    expect(r.api.global).toEqual({ rtmp: true, rtmpAddress: `${LAN}:1935` });
    r.store.remove(a.id);
    await r.ingest.reconcile();
    expect(r.api.global.rtmp).toBe(true);
    r.store.update(b.id, { enabled: false });
    await r.ingest.reconcile();
    expect(r.api.global.rtmp).toBe(false);
  });

  it('comes on after the users are in place, not before', async () => {
    const r = rig();
    r.store.create(laptop());
    await r.ingest.reconcile();
    const on = r.api.calls.findIndex((c) => c.startsWith('global') && c.includes('"rtmp":true'));
    expect(on).toBeGreaterThan(r.api.calls.indexOf('add src1'));
  });

  it('stays off when the box has no single surau address, and never opens a wildcard address', async () => {
    for (const lan of ['', '0.0.0.0', '[::]', '127.0.0.1', 'box.local', "1.2.3.4:80", '10.168.1.20, 10.0.0.5']) {
      const r = rig({ lan });
      r.store.create(laptop());
      await r.ingest.reconcile();
      expect(r.api.global.rtmp, lan).toBe(false);
      expect(r.api.calls.some((c) => c.startsWith('global')), lan).toBe(false);
      expect(r.ingest.ingestOf(r.store.list()[0]!.id), lan).toBeNull();
      r.ingest.close();
      rmSync(dir, { recursive: true, force: true });
      dir = mkdtempSync(join(tmpdir(), 'sourceingest-'));
    }
  });

  it('turns an open listener off at once when it is not on the surau address (even in a live)', async () => {
    const r = rig();
    r.store.create(laptop());
    r.api.global = { rtmp: true, rtmpAddress: ':1935' };
    r.state.live = true;
    await r.ingest.reconcile();
    // off first (never left on a wildcard), then back on the right address once the live allows it
    const patches = r.api.calls.filter((c) => c.startsWith('global'));
    expect(patches[0]).toContain('"rtmp":false');
    expect(r.api.global.rtmpAddress === ':1935' && r.api.global.rtmp).toBe(false);
  });

  it('accepts an IPv6 surau address in brackets', async () => {
    const r = rig({ lan: '[fd00::5]' });
    r.store.create(laptop());
    await r.ingest.reconcile();
    expect(r.api.global).toEqual({ rtmp: true, rtmpAddress: '[fd00::5]:1935' });
  });

  it('changes the listener only while no live is open, remembers the change, and applies it by itself when the live ends', async () => {
    const r = rig();
    r.state.live = true;
    r.store.create(laptop('A'));
    await r.ingest.reconcile();
    // the user is ready, the listener waits
    expect(r.api.srcUsers()).toEqual(['src1']);
    expect(r.api.global.rtmp).toBe(false);
    expect(r.api.calls.some((c) => c.startsWith('global') && c.includes('"rtmp"'))).toBe(false);
    expect(r.ingest.listenerChangeOwed()).toBe(true);
    // the live ends: nothing calls reconcile, the owed change is applied
    r.state.live = false;
    await until(() => r.api.global.rtmp);
    expect(r.api.global).toEqual({ rtmp: true, rtmpAddress: `${LAN}:1935` });
    expect(r.ingest.listenerChangeOwed()).toBe(false);
  });

  it('keeps the listener on in a live when the last rtmp source goes, and turns it off when the live ends', async () => {
    const r = rig();
    const s = r.store.create(laptop());
    await r.ingest.reconcile();
    r.state.live = true;
    r.store.update(s.id, { enabled: false });
    await r.ingest.reconcile();
    expect(r.api.global.rtmp).toBe(true);
    expect(r.api.srcUsers()).toEqual([]);
    expect(r.ingest.listenerChangeOwed()).toBe(true);
    r.state.live = false;
    await r.ingest.reconcile();
    expect(r.api.global.rtmp).toBe(false);
    expect(r.ingest.listenerChangeOwed()).toBe(false);
  });

  it('a MediaMTX restart inside a live puts the listener back at once (the picture is gone anyway)', async () => {
    const r = rig();
    r.store.create(laptop());
    await r.ingest.reconcile();
    r.state.live = true;
    r.api.restart();
    await r.ingest.reconcile();
    expect(r.api.global).toEqual({ rtmp: true, rtmpAddress: `${LAN}:1935` });
    expect(r.api.srcUsers()).toEqual(['src1']);
  });
});

describe('MediaMTX restart', () => {
  it('reconcile after a MediaMTX restart puts back users, passphrases and the listener', async () => {
    const r = rig();
    const a = r.store.create(laptop('A'));
    const b = r.store.create(srtCam('B'));
    await r.ingest.reconcile();
    const hashA = (r.api.users.get('src1') as FakeUser).pass;
    r.api.restart();
    expect(r.api.srcUsers()).toEqual([]);
    await r.ingest.reconcile();
    expect(r.api.srcUsers()).toEqual(['src1', 'src2']);
    expect((r.api.users.get('src1') as FakeUser).pass).toBe(hashA);
    expect(r.api.paths.get('surau-src-2')?.srtPublishPassphrase).toBe(b.passphrase);
    expect(r.api.paths.get('surau-src-1')?.srtPublishPassphrase).toBeTruthy();
    expect(r.api.global).toEqual({ rtmp: true, rtmpAddress: `${LAN}:1935` });
    expect(a.slot).toBe(1);
  });

  it('does nothing and does not fail while there is no MediaMTX API, then restores when it comes', async () => {
    const r = rig();
    r.store.create(laptop());
    r.state.api = null;
    await r.ingest.reconcile();
    expect(r.api.calls).toEqual([]);
    r.state.api = r.api;
    await r.ingest.reconcile();
    expect(r.api.srcUsers()).toEqual(['src1']);
  });
});

describe('rotation, removal and the running connection', () => {
  it('rotated() replaces the user and kicks the slot connection, after the new key is in place', async () => {
    const r = rig();
    const s = r.store.create(laptop());
    await r.ingest.reconcile();
    const oldHash = (r.api.users.get('src1') as FakeUser).pass;
    r.api.conns = [
      { type: 'rtmpConn', id: 'c-1', path: 'surau-src-1' },
      { type: 'rtmpConn', id: 'c-9', path: 'surau-src-2' },
    ];
    const next = r.store.rotateKey(s.id);
    r.api.calls.length = 0;
    await r.ingest.rotated(s.id);
    const hash = (r.api.users.get('src1') as FakeUser).pass;
    expect(hash).toBe(mediamtxPasswordHash(next.key as string));
    expect(hash).not.toBe(oldHash);
    expect(r.api.kicked).toEqual(['rtmpConn/c-1']);
    expect(r.api.calls.indexOf('add src1')).toBeLessThan(r.api.calls.indexOf('kick rtmpConn/c-1'));
  });

  it('a reconcile that changes nothing never ends a running publisher, although MediaMTX hides the stored password', async () => {
    const r = rig();
    r.store.create(srtCam());
    await r.ingest.reconcile();
    r.api.conns = [{ type: 'srtConn', id: 'z-1', path: 'surau-src-1' }];
    for (let i = 0; i < 3; i++) await r.ingest.reconcile();
    expect(r.api.kicked).toEqual([]);
    expect(r.api.calls.filter((c) => c === 'add src1')).toHaveLength(1);
  });

  it('rotated() on an srt source kicks the srt connection too', async () => {
    const r = rig();
    const s = r.store.create(srtCam());
    await r.ingest.reconcile();
    r.api.conns = [{ type: 'srtConn', id: 'z-1', path: 'surau-src-1' }];
    r.store.rotateKey(s.id);
    await r.ingest.rotated(s.id);
    expect(r.api.kicked).toEqual(['srtConn/z-1']);
    expect(r.api.paths.get('surau-src-1')?.srtPublishPassphrase).toBe(r.store.get(s.id)?.passphrase);
  });

  it('removed(slot) drops the user and ends the running connection of a deleted source', async () => {
    const r = rig();
    const s = r.store.create(laptop());
    await r.ingest.reconcile();
    r.api.conns = [{ type: 'rtmpConn', id: 'c-1', path: 'surau-src-1' }];
    r.store.remove(s.id);
    await r.ingest.removed(1);
    expect(r.api.users.has('src1')).toBe(false);
    expect(r.api.kicked).toEqual(['rtmpConn/c-1']);
  });

  it('a slot given to a new source ends the old publisher even when nobody says the old source was removed', async () => {
    const r = rig();
    const a = r.store.create(laptop('A'));
    await r.ingest.reconcile();
    r.api.conns = [{ type: 'rtmpConn', id: 'old-1', path: 'surau-src-1' }];
    r.store.remove(a.id);
    r.store.create(laptop('B'));
    await r.ingest.reconcile();
    expect(r.api.kicked).toEqual(['rtmpConn/old-1']);
  });

  it('a source switched off loses its running connection on the next reconcile', async () => {
    const r = rig();
    const s = r.store.create(srtCam());
    await r.ingest.reconcile();
    r.api.conns = [{ type: 'srtConn', id: 'z-1', path: 'surau-src-1' }];
    r.store.update(s.id, { enabled: false });
    await r.ingest.reconcile();
    expect(r.api.kicked).toEqual(['srtConn/z-1']);
    expect(r.api.users.has('src1')).toBe(false);
  });

  it('an rtmp publish into an srt slot is found and ended (permissions are per path, not per protocol)', async () => {
    const r = rig({ watchMs: 15 });
    r.store.create(srtCam('S'));
    r.store.create(laptop('L'));
    await r.ingest.reconcile();
    r.api.conns = [
      { type: 'rtmpConn', id: 'wrong-1', path: 'surau-src-1' },
      { type: 'srtConn', id: 'good-1', path: 'surau-src-1' },
      { type: 'rtmpConn', id: 'good-2', path: 'surau-src-2' },
      { type: 'srtConn', id: 'wrong-2', path: 'surau-src-2' },
    ];
    // the timer that runs while an srt slot exists and the listener is on finds them without any call
    await until(() => r.api.kicked.length >= 2);
    expect(r.api.kicked.sort()).toEqual(['rtmpConn/wrong-1', 'srtConn/wrong-2']);
    expect(r.api.conns.map((c) => c.id).sort()).toEqual(['good-1', 'good-2']);
  });

  it('sweep() can be called directly and leaves a right-protocol connection alone', async () => {
    const r = rig({ watchMs: 100000 });
    r.store.create(srtCam('S'));
    await r.ingest.reconcile();
    r.api.conns = [{ type: 'srtConn', id: 'good-1', path: 'surau-src-1' }];
    await r.ingest.sweep();
    expect(r.api.kicked).toEqual([]);
  });
});

describe('ingestOf', () => {
  it('builds the strings of the contract on the surau address', async () => {
    const r = rig();
    const a = r.store.create(laptop());
    const b = r.store.create(srtCam());
    expect(r.ingest.ingestOf(a.id)).toEqual({ type: 'rtmp', address: `rtmp://${LAN}:1935`, streamKey: `surau-src-1?user=src1&pass=${a.key}` });
    expect(r.ingest.ingestOf(b.id)).toEqual({
      type: 'srt',
      address: `srt://${LAN}:8890`,
      streamId: `publish:surau-src-2:src2:${b.key}`,
      passphrase: b.passphrase,
    });
  });

  it('is null for a pull source, an unknown id, and a box with no single address', () => {
    const r = rig();
    const p = r.store.create({ name: 'Kamera IP', kind: 'ipCamera', type: 'rtsp', url: 'rtsp://10.168.1.50/live' });
    expect(r.ingest.ingestOf(p.id)).toBeNull();
    expect(r.ingest.ingestOf('sabcdefgh')).toBeNull();
    const a = r.store.create(laptop());
    r.state.lan = '';
    expect(r.ingest.ingestOf(a.id)).toBeNull();
  });

  it('puts an IPv6 address in brackets', () => {
    const r = rig({ lan: '[fd00::5]' });
    const a = r.store.create(laptop());
    expect(r.ingest.ingestOf(a.id)?.address).toBe('rtmp://[fd00::5]:1935');
  });
});

describe('secrets', () => {
  it('no call argument and no log line holds a plain key; the passphrase appears only in its path patch', async () => {
    const r = rig();
    const a = r.store.create(laptop('A'));
    const b = r.store.create(srtCam('B'));
    await r.ingest.reconcile();
    r.api.conns = [{ type: 'rtmpConn', id: 'c-1', path: 'surau-src-1' }];
    r.store.rotateKey(a.id);
    await r.ingest.rotated(a.id);
    r.api.failWhen = (c) => c.startsWith('add');
    r.store.rotateKey(b.id);
    await r.ingest.reconcile();
    r.api.failWhen = null;
    r.ingest.noteLogLines(Array.from({ length: 25 }, () => 'WAR [RTMP] [conn 10.168.1.9:5000] failed to authenticate: authentication failed'));
    const keys = r.store.list().flatMap((s) => (s.key === undefined ? [] : [s.key]));
    const phrases = r.store.list().flatMap((s) => (s.passphrase === undefined ? [] : [s.passphrase]));
    expect(keys.length).toBe(2);
    for (const k of keys) {
      expect(r.api.args.join('\n')).not.toContain(k);
      expect(r.logs.join('\n')).not.toContain(k);
    }
    for (const p of phrases) {
      expect(r.logs.join('\n')).not.toContain(p);
      // the only calls carrying it are patches of a slot path
      const carrying = r.api.args.map((x, i) => [x, r.api.calls[i] as string] as const).filter(([x]) => x.includes(p));
      expect(carrying.length).toBeGreaterThan(0);
      for (const [, c] of carrying) expect(c).toMatch(/^path surau-src-\d$/);
    }
    // the log lines name no hash either
    expect(r.logs.join('\n')).not.toContain('sha256:');
  });

  it('hands every key and passphrase it holds to the redactor, and never a hash', async () => {
    const r = rig();
    const a = r.store.create(laptop());
    const b = r.store.create(srtCam());
    await r.ingest.reconcile();
    for (const v of [a.key, b.key, b.passphrase]) expect(r.redacted).toContain(v);
    expect(r.redacted.some((v) => v.startsWith('sha256:'))).toBe(false);
  });

  it('a failed call logs a fixed text, not the error text and not a value', async () => {
    const r = rig({ retryMs: 100000 });
    const a = r.store.create(laptop());
    r.api.failWhen = (c) => c.startsWith('add');
    await r.ingest.reconcile();
    expect(r.logs.length).toBeGreaterThan(0);
    expect(r.logs.join('\n')).not.toContain(a.key as string);
    expect(r.logs.join('\n')).not.toContain('status 500');
  });
});

describe('wrong keys', () => {
  const REFUSED = 'WAR [RTMP] [conn 10.168.1.9:5000] failed to authenticate: authentication failed';

  it('twenty refused logins in a minute raise ingest_wrong_key once', () => {
    const r = rig();
    r.ingest.noteLogLines(Array.from({ length: 19 }, () => REFUSED));
    expect(r.ingest.wrongKeyWarning()).toBe(false);
    expect(r.logs).toEqual([]);
    r.ingest.noteLogLines([REFUSED]);
    expect(r.ingest.wrongKeyWarning()).toBe(true);
    expect(r.logs.filter((l) => l.includes('ingest_wrong_key'))).toHaveLength(1);
    // more refusals in the same minute: still one line
    r.ingest.noteLogLines(Array.from({ length: 50 }, () => REFUSED));
    expect(r.logs.filter((l) => l.includes('ingest_wrong_key'))).toHaveLength(1);
  });

  it('counts only refused inbound logins, and the warning ends when the minute is quiet', () => {
    const r = rig();
    r.ingest.noteLogLines(Array.from({ length: 40 }, () => 'INF [RTMP] [conn 1.2.3.4:5] opened'));
    r.ingest.noteLogLines(Array.from({ length: 40 }, () => 'WAR [RTSP] [conn 127.0.0.1:5] authentication failed'));
    expect(r.ingest.wrongKeyWarning()).toBe(false);
    r.ingest.noteLogLines(Array.from({ length: 20 }, () => 'WAR [SRT] [conn 10.168.1.9:5000] authentication failed'));
    expect(r.ingest.wrongKeyWarning()).toBe(true);
    r.state.now += 61_000;
    expect(r.ingest.wrongKeyWarning()).toBe(false);
  });

  it('one log line a minute at most, for a long run of refusals', () => {
    const r = rig();
    r.ingest.noteLogLines(Array.from({ length: 20 }, () => REFUSED));
    r.state.now += 30_000;
    r.ingest.noteLogLines(Array.from({ length: 20 }, () => REFUSED));
    r.state.now += 40_000;
    r.ingest.noteLogLines(Array.from({ length: 20 }, () => REFUSED));
    expect(r.logs.filter((l) => l.includes('ingest_wrong_key'))).toHaveLength(2);
  });

  it('never switches a source off by itself', async () => {
    const r = rig();
    r.store.create(laptop());
    await r.ingest.reconcile();
    r.ingest.noteLogLines(Array.from({ length: 500 }, () => REFUSED));
    await r.ingest.reconcile();
    expect(r.api.srcUsers()).toEqual(['src1']);
    expect(r.store.list()[0]?.enabled).toBe(true);
  });
});

describe('overlapping calls and failures', () => {
  it('overlapping reconcile calls never interleave their API calls', async () => {
    const r = rig();
    r.api.delayMs = 3;
    r.store.create(laptop('A'));
    r.store.create(srtCam('B'));
    await Promise.all([r.ingest.reconcile(), r.ingest.reconcile(), r.ingest.rotated(r.store.list()[0]!.id), r.ingest.removed(5), r.ingest.reconcile()]);
    expect(r.api.maxActive).toBe(1);
    expect(r.api.srcUsers()).toEqual(['src1', 'src2']);
  });

  it('a change that arrives during a pass is applied by a following pass before the call returns', async () => {
    const r = rig();
    r.api.delayMs = 5;
    r.store.create(laptop('A'));
    const first = r.ingest.reconcile();
    await new Promise((x) => setTimeout(x, 12));
    r.store.create(laptop('B'));
    const second = r.ingest.reconcile();
    await Promise.all([first, second]);
    expect(r.api.srcUsers()).toEqual(['src1', 'src2']);
  });

  it('a failure half way is retried until the state matches, and never raises', async () => {
    const r = rig({ retryMs: 10 });
    r.store.create(laptop());
    let n = 0;
    r.api.failWhen = (c) => c.startsWith('add') && ++n <= 2;
    await expect(r.ingest.reconcile()).resolves.toBeUndefined();
    expect(r.api.srcUsers()).toEqual([]);
    await until(() => r.api.global.rtmp);
    expect(r.api.srcUsers()).toEqual(['src1']);
  });

  it('a failed removal blocks every later addition in that pass, so a permission is never wider than intended', async () => {
    const r = rig({ retryMs: 100000 });
    const a = r.store.create(laptop('A'));
    await r.ingest.reconcile();
    r.store.update(a.id, { enabled: false });
    r.store.create(srtCam('B'));
    r.api.calls.length = 0;
    r.api.failWhen = (c) => c.startsWith('remove');
    await r.ingest.reconcile();
    expect(r.api.calls.filter((c) => c.startsWith('add'))).toEqual([]);
    expect(r.api.paths.get('surau-src-2')).toBeUndefined();
    // the old user is still there (retried later), nothing new was opened
    expect(r.api.srcUsers()).toEqual(['src1']);
  });

  it('a slot whose stray user cannot be removed keeps its passphrase until the user is gone', async () => {
    const r = rig({ retryMs: 100000 });
    const a = r.store.create(srtCam('A'));
    await r.ingest.reconcile();
    const phrase = a.passphrase;
    r.store.update(a.id, { enabled: false });
    r.api.failWhen = (c) => c.startsWith('remove');
    await r.ingest.reconcile();
    expect(r.api.users.has('src1')).toBe(true);
    expect(r.api.paths.get('surau-src-1')?.srtPublishPassphrase).toBe(phrase);
    r.api.failWhen = null;
    await r.ingest.reconcile();
    expect(r.api.users.has('src1')).toBe(false);
    expect(r.api.paths.get('surau-src-1')?.srtPublishPassphrase).toBe('');
  });

  it('a failed kick is retried although the user is already gone', async () => {
    const r = rig({ retryMs: 10 });
    const s = r.store.create(laptop());
    await r.ingest.reconcile();
    r.api.conns = [{ type: 'rtmpConn', id: 'c-1', path: 'surau-src-1' }];
    r.store.remove(s.id);
    let n = 0;
    r.api.failWhen = (c) => c.startsWith('kick') && ++n <= 1;
    await r.ingest.reconcile();
    expect(r.api.users.has('src1')).toBe(false);
    await until(() => r.api.kicked.length === 1);
    expect(r.api.kicked).toEqual(['rtmpConn/c-1']);
  });

  it('a rotation whose first pass fails still kicks the old publisher once the new key is in', async () => {
    const r = rig({ retryMs: 10 });
    const s = r.store.create(laptop());
    await r.ingest.reconcile();
    r.api.conns = [{ type: 'rtmpConn', id: 'c-1', path: 'surau-src-1' }];
    r.store.rotateKey(s.id);
    let n = 0;
    r.api.failWhen = (c) => c.startsWith('add') && ++n <= 1;
    await r.ingest.rotated(s.id);
    expect(r.api.kicked).toEqual([]);
    await until(() => r.api.kicked.length === 1);
    expect((r.api.users.get('src1') as FakeUser).pass).toBe(mediamtxPasswordHash(r.store.get(s.id)?.key as string));
  });

  it('close() stops the retry', async () => {
    const r = rig({ retryMs: 10 });
    r.store.create(laptop());
    r.api.failWhen = () => true;
    await r.ingest.reconcile();
    r.ingest.close();
    const seen = r.api.calls.length;
    await new Promise((x) => setTimeout(x, 60));
    expect(r.api.calls.length).toBe(seen);
  });
});

describe('stateOf', () => {
  it('push: ready when the slot path is ready, else waiting', async () => {
    const r = rig();
    const a = r.store.create(laptop());
    await r.ingest.reconcile();
    expect(await r.ingest.stateOf(a.id)).toBe('waiting');
    r.api.ready.add('surau-src-1');
    expect(await r.ingest.stateOf(a.id)).toBe('ready');
  });

  it('is waiting when the source is off, unknown for a pull source, an unknown id, no API or a failing API', async () => {
    const r = rig();
    const a = r.store.create(laptop());
    const p = r.store.create({ name: 'Kamera IP', kind: 'ipCamera', type: 'rtsp', url: 'rtsp://10.168.1.50/live' });
    r.api.ready.add('surau-src-1');
    r.store.update(a.id, { enabled: false });
    expect(await r.ingest.stateOf(a.id)).toBe('waiting');
    r.store.update(a.id, { enabled: true });
    expect(await r.ingest.stateOf(p.id)).toBe('unknown');
    expect(await r.ingest.stateOf('sabcdefgh')).toBe('unknown');
    r.api.failWhen = () => true;
    expect(await r.ingest.stateOf(a.id)).toBe('unknown');
    r.state.api = null;
    expect(await r.ingest.stateOf(a.id)).toBe('unknown');
  });
});

/* ---------------------------------------------------------------- the real client against a server that answers like MediaMTX */

describe('against a server that answers like MediaMTX v1.21', () => {
  interface Mini {
    port: number;
    gets: string[];
    global: { rtmp: boolean; rtmpAddress: string; authInternalUsers: Array<Record<string, unknown>> };
    close: () => Promise<void>;
  }

  async function mini(): Promise<Mini> {
    const gets: string[] = [];
    const m: Mini = { port: 0, gets, global: { rtmp: false, rtmpAddress: ':1935', authInternalUsers: [{ user: 'box', pass: 'x', ips: ['127.0.0.1'], permissions: [{ action: 'api' }] }] }, close: async () => undefined };
    const srv = http.createServer((req, res) => {
      const chunks: Buffer[] = [];
      req.on('data', (c: Buffer) => chunks.push(c));
      req.on('end', () => {
        const url = (req.url ?? '').split('?')[0] as string;
        const send = (status: number, body: unknown): void => {
          res.writeHead(status, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(body));
        };
        gets.push(`${req.method} ${url}`);
        if (req.method === 'GET' && url === '/v3/config/global/get') return send(200, m.global);
        if (req.method === 'PATCH' && url === '/v3/config/global/patch') {
          Object.assign(m.global, JSON.parse(Buffer.concat(chunks).toString('utf8')));
          return send(200, {});
        }
        if (req.method === 'PATCH' && /^\/v3\/config\/paths\/patch\/surau-src-[1-8]$/.test(url)) return send(200, {});
        // the RTMP list does not exist while the RTMP listener is off
        if (req.method === 'GET' && url === '/v3/rtmpconns/list') return m.global.rtmp ? send(200, { itemCount: 0, items: [] }) : send(404, { error: 'not found' });
        if (req.method === 'GET' && url === '/v3/srtconns/list') return send(200, { itemCount: 0, items: [] });
        if (req.method === 'GET' && /^\/v3\/paths\/get\//.test(url)) return send(404, { error: 'path not found' });
        send(404, { error: 'not found' });
      });
    });
    await new Promise<void>((r) => srv.listen(0, '127.0.0.1', r));
    m.port = (srv.address() as { port: number }).port;
    m.close = () =>
      new Promise<void>((r) => {
        srv.close(() => r());
        srv.closeAllConnections();
      });
    return m;
  }

  it('a box with only SRT sources reconciles with no failed pass and no retry (the RTMP list is 404 while RTMP is off)', async () => {
    const srv = await mini();
    try {
      const api = new MediamtxApi({ port: srv.port, user: 'box', pass: 'x' });
      const store = new SourceStore(dir, { boxIps: [LAN] });
      const logs: string[] = [];
      const ingest = new SourceIngest({ api: () => api, store, lanHost: () => LAN, liveOpen: () => false, log: (l) => logs.push(l), retryMs: 10, watchMs: 100000 });
      rigs.push(ingest);
      store.create(srtCam());
      await ingest.reconcile();
      const after = srv.gets.length;
      await new Promise((x) => setTimeout(x, 80));
      expect(logs).toEqual([]);
      expect(srv.gets.length).toBe(after);
      expect(srv.global.rtmp).toBe(false);
      expect(srv.global.authInternalUsers.map((u) => u.user)).toEqual(['box', 'src1']);
      // and with an rtmp source the listener comes on and the same pass logic still holds
      store.create(laptop());
      await ingest.reconcile();
      expect(srv.global.rtmp).toBe(true);
      expect(logs).toEqual([]);
    } finally {
      await srv.close();
    }
  });
});

describe('a list file that cannot be read now', () => {
  it('changes nothing in MediaMTX, and applies the list once it can be read again', async () => {
    const r = rig();
    r.store.create(laptop());
    r.store.create(srtCam());
    await r.ingest.reconcile();
    expect(r.api.srcUsers()).toEqual(['src1', 'src2']);
    r.api.conns.push({ type: 'rtmpConn', id: 'c1', path: SLOT_PATH(1) });
    const list = join(dir, 'secret', 'live-sources.json');
    // a locked file reads as an error other than not found
    renameSync(list, `${list}.bak`);
    mkdirSync(list);
    const before = r.api.calls.length;
    await r.ingest.reconcile();
    const after = r.api.calls.slice(before);
    expect(after.filter((c) => c.startsWith('remove') || c.startsWith('global') || c.startsWith('kick') || c.startsWith('path'))).toEqual([]);
    expect(r.api.srcUsers()).toEqual(['src1', 'src2']);
    expect(r.api.kicked).toEqual([]);
    // it is tried again later, by itself, and then the list stands
    rmSync(list, { recursive: true });
    renameSync(`${list}.bak`, list);
    await until(() => r.api.calls.length > before + after.length);
    await r.ingest.reconcile();
    expect(r.api.srcUsers()).toEqual(['src1', 'src2']);
  });
});
