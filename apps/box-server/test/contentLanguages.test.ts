import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import Fastify from 'fastify';
import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { klInstant, validateContent } from '@surau/core';
import type { KioskContent } from '@surau/core';
import { buildApp } from '../src/app.ts';
import { ContentError, getItem, putItem, putProviderItem } from '../src/content/store.ts';
import { getHadith, upsertHadith } from '../src/hadis/catalog.ts';
import { createCatalogJob } from '../src/hadis/catalogJob.ts';
import { createHadeethEnc, HadeethEncError } from '../src/hadis/hadeethenc.ts';
import { buildProviderItem } from '../src/hadis/providerItem.ts';
import { checkProviderUpdates } from '../src/hadis/updates.ts';
import { AYAT_COUNTS, BUNDLED_DIR, countAyat, getAyat, loadQuran, loadQuranFile, loadTanzilMalay, saveQuran } from '../src/islamic/quranStore.ts';
import type { QuranText } from '../src/islamic/quranStore.ts';
import { registerIslamicRoutes } from '../src/islamic/routes.ts';
import { buildKioskContent } from '../src/kioskContent.ts';
import { getSettings } from '../src/settingsStore.ts';
import { loginAs } from './authHelpers.ts';
import { englishOf, fakeHadeethEnc, fixture } from './support/fakeHadeethEnc.ts';

/** Quran and hadis translations by language: the bundled Malay (Tanzil) and English (QuranEnc) texts, English hadis, credits. */

const dirs: string[] = [];
const apps: FastifyInstance[] = [];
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
function tempDir(): string {
  const d = mkdtempSync(join(tmpdir(), 'content-lang-'));
  dirs.push(d);
  return d;
}

const AT = klInstant('2026-11-03', '12:00');
const MS_CREDIT = 'Terjemahan: Abdullah Muhammad Basmeih (Tanzil.net, kemas kini 7 Sep 2012)';
const EN_CREDIT = 'Translation: Noor International Center (QuranEnc.com, version 1.1.2)';
const FATIHAH_MS = [
  'Dengan nama Allah, Yang Maha Pemurah, lagi Maha Mengasihani.',
  'Segala puji tertentu bagi Allah, Tuhan yang memelihara dan mentadbirkan sekalian alam.',
  'Yang Maha Pemurah, lagi Maha Mengasihani.',
];
const FATIHAH_EN = [
  'In the name of Allāh, the Entirely Merciful, the Especially Merciful.',
  '[All] praise is [due] to Allāh, Lord of the worlds -',
  'The Entirely Merciful, the Especially Merciful,',
];
const sha256 = (file: string): string => createHash('sha256').update(readFileSync(file)).digest('hex');

/** A network that is not there: every request fails like a pulled cable. */
function offline(calls: string[] = []): typeof fetch {
  return (async (input: Parameters<typeof fetch>[0]) => {
    calls.push(String(input));
    throw new TypeError('fetch failed');
  }) as typeof fetch;
}

