/**
 * The web shell under /app/: the page has no inline script (its CSP allows none), and the compressed copies written at build time
 * (.br, .gz) are served by Accept-Encoding with the same cache rules as the plain files, while the pages the box makes per request
 * (index.html, manifest.json, the icons) always win.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { brotliCompressSync, brotliDecompressSync, gunzipSync, gzipSync } from 'node:zlib';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.ts';

const webDir = new URL('../../surau-app/web/', import.meta.url);
const MAIN = Buffer.from('function main(){return "a shell of a few thousand bytes";}\n'.repeat(400));
const WASM = Buffer.concat([Buffer.from([0, 0x61, 0x73, 0x6d, 1, 0, 0, 0]), Buffer.from('wasm-like payload '.repeat(500))]);
const PLAIN = Buffer.from('not worth a copy '.repeat(10));

let dir: string;
let app: FastifyInstance;

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), 'surau-appstatic-gz-'));
  const appDir = join(dir, 'app');
  const kioskDir = join(dir, 'kiosk');
  mkdirSync(join(appDir, 'canvaskit'), { recursive: true });
  mkdirSync(join(appDir, 'icons'), { recursive: true });
  mkdirSync(kioskDir, { recursive: true });
  // the real page and register file of the web shell, the way flutter build fills the base href in
  writeFileSync(join(appDir, 'index.html'), readFileSync(new URL('index.html', webDir), 'utf8').replace('$FLUTTER_BASE_HREF', '/app/'));
  writeFileSync(join(appDir, 'maxcom_register_sw.js'), readFileSync(new URL('maxcom_register_sw.js', webDir)));
  writeFileSync(join(appDir, 'manifest.json'), JSON.stringify({ name: 'MAXCOM', short_name: 'MAXCOM', icons: [] }));
  writeFileSync(join(appDir, 'icons', 'Icon-192.png'), Buffer.from([0x89, 0x50, 0x4e, 0x47]));
  writeFileSync(join(appDir, 'flutter_bootstrap.js'), '// boot');
  writeFileSync(join(appDir, 'main.dart.js'), MAIN);
  writeFileSync(join(appDir, 'main.dart.js.br'), brotliCompressSync(MAIN));
  writeFileSync(join(appDir, 'main.dart.js.gz'), gzipSync(MAIN));
  writeFileSync(join(appDir, 'canvaskit', 'canvaskit.wasm'), WASM);
  writeFileSync(join(appDir, 'canvaskit', 'canvaskit.wasm.br'), brotliCompressSync(WASM));
  writeFileSync(join(appDir, 'only-gz.js'), MAIN);
  writeFileSync(join(appDir, 'only-gz.js.gz'), gzipSync(MAIN));
  writeFileSync(join(appDir, 'plain.json'), PLAIN);
  // copies that must never be served in place of what the box makes per request
  writeFileSync(join(appDir, 'index.html.br'), brotliCompressSync(Buffer.from('<html>STALE COPY</html>')));
  writeFileSync(join(appDir, 'index.html.gz'), gzipSync(Buffer.from('<html>STALE COPY</html>')));
  writeFileSync(join(appDir, 'manifest.json.br'), brotliCompressSync(Buffer.from('{"name":"STALE COPY"}')));
  writeFileSync(join(kioskDir, 'index.html'), '<!doctype html><title>kiosk</title>');
  app = buildApp(':memory:', { appDir, staticDir: kioskDir });
  await app.ready();
});

afterAll(async () => {
  await app.close();
  rmSync(dir, { recursive: true, force: true });
});

const get = (url: string, headers: Record<string, string> = {}, method: 'GET' | 'HEAD' = 'GET') => app.inject({ method, url, headers });
const one = (v: unknown): string => String(Array.isArray(v) ? v[0] : v);

describe('the page the box serves at /app/', () => {
  it('holds no script without src, no inline event attribute, and only same-origin scripts, under one CSP without inline allowance', async () => {
    const res = await get('/app/');
    expect(res.statusCode).toBe(200);
    const html = res.body;
    const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)];
    expect(scripts.length).toBeGreaterThanOrEqual(2);
    for (const [, attrs, body] of scripts) {
      expect(attrs).toMatch(/\bsrc\s*=\s*"[^"]+"/);
      expect(body!.trim()).toBe('');
    }
    expect(html).not.toMatch(/\son[a-z]+\s*=/i);
    const csp = res.headers['content-security-policy'];
    expect(Array.isArray(csp) ? csp : [csp]).toHaveLength(1);
    expect(one(csp)).toContain("script-src 'self' 'wasm-unsafe-eval'");
    expect(one(csp)).not.toMatch(/script-src[^;]*'unsafe-inline'/);
    for (const m of html.matchAll(/<script\b[^>]*\bsrc\s*=\s*"([^"]+)"/gi)) {
      const src = m[1]!;
      expect(src).not.toMatch(/^(?:[a-z][a-z0-9+.-]*:)?\/\//i);
      const file = await get(`/app/${src}`);
      expect(file.statusCode, src).toBe(200);
      expect(one(file.headers['content-type']), src).toMatch(/javascript/);
    }
  });

  it('is made per request: a stored copy of index.html or manifest.json is never what a client gets', async () => {
    for (const url of ['/app/', '/app/index.html', '/app/manifest.json', '/app/icons/Icon-192.png']) {
      const res = await get(url, { 'accept-encoding': 'br, gzip' });
      expect(res.statusCode, url).toBe(200);
      expect(res.headers['content-encoding'], url).toBeUndefined();
      expect(res.body, url).not.toContain('STALE COPY');
      expect(res.headers['cache-control'], url).toBe('no-cache');
    }
  });
});

describe('compressed copies', () => {
  it('serves the brotli copy to a client that accepts it, with the type of the plain file', async () => {
    const res = await get('/app/main.dart.js', { 'accept-encoding': 'gzip, deflate, br' });
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-encoding']).toBe('br');
    expect(one(res.headers['content-type'])).toMatch(/^(?:text|application)\/javascript/);
    expect(one(res.headers.vary).toLowerCase()).toContain('accept-encoding');
    expect(res.headers['cache-control']).toBe('no-cache');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(Number(res.headers['content-length'])).toBe(res.rawPayload.length);
    expect(brotliDecompressSync(res.rawPayload).equals(MAIN)).toBe(true);
    expect(res.rawPayload.length).toBeLessThan(MAIN.length);
  });

  it('serves the gzip copy when brotli is not accepted, and the plain file when nothing is', async () => {
    const gz = await get('/app/main.dart.js', { 'accept-encoding': 'gzip' });
    expect(gz.headers['content-encoding']).toBe('gzip');
    expect(gunzipSync(gz.rawPayload).equals(MAIN)).toBe(true);
    const plain = await get('/app/main.dart.js');
    expect(plain.headers['content-encoding']).toBeUndefined();
    expect(plain.rawPayload.equals(MAIN)).toBe(true);
    expect(one(plain.headers.vary).toLowerCase()).toContain('accept-encoding');
    const identity = await get('/app/main.dart.js', { 'accept-encoding': 'identity' });
    expect(identity.headers['content-encoding']).toBeUndefined();
    expect(identity.rawPayload.equals(MAIN)).toBe(true);
  });

  it('falls to the next copy that exists: br asked, only gzip made', async () => {
    const res = await get('/app/only-gz.js', { 'accept-encoding': 'br, gzip' });
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-encoding']).toBe('gzip');
    expect(gunzipSync(res.rawPayload).equals(MAIN)).toBe(true);
  });

  it('an install without the copies serves exactly the plain file, as before', async () => {
    const res = await get('/app/plain.json', { 'accept-encoding': 'br, gzip' });
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-encoding']).toBeUndefined();
    expect(res.rawPayload.equals(PLAIN)).toBe(true);
    expect((await get('/app/flutter_bootstrap.js', { 'accept-encoding': 'br' })).body).toBe('// boot');
  });

  it('serves wasm as application/wasm, compressed', async () => {
    const res = await get('/app/canvaskit/canvaskit.wasm', { 'accept-encoding': 'br' });
    expect(res.headers['content-encoding']).toBe('br');
    expect(one(res.headers['content-type'])).toContain('application/wasm');
    expect(brotliDecompressSync(res.rawPayload).equals(WASM)).toBe(true);
  });

  it('keeps one validator per representation: a 304 only for the copy that was sent', async () => {
    const br = await get('/app/main.dart.js', { 'accept-encoding': 'br' });
    const plain = await get('/app/main.dart.js');
    const brTag = one(br.headers.etag);
    expect(brTag).toBeTruthy();
    expect(brTag).not.toBe(one(plain.headers.etag));
    expect((await get('/app/main.dart.js', { 'accept-encoding': 'br', 'if-none-match': brTag })).statusCode).toBe(304);
    expect((await get('/app/main.dart.js', { 'if-none-match': one(plain.headers.etag) })).statusCode).toBe(304);
    const crossed = await get('/app/main.dart.js', { 'if-none-match': brTag });
    expect(crossed.statusCode).toBe(200);
    expect(crossed.rawPayload.equals(MAIN)).toBe(true);
    const again = await get('/app/main.dart.js', { 'accept-encoding': 'br', 'if-none-match': brTag });
    expect(again.headers['cache-control']).toBe('no-cache');
    expect(one(again.headers.vary).toLowerCase()).toContain('accept-encoding');
  });

  it('answers HEAD like GET for the chosen copy, with no body', async () => {
    const get1 = await get('/app/main.dart.js', { 'accept-encoding': 'br' });
    const head = await get('/app/main.dart.js', { 'accept-encoding': 'br' }, 'HEAD');
    expect(head.statusCode).toBe(200);
    expect(head.headers['content-encoding']).toBe('br');
    expect(head.headers['content-length']).toBe(get1.headers['content-length']);
    expect(head.headers.etag).toBe(get1.headers.etag);
    expect(head.rawPayload.length).toBe(0);
  });

  it('a Range request is answered from the plain file: bytes of the file, never a slice of the compressed copy', async () => {
    const res = await get('/app/main.dart.js', { 'accept-encoding': 'br', range: 'bytes=10-29' });
    expect(res.statusCode).toBe(206);
    expect(res.headers['content-encoding']).toBeUndefined();
    expect(res.headers['content-range']).toBe(`bytes 10-29/${MAIN.length}`);
    expect(res.rawPayload.equals(MAIN.subarray(10, 30))).toBe(true);
  });
});
