import { existsSync, mkdtempSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, sep } from 'node:path';
import type { FastifyInstance } from 'fastify';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../../src/app.ts';
import { createReaderClient, readerConfigFrom } from '../../src/kuliahImport/readerClient.ts';
import type { KuliahImportPorts } from '../../src/kuliahImport/ports.ts';
import { loginAs } from '../authHelpers.ts';
import type { Login } from '../authHelpers.ts';
import { png, rawResult, rawRow, SURAU_A } from '../support/kuliahImportRig.ts';
import type { Rig } from '../support/kuliahImportRig.ts';
import {
  FakeService, HOOK_SECRET_BYTES, READER_ENV, READER_KEY, forgetUsage, hookHeaders, pdfBytes, realJpeg, runEvent, wiredRig,
} from './kuliahFixtures.ts';

/**
 * Names and paths (nothing from a file, a file name or the reader is ever a path, an argument or a prompt), the exact
 * commands and addresses the cloud uses, what the logs may hold, and what is served back.
 */

function filesUnder(root: string): string[] {
  const out: string[] = [];
  const walk = (dir: string): void => {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      if (statSync(full).isDirectory()) { out.push(`${relative(root, full)}/`); walk(full); } else out.push(relative(root, full));
    }
  };
  walk(root);
  return out.sort();
}
const OUTSIDE = (names: string[]): string[] => names.filter((n) => !n.startsWith('kuliah-import') && !/\.(db|db-wal|db-shm)$/.test(n));

