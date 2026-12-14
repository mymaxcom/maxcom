import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import type { LiveStartRequest } from '@surau/core';
import { putItem } from '../../src/content/store.ts';
import { openDb } from '../../src/db.ts';
import { createLiveSecrets } from '../../src/live/mediamtx.ts';
import type { LiveRuntime } from '../../src/live/mediamtx.ts';
import { createLiveSessionStore } from '../../src/live/sessionStore.ts';
import type { LiveSessionStore } from '../../src/live/sessionStore.ts';
import { LiveSessions } from '../../src/live/sessions.ts';
import { putFeature } from '../../src/settingsStore.ts';

/** The live sessions over a real database and a fake MediaMTX whose calls a test can hold open, one kind at a time. */
export interface Hold {
  /** Resolves when the held call has been reached. */
  reached: Promise<void>;
  release: () => void;
  fail: () => void;
}

export interface StartRig {
  s: LiveSessions;
  db: DatabaseSync;
  store: LiveSessionStore;
  users: Set<string>;
  paths: Map<string, Record<string, unknown>>;
  events: Array<{ kind: string; fields: Record<string, unknown> }>;
  kuliahId: string;
  otherKuliahId: string;
  /** The next call of this name waits until the test lets it go. */
  hold: (name: 'userAdd' | 'pathsPatch' | 'userRemove') => Hold;
  start: (over?: Partial<LiveStartRequest>, device?: string) => ReturnType<LiveSessions['start']>;
  /** The `live` rows of one session, oldest first. */
  rows: (id: string) => Array<Record<string, unknown>>;
  respawn: () => void;
  close: () => Promise<void>;
}

export function makeHold(): Hold & { wait: () => Promise<void> } {
  let reach = (): void => undefined;
  let release = (): void => undefined;
  let fail = (): void => undefined;
  const reached = new Promise<void>((r) => (reach = r));
  const gate = new Promise<void>((res, rej) => {
    release = res;
    fail = () => rej(new Error('mediamtx api: timeout'));
  });
  gate.catch(() => undefined);
  return { reached, release, fail, wait: () => (reach(), gate) };
}

export function startRig(extra: Partial<ConstructorParameters<typeof LiveSessions>[0]> = {}): StartRig {
  const dir = mkdtempSync(join(tmpdir(), 'surau-livestart-'));
  const db = openDb(join(dir, 'test.db'));
  putFeature(db, 'liveYoutube', { enabled: true, privacy: 'public' }, 'test', undefined, 'sdm');
  const pen = putItem(db, 'penceramah', { name: 'Ustaz Ahmad Fauzi' }, 'test', undefined, 'sdm');
  const kuliah = (slot: string, time: string, label: string): string =>
    putItem(db, 'kuliah', { date: '2026-11-05', slot, time, label, penceramahId: pen.item.id, topic: 'Bab Solat', status: 'aktif' } as never, 'test', undefined, 'sdm').item.id;
  const kuliahId = kuliah('maghrib', '19:15', 'Kuliah Maghrib');
  const otherKuliahId = kuliah('isyak', '20:30', 'Kuliah Isyak');

  const users = new Set<string>();
  const paths = new Map<string, Record<string, unknown>>();
  const holds = new Map<string, ReturnType<typeof makeHold>>();
  const held = async (name: string): Promise<void> => {
    const h = holds.get(name);
    if (h === undefined) return;
    holds.delete(name);
    await h.wait();
  };
  const api = {
    authUserAdd: async (u: { user: string }) => {
      await held('userAdd');
      users.add(u.user);
    },
    authUserRemove: async (user: string) => {
      await held('userRemove');
      users.delete(user);
    },
    pathsPatch: async (path: string, patch: Record<string, unknown>) => {
      await held('pathsPatch');
      paths.set(path, { ...(paths.get(path) ?? {}), ...patch });
    },
    pathGet: async () => ({ ready: false, source: null, readers: 0, bytesReceived: 0, tracks: [] }),
    kickPublisher: async () => undefined,
    basicAuthHeader: () => 'Basic x',
  };
  const spawnListeners = new Set<() => void>();
  const runtime = {
    tools: { mediamtx: 'mediamtx', ffmpeg: 'ffmpeg', missing: [], mediamtxTooOld: null },
    supervisor: { status: () => ({ running: true, restarts: 0 }) },
    api,
    webrtcPort: 0,
    secrets: createLiveSecrets(),
    spawnListeners,
  } as unknown as LiveRuntime;
  const events: StartRig['events'] = [];
  const store = createLiveSessionStore(db);
  const s = new LiveSessions({
    db,
    now: () => new Date(),
    runtime,
    onKiosk: () => undefined,
    monitorMs: 3_600_000,
    store,
    youtubeGraceMs: 0,
    liveLog: { event: (kind, fields) => void events.push({ kind, fields: fields ?? {} }), line: () => undefined, setSecrets: () => undefined },
    ...extra,
  });
  return {
    s,
    db,
    store,
    users,
    paths,
    events,
    kuliahId,
    otherKuliahId,
    hold: (name) => {
      const h = makeHold();
      holds.set(name, h);
      return h;
    },
    start: (over = {}, device = 'dev-1') => s.start({ kuliahId, source: 'android', outputs: { kiosk: true, youtube: false }, youtubeVia: 'device', ...over }, 'user:starter', device, '192.0.2.5'),
    rows: (id) => (db.prepare("SELECT after_json AS j FROM change_log WHERE entity = 'live' AND entity_id = ? ORDER BY id").all(id) as Array<{ j: string }>).map((r) => JSON.parse(r.j) as Record<string, unknown>),
    respawn: () => {
      for (const f of spawnListeners) f();
    },
    close: async () => {
      await s.shutdown();
      db.close();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}
