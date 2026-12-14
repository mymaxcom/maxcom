// NOTE: these shots are drawn by the current Chromium that Playwright ships, not by the T95's Chrome 91 WebView.
// They show layout and content; they are not proof of how Chrome 91 renders (outlines, `gap`, newer CSS).
//
// UI/UX review matrix: every kiosk template x many data/config scenarios, at the viewport a TV box really gives
// the WebView (T95: 960x540 CSS px at DPR 2), plus one contact sheet per scenario (all templates side by side).
// Same offline method as ui-preview.mjs / template-shots.mjs: Vite dev server + seeded cache, /api aborted.
//
//   node scripts/uiux-matrix.mjs <outDir> [scenarioFilter[,another]] [templates] [WxH@dpr]
//
// Files: <outDir>/<scenario>/<template>.png and <outDir>/sheet-<scenario>.png. Prints one line per shot plus
// layout warnings (text clipped by its box, elements outside the stage, overlaps of key boxes).

import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, '..');
const appDir = resolve(repo, 'apps/kiosk-display');
const outDir = resolve(process.argv[2] ?? resolve(repo, 'ui-preview/matrix'));
const filters = process.argv[3] && process.argv[3] !== '-' ? process.argv[3].split(',') : [];
const ALL = ['default', 'colourful', 'creative', 'oldschool', 'minimal', 'arabic', 'bar', 'flipboard'];
const templates = process.argv[4] && process.argv[4] !== '-' ? process.argv[4].split(',') : ALL;
const vp = /^(\d+)x(\d+)@(\d+(?:\.\d+)?)$/.exec(process.argv[5] ?? '960x540@2');
const W = Number(vp[1]);
const H = Number(vp[2]);
const DPR = Number(vp[3]);
const PORT = Number(process.env.MATRIX_PORT ?? 5183);

const core = await import(pathToFileURL(resolve(repo, 'packages/core/src/index.ts')).href);
const baseDays = core.parseJakimCsv(readFileSync(resolve(repo, 'packages/core/test/fixtures/SGR01-2026.csv'), 'utf8'));
const fixturesDir = resolve(repo, 'ui-preview/fixtures');
const { IMAGES, makeContent } = await import(pathToFileURL(resolve(fixturesDir, 'content.mjs')).href);
const assets = new Map();
const assetIds = {};
for (const [key, file] of Object.entries(IMAGES)) {
  const body = readFileSync(resolve(fixturesDir, file));
  const id = createHash('sha256').update(body).digest('hex');
  assets.set(id, { body, contentType: file.endsWith('.svg') ? 'image/svg+xml' : 'image/png' });
  assetIds[key] = id;
}
function daysFor(emergency) {
  return baseDays.map((d) => (emergency && d.date === '2026-11-03'
    ? { ...d, source: 'calc', emergency: true, corrected: [], footerMs: 'Kiraan JAKIM 18/18, Shah Alam', footerEn: 'JAKIM 18/18 calculation, Shah Alam' }
    : { ...d, source: 'official', emergency: false, corrected: [], footerMs: 'Sumber: JAKIM e-Solat SGR01', footerEn: 'Source: JAKIM e-Solat SGR01' }));
}