describe('the bundled texts, as their sources served them', () => {
  it('Tanzil ms.basmeih: unchanged file, 6236 lines of sura|aya|text in Malay, the terms header kept', () => {
    const file = join(BUNDLED_DIR, 'ms.basmeih');
    expect(sha256(file)).toBe('51548b7d7c65f36c4b26b58d81c9c994d96869d06577efb350968968b4ab01b6');
    const text = readFileSync(file, 'utf8');
    expect(text).not.toContain('\r');
    const rows = text.split('\n').filter((l) => /^\d+\|\d+\|/.test(l));
    expect(rows).toHaveLength(6236);
    for (const r of rows) expect(r.split('|')).toHaveLength(3);
    const per = new Map<number, number>();
    for (const r of rows) per.set(Number(r.split('|')[0]), (per.get(Number(r.split('|')[0])) ?? 0) + 1);
    AYAT_COUNTS.forEach((n, i) => expect(per.get(i + 1)).toBe(n));
    expect(rows.slice(0, 3)).toEqual(FATIHAH_MS.map((t, i) => `1|${i + 1}|${t}`));
    for (const line of ['#  Name: Basmeih', '#  Translator: Abdullah Muhammad Basmeih', '#  Language: Malay', '#  ID: ms.basmeih',
      '#  Last Update: September 7, 2012', '#  Source: Tanzil.net']) expect(text).toContain(line);
  });

  it('QuranEnc english_saheeh 1.1.2: whole, the Arabic text with every ayah, the title and version kept', () => {
    const file = join(BUNDLED_DIR, 'english_saheeh.json');
    expect(sha256(file)).toBe('1521d22c41ebce8681048158f2d76d8633e6588bbabc4f5470a92bf1233ad979');
    const q = loadQuranFile(file);
    expect(q).not.toBeNull();
    expect(q).toMatchObject({ key: 'english_saheeh', version: '1.1.2', title: 'English Translation - Noor International Center' });
    expect(countAyat(q!)).toBe(6236);
    expect(q!.surahs[1]!.ayat[0]!.arabic).toMatch(/^بِسۡمِ /); // bismi, as served (not normalised)
    expect(Object.values(q!.surahs).every((x) => x.ayat.every((y) => y.arabic.trim() !== ''))).toBe(true);
    expect(q!.surahs[1]!.ayat[0]!.translation).toBe('In the name of Allāh,[2] the Entirely Merciful, the Especially Merciful.[3]');
  });

  it('the Malay reader refuses a damaged or short copy', () => {
    const d = tempDir();
    expect(loadTanzilMalay(d)).toBeNull();
    const full = readFileSync(join(BUNDLED_DIR, 'ms.basmeih'), 'utf8');
    writeFileSync(join(d, 'ms.basmeih'), full.replace(/^1\|7\|.*\n/m, ''));
    expect(loadTanzilMalay(d)).toBeNull();
    writeFileSync(join(d, 'ms.basmeih'), full);
    expect(loadTanzilMalay(d)?.[0]?.slice(0, 3)).toEqual(FATIHAH_MS);
    // a Windows copy with CRLF line ends reads the same
    writeFileSync(join(d, 'ms.basmeih'), full.replace(/\n/g, '\r\n'));
    expect(loadTanzilMalay(d)?.[113]?.[5]).toBe('"(Iaitu pembisik dan penghasut) dari kalangan jin dan manusia".');
  });
});

describe('the Quran a Box reads', () => {
  it('an empty data folder still has the whole Quran: Arabic, the Tanzil Malay and the English', () => {
    const q = loadQuran(tempDir());
    expect(q).not.toBeNull();
    expect(countAyat(q!)).toBe(6236);
    expect(q).toMatchObject({ key: 'english_saheeh', version: '1.1.2', malaySource: 'ms.basmeih' });
    const card = getAyat(q!, 1, 1, 3);
    expect(card.malay).toEqual(FATIHAH_MS);
    // the footnote marks point to notes the TV does not show: they are left out of the card, the stored text keeps them
    expect(card.english).toEqual(FATIHAH_EN);
    expect(card.arabic[0]).toBe(loadQuranFile(join(BUNDLED_DIR, 'english_saheeh.json'))!.surahs[1]!.ayat[0]!.arabic);
  });

  it('a newer English text in the data folder is used over the bundled one; an older or partial one is not', () => {
    const dataDir = tempDir();
    const bundled = loadQuranFile(join(BUNDLED_DIR, 'english_saheeh.json'))!;
    const newer: QuranText = structuredClone(bundled);
    newer.version = '1.1.3';
    newer.surahs[1]!.ayat[0]!.translation = 'Newer English 1:1';
    saveQuran(dataDir, newer);
    const q = loadQuran(dataDir)!;
    expect(q.version).toBe('1.1.3');
    expect(getAyat(q, 1, 1, 1).english).toEqual(['Newer English 1:1']);
    expect(getAyat(q, 1, 1, 1).malay).toEqual([FATIHAH_MS[0]]);
    saveQuran(dataDir, { ...newer, version: '1.1.1' });
    expect(loadQuran(dataDir)!.version).toBe('1.1.2');
    saveQuran(dataDir, { ...newer, surahs: { 1: newer.surahs[1]! } });
    expect(loadQuran(dataDir)!.version).toBe('1.1.2');
  });

  it('with no bundle and no data, there is no Quran (the card stays away rather than empty)', () => {
    expect(loadQuran(tempDir(), tempDir())).toBeNull();
  });

  it('without the Malay file the English and Arabic still load; the Malay lines are empty', () => {
    const bundle = tempDir();
    copyFileSync(join(BUNDLED_DIR, 'english_saheeh.json'), join(bundle, 'english_saheeh.json'));
    const q = loadQuran(tempDir(), bundle)!;
    expect(q.malaySource).toBeUndefined();
    expect(getAyat(q, 1, 1, 1).malay).toEqual([]);
    expect(getAyat(q, 1, 1, 1).english).toEqual([FATIHAH_EN[0]]);
  });
});

