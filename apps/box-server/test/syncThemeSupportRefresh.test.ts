import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { putFeature } from '../src/settingsStore.ts';
import { SUPPORT_MAX_AGE_MS, themeSupport } from '../src/themes/routes.ts';
import { closePairs, makePair } from './support/syncPair.ts';

afterEach(async () => {
  vi.useRealTimers();
  await closePairs();
});

const HOUR = 3_600_000;
const stamp = (db: import('node:sqlite').DatabaseSync): string | null => {
  const r = db.prepare("SELECT value FROM sync_state WHERE key = 'theme_support_at'").get();
  return typeof r?.value === 'string' ? r.value : null;
};
const urlOf = (i: Parameters<typeof fetch>[0]): string => (typeof i === 'string' ? i : i instanceof URL ? i.href : i.url);
async function until(f: () => boolean): Promise<void> {
  for (let i = 0; i < 400 && !f(); i++) {
    await vi.advanceTimersByTimeAsync(0);
    await new Promise((r) => setImmediate(r));
  }
}

describe('M2: the list of what other boxes support is refreshed on a clock of its own', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  });

  it('a round that read the list sets the next read about 20 hours on, with a small spread', async () => {
    const p = await makePair();
    const agent = p.box.syncAgent!;
    agent.start();
    await agent.runOnce();
    expect(agent.supportDelayMs).toBeGreaterThanOrEqual(20 * HOUR);
    expect(agent.supportDelayMs).toBeLessThanOrEqual(21 * HOUR);
    agent.stop();
  }, 60_000);

  it('a quiet box renews the list before it expires, so the gallery stays complete', async () => {
    const p = await makePair();
    const agent = p.box.syncAgent!;
    putFeature(p.box.surau.db, 'cloudSync', { dirtyCheckSeconds: 900 }, 'local', undefined, 'sdm');
    agent.start();
    await agent.runOnce();
    expect(stamp(p.box.surau.db)).not.toBeNull();
    const old = new Date(Date.now() - 20 * HOUR).toISOString();
    p.box.surau.db.prepare("UPDATE sync_state SET value = ? WHERE key = 'theme_support_at'").run(old);
    await vi.advanceTimersByTimeAsync(21 * HOUR + 60_000);
    await until(() => stamp(p.box.surau.db) !== old);
    const renewed = stamp(p.box.surau.db)!;
    expect(renewed).not.toBe(old);
    expect(themeSupport({ db: p.box.surau.db, role: 'box', boxId: p.boxId, now: () => new Date() }).complete).toBe(true);
    expect(Date.now() - Date.parse(renewed)).toBeLessThan(SUPPORT_MAX_AGE_MS);
    agent.stop();
  }, 90_000);

  it('a failed read is tried again well before the 24 hours end', async () => {
    const p = await makePair();
    const agent = p.box.syncAgent!;
    putFeature(p.box.surau.db, 'cloudSync', { dirtyCheckSeconds: 900 }, 'local', undefined, 'sdm');
    agent.start();
    await agent.runOnce();
    let hits = 0;
    p.hook.fetch = ((i: Parameters<typeof fetch>[0], n?: RequestInit) => {
      if (urlOf(i).includes('/api/sync/theme-support')) { hits++; return Promise.resolve(new Response('no', { status: 500 })); }
      return p.worker.fetch(i, n);
    }) as typeof fetch;
    await vi.advanceTimersByTimeAsync(21 * HOUR + 60_000);
    await until(() => hits > 0);
    expect(hits).toBeGreaterThan(0);
    expect(agent.supportDelayMs).toBeGreaterThan(0);
    expect(agent.supportDelayMs).toBeLessThanOrEqual(HOUR);
    agent.stop();
  }, 90_000);
});
