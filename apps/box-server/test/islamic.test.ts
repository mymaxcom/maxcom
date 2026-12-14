import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import Fastify from 'fastify';
import { SURAHS } from '@surau/core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fetchEveryAyahSurah, fetchQuranEnc } from '../src/islamic/fetch.ts';

/** No pause between surahs: the real 200 ms would make every full fetch in these tests take 23 s. */
const FAST = { pauseMs: 0 };
import {
  AYAT_COUNTS,
  DAILY_CHUNKS,
  DAILY_RANGES,
  dailyChunk,
  SURAH_NAMES,
  ayatForDay,
  getAyat,
  countAyat,
  loadQuran,
  saveQuran,
} from '../src/islamic/quranStore.ts';
import type { QuranText } from '../src/islamic/quranStore.ts';
import { registerIslamicRoutes } from '../src/islamic/routes.ts';
import { runCli } from '../src/cli/fetchIslamic.ts';
import { ayatDailyAnchor } from '../src/kioskContent.ts';
import { DatabaseSync } from 'node:sqlite';
import { buildApp } from '../src/app.ts';
import { FOLLOW_REL } from '../src/link/setAside.ts';

interface Row { id: string; sura: string; aya: string; arabic_text: string; translation: string; footnotes: null }
const fixture = JSON.parse(
  readFileSync(new URL('./fixtures/quranenc-sura-2.json', import.meta.url), 'utf8'),
) as { result: Row[] };
const found = fixture.result.find((r) => r.aya === '255');
if (!found) throw new Error('fixture lacks 2:255');
const ayat255: Row = found;

const json = (body: unknown): Response =>
  new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });

/** Fake QuranEnc: every surah answers with the 5-ayat fixture excerpt. */
const fixtureFetch: typeof fetch = async (input) => {
  const url = String(input);
  if (url.includes('/translation/sura/')) return json(fixture);
  return json({ translations: [] });
};

/** Fake QuranEnc serving a complete 6236-ayat set (2:255 is the real fixture row). */
function completeFetch(counter?: { n: number }): typeof fetch {
  return async (input) => {
    const url = String(input);
    const m = /\/translation\/sura\/([a-z_]+)\/(\d+)$/.exec(url);
    if (m) {
      if (counter) counter.n += 1;
      const surah = Number(m[2]);
      const count = AYAT_COUNTS[surah - 1] ?? 0;
      const result: Row[] = [];
      for (let aya = 1; aya <= count; aya += 1) {
        result.push(
          surah === 2 && aya === 255
            ? ayat255
            : { id: `${surah}-${aya}`, sura: String(surah), aya: String(aya), arabic_text: `ar ${surah}:${aya}`, translation: `ms ${surah}:${aya}`, footnotes: null },
        );
      }
      return json({ result });
    }
    if (url.endsWith('/translations/list')) {
      return json({ translations: [{ key: 'english_saheeh', version: '1.0.9', title: 'English Translation - Noor International Center' }] });
    }
    return new Response('not found', { status: 404 });
  };
}

const mp3 = (bytes: number): Uint8Array => {
  const b = new Uint8Array(bytes);
  b[0] = 0xff;
  b[1] = 0xf3;
  return b;
};

function audioFetch(perFile: number, calls?: string[]): typeof fetch {
  return async (input) => {
    const url = String(input);
    if (url.endsWith('/recitations.js')) {
      return json({ '19': { subfolder: 'Husary_64kbps', name: 'Husary', bitrate: '64kbps' } });
    }
    if (/\/\d{6}\.mp3$/.test(url)) {
      calls?.push(url);
      return new Response(mp3(perFile), { status: 200, headers: { 'content-type': 'audio/mpeg' } });
    }
    return new Response('nope', { status: 404 });
  };
}

let dir: string;
/** An empty folder for the shipped texts: these tests are about the QuranEnc file in the data folder alone. */
let noBundle: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'surau-islamic-'));
  noBundle = mkdtempSync(join(tmpdir(), 'surau-nobundle-'));
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
  rmSync(noBundle, { recursive: true, force: true });
});

describe('constants', () => {
  it('has 114 surahs, 6236 ayat, names for all, and 60 valid daily ranges', () => {
    expect(AYAT_COUNTS).toHaveLength(114);
    expect(AYAT_COUNTS.reduce((a, b) => a + b, 0)).toBe(6236);
    expect(SURAH_NAMES).toHaveLength(114);
    // one source: the box reads the same core table the app is generated from
    SURAHS.forEach((s, i) => {
      expect(AYAT_COUNTS[i]).toBe(s.ayat);
      expect(SURAH_NAMES[i]).toEqual([s.nameAr, s.nameMs]);
    });
    expect(DAILY_RANGES).toHaveLength(60);
    for (const [s, from, to] of DAILY_RANGES) {
      expect(from).toBeGreaterThanOrEqual(1);
      expect(to).toBeGreaterThanOrEqual(from);
      expect(to).toBeLessThanOrEqual(AYAT_COUNTS[s - 1] ?? 0);
    }
  });
});