const T = '2026-11-03T15:52:00+08:00';
const LONG_NAME = { surauInfo: { name: 'Masjid Jamek Sultan Hisamuddin Alam Shah Kampung Baru' } };
// The longest name the settings take (core: text, 80 characters), in Latin and in Arabic letters. Invented names.
const MAX_NAME = { surauInfo: { name: 'Masjid Jamek Al-Hidayah Wal-Barakah Taman Seri Murni Perdana Fasa Dua Kota Indah' } };
const MAX_NAME_AR = { surauInfo: { name: 'مسجد الهداية والبركة الجامع في حي الرياض السعيدة الكبرى المرحلة الثانية الشرقية' } };
const AR = { language: { lang: 'ar' } };
/** @type {{ name: string; now: string; content?: string; card?: string; settings?: object; emergency?: boolean; noCache?: boolean; pair?: boolean; wait?: string }[]} */
const SCEN = [
  { name: '01-kuliah', now: T, content: 'islamic', card: 'kuliahCard', wait: '[data-card]' },
  { name: '02-kuliah-long', now: T, content: 'long', card: 'kuliahCard', wait: '[data-card]', settings: LONG_NAME },
  { name: '03-pengumuman', now: T, content: 'default', card: 'pengumuman', wait: '[data-card]' },
  { name: '04-poster', now: T, content: 'default', card: 'posters', wait: '[data-card]' },
  { name: '05-programkhas', now: T, content: 'default', card: 'programKhas', wait: '[data-card]' },
  { name: '06-takwim-long', now: T, content: 'long', card: 'takwim', wait: '[data-card]' },
  { name: '07-hadis', now: T, content: 'islamic-he', card: 'hadis', wait: '[data-card]' },
  { name: '08-ayat', now: T, content: 'islamic', card: 'ayatCard', wait: '[data-card]' },
  { name: '09-worldtimes', now: T, content: 'islamic-long', card: 'worldTimes', wait: '[data-card]' },
  { name: '10-tugasan', now: T, content: 'islamic', card: 'tugasan', wait: '[data-card]' },
  { name: '11-empty-no-content', now: T },
  { name: '12-ticker-only', now: '2026-11-03T11:00:00+08:00', content: 'islamic-long', card: 'none' },
  { name: '13-en-24h-seconds', now: '2026-11-03T15:52:07+08:00', content: 'islamic', card: 'kuliahCard', wait: '[data-card]', settings: { language: { lang: 'en' }, prayerBar: { timeFormat: '24h' }, clock: { showSeconds: true } } },
  { name: '14-12h-seconds', now: '2026-11-03T10:58:07+08:00', content: 'islamic', card: 'kuliahCard', wait: '[data-card]', settings: { clock: { showSeconds: true } } },
  { name: '15-azan', now: '2026-11-03T16:12:00+08:00' },
  { name: '16-masuk', now: '2026-11-03T16:20:10+08:00' },
  { name: '17-iqamah', now: '2026-11-03T16:25:00+08:00' },
  { name: '18-solat', now: '2026-11-03T16:35:00+08:00' },
  { name: '19-khutbah', now: '2026-11-06T13:05:00+08:00' },
  { name: '20-tarawih', now: '2026-11-04T20:50:00+08:00', settings: { tarawih: { hijriMonth: 5 } } },
  // Asar 4:20, iqamah 10 min, solat 15 min: the five items of 20 s run for 100 s from the end of the solat.
  { name: '21-zikir', now: '2026-11-03T16:45:20+08:00', content: 'islamic', wait: '[data-layer="zikir"]' },
  { name: '22-emergency', now: T, content: 'islamic', card: 'pengumuman', emergency: true, wait: '[data-testid="emergency-band"]' },
  { name: '22b-emergency-idle', now: T, emergency: true, wait: '[data-testid="emergency-band"]' },
  { name: '22c-emergency-idle-5', now: T, emergency: true, settings: { prayerBar: { showImsak: false, showSyuruk: false } }, wait: '[data-testid="emergency-band"]' },
  { name: '22d-emergency-syuruk', now: '2026-11-03T06:52:00+08:00', emergency: true, settings: { syurukWarning: { enabled: true } }, wait: '[data-testid="emergency-band"]' },
  { name: '23-night', now: '2026-11-04T21:30:00+08:00', content: 'default', card: 'kuliahCard', wait: '[data-card]' },
  { name: '24-nodata', now: '2027-01-01T09:00:00+08:00' },
  // Live on the kiosk (Plan 5 Task 6): /api/kiosk/live says on air, the WHEP offer is left pending (no media in
  // a headless run), the <video> shows LIVE_FRAME as its poster and gets a `playing` event, the same event a real
  // stream fires, so LiveLayer goes on air through its own code path (video and scrim visible, .has-live).
  { name: '25-live', now: T, content: 'islamic', live: true, wait: '[data-testid="live-video"]' },
  { name: '25b-live-emergency', now: T, content: 'islamic', live: true, emergency: true, wait: '[data-testid="live-video"]' },
  { name: '26-live-long', now: T, live: 'long', settings: LONG_NAME, wait: '[data-testid="live-video"]' },
  { name: '26b-live-max', now: T, live: 'long', settings: { ...MAX_NAME, clock: { showSeconds: true } }, wait: '[data-testid="live-video"]' },
  { name: '26c-live-bright', now: T, live: true, frame: 'bright', wait: '[data-testid="live-video"]' },
  { name: '26k-live-slide', now: T, live: true, frame: 'slide', settings: LONG_NAME, wait: '[data-testid="live-video"]' },
  { name: '26l-live-slide-syuruk', now: '2026-11-03T06:52:00+08:00', live: true, frame: 'slide', settings: { syurukWarning: { enabled: true } }, wait: '[data-testid="live-video"]' },
  // The surau's own background list is on: it is under the live picture and must not recolour what lies over it.
  { name: '26m-live-own-background', now: T, live: true, frame: 'slide', background: true, wait: '[data-testid="live-video"]' },
  { name: '26d-live-dark', now: T, live: true, frame: 'dark', wait: '[data-testid="live-video"]' },
  { name: '26e-live-ar', now: T, live: 'ar', settings: { ...MAX_NAME_AR, ...AR }, wait: '[data-testid="live-video"]' },
  { name: '26f-live-syuruk', now: '2026-11-03T06:52:00+08:00', live: true, settings: { syurukWarning: { enabled: true } }, wait: '[data-testid="live-video"]' },
  // No picture yet: a TV keeps its normal screen until one flows; the live screen with its waiting words is the preview's.
  { name: '26g-live-waiting', now: T, live: true, hold: true, preview: true, wait: '[data-testid="live-waiting"]' },
  { name: '26h-live-lost', now: T, live: 'lost', wait: '[data-testid="live-video"]' },
  { name: '26i-live-blurred', now: '2026-11-03T16:19:20+08:00', live: true, settings: LONG_NAME, wait: '[data-testid="live-video"]' },
  { name: '26j-live-second', now: T, live: 'long', settings: LONG_NAME, second: true, wait: '[data-testid="live-video"]' },
  // An uploaded theme over each base (PACK_CSS is its stylesheet): it keeps the live layout its base had when packs were
  // first made, and the health check must still pass it (the line prints pack=ready, or pack=failed).
  { name: '27-pack-live', now: T, live: true, pack: true, wait: '[data-testid="live-video"]' },
  { name: '27b-pack-kuliah', now: T, content: 'islamic', card: 'kuliahCard', pack: true, wait: '[data-card]' },
  { name: '27c-pack-idle', now: T, pack: true },
  // The surau's name in full, at the length limit, on every kind of screen.
  { name: '30-max-idle', now: T, settings: MAX_NAME },
  { name: '30b-max-idle-ar', now: T, settings: { ...MAX_NAME_AR, ...AR } },
  { name: '30c-max-idle-emergency', now: T, emergency: true, settings: MAX_NAME, wait: '[data-testid="emergency-band"]' },
  { name: '31-max-kuliah', now: T, content: 'long', card: 'kuliahCard', wait: '[data-card]', settings: MAX_NAME },
  { name: '31b-max-kuliah-ar', now: T, content: 'long', card: 'kuliahCard', wait: '[data-card]', settings: { ...MAX_NAME_AR, ...AR } },
  { name: '31c-max-takwim', now: T, content: 'long', card: 'takwim', wait: '[data-card]', settings: MAX_NAME },
  { name: '32-max-poster', now: T, content: 'default', card: 'posters', wait: '[data-card]', settings: MAX_NAME },
  { name: '33-max-iqamah', now: '2026-11-03T16:25:00+08:00', settings: MAX_NAME },
  { name: '33b-max-azanfull', now: '2026-11-03T16:12:00+08:00', settings: { ...MAX_NAME, azanCountdown: { fullScreen: true } } },
  { name: '33c-max-nodata', now: '2027-01-01T09:00:00+08:00', settings: MAX_NAME },
  { name: '34-tabung', now: T, content: 'islamic', card: 'tabungCard', wait: '[data-card]', settings: LONG_NAME },
];

