import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getAssetPath, putAsset } from '../src/assets/store.ts';
import { getItem, putItem } from '../src/content/store.ts';
import { putSurauAsset } from '../src/surau/storage.ts';
import { closePairs, makePair } from './support/syncPair.ts';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
afterEach(async () => {
  vi.useRealTimers();
  await closePairs();
});

/** Make every owed picture due now (the retry delay is by time; the tests do not wait for it). */
function dueNow(db: import('node:sqlite').DatabaseSync): void {
  for (const r of db.prepare("SELECT key, value FROM sync_state WHERE substr(key, 1, 4) = 'owe_'").all()) {
    const [tries, , first] = String(r.value).split('|');
    db.prepare('UPDATE sync_state SET value = ? WHERE key = ?').run(`${tries}|0|${first}`, String(r.key));
  }
}
const owed = (db: import('node:sqlite').DatabaseSync): Array<{ key: string; value: string }> =>
  db.prepare("SELECT key, value FROM sync_state WHERE substr(key, 1, 4) = 'owe_' ORDER BY key").all().map((r) => ({ key: String(r.key), value: String(r.value) }));

const urlOf = (i: Parameters<typeof fetch>[0]): string => (typeof i === 'string' ? i : i instanceof URL ? i.href : i.url);

describe('H2: a picture that fails to move is tried again', () => {
  it('an upload that fails on a 5xx is sent in a later round', async () => {
    const p = await makePair();
    const id = putAsset(p.box.surau.db, p.boxDir, PNG, 'image/png', 'local').id;
    putItem(p.box.surau.db, 'penceramah', { id: 'pa', name: 'Dengan gambar', photoAssetId: id }, 'local', undefined, 'sdm');
    p.hook.fetch = ((i: Parameters<typeof fetch>[0], n?: RequestInit) =>
      urlOf(i).includes('/api/sync/assets/') ? Promise.resolve(new Response('boom', { status: 503 })) : p.worker.fetch(i, n)) as typeof fetch;
    await p.box.syncAgent!.runOnce();
    expect(getItem(p.cloud.app.surau.db, 'penceramah', 'pa', 'sdm')).toMatchObject({ photoAssetId: id });
    expect(getAssetPath(p.cloud.app.surau.db, p.cloud.dir, id)).toBeNull();
    p.hook.fetch = p.worker.fetch;
    dueNow(p.box.surau.db);
    await p.box.syncAgent!.runOnce();
    expect(getAssetPath(p.cloud.app.surau.db, p.cloud.dir, id)).not.toBeNull();
    // owed no more: a round with nothing to do sends nothing
    expect(p.box.surau.db.prepare("SELECT COUNT(*) AS n FROM sync_state WHERE substr(key, 1, 4) = 'owe_'").get()!.n).toBe(0);
  });

  it('a download that fails, or finds the file not on the cloud yet, is fetched in a later round', async () => {
    const p = await makePair();
    const other = Buffer.from(PNG);
    other[other.length - 20] = (other[other.length - 20] ?? 0) ^ 0x01;
    const id2 = putSurauAsset(p.cloud.app.surau.db, p.cloud.dir, other, 'image/png', 'local', 'sdm').id;
    putItem(p.cloud.app.surau.db, 'penceramah', { id: 'pb', name: 'Dari awan', photoAssetId: id2 }, 'local', undefined, 'sdm');
    p.hook.fetch = ((i: Parameters<typeof fetch>[0], n?: RequestInit) =>
      urlOf(i).includes(`/assets/${id2}`) ? Promise.resolve(new Response('boom', { status: 503 })) : p.worker.fetch(i, n)) as typeof fetch;
    await p.box.syncAgent!.runOnce();
    expect(getItem(p.box.surau.db, 'penceramah', 'pb', 'sdm')).toMatchObject({ photoAssetId: id2 });
    expect(getAssetPath(p.box.surau.db, p.boxDir, id2)).toBeNull();
    dueNow(p.box.surau.db);
    p.hook.fetch = ((i: Parameters<typeof fetch>[0], n?: RequestInit) =>
      urlOf(i).includes(`/assets/${id2}`) ? Promise.resolve(new Response('', { status: 404 })) : p.worker.fetch(i, n)) as typeof fetch;
    await p.box.syncAgent!.runOnce();
    expect(getAssetPath(p.box.surau.db, p.boxDir, id2)).toBeNull();
    // a 404 is retried by time: the next try is minutes away, not the next round
    const row = owed(p.box.surau.db).find((r) => r.key === `owe_down/${id2}`)!;
    expect(Number(row.value.split('|')[1]) - Date.now()).toBeGreaterThan(4 * 60_000);
    p.hook.fetch = p.worker.fetch;
    dueNow(p.box.surau.db);
    await p.box.syncAgent!.runOnce();
    const onBox = getAssetPath(p.box.surau.db, p.boxDir, id2);
    expect(onBox).not.toBeNull();
    expect(readFileSync(onBox!.path).equals(other)).toBe(true);
  });

  it('a 404 is given up only after about 14 days', async () => {
    const p = await makePair();
    const id = 'c'.repeat(64);
    p.box.surau.db.prepare('INSERT INTO sync_state (key, value) VALUES (?, ?)').run(`owe_down/${id}`, `3|0|${Date.now() - 13 * 86_400_000}`);
    await p.box.syncAgent!.runOnce();
    expect(owed(p.box.surau.db).map((r) => r.key)).toEqual([`owe_down/${id}`]);
    p.box.surau.db.prepare('UPDATE sync_state SET value = ? WHERE key = ?').run(`9|0|${Date.now() - 15 * 86_400_000}`, `owe_down/${id}`);
    await p.box.syncAgent!.runOnce();
    expect(owed(p.box.surau.db)).toEqual([]);
  });

  it('a video is never owed, in either direction', async () => {
    const p = await makePair();
    const vid = putSurauAsset(p.cloud.app.surau.db, p.cloud.dir, PNG, 'image/png', 'local', 'sdm').id;
    putItem(p.cloud.app.surau.db, 'video', { id: 'v1', title: 'Video', source: 'upload', assetId: vid, days: ['ahad', 'isnin', 'selasa', 'rabu', 'khamis', 'jumaat', 'sabtu'], order: 1 }, 'local', undefined, 'sdm');
    await p.box.syncAgent!.runOnce();
    expect(owed(p.box.surau.db)).toEqual([]);
  });

  it('a picture that always fails does not block the ones behind it', async () => {
    const p = await makePair();
    const a = putAsset(p.box.surau.db, p.boxDir, PNG, 'image/png', 'local').id;
    const other = Buffer.from(PNG);
    other[other.length - 20] = (other[other.length - 20] ?? 0) ^ 0x01;
    const b = putAsset(p.box.surau.db, p.boxDir, other, 'image/png', 'local').id;
    putItem(p.box.surau.db, 'penceramah', { id: 'pa', name: 'A', photoAssetId: a }, 'local', undefined, 'sdm');
    putItem(p.box.surau.db, 'penceramah', { id: 'pb', name: 'B', photoAssetId: b }, 'local', undefined, 'sdm');
    p.hook.fetch = ((i: Parameters<typeof fetch>[0], n?: RequestInit) =>
      urlOf(i).includes(`/api/sync/assets/${a}`) ? Promise.resolve(new Response('boom', { status: 503 })) : p.worker.fetch(i, n)) as typeof fetch;
    await p.box.syncAgent!.runOnce();
    expect(getAssetPath(p.cloud.app.surau.db, p.cloud.dir, b)).not.toBeNull();
    expect(getAssetPath(p.cloud.app.surau.db, p.cloud.dir, a)).toBeNull();
    expect(owed(p.box.surau.db).map((r) => r.key)).toEqual([`owe_up/${a}`]);
  });
});

