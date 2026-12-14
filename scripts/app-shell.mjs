// Last step of the web shell build (called by build-app.ps1 -Web on the copy under apps/box-server/public/app):
//   1. fills the placeholders of maxcom_sw.js: the build id and the list of files the worker precaches;
//   2. writes .br copies of the big text and binary files, which the box serves with preCompressed
//      (apps/box-server/src/appStatic.ts); the copies are never in the precache list.
// node scripts/app-shell.mjs <folder>
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { brotliCompress, brotliDecompressSync, constants } from 'node:zlib';

const brotli = promisify(brotliCompress);

// What the app needs to start. An allow-list on purpose: a file the rule does not name is still served and is kept by the
// worker's cache-first rule the first time it is used, it just is not downloaded by every phone at install.
// Engine variant: flutter_bootstrap.js loads canvaskit/chromium/* only when the browser has ImageDecoder and Intl.v8BreakIterator
// (Chrome, Edge), and canvaskit/canvaskit.* everywhere else (Safari, Firefox, every iPhone and iPad browser). The phones this shell is
// for are the second kind, so that one is precached; Chrome's variant is cached on first use. skwasm, wimp, webparagraph, the
// *.symbols files and the QR reader (zxing, first use only) are not needed to start.
const TOP_FILES = new Set([
  'index.html', 'manifest.json', 'favicon.png', 'flutter.js', 'flutter_bootstrap.js', 'main.dart.js', 'version.json',
  'maxcom-wordmark.svg', 'maxcom_register_sw.js',
]);
const ENGINE_FILES = new Set(['canvaskit/canvaskit.js', 'canvaskit/canvaskit.wasm']);
const NEVER = /\.(?:br|gz|map)$/;
const NOT_SHIPPED_IN_ID = new Set(['maxcom_sw.js', 'sha256sums.txt']);

/** The files (relative, forward slashes) the worker downloads at install, sorted. */
export function precacheList(files) {
  return [...files]
    .filter((rel) => !NEVER.test(rel))
    .filter((rel) => TOP_FILES.has(rel) || ENGINE_FILES.has(rel) || rel.startsWith('icons/') || (rel.startsWith('assets/') && rel !== 'assets/NOTICES'))
    .sort();
}

/** 16 hex digits over every shipped file (also the ones not precached), so any change renews the worker's cache. */
export function buildIdOf(entries) {
  const text = entries.map((e) => `${e.rel} ${e.sha}`).sort().join('\n');
  return createHash('sha256').update(text, 'ascii').digest('hex').slice(0, 16);
}

const COMPRESS_EXT = new Set(['.js', '.wasm', '.json', '.ttf', '.otf', '.svg']);
const MIN_COMPRESS_BYTES = 4096;
// The box makes these per request (surau name, logo), so a stored copy would never be served; the worker is left as it is.
const MADE_PER_REQUEST = new Set(['index.html', 'manifest.json', 'maxcom_sw.js']);

// Engine files this build never loads (dart2js with CanvasKit): skwasm, wimp and webparagraph. Their copies would only make the
// installer and the Android box bigger.
const NEVER_LOADED = /^canvaskit\/(?:skwasm|skwasm_heavy|wimp)\.|^canvaskit\/webparagraph\//;

export function isCompressible(rel, size) {
  if (NEVER.test(rel) || MADE_PER_REQUEST.has(rel) || NEVER_LOADED.test(rel)) return false;
  return size >= MIN_COMPRESS_BYTES && COMPRESS_EXT.has(extname(rel).toLowerCase());
}

function listFiles(dir, base = '') {
  const out = [];
  for (const name of readdirSync(join(dir, base)).sort()) {
    const rel = base === '' ? name : `${base}/${name}`;
    if (statSync(join(dir, rel)).isDirectory()) out.push(...listFiles(dir, rel));
    else out.push(rel);
  }
  return out;
}

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

/** Fills maxcom_sw.js in `dir` and writes the compressed copies. Returns { buildId, precache, compressed }. */
export async function finishShell(dir) {
  const all = listFiles(dir);
  if (!all.includes('index.html')) throw new Error(`index.html is missing in ${dir}`);
  if (!all.includes('maxcom_sw.js')) throw new Error(`maxcom_sw.js is missing in ${dir}`);
  const swPath = join(dir, 'maxcom_sw.js');
  const sw = readFileSync(swPath, 'utf8');
  for (const placeholder of ['__MAXCOM_BUILD__', '__MAXCOM_FILES__']) {
    if (!sw.includes(placeholder)) throw new Error(`maxcom_sw.js has no ${placeholder} placeholder (already filled?)`);
  }

  const shipped = all.filter((rel) => !NOT_SHIPPED_IN_ID.has(rel) && !/\.(?:br|gz)$/.test(rel));
  const buildId = buildIdOf(shipped.map((rel) => ({ rel, sha: sha256(readFileSync(join(dir, rel))) })));
  const precache = precacheList(all);
  writeFileSync(swPath, sw.replace('__MAXCOM_BUILD__', () => buildId).replace('__MAXCOM_FILES__', () => JSON.stringify(precache)), 'utf8');

  // Off the main thread and several files at once: brotli at the best quality is slow on the 8 MB script and the wasm files.
  const copies = await Promise.all(
    shipped.map(async (rel) => {
      const raw = readFileSync(join(dir, rel));
      if (!isCompressible(rel, raw.length)) return [];
      const text = ['.js', '.json', '.svg'].includes(extname(rel).toLowerCase());
      // brotli only: Safari and Chrome take it over https (the shell is only ever served that way to a phone); a gzip copy
      // as well would add its size again to every installer for no phone
      const br = await brotli(raw, {
        params: {
          [constants.BROTLI_PARAM_QUALITY]: 11,
          [constants.BROTLI_PARAM_LGWIN]: 24,
          [constants.BROTLI_PARAM_MODE]: text ? constants.BROTLI_MODE_TEXT : constants.BROTLI_MODE_GENERIC,
          [constants.BROTLI_PARAM_SIZE_HINT]: raw.length,
        },
      });
      const made = [];
      // A copy that is not smaller, or that does not give the file back, is never written.
      if (br.length < raw.length) {
        if (!brotliDecompressSync(br).equals(raw)) throw new Error(`${rel}: brotli copy does not round-trip`);
        writeFileSync(join(dir, `${rel}.br`), br);
        made.push({ rel: `${rel}.br`, from: raw.length, to: br.length });
      }
      return made;
    }),
  );
  const compressed = copies.flat();
  return { buildId, precache, compressed };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dir = process.argv[2];
  if (!dir) {
    console.error('usage: node scripts/app-shell.mjs <folder>');
    process.exit(2);
  }
  try {
    const r = await finishShell(dir);
    const bytes = r.precache.reduce((n, rel) => n + statSync(join(dir, rel)).size, 0);
    console.log(`BUILD=${r.buildId}`);
    console.log(`precache: ${r.precache.length} files, ${bytes} bytes`);
    console.log(`compressed copies: ${r.compressed.length} files, ${r.compressed.reduce((n, c) => n + c.to, 0)} bytes`);
  } catch (e) {
    console.error(`app-shell: ${e.message}`);
    process.exit(1);
  }
}
