import { mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AYAT_MAX_AT_ONCE, SURAHS } from '@surau/core';
import type { AyatCard } from '@surau/core';

/**
 * The QuranEnc text the Box keeps current: the Arabic text and the English translation (Noor International Center).
 * The Malay translation is Tanzil's ms.basmeih, bundled and never fetched: QuranEnc no longer lists its Malay one,
 * so its terms (version shown, kept current) cannot be met for it.
 */
export const QURAN_KEY = 'english_saheeh';
export const QURAN_TOTAL_AYAT = 6236;

/** Texts shipped with the box program (inside src, so every install and update carries them); read in place, never copied. */
export const BUNDLED_DIR = fileURLToPath(new URL('./bundled/', import.meta.url));
/** Tanzil.net ms.basmeih, kept byte for byte with its header (terms). */
export const TANZIL_MALAY = { file: 'ms.basmeih', id: 'ms.basmeih', updated: '2012-09-07' } as const;

/** Ayat count per surah (index 0 = surah 1), from the one core surah table. */
export const AYAT_COUNTS: readonly number[] = SURAHS.map((s) => s.ayat);

/** Surah names: Arabic and Malay (Malaysian transliteration), from the one core table. Index 0 = surah 1. */
export const SURAH_NAMES: readonly (readonly [string, string])[] = SURAHS.map((s) => [s.nameAr, s.nameMs] as const);

export interface QuranAyah {
  aya: number;
  arabic: string;
  /** In a stored QuranEnc file: that file's translation. In the text `loadQuran` gives: the Malay (Tanzil) one, '' when absent. */
  translation: string;
  /** `loadQuran` only: the English translation, as stored. */
  en?: string;
}

export interface QuranSurah {
  nameAr: string;
  nameMs: string;
  ayat: QuranAyah[];
}

export interface QuranText {
  key: string;
  title: string;
  /** Null when QuranEnc's list does not carry the translation. */
  version: string | null;
  fetchedAt: string;
  surahs: Record<number, QuranSurah>;
  /** `loadQuran` only: 'ms.basmeih' when the Malay translation is there. */
  malaySource?: string;
  /** `loadQuran` only: the English and Arabic came from the bundled file, not a newer one in the data folder. */
  bundled?: boolean;
}

export interface AyatSettings {
  pick: 'daily' | 'random' | 'manual';
  surah: number;
  ayatFrom: number;
  ayatTo: number;
}

/** Longest range the card shows; the card pages longer ranges itself. */
export const MAX_CARD_AYAT = 8;

/**
 * Pick 'daily' (Pilihan harian): the Quran read in order, one chunk a day. A chunk is up to AYAT_MAX_AT_ONCE (3) verses
 * and never crosses the end of a surah, so a surah's last chunk can be 1 or 2 verses: Al-Fatihah 1-3, 4-6, 7, then
 * Al-Baqarah 1-3, ... to An-Nas, then Al-Fatihah again. Entries are [surah, from, to].
 */
export const DAILY_CHUNKS: readonly (readonly [number, number, number])[] = (() => {
  const out: (readonly [number, number, number])[] = [];
  AYAT_COUNTS.forEach((count, i) => {
    for (let from = 1; from <= count; from += AYAT_MAX_AT_ONCE) out.push([i + 1, from, Math.min(count, from + AYAT_MAX_AT_ONCE - 1)] as const);
  });
  return out;
})();

/** Whole KL-calendar days from `anchor` to `date` (both YYYY-MM-DD); negative when `date` is earlier. */
export function daysBetween(anchor: string, date: string): number {
  const at = (d: string): number => {
    const m = DATE_RE.exec(d);
    if (!m) throw new Error(`invalid date "${d}"`);
    return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  };
  return Math.round((at(date) - at(anchor)) / 86_400_000);
}

/** The daily chunk of `date` when the reading started on `anchor` (day 0 = Al-Fatihah 1-3); wraps after An-Nas. */
export function dailyChunk(anchor: string, date: string): readonly [number, number, number] {
  const n = DAILY_CHUNKS.length;
  const i = ((daysBetween(anchor, date) % n) + n) % n;
  return DAILY_CHUNKS[i]!;
}

