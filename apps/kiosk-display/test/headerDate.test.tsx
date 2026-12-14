import { render } from '@testing-library/preact';
import { describe, expect, it } from 'vitest';
import { KIOSK_TEMPLATE_IDS } from '@surau/core';
import { makeView } from './helpers.tsx';
import { ContentShell } from '../src/screens/ContentShell.tsx';
import { srcDir, themeCss } from './themeCss.ts';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// The date line of a content screen's head (Gregorian, then Hijri) sits under the surau name, left of the next-prayer
// chip and the clock. jsdom lays nothing out, so this holds the two things the layout rests on: the line can break
// between its two parts (each part stays whole), and the brand block is bounded so the break happens before the chip.
// The measured proof at 1920x1080, 1366x768, 1280x720 and 960x540 for every theme and language is in the picture run.

const strip = (css: string): string => css.replace(/\/\*[\s\S]*?\*\//g, '');
const rulesOf = (file: string, css: string) =>
  [...strip(css).matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ file, sel: m[1]!.trim().replace(/\s+/g, ' '), body: m[2]!.replace(/\s+/g, ' ') }));
const contract = rulesOf('contract.css', readFileSync(resolve(srcDir(), 'themes/contract.css'), 'utf8'));
const themes = KIOSK_TEMPLATE_IDS.flatMap((id) => (id === 'default' ? [] : rulesOf(id, themeCss(id))));
const dateRules = [...contract, ...themes].filter((r) => /\.shell-date\b/.test(r.sel) && !/\.sep\b/.test(r.sel) && !/\.shell-date > /.test(r.sel) && !/flex-direction:\s*column/.test(r.body));

describe('the content head date line never runs under the chip', () => {
  it('the Gregorian and the Hijri part are two spans of one line, so there is a place to break', () => {
    const r = render(<ContentShell view={makeView('2026-11-03', '15:52')} lang="en" />);
    const d = r.container.querySelector('.shell-date')!;
    expect(d.querySelector('.shell-greg')).toBeTruthy();
    expect(d.querySelector('.shell-hijri')).toBeTruthy();
  });
  it('the line may wrap, and only each part is kept whole', () => {
    const base = contract.find((r) => r.sel === ".stage[data-kind='content'] .shell-date")!;
    expect(base.body).toMatch(/flex-wrap:\s*wrap/);
    expect(base.body).not.toMatch(/white-space:\s*nowrap/);
    const parts = contract.find((r) => /\.shell-date > :is\(\.shell-greg, \.shell-hijri\)/.test(r.sel))!;
    expect(parts.body).toMatch(/white-space:\s*nowrap/);
  });
  it('no theme turns the wrapping off or sets the whole line to one row', () => {
    expect(dateRules.length).toBeGreaterThan(3);
    for (const r of dateRules) {
      expect(r.body, `${r.file}: ${r.sel}`).not.toMatch(/white-space:\s*nowrap/);
      expect(r.body, `${r.file}: ${r.sel}`).not.toMatch(/flex-wrap:\s*nowrap/);
    }
  });
  it('the brand block is bounded, so the date line breaks before it reaches the chip', () => {
    const brand = contract.find((r) => r.sel === ".stage[data-kind='content'] .region-brand")!;
    const rem = Number(/max-width:\s*([\d.]+)rem/.exec(brand.body)?.[1]);
    // the logo and gap take about 5 rem of it; the widest chip and clock leave about 43 rem of the stage's 100 rem to the left
    expect(rem).toBeGreaterThanOrEqual(34);
    expect(rem).toBeLessThanOrEqual(40);
  });
});
