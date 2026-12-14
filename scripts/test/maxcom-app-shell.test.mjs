// The post-build step of the web shell (scripts/app-shell.mjs): which files the worker precaches, the build id, the
// compressed copies, and what the page source may hold (no inline script: the CSP of /app/ allows none).
import { test } from 'node:test';
import assert from 'node:assert';
import { brotliDecompressSync, gunzipSync } from 'node:zlib';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildIdOf, finishShell, isCompressible, precacheList } from '../app-shell.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const webDir = join(here, '..', '..', 'apps', 'surau-app', 'web');

// The file list of a real Flutter web build of this app (flutter build web --pwa-strategy none), as the box serves it.
const BUILT = [
  'assets/AssetManifest.bin.json', 'assets/FontManifest.json', 'assets/NOTICES', 'assets/assets/fonts/PlusJakartaSans-Regular.ttf',
  'assets/fonts/MaterialIcons-Regular.otf', 'assets/shaders/ink_sparkle.frag',
  'canvaskit/canvaskit.js', 'canvaskit/canvaskit.js.symbols', 'canvaskit/canvaskit.wasm',
  'canvaskit/chromium/canvaskit.js', 'canvaskit/chromium/canvaskit.js.symbols', 'canvaskit/chromium/canvaskit.wasm',
  'canvaskit/skwasm.js', 'canvaskit/skwasm.js.symbols', 'canvaskit/skwasm.wasm',
  'canvaskit/skwasm_heavy.js', 'canvaskit/skwasm_heavy.js.symbols', 'canvaskit/skwasm_heavy.wasm',
  'canvaskit/webparagraph/canvaskit.js', 'canvaskit/webparagraph/canvaskit.js.symbols', 'canvaskit/webparagraph/canvaskit.wasm',
  'canvaskit/wimp.js', 'canvaskit/wimp.js.symbols', 'canvaskit/wimp.wasm',
  'favicon.png', 'flutter.js', 'flutter_bootstrap.js', 'flutter_service_worker.js',
  'icons/Icon-192.png', 'icons/Icon-512.png', 'icons/Icon-maskable-192.png', 'icons/Icon-maskable-512.png',
  'index.html', 'main.dart.js', 'main.dart.js.map', 'manifest.json', 'maxcom-wordmark.svg', 'maxcom_register_sw.js', 'maxcom_sw.js',
  'version.json', 'zxing/LICENSE', 'zxing/README.md', 'zxing/index.js', 'zxing/zxing_reader.wasm',
  // what the post-build step itself adds
  'main.dart.js.br', 'main.dart.js.gz', 'canvaskit/canvaskit.wasm.br', 'sha256sums.txt',
];

test('the precache list holds what the app needs to start, nothing else', () => {
  assert.deepStrictEqual(precacheList(BUILT), [
    'assets/AssetManifest.bin.json', 'assets/FontManifest.json', 'assets/assets/fonts/PlusJakartaSans-Regular.ttf',
    'assets/fonts/MaterialIcons-Regular.otf', 'assets/shaders/ink_sparkle.frag',
    'canvaskit/canvaskit.js', 'canvaskit/canvaskit.wasm',
    'favicon.png', 'flutter.js', 'flutter_bootstrap.js',
    'icons/Icon-192.png', 'icons/Icon-512.png', 'icons/Icon-maskable-192.png', 'icons/Icon-maskable-512.png',
    'index.html', 'main.dart.js', 'manifest.json', 'maxcom-wordmark.svg', 'maxcom_register_sw.js', 'version.json',
  ]);
});

test('the precache list leaves out every variant a start does not use, symbols, maps, notices, copies and the worker', () => {
  const list = precacheList(BUILT);
  for (const left of [
    'canvaskit/chromium/canvaskit.wasm', 'canvaskit/skwasm.wasm', 'canvaskit/skwasm_heavy.wasm', 'canvaskit/wimp.wasm',
    'canvaskit/webparagraph/canvaskit.wasm', 'canvaskit/canvaskit.js.symbols', 'zxing/zxing_reader.wasm', 'main.dart.js.map',
    'assets/NOTICES', 'main.dart.js.br', 'main.dart.js.gz', 'canvaskit/canvaskit.wasm.br', 'maxcom_sw.js', 'flutter_service_worker.js', 'sha256sums.txt',
  ]) assert.ok(!list.includes(left), left);
  assert.ok(list.length < 30);
});

test('a new engine file or a new top-level file is not precached until the rule names it', () => {
  assert.deepStrictEqual(precacheList(['index.html', 'canvaskit/newvariant.wasm', 'canvaskit/canvaskit.wasm', 'extra.bin']), ['canvaskit/canvaskit.wasm', 'index.html']);
});

