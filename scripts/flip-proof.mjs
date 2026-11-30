// Flip proof of the split-flap theme (Flipboard), a MEASURE_MODULE hook of scripts/template-shots.mjs:
//
//   FLIP_OUT=<dir> MEASURE_MODULE=scripts/flip-proof.mjs SHOT_SIZE=960x540@2 \
//     node scripts/template-shots.mjs <dir> flipboard biasa,normal,iqamah,azan,live,preview-biasa <settings.json>
//
// (a settings file with { "clock": { "showSeconds": true } } puts the seconds cells on screen.)
// After the tool's own still shot the hook switches motion on and, per state, loads the page again a few seconds before
// a clock boundary (the kiosk time comes from the `now` address parameter, so no long run of the page clock is needed:
// fast-forwarding an hour of page time runs every timer and animation frame of that hour, which is what made the older
// proof hook stall and crash the renderer at 960x540@2). Cases:
//   second  the seconds cells across one second (when the state shows them);
//   minute  the hour and minute cells across a minute boundary inside the state's phase;
//   hour    across an hour boundary (biasa, normal, live: 15:59:59 to 16:00:00);
//   jump    the clock set forward by 6 h 15 min at once (biasa: 15:52 to 22:07 changes all four clock cells);
//   reduced reduced motion emulated: never a leaf, data-flip is off;
//   off     the stored level `off`: never a leaf;
//   noSecs  the stored level `no-seconds`: the seconds cells and the last two count cells never get leaves;
//   pack    (state preview-biasa) a staged pack on base flipboard through the preview messages: data-pack set, data-flip
//           off, never a leaf.
// Each flip case asserts: three leaves on every changed cell, only `transform` animating, 500 ms later no `.fd__leaf`
// anywhere and the stage's node count equal to its count beside the leaves during the flip (nothing left behind; a
// preview page may still add its live strip between the load and the boundary, so the count at rest is only logged).
// The minute and jump cases save a mid-flip shot (all leaves paused 165 ms in). One line per check in <FLIP_OUT>/flip-log.txt and on the console; a
// failed check starts with FLIP-FAIL. At the end the page is put back on the state's own address, so the tool's phase
// check still holds.
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const OUT = resolve(process.env.FLIP_OUT ?? 'flip-proof');
mkdirSync(OUT, { recursive: true });
const LOG = resolve(OUT, 'flip-log.txt');
const log = (s) => { console.log(s); appendFileSync(LOG, s + '\n'); };
let fails = 0;
const check = (tag, ok, what) => { if (!ok) fails++; log(`${ok ? 'FLIP-OK  ' : 'FLIP-FAIL'} ${tag} ${what}`); };

/** The instant `ms` milliseconds from an ISO instant with a +08:00 offset, written back with that offset. */
function shift(iso, ms) {
  const t = new Date(new Date(iso).getTime() + ms + 8 * 3600_000);
  const p = (n) => String(n).padStart(2, '0');
  return `${t.getUTCFullYear()}-${p(t.getUTCMonth() + 1)}-${p(t.getUTCDate())}T${p(t.getUTCHours())}:${p(t.getUTCMinutes())}:${p(t.getUTCSeconds())}+08:00`;
}
const minuteStart = (iso) => shift(iso, -new Date(iso).getUTCSeconds() * 1000);

const leafCount = (page) => page.evaluate(() => document.querySelectorAll('.fd__leaf').length);
const nodeCount = (page) => page.evaluate(() => document.querySelectorAll('.stage *').length);
/** The stage's nodes without the flip leaves and what they hold. */
const nodeCountBesideLeaves = (page) => page.evaluate(() => document.querySelectorAll('.stage *:not(.fd__leaf):not(.fd__leaf *)').length);
/** Run the page clock in small steps until no leaf is on screen (a seconds flip may be running). */
async function toRest(page) {
  for (let k = 0; k < 40 && (await leafCount(page)) > 0; k++) await page.clock.runFor(50);
}

async function load(page, ctx, nowIso, { reduced = false, level = 'all' } = {}) {
  await page.emulateMedia({ reducedMotion: reduced ? 'reduce' : 'no-preference' });
  await page.evaluate((l) => { if (l === null) localStorage.removeItem('mx.flip'); else localStorage.setItem('mx.flip', l); }, level);
  const url = new URL(ctx.url);
  url.searchParams.set('now', nowIso);
  await page.goto(url.href, { waitUntil: 'networkidle' });
  if (ctx.preview) await postPreview(page, ctx);
  await page.clock.runFor(800);
  await page.evaluate(() => document.fonts.ready);
  // the preview page draws its live strip and pictures after their routes answer: wait until the stage stops growing
  let last = -1;
  for (let k = 0; k < 12; k++) {
    await toRest(page);
    const n = await nodeCount(page);
    if (n === last) break;
    last = n;
    await page.waitForTimeout(150);
  }
}

