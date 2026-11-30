import { KI_LIMITS } from './types.ts';

// Cf (format: bidi overrides, zero width, soft hyphen) goes without a trace. Cc (controls, line breaks, tabs) and the
// line and paragraph separators (Zl, Zp) become a space first so two lines do not run together.
const SPACE_LIKE = /[\p{Cc}\p{Zl}\p{Zp}]+/gu;
const FORMAT = /\p{Cf}/gu;

/** NFC; removes every Cc and Cf character (bidi overrides, zero width, soft hyphen) and line breaks; folds runs of white space; trims; cuts to `max` code points. Never throws. A non string gives ''. */
export function cleanText(v: unknown, max: number): string {
  if (typeof v !== 'string') return '';
  const limit = Number.isFinite(max) && max > 0 ? Math.floor(max) : 0;
  const nfc = v.normalize('NFC').replace(SPACE_LIKE, ' ').replace(FORMAT, '');
  const folded = nfc.replace(/\s+/g, ' ').trim();
  const cps = Array.from(folded);
  return (cps.length > limit ? cps.slice(0, limit).join('') : folded).trim();
}

/** A display file name: last path segment only (both slash kinds), cleanText, characters outside [letters, digits, space, . _ ( ) -] replaced by '_', at most KI_LIMITS.fileName, 'jadual' when empty. Never used as a path. */
export function safeFileName(v: unknown): string {
  const raw = typeof v === 'string' ? v : '';
  const last = raw.split(/[\\/]/).pop() ?? '';
  const cleaned = cleanText(last, KI_LIMITS.fileName);
  const safe = cleaned.replace(/[^\p{L}\p{N} ._()-]/gu, '_').trim();
  // Nothing but dots (or nothing at all) is not a name.
  if (safe === '' || /^\.+$/.test(safe)) return 'jadual';
  return safe;
}
