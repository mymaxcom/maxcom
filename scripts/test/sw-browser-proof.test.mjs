// Opt-in browser proof of the web shell worker: MAXCOM_SW_BROWSER=1 node --test scripts/test/sw-browser-proof.test.mjs
// Skipped otherwise (it needs the installed Chrome and a Flutter web build).
//   MAXCOM_SW_BUILD   folder of a `flutter build web` output (default apps/surau-app/build/web)
//   MAXCOM_SW_REPORT  where to write the measurements as JSON (default: next to the temp folders, printed)
// It serves a copy of the build through the real buildApp/registerAppStatic on http://127.0.0.1 (a secure context):
//   BEFORE  the build as it was (inline registration script): the CSP refuses it, no worker is registered;
//   AFTER   the new index.html and register file, the same post-build step as build-app.ps1 (scripts/app-shell.mjs):
//           a worker is registered, the cache holds the list, a later load takes the big files from the worker,
//           and with the server stopped the shell still opens.
import { test } from 'node:test';
import assert from 'node:assert';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { finishShell } from '../app-shell.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const run = process.env.MAXCOM_SW_BROWSER === '1';
const buildDir = process.env.MAXCOM_SW_BUILD || join(root, 'apps', 'surau-app', 'build', 'web');

async function serve(appDir) {
  const kiosk = mkdtempSync(join(tmpdir(), 'maxcom-proof-kiosk-'));
  writeFileSync(join(kiosk, 'index.html'), '<!doctype html><title>kiosk</title>');
  const { buildApp } = await import(pathToFileURL(join(root, 'apps/box-server/src/app.ts')).href);
  const app = buildApp(':memory:', { appDir, staticDir: kiosk });
  await app.listen({ host: '127.0.0.1', port: 0 });
  const port = app.server.address().port;
  return { app, base: `http://127.0.0.1:${port}`, port, kiosk };
}

// every response of the context: where it came from and how many bytes crossed the wire for it
function recorder(context) {
  const rows = [];
  context.on('requestfinished', async (request) => {
    try {
      const response = await request.response();
      if (!response) return;
      const sizes = await request.sizes();
      rows.push({
        url: new URL(request.url()).pathname,
        status: response.status(),
        fromWorker: response.fromServiceWorker(),
        byWorker: request.serviceWorker() !== null,
        encoding: response.headers()['content-encoding'] || '',
        wire: sizes.responseBodySize + sizes.responseHeadersSize,
      });
    } catch { /* a request that went away with the page */ }
  });
  return rows;
}

const net = (rows) => rows.filter((r) => !r.fromWorker).reduce((n, r) => n + r.wire, 0);

async function openShell(page, base) {
  await page.goto(`${base}/app/`, { waitUntil: 'load' });
  await page.waitForFunction(() => document.querySelector('flutter-view, flt-glass-pane') !== null, null, { timeout: 90_000 });
}