test('the build id follows every shipped file, also the ones that are not precached', () => {
  const a = [{ rel: 'index.html', sha: 'a'.repeat(64) }, { rel: 'canvaskit/chromium/canvaskit.wasm', sha: 'b'.repeat(64) }];
  const id = buildIdOf(a);
  assert.match(id, /^[0-9a-f]{16}$/);
  assert.strictEqual(buildIdOf([...a].reverse()), id, 'order does not matter');
  assert.notStrictEqual(buildIdOf([a[0], { rel: a[1].rel, sha: 'c'.repeat(64) }]), id);
  assert.notStrictEqual(buildIdOf([a[0]]), id);
});

test('which files get compressed copies', () => {
  const big = 200_000;
  for (const rel of ['main.dart.js', 'canvaskit/canvaskit.wasm', 'canvaskit/chromium/canvaskit.js', 'assets/FontManifest.json', 'assets/assets/fonts/x.ttf', 'assets/fonts/y.otf', 'maxcom-wordmark.svg', 'zxing/zxing_reader.wasm'])
    assert.ok(isCompressible(rel, big), rel);
  // engine variants this build never loads (it is a dart2js and CanvasKit build): a copy would only grow the installer
  for (const rel of ['icons/Icon-512.png', 'favicon.png', 'assets/NOTICES', 'canvaskit/canvaskit.js.symbols', 'main.dart.js.map', 'sha256sums.txt', 'main.dart.js.br', 'main.dart.js.gz', 'assets/shaders/ink_sparkle.frag',
    'canvaskit/skwasm.wasm', 'canvaskit/skwasm_heavy.wasm', 'canvaskit/wimp.wasm', 'canvaskit/webparagraph/canvaskit.wasm', 'canvaskit/skwasm.js'])
    assert.ok(!isCompressible(rel, big), rel);
  // made per request by the box (surau name, logo): a copy would never be served
  for (const rel of ['index.html', 'manifest.json']) assert.ok(!isCompressible(rel, big), rel);
  assert.ok(!isCompressible('main.dart.js', 3000), 'too small to be worth a second file');
});

function tree(files) {
  const dir = mkdtempSync(join(tmpdir(), 'maxcom-shell-'));
  for (const [rel, body] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), body);
  }
  return dir;
}
const swTemplate = readFileSync(join(webDir, 'maxcom_sw.js'), 'utf8');
const lots = (s) => s.repeat(2000);

