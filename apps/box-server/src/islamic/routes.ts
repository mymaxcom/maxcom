import { reqSurau } from '../reqSurau.ts';
import { createReadStream, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { guardedFetch } from '../net/safeFetch.ts';
import { LOCAL_SURAU_ID } from '../tenant.ts';
import { audioCacheBytes, audioRoot, fetchEveryAyahSurah, fetchQuranEnc, listedVersion, readAudioIndex } from './fetch.ts';
import { AYAT_COUNTS, BUNDLED_DIR, countAyat, isNewerVersion, QURAN_KEY, quranCached, quranTranslations, saveQuran } from './quranStore.ts';
import type { QuranText } from './quranStore.ts';

export interface IslamicRouteDeps {
  dataDir: string;
  /** Injected so tests never touch the network. */
  fetchImpl?: typeof fetch;
  /** Current `tilawah.reciter` folder name. */
  getReciter: (surauId: string) => string;
  /** Current `tilawah.cacheMaxMb`. */
  getCacheMaxMb: (surauId: string) => number;
  /** Current `dataSources` base URLs; the defaults when absent. */
  getSourceUrls?: (surauId: string) => { quranText: string; quranAudio: string };
  /** Who is acting; Plan 3 supplies `user:<id>`. */
  actorOf?: (request: FastifyRequest) => string;
  /** Receives one line per fetch job start, for the change log. */
  logChange?: (actor: string, action: string, detail: string) => void;
  /** Pause between QuranEnc surahs (default 200 ms); tests pass 0. */
  quranPauseMs?: number;
  /** Folder of the texts shipped with the program (default: the real one); tests point it elsewhere. */
  bundleDir?: string;
  /**
   * Keeps the English (and Arabic) QuranEnc text current by itself (box role, never a follower: the caller passes
   * nothing there): asks QuranEnc's list for the version, and downloads the whole text only when a newer one is listed.
   * Never while a live runs; a run cut or failed is tried again later.
   */
  autoQuran?: {
    /** True while a live session exists. */
    isLive: () => boolean;
    /** First check after this long (default 10 minutes); after a failed one, every `everyMs` (default 6 hours). */
    firstMs?: number;
    everyMs?: number;
    /** Next try after a live or a manual job was in the way (default 10 minutes). */
    retryMs?: number;
    /** Next check after one that QuranEnc answered (default 7 days). */
    checkEveryMs?: number;
  };
}

type JobState = 'running' | 'done' | 'failed';
interface Job {
  id: string;
  state: JobState;
  progress: number;
  error?: string;
}

const RECITER_RE = /^[A-Za-z0-9_]{3,64}$/;
const SURAH_RE = /^(?:[1-9]|[1-9]\d|10\d|11[0-4])$/;
const FILE_RE = /^(\d{1,3})\.mp3$/;
const MAX_JOBS = 20;
const AUTO_FIRST_MS = 10 * 60 * 1000;
const AUTO_EVERY_MS = 6 * 60 * 60 * 1000;
const AUTO_RETRY_MS = 10 * 60 * 1000;
const AUTO_CHECK_MS = 7 * 24 * 60 * 60 * 1000;
const IMMUTABLE = 'public, max-age=31536000, immutable';

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

function cachedSurahs(dataDir: string, reciter: string): number[] {
  const out: number[] = [];
  let names: string[];
  try {
    names = readdirSync(join(audioRoot(dataDir), reciter));
  } catch {
    return out;
  }
  for (const name of names) {
    if (!SURAH_RE.test(name)) continue;
    const n = Number(name);
    const idx = readAudioIndex(dataDir, reciter, n);
    if (idx && idx.ayatCount === AYAT_COUNTS[n - 1]) out.push(n);
  }
  return out.sort((a, b) => a - b);
}

function parseRange(header: string | undefined, size: number): { start: number; end: number } | 'bad' | null {
  if (!header) return null;
  const m = /^bytes=(\d*)-(\d*)$/.exec(header);
  if (!m || (m[1] === '' && m[2] === '')) return 'bad';
  let start: number;
  let end: number;
  if (m[1] === '') {
    start = Math.max(0, size - Number(m[2]));
    end = size - 1;
  } else {
    start = Number(m[1]);
    end = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1);
  }
  if (start > end || start >= size) return 'bad';
  return { start, end };
}