describe('real check: a new Box with no internet', () => {
  it('the kiosk answer carries Al-Fatihah 1-3 in Malay with the Tanzil credit, and the English with its version, with the network off', async () => {
    const dataDir = tempDir();
    const calls: string[] = [];
    const app = buildApp(join(dataDir, 'test.db'), { now: () => AT, dataDir, fetchImpl: offline(calls) });
    apps.push(app);
    const res = await app.inject({ method: 'GET', url: '/api/kiosk/content' });
    expect(res.statusCode).toBe(200);
    const content = (res.json() as { content: KioskContent }).content;
    expect(content.ayat.today).toMatchObject({ surah: 1, ayatFrom: 1, ayatTo: 3, malay: FATIHAH_MS, english: FATIHAH_EN });
    expect(content.ayat.today!.arabic).toHaveLength(3);
    expect(content.ayat.tomorrow).toMatchObject({ surah: 1, ayatFrom: 4, ayatTo: 6 });
    expect(content.credits.translation).toBe(MS_CREDIT);
    expect(content.credits.translationEn).toBe(EN_CREDIT);
    expect(calls).toEqual([]);
  });
});

describe('Quran status for the app', () => {
  it('present from the bundle, with each translation, its source and its credit in BM and English', async () => {
    const app = Fastify();
    app.decorateRequest('tenant', null);
    app.addHook('onRequest', async (request) => {
      request.tenant = { surauId: 'sdm' };
    });
    registerIslamicRoutes(app, { dataDir: tempDir(), fetchImpl: offline(), getReciter: () => 'Husary_64kbps', getCacheMaxMb: () => 300 });
    apps.push(app);
    await app.ready();
    const body = (await app.inject({ method: 'GET', url: '/api/islamic/status' })).json() as { quran: Record<string, unknown> };
    expect(body.quran).toMatchObject({ present: true, version: '1.1.2', ayatCount: 6236 });
    expect(body.quran.translations).toEqual([
      {
        lang: 'ms', source: 'Tanzil.net', id: 'ms.basmeih', updated: '2012-09-07',
        credit: { ms: MS_CREDIT, en: 'Translation: Abdullah Muhammad Basmeih (Tanzil.net, updated 7 Sep 2012)' },
      },
      {
        lang: 'en', source: 'QuranEnc.com', id: 'english_saheeh', version: '1.1.2', bundled: true,
        credit: { ms: 'Terjemahan bahasa Inggeris: Noor International Center (QuranEnc.com, versi 1.1.2)', en: EN_CREDIT },
      },
    ]);
  });
});

