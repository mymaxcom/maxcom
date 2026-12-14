import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getItem, putItem } from '../src/content/store.ts';
import { closePairs, makePair } from './support/syncPair.ts';

afterEach(async () => {
  vi.useRealTimers();
  await closePairs();
});

const SURAU = 'sdm';
const HOUR = 12 * 3_600_000;

async function settle(until: () => boolean): Promise<void> {
  for (let i = 0; i < 400 && !until(); i++) {
    await vi.advanceTimersByTimeAsync(0);
    await new Promise((r) => setImmediate(r));
  }
}

describe('M5: a box whose surau slept asks again', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  });

  it('after the cloud wakes the surau the box syncs again without a restart, and asks at most once an hour while it sleeps', async () => {
    const p = await makePair();
    const cdb = p.cloud.app.surau.db;
    cdb.prepare('UPDATE suraus SET asleep_at = ?, asleep_box = ? WHERE id = ?').run('2026-11-20T01:00:00.000Z', 'bbbbbbbbbbbbbbbb', SURAU);
    const agent = p.box.syncAgent!;
    putItem(p.box.surau.db, 'penceramah', { id: 'm5', name: 'Selepas tidur' }, 'local', undefined, 'sdm');
    agent.start();
    await agent.runOnce();
    expect(agent.status()).toMatchObject({ lastError: 'surau_asleep', state: 'offline' });
    // a slow retry is scheduled instead of stopping for good
    expect(agent.nextDelayMs).toBe(HOUR);
    // still asleep: the retry fails and schedules the next one an hour on
    await vi.advanceTimersByTimeAsync(HOUR);
    await settle(() => agent.status().lastError === 'surau_asleep' && agent.nextDelayMs === HOUR);
    expect(getItem(cdb, 'penceramah', 'm5', 'sdm')).toBeNull();
    // the surau is woken on the cloud
    cdb.prepare('UPDATE suraus SET asleep_at = NULL, asleep_box = NULL WHERE id = ?').run(SURAU);
    await vi.advanceTimersByTimeAsync(HOUR);
    await settle(() => getItem(cdb, 'penceramah', 'm5', 'sdm') !== null);
    expect(getItem(cdb, 'penceramah', 'm5', 'sdm')).toMatchObject({ name: 'Selepas tidur' });
    agent.stop();
  }, 60_000);

  it('Selaraskan sekarang by the person asks at once while halted', async () => {
    const p = await makePair();
    const cdb = p.cloud.app.surau.db;
    cdb.prepare('UPDATE suraus SET asleep_at = ?, asleep_box = ? WHERE id = ?').run('2026-11-20T01:00:00.000Z', 'bbbbbbbbbbbbbbbb', SURAU);
    const agent = p.box.syncAgent!;
    putItem(p.box.surau.db, 'penceramah', { id: 'm5b', name: 'Segera' }, 'local', undefined, 'sdm');
    agent.start();
    await agent.runOnce();
    expect(agent.status().lastError).toBe('surau_asleep');
    cdb.prepare('UPDATE suraus SET asleep_at = NULL, asleep_box = NULL WHERE id = ?').run(SURAU);
    await agent.runOnce();
    expect(getItem(cdb, 'penceramah', 'm5b', 'sdm')).toMatchObject({ name: 'Segera' });
    agent.stop();
  }, 60_000);
});
