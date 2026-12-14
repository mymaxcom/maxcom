import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { PNG } from 'pngjs';
import { KIOSK_TEMPLATE_IDS, SCREEN_IDS, THEME_TITLES } from '@surau/core';
import { BOX_SCREEN_IDS } from '../src/themes/cssCheck.ts';
import { EN_SRC, MS_SRC, buildGuide, fillSlots, guideTables } from '../../../scripts/build-theme-guide.mjs';

/** The Arabic guide (built from its own source and the English tables; no generator in this repository). */
const AR_GUIDE = fileURLToPath(new URL('../../../References/Arabic/theme-guide-ar.html', import.meta.url));
const ms = guideTables('ms');
const en = guideTables('en');

/** A folder with a small PNG of every picture name the guide may ask for. */
function fixtureShots(): string {
  const dir = mkdtempSync(join(tmpdir(), 'guide-shots-'));
  const png = PNG.sync.write(Object.assign(new PNG({ width: 16, height: 9 }), { data: Buffer.alloc(16 * 9 * 4, 200) }));
  const states = ['biasa', 'azan', 'masuk-waktu', 'iqamah', 'solat', 'jumaat', 'tiada-data', 'poster', 'normal', 'program', 'hadis', 'pengumuman', 'takwim', 'tabung', 'ayat', 'dhuha'];
  for (const s of states) writeFileSync(join(dir, `creative-${s}.png`), png);
  writeFileSync(join(dir, 'creative-normal-regions.png'), png);
  for (const t of ['default', 'colourful', 'creative', 'oldschool', 'minimal', 'arabic', 'bar', 'flipboard']) writeFileSync(join(dir, `${t}-biasa.png`), png);
  return dir;
}

