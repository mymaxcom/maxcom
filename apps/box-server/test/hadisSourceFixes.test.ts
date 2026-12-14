import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.ts';
import { getItem } from '../src/content/store.ts';
import { upsertHadith } from '../src/hadis/catalog.ts';
import { createHadeethEnc } from '../src/hadis/hadeethenc.ts';
import { checkProviderUpdates } from '../src/hadis/updates.ts';
import { loginAs } from './authHelpers.ts';
import type { Login } from './authHelpers.ts';
import { fakeHadeethEnc, fixture } from './support/fakeHadeethEnc.ts';
import type { FakeHadeethEnc } from './support/fakeHadeethEnc.ts';

/** Source faults of the untested-features audit: offline add, Arabic grade fields, a hadis gone from the source, surau scoping. */

const apps: FastifyInstance[] = [];
const dirs: string[] = [];
afterEach(async () => {
  for (const a of apps.splice(0)) {
    try {
      await a.close();
    } catch {
      // closed
    }
  }
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

const BASE = 'https://hadeethenc.com/api/v1';
const AT = new Date('2026-11-09T01:00:00.000Z');

interface Ctx { app: FastifyInstance; fake: FakeHadeethEnc; admin: Login }
async function setup(): Promise<Ctx> {
  const dir = mkdtempSync(join(tmpdir(), 'hadis-source-'));
  dirs.push(dir);
  const fake = fakeHadeethEnc();
  const app = buildApp(join(dir, 'test.db'), { now: () => AT, fetchImpl: fake.fetch });
  apps.push(app);
  return { app, fake, admin: await loginAs(app, 'admin') };
}
const post = (c: Ctx, url: string, payload: unknown) => c.app.inject({ method: 'POST', url, headers: c.admin.headers, payload: payload as never });
const get = (c: Ctx, url: string) => c.app.inject({ method: 'GET', url, headers: c.admin.headers });
const add = (c: Ctx, id: string) => post(c, '/api/hadis/add', { provider: 'hadeethenc', id });
/** Puts a hadis into the Box catalog the way a crawl does. */
async function catalogue(c: Ctx, id: string): Promise<void> {
  upsertHadith(c.app.surau.db, await createHadeethEnc(c.fake.fetch, BASE).one(id), AT.toISOString());
}

describe('fault 3: the Arabic grade and attribution fields', () => {
  it('one() reads grade_ar and attribution_ar, not the possibly translated grade and attribution', async () => {
    const fake = fakeHadeethEnc();
    fake.one.set('66512', { ...fixture('one-66512'), grade: 'Sahih', grade_ar: 'صحيح', attribution: 'Agreed upon', attribution_ar: 'رواه البخاري ومسلم' });
    const h = await createHadeethEnc(fake.fetch, BASE).one('66512');
    expect(h.gradeAr).toBe('صحيح');
    expect(h.attributionAr).toBe('رواه البخاري ومسلم');
  });

  it('one() falls back to grade and attribution when the Arabic fields are absent or empty', async () => {
    const fake = fakeHadeethEnc();
    const { grade_ar: _g, attribution_ar: _a, ...rest } = fixture('one-66512') as Record<string, unknown>;
    fake.one.set('66512', rest);
    fake.one.set('66513', { ...rest, id: '66513', grade_ar: '', attribution_ar: '  ' });
    const he = createHadeethEnc(fake.fetch, BASE);
    expect((await he.one('66512')).gradeAr).toBe('صحيح');
    expect((await he.one('66513')).attributionAr).toBe('رواه البخاري ومسلم');
  });

  it('the weekly check does not flag or hide a saved hadis when only the translated fields change', async () => {
    const c = await setup();
    expect((await add(c, '66512')).statusCode).toBe(201);
    c.fake.one.set('66512', { ...fixture('one-66512'), grade: 'Authentic', attribution: 'Agreed upon' });
    const res = await checkProviderUpdates(c.app.surau.db, createHadeethEnc(c.fake.fetch, BASE), () => AT, undefined, { pauseMs: 0 }, 'sdm');
    expect(res).toEqual({ checked: 1, changed: 0 });
    expect(getItem(c.app.surau.db, 'hadis', 'hadeethenc-66512', 'sdm')?.ext?.blocked).toBeUndefined();
  });
});

describe('fault 5: a hadis HadeethEnc no longer has', () => {
  it('a 404 is source_gone with the status, a 500 stays source_unavailable', async () => {
    const fake = fakeHadeethEnc();
    fake.one.set('66512', 500);
    const he = createHadeethEnc(fake.fetch, BASE);
    await expect(he.one('4')).rejects.toMatchObject({ code: 'source_gone', status: 404 });
    await expect(he.one('66512')).rejects.toMatchObject({ code: 'source_unavailable', status: 500 });
  });

  it('add of a gone hadis is 404 source_gone with its own text, not the offline text', async () => {
    const c = await setup();
    const r = await add(c, '4');
    expect(r.statusCode).toBe(404);
    expect(r.json()).toEqual({ code: 'source_gone', errors: ['Hadis ini sudah tiada di HadeethEnc'] });
  });

  it('the detail of a hadis that is not in the catalog and is gone is 404 source_gone', async () => {
    const c = await setup();
    const r = await get(c, '/api/hadis/hadeethenc/4');
    expect(r.statusCode).toBe(404);
    expect(r.json().code).toBe('source_gone');
  });

  it('the weekly check flags a saved hadis that is gone, keeps it on the TV and lists it for the Pentadbir', async () => {
    const c = await setup();
    await add(c, '66512');
    c.fake.one.set('66512', 404);
    const res = await checkProviderUpdates(c.app.surau.db, createHadeethEnc(c.fake.fetch, BASE), () => AT, undefined, { pauseMs: 0 }, 'sdm');
    expect(res).toEqual({ checked: 0, changed: 0, gone: 1 });
    const item = getItem(c.app.surau.db, 'hadis', 'hadeethenc-66512', 'sdm');
    expect(item?.shown).toBe(true);
    expect(item?.ext?.blocked).toBeUndefined();
    expect((await get(c, '/api/hadis/status')).json().updates).toBe(1);
    const u = (await get(c, '/api/hadis/updates')).json().updates;
    expect(u).toHaveLength(1);
    expect(u[0]).toMatchObject({ itemId: 'hadeethenc-66512', providerId: '66512', changed: ['gone'], gone: true });
    // there is nothing to accept: the answer says why, and the row stays
    const acc = await post(c, '/api/hadis/hadeethenc-66512/accept-update', {});
    expect(acc.statusCode).toBe(409);
    expect(acc.json().code).toBe('source_gone');
    expect((await get(c, '/api/hadis/status')).json().updates).toBe(1);
  });

  it('the flag is cleared when the hadis is served again unchanged', async () => {
    const c = await setup();
    await add(c, '66512');
    c.fake.one.set('66512', 404);
    const he = createHadeethEnc(c.fake.fetch, BASE);
    await checkProviderUpdates(c.app.surau.db, he, () => AT, undefined, { pauseMs: 0 }, 'sdm');
    c.fake.one.set('66512', fixture('one-66512'));
    await checkProviderUpdates(c.app.surau.db, he, () => AT, undefined, { pauseMs: 0 }, 'sdm');
    expect((await get(c, '/api/hadis/status')).json().updates).toBe(0);
  });
});

describe('fault 1: add from the Box catalog when HadeethEnc does not answer', () => {
  it('network down and the hadis in the catalog: 201 with the stored text, grade and digest', async () => {
    const c = await setup();
    await catalogue(c, '66512');
    const online = await createHadeethEnc(c.fake.fetch, BASE).one('66512');
    c.fake.offline = true;
    const r = await add(c, '66512');
    expect(r.statusCode).toBe(201);
    expect(r.json().item).toMatchObject({
      id: 'hadeethenc-66512', source: 'Muttafaq alaih', grade: 'sahih', shown: true,
      ext: { provider: 'hadeethenc', id: '66512', attributionAr: online.attributionAr, gradeAr: online.gradeAr, digest: online.digest },
    });
    expect(r.json().item.textMs).toBe(online.textMs);
    expect(r.json().item.textAr).toBe(online.textAr);
  });

  it('network down and the hadis is not in the catalog: 503 source_unavailable', async () => {
    const c = await setup();
    c.fake.offline = true;
    const r = await add(c, '66512');
    expect(r.statusCode).toBe(503);
    expect(r.json().code).toBe('source_unavailable');
  });

  it('the grade rules still apply offline: a Dhaif hadis from the catalog is refused', async () => {
    const c = await setup();
    await catalogue(c, '66599');
    c.fake.offline = true;
    const r = await add(c, '66599');
    expect(r.statusCode).toBe(400);
    expect(r.json().code).toBe('grade_blocked');
  });

  it('a refusal from HadeethEnc (503) is not the network: the catalog is not used', async () => {
    const c = await setup();
    await catalogue(c, '66512');
    c.fake.one.set('66512', 503);
    const r = await add(c, '66512');
    expect(r.statusCode).toBe(503);
  });

  it('a 404 for a hadis that is in the catalog is still source_gone: nothing is added', async () => {
    const c = await setup();
    await catalogue(c, '66512');
    c.fake.one.set('66512', 404);
    const r = await add(c, '66512');
    expect(r.statusCode).toBe(404);
    expect(r.json().code).toBe('source_gone');
    expect(getItem(c.app.surau.db, 'hadis', 'hadeethenc-66512', 'sdm')).toBeNull();
  });
});

describe('fault 9: hadis_source_updates is read per surau', () => {
  it('a row of another surau is neither counted, listed nor removed by accept-update', async () => {
    const c = await setup();
    await add(c, '66512');
    const db = c.app.surau.db;
    const pending = JSON.stringify({
      title: 'T', textMs: 'baru', intro: null, textAr: 'نص', attributionAr: 'رواه مسلم', gradeAr: 'صحيح', categories: [],
      digest: 'f'.repeat(64), fetchedAt: AT.toISOString(),
    });
    db.prepare("INSERT INTO hadis_source_updates (surau_id, item_id, provider, provider_id, new_json, found_at) VALUES ('other', 'hadeethenc-66512', 'hadeethenc', '66512', ?, ?)")
      .run(pending, AT.toISOString());
    expect((await get(c, '/api/hadis/status')).json().updates).toBe(0);
    expect((await get(c, '/api/hadis/updates')).json().updates).toEqual([]);
    expect((await post(c, '/api/hadis/hadeethenc-66512/accept-update', {})).statusCode).toBe(404);
    expect(Number(db.prepare("SELECT COUNT(*) AS n FROM hadis_source_updates WHERE surau_id = 'other'").get()?.n)).toBe(1);
  });
});

describe('the fake', () => {
  it('answers 404 with an empty body and answers other languages with translated grade and attribution', async () => {
    const fake = fakeHadeethEnc();
    const gone = await fake.fetch(`${BASE}/hadeeths/one/?language=ms&id=4`);
    expect(gone.status).toBe(404);
    expect(await gone.text()).toBe('');
    const en = (await (await fake.fetch(`${BASE}/hadeeths/one/?language=en&id=66512`)).json()) as Record<string, string>;
    expect(en.grade).toBe('Authentic');
    expect(en.grade_ar).toBe('صحيح');
    expect(en.attribution).toBe('Agreed upon');
  });
});