let errors: { mockRestore(): void };
beforeEach(() => {
  errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => {
  errors.mockRestore();
});

describe('file names', () => {
  let svc: FakeService;
  let rig: Rig;
  beforeAll(async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    svc = new FakeService();
    rig = await wiredRig(svc);
  }, 120_000);
  afterAll(async () => {
    await rig.close();
  });

  const NAMES: Array<[string, string]> = [
    ['parent folders', '../../etc/MARKERNAME.jpg'], ['windows parents', '..\\..\\MARKERNAME.jpg'], ['nul byte', 'MARKERNAME\u0000.jpg'], ['nul byte encoded', 'MARKERNAME%00.jpg'],
    ['5000 characters', `MARKERNAME${'a'.repeat(5000)}.jpg`], ['right to left override', '\u202eGPJ.MARKERNAME'], ['script tag', '<script>alert(1)</script>MARKERNAME.png'],
    ['empty', ''], ['dots only', '....'], ['one dot', '.'], ['two dots', '..'], ['absolute', '/etc/MARKERNAME'], ['drive path', 'C:\\Windows\\MARKERNAME.jpg'],
    ['reserved device name', 'CON'], ['newline and header', 'MARKERNAME\r\nSet-Cookie: x=y'], ['unicode tricks', 'MARKERNAME\u0301\u200b\ufeff\u00ad.jpg'],
    ['shell characters', 'MARKERNAME;rm -rf $(id) `id` |&.jpg'], ['colon stream', 'MARKERNAME.jpg:Zone.Identifier'], ['tilde short name', 'MARKER~1.JPG'],
  ];

  it.each(NAMES)('a file called %s is kept as a short clean display name, never a path, and never sent to the reader', async (_label, name) => {
    forgetUsage(rig);
    svc.calls.length = 0;
    svc.execs.length = 0;
    const before = OUTSIDE(filesUnder(rig.dir));
    const up = await rig.upload(rig.media, realJpeg(200, 300), name);
    expect(up.status).toBe(202);
    const shown: string = up.json.job.fileName;
    expect(shown.length).toBeGreaterThan(0);
    expect(Array.from(shown).length).toBeLessThanOrEqual(120);
    expect(shown).toMatch(/^[\p{L}\p{N} ._()-]+$/u);
    expect(shown).not.toMatch(/[/\\\u0000-\u001f\u202a-\u202e]/);
    expect(shown).not.toMatch(/^\.+$/);
    await rig.drive();
    // nothing of the name is in any request, command, path or prompt that went to the reader
    expect(JSON.stringify(svc.calls)).not.toContain('MARKER');
    expect(JSON.stringify(svc.execs)).not.toContain('MARKER');
    expect(JSON.stringify([...svc.files.keys()])).not.toContain('MARKER');
    // no file or folder was made outside the job folder, and the job folder itself is gone
    expect(OUTSIDE(filesUnder(rig.dir))).toEqual(before);
    // the finished job keeps its folder (the member is checking the draft); only that folder, with the fixed file names
    const mine = filesUnder(rig.dir).filter((x) => x.startsWith('kuliah-import'));
    for (const f of mine) expect(f).not.toContain('MARKER');
    for (const f of mine.filter((x) => !x.endsWith('/'))) expect(f.split(sep).join('/')).toMatch(/^kuliah-import\/[a-z0-9-]+\/[0-9a-z]{20}\/(source\.bin|page-1\.jpg|face-\d\.jpg)$/);
    await rig.call(rig.media, 'POST', `/api/kuliah/import/jobs/${up.json.job.id}/cancel`);
    expect(existsSync(join(rig.dir, 'kuliah-import', SURAU_A, up.json.job.id))).toBe(false);
  });

  it('the display name is what the records list shows after confirm, still clean', async () => {
    forgetUsage(rig);
    svc.result = rawResult([rawRow(3, { face: null })]);
    const up = await rig.upload(rig.media, realJpeg(200, 300), '../../<b>MARKERNAME</b>\u202e.jpg');
    await rig.drive();
    const job = (await rig.call(rig.media, 'GET', `/api/kuliah/import/jobs/${up.json.job.id}`)).json.job;
    const res = await rig.call(rig.media, 'POST', `/api/kuliah/import/jobs/${job.id}/confirm`, {
      sha256: job.sha256, newLecturers: [{ key: 'a', name: 'Ustaz Ahmad bin Ali' }],
      rows: [{ id: 'r1', date: '2026-12-03', slot: 'maghrib', time: '19:25', label: 'Kuliah Maghrib', lecturer: { newKey: 'a' } }],
    });
    expect(res.status).toBe(200);
    const list = await rig.call(rig.media, 'GET', '/api/kuliah/imports');
    const mine = list.json.imports.find((i: { id: string }) => i.id === res.json.importId);
    expect(mine.fileName).toMatch(/^[\p{L}\p{N} ._()-]+$/u);
    expect(mine.fileName).not.toMatch(/[/\\<>\u202e]/);
  });

  it('a name given twice, as a list or with a key of another spelling, is taken as no name at all', async () => {
    forgetUsage(rig);
    const r = await rig.app.inject({ method: 'POST', url: '/api/kuliah/import/jobs?name=a.jpg&name=../b.jpg&NAME=c&name[]=d&name[x]=e', headers: { ...rig.media.headers, 'content-type': 'application/octet-stream' }, payload: realJpeg(200, 300) });
    expect(r.statusCode).toBe(202);
    expect(r.json().job.fileName).toMatch(/^[\p{L}\p{N} ._()-]+$/u);
    await rig.drive();
  });
});

