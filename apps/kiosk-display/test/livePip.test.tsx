import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/preact';
import { makeView } from './helpers.tsx';
import { parseKioskLive } from '../src/data/live.ts';
import type { LiveView } from '../src/data/live.ts';
import { LiveScreen } from '../src/screens/LiveScreen.tsx';

// Task 16 (mockup 6A): while the Box lays a small picture over the main one, nothing the TV draws may cover it and the
// TV's panels are solid, so slide text never shows through them.
function src(file: string): string {
  const hit = [file, `apps/kiosk-display/${file}`].map((p) => resolve(process.cwd(), p)).find(existsSync);
  if (!hit) throw new Error(`${file} not found from ${process.cwd()}`);
  return readFileSync(hit, 'utf8');
}
const css = src('src/live/live.css');

const LIVE: LiveView = {
  live: true,
  since: '2026-11-05T06:00:00Z',
  kuliah: { label: 'Kuliah Maghrib', penceramah: 'Ustaz Ahmad Fauzi', topic: 'Adab menuntut ilmu' },
  audio: true,
  volume: 50,
  playable: true,
};
const view = () => makeView('2026-11-05', '14:00', {});

afterEach(cleanup);

describe('KioskLive.pip on the TV', () => {
  it('parseKioskLive keeps pip only when it is true', () => {
    const base = { live: true, since: null, kuliah: null, audio: false, volume: 50 };
    expect(parseKioskLive({ ...base, pip: true })).toMatchObject({ pip: true });
    expect(parseKioskLive({ ...base, pip: false })).not.toHaveProperty('pip');
    expect(parseKioskLive({ ...base, pip: 'yes' })).not.toHaveProperty('pip');
    expect(parseKioskLive(base)).not.toHaveProperty('pip');
  });

  it('the live screen carries live--pip only while pip is true', () => {
    const r = render(<LiveScreen view={view()} live={{ ...LIVE, pip: true }} lang="ms" onAir />);
    const root = r.container.querySelector('.screen--live')!;
    expect(root.classList.contains('live--pip')).toBe(true);
    r.rerender(<LiveScreen view={view()} live={LIVE} lang="ms" onAir />);
    expect(r.container.querySelector('.screen--live')!.classList.contains('live--pip')).toBe(false);
    r.rerender(<LiveScreen view={view()} live={{ ...LIVE, pip: false }} lang="ms" onAir />);
    expect(r.container.querySelector('.screen--live')!.classList.contains('live--pip')).toBe(false);
  });
});

/** Every rule body whose selector mentions `live--pip`, joined. */
function pipRules(): string {
  return css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('}')
    .filter((b) => (b.split('{')[0] ?? '').includes('live--pip'))
    .map((b) => `${b.split('{')[0]!.trim()} {${b.split('{')[1] ?? ''}}`)
    .join('\n');
}

describe('solid panels and a one-line strip under live--pip', () => {
  it('every panel ground a built-in theme gives the name, clock, next prayer, strip and notice in the full layout is opaque', () => {
    // The full layout is what every built-in theme wears over a live; its panel rules are the ones that decide whether
    // slide text shows through. (Measured on the rendered page too: computed grounds of all four panels, 8 themes.)
    expect(css).toMatch(/--live-plate:\s*rgb\(var\(--glass-rgb\)\);/);
    const PANEL = /(live-screen__ident|live-screen__time|next--chip|live-strip\b|live-notice)(?!__)/;
    const TRANSLUCENT = /rgba?\([^)]*\/\s*(0?\.\d+|0)\s*\)|rgba\([^)]*,\s*(0?\.\d+|0)\s*\)|hsla\(|transparent/;
    const themes = ['arabic', 'bar', 'colourful', 'creative', 'flipboard', 'minimal', 'oldschool'];
    const offenders: string[] = [];
    for (const t of themes) {
      const themeCss = src(`src/themes/${t}/theme.css`).replace(/\/\*[\s\S]*?\*\//g, '');
      for (const block of themeCss.split('}')) {
        const [sel, body] = [block.split('{')[0] ?? '', block.split('{')[1] ?? ''];
        if (!sel.includes("data-live-layout='full'") || !PANEL.test(sel)) continue;
        // only the ground itself; the tally block inside the strip lies over the plate and may be tinted
        if (/live-strip__tag|chip-cd|\.sep|__dot/.test(sel)) continue;
        for (const m of body.matchAll(/(?:^|[;\s])background(?:-color)?:\s*([^;]+)/g)) {
          if (TRANSLUCENT.test(m[1]!)) offenders.push(`${t}: ${sel.trim()} -> ${m[1]}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  it('the strip stays one line high: its top edge is at or below y=913 of 1080 even with a long speaker and topic', () => {
    const rules = pipRules();
    const strip = rules.split('}').find((b) => /\.live-screen__strip/.test(b.split('{')[0] ?? '')) ?? '';
    const h = strip.match(/(?:^|[\s;{])height:\s*([\d.]+)rem/);
    expect(h, 'a fixed strip height under live--pip').not.toBeNull();
    const edge = Number(css.match(/--live-edge-bottom:\s*([\d.]+)rem/)![1]);
    const unit = 1080 / 56.25; // 1rem on a 1080p TV
    const top = 1080 - (edge + Number(h![1])) * unit;
    expect(top).toBeGreaterThanOrEqual(913);
    // a long name or topic is cut, never wrapped, under live--pip
    expect(rules).toMatch(/\.live-strip__who[^{]*\{[^}]*white-space:\s*nowrap/);
    expect(rules).toMatch(/\.live-strip__topic[^{]*\{[^}]*-webkit-line-clamp:\s*1/);
  });
});
