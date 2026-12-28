import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { DatabaseSync } from 'node:sqlite';
import { openDb } from '../src/db.ts';
import { SettingsError, getSettings, putFeature, putFeatureIn, surauPublicInfo } from '../src/settingsStore.ts';

/** The surau's website (surau details): public https only, in the public identity, and safe between old and new peers. */

const SURAU = 'sdm';
const SITE = 'https://www.contoh.my/siaran-langsung';

let db: DatabaseSync;
beforeEach(() => {
  db = openDb(':memory:');
});
afterEach(() => db.close());

const save = (patch: Record<string, unknown>) => putFeature(db, 'surauInfo', patch, 'user:u1', 'dev-a', SURAU);

/** A replicated entry from a peer, as `sync/apply.ts` hands it to the store. */
function replicated(patch: Record<string, unknown>) {
  const editedAt = new Date(Date.now() + 60_000).toISOString();
  const meta = { deviceId: 'dev-peer', origin: 'cloud', editedAt, rev: `${editedAt}|dev-peer`, trusted: true };
  return putFeatureIn(db, 'surauInfo', patch, 'sync', 'dev-peer', meta, undefined, SURAU);
}

describe('the surau website', () => {
  it('is in the public identity when set and left out when empty', () => {
    expect(surauPublicInfo(db, undefined, SURAU)).not.toHaveProperty('website');
    save({ website: SITE });
    expect(surauPublicInfo(db, undefined, SURAU).website).toBe(SITE);
    save({ website: '' });
    expect(surauPublicInfo(db, undefined, SURAU)).not.toHaveProperty('website');
  });

  it('refuses anything but a public https address', () => {
    for (const website of ['http://contoh.my', 'www.contoh.my', 'https://10.168.1.2', 'https://box.local', 'https://a:b@contoh.my', 'https://contoh.my:8443', 'https://contoh.my/a b']) {
      expect(() => save({ website }), website).toThrow(SettingsError);
    }
    expect(getSettings(db, SURAU).surauInfo.website).toBe('');
  });

  it('a Box that does not know a field of a newer cloud keeps the rest of the entry', () => {
    // what an older build does with `website`: the same path, shown with a field this build does not know
    expect(replicated({ name: 'Surau Contoh', zzNewerField: SITE }).applied).toBe(true);
    expect(getSettings(db, SURAU).surauInfo.name).toBe('Surau Contoh');
  });

  it('takes the website from a newer cloud that sends unknown fields with it, and publishes none of them', () => {
    const patch = { name: 'Surau Contoh', website: SITE, zzNewerText: 'x', zzNewerObject: { a: [1, 2] }, zzNewerFlag: true };
    expect(replicated(patch).applied).toBe(true);
    expect(getSettings(db, SURAU).surauInfo).toMatchObject({ name: 'Surau Contoh', website: SITE });
    expect(Object.keys(surauPublicInfo(db, undefined, SURAU)).filter((k) => k.startsWith('zz'))).toEqual([]);
    // a later save on this box still works
    save({ name: 'Surau Contoh Baharu' });
    expect(surauPublicInfo(db, undefined, SURAU)).toMatchObject({ name: 'Surau Contoh Baharu', website: SITE });
  });

  it('an older Box pushing its row, which has no website, does not wipe the cloud’s', () => {
    save({ website: SITE, name: 'Surau Contoh' });
    expect(replicated({ name: 'Surau Contoh Baharu', shortAddress: 'Shah Alam' }).applied).toBe(true);
    expect(getSettings(db, SURAU).surauInfo).toMatchObject({ website: SITE, name: 'Surau Contoh Baharu' });
  });
});
