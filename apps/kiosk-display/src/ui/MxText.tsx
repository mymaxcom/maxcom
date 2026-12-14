import type { ComponentChildren } from 'preact';
import logoUrl from '../assets/brand/maxcom-logo.svg';
import { splitMaxcom } from './mxMark.ts';

/** The standalone name as the wordmark, inline in a line of text. `alt` keeps the name for screen readers and tests. */
export function MxMark() {
  return <img class="mx-mark" src={logoUrl} alt="MAXCOM" data-role="mx-mark" decoding="async" />;
}

/**
 * A translated text with every standalone "MAXCOM" drawn as the wordmark image (see mxMark.ts for what is standalone)
 * and the rest as text. Takes what `tb` / `tbx` / `tl` return: a string, or a list of strings and elements (Arabic
 * values in `<bdi>`); elements pass through untouched. A text without the name comes back as the same string.
 * Never use it for `alt`, `title`, `aria-label` or a QR payload: those keep the plain string.
 */
export function MxText({ text }: { text: ComponentChildren }) {
  return <>{mxNodes(text)}</>;
}

function mxNodes(c: ComponentChildren): ComponentChildren {
  if (typeof c === 'string') {
    const parts = splitMaxcom(c);
    if (parts.length === 1 && 'text' in parts[0]!) return c;
    return parts.map((p, i) => ('mark' in p ? <MxMark key={i} /> : p.text));
  }
  if (Array.isArray(c)) return c.map((x) => mxNodes(x as ComponentChildren));
  return c;
}
