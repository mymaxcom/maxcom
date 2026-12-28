import type { AyatCard as AyatData } from '@surau/core';
import { useRef } from 'preact/hooks';
import { surahNameFor, t } from '../../i18n.ts';
import type { Lang } from '../../i18n.ts';
import type { CardProps } from '../ContentLayer.tsx';
import { arabicIndic, pageAt, useFit } from '../paging.ts';
import { useScale } from '../scale.ts';
import { useAyahRing } from './ayahMark.ts';

export type TextSize = 's' | 'm' | 'l';

export interface AyatPage {
  /** Index range into `arabic` / `malay` (inclusive). */
  from: number;
  to: number;
  /** A long ayat whose Arabic and translation cannot share the card gets an Arabic page then a translation page. */
  mode: 'both' | 'arabic' | 'malay';
  /** Font sizes (rem) the estimate chose; `useFit` shrinks further only if the real layout still overflows. */
  arFs: number;
  msFs: number;
}

/** Text width inside the wide card and the height left for the text block (card 19rem less tag, credit, padding). */
const LINE_REM = 88;
const BLOCK_REM = 12.2;
const MAX_PER_PAGE = 4;
const AR_LH = 1.85;
const MS_LH = 1.35;
const GAP_REM = 0.8;
const SIZES: Record<TextSize, { ar: number; arMin: number; ms: number; msMin: number }> = {
  s: { ar: 2.3, arMin: 1.9, ms: 1.35, msMin: 1.2 },
  m: { ar: 2.8, arMin: 2.1, ms: 1.55, msMin: 1.3 },
  l: { ar: 3.3, arMin: 2.4, ms: 1.8, msMin: 1.45 },
};

const letters = (s: string): number => {
  let n = 0;
  for (const ch of s) if (/\p{L}/u.test(ch)) n++;
  return n;
};
/** Estimated height (rem) of the Arabic run: letters at ~0.6 em each plus the ayah mark, loose Uthmani leading. */
function arHeight(texts: string[], fs: number): number {
  const chars = texts.reduce((a, s) => a + letters(s) + 3, 0);
  return Math.max(1, Math.ceil((chars * 0.6 * fs) / LINE_REM)) * fs * AR_LH;
}
function msHeight(texts: string[], fs: number): number {
  const chars = texts.reduce((a, s) => a + s.length + 5, 0);
  return Math.max(1, Math.ceil((chars * 0.5 * fs) / LINE_REM)) * fs * MS_LH;
}

export function textSizeOf(v: unknown): TextSize {
  return v === 's' || v === 'l' ? v : 'm';
}

/**
 * Pages for a range: up to four ayat per page while Arabic (and the translation when shown) fit at the preferred
 * size; a lone ayat that does not fit shrinks towards the minimum size, and failing that is split into an
 * Arabic page and a translation page. Pure: the same input always pages the same way.
 */