describe('the theme guide, generated from the contract', () => {
  it('the screens table holds every catalog id exactly once, in order', () => {
    const ids = [...ms.screens.matchAll(/<code class="sid">([a-z-]+)<\/code>/g)].map((m) => m[1]);
    expect(ids).toEqual([...SCREEN_IDS]);
  });

  it('regions, attributes and variables are all there', () => {
    for (const c of ['.region-main', '.region-prayers', '.region-clock', '.region-brand', '.region-ticker', '.region-live-strip', '.region-next', '.arab', '.arab-tarjamah']) {
      expect(ms.regions + ms.arabic, c).toContain(c);
    }
    for (const a of ['data-screen', 'data-phase', 'data-card', 'data-live', 'data-align', 'data-lang']) expect(en.attributes, a).toContain(a);
    for (const v of ['--bg-image', '--bg-fit', '--bg-size', '--bg-pos', '--shade', '--accent', '--text', '--font', '--scale', 'data-align']) expect(en.variables, v).toContain(v);
  });

  it('limits and refusals come from the code', () => {
    expect(ms.files).toContain('15 MB');
    expect(ms.files).toContain('60');
    expect(ms.files).toContain('images/semua');
    expect(ms.refused).toContain('Tema ini memerlukan MAXCOM yang lebih baharu');
    expect(en.refused).toContain('This theme needs a newer MAXCOM');
    for (const id of BOX_SCREEN_IDS) expect(en.refused, id).toContain(id);
  });

  it('the Chrome 91 list is the validator\'s own', () => {
    for (const w of ['@container', '@layer', 'color-mix()', 'CSS nesting']) expect(en.warnings, w).toContain(escape(w));
    // backdrop-filter is now an error (it can hide the clock), so it is no longer a warning
    expect(en.warnings).not.toContain('backdrop-filter');
  });

  it('theme names are the eight English names in both languages', () => {
    for (const n of ['Default', 'Colourful', 'Creative', 'Old School', 'Minimal', 'Arabic Art', 'Bar', 'Flipboard']) {
      expect(ms.themes).toContain(n);
      expect(en.themes).toContain(n);
    }
  });

  it('both sources fill completely and have the same 14 sections', () => {
    const a = fillSlots(readFileSync(MS_SRC, 'utf8'), ms);
    const b = fillSlots(readFileSync(EN_SRC, 'utf8'), en);
    expect(a).not.toContain('<!--slot:');
    expect(a).not.toContain('{{contract}}');
    expect((a.match(/<h2/g) ?? []).length).toBe(14);
    expect((b.match(/<h2/g) ?? []).length).toBe(14);
  });

  it('the v1 pack rules are in the guide: no fonts, PNG or JPEG only, the refused properties, the scoping, the new refusal codes', () => {
    for (const t of [en, ms]) {
      expect(t.files).not.toContain('woff2');
      expect(t.files).not.toContain('webp');
      expect(t.files).toContain('1 MB');
      for (const code of ['css_font', 'css_property', 'css_scope', 'css_string', 'too_many_installs', 'bad_font', 'reserved_name']) expect(t.refused, code).toContain(code);
      expect(t.refused).not.toContain('woff2');
    }
    const enHtml = fillSlots(readFileSync(EN_SRC, 'utf8'), en);
    const msHtml = fillSlots(readFileSync(MS_SRC, 'utf8'), ms);
    for (const html of [enHtml, msHtml]) {
      for (const w of ['mix-blend-mode', 'transform', 'z-index', 'pointer-events', '!important', '.screen--shell', '.shell-top', 'data-live-layout', 'data-harakat', 'data-kind', 'arab-ayat', 'text-indent', 'data-theme']) {
        expect(html, w).toContain(w);
      }
      expect(html).not.toMatch(/fonts\/&lt;/);
      expect(html).not.toContain('mxf-');
      expect(html).not.toContain('.webp');
    }
    expect(en.attributes).toContain('data-kind');
    expect(en.attributes).toContain('data-live-layout');
    expect(en.attributes).toContain('data-harakat');
    expect(en.protected).toContain('z-index: 35');
    expect(en.protected).toContain('every 60 seconds');
    expect(ms.protected).toContain('setiap 60 saat');
  });


  it('the themes table has a figure for every built-in id', () => {
    for (const t of [ms, en]) {
      expect((t.themes.match(/<figure>/g) ?? []).length).toBe(KIOSK_TEMPLATE_IDS.length);
      for (const id of KIOSK_TEMPLATE_IDS) {
        expect(t.themes, id).toContain(`<strong>${THEME_TITLES[id]}</strong> (<code>${id}</code>)`);
        expect(t.themes, id).toContain(`${id}-biasa.png`);
      }
    }
  });

  it('the guide names Bar and Flipboard with their ids in the three languages', () => {
    const ar = readFileSync(AR_GUIDE, 'utf8');
    const pages = [fillSlots(readFileSync(MS_SRC, 'utf8'), ms), fillSlots(readFileSync(EN_SRC, 'utf8'), en), ar];
    for (const html of pages) {
      for (const [name, id] of [['Bar', 'bar'], ['Flipboard', 'flipboard']]) {
        expect(html, name).toContain(`<strong>${name}</strong> (<code>${id}</code>)`);
      }
    }
    // no sentence still counts six themes
    expect(pages[0]).toContain('Lapan tema terbina dalam MAXCOM');
    expect(pages[0]).not.toContain('Enam tema terbina dalam');
    expect(pages[1]).toContain('The eight built-in themes');
    expect(pages[1]).not.toContain('The six built-in');
    expect(ar).toContain('القوالب المدمجة الثمانية');
    expect(ar).not.toContain('القوالب المدمجة الستة');
  });

  it('pack authors are told about the tab, the cells and the screens that keep the clock, in the three languages', () => {
    const ar = readFileSync(AR_GUIDE, 'utf8');
    const pages = [fillSlots(readFileSync(MS_SRC, 'utf8'), ms), fillSlots(readFileSync(EN_SRC, 'utf8'), en), ar];
    for (const html of pages) {
      for (const w of ['<code>.pcell-tag</code>', '<code>.fd</code>', '<code>--hair</code>', '<code>--text</code>', '<code>--accent</code>', '<code>--ink</code>']) expect(html, w).toContain(w);
    }
  });

  it('the guide text has no dash, arrow or approx sign, in the three languages', () => {
    const ar = readFileSync(AR_GUIDE, 'utf8').replace(/<style>[\s\S]*?<\/style>/g, ' ').replace(/data:[^"')]+/g, ' ').replace(/<[^>]+>/g, ' ');
    for (const text of [
      fillSlots(readFileSync(MS_SRC, 'utf8'), ms).replace(/<[^>]+>/g, ' '),
      fillSlots(readFileSync(EN_SRC, 'utf8'), en).replace(/<[^>]+>/g, ' '),
      ar,
    ]) {
      for (const sym of ['—', '–', '→', '←', '≈']) expect(text).not.toContain(sym);
    }
    // the new paragraphs never use the word for a camera brand or the box in the word the app avoids
    const msText = fillSlots(readFileSync(MS_SRC, 'utf8'), ms);
    const from = msText.indexOf('Dua tema baharu');
    const para = msText.slice(from, msText.indexOf('</p>', from));
    expect(para.length).toBeGreaterThan(100);
    expect(para.toLowerCase()).not.toContain('kotak');
  });

  it('a slot without a table, or a table without a slot, throws', () => {
    expect(() => fillSlots('<!--slot:nope-->', ms)).toThrow();
    expect(() => fillSlots(readFileSync(EN_SRC, 'utf8').replace('<!--slot:sample-->', ''), en)).toThrow(/no slot/);
  });

  it('BM wording and symbols', () => {
    const text = fillSlots(readFileSync(MS_SRC, 'utf8'), ms).replace(/<[^>]+>/g, ' ');
    for (const w of ['unduh', 'unggah', 'bisa', 'butuh', 'kamu', 'gimana', 'silakan', 'berkas']) expect(text.toLowerCase(), w).not.toMatch(new RegExp(`\\b${w}\\b`));
    for (const s of ['—', '–', '→', '←', '≈', '✓']) expect(text).not.toContain(s);
    expect(text).toContain('muat turun');
    expect(text).toContain('muat naik');
  });

  it('no dashes or arrows in the English guide either', () => {
    const text = fillSlots(readFileSync(EN_SRC, 'utf8'), en).replace(/<[^>]+>/g, ' ');
    for (const s of ['—', '–', '→', '←', '≈', '✓']) expect(text).not.toContain(s);
  });

  it('the contract promise is stated in both', () => {
    expect(readFileSync(MS_SRC, 'utf8')).toContain('Nombor kontrak hanya naik apabila ada perubahan yang memecahkan tema lama. Tema lama terus berfungsi pada versi kontraknya sekurang-kurangnya setahun.');
    expect(readFileSync(EN_SRC, 'utf8')).toContain('The contract number goes up only on a breaking change. Older themes keep working on their contract version for at least a year.');
  });

  it('the built page loads nothing from outside', async () => {
    const out = mkdtempSync(join(tmpdir(), 'guide-out-'));
    await buildGuide({ shots: fixtureShots(), outDir: out });
    for (const f of ['panduan-tema.html', 'theme-guide.html']) {
      const html = readFileSync(join(out, f), 'utf8');
      expect(html).not.toMatch(/(?:src|href)\s*=\s*["']https?:/i);
      expect(html).not.toMatch(/<link\b/i);
      expect(html).not.toMatch(/<script\b/i);
      expect(html).not.toMatch(/src="shots\//);
      expect(html).toContain('data:image/jpeg;base64,');
      expect(html).toContain('<style>');
    }
  }, 60_000);
});

function escape(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