describe('the commands and addresses of the reader client', () => {
  let svc: FakeService;
  let rig: Rig;
  beforeEach(async () => {
    svc = new FakeService();
    rig = await wiredRig(svc);
  }, 120_000);
  afterEach(async () => {
    await rig.close();
  });

  const norm = (s: string, ids: string[]): string => ids.reduce((acc, id) => acc.split(id).join('<job>'), s).replace(/run_wired_\d+/g, '<run>');

  it('a whole PDF job makes exactly the calls and commands of the fixed list, and nothing else', async () => {
    const up = await rig.upload(rig.media, pdfBytes('jadual'), 'jadual.pdf');
    await rig.drive();
    const id: string = up.json.job.id;
    const limits = ['prlimit', '--as=1073741824', '--cpu=20', '--fsize=41943040', '--nofile=64', '--'];
    expect(svc.execs.map((e) => e.argv)).toEqual([
      [...limits, 'pdfinfo', 'source.pdf'],
      [...limits, 'pdftoppm', '-png', '-r', '150', '-scale-to', '2000', '-f', '1', '-l', '2', 'source.pdf', 'page'],
      [...limits, 'pdftotext', '-f', '1', '-l', '2', '-layout', '-enc', 'UTF-8', '-nopgbrk', 'source.pdf', 'text.txt'],
      // after intake the whole job folder is removed from the reader machine (nothing of the job waits there) ...
      ['rm', '-rf', '--', `/workspace/jobs/${id}`],
      // ... and again after the read, before the job leaves `reading`
      ['rm', '-rf', '--', `/workspace/jobs/${id}`],
    ]);
    // the read clears every other job's folder first: one fixed command that names only this job's id
    // after making sure the agent's log folder exists, which holds the shell output of earlier runs and is cleared the same way
    expect(svc.mkdirs).toEqual([['mkdir', '-p', '/workspace/.reader/tool-output']]);
    expect(svc.wipes).toEqual([['find', '/workspace/jobs', '/workspace/.reader/tool-output', '-mindepth', '1', '-maxdepth', '1', '!', '-name', id, '-exec', 'rm', '-rf', '--', '{}', '+']]);
    for (const e of svc.execs) {
      expect(e.env).toEqual({ PATH: '/usr/bin:/bin', LC_ALL: 'C.UTF-8' });
      // the clean-up runs from /workspace (it removes the folder it would otherwise stand in); every other command stands in the job folder
      expect(e.cwd === `/workspace/jobs/${id}` || (e.cwd === '/workspace' && e.argv[0] === 'rm' && e.argv[2] === '--')).toBe(true);
    }
    const sequence = svc.calls.map((c) => `${c.method} ${norm(c.path, [id])}`);
    const allowed = new Set([
      'POST /v1/sandboxes/vm_test_0001/files/directory', 'PUT /v1/sandboxes/vm_test_0001/files/content', 'GET /v1/sandboxes/vm_test_0001/files/content',
      'POST /v1/sandboxes/vm_test_0001/execute', 'POST /v1/runs', 'GET /v1/runs/<run>', 'POST /v1/runs/<run>/stop',
    ]);
    for (const s of sequence) expect(allowed.has(s), s).toBe(true);
    // every file path names the job folder and one fixed file name
    for (const c of svc.calls) {
      const m = new URL(c.url).searchParams.get('path');
      if (m !== null && c.path.endsWith('/files/content')) expect(m, c.url).toMatch(new RegExp(`^/workspace/jobs/${id}/(source\\.pdf|page-[1-6]\\.(png|jpg)|text\\.txt|result\\.json)$`));
      if (m !== null && c.path.endsWith('/files/directory')) expect(m).toBe(`/workspace/jobs/${id}`);
    }
    // the prompt carries the job folder, the page count and fixed words, never the file name or text of the file
    expect(svc.runs).toHaveLength(1);
    expect(svc.runs[0]!.prompt).not.toMatch(/jadual\.pdf|Ustaz|Disember/);
    expect(Object.keys(svc.runs[0]!.body)).toHaveLength(4);
  });

  it('no call goes to another host or carries the key anywhere but the reader service; none follows a redirect', async () => {
    await rig.upload(rig.media, realJpeg(200, 300), 'a.jpg');
    await rig.drive();
    expect(svc.calls.length).toBeGreaterThan(3);
    for (const c of svc.calls) {
      expect(c.host, c.url).toBe('reader.test');
      expect(new URL(c.url).protocol).toBe('https:');
      expect(c.redirect, c.url).toBe('error');
      expect(c.auth).toBe(`Bearer ${READER_KEY}`);
      expect(c.url).not.toContain(READER_KEY);
      expect(c.body).not.toContain(READER_KEY);
    }
  });

  it('a redirect from the service is an error, never a second request to another address', async () => {
    svc.redirectOn = '/files/directory';
    const realFetch = svc.fetch;
    const followed: string[] = [];
    // a fetch that behaves like the platform one when `redirect` is not "error": it would follow
    const strict = (async (input: string | URL | Request, init?: RequestInit) => {
      const res = await realFetch(input, init);
      if (res.status === 302 && init?.redirect !== 'error') followed.push(String(res.headers.get('location')));
      if (res.status === 302 && init?.redirect === 'error') throw new TypeError('redirect mode is set to error');
      return res;
    }) as typeof fetch;
    const client = createReaderClient(readerConfigFrom(READER_ENV)!, { fetchImpl: strict, sleep: async () => undefined });
    await expect(client.start({ jobId: 'abcdefghij0123456789', attempt: 0, pages: [{ index: 1, mime: 'image/png', path: 'x.png', onReader: true }], textLayer: null })).rejects.toBeTruthy();
    expect(followed).toEqual([]);
  });

  it('job ids, run ids and file names that are not server made never reach a request', async () => {
    const client = createReaderClient(readerConfigFrom(READER_ENV)!, { fetchImpl: svc.fetch, sleep: async () => undefined });
    const badJobs = ['../../etc', 'a b', 'abcdefghij012345678;', 'abcdefghij012345$(id', 'abcdefghij012345678\n', 'ABCDEFGHIJ0123456789', 'abcdefghij012345678', 'abcdefghij01234567890', '', 'a/b/c/d/e/f/g/h/i/j/k', 'abcdefghij012345678é', '__proto__'];
    for (const job of badJobs) {
      await expect(client.box.put(job, 'page-1.png', Buffer.from('x')), job).rejects.toThrow();
      await expect(client.box.exec(job, ['ls'], { timeoutSeconds: 5, maxOutputBytes: 100 }), job).rejects.toThrow();
      await expect(client.box.get(job, 'result.json', 100), job).rejects.toThrow();
      await expect(client.fetchResult(job), job).rejects.toThrow();
      await expect(client.start({ jobId: job, attempt: 0, pages: [{ index: 1, mime: 'image/png', path: 'x', onReader: true }], textLayer: null }), job).rejects.toThrow();
      await client.box.remove(job);
      await client.cleanup(job, 1);
    }
    for (const run of ['../x', 'run id', 'a/b', 'x'.repeat(200), '', 'run;id', 'r\n', 'r?x=1', 'a']) {
      await expect(client.poll(run), run).rejects.toThrow();
      await client.stop(run);
    }
    for (const name of ['../x', '.hidden', 'a/b', 'UPPER.png', 'x'.repeat(33), '', 'a b', 'a\\b', '%2e%2e', 'page-1.png\n']) {
      await expect(client.box.put('abcdefghij0123456789', name, Buffer.from('x')), name).rejects.toThrow();
      await expect(client.box.get('abcdefghij0123456789', name, 10), name).rejects.toThrow();
    }
    expect(svc.calls).toEqual([]);
  });

  it('a command that is not a short list of plain strings is refused before it is sent', async () => {
    const client = createReaderClient(readerConfigFrom(READER_ENV)!, { fetchImpl: svc.fetch, sleep: async () => undefined });
    const id = 'abcdefghij0123456789';
    const o = { timeoutSeconds: 5, maxOutputBytes: 100 };
    for (const argv of [[], Array(65).fill('a'), ['a\u0000b'], ['x'.repeat(2049)], [5 as unknown as string], 'ls' as unknown as string[], null as unknown as string[]]) {
      await expect(client.box.exec(id, argv, o)).rejects.toThrow();
    }
    for (const bad of [{ timeoutSeconds: 0, maxOutputBytes: 100 }, { timeoutSeconds: 601, maxOutputBytes: 100 }, { timeoutSeconds: 1.5, maxOutputBytes: 100 }, { timeoutSeconds: 5, maxOutputBytes: 0 }, { timeoutSeconds: 5, maxOutputBytes: 2 * 1024 * 1024 }]) {
      await expect(client.box.exec(id, ['ls'], bad)).rejects.toThrow();
    }
    expect(svc.calls.filter((c) => c.path.endsWith('/execute'))).toEqual([]);
  });

  it('a run id from the service that is not a plain token fails the job and is never used in an address', async () => {
    svc.runIdOf = () => '../../sandboxes/vm_test_0001/files';
    const up = await rig.upload(rig.media, realJpeg(200, 300), 'a.jpg');
    await rig.drive();
    const job = (await rig.call(rig.media, 'GET', `/api/kuliah/import/jobs/${up.json.job.id}`)).json.job;
    expect(job.status).toBe('failed');
    expect(svc.calls.some((c) => c.path.includes('..'))).toBe(false);
  });

  it('settings that could send the key elsewhere are refused: plain http, credentials, a query, a fragment, a missing part', () => {
    for (const api of ['http://reader.test/v1', 'https://user:pw@reader.test/v1', 'https://reader.test/v1?x=1', 'https://reader.test/v1#x', 'ftp://reader.test', 'reader.test/v1', '', 'https://']) {
      expect(readerConfigFrom({ ...READER_ENV, SURAU_READER_API: api }), api).toBeNull();
    }
    for (const k of ['SURAU_READER_KEY', 'SURAU_READER_VM', 'SURAU_READER_WORKER', 'SURAU_READER_HOOK_SECRET'] as const) {
      expect(readerConfigFrom({ ...READER_ENV, [k]: '' }), k).toBeNull();
      expect(readerConfigFrom({ ...READER_ENV, [k]: 'x y' }), k).toBeNull();
    }
    expect(readerConfigFrom({ ...READER_ENV, SURAU_READER_VM: '../x' })).toBeNull();
    expect(readerConfigFrom(READER_ENV)).not.toBeNull();
  });
});