async function postPreview(page, ctx) {
  await page.evaluate(({ theme, screen, pack }) => {
    window.postMessage({ type: 'surau-preview', token: 'shots' }, location.origin);
    const msg = { type: 'surau-preview-theme', theme, screen, entry: { semua: {}, skrin: {} } };
    if (pack) Object.assign(msg, { theme: 'uji-flipboard', staged: 'a'.repeat(32), pack: { base: theme, version: 1 } });
    window.postMessage(msg, location.origin);
  }, { theme: ctx.template, screen: ctx.screen, pack: ctx.pack === true });
}

/**
 * Step the page clock in 50 ms steps (at most `maxMs`) until a cell inside `sel` is flipping, then check the flip.
 * Returns false when no flip came.
 */
async function flipCase(page, tag, sel, maxMs, shot) {
  await toRest(page);
  const nodesRest = await nodeCount(page);
  let seen = false;
  for (let t = 0; t < maxMs && !seen; t += 50) {
    await page.clock.runFor(50);
    seen = await page.evaluate((s) => document.querySelector(`${s} .fd.is-flipping`) !== null, sel);
  }
  check(tag, seen, `a cell in ${sel} flips at the boundary`);
  if (!seen) return false;
  const nodesBeside = await nodeCountBesideLeaves(page);
  const st = await page.evaluate(() => {
    const cells = [...document.querySelectorAll('.fd.is-flipping')];
    const props = new Set();
    const others = [];
    let anims = 0;
    for (const a of document.getAnimations()) {
      const target = a.effect && a.effect.target;
      if (!target || !target.closest || !target.closest('.stage')) continue;
      if (!target.classList.contains('fd__leaf')) { others.push(`${target.className}:${a.animationName ?? ''}`); continue; }
      anims++;
      for (const k of a.effect.getKeyframes()) for (const p of Object.keys(k)) if (!['offset', 'easing', 'composite', 'computedOffset'].includes(p)) props.add(p);
    }
    const allLeaves = document.querySelectorAll('.fd__leaf').length;
    return {
      cells: cells.map((c) => `${c.parentElement.getAttribute('data-flaps')}:${c.querySelector('.fd__v')?.textContent}`),
      leaves: cells.map((c) => c.querySelectorAll(':scope > .fd__leaf').length),
      allLeaves,
      props: [...props],
      anims,
      others,
    };
  });
  log(`         ${tag} changed cells ${st.cells.join(' ')}${st.others.length ? `; other running animations on the stage: ${st.others.join(' ')}` : ''}`);
  check(tag, st.leaves.every((n) => n === 3), `three leaves on each changed cell (${JSON.stringify(st.leaves)})`);
  check(tag, st.allLeaves === st.leaves.length * 3, `no leaf outside a changed cell (${st.allLeaves} leaves)`);
  check(tag, st.props.length > 0 && st.props.every((p) => p === 'transform'), `only transform animates on the leaves (${st.anims} leaf animations: ${st.props.join(',') || 'none'})`);
  if (shot) {
    await page.evaluate(() => { for (const a of document.getAnimations()) if (a.effect?.target?.classList?.contains('fd__leaf')) { a.pause(); a.currentTime = 165; } });
    await page.waitForTimeout(120);
    writeFileSync(resolve(OUT, `${tag.replace(/\s+/g, '-')}-midflip.png`), await page.screenshot());
    await page.evaluate(() => { for (const a of document.getAnimations()) if (a.effect?.target?.classList?.contains('fd__leaf')) a.play(); });
  }
  // 500 ms after the boundary: the flip (450 ms) is over and the next second has not come yet
  await page.clock.runFor(500);
  const left = await leafCount(page);
  const nodesAfter = await nodeCount(page);
  check(tag, left === 0, `no leaf 500 ms later (${left})`);
  // the flip leaves nothing behind: once the leaves are gone the stage has exactly the nodes it had beside them
  check(tag, nodesAfter === nodesBeside, `node count back to the count beside the leaves (${nodesBeside} during the flip without leaves, ${nodesAfter} after; ${nodesRest} at rest before the boundary)`);
  return true;
}

/** Across a minute boundary, the most leaves seen at any 50 ms step, and on which cells. */
async function noLeafCase(page, tag, maxMs, selNever) {
  let most = 0;
  let wrong = 0;
  for (let t = 0; t < maxMs; t += 50) {
    await page.clock.runFor(50);
    const r = await page.evaluate((s) => ({ all: document.querySelectorAll('.fd__leaf').length, bad: s ? document.querySelectorAll(s).length : 0 }), selNever);
    most = Math.max(most, r.all);
    wrong = Math.max(wrong, r.bad);
  }
  return { most, wrong };
}

