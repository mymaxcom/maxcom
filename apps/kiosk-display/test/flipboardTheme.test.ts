import { describe, expect, it } from 'vitest';
import { themeCss } from './themeCss.ts';

const css = themeCss('flipboard');
const S = ".stage[data-template='flipboard']";

/** The rules as { selector list, body }, comments removed, @media blocks flattened. */
function rulesOf(text: string): Array<{ sel: string; body: string }> {
  const t = text.replace(/\/\*[\s\S]*?\*\//g, '');
  const out: Array<{ sel: string; body: string }> = [];
  const re = /([^{}]+)\{([^{}]*)\}/g;
  for (let m = re.exec(t); m; m = re.exec(t)) {
    const sel = m[1]!.trim().replace(/^@media[^{]*$/, '');
    if (sel !== '' && !sel.startsWith('@')) out.push({ sel: sel.replace(/\s+/g, ' '), body: m[2]!.replace(/\s+/g, ' ').trim() });
  }
  return out;
}
/** A selector list split at its top-level commas. */
function selectors(list: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let cur = '';
  for (const ch of list) {
    if (ch === '(' || ch === '[') depth += 1;
    if (ch === ')' || ch === ']') depth -= 1;
    if (ch === ',' && depth === 0) {
      parts.push(cur.trim());
      cur = '';
    } else cur += ch;
  }
  parts.push(cur.trim());
  return parts;
}
const rules = rulesOf(css);
const declarations = (body: string): Array<[string, string]> =>
  body.split(';').map((d) => d.trim()).filter(Boolean).map((d) => {
    const i = d.indexOf(':');
    return [d.slice(0, i).trim(), d.slice(i + 1).trim()];
  });

/** Selectors that reach a protected role (clock, prayers, countdowns, next, logo) or a part inside one. */
const PROTECTED = /\.(?:clock\b|clock__|clock--compact|phase__clock|hm\b|ap\b|next\b|next__|next--chip|chip-|pbar|strip|pcell|fd\b|fd__|fd-sep|phase__big|logo|ident__logo)|\[data-flaps|\[data-role=/;

describe('the Flipboard stylesheet', () => {
  it('every selector is scoped to flipboard', () => {
    expect(rules.length).toBeGreaterThan(50);
    for (const r of rules) for (const s of selectors(r.sel)) expect(/^\.stage(?:\[[^\]]+\])*\[data-template='flipboard'\]/.test(s), s).toBe(true);
  });

  it('no filter, blend, perspective, backdrop-filter or will-change', () => {
    for (const r of rules) {
      for (const [p, v] of declarations(r.body)) {
        expect(p, r.sel).not.toMatch(/^(?:mix-blend-mode|perspective|backdrop-filter|-webkit-backdrop-filter|will-change)$/);
        if (p === 'filter') expect(v, r.sel).toBe('none');
      }
    }
    expect(css).not.toMatch(/backdrop-filter\s*:/);
  });

  it('this file defines no keyframes and no animation or transition (the flip is contract.css)', () => {
    expect(css).not.toMatch(/@keyframes/);
    for (const r of rules) {
      for (const [p, v] of declarations(r.body)) {
        if (/^(?:animation|animation-name|transition)/.test(p)) expect(v, `${r.sel} ${p}`).toBe('none');
      }
    }
  });

  it('the flap tile colour is on .fd, not on .fd__v', () => {
    const cell = rules.find((r) => /> \.fd$/.test(r.sel));
    expect(cell?.body).toContain('background: var(--flap-bg)');
    expect(cell?.body).toContain('color: var(--flap-fg)');
    // no padding and no top border on the cell: the leaf's glyph (twice the leaf high) lands on the resting digit
    expect(cell?.body).toContain('padding: 0');
    expect(cell?.body).toContain('border: 0');
    expect(cell?.body).toContain('line-height: var(--ch)');
    expect(cell?.body).toContain('height: var(--ch)');
    // Flipboard puts no rule on a leaf's digit of its own: the chip's size rules name the count's own <b> only
    // (`.chip-cd > b`), so a leaf's <b> keeps the structure's font from contract.css
    expect(rules.filter((r) => /\.fd__v|\.fd__leaf|\.fd__hinge/.test(r.sel))).toEqual([]);
    // the countdown flaps are yellow with black digits, the clock's the tile colour with white
    expect(rules.find((r) => r.sel === `${S} [data-flaps='cd']`)?.body).toMatch(/--flap-bg: var\(--accent\);.*--flap-fg: var\(--ink\)/);
    expect(rules.find((r) => r.sel === `${S} [data-flaps]`)?.body).toMatch(/--flap-bg: var\(--hair\);.*--flap-fg: var\(--text\)/);
  });

  it('no pseudo-element inside the clock, the next block or the chip', () => {
    for (const r of rules) {
      for (const s of selectors(r.sel)) {
        if (!/::?(?:before|after)/.test(s)) continue;
        expect(s, s).not.toMatch(/\.(?:clock|phase__clock|next|chip-|fd)\b|\[data-flaps/);
      }
    }
  });

  it('the only pseudo-element in the prayer row is the tile hinge', () => {
    const pseudo = rules.filter((r) => /::?(?:before|after)/.test(r.sel));
    expect(pseudo.length).toBe(1);
    expect(pseudo[0]!.sel).toMatch(/\.pcell::after$/);
    expect(pseudo[0]!.body).toContain('pointer-events: none');
  });

  it('no transform on or inside a protected role', () => {
    for (const r of rules) {
      if (!selectors(r.sel).some((s) => PROTECTED.test(s))) continue;
      for (const [p, v] of declarations(r.body)) {
        if (p === 'transform' || p === 'opacity' || p === 'clip-path' || p === 'mask-image') expect(`${p}: ${v}`, r.sel).toMatch(/^(?:transform: none|opacity: 1|clip-path: none|mask-image: none)$/);
      }
    }
  });

  it('shows a menu picture with a shade above it', () => {
    expect(css).toContain(`${S}[data-bg='image'] .bg__menu`);
    expect(css).toContain(`${S}[data-bg='image'] .bg__shade { display: block; background: rgb(0 0 0 / var(--shade, 0)); }`);
  });

  it('plates free text for both tones with the one shared rule', () => {
    expect(css).toContain(`${S}[data-pic='dark'] { --plate-bg:`);
    expect(css).toContain(`${S}[data-pic='light'] { --plate-bg:`);
    expect(css.match(/box-shadow: 0 0 0 var\(--plate-pad\) var\(--plate-bg\);/g)?.length).toBe(1);
  });

  it('sets the palette only through the allowed variables', () => {
    const allowed = /^--(?:accent|accent-2|text|ink|muted|paper|hair|rule|accent-rgb|glass-rgb)$/;
    for (const r of rules) {
      for (const [p, v] of declarations(r.body)) {
        if (/#[0-9a-f]{3,8}\b/i.test(v)) expect(p, `${r.sel} ${p}: ${v}`).toMatch(allowed);
        // a literal colour other than black or white overlays is a token too
        for (const m of v.matchAll(/rgb\((\d+) (\d+) (\d+)/g)) {
          const grey = m[1] === m[2] && m[2] === m[3];
          expect(grey, `${r.sel} ${p}: ${v}`).toBe(true);
        }
      }
    }
    const tokens = rules.find((r) => r.sel === S)!.body;
    for (const t of ['--paper: #0a0a0a', '--hair: #262626', '--text: #ffffff', '--muted: #d0d0d0', '--accent: #ffd400', '--ink: #000000']) expect(tokens).toContain(t);
  });

  it('phase title and sub follow --scale, the countdown and the clock do not', () => {
    for (const r of rules) {
      const size = /font-size:\s*([^;]+)/.exec(r.body)?.[1];
      if (!size) continue;
      if (/\.phase__(?:title|sub)$/.test(r.sel)) expect(size, r.sel).toContain('var(--scale, 1)');
      if (/\.phase__big$|\[data-flaps/.test(r.sel)) expect(size, r.sel).not.toContain('--scale');
    }
  });

  it('logical properties only (no left or right offsets, no inset-inline shorthand)', () => {
    for (const r of rules) {
      for (const [p] of declarations(r.body)) {
        expect(p, r.sel).not.toMatch(/^(?:left|right|margin-left|margin-right|padding-left|padding-right|border-left|border-right|inset-inline)$/);
      }
    }
  });
});