async function scenario(chromium, name, appDir, { withServerStop, expectedCount = 0 }) {
  const { app, base, kiosk } = await serve(appDir);
  const browser = await chromium.launch({ channel: process.env.MAXCOM_SW_CHANNEL || 'chrome', args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] });
  const out = { name, loads: [], console: [] };
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const rows = recorder(context);
    const page = await context.newPage();
    page.on('console', (m) => out.console.push(`${m.type()}: ${m.text()}`));
    page.on('pageerror', (e) => out.console.push(`pageerror: ${e.message}`));

    // load 1: a first visit
    await openShell(page, base);
    await page.waitForTimeout(1500);
    out.registration = await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.getRegistration('/app/');
      return reg ? { scope: reg.scope, active: reg.active?.state ?? null, installing: reg.installing?.state ?? null } : null;
    });
    if (out.registration) {
      // the install downloads the list in the background: wait for the worker to be active and the cache to be full
      await page.waitForFunction(() => navigator.serviceWorker.ready.then((r) => r.active?.state === 'activated'), null, { timeout: 120_000 });
      out.cache = await page.evaluate(async (want) => {
        const t0 = Date.now();
        for (;;) {
          const keys = await caches.keys();
          const cache = keys.length ? await caches.open(keys[0]) : null;
          const urls = cache ? (await cache.keys()).map((r) => new URL(r.url).pathname) : [];
          if (urls.length >= want || Date.now() - t0 > 120_000) return { keys, count: urls.length, urls };
          await new Promise((r) => setTimeout(r, 250));
        }
      }, expectedCount);
    }
    out.loads.push({ n: 1, rows: rows.splice(0) });

    for (const n of [2, 3]) {
      await openShell(page, base);
      await page.waitForTimeout(1500);
      out.loads.push({ n, rows: rows.splice(0), controlled: await page.evaluate(() => navigator.serviceWorker.controller !== null) });
    }
    if (withServerStop && out.registration) {
      await app.close();
      await openShell(page, base);
      out.offlineOpens = await page.evaluate(() => ({ title: document.title, view: document.querySelector('flutter-view, flt-glass-pane') !== null }));
    }
  } finally {
    await browser.close();
    await app.close().catch(() => {});
    rmSync(kiosk, { recursive: true, force: true });
  }
  return out;
}

// UPDATE: build A is loaded and controlled, the Box then serves build B (main.dart.js ends with a marker). A plain reload of
// the open tab must end up running B, with no reload by hand beyond the one the page makes itself.
async function updateScenario(chromium, dirA, dirB) {
  const { app, base, kiosk } = await serve(dirA);
  const browser = await chromium.launch({ channel: process.env.MAXCOM_SW_CHANNEL || 'chrome', args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] });
  const out = { steps: [], console: [] };
  const runs = (page) => page.evaluate(async () => (await (await fetch('/app/main.dart.js')).text()).includes('MAXCOM-BUILD-B') ? 'B' : 'A');
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    page.on('console', (m) => out.console.push(`${m.type()}: ${m.text()}`));
    await openShell(page, base);
    await page.waitForFunction(() => navigator.serviceWorker.ready.then((r) => r.active?.state === 'activated'), null, { timeout: 120_000 });
    await openShell(page, base);
    out.steps.push({ step: 'A loaded, controlled', controlled: await page.evaluate(() => navigator.serviceWorker.controller !== null), runs: await runs(page) });

    cpSync(dirB, dirA, { recursive: true });
    const t0 = Date.now();
    await openShell(page, base);
    // the page installs B in the background and, being freshly opened, reloads itself once B is in charge
    let who = await runs(page);
    for (let i = 0; who !== 'B' && i < 120; i++) {
      await page.waitForTimeout(500);
      who = await page.evaluate(async () => (await (await fetch('/app/main.dart.js')).text()).includes('MAXCOM-BUILD-B') ? 'B' : 'A').catch(() => 'A');
    }
    await page.waitForFunction(() => document.querySelector('flutter-view, flt-glass-pane') !== null, null, { timeout: 90_000 });
    out.steps.push({ step: 'Box now serves B, one reload of the tab', runs: who, msUntilB: Date.now() - t0, reloadedByPage: await page.evaluate(() => performance.getEntriesByType('navigation')[0].type) });
  } finally {
    await browser.close();
    await app.close().catch(() => {});
    rmSync(kiosk, { recursive: true, force: true });
  }
  return out;
}