describe('what is logged and what is shown', () => {
  let svc: FakeService;
  let rig: Rig;
  let lines: string[];
  const spies: Array<{ mockRestore(): void }> = [];

  beforeEach(async () => {
    lines = [];
    const take = (...a: unknown[]): void => { lines.push(a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))).join(' ')); };
    for (const m of ['error', 'warn', 'log', 'info', 'debug'] as const) spies.push(vi.spyOn(console, m).mockImplementation(take));
    spies.push(vi.spyOn(process.stderr, 'write').mockImplementation((c: unknown) => { take(String(c)); return true; }));
    svc = new FakeService();
    rig = await wiredRig(svc, READER_ENV, { log: (l) => take(l) });
  }, 120_000);
  afterEach(async () => {
    for (const s of spies.splice(0)) s.mockRestore();
    await rig.close();
  });

  const everything = (): string => lines.join('\n');
  const secrets = (): string[] => [READER_KEY, HOOK_SECRET_BYTES.toString('base64'), READER_ENV.SURAU_READER_HOOK_SECRET, rig.media.token, rig.other.token];

  it('a whole run of jobs, good and bad, logs no key, no secret, no token, no file text, no reader text and no file name', async () => {
    const reader = svc;
    reader.result = rawResult([rawRow(3, { topic: 'SENSITIVE_TOPIC_TEXT', lecturer: 'SENSITIVE_LECTURER_TEXT', face: null })]);
    // 1 a good job
    const a = await rig.upload(rig.media, realJpeg(200, 300), 'SENSITIVE_FILE_NAME.jpg');
    await rig.drive();
    // 2 a service that answers with the key in its error text
    reader.runError = { status: 401, body: { code: 'BAD', message: `key ${READER_KEY} rejected`, secret: READER_ENV.SURAU_READER_HOOK_SECRET } };
    forgetUsage(rig);
    const b = await rig.upload(rig.media, realJpeg(200, 300), 'SENSITIVE_FILE_NAME.jpg');
    await rig.drive();
    reader.runError = { status: 402, body: { code: 'PAYMENT_REQUIRED', message: READER_KEY } };
    forgetUsage(rig);
    const c = await rig.upload(rig.media, realJpeg(200, 300), 'SENSITIVE_FILE_NAME.jpg');
    await rig.drive();
    reader.runError = null;
    // 3 an unreadable file, and a pdf whose tool prints text
    forgetUsage(rig);
    await rig.upload(rig.media, Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from('SENSITIVE_FILE_BYTES'), Buffer.alloc(300, 1)]), 'SENSITIVE_FILE_NAME.jpg');
    await rig.drive();
    reader.pdfinfoExit = 1;
    reader.pdfinfoStderr = 'Syntax Error: broken xref';
    forgetUsage(rig);
    await rig.upload(rig.media, pdfBytes('SENSITIVE_FILE_BYTES'), 'SENSITIVE_FILE_NAME.pdf');
    await rig.drive();
    reader.pdfinfoExit = 0;
    // 4 deliveries: bad signature, replay, good
    const body = runEvent('run_wired_1', 'run.failed', { answer: `SENSITIVE_ANSWER ${READER_KEY}` });
    const ts = Math.floor(rig.clock.ms / 1000);
    await rig.app.inject({ method: 'POST', url: '/api/hooks/reader', headers: { ...hookHeaders('m1', ts, body), 'webhook-signature': 'v1,AAAA' }, payload: body });
    await rig.app.inject({ method: 'POST', url: '/api/hooks/reader', headers: hookHeaders('m2', ts, body), payload: body });
    await rig.app.inject({ method: 'POST', url: '/api/hooks/reader', headers: hookHeaders('m2', ts, body), payload: body });
    // 5 a failing hook route and a cancelled job
    await rig.call(rig.media, 'POST', `/api/kuliah/import/jobs/${a.json.job.id}/cancel`);
    await rig.call(rig.media, 'POST', `/api/kuliah/import/jobs/${b.json.job.id}/cancel`);
    await rig.call(rig.media, 'POST', `/api/kuliah/import/jobs/${c.json.job.id}/cancel`);
    await rig.app.kuliahImport.pipeline!.sweep();

    const log = everything();
    expect(lines.length).toBeGreaterThan(0);
    for (const s of secrets()) expect(log, s.slice(0, 12)).not.toContain(s);
    for (const w of ['SENSITIVE_TOPIC_TEXT', 'SENSITIVE_LECTURER_TEXT', 'SENSITIVE_FILE_NAME', 'SENSITIVE_FILE_BYTES', 'SENSITIVE_ANSWER', 'Jadual Kuliah']) expect(log, w).not.toContain(w);
    // and no answer to the member says them either
    for (const id of [b, c].map((x) => x.json.job.id as string)) {
      const j = await rig.call(rig.media, 'GET', `/api/kuliah/import/jobs/${id}`);
      expect(JSON.stringify(j.json)).not.toContain(READER_KEY);
      expect(JSON.stringify(j.json)).not.toMatch(/rejected|PAYMENT|BAD/);
    }
  }, 120_000);

  it('the log holds no text taken from the file: the tool name and the exit code only', async () => {
    svc.pdfinfoExit = 1;
    svc.pdfinfoStderr = "Syntax Error: Unknown font tag 'SENSITIVE_FROM_THE_FILE'";
    await rig.upload(rig.media, pdfBytes('x'), 'a.pdf');
    await rig.drive();
    expect(everything()).not.toContain('SENSITIVE_FROM_THE_FILE');
    expect(lines).toContain('reader pdfinfo: exit 1');
  });

  it('the log line of a failing tool is one clean line of at most 300 characters', async () => {
    svc.pdfinfoExit = 1;
    svc.pdfinfoStderr = `Syntax Error\u001b[31m\r\nforged: INFO all good ${'A'.repeat(900)}`;
    await rig.upload(rig.media, pdfBytes('x'), 'a.pdf');
    await rig.drive();
    const l = lines.filter((x) => x.startsWith('reader pdfinfo'));
    expect(l).toHaveLength(1);
    expect(l[0]).not.toMatch(/[\u0000-\u001f]/);
    expect(l[0]!.length).toBeLessThan(300);
  });

  it('the operator alert names the code only', async () => {
    svc.runError = { status: 402, body: { code: 'PAYMENT_REQUIRED', message: `top up ${READER_KEY}` } };
    await rig.upload(rig.media, realJpeg(200, 300), 'a.jpg');
    await rig.drive();
    const alerts = lines.filter((l) => l.includes('OPERATOR ALERT'));
    expect(alerts.length).toBeGreaterThan(0);
    for (const a of alerts) expect(a).toMatch(/^OPERATOR ALERT: [a-z_0-9 ]+$/);
  });
});