describe('the English Quran is kept current from QuranEnc', () => {
  const wait = async (ok: () => boolean, ms = 4000): Promise<void> => {
    for (let t = 0; t < ms && !ok(); t += 10) await new Promise((r) => setTimeout(r, 10));
  };
  const json = (body: unknown): Response => new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
  /** QuranEnc listing english_saheeh at `version`; every surah answers whole. */
  function quranEnc(version: string, seen: { list: number; sura: number }): typeof fetch {
    return async (input) => {
      const url = String(input);
      const m = /\/translation\/sura\/english_saheeh\/(\d+)$/.exec(url);
      if (m) {
        seen.sura += 1;
        const s = Number(m[1]);
        const result = Array.from({ length: AYAT_COUNTS[s - 1] ?? 0 }, (_v, i) => ({
          id: `${s}-${i + 1}`, sura: String(s), aya: String(i + 1), arabic_text: `ar ${s}:${i + 1}`, translation: `en ${version} ${s}:${i + 1}`, footnotes: null,
        }));
        return json({ result });
      }
      if (url.endsWith('/translations/list')) {
        seen.list += 1;
        return json({ translations: [{ key: 'english_saheeh', version, title: 'English Translation - Noor International Center' }] });
      }
      return new Response('', { status: 404 });
    };
  }
  async function build(dataDir: string, fetchImpl: typeof fetch, isLive: () => boolean = () => false) {
    const app = Fastify();
    const logs: string[] = [];
    registerIslamicRoutes(app, {
      dataDir, fetchImpl, getReciter: () => 'Husary_64kbps', getCacheMaxMb: () => 300, quranPauseMs: 0,
      logChange: (actor, action, detail) => logs.push(`${actor} ${action} ${detail}`),
      autoQuran: { firstMs: 10, everyMs: 30, retryMs: 20, checkEveryMs: 60_000, isLive },
    });
    apps.push(app);
    await app.ready();
    return { app, logs };
  }

  it('the same version listed: one list request, no download', async () => {
    const dataDir = tempDir();
    const seen = { list: 0, sura: 0 };
    await build(dataDir, quranEnc('1.1.2', seen));
    await wait(() => seen.list > 0);
    await new Promise((r) => setTimeout(r, 120));
    expect(seen).toEqual({ list: 1, sura: 0 });
    expect(loadQuran(dataDir)!.version).toBe('1.1.2');
  });

  it('a newer version listed: the whole text is downloaded once, saved, and used from then on', async () => {
    const dataDir = tempDir();
    const seen = { list: 0, sura: 0 };
    const { logs } = await build(dataDir, quranEnc('1.1.3', seen));
    await wait(() => loadQuran(dataDir)?.version === '1.1.3');
    await new Promise((r) => setTimeout(r, 120));
    expect(seen.sura).toBe(114);
    expect(getAyat(loadQuran(dataDir)!, 1, 1, 1).english).toEqual(['en 1.1.3 1:1']);
    expect(getAyat(loadQuran(dataDir)!, 1, 1, 1).malay).toEqual([FATIHAH_MS[0]]);
    expect(logs).toEqual(['system:quran-auto islamic.fetch quran']);
  });

  it('never beside a live: no request at all while one runs', async () => {
    const seen = { list: 0, sura: 0 };
    await build(tempDir(), quranEnc('1.1.3', seen), () => true);
    await new Promise((r) => setTimeout(r, 150));
    expect(seen).toEqual({ list: 0, sura: 0 });
  });

  it('a download cut by a live is tried again after retryMs, not after the long interval', async () => {
    const seen = { list: 0, sura: 0 };
    let over = false;
    const isLive = (): boolean => {
      if (over) return false;
      if (seen.sura < 3) return false;
      setTimeout(() => void (over = true), 30);
      return true;
    };
    const app = Fastify();
    registerIslamicRoutes(app, {
      dataDir: tempDir(), fetchImpl: quranEnc('1.1.3', seen), getReciter: () => 'Husary_64kbps', getCacheMaxMb: () => 300, quranPauseMs: 0,
      autoQuran: { firstMs: 10, everyMs: 60_000, retryMs: 20, checkEveryMs: 60_000, isLive },
    });
    apps.push(app);
    await app.ready();
    await wait(() => seen.list >= 2);
    expect(seen.list).toBeGreaterThanOrEqual(2);
  });

  it('no internet: nothing is saved, the bundled text stays, and it asks again later', async () => {
    const dataDir = tempDir();
    const calls: string[] = [];
    await build(dataDir, offline(calls));
    await wait(() => calls.length >= 3);
    expect(calls.length).toBeGreaterThanOrEqual(3);
    expect(loadQuran(dataDir)!.version).toBe('1.1.2');
  });
});