/** Well-known ranges (surah, from, to): the curated list the daily pick used before 2026.11.13 (kept for reference). */
export const DAILY_RANGES: readonly (readonly [number, number, number])[] = [
  [1, 1, 7], [2, 255, 255], [2, 285, 286], [2, 152, 152], [2, 153, 153], [2, 186, 186],
  [2, 201, 201], [2, 216, 216], [3, 8, 9], [3, 26, 27], [3, 103, 103], [3, 133, 134],
  [3, 190, 191], [4, 36, 36], [4, 58, 58], [5, 2, 2], [7, 56, 56], [7, 199, 199],
  [8, 46, 46], [9, 128, 129], [10, 57, 58], [11, 114, 114], [13, 28, 28], [14, 7, 7],
  [16, 90, 90], [16, 125, 125], [17, 23, 24], [17, 80, 81], [18, 10, 10], [18, 46, 46],
  [20, 25, 28], [21, 87, 88], [23, 1, 9], [24, 35, 35], [25, 63, 65], [29, 45, 45],
  [31, 13, 14], [33, 56, 56], [36, 58, 58], [39, 53, 53], [40, 60, 60], [41, 30, 31],
  [42, 38, 38], [49, 10, 10], [49, 13, 13], [55, 1, 4], [57, 3, 3], [59, 22, 24],
  [62, 9, 10], [64, 16, 16], [65, 2, 3], [67, 1, 2], [93, 1, 8], [94, 1, 8],
  [99, 7, 8], [103, 1, 3], [108, 1, 3], [109, 1, 6], [112, 1, 4], [114, 1, 6],
];

export const ayatCountOf = (surah: number): number => AYAT_COUNTS[surah - 1] ?? 0;

export const quranFilePath = (dataDir: string, key: string = QURAN_KEY): string =>
  join(dataDir, 'islamic', 'quran', `${key}.json`);

/** Writes the Quran text atomically (temp file, then rename). */
export function saveQuran(dataDir: string, quran: QuranText): string {
  const file = quranFilePath(dataDir, quran.key);
  mkdirSync(dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  writeFileSync(tmp, JSON.stringify(quran));
  renameSync(tmp, file);
  return file;
}

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

function isQuranText(v: unknown): v is QuranText {
  if (!isObj(v)) return false;
  return (
    typeof v.key === 'string' &&
    typeof v.title === 'string' &&
    (typeof v.version === 'string' || v.version === null) &&
    typeof v.fetchedAt === 'string' &&
    isObj(v.surahs)
  );
}

/** Reads one stored QuranEnc file; null when absent, unreadable or not whole (a partial file would give empty cards). */
export function loadQuranFile(file: string): QuranText | null {
  try {
    const parsed: unknown = JSON.parse(readFileSync(file, 'utf8'));
    if (!isQuranText(parsed) || !isComplete(parsed)) return null;
    // older files stored the word "unlisted"; it means the version is not known
    return parsed.version === 'unlisted' ? { ...parsed, version: null } : parsed;
  } catch {
    return null;
  }
}

/** True when dotted version `a` is above `b` (1.1.10 > 1.1.9); an unknown version is never above a known one. */
export function isNewerVersion(a: string | null, b: string | null): boolean {
  if (a === null) return false;
  if (b === null) return true;
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const x = pa[i] ?? 0;
    const y = pb[i] ?? 0;
    if (Number.isNaN(x) || Number.isNaN(y)) return false;
    if (x !== y) return x > y;
  }
  return false;
}

/**
 * The bundled Tanzil Malay text as lines per surah (index 0 = surah 1); null unless every ayah of all 114 surahs is
 * there. `#` lines (the terms header) and blank lines are skipped; CRLF reads the same as LF.
 */
export function loadTanzilMalay(bundleDir: string = BUNDLED_DIR): string[][] | null {
  let text: string;
  try {
    text = readFileSync(join(bundleDir, TANZIL_MALAY.file), 'utf8');
  } catch {
    return null;
  }
  const out: string[][] = AYAT_COUNTS.map((n) => new Array<string>(n).fill(''));
  let rows = 0;
  for (const raw of text.split('\n')) {
    const line = raw.replace(/\r$/, '');
    if (line === '' || line.startsWith('#')) continue;
    const m = /^(\d{1,3})\|(\d{1,3})\|(.+)$/.exec(line);
    if (!m) return null;
    const s = Number(m[1]);
    const a = Number(m[2]);
    const surah = out[s - 1];
    if (!surah || a < 1 || a > surah.length || surah[a - 1] !== '') return null;
    surah[a - 1] = m[3]!;
    rows += 1;
  }
  return rows === QURAN_TOTAL_AYAT ? out : null;
}