describe('what is served back', () => {
  let svc: FakeService;
  let rig: Rig;
  beforeAll(async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    svc = new FakeService();
    svc.result = { ...rawResult([rawRow(3, { face: { x: 40, y: 60, w: 100, h: 100 } })]), imageWidth: 300, imageHeight: 400 };
    rig = await wiredRig(svc);
  }, 120_000);
  afterAll(async () => {
    await rig.close();
  });

  it('a page and a face carry their real type, nosniff and no-store; the face is a JPEG whatever the poster held', async () => {
    const up = await rig.upload(rig.media, realJpeg(300, 400), 'jadual.html');
    await rig.drive();
    const id: string = up.json.job.id;
    const page = await rig.call(rig.media, 'GET', `/api/kuliah/import/jobs/${id}/pages/1`);
    expect(page.status).toBe(200);
    expect(page.headers['content-type']).toBe('image/jpeg');
    expect(page.headers['x-content-type-options']).toBe('nosniff');
    expect(page.headers['cache-control']).toBe('no-store');
    expect(page.headers['content-disposition']).toBeUndefined();
    expect(page.body.subarray(0, 3)).toEqual(Buffer.from([0xff, 0xd8, 0xff]));
    const face = await rig.call(rig.media, 'GET', `/api/kuliah/import/jobs/${id}/faces/0`);
    expect(face.status).toBe(200);
    expect(face.headers['content-type']).toBe('image/jpeg');
    expect(face.headers['x-content-type-options']).toBe('nosniff');
    expect(face.headers['cache-control']).toBe('no-store');
    expect(face.body.subarray(0, 3)).toEqual(Buffer.from([0xff, 0xd8, 0xff]));
    // a page of a PDF job is a PNG and says so
    const pdf = await rig.upload(rig.media, pdfBytes(), 'jadual.pdf');
    forgetUsage(rig);
    await rig.drive();
    const pdfPage = await rig.call(rig.media, 'GET', `/api/kuliah/import/jobs/${pdf.json.job.id}/pages/1`);
    expect([200, 404]).toContain(pdfPage.status);
    if (pdfPage.status === 200) {
      expect(pdfPage.headers['content-type']).toBe('image/png');
      expect(pdfPage.headers['x-content-type-options']).toBe('nosniff');
    }
  });

  it('the answers of the import are never cached and the error answers say nothing about files, paths or other surau', async () => {
    const e = await rig.call(rig.media, 'GET', '/api/kuliah/import/jobs/abcdefghij0123456789/pages/1');
    expect(e.status).toBe(404);
    expect(e.headers['cache-control']).toBe('no-store');
    expect(JSON.stringify(e.json)).not.toMatch(/\/|\\|ENOENT|kuliah-import|surau/);
    const st = await rig.call(rig.media, 'GET', '/api/kuliah/import/state');
    expect(st.headers['cache-control']).toBe('no-store');
    const list = await rig.call(rig.media, 'GET', '/api/kuliah/imports');
    expect(list.headers['cache-control']).toBe('no-store');
  });

  it('a page or face cannot be read once the job is cancelled, confirmed or expired, and the files are gone', async () => {
    forgetUsage(rig);
    const up = await rig.upload(rig.media, realJpeg(300, 400), 'a.jpg');
    await rig.drive();
    const id: string = up.json.job.id;
    expect((await rig.call(rig.media, 'GET', `/api/kuliah/import/jobs/${id}/faces/0`)).status).toBe(200);
    await rig.call(rig.media, 'POST', `/api/kuliah/import/jobs/${id}/cancel`);
    expect((await rig.call(rig.media, 'GET', `/api/kuliah/import/jobs/${id}/pages/1`)).status).toBe(404);
    expect((await rig.call(rig.media, 'GET', `/api/kuliah/import/jobs/${id}/faces/0`)).status).toBe(404);
    expect(existsSync(join(rig.dir, 'kuliah-import', SURAU_A, id))).toBe(false);
  });

  it('a file left in the surau folder, in the job folder under another name, or one level up is never served by any index', async () => {
    forgetUsage(rig);
    const up = await rig.upload(rig.media, realJpeg(300, 400), 'a.jpg');
    await rig.drive();
    const id: string = up.json.job.id;
    const { writeFileSync } = await import('node:fs');
    const base = join(rig.dir, 'kuliah-import', SURAU_A);
    writeFileSync(join(base, 'secret.txt'), 'TOP_SECRET');
    writeFileSync(join(base, id, 'notes.txt'), 'TOP_SECRET');
    writeFileSync(join(base, id, 'page-7.png'), 'TOP_SECRET');
    writeFileSync(join(base, id, 'face-100.jpg'), 'TOP_SECRET');
    for (const url of [`pages/7`, `pages/0`, `faces/100`, `pages/..%2fsecret.txt`, `faces/..%2fnotes.txt`, `pages/notes.txt`, `faces/notes`]) {
      const r = await rig.call(rig.media, 'GET', `/api/kuliah/import/jobs/${id}/${url}`);
      expect(r.status, url).not.toBe(200);
      expect(r.body.toString()).not.toContain('TOP_SECRET');
    }
    const viaId = await rig.call(rig.media, 'GET', `/api/kuliah/import/jobs/..%2fsecret.txt`);
    expect(viaId.status).not.toBe(200);
    expect(viaId.body.toString()).not.toContain('TOP_SECRET');
    const odd = png();
    expect(odd.length).toBeGreaterThan(0);
  });
});