export function paginateAyat(
  card: { arabic: string[]; malay: string[] },
  opts: { showTranslation: boolean; textSize: TextSize; scale?: number },
): AyatPage[] {
  const sz = SIZES[opts.textSize] ?? SIZES.m;
  // The surau's text-size factor (stage `--scale`): the CSS multiplies every font size by it, so the estimate must too,
  // and a larger size takes fewer ayat per page (or an Arabic page and a translation page) instead of shrinking.
  const k = opts.scale !== undefined && opts.scale > 0 ? opts.scale : 1;
  const n = card.arabic.length;
  const ar = (from: number, to: number) => card.arabic.slice(from, to + 1);
  const ms = (from: number, to: number) => card.malay.slice(from, to + 1).map((s) => s ?? '');
  const fits = (from: number, to: number, arFs: number, msFs: number): boolean => {
    const h = arHeight(ar(from, to), arFs * k) + (opts.showTranslation ? GAP_REM + msHeight(ms(from, to), msFs * k) : 0);
    return h <= BLOCK_REM;
  };
  const mode: AyatPage['mode'] = opts.showTranslation ? 'both' : 'arabic';
  const pages: AyatPage[] = [];
  let i = 0;
  while (i < n) {
    let to = -1;
    for (let j = i; j < Math.min(n, i + MAX_PER_PAGE); j++) {
      if (!fits(i, j, sz.ar, sz.ms)) break;
      to = j;
    }
    if (to >= i) {
      pages.push({ from: i, to, mode, arFs: sz.ar, msFs: sz.ms });
      i = to + 1;
      continue;
    }
    // One ayat does not fit at the preferred size: shrink both texts together.
    let shrunk: AyatPage | null = null;
    for (let f = 0.95; f >= sz.arMin / sz.ar - 1e-9; f -= 0.05) {
      const arFs = Math.round(sz.ar * f * 100) / 100;
      const msFs = Math.max(sz.msMin, Math.round(sz.ms * f * 100) / 100);
      if (fits(i, i, arFs, msFs)) {
        shrunk = { from: i, to: i, mode, arFs, msFs };
        break;
      }
    }
    if (shrunk) {
      pages.push(shrunk);
      i++;
      continue;
    }
    // Still too long: the Arabic alone (as large as fits, the minimum at worst), then the translation alone.
    let arFs = sz.arMin;
    for (let f = sz.ar; f >= sz.arMin - 1e-9; f -= 0.1) {
      if (arHeight(ar(i, i), f * k) <= BLOCK_REM) { arFs = Math.round(f * 100) / 100; break; }
    }
    pages.push({ from: i, to: i, mode: 'arabic', arFs, msFs: 0 });
    if (opts.showTranslation) {
      let msFs = sz.msMin;
      for (let f = sz.ms + 0.4; f >= sz.msMin - 1e-9; f -= 0.05) {
        if (msHeight(ms(i, i), f * k) <= BLOCK_REM) { msFs = Math.round(f * 100) / 100; break; }
      }
      pages.push({ from: i, to: i, mode: 'malay', arFs: 0, msFs });
    }
    i++;
  }
  // A short range that fits on one page grows to fill the card (up to 1.4x the preferred Arabic size).
  const only = pages.length === 1 ? pages[0]! : null;
  if (only && only.mode !== 'malay') {
    for (let f = 1.4; f > 1.0001; f -= 0.05) {
      const arFs = Math.round(sz.ar * f * 100) / 100;
      const msFs = Math.round(sz.ms * Math.min(f, 1.15) * 100) / 100;
      if (fits(only.from, only.to, arFs, msFs)) {
        only.arFs = arFs;
        only.msFs = msFs;
        break;
      }
    }
  }
  return pages;
}

function rangeLabel(a: AyatData): string {
  return a.ayatTo > a.ayatFrom ? `${a.ayatFrom}-${a.ayatTo}` : String(a.ayatFrom);
}

/**
 * A credit line of the box (written in BM: "Terjemahan: ...", "Tulisan Al-Quran: ...", "versi ...") with its fixed words
 * in the TV language; the names stay as they are.
 */
export function creditFor(text: string, lang: Lang): string {
  if (lang === 'ms') return text;
  const w = lang === 'ar'
    ? { tr: 'الترجمة: ', font: 'خط المصحف: ', audio: 'التلاوة: ', ver: ', الإصدار ' }
    : { tr: 'Translation: ', font: 'Quran script: ', audio: 'Recitation: ', ver: ', version ' };
  return text
    .replace(/^Terjemahan: /, w.tr)
    .replace(/^Tulisan Al-Quran: /, w.font)
    .replace(/^Bacaan: /, w.audio)
    .replace(/, versi /, w.ver);
}

/**
 * The translation lines a TV shows, by its language: the Malay one on a BM TV, the English one on an English TV (none
 * when the box has no English, never the Malay under an English label), none on an Arabic TV (the verse alone).
 */
export function ayatTranslationLines(a: Pick<AyatData, 'malay' | 'english'>, lang: Lang): string[] {
  if (lang === 'ar') return [];
  if (lang === 'en') return a.english ?? [];
  return a.malay;
}

/** The credit of the translation shown, in the TV language; '' when no translation shows. */
export function ayatTranslationCredit(credits: { translation: string; translationEn?: string }, lang: Lang): string {
  if (lang === 'ar') return '';
  if (lang === 'en') return credits.translationEn ?? '';
  return credits.translation;
}