/**
 * The Quran the Box shows: the Arabic and the English from the newer of the data folder's QuranEnc file and the bundled
 * one, with the Tanzil Malay translation laid in. Null only when neither QuranEnc file is whole.
 */
export function loadQuran(dataDir: string, bundleDir: string = BUNDLED_DIR): QuranText | null {
  const saved = loadQuranFile(quranFilePath(dataDir));
  const shipped = loadQuranFile(join(bundleDir, `${QURAN_KEY}.json`));
  const base = saved && (!shipped || isNewerVersion(saved.version, shipped.version)) ? saved : shipped;
  if (!base) return null;
  const malay = loadTanzilMalay(bundleDir);
  const surahs: QuranText['surahs'] = {};
  for (const [n, s] of Object.entries(base.surahs)) {
    const ms = malay?.[Number(n) - 1];
    surahs[Number(n)] = { ...s, ayat: s.ayat.map((a) => ({ aya: a.aya, arabic: a.arabic, translation: ms?.[a.aya - 1] ?? '', en: a.translation })) };
  }
  return {
    key: base.key, title: base.title, version: base.version, fetchedAt: base.fetchedAt, surahs,
    ...(malay ? { malaySource: TANZIL_MALAY.id } : {}),
    bundled: base === shipped,
  };
}

let viewCache: { key: string; quran: QuranText | null } | null = null;

const statKey = (file: string): string => {
  try {
    const st = statSync(file);
    return `${st.mtimeMs}:${st.size}`;
  } catch {
    return '-';
  }
};

/** `loadQuran` kept while neither the data file nor the bundled files change (the kiosk asks it on every content read). */
export function quranCached(dataDir: string, bundleDir: string = BUNDLED_DIR): QuranText | null {
  const key = [dataDir, bundleDir, statKey(quranFilePath(dataDir)), statKey(join(bundleDir, `${QURAN_KEY}.json`)),
    statKey(join(bundleDir, TANZIL_MALAY.file))].join('|');
  if (viewCache?.key === key) return viewCache.quran;
  const quran = loadQuran(dataDir, bundleDir);
  viewCache = { key, quran };
  return quran;
}

const MS_MONTHS = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogo', 'Sep', 'Okt', 'Nov', 'Dis'];
const EN_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dayOf = (iso: string, months: string[]): string => {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number];
  return `${d} ${months[m - 1]} ${y}`;
};

/** The publisher named in a QuranEnc title ("English Translation - Noor International Center"), else the title. */
const publisherOf = (title: string): string => title.replace(/^[^-]*Translation\s+-\s+/, '').trim() || title;

/** Credit lines of each translation, in BM and English: the Malay one, and the English one with its version. */
export function quranCredits(q: QuranText | null): { ms: { ms: string; en: string } | null; en: { ms: string; en: string } | null } {
  const ms = q?.malaySource
    ? {
      ms: `Terjemahan: Abdullah Muhammad Basmeih (Tanzil.net, kemas kini ${dayOf(TANZIL_MALAY.updated, MS_MONTHS)})`,
      en: `Translation: Abdullah Muhammad Basmeih (Tanzil.net, updated ${dayOf(TANZIL_MALAY.updated, EN_MONTHS)})`,
    }
    : null;
  const who = q ? publisherOf(q.title) : '';
  const en = q
    ? {
      ms: `Terjemahan bahasa Inggeris: ${who} (QuranEnc.com${q.version ? `, versi ${q.version}` : ''})`,
      en: `Translation: ${who} (QuranEnc.com${q.version ? `, version ${q.version}` : ''})`,
    }
    : null;
  return { ms, en };
}

/** The status the app shows: each translation, its source, version or date, and its credit. */
export function quranTranslations(q: QuranText): Record<string, unknown>[] {
  const c = quranCredits(q);
  return [
    ...(c.ms ? [{ lang: 'ms', source: 'Tanzil.net', id: TANZIL_MALAY.id, updated: TANZIL_MALAY.updated, credit: c.ms }] : []),
    ...(c.en ? [{ lang: 'en', source: 'QuranEnc.com', id: q.key, version: q.version, bundled: q.bundled === true, credit: c.en }] : []),
  ];
}