describe('H2: a link that is down ends the pass', () => {
  it('two unreachable results in a row stop it; the two tried wait the shortest time, the rest keep their place', async () => {
    const p = await makePair();
    for (let k = 0; k < 5; k++) {
      const b = Buffer.from(PNG);
      b[b.length - 20] = (b[b.length - 20] ?? 0) ^ (k + 1);
      const id = putAsset(p.box.surau.db, p.boxDir, b, 'image/png', 'local').id;
      putItem(p.box.surau.db, 'penceramah', { id: `u${k}`, name: `U${k}`, photoAssetId: id }, 'local', undefined, 'sdm');
    }
    p.hook.fetch = ((i: Parameters<typeof fetch>[0], n?: RequestInit) =>
      urlOf(i).includes('/api/sync/assets/') ? Promise.reject(new TypeError('fetch failed')) : p.worker.fetch(i, n)) as typeof fetch;
    await p.box.syncAgent!.runOnce();
    expect(p.box.syncAgent!.status().lastError).toBe('unreachable');
    const rows = owed(p.box.surau.db).map((r) => r.value.split('|'));
    expect(rows).toHaveLength(5);
    const tried = rows.filter((r) => Number(r[1]) > 0);
    expect(tried).toHaveLength(2);
    for (const r of tried) {
      expect(r[0]).toBe('0');
      expect(Number(r[1]) - Date.now()).toBeLessThanOrEqual(5 * 60_000);
    }
  });
});

describe('H2: work left by the cap starts another round soon', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  });

  it('with more pictures than one round takes, the rest follow without another change', async () => {
    const p = await makePair({ assetsCap: 1 });
    const ids: string[] = [];
    for (let k = 0; k < 3; k++) {
      const b = Buffer.from(PNG);
      b[b.length - 20] = (b[b.length - 20] ?? 0) ^ (k + 1);
      const id = putAsset(p.box.surau.db, p.boxDir, b, 'image/png', 'local').id;
      ids.push(id);
      putItem(p.box.surau.db, 'penceramah', { id: `q${k}`, name: `Q${k}`, photoAssetId: id }, 'local', undefined, 'sdm');
    }
    const agent = p.box.syncAgent!;
    agent.start();
    await agent.runOnce();
    const onCloud = (): number => ids.filter((id) => getAssetPath(p.cloud.app.surau.db, p.cloud.dir, id) !== null).length;
    expect(onCloud()).toBe(1);
    expect(agent.nextDelayMs).toBeLessThanOrEqual(60_000);
    for (let i = 0; i < 8 && onCloud() < 3; i++) {
      const was = onCloud();
      await vi.advanceTimersByTimeAsync(30_000);
      for (let j = 0; j < 300 && onCloud() === was; j++) await new Promise((r) => setImmediate(r));
    }
    expect(onCloud()).toBe(3);
    agent.stop();
  }, 90_000);
});