export function AyatCard({ view, lang, content, startedAt, durationSeconds }: CardProps) {
  const a0 = content.ayat.today;
  const f = view.settings.ayatCard as unknown as { showTranslation?: unknown; textSize?: unknown };
  const lines = a0 ? ayatTranslationLines(a0, lang) : [];
  const a = a0 ? { ...a0, malay: lines } : null;
  // Tetapan decides on every TV; a TV whose language has no translation shows the verse alone.
  const showTranslation = f.showTranslation !== false && lines.length > 0 && lines.some((x) => x !== '');
  const trCredit = ayatTranslationCredit(content.credits, lang);
  const size = textSizeOf(f.textSize);
  const scale = useScale();
  const pages = a ? paginateAyat(a, { showTranslation, textSize: size, scale }) : [];
  const pageNo = pages.length > 0 ? pageAt(view.now, startedAt, durationSeconds / pages.length, pages.length, view.tz) : 0;
  const key = `${a?.surah ?? 0}:${a?.ayatFrom ?? 0}-${a?.ayatTo ?? 0}|${size}|${scale}|${showTranslation ? 1 : 0}|${pageNo}`;
  const card = useRef<HTMLElement>(null);
  const ring = useAyahRing(card, key);
  // The ring is not the width of the font's mark: the page is fitted again when it changes.
  const { ref, fit } = useFit<HTMLDivElement>(`${key}|${ring ? 1 : 0}`);
  if (!a || pages.length === 0) return null;
  const p = pages[pageNo]!;
  const multi = a.ayatTo > a.ayatFrom;

  return (
    <article
      ref={card}
      class={`card glass card--wide card--ayat is-size-${size}`}
      data-card="ayatCard"
      data-page={`${pageNo + 1}/${pages.length}`}
    >
      <header class="card__head">
        <span class="card__tag">{t('ayatToday', lang)}</span>
        <span class="ayat__ref">{t('surahLine', lang, { name: surahNameFor(a.surah, a.surahNameMs, lang), n: a.surah, range: rangeLabel(a) })}</span>
        {p.mode === 'malay' ? <span class="ayat__mode">{t('translation', lang)}</span> : null}
        {pages.length > 1 ? <span class="ayat__pages num">{`${pageNo + 1} / ${pages.length}`}</span> : null}
      </header>
      <div class="ayat__page" key={key} ref={ref} style={`--ar-fs:${p.arFs}rem;--ms-fs:${p.msFs}rem;--fit:${fit}`}>
        {p.mode !== 'malay' ? (
          <p class="ayat__ar arab" dir="rtl" lang="ar">
            {a.arabic.slice(p.from, p.to + 1).map((txt, k) => (
              <span class="ayat__aya" key={p.from + k}>
                {txt}
                <span class="ayat__no">
                  {ring
                    ? <>{' '}<span class="ayat__ring">{arabicIndic(a.ayatFrom + p.from + k)}</span></>
                    : ` ۝${arabicIndic(a.ayatFrom + p.from + k)}`}
                </span>
                {' '}
              </span>
            ))}
          </p>
        ) : null}
        {p.mode !== 'arabic' ? (
          <p class="ayat__ms arab-tarjamah">
            {a.malay.slice(p.from, p.to + 1).map((txt, k) => (
              <span class="ayat__tr" key={p.from + k}>
                {multi ? <b class="ayat__trno num">{`${a.ayatFrom + p.from + k}.`}</b> : null}
                {txt}
                {' '}
              </span>
            ))}
          </p>
        ) : null}
      </div>
      <footer class="ayat__credit">
        {/* the translation credit stays when Tetapan hides the translation; none when the TV has no translation */}
        {trCredit ? <span>{creditFor(trCredit, lang)}</span> : null}
        {content.credits.font ? (
          <>
            {trCredit ? <span class="sep" aria-hidden="true" /> : null}
            <span>{creditFor(content.credits.font, lang)}</span>
          </>
        ) : null}
      </footer>
    </article>
  );
}