export function quranFileStat(dataDir: string, key: string = QURAN_KEY): { mtimeMs: number; size: number } | null {
  try {
    const st = statSync(quranFilePath(dataDir, key));
    return { mtimeMs: st.mtimeMs, size: st.size };
  } catch {
    return null;
  }
}

export function countAyat(q: QuranText): number {
  let total = 0;
  for (const s of Object.values(q.surahs)) total += s.ayat.length;
  return total;
}

/** All 114 surahs with their exact ayat counts (6236 in all). */
function isComplete(q: QuranText): boolean {
  if (countAyat(q) !== QURAN_TOTAL_AYAT) return false;
  return AYAT_COUNTS.every((count, i) => {
    const ayat = q.surahs[i + 1]?.ayat;
    return Array.isArray(ayat) && ayat.length === count;
  });
}

/**
 * Returns the ayat from..to of a surah. The range is clamped to the surah and cut to
 * MAX_CARD_AYAT; throws when the surah or the starting ayah is not in the cache.
 */
export function getAyat(q: QuranText, surah: number, from: number, to: number): AyatCard {
  const s = q.surahs[surah];
  if (!s) throw new Error(`surah ${surah} is not in the Quran cache`);
  const first = Math.max(1, Math.trunc(from));
  const last = Math.min(Math.trunc(to), first + MAX_CARD_AYAT - 1);
  const rows = s.ayat.filter((a) => a.aya >= first && a.aya <= last);
  const head = rows[0];
  const tail = rows[rows.length - 1];
  if (!head || !tail) throw new Error(`ayat ${surah}:${first}-${last} are not in the Quran cache`);
  const malay = rows.map((a) => a.translation);
  // The footnote marks ("Allāh,[2]") point to notes the TV does not show; the stored text keeps them.
  const english = rows.map((a) => (a.en ?? '').replace(/\[\d+\]/g, ''));
  return {
    surah,
    surahNameAr: s.nameAr,
    surahNameMs: s.nameMs,
    ayatFrom: head.aya,
    ayatTo: tail.aya,
    arabic: rows.map((a) => a.arabic),
    // a translation line is sent only whole: a missing one shows no translation, never a gap
    malay: malay.every((t) => t !== '') ? malay : [],
    ...(rows.every((a) => a.en !== undefined && a.en !== '') ? { english } : {}),
    translationVersion: q.malaySource ? TANZIL_MALAY.updated : q.version ?? '',
  };
}

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** FNV-1a then mulberry32: a small deterministic PRNG seeded by the date string. */
function seededUnit(seed: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  let t = (h + 0x6d2b79f5) | 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Surah and ayah number of the n-th ayah (0-based) of the whole Quran. */
function locate(n: number): [number, number] {
  let rest = n;
  for (let i = 0; i < AYAT_COUNTS.length; i += 1) {
    const c = AYAT_COUNTS[i] ?? 0;
    if (rest < c) return [i + 1, rest + 1];
    rest -= c;
  }
  return [1, 1];
}

/**
 * The ayat card for a KL date; null when the needed text is not cached. `dailyAnchor` (YYYY-MM-DD) is the day the
 * daily reading started (day 0 shows Al-Fatihah 1-3); the box keeps it once, so the card is the same all day and
 * carries on across restarts.
 */
export function ayatForDay(q: QuranText, settings: AyatSettings, date: string, dailyAnchor: string = date): AyatCard | null {
  let range: readonly [number, number, number];
  if (settings.pick === 'manual') {
    range = [settings.surah, settings.ayatFrom, settings.ayatTo];
  } else if (settings.pick === 'daily') {
    range = dailyChunk(dailyAnchor, date);
  } else {
    const n = Math.floor(seededUnit(date) * QURAN_TOTAL_AYAT);
    const [s, a] = locate(n);
    range = [s, a, a];
  }
  const [surah, from, to] = range;
  const count = ayatCountOf(surah);
  if (count === 0 || from > count) return null;
  try {
    // At most AYAT_MAX_AT_ONCE verses: a longer curated passage or an old stored range shows its first verses.
    return getAyat(q, surah, from, Math.max(from, Math.min(to, count, from + AYAT_MAX_AT_ONCE - 1)));
  } catch {
    return null;
  }
}