describe('fetchQuranEnc', () => {
  it('throws incomplete when a surah comes back with only the 5-ayat excerpt', async () => {
    await expect(fetchQuranEnc(fixtureFetch, undefined, undefined, undefined, FAST)).rejects.toThrow(/incomplete/);
  });

  it('stores a complete set verbatim with the listed version', async () => {
    const calls = { n: 0 };
    const q = await fetchQuranEnc(completeFetch(calls), undefined, undefined, undefined, FAST);
    expect(calls.n).toBe(114);
    expect(q.version).toBe('1.0.9');
    expect(q.surahs[2]?.ayat[254]?.aya).toBe(255);
    expect(q.surahs[2]?.ayat[254]?.translation).toBe(ayat255.translation);
    expect(q.surahs[2]?.ayat[254]?.arabic).toBe(ayat255.arabic_text);
    expect(q.surahs[2]?.nameMs).toBe('Al-Baqarah');
    expect(q.surahs[114]?.ayat).toHaveLength(6);
  });

  it('rejects an unsafe translation key before any request', async () => {
    let called = false;
    const spy: typeof fetch = async () => {
      called = true;
      return json({});
    };
    await expect(fetchQuranEnc(spy, '../x')).rejects.toThrow(/invalid translation key/);
    expect(called).toBe(false);
  });

  it('keeps a translation that is missing from the service list usable, with an unknown (null) version', async () => {
    const inner = completeFetch();
    // like the real list for malay_basumayyah on 9 Dec: other translations, but not the one fetched
    const noList: typeof fetch = async (input, init) =>
      String(input).endsWith('/translations/list')
        ? json({ translations: [{ key: 'english_rwwad', version: '1.2.3', title: 'Rowwad' }] })
        : inner(input, init);
    const q = await fetchQuranEnc(noList, undefined, undefined, undefined, FAST);
    expect(q.version).toBeNull();
    expect(q.title).toMatch(/Noor International Center/);
  });

  it('retries a surah once: a single refused answer for surah 57 does not fail the download', async () => {
    const inner = completeFetch();
    let failed = 0;
    const flaky: typeof fetch = async (input, init) => {
      if (String(input).endsWith('/translation/sura/english_saheeh/57') && failed < 1) {
        failed += 1;
        return new Response('busy', { status: 503 });
      }
      return inner(input, init);
    };
    const q = await fetchQuranEnc(flaky, undefined, undefined, undefined, FAST);
    expect(failed).toBe(1);
    expect(countAyat(q)).toBe(6236);
  });

  it('fails (all or nothing) when a surah is refused twice', async () => {
    const inner = completeFetch();
    const dead: typeof fetch = async (input, init) =>
      String(input).endsWith('/translation/sura/english_saheeh/57') ? new Response('busy', { status: 503 }) : inner(input, init);
    await expect(fetchQuranEnc(dead, undefined, undefined, undefined, FAST)).rejects.toThrow(/HTTP 503/);
  });

  it('waits between surahs and before the retry (200 ms by default)', async () => {
    const inner = completeFetch();
    const times: number[] = [];
    const timed: typeof fetch = async (input, init) => {
      if (/\/translation\/sura\//.test(String(input))) times.push(Date.now());
      return inner(input, init);
    };
    const q = fetchQuranEnc(timed, undefined, undefined, undefined, { pauseMs: 5, stopIf: () => times.length >= 6 });
    await expect(q).rejects.toThrow(/paused/);
    for (let i = 1; i < times.length; i += 1) expect(times[i]! - times[i - 1]!).toBeGreaterThanOrEqual(4);
  });
});

describe('quranStore', () => {
  let quran: QuranText;
  beforeEach(async () => {
    quran = await fetchQuranEnc(completeFetch(), undefined, undefined, undefined, FAST);
  });

  it('round-trips through saveQuran and loadQuran', () => {
    expect(loadQuran(dir, noBundle)).toBeNull();
    saveQuran(dir, quran);
    const back = loadQuran(dir, noBundle);
    expect(back?.version).toBe('1.0.9');
    expect(back?.surahs[2]?.ayat).toHaveLength(286);
  });

  it('ayatForDay daily is stable per date and differs on the next day', () => {
    const s = { pick: 'daily' as const, surah: 2, ayatFrom: 255, ayatTo: 255 };
    const a = ayatForDay(quran, s, '2026-11-03', '2026-11-01');
    expect(a).not.toBeNull();
    expect(ayatForDay(quran, s, '2026-11-03', '2026-11-01')).toEqual(a);
    expect(ayatForDay(quran, s, '2026-11-04', '2026-11-01')).not.toEqual(a);
  });

  it('ayatForDay daily reads the Quran in order from the anchor day, up to 3 verses, never across a surah end', () => {
    const s = { pick: 'daily' as const, surah: 2, ayatFrom: 255, ayatTo: 255 };
    const anchor = '2026-11-19';
    const day = (n: number): string => new Date(Date.UTC(2026, 10, 19 + n)).toISOString().slice(0, 10);
    const at = (n: number) => {
      const c = ayatForDay(quran, s, day(n), anchor);
      return c === null ? null : [c.surah, c.ayatFrom, c.ayatTo];
    };
    expect(at(0)).toEqual([1, 1, 3]);
    expect(at(1)).toEqual([1, 4, 6]);
    expect(at(2)).toEqual([1, 7, 7]);
    expect(at(3)).toEqual([2, 1, 3]);
    expect(at(4)).toEqual([2, 4, 6]);
    // Al-Baqarah has 286 verses: 96 chunks, the last 286 alone; then Ali Imran 1-3
    expect(at(3 + 95)).toEqual([2, 286, 286]);
    expect(at(3 + 96)).toEqual([3, 1, 3]);
    // the whole Quran, then Al-Fatihah again
    const total = DAILY_CHUNKS.length;
    expect(total).toBe(SURAHS.reduce((n, x) => n + Math.ceil(x.ayat / 3), 0));
    expect(DAILY_CHUNKS[total - 1]).toEqual([114, 4, 6]);
    expect(at(total - 1)).toEqual([114, 4, 6]);
    expect(at(total)).toEqual([1, 1, 3]);
    // every verse once, in order
    let expected = 0;
    for (const [surah, from, to] of DAILY_CHUNKS) {
      expect(to - from).toBeLessThanOrEqual(2);
      expect(to).toBeLessThanOrEqual(AYAT_COUNTS[surah - 1]!);
      expected += to - from + 1;
    }
    expect(expected).toBe(6236);
    expect(dailyChunk(anchor, day(-1))).toEqual(DAILY_CHUNKS[total - 1]);
  });

  it('the daily anchor is stored once per surau and read back (restart, the whole day, the next day)', () => {
    const db = new DatabaseSync(':memory:');
    db.exec('CREATE TABLE sync_state (key TEXT PRIMARY KEY, value TEXT)');
    expect(ayatDailyAnchor(db, 'sdm', '2026-11-19')).toBe('2026-11-19');
    expect(ayatDailyAnchor(db, 'sdm', '2026-11-19')).toBe('2026-11-19');
    expect(ayatDailyAnchor(db, 'sdm', '2026-11-25')).toBe('2026-11-19');
    expect(ayatDailyAnchor(db, 'kolej', '2026-11-25')).toBe('2026-11-25');
    db.close();
  });

  it('ayatForDay random is seeded by the date', () => {
    const s = { pick: 'random' as const, surah: 2, ayatFrom: 255, ayatTo: 255 };
    expect(ayatForDay(quran, s, '2026-11-03')).toEqual(ayatForDay(quran, s, '2026-11-03'));
    const days = new Set<string>();
    for (let d = 1; d <= 20; d += 1) {
      const c = ayatForDay(quran, s, `2026-11-${String(d).padStart(2, '0')}`);
      days.add(`${c?.surah}:${c?.ayatFrom}`);
    }
    expect(days.size).toBeGreaterThan(10);
  });

  it('manual 2:255 returns one Arabic string with the verbatim text and credit version', async () => {
    const real = { ...quran, surahs: { ...quran.surahs } };
    const baq = real.surahs[2];
    if (!baq) throw new Error('no surah 2');
    real.surahs[2] = { ...baq, ayat: baq.ayat.map((a) => (a.aya === 255 ? { aya: 255, arabic: ayat255.arabic_text, translation: ayat255.translation } : a)) };
    const card = ayatForDay(real, { pick: 'manual', surah: 2, ayatFrom: 255, ayatTo: 255 }, '2026-11-03');
    expect(card?.arabic).toHaveLength(1);
    // Allah, with the mark order QuranEnc serves (shadda before fatha); never normalised.
    expect(card?.arabic[0]).toContain('ٱللَّهُ');
    expect(card?.malay[0]).toBe(ayat255.translation);
    expect(card?.translationVersion).toBe('1.0.9');
    expect(card?.surahNameAr).toBe('البقرة');
  });

  it('cuts ranges longer than 3 ayat (old stored 4 to 5 verse ranges, long curated passages) and returns null for an uncached surah', () => {
    const card = ayatForDay(quran, { pick: 'manual', surah: 2, ayatFrom: 1, ayatTo: 30 }, '2026-11-03');
    expect(card?.ayatFrom).toBe(1);
    expect(card?.ayatTo).toBe(3);
    expect(card?.arabic).toHaveLength(3);
    const old5 = ayatForDay(quran, { pick: 'manual', surah: 2, ayatFrom: 10, ayatTo: 14 }, '2026-11-03');
    expect([old5?.ayatFrom, old5?.ayatTo]).toEqual([10, 12]);
    for (let d = 0; d < DAILY_RANGES.length; d += 1) {
      const day = new Date(Date.UTC(2026, 0, 1 + d)).toISOString().slice(0, 10);
      const c = ayatForDay(quran, { pick: 'daily', surah: 2, ayatFrom: 1, ayatTo: 1 }, day);
      if (c) expect(c.ayatTo - c.ayatFrom).toBeLessThanOrEqual(2);
    }
    const partial: QuranText = { ...quran, surahs: { 1: quran.surahs[1] as QuranText['surahs'][number] } };
    expect(ayatForDay(partial, { pick: 'manual', surah: 2, ayatFrom: 1, ayatTo: 2 }, '2026-11-03')).toBeNull();
    expect(() => getAyat(partial, 2, 1, 2)).toThrow();
  });
});

describe('fetchEveryAyahSurah', () => {
  it('writes 110 files and index.json, and a second run fetches nothing', async () => {
    const calls: string[] = [];
    const out = await fetchEveryAyahSurah(audioFetch(1024, calls), dir, 'Husary_64kbps', 18, 110);
    expect(out.bytes).toBe(110 * 1024);
    expect(calls).toHaveLength(110);
    expect(calls[0]).toBe('https://everyayah.com/data/Husary_64kbps/018001.mp3');
    const folder = join(dir, 'islamic', 'audio', 'Husary_64kbps', '18');
    const files = readdirSync(folder).filter((f) => f.endsWith('.mp3'));
    expect(files).toHaveLength(110);
    expect(files).toContain('001.mp3');
    expect(files).toContain('110.mp3');
    const index = JSON.parse(readFileSync(join(folder, 'index.json'), 'utf8')) as Record<string, unknown>;
    expect(index).toMatchObject({ reciter: 'Husary_64kbps', reciterName: 'Husary', surah: 18, ayatCount: 110, bytes: 110 * 1024 });
    expect(typeof index.fetchedAt).toBe('string');

    calls.length = 0;
    await fetchEveryAyahSurah(audioFetch(1024, calls), dir, 'Husary_64kbps', 18, 110);
    expect(calls).toHaveLength(0);
  });

  it('resumes: only the missing files are fetched', async () => {
    const calls: string[] = [];
    await fetchEveryAyahSurah(audioFetch(1024, calls), dir, 'Husary_64kbps', 18, 110);
    const folder = join(dir, 'islamic', 'audio', 'Husary_64kbps', '18');
    rmSync(join(folder, '005.mp3'));
    rmSync(join(folder, 'index.json'));
    calls.length = 0;
    await fetchEveryAyahSurah(audioFetch(1024, calls), dir, 'Husary_64kbps', 18, 110);
    expect(calls).toEqual(['https://everyayah.com/data/Husary_64kbps/018005.mp3']);
  });

  it('rejects before writing when the projected cache exceeds cacheMaxMb', async () => {
    await expect(
      fetchEveryAyahSurah(audioFetch(1024 * 1024), dir, 'Husary_64kbps', 18, 110, undefined, { cacheMaxMb: 50 }),
    ).rejects.toThrow(/cacheMaxMb/);
    expect(existsSync(join(dir, 'islamic', 'audio', 'Husary_64kbps', '18'))).toBe(false);
  });

  it('refuses a wrong ayat count, a bad reciter and non-MP3 data', async () => {
    await expect(fetchEveryAyahSurah(audioFetch(1024), dir, 'Husary_64kbps', 18, 99)).rejects.toThrow(/110 ayat/);
    await expect(fetchEveryAyahSurah(audioFetch(1024), dir, '../etc', 18, 110)).rejects.toThrow(/invalid reciter/);
    const html: typeof fetch = async () => new Response('<html>', { status: 200 });
    await expect(fetchEveryAyahSurah(html, dir, 'Husary_64kbps', 112, 4)).rejects.toThrow(/not an MP3/);
  });
});

describe('islamic routes', () => {
  async function build(
    fetchImpl: typeof fetch = completeFetch(),
    cacheMaxMb = 300,
    extra: Partial<Parameters<typeof registerIslamicRoutes>[1]> = {},
  ) {
    const app = Fastify();
    // the authorisation hook of the real app gives every tenant route its surau; this bare app plays that part
    app.decorateRequest('tenant', null);
    app.addHook('onRequest', async (request) => {
      request.tenant = { surauId: 'sdm' };
    });
    const logs: string[] = [];
    registerIslamicRoutes(app, {
      dataDir: dir,
      fetchImpl,
      getReciter: () => 'Husary_64kbps',
      getCacheMaxMb: () => cacheMaxMb,
      logChange: (actor, action, detail) => logs.push(`${actor} ${action} ${detail}`),
      quranPauseMs: 0,
      bundleDir: noBundle,
      ...extra,
    });
    await app.ready();
    return { app, logs };
  }

  async function waitJob(app: Awaited<ReturnType<typeof build>>['app'], id: string) {
    for (let i = 0; i < 200; i += 1) {
      const res = await app.inject({ method: 'GET', url: `/api/islamic/jobs/${id}` });
      const body = res.json() as { state: string; progress: number; error?: string };
      if (body.state !== 'running') return body;
      await new Promise((r) => setTimeout(r, 10));
    }
    throw new Error('job did not finish');
  }

  it('status on an empty data dir: no quran, no audio', async () => {
    const { app } = await build();
    const res = await app.inject({ method: 'GET', url: '/api/islamic/status' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({
      quran: { present: false },
      audio: { reciter: 'Husary_64kbps', surahs: [], bytes: 0, cacheMaxMb: 300 },
    });
    await app.close();
  });

  it('fetches the quran as a job, logs the actor, then reports it present', async () => {
    const { app, logs } = await build();
    const res = await app.inject({ method: 'POST', url: '/api/islamic/fetch', payload: { what: 'quran' } });
    expect(res.statusCode).toBe(202);
    const { jobId } = res.json() as { jobId: string };
    const done = await waitJob(app, jobId);
    expect(done).toMatchObject({ state: 'done', progress: 1 });
    const status = (await app.inject({ method: 'GET', url: '/api/islamic/status' })).json() as { quran: Record<string, unknown> };
    expect(status.quran).toMatchObject({ present: true, version: '1.0.9', ayatCount: 6236 });
    expect(logs).toEqual(['local islamic.fetch quran']);
    await app.close();
  });

  it('status says absent for a partial file (5 surahs), never present', async () => {
    const full = await fetchQuranEnc(completeFetch(), undefined, undefined, undefined, FAST);
    const partial: QuranText = { ...full, surahs: { 1: full.surahs[1]!, 2: full.surahs[2]!, 112: full.surahs[112]!, 113: full.surahs[113]!, 114: full.surahs[114]! } };
    saveQuran(dir, partial);
    const { app } = await build();
    const status = (await app.inject({ method: 'GET', url: '/api/islamic/status' })).json() as { quran: Record<string, unknown> };
    expect(status.quran).toEqual({ present: false });
    expect(loadQuran(dir, noBundle)).toBeNull();
    await app.close();
  });

  it('status says absent for a damaged file and for one with a surah one ayah short', async () => {
    mkdirSync(join(dir, 'islamic', 'quran'), { recursive: true });
    writeFileSync(join(dir, 'islamic', 'quran', 'english_saheeh.json'), '{"key":');
    const { app } = await build();
    const get = async (): Promise<Record<string, unknown>> =>
      ((await app.inject({ method: 'GET', url: '/api/islamic/status' })).json() as { quran: Record<string, unknown> }).quran;
    expect(await get()).toEqual({ present: false });
    const full = await fetchQuranEnc(completeFetch(), undefined, undefined, undefined, FAST);
    const short = structuredClone(full);
    short.surahs[3]!.ayat.pop();
    short.surahs[4]!.ayat.push({ aya: 177, arabic: 'x', translation: 'y' }); // total still 6236
    saveQuran(dir, short);
    expect(await get()).toEqual({ present: false });
    await app.close();
  });

  it('status never puts the word unlisted on the wire: an old file with it reads as version null', async () => {
    const full = await fetchQuranEnc(completeFetch(), undefined, undefined, undefined, FAST);
    saveQuran(dir, { ...full, version: 'unlisted' as unknown as null });
    const { app } = await build();
    const body = (await app.inject({ method: 'GET', url: '/api/islamic/status' })).body;
    expect(body).not.toContain('unlisted');
    expect((JSON.parse(body) as { quran: Record<string, unknown> }).quran).toMatchObject({ present: true, version: null, ayatCount: 6236 });
    await app.close();
  });

  it('reports a failed job with the error and frees the slot', async () => {
    const { app } = await build(fixtureFetch);
    const res = await app.inject({ method: 'POST', url: '/api/islamic/fetch', payload: { what: 'quran' } });
    const done = await waitJob(app, (res.json() as { jobId: string }).jobId);
    expect(done.state).toBe('failed');
    expect(done.error).toMatch(/incomplete/);
    const again = await app.inject({ method: 'POST', url: '/api/islamic/fetch', payload: { what: 'quran' } });
    expect(again.statusCode).toBe(202);
    await waitJob(app, (again.json() as { jobId: string }).jobId);
    await app.close();
  });

  it('answers 409 while a job is running and 400 for a bad body', async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((r) => {
      release = r;
    });
    const inner = completeFetch();
    const slow: typeof fetch = async (input, init) => {
      await gate;
      return inner(input, init);
    };
    const { app } = await build(slow);
    const first = await app.inject({ method: 'POST', url: '/api/islamic/fetch', payload: { what: 'quran' } });
    expect(first.statusCode).toBe(202);
    const second = await app.inject({ method: 'POST', url: '/api/islamic/fetch', payload: { what: 'audio', surah: 112 } });
    expect(second.statusCode).toBe(409);
    release();
    await waitJob(app, (first.json() as { jobId: string }).jobId);
    for (const payload of [{}, { what: 'audio' }, { what: 'audio', surah: 0 }, { what: 'audio', surah: 115 }, { what: 'x' }]) {
      const bad = await app.inject({ method: 'POST', url: '/api/islamic/fetch', payload });
      expect(bad.statusCode).toBe(400);
    }
    expect((await app.inject({ method: 'GET', url: '/api/islamic/jobs/nope' })).statusCode).toBe(404);
    await app.close();
  });

  it('fetches an audio surah and serves it with immutable caching and ranges', async () => {
    const { app } = await build(audioFetch(2048));
    const res = await app.inject({ method: 'POST', url: '/api/islamic/fetch', payload: { what: 'audio', surah: 112 } });
    expect(res.statusCode).toBe(202);
    expect((await waitJob(app, (res.json() as { jobId: string }).jobId)).state).toBe('done');
    const status = (await app.inject({ method: 'GET', url: '/api/islamic/status' })).json() as { audio: { surahs: number[]; bytes: number } };
    expect(status.audio).toMatchObject({ surahs: [112], bytes: 4 * 2048 });

    const file = await app.inject({ method: 'GET', url: '/islamic/audio/Husary_64kbps/112/001.mp3' });
    expect(file.statusCode).toBe(200);
    expect(file.headers['content-type']).toBe('audio/mpeg');
    expect(file.headers['cache-control']).toContain('immutable');
    expect(file.rawPayload.length).toBe(2048);
    const part = await app.inject({ method: 'GET', url: '/islamic/audio/Husary_64kbps/112/1.mp3', headers: { range: 'bytes=0-9' } });
    expect(part.statusCode).toBe(206);
    expect(part.headers['content-range']).toBe('bytes 0-9/2048');
    expect(part.rawPayload.length).toBe(10);
    const bad = await app.inject({ method: 'GET', url: '/islamic/audio/Husary_64kbps/112/1.mp3', headers: { range: 'bytes=9999-' } });
    expect(bad.statusCode).toBe(416);
    await app.close();
  });

  it('never serves outside the audio folder', async () => {
    mkdirSync(join(dir, 'islamic', 'audio', 'Husary_64kbps', '1'), { recursive: true });
    writeFileSync(join(dir, 'secret.mp3'), 'x');
    const { app } = await build();
    for (const url of [
      '/islamic/audio/../x/1/1.mp3',
      '/islamic/audio/..%2F..%2Fsecret/1/1.mp3',
      '/islamic/audio/Husary_64kbps/..%2F1/1.mp3',
      '/islamic/audio/Husary_64kbps/1/..%2F..%2Fsecret.mp3',
      '/islamic/audio/Husary_64kbps/1/1.mp3',
      '/islamic/audio/Husary_64kbps/1/999.mp3',
      '/islamic/audio/Husary_64kbps/200/1.mp3',
      '/islamic/audio/Hu/1/1.mp3',
    ]) {
      expect((await app.inject({ method: 'GET', url })).statusCode, url).toBe(404);
    }
    await app.close();
  });
});

describe('fetchIslamic CLI', () => {
  it('prints usage without work, and fetches quran plus audio to the data dir', async () => {
    const lines: string[] = [];
    expect(await runCli(['--data', dir], fetch, (l) => lines.push(l))).toBe(2);
    expect(lines[0]).toMatch(/usage/);

    lines.length = 0;
    const quranFetch = completeFetch();
    const audio = audioFetch(512);
    const both: typeof fetch = async (input, init) =>
      String(input).includes('everyayah') ? audio(input, init) : quranFetch(input, init);
    expect(await runCli(['--data', dir, '--quran', '--pause-ms', '0', '--audio', '112,113'], both, (l) => lines.push(l))).toBe(0);
    expect(lines.some((l) => /^sha256 [0-9a-f]{64}$/.test(l))).toBe(true);
    expect(loadQuran(dir, noBundle)?.version).toBe('1.0.9');
    expect(existsSync(join(dir, 'islamic', 'audio', 'Husary_64kbps', '113', 'index.json'))).toBe(true);
  });
});

describe('outbound fetch hardening (S6)', () => {
  it('never follows redirects: every request carries redirect "error"', async () => {
    const inits: (RequestInit | undefined)[] = [];
    const spy: typeof fetch = async (input, init) => {
      inits.push(init);
      return fixtureFetch(input, init);
    };
    await fetchQuranEnc(spy, 'malay_basumayyah', undefined, undefined, FAST).catch(() => undefined);
    expect(inits.length).toBeGreaterThan(0);
    for (const init of inits) expect(init?.redirect).toBe('error');
    const audioInits: (RequestInit | undefined)[] = [];
    const audioSpy: typeof fetch = async (input, init) => {
      audioInits.push(init);
      return audioFetch(100)(input, init);
    };
    await fetchEveryAyahSurah(audioSpy, dir, 'Husary_64kbps', 1, AYAT_COUNTS[0] ?? 7).catch(() => undefined);
    expect(audioInits.length).toBeGreaterThan(0);
    for (const init of audioInits) expect(init?.redirect).toBe('error');
  });

  it('rejects a declared Content-Length over the cap before reading the body', async () => {
    let pulled = 0;
    const big: typeof fetch = async () =>
      new Response(
        new ReadableStream({ pull(c) { pulled += 1; c.enqueue(new Uint8Array(10)); } }),
        { status: 200, headers: { 'content-length': String(50 * 1024 * 1024) } },
      );
    await expect(fetchQuranEnc(big, 'malay_basumayyah')).rejects.toThrow(/too large/);
    expect(pulled).toBeLessThanOrEqual(1);
    const bigAudio: typeof fetch = async (input) =>
      String(input).endsWith('.mp3')
        ? new Response(mp3(10), { status: 200, headers: { 'content-length': String(50 * 1024 * 1024) } })
        : audioFetch(10)(input);
    await expect(fetchEveryAyahSurah(bigAudio, dir, 'Husary_64kbps', 1, AYAT_COUNTS[0] ?? 7)).rejects.toThrow(/too large/);
  });

  it('stops reading a body with no Content-Length once it passes the byte cap', async () => {
    let pulled = 0;
    const chunk = new Uint8Array(1024 * 1024);
    const endless: typeof fetch = async () =>
      new Response(new ReadableStream({ pull(c) { pulled += 1; c.enqueue(chunk); } }), { status: 200 });
    await expect(fetchQuranEnc(endless, 'malay_basumayyah')).rejects.toThrow(/too large/);
    expect(pulled).toBeLessThanOrEqual(8); // 5 MB cap, 1 MB chunks, plus read-ahead
  });

  it('counts multibyte text in bytes, not characters', async () => {
    // 3 000 000 chars x 2 bytes = 6 MB > 5 MB cap although the character count is below it.
    const text = 'ا'.repeat(3_000_000);
    const multi: typeof fetch = async () => new Response(text, { status: 200 });
    await expect(fetchQuranEnc(multi, 'malay_basumayyah')).rejects.toThrow(/too large/);
  });
});

describe('quran first-internet fetch (by itself)', () => {
  const wait = async (ok: () => boolean, ms = 3000): Promise<void> => {
    for (let t = 0; t < ms && !ok(); t += 10) await new Promise((r) => setTimeout(r, 10));
  };
  async function build(fetchImpl: typeof fetch, auto: { isLive?: () => boolean; firstMs?: number; everyMs?: number; retryMs?: number } = {}) {
    const app = Fastify();
    app.decorateRequest('tenant', null);
    app.addHook('onRequest', async (request) => {
      request.tenant = { surauId: 'sdm' };
    });
    const logs: string[] = [];
    registerIslamicRoutes(app, {
      dataDir: dir,
      fetchImpl,
      getReciter: () => 'Husary_64kbps',
      getCacheMaxMb: () => 300,
      logChange: (actor, action, detail) => logs.push(`${actor} ${action} ${detail}`),
      quranPauseMs: 0,
      bundleDir: noBundle,
      autoQuran: { firstMs: 10, everyMs: 30, retryMs: 20, isLive: () => false, ...auto },
    });
    await app.ready();
    return { app, logs };
  }

  it('fetches the Quran once by itself when none is saved, and then stops asking', async () => {
    const calls = { n: 0 };
    const { app, logs } = await build(completeFetch(calls));
    await wait(() => loadQuran(dir, noBundle) !== null);
    expect(loadQuran(dir, noBundle)?.version).toBe('1.0.9');
    await new Promise((r) => setTimeout(r, 150));
    expect(calls.n).toBe(114);
    expect(logs).toEqual(['system:quran-auto islamic.fetch quran']);
    await app.close();
  });

  it('does nothing when the Quran is already saved', async () => {
    saveQuran(dir, await fetchQuranEnc(completeFetch(), undefined, undefined, undefined, FAST));
    const calls = { n: 0 };
    const { app } = await build(completeFetch(calls));
    await new Promise((r) => setTimeout(r, 120));
    expect(calls.n).toBe(0);
    await app.close();
  });

  it('does not start during a live, and starts when the live is over', async () => {
    const calls = { n: 0 };
    let live = true;
    const { app } = await build(completeFetch(calls), { isLive: () => live });
    await new Promise((r) => setTimeout(r, 120));
    expect(calls.n).toBe(0);
    live = false;
    await wait(() => loadQuran(dir, noBundle) !== null);
    expect(loadQuran(dir, noBundle)).not.toBeNull();
    await app.close();
  });

  it('stops part-way when a live starts, saves nothing, and tries again later', async () => {
    const inner = completeFetch();
    let live = false;
    let seen = 0;
    const f: typeof fetch = async (input, init) => {
      if (/\/translation\/sura\//.test(String(input))) {
        seen += 1;
        if (seen === 5) {
          live = true;
          setTimeout(() => {
            live = false;
          }, 80);
        }
      }
      return inner(input, init);
    };
    const { app } = await build(f, { isLive: () => live });
    await wait(() => loadQuran(dir, noBundle) !== null);
    expect(loadQuran(dir, noBundle)).not.toBeNull();
    expect(seen).toBeGreaterThan(114); // the first attempt was cut, a second one ran whole
    await app.close();
  });

  it('with no internet it fails quietly, saves nothing, and succeeds on a later try', async () => {
    const inner = completeFetch();
    let up = false;
    let tries = 0;
    const f: typeof fetch = async (input, init) => {
      tries += 1;
      if (!up) throw new TypeError('fetch failed');
      return inner(input, init);
    };
    const { app } = await build(f);
    await wait(() => tries >= 4);
    expect(loadQuran(dir, noBundle)).toBeNull();
    up = true;
    await wait(() => loadQuran(dir, noBundle) !== null);
    expect(loadQuran(dir, noBundle)).not.toBeNull();
    await app.close();
  });

  it('does not run when the option is absent (a follower Box passes none)', async () => {
    const calls = { n: 0 };
    const app = Fastify();
    registerIslamicRoutes(app, { dataDir: dir, bundleDir: noBundle, fetchImpl: completeFetch(calls), getReciter: () => 'Husary_64kbps', getCacheMaxMb: () => 300 });
    await app.ready();
    await new Promise((r) => setTimeout(r, 100));
    expect(calls.n).toBe(0);
    await app.close();
  });

  describe('in the app', () => {
    const quranCalls = async (over: Parameters<typeof buildApp>[1], before?: () => void): Promise<number> => {
      before?.();
      // every QuranEnc request counts, the list included (a Box with the bundled text only asks the list)
      const calls = { n: 0 };
      const inner = completeFetch();
      const counted: typeof fetch = async (input, init) => {
        if (String(input).includes('quranenc')) calls.n += 1;
        return inner(input, init);
      };
      const app = buildApp(join(dir, 'test.db'), { dataDir: dir, hadisTimers: { firstMs: 10 }, fetchImpl: counted, ...over });
      await app.ready();
      await new Promise((r) => setTimeout(r, 150));
      await app.close();
      return calls.n;
    };

    it('a Box (the bundled text in hand) checks QuranEnc on its own timer: the list only, nothing newer listed', async () => {
      const seen: string[] = [];
      const inner = completeFetch();
      const app = buildApp(join(dir, 'test.db'), {
        dataDir: dir, hadisTimers: { firstMs: 10 },
        fetchImpl: async (input, init) => {
          if (String(input).includes('quranenc')) seen.push(String(input));
          return inner(input, init);
        },
      });
      await app.ready();
      for (let t = 0; t < 2000 && seen.length === 0; t += 10) await new Promise((r) => setTimeout(r, 10));
      await new Promise((r) => setTimeout(r, 100));
      await app.close();
      expect(seen).toEqual(['https://quranenc.com/api/v1/translations/list']);
    });

    it('a follower Box does not', async () => {
      expect(
        await quranCalls({}, () => {
          mkdirSync(join(dir, 'secret'), { recursive: true });
          writeFileSync(join(dir, FOLLOW_REL), '{}');
        }),
      ).toBe(0);
    });

    it('the cloud role does not', async () => {
      expect(await quranCalls({ role: 'cloud' })).toBe(0);
    });

    it('nothing starts unless the timers are asked for', async () => {
      expect(await quranCalls({ hadisTimers: undefined })).toBe(0);
    });
  });
});
