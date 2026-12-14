import { afterEach, describe, expect, it } from 'vitest';
import { putItem } from '../src/content/store.ts';
import { closePairs, makePair } from './support/syncPair.ts';

afterEach(closePairs);

const urlOf = (i: Parameters<typeof fetch>[0]): string => (typeof i === 'string' ? i : i instanceof URL ? i.href : i.url);

describe('M17: an entry the box refuses during a pull is counted', () => {
  it('an item of a kind this box does not know is counted and shown in the sync status', async () => {
    const p = await makePair();
    putItem(p.cloud.app.surau.db, 'penceramah', { id: 'px', name: 'Dari awan baharu' }, 'local', undefined, 'sdm');
    p.hook.fetch = (async (i: Parameters<typeof fetch>[0], n?: RequestInit) => {
      const res = await p.worker.fetch(i, n);
      if (!urlOf(i).includes('/api/sync/changes')) return res;
      const j = (await res.json()) as { entries: Array<{ entity: string; entityId: string }> };
      for (const e of j.entries) if (e.entity === 'content:penceramah' && e.entityId === 'px') e.entity = 'content:kindbaharu';
      return new Response(JSON.stringify(j), { status: res.status, headers: res.headers });
    }) as typeof fetch;
    await p.box.syncAgent!.runOnce();
    const st = p.box.syncAgent!.status();
    expect(st.refused).toBe(1);
    expect(st.lastRefusal).toContain('pull_invalid');
    expect(st.lastError).toBe('refused');
  });
});
