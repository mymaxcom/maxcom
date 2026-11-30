// Contrast of every visible text on the rendered page, a MEASURE_MODULE hook of scripts/template-shots.mjs:
//
//   CONTRAST_OUT=<file.jsonl> MEASURE_MODULE=scripts/theme-contrast.mjs node scripts/template-shots.mjs <dir> bar,flipboard
//
// For each element with its own text the text colour is its computed colour; the ground is the most frequent colour of
// the screenshot inside the text's glyph box that is clearly not the text colour, so a tile, a tab or a plate under the
// text is the measured ground (comparing with the stage colour read black digits on yellow flaps as 1.06). Targets: the
// clock, the countdowns, the prayer names and times, the next marker and the phase title at least 7:1, every other text
// at least 4.5:1. One JSON line per text in CONTRAST_OUT; a text under its target is also printed as a CONTRAST-FAIL line.
import { appendFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const { PNG } = createRequire(resolve(here, '../apps/box-server/package.json'))('pngjs');
const OUT = process.env.CONTRAST_OUT ?? resolve(here, '../ui-preview/contrast.jsonl');

const lin = (c) => { const s = c / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
const lum = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
export const contrastRatio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

/** The most frequent colour of the box (sampled every other device pixel) that is far from the text colour; null if none. */
export function groundOf(png, box, fg) {
  const [x, y, w, h] = box;
  const counts = new Map();
  for (let yy = Math.max(0, y); yy < Math.min(png.height, y + h); yy += 2) {
    for (let xx = Math.max(0, x); xx < Math.min(png.width, x + w); xx += 2) {
      const i = (yy * png.width + xx) * 4;
      const c = [png.data[i], png.data[i + 1], png.data[i + 2]];
      if (Math.abs(c[0] - fg[0]) + Math.abs(c[1] - fg[1]) + Math.abs(c[2] - fg[2]) < 90) continue;
      const k = c.map((v) => v >> 3).join(',');
      counts.set(k, (counts.get(k) ?? 0) + 1);
    }
  }
  let best = null;
  let n = 0;
  for (const [k, v] of counts) if (v > n) { n = v; best = k; }
  return best === null ? null : best.split(',').map((v) => (Number(v) << 3) + 4);
}

export default async function contrast({ page, template, stateName }) {
  const png = PNG.sync.read(await page.screenshot());
  const dpr = await page.evaluate(() => devicePixelRatio);
  const items = await page.evaluate(() => {
    const PRIMARY = /\bfd\b|pcell__time|pcell-time|pcell__label|pcell-label|next__label|chip-k|chip-t|chip-cd|phase__title|phase__big|phase__clock|clock|\bhm\b|live-notice__value/;
    const out = [];
    for (const el of document.querySelectorAll('.stage *')) {
      if (el.closest('[aria-hidden="true"], .host-exit, .preview-ribbon, svg')) continue;
      const own = [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim() !== '');
      if (own.length === 0) continue;
      const cs = getComputedStyle(el);
      let op = 1;
      for (let p = el; p; p = p.parentElement) op *= Number(getComputedStyle(p).opacity);
      if (cs.visibility !== 'visible' || op < 0.05) continue;
      const r = document.createRange();
      r.selectNodeContents(own[0]);
      const b = r.getBoundingClientRect();
      if (b.width < 2 || b.height < 2 || b.right < 0 || b.bottom < 0 || b.left > innerWidth || b.top > innerHeight) continue;
      const m = /rgba?\(([\d.]+), ([\d.]+), ([\d.]+)/.exec(cs.color);
      const chain = [el, el.parentElement, el.parentElement?.parentElement].map((e) => (e && typeof e.className === 'string' ? e.className : '')).join(' ');
      out.push({
        text: own[0].textContent.trim().slice(0, 24),
        cls: `${el.parentElement?.className ?? ''} > ${el.className}`.slice(0, 90),
        fg: m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null,
        box: [b.left, b.top, b.width, b.height],
        primary: PRIMARY.test(chain),
      });
    }
    return out;
  });
  for (const it of items) {
    if (!it.fg) continue;
    const bg = groundOf(png, it.box.map((v) => Math.round(v * dpr)), it.fg);
    if (!bg) continue;
    const ratio = Number(contrastRatio(it.fg, bg).toFixed(2));
    const target = it.primary ? 7 : 4.5;
    const rec = { size: `${png.width}x${png.height}`, template, state: stateName, ...it, bg, ratio, target, pass: ratio >= target };
    appendFileSync(OUT, JSON.stringify(rec) + '\n');
    if (!rec.pass) console.log(`CONTRAST-FAIL ${template}-${stateName} ${ratio}:1 < ${target} "${it.text}" (${it.cls}) fg ${it.fg} bg ${bg}`);
  }
}
