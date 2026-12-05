// MAXCOM: renders the Windows installer wizard images from the brand SVGs (branding/maxcom).
//   wizard-large-<w>x<h>.png  side panel of the Welcome and Finished pages (164:314), full MAXCOM logo
//   wizard-small-<n>.png      top-right image of the inner pages, the MAXCOM mark
// Sizes follow the Inno Setup 6.7 image areas per DPI (100% to 200%), so Setup picks the closest one.
// Uses Playwright (root devDependency) with the installed Microsoft Edge. The PNGs are committed; run again only
// when the brand or the layout changes.
// Usage: node scripts/setup/wizard/make-wizard-images.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const here = dirname(fileURLToPath(import.meta.url));
const repo = join(here, '..', '..', '..');
const brand = join(repo, 'branding', 'maxcom');
const strip = (s) => s.replace(/<\?xml[^>]*>\s*/, '').replace(/<title>[^<]*<\/title>/, '');
const wordmarkDark = strip(readFileSync(join(brand, 'maxcom-wordmark-dark.svg'), 'utf8'));
const markDark = strip(readFileSync(join(brand, 'maxcom-mark-dark.svg'), 'utf8'));

const LARGE = [
  [202, 386],
  [269, 515],
  [336, 643],
  [403, 772],
  [430, 824],
];
const SMALL = [58, 77, 97, 116, 124];

// Side panel: dark green like the MAXCOM screens, the full logo (mark plus wordmark) near the top,
// the product name under it, and a faint gold arc at the bottom. Drawn at 202 wide and scaled.
function largeHtml(w, h) {
  const k = w / 202;
  return `<!doctype html><html><head><meta charset="utf-8"><style>
html,body{margin:0;padding:0;overflow:hidden}
.p{position:relative;width:${w}px;height:${h}px;overflow:hidden;
  background:linear-gradient(170deg,#0B5C55 0%,#073F39 55%,#06302B 100%);font-family:"Segoe UI",sans-serif}
.logo{position:absolute;left:${18 * k}px;right:${18 * k}px;top:${46 * k}px}
.logo svg{display:block;width:100%;height:auto}
.rule{position:absolute;left:${18 * k}px;width:${34 * k}px;top:${112 * k}px;height:${2 * k}px;background:#F0C97A;border-radius:${k}px}
.name{position:absolute;left:${18 * k}px;right:${10 * k}px;top:${124 * k}px;color:#E4EEEC;font-size:${14 * k}px;font-weight:600;letter-spacing:${0.2 * k}px}
.arc{position:absolute;left:${-60 * k}px;bottom:${-90 * k}px;width:${260 * k}px;height:${260 * k}px;border-radius:50%;
  border:${1.2 * k}px solid rgba(240,201,122,.28)}
.arc2{position:absolute;left:${-20 * k}px;bottom:${-130 * k}px;width:${260 * k}px;height:${260 * k}px;border-radius:50%;
  border:${1 * k}px solid rgba(240,201,122,.16)}
</style></head><body><div class="p"><div class="logo">${wordmarkDark}</div><div class="rule"></div>
<div class="name">MAX Kiosk Server</div><div class="arc"></div><div class="arc2"></div></div></body></html>`;
}

// Inner-page image: the MAX mark on the dark green rounded square used by the app icon, with a small margin.
function smallHtml(n) {
  const pad = Math.round(n * 0.06);
  const s = n - 2 * pad;
  return `<!doctype html><html><head><meta charset="utf-8"><style>
html,body{margin:0;padding:0;background:transparent;overflow:hidden}
.o{width:${n}px;height:${n}px;display:flex;align-items:center;justify-content:center}
.i{width:${s}px;height:${s}px;background:#06302B;border-radius:${Math.round(s * 0.22)}px;display:flex;align-items:center;justify-content:center}
.i svg{width:84%;height:84%;display:block}
</style></head><body><div class="o"><div class="i">${markDark}</div></div></body></html>`;
}

const browser = await chromium.launch({ channel: 'msedge', headless: true });
try {
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  for (const [w, h] of LARGE) {
    await page.setViewportSize({ width: w, height: h });
    await page.setContent(largeHtml(w, h));
    writeFileSync(join(here, `wizard-large-${w}x${h}.png`), await page.screenshot({ clip: { x: 0, y: 0, width: w, height: h } }));
  }
  for (const n of SMALL) {
    await page.setViewportSize({ width: n, height: n });
    await page.setContent(smallHtml(n));
    writeFileSync(
      join(here, `wizard-small-${n}.png`),
      await page.screenshot({ clip: { x: 0, y: 0, width: n, height: n }, omitBackground: true }),
    );
  }
} finally {
  await browser.close();
}
console.log('OK wizard images written to', here);