const LIVE = { live: true, since: '2026-11-03T15:30:00+08:00', kuliah: { label: 'Kuliah Maghrib', penceramah: 'Ustaz Ahmad Fauzi bin Hassan', topic: 'Adab menuntut ilmu' }, audio: false, volume: 50 };
const PACK = 'tema-ujian';
const PACK_CSS = `.stage[data-theme='${PACK}'] .region-brand { color: #c2410c; }`;
const packRecord = (base) => ({ assetId: 'a'.repeat(64), version: 1, title: 'Tema ujian', base, contract: 1, bytes: 1, fonts: [], screens: [], images: {}, defaults: {} });
const LIVES = {
  long: { ...LIVE, kuliah: { label: 'Kuliah Maghrib', penceramah: 'Ustaz Dr. Muhammad Hafizuddin bin Abdul Rahman Al-Hafiz Al-Azhari', topic: 'Syarah Kitab Riyadhus Solihin: Bab Keikhlasan dan Niat dalam Setiap Amalan Zahir dan Batin (siri 12)' } },
  ar: { ...LIVE, kuliah: { label: 'درس المغرب', penceramah: 'الأستاذ الدكتور محمد حفيظ الدين بن عبد الرحمن', topic: 'شرح كتاب رياض الصالحين: باب الإخلاص وإحضار النية' } },
  lost: { ...LIVE, waiting: true },
};
// A stand-in camera frame: a lit hall with windows, a speaker in white at a dark lectern. Mixed light and dark
// on purpose, so text that relies on the template's own background shows up as unreadable here.
const LIVE_FRAME = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1600 900'>
<defs><linearGradient id='w' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#d9c9a8'/><stop offset='1' stop-color='#9c8160'/></linearGradient>
<linearGradient id='f' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#6d5236'/><stop offset='1' stop-color='#3b2a1a'/></linearGradient></defs>
<rect width='1600' height='900' fill='url(#w)'/>
<g fill='#f6f1e4'><path d='M120 120h170v330H120z'/><path d='M1310 120h170v330h-170z'/><path d='M120 120a85 85 0 0 1 170 0z'/><path d='M1310 120a85 85 0 0 1 170 0z'/></g>
<rect y='640' width='1600' height='260' fill='url(#f)'/>
<rect x='560' y='60' width='480' height='420' fill='#2f5a4a'/><path d='M560 60h480v40H560z' fill='#c9a24a'/>
<ellipse cx='800' cy='300' rx='70' ry='86' fill='#b98a64'/><path d='M720 250q80-90 160 0v-40q-80-70-160 0z' fill='#fafafa'/>
<path d='M610 900q10-420 190-470 180 50 190 470z' fill='#f2f2ee'/>
<path d='M660 560h280l40 340H620z' fill='#3a2614'/><rect x='640' y='545' width='320' height='30' fill='#5a3d22'/>
</svg>`)}`;
const svgFrame = (body) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1600 900'>${body}</svg>`)}`;
// The two ends: a white hall in full light (nothing but near white under the overlays) and a hall with the lamps off.
const FRAMES = {
  bright: svgFrame("<rect width='1600' height='900' fill='#fbfbf8'/><g fill='#ffffff' stroke='#dfe3e0' stroke-width='6'><path d='M80 60h260v520H80z'/><path d='M1260 60h260v520h-260z'/></g><rect y='700' width='1600' height='200' fill='#eceae2'/><ellipse cx='800' cy='330' rx='70' ry='86' fill='#c99a74'/><path d='M610 900q10-400 190-470 180 70 190 470z' fill='#ffffff' stroke='#d5d8d4' stroke-width='5'/>"),
  // A lecture slide: white, dark words under every overlay and down to the foot. None of them may show through.
  slide: svgFrame(`<rect width='1600' height='900' fill='#ffffff'/><g font-family='Arial' fill='#10201c'>${[40, 85, 130, 175].map((y) => `<text x='20' y='${y}' font-size='34' font-weight='700'>Adab di dalam majlis ilmu: ikhlaskan niat, datang awal, dengar dahulu, kemudian bertanya dan catat</text>`).join('')}${[270, 350, 430, 510, 590].map((y, i) => `<text x='110' y='${y}' font-size='46'>${i + 1}. Dengar dahulu, kemudian bertanya kepada guru</text>`).join('')}${[690, 735, 780, 825, 870].map((y) => `<text x='20' y='${y}' font-size='36' font-weight='700'>Kuliah Maghrib, rujukan kitab dan nota kaki slaid yang panjang sampai ke hujung baris 4 / 12</text>`).join('')}</g>`),
  dark: svgFrame("<rect width='1600' height='900' fill='#070809'/><rect x='520' y='80' width='560' height='420' fill='#101417'/><ellipse cx='800' cy='330' rx='70' ry='86' fill='#5d4332'/><path d='M610 900q10-400 190-470 180 70 190 470z' fill='#23282b'/><rect y='760' width='1600' height='140' fill='#030404'/>"),
};

