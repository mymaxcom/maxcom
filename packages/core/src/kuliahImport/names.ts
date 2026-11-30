// Lecturer name matching for the timetable import. Pure functions, no I/O.
//
// A surau's stored lecturer names rarely look like what its poster prints: titles are present, missing or
// glued together, "Mohd" and "Muhammad" are one name, a given name is extra or missing, a letter is doubled
// or one off. `matchLecturer` links on its own only when that is safe (exactly one stored name is the same
// name once all of that is ignored). In every other plausible case it returns ranked candidates for the
// member to choose from, and it never links on a weak match.

import {
  AMBIGUOUS_SHORT_TITLES, CONNECTIVES, DISPLAY_LOWER, DISPLAY_SPLIT, DISPLAY_TITLE_FORMS, FIRST_ONLY_TITLES, GLUE_TITLES, NAME_LIKE_TITLES,
  TITLES, WEAK_CLASSES, WEAK_FIRST_ONLY,
} from './nameTables.ts';
import { cleanText } from './text.ts';
import { KI_LIMITS } from './types.ts';
import type { ExistingLecturer, LecturerMatch } from './types.ts';

export type { ExistingLecturer, LecturerMatch } from './types.ts';

export interface NameParts {
  /** Strong tokens in reading order: lower case, doubled letters folded. */
  strong: string[];
  /** Weak class names in reading order ("muhammad", "abdul", "ahmad", "nur", "siti"). */
  weak: string[];
  /** Weak classes and strong tokens in reading order, space joined. */
  canonical: string;
}

/** `NameParts` plus what was dropped or folded that may have been part of a person's name. */
interface MatchParts extends NameParts {
  /** Sorted, comma joined. Two names equal in `canonical` are the same person only when this is equal too. */
  risk: string;
}

/** A name longer than this is junk: only its beginning is read, so work per name stays small. */
const MAX_INPUT_UNITS = 300;
const MAX_WORDS = 40;
const MAX_WORD_LENGTH = 40;
const MAX_ITEMS = 16;
const MAX_NEAR = 5;

const TITLE_SET: ReadonlySet<string> = new Set(TITLES);
const FIRST_ONLY: ReadonlySet<string> = new Set(FIRST_ONLY_TITLES);
/** Titles that can be part of an all-title token such as "profdr" or "tansri". */
const SEGMENT_TITLES: readonly string[] = TITLES.filter((t) => !FIRST_ONLY.has(t) && /^\p{L}+$/u.test(t));
const CONNECTIVE_SET: ReadonlySet<string> = new Set(CONNECTIVES);
const GLUE_KEYS: readonly string[] = Object.keys(GLUE_TITLES).sort((a, b) => b.length - a.length);
const WEAK_FIRST: ReadonlySet<string> = new Set(WEAK_FIRST_ONLY);
/** Titles that are also family or given names (Tan, Sri, Guru, Hafiz ...): dropping one may have dropped part of a person's name. */
const NAME_LIKE: ReadonlySet<string> = new Set(NAME_LIKE_TITLES);
/** Short titles whose letters begin real names: an all-title word made of one of them ("khir") may be a name. */
const AMBIGUOUS_SHORT: ReadonlySet<string> = new Set(AMBIGUOUS_SHORT_TITLES);
const WEAK_OF: ReadonlyMap<string, string> = new Map(
  Object.entries(WEAK_CLASSES).flatMap(([cls, words]) => words.map((w) => [w, cls] as const)),
);

// ---------------------------------------------------------------------------------------------------------
// Text preparation

/** Removes control and format characters (direction marks, zero width, soft hyphen) and folds white space. */
function stripInvisible(s: string): string {
  return cleanText(s, MAX_INPUT_UNITS);
}

const ASCII_ONLY = /^[\x20-\x7e\t\n\r\v\f]*$/;

