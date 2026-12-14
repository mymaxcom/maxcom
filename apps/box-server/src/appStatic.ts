import type { FastifyInstance } from 'fastify';
import fastifyStatic from '@fastify/static';

/**
 * CSP for the Flutter web build under /app/. CanvasKit needs `wasm-unsafe-eval`; everything else
 * stays on the box's own origin (no CDN: the iPad may be offline). `frame-src 'self'` lets the
 * preview screen load the kiosk page. It replaces the kiosk page CSP on /app/* responses; the two
 * are never sent together.
 */
export const APP_CSP = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  // image_picker on web reads the picked file through a same-origin blob: URL (fetch).
  "connect-src 'self' blob:",
  "worker-src 'self'",
  "font-src 'self' data:",
  "frame-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

/** The app CSP with extra `connect-src` origins (the cloud the web shell syncs with). Only plain https origins are added. */
export function appCsp(extraConnect: readonly string[] = []): string {
  const extra = extraConnect.filter((o) => /^https:\/\/[A-Za-z0-9.[\]:-]+$/.test(o));
  return extra.length === 0 ? APP_CSP : APP_CSP.replace("connect-src 'self' blob:", `connect-src 'self' blob: ${extra.join(' ')}`);
}

export function isAppPath(path: string): boolean {
  return path === '/app' || path.startsWith('/app/');
}

/** Second static root: the web build at /app/. Call after registerSecurityHeaders. */
export function registerAppStatic(app: FastifyInstance, appDir: string, connectOrigins: () => readonly string[] = () => []): void {
  app.get('/app', (_request, reply) => reply.redirect('/app/', 301));
  app.register(fastifyStatic, {
    root: appDir,
    prefix: '/app/',
    decorateReply: false,
    index: ['index.html'],
    // The build writes .br and .gz copies next to the big files (scripts/app-shell.mjs). The plugin picks one by Accept-Encoding
    // (br, then gzip), keeps the type of the plain file, sets Vary and gives each copy its own ETag and 304; a file without a
    // copy, and an install without any copy, is served plain as before. index.html, manifest.json and the icons are routes of
    // surauLogo.ts (made per request) and win over this wildcard, so a stored copy of them is never sent.
    preCompressed: true,
    // Flutter web file names (main.dart.js, assets/, canvaskit/, flutter.js, icons) are not
    // content-hashed, so every file is revalidated: ETag/Last-Modified give a cheap 304 and an
    // update is never hidden behind a long-lived cache entry.
    etag: true,
    lastModified: true,
    cacheControl: false,
    setHeaders: (res) => {
      res.header('Cache-Control', 'no-cache');
    },
  });
  // A Range request is answered from the plain file: a slice of a compressed copy is a range of bytes the client never asked for.
  app.addHook('onRequest', async (request) => {
    if (request.headers.range !== undefined && isAppPath((request.raw.url ?? '').split('?')[0] ?? '')) delete request.headers['accept-encoding'];
  });
  // Runs after the global security-header hook, so this replaces (never adds to) its CSP.
  app.addHook('onSend', async (request, reply, payload) => {
    const path = (request.raw.url ?? '').split('?')[0] ?? '';
    if (isAppPath(path)) reply.header('Content-Security-Policy', appCsp(connectOrigins()));
    return payload;
  });
}