/** In-page layout audit: text overflowing its own box, boxes leaving the stage, key boxes overlapping. */
const AUDIT = () => {
  const out = [];
  const vw = innerWidth;
  const vh = innerHeight;
  const vis = (el) => { const s = getComputedStyle(el); return s.display !== 'none' && s.visibility !== 'hidden' && Number(s.opacity) > 0.05 && el.getClientRects().length > 0; };
  const name = (el) => `${el.tagName.toLowerCase()}.${[...el.classList].slice(0, 2).join('.')}`;
  for (const el of document.querySelectorAll('.stage *')) {
    if (!vis(el)) continue;
    const s = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    if (el.closest('.ticker__strip, .bg, [data-layer="live"]')) continue;
    const clips = s.overflow !== 'visible' || s.overflowX !== 'visible' || s.overflowY !== 'visible';
    if (clips && (el.scrollWidth > el.clientWidth + 2 || el.scrollHeight > el.clientHeight + 2) && el.textContent.trim()) {
      out.push(`clip ${name(el)} ${el.scrollWidth}x${el.scrollHeight}>${el.clientWidth}x${el.clientHeight} "${el.textContent.trim().slice(0, 40)}"`);
    }
    if (el.matches('.ident__name, .brand-name, .live-strip__who')) {
      // The surau's name and the speaker's name show whole: no clamp, no ellipsis, nothing past the box, 18px at 1080p.
      const fs = (parseFloat(s.fontSize) * 1920) / vw;
      if (fs < 17.9) out.push(`name-small ${name(el)} ${fs.toFixed(1)}px`);
      const range = document.createRange();
      range.selectNodeContents(el);
      const tr = range.getBoundingClientRect();
      for (let p = el; p && !p.matches('.stage'); p = p.parentElement) {
        const ps = getComputedStyle(p);
        if (ps.overflow === 'visible') continue;
        const pr = p.getBoundingClientRect();
        if (tr.right > pr.right + 1 || tr.left < pr.left - 1 || tr.bottom > pr.bottom + 2 || tr.top < pr.top - 2) out.push(`name-cut ${name(el)} in ${name(p)}`);
      }
    }
    if (r.right > vw + 1 || r.bottom > vh + 1 || r.left < -1 || r.top < -1) {
      if (!el.closest('.ticker')) out.push(`offstage ${name(el)} ${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.right)},${Math.round(r.bottom)}`);
    }
  }
  const live = document.querySelector('.screen--live');
  if (live) {
    // The overlays of the live: how much of the picture they cover, and that no two of them touch.
    const parts = ['.live-screen__ident', '.live-screen__time', '.next--chip', '.live-strip, .live-notice'].map((q) => ({ q, r: live.querySelector(q)?.getBoundingClientRect() })).filter((x) => x.r && x.r.width > 0);
    const pic = document.querySelector('.live--clear')?.getBoundingClientRect();
    const cover = parts.reduce((a, p) => a + p.r.width * p.r.height, 0) / (vw * vh);
    out.push(`live picture ${pic ? Math.round((pic.width / vw) * 100) : 0}% wide, overlays ${(cover * 100).toFixed(1)}%`);
    for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) {
      const a = parts[i].r;
      const b = parts[j].r;
      if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1) out.push(`live overlap ${parts[i].q} x ${parts[j].q}`);
    }
  }
  const boxes = ['.ident', '.clock', '.next', '[data-layer="content"] [data-card]', '.ticker', '.pbar', '.source-footer', '.emergency-band', '.zikir', '.phase__centre', '.poster-strip']
    .flatMap((q) => [...document.querySelectorAll(q)].filter(vis).map((el) => ({ q, r: el.getBoundingClientRect() })));
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i].r;
      const b = boxes[j].r;
      const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (ox > 2 && oy > 2 && !(boxes[i].q === '.ident' && boxes[j].q === '.clock')) out.push(`overlap ${boxes[i].q} x ${boxes[j].q} ${Math.round(ox)}x${Math.round(oy)}`);
    }
  }
  // Current prayer cell: the countdown chip must not cover the time digits (or the label). Templates put the chip
  // under, beside or in front of the time, so the check is a real rectangle intersection, not "is it below".
  const cur = document.querySelector('.pcell.is-current');
  if (cur) {
    const c = cur.querySelector('.pcell__cd');
    if (c && vis(c)) {
      const cr = c.getBoundingClientRect();
      for (const sel of ['.pcell__time', '.pcell__label']) {
        const t = cur.querySelector(sel);
        if (!t) continue;
        const tr = t.getBoundingClientRect();
        const ox = Math.min(cr.right, tr.right) - Math.max(cr.left, tr.left);
        const oy = Math.min(cr.bottom, tr.bottom) - Math.max(cr.top, tr.top);
        if (ox > 0.5 && oy > 0.5) out.push(`chip-overlaps-${sel === '.pcell__time' ? 'time' : 'label'} ${ox.toFixed(1)}x${oy.toFixed(1)}px`);
      }
    }
  }
  return [...new Set(out)].slice(0, 12);
};

