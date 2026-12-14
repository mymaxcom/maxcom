/**
 * Which "MAXCOM" in a translated box-screen text is the standalone name (shown as the wordmark image) and which stays
 * text. One pure rule, used by `MxText`.
 *
 * Standalone: "awan MAXCOM", "MAXCOM cloud", "سحابة MAXCOM", "Pelayan MAXCOM", "this MAXCOM", "جهاز MAXCOM", "بـ MAXCOM".
 * Stays text:
 *  - inside a product name: "MAXCOM Kiosk Box", "MAXCOM Kiosk Server";
 *  - inside a role name: "Pentadbir MAXCOM", "MAXCOM Administrator", "مسؤول MAXCOM", and the installer in the same
 *    way ("pemasang MAXCOM", "MAXCOM installer", "مُركِّب MAXCOM");
 *  - when it is part of a longer word, an address, a code or a file name ("MAXCOM.exe", "maxcom-box", "MAXCOM2");
 *  - when it sits straight inside quotes (a quoted menu name).
 * A string without the name is returned as one text part, unchanged.
 */
export type MxPart = { text: string } | { mark: true };

const NAME = 'MAXCOM';

/** Latin letters, digits and the characters of an address, a code or a file name: the name is not alone next to them. */
const GLUE = /[A-Za-z0-9_@\\#%]/;
/** Punctuation that joins the name to a neighbour only when an alphanumeric follows it ('MAXCOM.exe'), not at a sentence end. */
const JOIN = /[.:/-]/;
const ALNUM = /[A-Za-z0-9]/;
/** A quote or bracket straight round the name: a quoted menu name. */
const OPEN_QUOTE = /["'`“‘«‹「\[(]/;
const CLOSE_QUOTE = /["'`”’»›」\])]/;

/** Role words just before the name: "Pentadbir MAXCOM", "مسؤول MAXCOM" (with the article; Arabic marks are dropped first). */
const ROLE_BEFORE =
  /(?:^|[^A-Za-z؀-ۿ])(?:pentadbir|pemasang|administrator|installer|مسؤول|المسؤول|مركب|المركب)\s+$/i;
/** Arabic short-vowel marks and tatweel. */
const AR_MARKS = /[ً-ْـ]/g;
/** Product and role words just after the name: "MAXCOM Kiosk Box", "MAXCOM Administrator". */
const ROLE_AFTER = /^\s+(?:kiosk|administrator|installer|admin)(?![A-Za-z0-9])/i;

/** Whether the name at `at` in `s` is the standalone name (true) or part of a longer name or a role (false). */
export function isStandaloneAt(s: string, at: number): boolean {
  const end = at + NAME.length;
  const prev = at > 0 ? s.charAt(at - 1) : '';
  const next = end < s.length ? s.charAt(end) : '';
  if (prev !== '' && GLUE.test(prev)) return false;
  if (next !== '' && GLUE.test(next)) return false;
  if (JOIN.test(next) && ALNUM.test(s.charAt(end + 1))) return false;
  if (JOIN.test(prev) && at > 1 && ALNUM.test(s.charAt(at - 2))) return false;
  if (JOIN.test(next) && ALNUM.test(s.charAt(end + 1))) return false;
  if (JOIN.test(prev) && at > 1 && ALNUM.test(s.charAt(at - 2))) return false;
  if (prev !== '' && next !== '' && OPEN_QUOTE.test(prev) && CLOSE_QUOTE.test(next)) return false;
  if (ROLE_BEFORE.test(s.slice(0, at).replace(AR_MARKS, ''))) return false;
  if (ROLE_AFTER.test(s.slice(end))) return false;
  return true;
}

/** Splits a text into text parts and wordmark marks, in order. Adjacent text is merged; the empty text gives no part. */
export function splitMaxcom(s: string): MxPart[] {
  const parts: MxPart[] = [];
  let last = 0;
  let from = 0;
  for (;;) {
    const at = s.indexOf(NAME, from);
    if (at < 0) break;
    from = at + NAME.length;
    if (!isStandaloneAt(s, at)) continue;
    if (at > last) parts.push({ text: s.slice(last, at) });
    parts.push({ mark: true });
    last = from;
  }
  if (last < s.length) parts.push({ text: s.slice(last) });
  if (parts.length === 0) parts.push({ text: s });
  return parts;
}

/** Whether `splitMaxcom(s)` finds at least one standalone name. */
export function hasStandaloneMaxcom(s: string): boolean {
  return splitMaxcom(s).some((p) => 'mark' in p);
}