// ---- hadis: English beside Malay ----

const BASE = 'https://hadeethenc.com/api/v1';
const HAT = new Date('2026-11-09T01:00:00.000Z');

describe('HadeethEnc in English', () => {
  it('one(id, "en") asks language=en and reads the English text; the Arabic, grade and digest fields stay the Arabic ones', async () => {
    const fake = fakeHadeethEnc();
    const he = createHadeethEnc(fake.fetch, BASE);
    const en = await he.one('66512', 'en');
    expect(fake.calls.at(-1)).toBe(`${BASE}/hadeeths/one/?language=en&id=66512`);
    expect(en.textMs).toBe('English 66512: the text of the hadis.');
    expect(en.introMs).toBe('English 66512:');
    expect(en.gradeAr).toBe('صحيح');
    const ms = await he.one('66512');
    expect(fake.calls.at(-1)).toBe(`${BASE}/hadeeths/one/?language=ms&id=66512`);
    expect(en.textAr).toBe(ms.textAr);
  });

  it('a hadis with no English translation is source_gone for English (a 404, or a list of translations without en)', async () => {
    const fake = fakeHadeethEnc();
    const he = createHadeethEnc(fake.fetch, BASE);
    await expect(he.one('66513', 'en')).rejects.toMatchObject({ code: 'source_gone' });
    fake.oneEn.set('66513', { ...englishOf(fixture('one-66513')), translations: ['ms'] });
    await expect(he.one('66513', 'en')).rejects.toBeInstanceOf(HadeethEncError);
    await expect(he.one('66513', 'en')).rejects.toMatchObject({ code: 'source_gone' });
  });

  it('the English text of a hadis is kept in the catalog apart from the Malay one', async () => {
    const fake = fakeHadeethEnc();
    const app = buildApp(join(tempDir(), 'test.db'), { now: () => HAT, fetchImpl: fake.fetch });
    apps.push(app);
    const he = createHadeethEnc(fake.fetch, BASE);
    upsertHadith(app.surau.db, await he.one('66512'), HAT.toISOString());
    upsertHadith(app.surau.db, await he.one('66512', 'en'), HAT.toISOString(), 'en');
    expect(getHadith(app.surau.db, '66512')?.textMs).toMatch(/^Daripada/);
    expect(getHadith(app.surau.db, '66512', 'en')?.textMs).toBe('English 66512: the text of the hadis.');
    // the Malay browse never shows an English row
    const n = app.surau.db.prepare("SELECT COUNT(*) AS n FROM hadis_catalog WHERE provider = 'hadeethenc'").get()?.n;
    expect(Number(n)).toBe(1);
  });
});

