import { describe, expect, it } from 'vitest';
import { themeCss } from './themeCss.ts';

/**
 * Source checks of the Bar look (themes/bar/theme.css): a light theme with every prayer time in a bar across the
 * top and the highlighted prayer as a tab that drops below it. The look is drawn by CSS alone over the shared DOM, so
 * these checks hold the rules a built-in theme and the packs on it must keep: scoped selectors, no effects the TV box
 * cannot draw, nothing that moves or decorates a protected part, colours only through the variables a pack may set.
 */
const raw = themeCss('bar');
const css = raw.replace(/\/\*[\s\S]*?\*\//g, '');

/** The rules as { selector list, body }, @media blocks flattened. */
function rulesOf(text: string): Array<{ sel: string; body: string }> {
  const out: Array<{ sel: string; body: string }> = [];
  const re = /([^{}]+)\{([^{}]*)\}/g;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    const sel = m[1]!.trim().replace(/^@media[^{]*$/, '');
    if (sel !== '' && !sel.startsWith('@')) out.push({ sel: sel.replace(/\s+/g, ' '), body: m[2]!.replace(/\s+/g, ' ').trim() });
  }
  return out;
}
/** A selector list split on its top-level commas. */
function selectors(list: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let cur = '';
  for (const ch of list) {
    if (ch === '(' || ch === '[') depth += 1;
    if (ch === ')' || ch === ']') depth -= 1;
    if (ch === ',' && depth === 0) { parts.push(cur.trim()); cur = ''; } else cur += ch;
  }
  parts.push(cur.trim());
  return parts;
}
const rules = rulesOf(css);
const decls = (body: string): Array<[string, string]> =>
  body.split(';').map((d) => d.trim()).filter((d) => d !== '').map((d) => {
    const i = d.indexOf(':');
    return [d.slice(0, i).trim(), d.slice(i + 1).trim()] as [string, string];
  });

/** The protected roles' elements and their parts, as the shared DOM names them. */
const PROTECTED_PARTS = /\.(?:pbar|strip|pcell|pcell__label|pcell__time|pcell-label|pcell-time|pcell-tag|clock|clock__hm|clock__aside|clock--compact|hm|phase__clock|next|next--chip|region-next|chip-k|chip-t|chip-cd|chip-ap|next__label|phase__big|logo|ident__logo)(?![\w-])|\[data-role=/;

describe('bar theme stylesheet', () => {
  it('has a look: the stage rule and the background rule exist', () => {
    expect(css).toContain(".stage[data-template='bar'] {");
    expect(css).toMatch(/\.stage\[data-template='bar'\] \.bg__img/);
  });

  it('every selector is scoped to bar', () => {
    expect(rules.length).toBeGreaterThan(60);
    for (const r of rules) for (const s of selectors(r.sel)) expect(s, s).toMatch(/^\.stage\[data-template='bar'\]/);
  });

  it('no filter, blend, perspective, backdrop-filter, will-change or animation', () => {
    for (const r of rules) {
      for (const [p, v] of decls(r.body)) {
        // (a filter may only be switched off: the shared drop shadow of the logo)
        if (p === 'filter') { expect(v, `${r.sel} { ${p} }`).toBe('none'); continue; }
        expect(p, `${r.sel} { ${p} }`).not.toMatch(/^(-webkit-)?(backdrop-filter|mix-blend-mode|perspective|will-change|transition)$/);
        // an animation may only be switched off (the shared warning pulse of the iqamah countdown)
        if (/^animation(-name)?$/.test(p)) expect(v, `${r.sel} { ${p} }`).toBe('none');
      }
    }
    expect(css).not.toMatch(/@keyframes/);
    expect(css).not.toMatch(/@media \(prefers-reduced-motion/);
  });

  it('no pseudo-element inside a protected role', () => {
    for (const r of rules) {
      for (const s of selectors(r.sel)) {
        if (!/::?(before|after)/.test(s)) continue;
        expect(s, s).not.toMatch(PROTECTED_PARTS);
      }
    }
  });

  it('no transform on or inside a protected role', () => {
    for (const r of rules) {
      if (!selectors(r.sel).some((s) => PROTECTED_PARTS.test(s))) continue;
      for (const [p, v] of decls(r.body)) {
        if (p === 'transform') expect(v, r.sel).toBe('none');
        if (p === 'opacity') expect(v, r.sel).toBe('1');
        if (/^(-webkit-)?(clip-path|mask|mask-image)$/.test(p)) expect(v, r.sel).toBe('none');
      }
    }
  });

  it('shows a menu picture with a shade above it', () => {
    expect(css).toContain(".stage[data-template='bar'][data-bg='image'] .bg__menu");
    expect(css).toContain(".stage[data-template='bar'][data-bg='image'] .bg__shade { display: block; background: rgb(0 0 0 / var(--shade, 0)); }");
  });

  it('plates free text for both tones with the one shared rule', () => {
    expect(css).toContain(".stage[data-template='bar'][data-pic='dark'] { --plate-bg:");
    expect(css).toContain(".stage[data-template='bar'][data-pic='light'] { --plate-bg:");
    expect(css.match(/box-shadow: 0 0 0 var\(--plate-pad\) var\(--plate-bg\);/g)?.length).toBe(1);
  });

  it('sets the palette only through the allowed variables', () => {
    const allowed = new Set(['--accent', '--accent-2', '--text', '--ink', '--muted', '--paper', '--hair', '--rule', '--accent-rgb', '--glass-rgb']);
    // literal colours live only in the token rules (the stage, the dimmed stage, the picture tones): every other rule
    // takes its colours from the variables, so a pack on Bar recolours the whole look
    const tokenRule = /^\.stage\[data-template='bar'\](\[data-(dim|pic|picture)[^\]]*\])?$/;
    for (const r of rules) {
      for (const [p, v] of decls(r.body)) {
        if (p.startsWith('--')) {
          if (tokenRule.test(r.sel)) continue;
          // a helper variable derives from the allowed ones (no literal colour of its own)
          expect(v, `${r.sel} { ${p} }`).not.toMatch(/#[0-9a-f]{3,6}\b|rgb\(\s*\d/i);
          continue;
        }
        if (tokenRule.test(r.sel)) continue;
        expect(v, `${r.sel} { ${p}: ${v} }`).not.toMatch(/#[0-9a-f]{3,6}\b/i);
        // a literal rgb() is a shadow or a scrim of plain black or white only
        for (const m of v.matchAll(/rgb\(\s*(\d+)\s+(\d+)\s+(\d+)/g)) expect(['0 0 0', '255 255 255'], `${r.sel} { ${p} }`).toContain(`${m[1]} ${m[2]} ${m[3]}`);
      }
    }
    // a literal colour in a token rule sets one of the allowed variables (the live screen's and the picture's own
    // shades are the contract's variables for those layers)
    for (const r of rules.filter((x) => tokenRule.test(x.sel))) {
      for (const [p, v] of decls(r.body)) {
        if (!p.startsWith('--') || !/#[0-9a-f]{3,6}\b|rgb\(\s*\d/i.test(v)) continue;
        if (p.startsWith('--live-') || p === '--plate-bg' || p === '--glow') continue;
        expect(allowed, `${r.sel} { ${p} }`).toContain(p);
      }
    }
  });

  it('phase title and sub follow --scale, the countdown and the clock do not', () => {
    for (const r of rules) {
      const size = decls(r.body).find(([p]) => p === 'font-size')?.[1];
      if (!size) continue;
      for (const s of selectors(r.sel)) {
        if (/\.phase__(title|sub)(?![\w-])\s*$/.test(s)) expect(size, s).toContain('var(--scale, 1)');
        if (/\.(phase__big|clock__hm|phase__time)(?![\w-])\s*$|\.clock--compact \.hm\s*$|\.phase__clock > \.num\s*$/.test(s)) expect(size, s).not.toContain('--scale');
      }
    }
  });

  it('logical properties only (no left or right offsets on the regions)', () => {
    for (const r of rules) {
      for (const [p, v] of decls(r.body)) {
        expect(p, r.sel).not.toMatch(/^(left|right|margin-left|margin-right|padding-left|padding-right|border-left|border-right|border-left-[a-z]+|border-right-[a-z]+|inset-inline)$/);
        if (p === 'text-align') expect(v, r.sel).not.toMatch(/^(left|right)$/);
        if (p === 'float') expect(v, r.sel).toBe('none');
      }
    }
  });

  it('the tab hangs below the bar by layout, not by a transform', () => {
    const tab = rules.filter((r) => selectors(r.sel).some((s) => /\.pcell\.is-current\s*$/.test(s)));
    expect(tab.length).toBeGreaterThan(0);
    expect(tab.some((r) => /height: 15\.625rem/.test(r.body))).toBe(true);
    expect(tab.some((r) => /box-shadow: 0 0\.417rem 0 var\(--ink\)/.test(r.body))).toBe(true);
  });

  it('Chrome 91 only: no aspect-ratio, no :where or :has, no inset-inline shorthand', () => {
    expect(css).not.toMatch(/aspect-ratio\s*:/);
    expect(css).not.toMatch(/:where\(|:has\(/);
    expect(css).not.toMatch(/\binset-inline\s*:/);
  });
});