/** Words of a name as written: accents off, camel case split, lower case, apostrophes gone, everything else a separator. */
function wordsOf(name: unknown): string[] {
  if (typeof name !== 'string' || name === '') return [];
  const cut = name.slice(0, MAX_INPUT_UNITS);
  // Plain ASCII is the usual case and takes the cheap path; anything else goes through the full Unicode path.
  const ascii = ASCII_ONLY.test(cut);
  let s = ascii ? cut : stripInvisible(cut).normalize('NFKD').replace(/\p{M}+/gu, '');
  s = s.replace(/(?<![A-Za-z])ph\.?d(?![A-Za-z])/gi, 'phd');
  s = (ascii ? s.replace(/([a-z])(?=[A-Z])/g, '$1 ') : s.replace(/(\p{Ll})(?=\p{Lu})/gu, '$1 ')).toLowerCase();
  s = s.replace(/['\u2018\u2019\u02BB\u02BC`\u00B4]/g, '');
  if (s.includes('fadhil')) s = s.replace(/(?<![\p{L}])al[\s-]+fadhil(?![\p{L}])/gu, 'alfadhil');
  return s.split(ascii ? /[^a-z]+/ : /[^\p{L}]+/u).filter((w) => w !== '').slice(0, MAX_WORDS).map((w) => w.slice(0, MAX_WORD_LENGTH));
}

/** True when the whole token is made of titles ("profdr", "tansri", "tuanguru"). */
function allTitles(w: string): boolean {
  if (!SEGMENT_TITLES.some((t) => w.startsWith(t))) return false;
  const n = w.length;
  const ok: boolean[] = new Array<boolean>(n + 1).fill(false);
  ok[0] = true;
  for (let end = 1; end <= n; end++) {
    for (const t of SEGMENT_TITLES) {
      const start = end - t.length;
      if (start >= 0 && ok[start] && w.startsWith(t, start)) { ok[end] = true; break; }
    }
  }
  return ok[n]!;
}

/** The same segmentation as `allTitles`, as the pieces. Only called when `allTitles` is true. */
function segmentTitles(w: string): string[] {
  const n = w.length;
  const from: Array<string | null> = new Array<string | null>(n + 1).fill(null);
  const ok: boolean[] = new Array<boolean>(n + 1).fill(false);
  ok[0] = true;
  for (let end = 1; end <= n; end++) {
    for (const t of SEGMENT_TITLES) {
      const start = end - t.length;
      if (start >= 0 && ok[start] && w.startsWith(t, start)) { ok[end] = true; from[end] = t; break; }
    }
  }
  const out: string[] = [];
  for (let i = n; i > 0;) { const t = from[i]!; out.unshift(t); i -= t.length; }
  return out;
}

/**
 * Cuts every leading run of safe titles off one lower case word: "profdr" gives prof, dr; "ustali" gives
 * ust, ali; "drhakim" gives dr, hakim. Short or ambiguous titles are cut only from an all-title word, never
 * off the front of a name ("khalid", "irfan", "tanzil" stay whole).
 */
function splitGlue(word: string, risk?: string[]): string[] {
  const out: string[] = [];
  let w = word;
  for (let guard = 0; guard < 8 && w !== ''; guard++) {
    if (TITLE_SET.has(w)) { out.push(w); return out; }
    if (w.length >= 4 && allTitles(w)) {
      const segments = segmentTitles(w);
      // an all-title word that is not a plain title may be a name ("khir" is kh + ir)
      if (segments.some((t) => AMBIGUOUS_SHORT.has(t))) risk?.push(`all:${w}`);
      out.push(...segments);
      return out;
    }
    const key = GLUE_KEYS.find((k) => w.startsWith(k) && w.length - k.length >= GLUE_TITLES[k]!);
    if (key === undefined) break;
    // "dr" is cut off the front of a longer word ("DrHakim"), but a name may begin with the same two letters
    if (key === 'dr') risk?.push('dr-glue');
    out.push(key);
    w = w.slice(key.length);
  }
  if (w !== '') out.push(w);
  return out;
}

function foldDoubles(s: string): string {
  return s.replace(/(\p{L})\1+/gu, '$1');
}

// ---------------------------------------------------------------------------------------------------------
// Name parts

function computeParts(name: unknown): MatchParts {
  const strong: string[] = [];
  const weak: string[] = [];
  const order: string[] = [];
  const risk: string[] = [];
  const words = wordsOf(name);
  let emitted = 0;
  for (let i = 0; i < words.length && order.length < MAX_ITEMS; i++) {
    const pieces = splitGlue(words[i]!, risk);
    for (let p = 0; p < pieces.length && order.length < MAX_ITEMS; p++) {
      const piece = pieces[p]!;
      if (TITLE_SET.has(piece) && !(FIRST_ONLY.has(piece) && !(i === 0 && p === 0))) {
        if (NAME_LIKE.has(piece)) risk.push(piece);
        continue;
      }
      if (CONNECTIVE_SET.has(piece)) continue;
      const cls = WEAK_OF.get(piece);
      if (cls !== undefined && !(WEAK_FIRST.has(piece) && emitted > 0)) {
        // "nurul" is folded into the class "nur", but they are two different given names
        if (piece === 'nurul') risk.push('nurul');
        weak.push(cls); order.push(cls); emitted++;
        continue;
      }
      const token = foldDoubles(piece);
      if (token.length < 2) continue;
      strong.push(token); order.push(token); emitted++;
    }
  }
  return { strong, weak, canonical: order.join(' '), risk: risk.sort().join(',') };
}

const partsCache = new Map<string, MatchParts>();
const PARTS_CACHE_MAX = 4000;

/** Cached parts for matching. The returned object is shared and must not be changed by the caller. */
function cachedParts(name: string): MatchParts {
  const hit = partsCache.get(name);
  if (hit !== undefined) return hit;
  const parts = computeParts(name);
  if (partsCache.size >= PARTS_CACHE_MAX) partsCache.clear();
  partsCache.set(name, parts);
  return parts;
}

/**
 * Steps, in order: NFKD and strip marks; lower case; split glued titles ("profdr" to prof dr; "dr.mohamad"
 * to dr mohamad; "ust.ali" to ust ali); punctuation and dots to spaces; drop titles and connectives; map weak
 * spellings to their class; fold doubled letters in strong tokens; drop tokens of one letter.
 */
export function nameParts(name: string): NameParts {
  const p = computeParts(name);
  return { strong: p.strong, weak: p.weak, canonical: p.canonical };
}

export function normaliseLecturerName(name: string): string {
  return computeParts(name).canonical;
}

// ---------------------------------------------------------------------------------------------------------
// Token comparison

/** True when the two strings are at most one edit apart (insert, delete or change of one letter), and not equal. */
function oneEditApart(a: string, b: string): boolean {
  const la = a.length;
  const lb = b.length;
  if (la === lb) {
    let diff = 0;
    for (let i = 0; i < la; i++) if (a.charCodeAt(i) !== b.charCodeAt(i) && ++diff > 1) return false;
    return diff === 1;
  }
  if (Math.abs(la - lb) !== 1) return false;
  const [s, l] = la < lb ? [a, b] : [b, a];
  let i = 0;
  while (i < s.length && s.charCodeAt(i) === l.charCodeAt(i)) i++;
  return s.slice(i) === l.slice(i + 1);
}

/**
 * Two strong tokens are the same when equal, or one letter apart when both are at least 5 letters long. A
 * token of 4 letters is one letter apart only when the first letter is the same and the names share at
 * least one other strong token (`sharedOther`). Shorter tokens must be equal.
 */
export function sameToken(a: string, b: string, sharedOther: boolean): boolean {
  if (a === b) return true;
  const min = Math.min(a.length, b.length);
  if (min < 4 || !oneEditApart(a, b)) return false;
  if (min >= 5) return true;
  return a[0] === b[0] && sharedOther;
}

interface Pairing { shared: number; fuzzy: number; unmatchedA: number; unmatchedB: number }

/** Pairs the strong tokens of two names: equal tokens first, then one letter apart (5 letters or more), then the 4 letter rule. */
function pairTokens(a: readonly string[], b: readonly string[]): Pairing {
  const usedA = new Array<boolean>(a.length).fill(false);
  const usedB = new Array<boolean>(b.length).fill(false);
  let shared = 0;
  let fuzzy = 0;
  const pass = (accept: (x: string, y: string) => boolean, isFuzzy: boolean): void => {
    for (let i = 0; i < a.length; i++) {
      if (usedA[i]) continue;
      for (let j = 0; j < b.length; j++) {
        if (usedB[j] || !accept(a[i]!, b[j]!)) continue;
        usedA[i] = true; usedB[j] = true; shared++;
        if (isFuzzy) fuzzy++;
        break;
      }
    }
  };
  pass((x, y) => x === y, false);
  pass((x, y) => sameToken(x, y, false), true);
  const solid = shared;
  pass((x, y) => sameToken(x, y, solid > 0), true);
  return { shared, fuzzy, unmatchedA: a.length - shared, unmatchedB: b.length - shared };
}

// ---------------------------------------------------------------------------------------------------------
// Matching

interface Candidate { index: number; equal: boolean; sameRisk: boolean; pair: Pairing }

function hasLongToken(tokens: readonly string[]): boolean {
  return tokens.some((t) => t.length >= 4);
}

/**
 * exact: `canonical` equal for exactly ONE stored lecturer (titles, case, dots, doubled letters and weak
 * spelling variants do not matter), and the same name-like words dropped on both sides: a dropped "tan",
 * "sri", "seri", "tuan", "guru", "hafiz" or "imam", an all-title word such as "khir", a "dr" cut off the
 * front of a word, or "nurul" folded into "nur" on one side only makes the pair near, never exact (the
 * word may have been part of a person's name).
 *
 * near (offered, never linked by itself), any of:
 *  - canonical equal for two or more stored lecturers (all of them offered);
 *  - every strong token of the shorter name has a partner in the longer one (token subset), the shorter has
 *    at least one strong token of 4 letters or more, and the names are not exact (an extra given name, a
 *    missing surname, a one letter difference, an extra or missing weak token, another order);
 *  - at least two strong tokens shared and at most one strong token on each side without a partner.
 *
 * none otherwise, and always for a name with no strong token (weak tokens and titles only).
 *
 * Ranking of near candidates: more shared strong tokens first, then fewer unmatched tokens on both sides,
 * then fewer one letter pairs, then a canonical equal one before a similar one, then the stored order. At
 * most 5. EVERY stored lecturer that passes is offered; near is never turned into exact by rank.
 */
export function matchLecturer(posterName: string, existing: readonly ExistingLecturer[]): LecturerMatch {
  if (typeof posterName !== 'string' || !Array.isArray(existing) || existing.length === 0) return { kind: 'none' };
  const poster = cachedParts(posterName);
  if (poster.strong.length === 0) return { kind: 'none' };

  const found: Candidate[] = [];
  for (let index = 0; index < existing.length; index++) {
    const name = existing[index]?.name;
    if (typeof name !== 'string') continue;
    const stored = cachedParts(name);
    if (stored.strong.length === 0) continue;
    const equal = stored.canonical === poster.canonical;
    const sameRisk = stored.risk === poster.risk;
    const pair = pairTokens(poster.strong, stored.strong);
    if (equal) { found.push({ index, equal, sameRisk, pair }); continue; }
    if (pair.shared === 0) continue;
    const a = poster.strong;
    const b = stored.strong;
    const shorter = Math.min(a.length, b.length);
    const subset = pair.shared === shorter
      && (a.length < b.length ? hasLongToken(a) : b.length < a.length ? hasLongToken(b) : hasLongToken(a) || hasLongToken(b));
    const twoShared = pair.shared >= 2 && pair.unmatchedA <= 1 && pair.unmatchedB <= 1;
    if (subset || twoShared) found.push({ index, equal, sameRisk, pair });
  }
  if (found.length === 0) return { kind: 'none' };

  const equalOnes = found.filter((c) => c.equal);
  // exact needs the same name once titles are ignored AND nothing dropped on one side that may be part of a name on the other
  if (equalOnes.length === 1 && equalOnes[0]!.sameRisk) return { kind: 'exact', id: existing[equalOnes[0]!.index]!.id };

  found.sort((x, y) =>
    y.pair.shared - x.pair.shared
    || (x.pair.unmatchedA + x.pair.unmatchedB) - (y.pair.unmatchedA + y.pair.unmatchedB)
    || x.pair.fuzzy - y.pair.fuzzy
    || Number(y.equal) - Number(x.equal)
    || x.index - y.index);
  return { kind: 'near', ids: found.slice(0, MAX_NEAR).map((c) => existing[c.index]!.id) };
}

// ---------------------------------------------------------------------------------------------------------
// Display form of a NEW lecturer's name

/** A table entry of its own: a poster word such as "constructor" or "__proto__" is a word, never a member of the object's prototype. */
function own<T>(table: Readonly<Record<string, T>>, key: string): T | undefined {
  return Object.prototype.hasOwnProperty.call(table, key) ? table[key] : undefined;
}

function titleCase(piece: string): string {
  return piece.replace(/(^|[^\p{L}'\u2019])(\p{L})/gu, (_m, pre: string, ch: string) => pre + ch.toUpperCase());
}

/**
 * The stored form of a NEW lecturer's name. Leading "Ust", "Ust.", "Ustz" become "Ustaz"; "Ustzh" becomes
 * "Ustazah"; glued titles are split ("ProfDr" to "Prof Dr"); words in title case (small capitals and all
 * capitals folded); "bin" and "binti" in lower case; "Dr", "Prof", "Hj", "Ir" kept as written abbreviations;
 * given names are NOT expanded or respelt ("Md" stays "Md", "Abd" stays "Abd"). At most 120 characters.
 */
export function displayLecturerName(posterText: string): string {
  if (typeof posterText !== 'string' || posterText === '') return '';
  let s = stripInvisible(posterText.slice(0, MAX_INPUT_UNITS)).normalize('NFC').replace(/\s+/g, ' ').trim();
  s = s.replace(/(?<!\p{L})ph\.?d(?!\p{L})/giu, 'phd');
  s = s.replace(/(\p{Ll})(?=\p{Lu})/gu, '$1 ');
  const out: string[] = [];
  const push = (piece: string): void => {
    const lower = piece.toLowerCase();
    if (out.length > 0 && DISPLAY_LOWER.includes(lower)) { out.push(lower); return; }
    out.push(own(DISPLAY_TITLE_FORMS, lower) ?? titleCase(lower));
  };
  for (const word of s.split(' ')) {
    if (word === '') continue;
    const parts = word.includes('.') ? word.split('.').filter((x) => x !== '') : [word];
    for (const part of parts) {
      if (word.includes('.') && /^\p{L}$/u.test(part)) { out.push(`${part.toUpperCase()}.`); continue; }
      for (const piece of splitGlue(part.toLowerCase())) for (const sub of own(DISPLAY_SPLIT, piece) ?? [piece]) push(sub);
    }
  }
  return [...out.join(' ')].slice(0, KI_LIMITS.lecturer).join('').trim();
}
