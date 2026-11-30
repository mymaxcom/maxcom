import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { RELAY, buildRelayWorld } from './support/kuliahRelayRig.ts';
import type { RelayWorld } from './support/kuliahRelayRig.ts';

/*
 * What the box passes back to the app: only what is safe, whatever the cloud (or something in front of it) answers.
 * The cloud's answer is replaced by `intercept` here; the wake and everything else is the real path.
 */

let w: RelayWorld;
beforeAll(async () => { w = await buildRelayWorld(); }, 120_000);
afterAll(async () => { vi.useRealTimers(); await w?.close(); });
afterEach(() => { w.intercept.fn = null; w.worker.vm = 'up'; });

const STATE = '/api/kuliah/import/state';
const state = () => w.asBox(w.admin, 'GET', STATE);
/** Every relayed call is answered by `make()` (the wake and the rest of the wire are left alone). */
function answer(make: () => Response | Promise<Response>): void {
  w.intercept.fn = (c) => (c.path.startsWith(RELAY) ? make() : undefined);
}
const json = (status: number, body: unknown, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });
const wakesNow = (): number => w.worker.wakes;
const tick = (ms = 20): Promise<void> => new Promise((r) => setTimeout(r, ms));
/** Waits (by turns, never by the clock: the tests may freeze Date) until the fake Worker has seen `n` wakes. */
async function untilWakes(n: number): Promise<void> {
  for (let i = 0; i < 400 && wakesNow() < n; i++) await tick(10);
  expect(wakesNow()).toBe(n);
}
async function settle(): Promise<void> { for (let i = 0; i < 15; i++) await tick(10); }