describe('a saved hadis carries both translations', () => {
  async function setup(fake = fakeHadeethEnc()) {
    const dir = tempDir();
    const app = buildApp(join(dir, 'test.db'), { now: () => HAT, fetchImpl: fake.fetch, dataDir: dir });
    apps.push(app);
    return { app, fake, dir, admin: await loginAs(app, 'admin') };
  }
  const add = (c: Awaited<ReturnType<typeof setup>>, id: string) =>
    c.app.inject({ method: 'POST', url: '/api/hadis/add', headers: c.admin.headers, payload: { provider: 'hadeethenc', id } });

  it('add stores the Malay and the English text, the English opening sentence too', async () => {
    const c = await setup();
    const res = await add(c, '66512');
    expect(res.statusCode).toBe(201);
    const item = getItem(c.app.surau.db, 'hadis', 'hadeethenc-66512', 'sdm')!;
    expect(item.textMs).toMatch(/^Daripada/);
    expect(item.textEn).toBe('English 66512: the text of the hadis.');
    expect(item.introEn).toBe('English 66512:');
    expect(c.fake.calls.filter((u) => u.includes('language=en'))).toHaveLength(1);
  });

  it('a hadis with no English is added with the Malay alone', async () => {
    const c = await setup();
    c.fake.oneEn.delete('66512');
    expect((await add(c, '66512')).statusCode).toBe(201);
    const item = getItem(c.app.surau.db, 'hadis', 'hadeethenc-66512', 'sdm')!;
    expect(item.textEn).toBeUndefined();
    expect(item.textMs).toMatch(/^Daripada/);
  });

  it('with no internet, a hadis in the catalog is added with its English from the catalog', async () => {
    const c = await setup();
    const he = createHadeethEnc(c.fake.fetch, BASE);
    upsertHadith(c.app.surau.db, await he.one('66512'), HAT.toISOString());
    upsertHadith(c.app.surau.db, await he.one('66512', 'en'), HAT.toISOString(), 'en');
    c.fake.offline = true;
    expect((await add(c, '66512')).statusCode).toBe(201);
    expect(getItem(c.app.surau.db, 'hadis', 'hadeethenc-66512', 'sdm')?.textEn).toBe('English 66512: the text of the hadis.');
  });

  it('the TV answer carries the English beside the Malay', async () => {
    const c = await setup();
    await add(c, '66512');
    const db = c.app.surau.db;
    const s = { ...getSettings(db, 'sdm'), hadis: { ...getSettings(db, 'sdm').hadis, changeEvery: 'card' as const } };
    const [h] = buildKioskContent(db, c.dir, HAT, s, 'sdm').hadisToday;
    expect(h).toMatchObject({ textEn: 'English 66512: the text of the hadis.', introEn: 'English 66512:' });
    expect(h!.textMs).toMatch(/^Daripada/);
  });

  it('nobody but the Box may write the English text of a HadeethEnc hadis', async () => {
    const c = await setup();
    await add(c, '66512');
    const db = c.app.surau.db;
    const item = getItem(db, 'hadis', 'hadeethenc-66512', 'sdm')!;
    const { updatedAt: _a, updatedBy: _b, ...rest } = item;
    expect(() => putItem(db, 'hadis', { ...rest, textEn: 'Forged' }, 'phone', undefined, 'sdm')).toThrow(ContentError);
    expect(getItem(db, 'hadis', 'hadeethenc-66512', 'sdm')?.textEn).toBe('English 66512: the text of the hadis.');
  });

  it('the content schema keeps textEn and introEn of a hadis', () => {
    const v = validateContent('hadis', { textMs: 'Teks', source: 'Riwayat Muslim', textEn: 'Text', introEn: 'Intro' });
    expect(v.ok && v.value).toMatchObject({ textEn: 'Text', introEn: 'Intro' });
  });
});