/** Registers `/api/islamic/*` and `/islamic/audio/*` on the given Fastify instance. */
export function registerIslamicRoutes(app: FastifyInstance, deps: IslamicRouteDeps): void {
  const { dataDir } = deps;
  const bundleDir = deps.bundleDir ?? BUNDLED_DIR;
  const jobs = new Map<string, Job>();
  let seq = 0;
  let busy = false;
  const actorOf = deps.actorOf ?? ((): string => 'local');

  const quranNow = (): QuranText | null => quranCached(dataDir, bundleDir);

  // The refresh: a setTimeout chain (a slow run never overlaps the next) that shares `busy` with the manual job.
  // One list request a week; the 114 surahs only when QuranEnc lists a newer version than the Box holds.
  if (deps.autoQuran) {
    const auto = deps.autoQuran;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let stopped = false;
    const tick = async (): Promise<number | null> => {
      if (busy || auto.isLive()) return auto.retryMs ?? AUTO_RETRY_MS;
      busy = true;
      let cutByLive = false;
      try {
        const fetchImpl = deps.fetchImpl ?? guardedFetch();
        const source = deps.getSourceUrls?.(LOCAL_SURAU_ID).quranText;
        const listed = await listedVersion(fetchImpl, QURAN_KEY, source);
        const held = quranNow();
        if (held !== null && !isNewerVersion(listed, held.version)) return auto.checkEveryMs ?? AUTO_CHECK_MS;
        const quran = await fetchQuranEnc(fetchImpl, undefined, undefined, source, {
          ...(deps.quranPauseMs !== undefined ? { pauseMs: deps.quranPauseMs } : {}),
          stopIf: () => stopped || (cutByLive = auto.isLive()),
        });
        saveQuran(dataDir, quran);
        deps.logChange?.('system:quran-auto', 'islamic.fetch', 'quran');
        return auto.checkEveryMs ?? AUTO_CHECK_MS;
      } catch {
        // a live cut the download: soon, once the live is over; no internet or a refusal: later
        return cutByLive ? (auto.retryMs ?? AUTO_RETRY_MS) : (auto.everyMs ?? AUTO_EVERY_MS);
      } finally {
        busy = false;
      }
    };
    const schedule = (ms: number): void => {
      timer = setTimeout(() => {
        void tick().then((next) => {
          if (next !== null && !stopped) schedule(next);
        });
      }, ms);
      timer.unref?.();
    };
    schedule(auto.firstMs ?? AUTO_FIRST_MS);
    app.addHook('onClose', async () => {
      stopped = true;
      if (timer) clearTimeout(timer);
    });
  }

  app.get('/api/islamic/status', async (request) => {
    const surauId = reqSurau(request);
    const q = quranNow();
    const reciter = deps.getReciter(surauId);
    const surahs = RECITER_RE.test(reciter) ? cachedSurahs(dataDir, reciter) : [];
    return {
      quran: q
        ? { present: true, version: q.version, fetchedAt: q.fetchedAt, ayatCount: countAyat(q), translations: quranTranslations(q) }
        : { present: false },
      audio: { reciter, surahs, bytes: audioCacheBytes(dataDir), cacheMaxMb: deps.getCacheMaxMb(surauId) },
    };
  });

  app.post('/api/islamic/fetch', async (request, reply) => {
    const body: unknown = request.body;
    let task: { what: 'quran' } | { what: 'audio'; surah: number };
    if (isObj(body) && body.what === 'quran') {
      task = { what: 'quran' };
    } else if (
      isObj(body) && body.what === 'audio' && typeof body.surah === 'number' &&
      Number.isInteger(body.surah) && body.surah >= 1 && body.surah <= 114
    ) {
      task = { what: 'audio', surah: body.surah };
    } else {
      return reply.code(400).send({ errors: ['body must be {what:"quran"} or {what:"audio",surah:1..114}'] });
    }
    const surauId = reqSurau(request);
    const reciter = deps.getReciter(surauId);
    if (task.what === 'audio' && !RECITER_RE.test(reciter)) {
      return reply.code(400).send({ errors: ['tilawah.reciter is not a valid reciter folder name'] });
    }
    if (busy) return reply.code(409).send({ errors: ['another fetch is already running'] });

    busy = true;
    seq += 1;
    const job: Job = { id: `j${seq}`, state: 'running', progress: 0 };
    jobs.set(job.id, job);
    while (jobs.size > MAX_JOBS) {
      const oldest = jobs.keys().next().value;
      if (oldest === undefined) break;
      jobs.delete(oldest);
    }
    deps.logChange?.(actorOf(request), 'islamic.fetch', task.what === 'quran' ? 'quran' : `audio ${reciter} ${task.surah}`);

    const fetchImpl = deps.fetchImpl ?? guardedFetch();
    const onProgress = (done: number, total: number): void => {
      job.progress = total > 0 ? done / total : 0;
    };
    void (async () => {
      try {
        if (task.what === 'quran') {
          saveQuran(dataDir, await fetchQuranEnc(fetchImpl, undefined, onProgress, deps.getSourceUrls?.(surauId).quranText, {
            ...(deps.quranPauseMs !== undefined ? { pauseMs: deps.quranPauseMs } : {}),
          }));
        } else {
          const count = AYAT_COUNTS[task.surah - 1] ?? 0;
          await fetchEveryAyahSurah(fetchImpl, dataDir, reciter, task.surah, count, onProgress, {
            cacheMaxMb: deps.getCacheMaxMb(surauId),
            sourceUrl: deps.getSourceUrls?.(surauId).quranAudio,
          });
        }
        job.state = 'done';
        job.progress = 1;
      } catch (err) {
        job.state = 'failed';
        job.error = err instanceof Error ? err.message.slice(0, 300) : 'fetch failed';
      } finally {
        busy = false;
      }
    })();
    return reply.code(202).send({ jobId: job.id });
  });

  app.get('/api/islamic/jobs/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const job = jobs.get(id);
    if (!job) return reply.code(404).send({ errors: ['unknown job'] });
    return job.error === undefined
      ? { state: job.state, progress: job.progress }
      : { state: job.state, progress: job.progress, error: job.error };
  });

  app.get('/islamic/audio/:reciter/:surah/:file', async (request, reply) => {
    const { reciter, surah, file } = request.params as { reciter: string; surah: string; file: string };
    const fm = FILE_RE.exec(file);
    if (!RECITER_RE.test(reciter) || !SURAH_RE.test(surah) || !fm) return reply.code(404).send({ errors: ['not found'] });
    const aya = Number(fm[1]);
    if (aya < 1 || aya > (AYAT_COUNTS[Number(surah) - 1] ?? 0)) return reply.code(404).send({ errors: ['not found'] });
    const path = join(audioRoot(dataDir), reciter, surah, `${String(aya).padStart(3, '0')}.mp3`);
    let size: number;
    try {
      const st = statSync(path);
      if (!st.isFile()) throw new Error('not a file');
      size = st.size;
    } catch {
      return reply.code(404).send({ errors: ['not found'] });
    }
    const range = parseRange(request.headers.range, size);
    reply.header('content-type', 'audio/mpeg').header('cache-control', IMMUTABLE).header('accept-ranges', 'bytes');
    if (range === 'bad') {
      return reply.code(416).header('content-range', `bytes */${size}`).send();
    }
    if (range) {
      return reply
        .code(206)
        .header('content-range', `bytes ${range.start}-${range.end}/${size}`)
        .header('content-length', range.end - range.start + 1)
        .send(createReadStream(path, { start: range.start, end: range.end }));
    }
    return reply.header('content-length', size).send(createReadStream(path));
  });
}