export default async function flipProof({ page, template, stateName }) {
  const url = page.url();
  const u = new URL(url);
  const now = u.searchParams.get('now');
  const preview = u.searchParams.get('preview') === '1';
  const w = await page.evaluate(() => innerWidth);
  const ctx = { url, template, preview, screen: stateName === 'live' ? 'live' : 'biasa', pack: false };
  const T = `${template}-${stateName}-${w}`;
  const hasSecs = await page.evaluate(() => document.querySelector('[data-flaps="s"]') !== null);
  // the minute boundary inside the state's phase: the start of the shown minute (azan at 16:19:00 is 9 min into its phase)
  const minuteAt = minuteStart(now);
  const longBefore = (iso) => shift(iso, -2500);

  if (stateName === 'preview-biasa') {
    ctx.pack = true;
    await page.route('**/api/themes/staged/**', (route) => route.fulfill({ status: 200, contentType: 'text/css', body: ".stage[data-template='uji-flipboard'] .ticker { outline: 0; }" }));
    await load(page, ctx, longBefore(minuteAt));
    const attrs = await page.evaluate(() => ({ pack: document.querySelector('.stage')?.getAttribute('data-pack'), flip: document.querySelector('.stage')?.getAttribute('data-flip'), cells: document.querySelectorAll('.fd').length }));
    check(`${T} pack`, attrs.pack !== null && attrs.pack !== undefined, `the stage wears data-pack (${attrs.pack})`);
    check(`${T} pack`, attrs.flip === 'off', `data-flip is off under a pack (${attrs.flip})`);
    check(`${T} pack`, attrs.cells > 0, `the clock is still drawn as cells (${attrs.cells})`);
    const r = await noLeafCase(page, `${T} pack`, 4000, null);
    check(`${T} pack`, r.most === 0, `never a leaf across a minute (most seen ${r.most})`);
  } else {
    // second
    if (hasSecs) {
      await load(page, ctx, longBefore(shift(minuteAt, -10_000)));
      await flipCase(page, `${T} second`, '[data-flaps="s"]', 4000, false);
    }
    // minute
    await load(page, ctx, longBefore(minuteAt));
    const level = await page.evaluate(() => document.querySelector('.stage')?.getAttribute('data-flip'));
    check(`${T} level`, level === 'all', `data-flip reads all (${level}${preview ? ', preview: the default level of a non-box host' : ', the level stored'})`);
    await flipCase(page, `${T} minute`, '[data-flaps="hm"]', 4000, true);
    // hour
    if (['biasa', 'normal', 'live'].includes(stateName)) {
      const hourAt = shift(minuteAt, (60 - new Date(minuteAt).getUTCMinutes()) * 60_000);
      await load(page, ctx, longBefore(hourAt));
      await flipCase(page, `${T} hour`, '[data-flaps="hm"]', 4000, false);
    }
    // a jump of several hours that changes every clock cell at once
    if (stateName === 'biasa') {
      await load(page, ctx, shift(minuteAt, 20_000));
      await toRest(page);
      const before = await page.evaluate(() => [...document.querySelectorAll('[data-flaps="hm"] .fd__v')].map((e) => e.textContent).join(''));
      const fake = await page.evaluate(() => Date.now());
      await page.clock.setSystemTime(fake + (6 * 60 + 15) * 60_000);
      await flipCase(page, `${T} jump`, '[data-flaps="hm"]', 3000, true);
      const after = await page.evaluate(() => [...document.querySelectorAll('[data-flaps="hm"] .fd__v')].map((e) => e.textContent).join(''));
      log(`         ${T} jump clock cells ${before} then ${after}`);
    }
    // reduced motion, level off, level no-seconds
    await load(page, ctx, longBefore(minuteAt), { reduced: true });
    const lr = await page.evaluate(() => document.querySelector('.stage')?.getAttribute('data-flip'));
    const r1 = await noLeafCase(page, `${T} reduced`, 4000, null);
    check(`${T} reduced`, lr === 'off' && r1.most === 0, `reduced motion: data-flip ${lr}, most leaves seen ${r1.most}`);
    if (preview) {
      // the preview page never reads storage (useFlipControl with persist off), so a stored level does not apply there
      log(`         ${T} off, noSecs: not run, the preview page reads no stored level`);
    } else {
      await load(page, ctx, longBefore(minuteAt), { level: 'off' });
      const r2 = await noLeafCase(page, `${T} off`, 4000, null);
      check(`${T} off`, r2.most === 0, `level off: most leaves seen ${r2.most}`);
      await load(page, ctx, longBefore(minuteAt), { level: 'no-seconds' });
      const r3 = await noLeafCase(page, `${T} noSecs`, 4000, '[data-flaps="s"] .fd__leaf, [data-flaps="cd"] .fd:nth-last-child(-n+2) .fd__leaf');
      check(`${T} noSecs`, r3.wrong === 0, `level no-seconds: leaves on the seconds or the count's last two cells ${r3.wrong} (all leaves seen ${r3.most})`);
    }
  }
  // back to the state's own address and still look, for the tool's own phase check
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(() => localStorage.removeItem('mx.flip'));
  await page.goto(url, { waitUntil: 'networkidle' });
  if (preview) { ctx.pack = false; await postPreview(page, ctx); }
  await page.clock.runFor(1300);
  log(`         ${T} done, ${fails} failed checks so far`);
}