describe('4. what the box passes back: type, headers, size', () => {
  it('only a JSON, JPEG, PNG or WebP answer keeps its type; anything else is an opaque download, always nosniff and no-store', async () => {
    const cases: Array<[string | null, string]> = [
      ['application/json', 'application/json; charset=utf-8'],
      ['application/json; charset=utf-8', 'application/json; charset=utf-8'],
      ['APPLICATION/JSON', 'application/json; charset=utf-8'],
      ['image/png', 'image/png'],
      ['image/jpeg', 'image/jpeg'],
      ['image/webp', 'image/webp'],
      ['IMAGE/PNG; q=1', 'image/png'],
      ['text/html', 'application/octet-stream'],
      ['text/html; charset=utf-8', 'application/octet-stream'],
      ['text/javascript', 'application/octet-stream'],
      ['application/javascript', 'application/octet-stream'],
      ['image/svg+xml', 'application/octet-stream'],
      ['application/pdf', 'application/octet-stream'],
      ['application/xml', 'application/octet-stream'],
      ['text/plain', 'application/octet-stream'],
      ['image/gif', 'application/octet-stream'],
      ['application/json-patch+json', 'application/octet-stream'],
      ['image/png, text/html', 'application/octet-stream'],
      ['multipart/form-data; boundary=x', 'application/octet-stream'],
      [null, 'application/octet-stream'],
    ];
    for (const [type, want] of cases) {
      answer(() => new Response('<script>alert(1)</script>', { status: 200, headers: type === null ? {} : { 'content-type': type } }));
      const r = await state();
      expect(r.status, String(type)).toBe(200);
      expect(String(r.headers['content-type']), String(type)).toBe(want);
      expect(r.headers['x-content-type-options'], String(type)).toBe('nosniff');
      expect(r.headers['cache-control'], String(type)).toBe('no-store');
      expect(r.body.toString('utf8')).toBe('<script>alert(1)</script>');
    }
  });

  it('no Set-Cookie, no redirect target, no cloud header at all is passed back; Cache-Control is no-store whatever the cloud says', async () => {
    const mark = 'CLOUDLEAK';
    answer(() => json(200, { ok: true }, {
      'set-cookie': `sid=${mark}; Path=/; HttpOnly`,
      'x-powered-by': mark,
      server: mark,
      'access-control-allow-origin': `https://${mark}.example`,
      'access-control-allow-credentials': 'true',
      'access-control-expose-headers': mark,
      'content-disposition': `attachment; filename="${mark}.html"`,
      'content-security-policy': `default-src ${mark}`,
      'content-language': mark,
      'x-maxcom-server': `${mark};b9`,
      'www-authenticate': `Bearer realm="${mark}"`,
      link: `<https://${mark}.example>; rel=preload`,
      etag: `"${mark}"`,
      'last-modified': 'Wed, 21 Oct 2026 07:28:00 GMT',
      'cache-control': 'public, max-age=999999',
      'x-cloud-secret': mark,
      refresh: `0; url=https://${mark}.example`,
      'strict-transport-security': `max-age=1; ${mark}`,
      vary: mark,
      'set-cookie2': mark,
    }));
    const r = await state();
    expect(r.status).toBe(200);
    expect(r.json).toEqual({ ok: true });
    for (const [k, v] of Object.entries(r.headers)) {
      expect(String(v), `header ${k}`).not.toContain(mark);
    }
    for (const k of ['set-cookie', 'location', 'www-authenticate', 'content-disposition', 'etag', 'link', 'refresh', 'x-powered-by', 'x-maxcom-server', 'last-modified', 'access-control-allow-credentials']) {
      expect(r.headers[k], k).toBeUndefined();
    }
    expect(r.headers['cache-control']).toBe('no-store');
  });

  it('Retry-After is passed back only as 1 to 6 digits, as a number of at most one day', async () => {
    const good: Array<[string, string]> = [['30', '30'], ['1', '1'], ['9999', '9999'], ['0', '0'], ['0030', '30'], ['43200', '43200'], ['999999', '86400']];
    for (const [given, want] of good) {
      answer(() => json(429, { code: 'limit_day', errors: ['x'] }, { 'retry-after': given }));
      const r = await state();
      expect([r.status, r.headers['retry-after']], given).toEqual([429, want]);
    }
    const bad = ['', '1234567', '-5', '1.5', '30abc', 'abc', '1e3', '0x10', 'Wed, 21 Oct 2026 07:28:00 GMT', '30, 60', '+30'];
    for (const given of bad) {
      answer(() => json(429, { code: 'limit_day', errors: ['x'] }, { 'retry-after': given }));
      const r = await state();
      expect(r.status, given).toBe(429);
      expect(r.headers['retry-after'], JSON.stringify(given)).toBeUndefined();
    }
    // an answer that has none has none
    answer(() => json(429, { code: 'limit_day' }));
    expect((await state()).headers['retry-after']).toBeUndefined();
  });

  it('the cloud\'s statuses are passed back as they are (the app reads them); a body goes through as bytes', async () => {
    for (const status of [200, 202, 400, 403, 404, 409, 413, 429, 500, 502, 503]) {
      answer(() => json(status, { code: 'x_code', errors: ['kod'] }));
      const r = await state();
      expect(r.status, String(status)).toBe(status);
      if (status !== 503) expect(r.json.code).toBe('x_code');
    }
    const bytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 1, 2, 3, 255, 254, 0, 0x0d, 0x0a]);
    answer(() => new Response(bytes, { status: 200, headers: { 'content-type': 'image/png' } }));
    const png = await w.asBox(w.admin, 'GET', '/api/kuliah/import/jobs/abcdefghij0123456789/pages/1');
    expect(Buffer.compare(png.body, bytes)).toBe(0);
  });

  it('a cloud that redirects is a cloud that is offline: 503 offline, the target is never fetched and never shown', async () => {
    for (const status of [300, 301, 302, 303, 304, 307, 308]) {
      const n = w.calls.length;
      answer(() => new Response('<a href="https://evil.example/steal">moved</a>', { status, headers: { location: 'https://evil.example/steal', 'content-type': 'text/html' } }));
      const r = await state();
      expect(r.status, String(status)).toBe(503);
      expect(r.json).toMatchObject({ code: 'offline' });
      expect(r.headers['retry-after']).toBe('30');
      expect(r.headers.location).toBeUndefined();
      expect(r.body.toString('utf8')).not.toContain('evil');
      expect(w.calls.length, `${status}: one request, no second`).toBe(n + 1);
      expect(w.calls.slice(n).every((c) => !c.url.includes('evil'))).toBe(true);
    }
    await settle();
  });

  it('an answer over 16 MB is refused, whether it says so or not; one at the limit passes', async () => {
    const cap = 16 * 1024 * 1024;
    answer(() => new Response(Buffer.alloc(cap + 1, 0x41), { status: 200, headers: { 'content-type': 'image/png' } }));
    const big = await state();
    expect(big.status).toBe(502);
    expect(big.body.length).toBeLessThan(1000);
    // it says so: refused before the body is read
    answer(() => new Response('small', { status: 200, headers: { 'content-type': 'image/png', 'content-length': String(cap + 1) } }));
    const declared = await state();
    expect(declared.status).toBe(502);
    expect(declared.body.toString('utf8')).not.toContain('small');
    // at the limit and a real picture size
    answer(() => new Response(Buffer.alloc(cap, 0x41), { status: 200, headers: { 'content-type': 'image/png' } }));
    const edge = await state();
    expect(edge.status).toBe(200);
    expect(edge.body.length).toBe(cap);
    answer(() => new Response(Buffer.alloc(3 * 1024 * 1024, 0x41), { status: 200, headers: { 'content-type': 'image/png' } }));
    expect((await state()).body.length).toBe(3 * 1024 * 1024);
  }, 60_000);
});