describe('the crawl and the weekly check, per language', () => {
  const noSleep = async (): Promise<void> => undefined;

  it('after the Malay crawl, the English text of each catalogued hadis is read once; a second run within 30 days asks nothing in English', async () => {
    const fake = fakeHadeethEnc();
    // every category answers (empty), two list the recorded hadis
    const cats = fixture('categories-list') as unknown as { id: string; parent_id: string | null }[];
    for (const c of cats) fake.lists.set(c.id, []);
    const [l1, l2] = cats.filter((c) => !cats.some((d) => d.parent_id === c.id)).map((c) => c.id) as [string, string];
    fake.lists.set(l1, ['66512']);
    fake.lists.set(l2, ['66513']);
    const app = buildApp(join(tempDir(), 'test.db'), { now: () => HAT, fetchImpl: fake.fetch });
    apps.push(app);
    const db = app.surau.db;
    const run = async (): Promise<void> => {
      const job = createCatalogJob({ db, client: createHadeethEnc(fake.fetch, BASE), now: () => HAT, pauseMs: 0, sleep: noSleep });
      const j = job.start();
      if (j === 'busy') throw new Error('busy');
      for (let i = 0; i < 400 && job.status(j.id)?.state === 'running'; i++) await new Promise((r) => setTimeout(r, 5));
      expect(job.status(j.id)?.error).toBeUndefined();
      expect(job.status(j.id)).toMatchObject({ state: 'done' });
    };
    await run();
    const en = fake.calls.filter((u) => u.includes('language=en'));
    // two hadis in the Malay catalog: one English text read for each (66513 has none)
    expect(en.sort()).toEqual([`${BASE}/hadeeths/one/?language=en&id=66512`, `${BASE}/hadeeths/one/?language=en&id=66513`]);
    expect(getHadith(db, '66512', 'en')?.textMs).toBe('English 66512: the text of the hadis.');
    expect(getHadith(db, '66513', 'en')).toBeNull();
    fake.calls.length = 0;
    await run();
    expect(fake.calls.filter((u) => u.includes('language=en'))).toEqual([]);
  });

  it('the weekly check fills a missing English text in place, flags a changed one for the Pentadbir, and accept applies it', async () => {
    const fake = fakeHadeethEnc();
    const dir = tempDir();
    const app = buildApp(join(dir, 'test.db'), { now: () => HAT, fetchImpl: fake.fetch, dataDir: dir });
    apps.push(app);
    const db = app.surau.db;
    const admin = await loginAs(app, 'admin');
    // saved before this release: no English
    const he = createHadeethEnc(fake.fetch, BASE);
    const built = buildProviderItem(await he.one('66512'), HAT.toISOString());
    if (!built.ok) throw new Error('build');
    putProviderItem(db, built.item, 'a', 'sdm');
    const check = () => checkProviderUpdates(db, he, () => HAT, undefined, { pauseMs: 0 }, 'sdm');

    expect(await check()).toEqual({ checked: 1, changed: 0 });
    expect(getItem(db, 'hadis', 'hadeethenc-66512', 'sdm')?.textEn).toBe('English 66512: the text of the hadis.');
    expect(db.prepare('SELECT COUNT(*) AS n FROM hadis_source_updates').get()?.n).toBe(0);

    fake.oneEn.set('66512', englishOf(fixture('one-66512'), 'English 66512: a corrected text.'));
    expect(await check()).toEqual({ checked: 1, changed: 1 });
    expect(getItem(db, 'hadis', 'hadeethenc-66512', 'sdm')?.textEn).toBe('English 66512: the text of the hadis.');
    const ups = (await app.inject({ method: 'GET', url: '/api/hadis/updates', headers: admin.headers })).json() as { updates: { changed: string[]; preview: Record<string, string> }[] };
    expect(ups.updates[0]?.changed).toEqual(['textEn']);
    expect(ups.updates[0]?.preview.textEn).toBe('English 66512: a corrected text.');
    const acc = await app.inject({ method: 'POST', url: '/api/hadis/hadeethenc-66512/accept-update', headers: admin.headers });
    expect(acc.statusCode).toBe(200);
    expect(getItem(db, 'hadis', 'hadeethenc-66512', 'sdm')?.textEn).toBe('English 66512: a corrected text.');
    expect(await check()).toEqual({ checked: 1, changed: 0 });
  });
});