test('finishShell writes a file name with a replacement pattern ($&, $1) as it is', async () => {
  const dir = tree({
    'index.html': '<html></html>',
    'manifest.json': '{}',
    'maxcom_sw.js': swTemplate,
    'main.dart.js': 'x',
    'icons/Icon-$&-$1.png': 'png',
  });
  try {
    await finishShell(dir);
    const sw = readFileSync(join(dir, 'maxcom_sw.js'), 'utf8');
    const m = /const FILES = (\[.*\]);/.exec(sw);
    assert.ok(JSON.parse(m[1]).includes('icons/Icon-$&-$1.png'), m[1]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('finishShell fills the worker, writes verified compressed copies and nothing for what does not shrink', async () => {
  const dir = tree({
    'index.html': '<html></html>',
    'manifest.json': lots('{"a":1}'),
    'maxcom_sw.js': swTemplate,
    'main.dart.js': lots('function f(){return 1;}'),
    'canvaskit/canvaskit.wasm': Buffer.concat([Buffer.from([0, 0x61, 0x73, 0x6d]), Buffer.from(lots('wasm-ish '))]),
    'canvaskit/chromium/canvaskit.wasm': Buffer.from(lots('chromium ')),
    'icons/Icon-192.png': Buffer.from(Array.from({ length: 6000 }, (_, i) => (i * 7919) % 251)),
    'assets/FontManifest.json': '[]',
    'assets/NOTICES': lots('licence '),
  });
  try {
    const r = await finishShell(dir);
    const sw = readFileSync(join(dir, 'maxcom_sw.js'), 'utf8');
    assert.ok(!sw.includes('__MAXCOM_BUILD__') && !sw.includes('__MAXCOM_FILES__'));
    assert.match(sw, /const BUILD = '[0-9a-f]{16}';/);
    const m = /const FILES = (\[.*\]);/.exec(sw);
    assert.deepStrictEqual(JSON.parse(m[1]), ['assets/FontManifest.json', 'canvaskit/canvaskit.wasm', 'icons/Icon-192.png', 'index.html', 'main.dart.js', 'manifest.json']);
    assert.deepStrictEqual(r.precache, JSON.parse(m[1]));
    for (const rel of ['main.dart.js', 'canvaskit/canvaskit.wasm', 'canvaskit/chromium/canvaskit.wasm']) {
      const raw = readFileSync(join(dir, rel));
      assert.ok(raw.equals(brotliDecompressSync(readFileSync(join(dir, rel + '.br')))), rel + '.br');
      // brotli only: every browser of the phones takes it over https, and a gzip copy would add its size again to every installer
      assert.ok(!existsSync(join(dir, rel + '.gz')), rel + '.gz');
      assert.ok(statSync(join(dir, rel + '.br')).size < raw.length);
    }
    for (const rel of ['index.html', 'manifest.json', 'icons/Icon-192.png', 'assets/FontManifest.json', 'assets/NOTICES', 'maxcom_sw.js']) assert.ok(!existsSync(join(dir, rel + '.br')), rel);
    assert.ok(!existsSync(join(dir, 'manifest.json.gz')));
    assert.strictEqual(r.compressed.length, 3);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('finishShell refuses a worker without its two placeholders, and a build without index.html', async () => {
  const noPlaceholders = tree({ 'index.html': 'x', 'maxcom_sw.js': 'const BUILD = "x";' });
  const noIndex = tree({ 'maxcom_sw.js': swTemplate });
  try {
    await assert.rejects(finishShell(noPlaceholders), /__MAXCOM_FILES__|__MAXCOM_BUILD__/);
    await assert.rejects(finishShell(noIndex), /index\.html/);
  } finally { rmSync(noPlaceholders, { recursive: true, force: true }); rmSync(noIndex, { recursive: true, force: true }); }
});

test('running it twice on the same folder gives the same worker and the same copies', async () => {
  const dir = tree({ 'index.html': 'x', 'maxcom_sw.js': swTemplate, 'main.dart.js': lots('var a=1;') });
  try {
    await finishShell(dir);
    const first = readFileSync(join(dir, 'maxcom_sw.js'), 'utf8');
    await assert.rejects(finishShell(dir), /placeholder/i, 'a second run on a filled worker is a mistake, not a silent no-op');
    assert.strictEqual(readFileSync(join(dir, 'maxcom_sw.js'), 'utf8'), first);
    assert.deepStrictEqual(readdirSync(dir).sort(), ['index.html', 'main.dart.js', 'main.dart.js.br', 'maxcom_sw.js']);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

// ---- the page source: the CSP of /app/ has no inline allowance ----
const html = readFileSync(join(webDir, 'index.html'), 'utf8');

test('web/index.html holds no script without src and no inline event attribute', () => {
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)];
  assert.ok(scripts.length >= 2, 'the boot script and the register script');
  for (const [, attrs, body] of scripts) {
    assert.match(attrs, /\bsrc\s*=\s*"[^"]+"/, `script without src: ${attrs}`);
    assert.strictEqual(body.trim(), '', 'a script with a src has no body');
  }
  assert.doesNotMatch(html, /\son[a-z]+\s*=/i, 'inline event attribute');
  assert.doesNotMatch(html, /javascript:/i);
  assert.doesNotMatch(html, /<style\b[^>]*\bsrc=/i);
});

test('every script src of web/index.html is same-origin and the register file exists', () => {
  const srcs = [...html.matchAll(/<script\b[^>]*\bsrc\s*=\s*"([^"]+)"/gi)].map((m) => m[1]);
  for (const s of srcs) {
    assert.doesNotMatch(s, /^(?:[a-z][a-z0-9+.-]*:)?\/\//i, `cross-origin: ${s}`);
    assert.ok(!s.startsWith('/') || s.startsWith('/app/'), s);
  }
  assert.ok(srcs.includes('maxcom_register_sw.js'));
  assert.ok(existsSync(join(webDir, 'maxcom_register_sw.js')));
});

test('the register file never shows an error and never leaves an unhandled rejection', () => {
  const src = readFileSync(join(webDir, 'maxcom_register_sw.js'), 'utf8');
  assert.match(src, /(?:serviceWorker|container)\.register\(/);
  assert.match(src, /\.register\([^)]*\)[\s\S]*?\.catch\(/, 'register() rejection is caught');
  assert.match(src, /persist\(\)\s*\.catch\(|try\s*\{[\s\S]*persist/, 'persist() failure is caught');
  assert.doesNotMatch(src, /alert\(|console\.(error|warn)\(|throw /);
});