describe('4. when the cloud cannot be reached', () => {
  it('a network failure, a timeout and a body that breaks are 503 offline with Retry-After 30, and wake nothing', async () => {
    const wakes = wakesNow();
    const fails: Array<[string, () => Response | Promise<Response>]> = [
      ['fetch failed', () => { throw new TypeError('fetch failed'); }],
      ['timeout', () => { throw Object.assign(new Error('The operation was aborted due to timeout'), { name: 'TimeoutError' }); }],
      ['abort', () => { throw Object.assign(new Error('aborted'), { name: 'AbortError' }); }],
      ['body breaks in the middle', () => new Response(new ReadableStream({
        start(c) { c.enqueue(new TextEncoder().encode('{"a":')); },
        pull(c) { c.error(new Error('connection reset')); },
      }), { status: 200, headers: { 'content-type': 'application/json' } })],
    ];
    for (const [label, make] of fails) {
      answer(make);
      const r = await state();
      expect(r.status, label).toBe(503);
      expect(r.json, label).toMatchObject({ code: 'offline', errors: ['Awan MAXCOM tidak dapat dihubungi'] });
      expect(r.headers['retry-after'], label).toBe('30');
      expect(r.headers['cache-control'], label).toBe('no-store');
    }
    await settle();
    expect(wakesNow()).toBe(wakes);
  });
});