mkdirSync(outDir, { recursive: true });
const server = await createServer({ configFile: resolve(appDir, 'vite.config.ts'), root: appDir, logLevel: 'warn', server: { port: PORT, strictPort: true, host: '127.0.0.1' } });
await server.listen();
const base = `http://127.0.0.1:${PORT}`;
const browser = await chromium.launch();
const done = [];
try {
  for (const sc of SCEN) {
    if (filters.length > 0 && !filters.some((f) => sc.name.includes(f))) continue;
    mkdirSync(resolve(outDir, sc.name), { recursive: true });
    for (const template of templates) {
      const settings = core.resolveSettings({ surauInfo: { name: 'Surau Al-Hidayah' }, ...(sc.live ? { liveOnKiosk: { enabled: true } } : {}), ...(sc.settings ?? {}), kioskTemplate: { templateId: sc.pack ? PACK : template }, ...(sc.background ? { backgrounds: { images: [Object.values(assetIds)[0]] } } : {}), ...(sc.pack ? { themeStyle: { styles: {}, packs: { [PACK]: packRecord(template) } } } : {}) });
      const bundle = { version: 1, zone: 'SGR01', days: daysFor(sc.emergency === true), settings, serverTime: new Date().toISOString() };
      const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DPR });
      const content = sc.content ? JSON.stringify({ content: makeContent(assetIds, sc.content), fetchedAt: Date.now() }) : null;
      await ctx.addInitScript(({ b, c }) => {
        if (b) localStorage.setItem('surau.bundle', b); else localStorage.removeItem('surau.bundle');
        if (c) localStorage.setItem('surau.content', c); else localStorage.removeItem('surau.content');
      }, { b: sc.noCache ? null : JSON.stringify({ bundle, fetchedAt: Date.now() }), c: content });
      await ctx.route('**/api/**', (route) => route.abort());
      if (sc.live) {
        // Registered after the catch-all, so these win for their own paths.
        await ctx.route('**/api/kiosk/live', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(LIVES[sc.live] ?? LIVE) }));
        // The WHEP offer never gets an answer here: the player stays 'connecting' (no retry inside its 8 s
        // POST timeout) while the shot is taken. The pending request dies with the context.
        await ctx.route('**/api/kiosk/live/whep**', () => undefined);
      }
      if (sc.preview) await ctx.route('**/api/kiosk/bundle', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(bundle) }));
      if (sc.pack) await ctx.route(`**/themes/${PACK}/**/bundle.css`, (route) => route.fulfill({ status: 200, contentType: 'text/css', body: PACK_CSS }));
      await ctx.route('**/assets/*', (route) => {
        const id = new URL(route.request().url()).pathname.split('/').pop() ?? '';
        const hit = assets.get(id);
        return hit ? route.fulfill({ status: 200, contentType: hit.contentType, body: hit.body }) : route.fulfill({ status: 404, body: '' });
      });
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(String(e)));
      page.on('request', (q) => { if (q.url().endsWith('/api/kiosk/theme-health')) errors.push(`health ${q.postData()}`); });
      const card = sc.card ? `&card=${sc.card}` : '';
      await page.goto(`${base}/?now=${encodeURIComponent(sc.now)}${card}${sc.preview ? '&preview=1' : ''}`, { waitUntil: 'networkidle', timeout: 90_000 });
      if (sc.preview) {
        // What the editor's host page sends: a token, then the theme and the screen to show.
        await page.evaluate((theme) => {
          window.postMessage({ type: 'surau-preview', token: 'shots' }, location.origin);
          window.postMessage({ type: 'surau-preview-theme', theme, screen: 'live', entry: { semua: {}, skrin: {} } }, location.origin);
        }, template);
      }
      await page.waitForSelector('.stage[data-phase]');
      await page.evaluate(() => document.fonts.ready);
      if (sc.wait) await page.waitForSelector(sc.wait, { timeout: 8000 }).catch(() => errors.push(`wait ${sc.wait} timed out`));
      if (sc.live && !sc.hold) {
        // Let the player reach its pending POST (ICE gathering is capped at 2 s), then go on air.
        await page.waitForTimeout(2500);
        const ok = await page.evaluate((frame) => {
          const v = document.querySelector('[data-testid="live-video"]');
          if (!v) return false;
          v.setAttribute('poster', frame);
          v.dispatchEvent(new Event('playing'));
          return true;
        }, FRAMES[sc.frame] ?? LIVE_FRAME);
        if (!ok) errors.push('live video missing');
        await page.waitForSelector('.live[data-playing="true"]', { timeout: 3000 }).catch(() => errors.push('live never on air'));
      }
      if (sc.second) {
        // Where a small second picture would sit: 26 % of the width, 16:9, at the inline end over the strip.
        await page.evaluate(() => {
          const strip = document.querySelector('.live-screen__strip').getBoundingClientRect();
          const w = innerWidth * 0.26;
          const box = document.createElement('div');
          box.style.cssText = `position:absolute;z-index:9;width:${w}px;height:${(w * 9) / 16}px;left:${strip.right - w}px;top:${strip.top - (w * 9) / 16 - innerWidth * 0.01}px;border:2px dashed #f0f;background:#f0f3`;
          document.querySelector('.stage').append(box);
        });
      }
      await page.waitForFunction(() => [...document.images].every((i) => i.complete));
      // (a pack: the health check looks once the layout has settled, and again 3 s after a first failure)
      await page.waitForTimeout(sc.pack ? 7000 : 1300);
      const file = resolve(outDir, sc.name, `${template}.png`);
      await page.screenshot({ path: file });
      const warn = await page.evaluate(AUDIT);
      const phase = await page.getAttribute('.stage', 'data-phase');
      const pack = sc.pack ? ` pack=${await page.getAttribute('.stage', 'data-pack')} live-layout=${await page.getAttribute('.stage', 'data-live-layout')}` : '';
      console.log(`${sc.name}/${template} phase=${phase}${pack}${errors.length ? ` ERRORS ${errors.join(' | ')}` : ''}${warn.length ? `\n    ${warn.join('\n    ')}` : ''}`);
      await ctx.close();
    }
    done.push(sc.name);
  }
  // Contact sheets: two columns of 800x450 tiles with a label (four rows for the eight templates).
  const ctx = await browser.newContext({ viewport: { width: 1600, height: 472 * Math.ceil(templates.length / 2) + 30 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  for (const name of done) {
    const tiles = templates.map((t) => {
      const b64 = readFileSync(resolve(outDir, name, `${t}.png`)).toString('base64');
      return `<figure><figcaption>${t}</figcaption><img src="data:image/png;base64,${b64}"></figure>`;
    }).join('');
    await page.setContent(`<style>body{margin:0;background:#222;font:600 16px system-ui;color:#fff}main{display:grid;grid-template-columns:repeat(2,800px)}figure{margin:0;position:relative}img{width:800px;height:450px;display:block}figcaption{height:22px;box-sizing:border-box;padding:1px 8px}h1{position:absolute;right:16px;bottom:6px;margin:0;font-size:18px}</style><main>${tiles}</main><h1>${name} @ ${W}x${H}@${DPR}</h1>`);
    await page.waitForFunction(() => [...document.images].every((i) => i.complete));
    await page.screenshot({ path: resolve(outDir, `sheet-${name}.png`) });
  }
  await ctx.close();
} finally {
  await browser.close();
  await server.close();
}