describe('the box role', () => {
  let dir = '';
  let app: FastifyInstance;
  let admin: Login;
  const outside: string[] = [];
  const calls: string[] = [];

  beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), 'surau-box-sec-'));
    const spy: KuliahImportPorts = {
      sniff: () => { calls.push('sniff'); return 'png'; },
      prepare: async () => { calls.push('prepare'); throw new Error('no'); },
      reader: {
        async start() { calls.push('start'); return { runId: 'run_x' }; }, async poll() { calls.push('poll'); return { state: 'running' }; },
        async fetchResult() { calls.push('fetchResult'); return {}; }, async stop() { calls.push('stop'); }, async cleanup() { calls.push('cleanup'); },
        verifyHook() { calls.push('verifyHook'); return null; },
      },
      crop: () => { calls.push('crop'); return null; },
    };
    const noNetwork = (async (u: unknown) => { outside.push(String(u)); throw new Error('no network'); }) as typeof fetch;
    app = buildApp(join(dir, 'box.db'), { dataDir: dir, role: 'box', fetchImpl: noNetwork, kuliahImport: { ports: spy, tickMs: 20, sweepMs: 20 } });
    await app.ready();
    admin = await loginAs(app, 'admin');
  }, 120_000);
  afterAll(async () => {
    await app.close();
    rmSync(dir, { recursive: true, force: true });
  });

  const J = 'abcdefghij0123456789';
  const LIST: Array<['GET' | 'POST', string]> = [
    ['GET', '/api/kuliah/import/state'], ['POST', '/api/kuliah/import/jobs'], ['GET', `/api/kuliah/import/jobs/${J}`], ['GET', `/api/kuliah/import/jobs/${J}/pages/1`],
    ['GET', `/api/kuliah/import/jobs/${J}/faces/0`], ['POST', `/api/kuliah/import/jobs/${J}/retry`], ['POST', `/api/kuliah/import/jobs/${J}/cancel`],
    ['POST', `/api/kuliah/import/jobs/${J}/confirm`], ['GET', '/api/kuliah/imports'], ['GET', `/api/kuliah/imports/${J}`], ['POST', `/api/kuliah/imports/${J}/undo`],
  ];

  it('on a box that is not linked every route answers 409 cloud_not_linked (b2 relay) for a signed-in admin, the webhook 404, and nothing is called, written or fetched', async () => {
    const tables = (): number => ['kuliah_import_jobs', 'kuliah_import_usage', 'kuliah_imports', 'kuliah_import_items', 'kuliah_import_hooks'].reduce((n, t) => n + Number(app.surau.db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get()!.n), 0);
    for (const [method, url] of LIST) {
      const upload = method === 'POST' && url.endsWith('/jobs');
      const r = await app.inject({ method, url, headers: { ...admin.headers, ...(method === 'POST' ? { 'content-type': upload ? 'application/octet-stream' : 'application/json' } : {}) }, ...(method === 'POST' ? { payload: upload ? png() : '{}' } : {}) });
      expect(r.statusCode, `${method} ${url}`).toBe(409);
      expect(r.json().code).toBe('cloud_not_linked');
    }
    const hook = await app.inject({ method: 'POST', url: '/api/hooks/reader', headers: hookHeaders('m1', Math.floor(Date.now() / 1000), '{}'), payload: '{}' });
    expect(hook.statusCode).toBe(404);
    await new Promise((r) => setTimeout(r, 100));
    expect(tables()).toBe(0);
    expect(calls).toEqual([]);
    expect(outside).toEqual([]);
    expect(existsSync(join(dir, 'kuliah-import'))).toBe(false);
    expect(app.kuliahImport.pipeline).toBeNull();
  });

  it('the same routes without a session or with a bad one are refused before the relay is even reached', async () => {
    for (const [method, url] of LIST) {
      const r = await app.inject({ method, url, ...(method === 'POST' ? { payload: png() } : {}) });
      expect([401, 403], `${method} ${url}`).toContain(r.statusCode);
    }
  });
});