describe('4. a sleeping cloud: one wake in 30 seconds, and the app is told to wait', () => {
  // the wake limit is the box's wall clock (Date.now); the tests move only Date, never the timers
  let fakeNow = Date.now() + 3_600_000;
  const jump = (ms: number): void => {
    fakeNow += ms;
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(fakeNow);
  };
  afterEach(() => { vi.useRealTimers(); });

  it('a 503 from the front door (no code) wakes the cloud once, answers 503 waking with the Retry-After it gave, and a second one within 30 s wakes nothing more', async () => {
    jump(120_000);
    w.worker.vm = 'down';
    const before = wakesNow();
    const first = await state();
    expect(first.status).toBe(503);
    expect(first.json).toMatchObject({ code: 'waking', errors: ['Awan MAXCOM sedang dihidupkan. Sila tunggu sebentar.'] });
    expect(first.headers['retry-after']).toBe('60');
    expect(first.headers['cache-control']).toBe('no-store');
    await untilWakes(before + 1);
    // inside 30 s: more 503s, no more wakes
    for (const ms of [1_000, 9_000, 18_000]) {
      jump(ms);
      const again = await state();
      expect([again.status, again.json.code]).toEqual([503, 'waking']);
    }
    await settle();
    expect(wakesNow()).toBe(before + 1);
    // after 30 s the next 503 wakes once more
    jump(31_000);
    expect((await state()).json.code).toBe('waking');
    await untilWakes(before + 2);
    // up again: the call goes through
    w.worker.vm = 'up';
    expect((await state()).status).toBe(200);
  });

  it('every 503 that is not the import\'s own answer counts as the front door: no code, a code that is not text, not JSON, other types', async () => {
    const shapes: Array<[string, () => Response]> = [
      ['plain text', () => new Response('Bad gateway', { status: 503, headers: { 'content-type': 'text/plain' } })],
      ['html', () => new Response('<h1>503</h1>', { status: 503, headers: { 'content-type': 'text/html' } })],
      ['no type, empty', () => new Response(null, { status: 503 })],
      ['json without a code', () => json(503, { state: 'waking' })],
      ['json with a numeric code', () => json(503, { code: 5 })],
      ['json with a null code', () => json(503, { code: null })],
      ['json that is not an object', () => json(503, 'waking')],
      ['broken json', () => new Response('{"code":', { status: 503, headers: { 'content-type': 'application/json' } })],
      ['a code that hides in a non-JSON type', () => new Response('{"code":"server_busy"}', { status: 503, headers: { 'content-type': 'text/plain' } })],
    ];
    for (const [label, make] of shapes) {
      jump(40_000);
      answer(make);
      const before = wakesNow();
      const r = await state();
      expect([r.status, r.json.code], label).toEqual([503, 'waking']);
      await untilWakes(before + 1);
    }
  });

  it('the Retry-After the cloud gave is kept only when it is a whole number of seconds from 1 to 600; otherwise 15', async () => {
    const cases: Array<[string | null, string]> = [['60', '60'], ['1', '1'], ['600', '600'], ['601', '15'], ['700', '15'], ['0', '15'], ['abc', '15'], ['10.5', '15'], ['-3', '15'], [null, '15']];
    for (const [given, want] of cases) {
      jump(40_000);
      answer(() => new Response(null, { status: 503, headers: given === null ? {} : { 'retry-after': given } }));
      const r = await state();
      expect([r.status, r.headers['retry-after']], String(given)).toEqual([503, want]);
    }
    await settle();
  });

  it('a 503 that carries the import\'s own code is passed back as it is and wakes nothing', async () => {
    jump(40_000);
    const before = wakesNow();
    for (const code of ['server_busy', 'pdf_unavailable', 'feature_off', 'not_configured']) {
      answer(() => json(503, { code, errors: ['x'] }, { 'retry-after': '5' }));
      const r = await state();
      expect([r.status, r.json.code, r.headers['retry-after']], code).toEqual([503, code, '5']);
    }
    await settle();
    expect(wakesNow()).toBe(before);
  });
});

describe('4. a cloud that refuses the box itself', () => {
  // DEFECT (src/kuliahImport/boxRelay.ts, the status is passed back unchanged): when the cloud no longer accepts the
  // box's site key (revoked, unlinked) the relay door answers 401, and the box hands that 401 to the app. The app reads a
  // 401 of the import as "the person's session ended" (surau-app kuliah_import/repository.dart:194, session_expired), so
  // the person is asked to unlock again and nothing helps. The person's own session is fine; the box's link is not.
  it('a cloud that no longer knows the box (revoked site) is not shown to the app as the person\'s session ending (401)', async () => {
    w.cloudDb.prepare("UPDATE sites SET revoked_at = '2026-11-26T00:00:00.000Z' WHERE box_id = ?").run(w.boxId);
    try {
      const r = await state();
      expect(r.status).not.toBe(401);
    } finally {
      w.cloudDb.prepare('UPDATE sites SET revoked_at = NULL WHERE box_id = ?').run(w.boxId);
    }
  });

  it('the same revoked site: the box passes a refusal and the import writes nothing on either side', async () => {
    w.cloudDb.prepare("UPDATE sites SET revoked_at = '2026-11-26T00:00:00.000Z' WHERE box_id = ?").run(w.boxId);
    try {
      const r = await state();
      expect(r.status).toBeGreaterThanOrEqual(400);
      const up = await w.uploadBox(w.admin, Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]));
      expect(up.status).toBeGreaterThanOrEqual(400);
    } finally {
      w.cloudDb.prepare('UPDATE sites SET revoked_at = NULL WHERE box_id = ?').run(w.boxId);
    }
    expect(Number(w.cloudDb.prepare('SELECT COUNT(*) AS n FROM kuliah_import_jobs').get()!.n)).toBe(0);
    expect((await state()).status).toBe(200);
  });
});