test('browser proof of the shell worker (opt-in: MAXCOM_SW_BROWSER=1)', { skip: !run, timeout: 900_000 }, async () => {
  assert.ok(existsSync(join(buildDir, 'index.html')), `no Flutter web build at ${buildDir}`);
  const { chromium } = await import('playwright');
  const work = mkdtempSync(join(tmpdir(), 'maxcom-sw-proof-'));
  try {
    const before = join(work, 'before');
    const after = join(work, 'after');
    cpSync(buildDir, before, { recursive: true });
    cpSync(buildDir, after, { recursive: true });
    // the new page and register file the way flutter build fills the base href in
    const web = join(root, 'apps', 'surau-app', 'web');
    writeFileSync(join(after, 'index.html'), readFileSync(join(web, 'index.html'), 'utf8').replace('$FLUTTER_BASE_HREF', '/app/'));
    cpSync(join(web, 'maxcom_register_sw.js'), join(after, 'maxcom_register_sw.js'));
    cpSync(join(web, 'maxcom_sw.js'), join(after, 'maxcom_sw.js'));
    const shell = await finishShell(after);

    const b = await scenario(chromium, 'before', before, { withServerStop: false });
    const a = await scenario(chromium, 'after', after, { withServerStop: true, expectedCount: shell.precache.length });
    // update case: two builds that differ in main.dart.js (and so in build id)
    const upA = join(work, 'up-a');
    const upB = join(work, 'up-b');
    for (const d of [upA, upB]) {
      cpSync(buildDir, d, { recursive: true });
      writeFileSync(join(d, 'index.html'), readFileSync(join(web, 'index.html'), 'utf8').replace('$FLUTTER_BASE_HREF', '/app/'));
      cpSync(join(web, 'maxcom_register_sw.js'), join(d, 'maxcom_register_sw.js'));
      cpSync(join(web, 'maxcom_sw.js'), join(d, 'maxcom_sw.js'));
    }
    writeFileSync(join(upB, 'main.dart.js'), readFileSync(join(upB, 'main.dart.js'), 'utf8') + String.fromCharCode(10) + '//MAXCOM-BUILD-B' + String.fromCharCode(10));
    await finishShell(upA);
    await finishShell(upB);
    const up = await updateScenario(chromium, upA, upB);
    const report = { update: up, build: buildDir, shell: { buildId: shell.buildId, precache: shell.precache.length, compressed: shell.compressed.length }, before: b, after: a };
    const reportPath = process.env.MAXCOM_SW_REPORT || join(work, 'report.json');
    writeFileSync(reportPath, JSON.stringify(report, null, 1));
    console.log(`report: ${reportPath}`);

    // BEFORE: the inline script is refused by the CSP and nothing is registered
    assert.strictEqual(b.registration, null, 'before: no worker');
    assert.ok(b.console.some((l) => /Content Security Policy|Content-Security-Policy/i.test(l) && /script/i.test(l)), 'before: a CSP refusal in the console');

    // AFTER
    assert.ok(a.registration, 'after: a worker is registered');
    // the one CSP line left is the <base href> that base-uri 'none' blocks (it changes nothing at /app/ and /app/index.html; see the report)
    assert.deepStrictEqual(a.console.filter((l) => /Content Security Policy|Content-Security-Policy/i.test(l) && !/base URI/i.test(l)), [], 'after: no CSP line about scripts');
    assert.ok(a.cache.count >= shell.precache.length, 'after: the cache holds the list');
    for (const rel of shell.precache) assert.ok(a.cache.urls.includes(`/app/${rel}`), rel);
    assert.ok(!a.cache.urls.some((u) => /\.(br|gz)$/.test(u)), 'the compressed copies are not cached');
    assert.ok(!a.cache.urls.some((u) => /skwasm|wimp|webparagraph|\.symbols/.test(u)), 'no unused engine variant');
    const second = a.loads.find((l) => l.n === 2);
    assert.ok(second.controlled, 'load 2 is controlled by the worker');
    for (const big of ['/app/main.dart.js', '/app/canvaskit/canvaskit.js']) {
      const row = second.rows.find((r) => r.url === big);
      if (row) assert.ok(row.fromWorker, `${big} comes from the worker on load 2`);
    }
    assert.ok(second.rows.find((r) => r.url === '/app/main.dart.js').fromWorker, 'main.dart.js from the worker on load 2');
    assert.ok(a.offlineOpens.view, 'with the server stopped the shell still opens');

    // UPDATE
    assert.strictEqual(up.steps[0].runs, 'A');
    assert.ok(up.steps[0].controlled);
    assert.strictEqual(up.steps[1].runs, 'B', 'after the Box update the open tab ends up on the new build');
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});
