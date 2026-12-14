import { afterEach, describe, expect, it } from 'vitest';
import { getSettings, putFeature } from '../src/settingsStore.ts';
import { closePairs, makePair } from './support/syncPair.ts';

afterEach(closePairs);

const urlOf = (i: Parameters<typeof fetch>[0]): string => (typeof i === 'string' ? i : i instanceof URL ? i.href : i.url);

describe('M4: a setting this build does not know is kept for later, not lost', () => {
  it('a field of a pulled settings entry the box does not know is parked, and stays parked while it is still unknown', async () => {
    const p = await makePair();
    putFeature(p.cloud.app.surau.db, 'language', { enabled: true, lang: 'en' }, 'local', undefined, 'sdm');
    p.hook.fetch = (async (i: Parameters<typeof fetch>[0], n?: RequestInit) => {
      const res = await p.worker.fetch(i, n);
      if (!urlOf(i).includes('/api/sync/changes')) return res;
      const j = (await res.json()) as { entries: Array<{ entity: string; entityId: string; after: Record<string, unknown> }> };
      for (const e of j.entries) if (e.entity === 'settings' && e.entityId === 'language') e.after.futureKnob = 5;
      return new Response(JSON.stringify(j), { status: res.status, headers: res.headers });
    }) as typeof fetch;
    await p.box.syncAgent!.runOnce();
    // the known part landed, the unknown field did not
    const lang = getSettings(p.box.surau.db, 'sdm').language as Record<string, unknown>;
    expect(lang.lang).toBe('en');
    expect(lang.futureKnob).toBeUndefined();
    // and the entry is kept for the day this box knows the field
    expect(p.box.syncAgent!.status().parked).toBe(1);
    const row = p.box.surau.db.prepare('SELECT direction, entity_id FROM parked_settings').get();
    expect(row).toMatchObject({ direction: 'pull', entity_id: 'language' });
  });
});
