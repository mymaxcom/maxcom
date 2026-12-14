import { render } from '@testing-library/preact';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { KIOSK_TEMPLATE_IDS, validateFeatureSettings } from '@surau/core';
import { LiveStrip } from '../src/live/LiveLayer.tsx';
import type { LiveView } from '../src/data/live.ts';
import { nameStepClass, speakerStepClass } from '../src/ui/nameStep.ts';
import { themeCss } from './themeCss.ts';

/** The longest surau name the settings take. */
const MAX = 80;
const src = (file: string): string => {
  const hit = [file, `apps/kiosk-display/${file}`].map((p) => resolve(process.cwd(), p)).find(existsSync);
  if (!hit) throw new Error(`${file} not found`);
  return readFileSync(hit, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
};

describe('the surau name steps down by its length, never out of sight', () => {
  it('the limit of the settings is the one the steps are drawn for', () => {
    expect(validateFeatureSettings('surauInfo', { name: 'a'.repeat(MAX) }).ok).toBe(true);
    expect(validateFeatureSettings('surauInfo', { name: 'a'.repeat(MAX + 1) }).ok).toBe(false);
  });
  it('one class per step', () => {
    const at = (n: number): string => nameStepClass('a'.repeat(n));
    expect([0, 16].map(at)).toEqual(['', '']);
    expect([17, 22].map(at)).toEqual([' name-t1', ' name-t1']);
    expect([23, 40].map(at)).toEqual([' name-t2', ' name-t2']);
    expect([41, 60].map(at)).toEqual([' name-t3', ' name-t3']);
    expect([61, MAX, 200].map(at)).toEqual([' name-t4', ' name-t4', ' name-t4']);
  });
  it('an Arabic name is marked, so it is never letter-spaced; letters are counted, not UTF-16 units', () => {
    expect(nameStepClass('مسجد النور')).toBe(' name-ar');
    expect(nameStepClass('Surau النور')).toBe(' name-ar');
    expect(nameStepClass('م'.repeat(MAX))).toBe(' name-t4 name-ar');
    expect(nameStepClass('\u{1F54C}'.repeat(16))).toBe('');
  });
  it('a long speaker name on the live strip steps down, then takes a second line', () => {
    expect(speakerStepClass('Ustaz Ahmad Fauzi bin Hassan')).toBe('');
    expect(speakerStepClass('a'.repeat(44))).toBe('');
    expect(speakerStepClass('a'.repeat(45))).toBe(' is-long');
    expect(speakerStepClass('a'.repeat(200))).toBe(' is-long');
    const live = { live: true, since: null, kuliah: { label: 'Kuliah', penceramah: 'a'.repeat(60), topic: null }, audio: false, volume: 50, playable: true } as LiveView;
    expect(render(<LiveStrip live={live} lang="ms" onAir />).container.querySelector('.live-strip__who')!.classList.contains('is-long')).toBe(true);
  });
});

describe('no stylesheet cuts the surau name', () => {
  const files = ['src/styles.css', 'src/themes/contract.css', 'src/live/live.css', 'src/screens/azan-full.css'].map((f) => [f, src(f)] as const);
  const all = [...files, ...KIOSK_TEMPLATE_IDS.map((id) => [id, themeCss(id).replace(/\/\*[\s\S]*?\*\//g, '')] as const)];
  const rules = all.flatMap(([file, css]) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ file, sel: m[1]!.trim().replace(/\s+/g, ' '), body: m[2]! })));
  const names = rules.filter((r) => /\.(?:ident__name|brand-name)\b/.test(r.sel));
  it('no clamp, no ellipsis, no single line, no hidden overflow on it', () => {
    expect(names.length).toBeGreaterThan(20);
    for (const r of names) expect(r.body, `${r.file}: ${r.sel}`).not.toMatch(/line-clamp:\s*\d|text-overflow:\s*ellipsis|white-space:\s*nowrap|overflow:\s*hidden/);
  });
  it('every size of it goes through the steps and stops at 18px on a 1080p TV', () => {
    for (const r of names) {
      const size = /(?:^|[\s;])font-size:\s*([^;]+)/.exec(r.body)?.[1]?.trim();
      if (!size || /\.live-screen__ident/.test(r.sel)) continue;
      expect(size, `${r.file}: ${r.sel}`).toMatch(/^max\(0\.9375rem, calc\(.+ \* var\(--bn-fk, 1\)\)\)$/);
    }
  });
});
