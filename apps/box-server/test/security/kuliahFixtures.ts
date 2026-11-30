import { createHmac } from 'node:crypto';
import { deflateSync } from 'node:zlib';
import jpegJs from 'jpeg-js';
import { kuliahImportPortsFrom } from '../../src/kuliahImport/index.ts';
import { buildRig, png, rawResult, rawRow, SURAU_A, SURAU_B } from '../support/kuliahImportRig.ts';
import type { Rig } from '../support/kuliahImportRig.ts';

/**
 * Every hostile file the security tests need, built in memory (no binary is committed), the fake reader service the
 * real parts talk to, and the helpers that sign a delivery of the reader's webhook. No network anywhere.
 */

// ---------------------------------------------------------------------------------------------------------------
// files

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 255]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

const PNG_SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** A PNG whose header says `width` x `height` (8 bit RGBA) and whose data is `idat` (already deflated). */
export function pngWithHeader(width: number, height: number, idat: Buffer): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([PNG_SIG, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
}

/** Header only: a PNG that claims a huge size and carries no usable data. */
export const pngClaiming = (width: number, height: number): Buffer => pngWithHeader(width, height, deflateSync(Buffer.alloc(16)));

/** A few hundred KB on the wire that inflate to `megabytes` MB (header claims a small picture). */
export function pngBomb(megabytes: number, claimW = 1000, claimH = 1000): Buffer {
  return pngWithHeader(claimW, claimH, deflateSync(Buffer.alloc(megabytes * 1024 * 1024)));
}

/** A real, decodable JPEG. */
export function realJpeg(width = 300, height = 400): Buffer {
  return Buffer.from(jpegJs.encode({ data: Buffer.alloc(width * height * 4, 255), width, height }, 90).data);
}

/** A JPEG whose first frame header says `width` x `height`; the data after it is padding. */
export function jpegClaiming(width: number, height: number, bytes = 2000): Buffer {
  const head = Buffer.from([
    0xff, 0xd8, 0xff, 0xc0, 0x00, 0x11, 0x08, height >> 8, height & 255, width >> 8, width & 255,
    0x03, 0x01, 0x22, 0x00, 0x02, 0x11, 0x01, 0x03, 0x11, 0x01, 0xff, 0xd9,
  ]);
  return Buffer.concat([head, Buffer.alloc(Math.max(0, bytes - head.length), 7)]);
}

export const pdfBytes = (extra = ''): Buffer => Buffer.from(`%PDF-1.4\n% jadual contoh\n${extra}`, 'latin1');

/** `%PDF-` first found at `offset` (the sniff looks in the first 1024 bytes only). */
export function pdfAt(offset: number): Buffer {
  return Buffer.concat([Buffer.alloc(offset, 0x20), Buffer.from('%PDF-1.4\n')]);
}

export const SVG_FILE = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><script>alert(1)</script></svg>');
export const HTML_FILE = Buffer.from('<!doctype html><html><body><script>alert(1)</script></body></html>');
/** The start of a ZIP (local file header). */
export const ZIP_FILE = Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.alloc(300, 1)]);

/** Starts as a JPEG and holds a PDF further on. */
export const JPEG_PDF_POLYGLOT = Buffer.concat([jpegClaiming(300, 400, 600), pdfBytes('1 0 obj << /OpenAction << /S /JavaScript >> >> endobj')]);

// ---------------------------------------------------------------------------------------------------------------
// the reader's webhook

export const HOOK_SECRET_BYTES = Buffer.from('s'.repeat(24));
export const READER_ENV = {
  SURAU_READER_API: 'https://reader.test/v1',
  SURAU_READER_KEY: 'k'.repeat(24),
  SURAU_READER_VM: 'vm_test_0001',
  SURAU_READER_WORKER: 'worker_test_01',
  SURAU_READER_HOOK_SECRET: `whsec_${HOOK_SECRET_BYTES.toString('base64')}`,
} as const;
export const READER_KEY = READER_ENV.SURAU_READER_KEY;

export function hookSignature(id: string, ts: number, body: string | Buffer, key: Buffer = HOOK_SECRET_BYTES): string {
  const payload = Buffer.concat([Buffer.from(`${id}.${ts}.`), Buffer.isBuffer(body) ? body : Buffer.from(body)]);
  return `v1,${createHmac('sha256', key).update(payload).digest('base64')}`;
}

export function hookHeaders(id: string, ts: number, body: string | Buffer, key: Buffer = HOOK_SECRET_BYTES): Record<string, string> {
  return { 'content-type': 'application/json', 'webhook-id': id, 'webhook-timestamp': String(ts), 'webhook-signature': hookSignature(id, ts, body, key) };
}

export const runEvent = (runId: string, type = 'run.completed', extra: Record<string, unknown> = {}): string => JSON.stringify({ type, data: { run_id: runId, ...extra } });

// ---------------------------------------------------------------------------------------------------------------
// a fake reader service

export interface ServiceCall { method: string; url: string; host: string; path: string; auth: string | null; redirect: unknown; body: string }

/** What the reader service answers, over a fake `fetch`. Every call is recorded. */
export class FakeService {
  files = new Map<string, Buffer>();
  calls: ServiceCall[] = [];
  /** Files the fake machine treats as symbolic links (the check refuses them). */
  links = new Set<string>();
  checks: string[][] = [];
  /** The clean-up before a read (`find /workspace/jobs ... ! -name <jobId> -exec rm -rf`), kept apart from `execs`. */
  wipes: string[][] = [];
  /** The `mkdir -p` of the agent's log folder that start() sends before the clean-up, kept apart from `execs`. */
  mkdirs: string[][] = [];
  /** Runs the service was told to stop: they poll as stopped. */
  stopped = new Set<string>();
  execs: Array<{ argv: string[]; cwd: string; env: unknown }> = [];
  runs: Array<{ jobId: string; prompt: string; body: Record<string, unknown> }> = [];
  statuses: string[] = ['completed'];
  pdfPages = 2;
  encrypted = false;
  pageSize = '595 x 842 pts (A4)';
  /** What pdftoppm leaves for page `n` (default: a real small PNG). */
  renderPage: (n: number) => Buffer = () => png(400, 600);
  pdfinfoExit = 0;
  pdfinfoStderr = '';
  execTimedOut = false;
  result: unknown = rawResult([rawRow(3)]);
  noResultFile = false;
  /** Raw bytes of result.json (wins over `result`). */
  resultBytes: Buffer | null = null;
  /** Answer for GET of a file (a redirect test). */
  redirectOn: string | null = null;
  /** The id the service gives a started run (default `run_wired_<n>`). */
  runIdOf: (n: number) => string = (n) => `run_wired_${n}`;
  /** Makes starting a run fail with this status and body. */
  runError: { status: number; body: unknown } | null = null;
  private polls = 0;
  readonly base = 'https://reader.test/v1';
  readonly vm = 'vm_test_0001';

  readonly fetch = (async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const u = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url);
    const method = (init?.method ?? 'GET').toUpperCase();
    const headers = new Headers(init?.headers);
    const bodyBuf = init?.body === undefined || init.body === null ? Buffer.alloc(0) : Buffer.from(init.body as Uint8Array | string);
    const path = u.pathname.replace(/^\/v1/, '');
    this.calls.push({
      method, url: u.href, host: u.host, path: u.pathname, auth: headers.get('authorization'), redirect: init?.redirect,
      body: bodyBuf.length < 4096 ? bodyBuf.toString('utf8') : `<${bodyBuf.length} bytes>`,
    });
    const q = u.searchParams;
    const json = (status: number, v: unknown): Response => new Response(JSON.stringify(v), { status, headers: { 'content-type': 'application/json' } });
    const vmPath = `/sandboxes/${this.vm}`;
    if (this.redirectOn !== null && path.includes(this.redirectOn)) {
      return new Response(null, { status: 302, headers: { location: 'https://evil.test/steal' } });
    }
    if (path === `${vmPath}/files/directory` && method === 'POST') return json(200, {});
    if (path === `${vmPath}/files/content` && method === 'PUT') {
      this.files.set(q.get('path')!, bodyBuf);
      return json(200, {});
    }
    if (path === `${vmPath}/files/content` && method === 'GET') {
      const p = q.get('path')!;
      const f = this.files.get(p);
      if (f === undefined) return json(404, { code: 'NOT_FOUND' });
      const off = Number(q.get('offset') ?? 0);
      return new Response(f.subarray(off, off + Number(q.get('maxBytes') ?? f.length)), { status: 200 });
    }
    if (path === `${vmPath}/execute` && method === 'POST') {
      const b = JSON.parse(bodyBuf.toString('utf8')) as { argv: string[]; cwd: string; env: unknown };
      if (b.argv[0] === 'test') {
        // the reader client checks that a file is a regular file, not a link, before it reads it
        this.checks.push(b.argv);
        const file = b.argv[2]!;
        return json(200, { result: { stdout: '', stderr: '', exitCode: this.files.has(file) && ![...this.links].some((l) => file.endsWith(l)) ? 0 : 1, timedOut: false } });
      }
      if (b.argv[0] === 'mkdir') {
        this.mkdirs.push(b.argv);
        return json(200, { result: { stdout: '', stderr: '', exitCode: 0, timedOut: false } });
      }
      if (b.argv[0] === 'find') {
        this.wipes.push(b.argv);
        const keep = b.argv[b.argv.indexOf('!') + 2]!;
        for (const k of [...this.files.keys()]) if (k.startsWith('/workspace/jobs/') && !k.startsWith(`/workspace/jobs/${keep}/`)) this.files.delete(k);
        return json(200, { result: { stdout: '', stderr: '', exitCode: 0, timedOut: false } });
      }
      this.execs.push({ argv: b.argv, cwd: b.cwd, env: b.env });
      const done = (stdout = '', exitCode = 0, stderr = ''): Response => json(200, { result: { stdout, stderr, exitCode, timedOut: this.execTimedOut } });
      if (b.argv[0] === 'prlimit') {
        const tool = b.argv[b.argv.indexOf('--') + 1];
        if (tool === 'pdfinfo') {
          if (this.pdfinfoExit !== 0) return done('', this.pdfinfoExit, this.pdfinfoStderr);
          return done(`Pages:           ${this.pdfPages}\nEncrypted:       ${this.encrypted ? 'yes' : 'no'}\nPage size:       ${this.pageSize}\n`);
        }
        if (tool === 'pdftoppm') {
          for (let n = 1; n <= this.pdfPages; n++) this.files.set(`${b.cwd}/page-${n}.png`, this.renderPage(n));
          return done();
        }
        if (tool === 'pdftotext') {
          this.files.set(`${b.cwd}/text.txt`, Buffer.from('Jadual kuliah Disember\nUstaz Ahmad bin Ali'));
          return done();
        }
      }
      if (b.argv[0] === 'rm' && b.argv.includes('-rf')) {
        const dir = b.argv[b.argv.length - 1]!;
        for (const k of [...this.files.keys()]) if (k.startsWith(`${dir}/`)) this.files.delete(k);
        return done();
      }
      if (b.argv[0] === 'rm' && b.argv.includes('source.pdf')) {
        this.files.delete(`${b.cwd}/source.pdf`);
        return done();
      }
      return json(400, { code: 'BAD_COMMAND' });
    }
    if (path === '/runs' && method === 'POST') {
      const body = JSON.parse(bodyBuf.toString('utf8')) as Record<string, unknown>;
      const jobId = /\/workspace\/jobs\/([0-9a-z]{20})/.exec(String(body.prompt))![1]!;
      if (this.runError !== null) return json(this.runError.status, this.runError.body);
      this.runs.push({ jobId, prompt: String(body.prompt), body });
      if (!this.noResultFile) this.files.set(`/workspace/jobs/${jobId}/result.json`, this.resultBytes ?? Buffer.from(JSON.stringify(this.result)));
      return json(202, { run: { id: this.runIdOf(this.runs.length) } });
    }
    const run = /^\/runs\/(run_wired_\d+)$/.exec(path);
    if (run !== null && method === 'GET') {
      const status = this.stopped.has(run[1]!) ? 'stopped' : this.statuses[Math.min(this.polls, this.statuses.length - 1)]!;
      this.polls += 1;
      return json(200, { run: { id: run[1], status } });
    }
    const stop = /^\/runs\/([^/]+)\/stop$/.exec(path);
    if (stop !== null && method === 'POST') {
      this.stopped.add(stop[1]!);
      return json(200, {});
    }
    return json(404, { code: 'NOT_FOUND' });
  }) as typeof fetch;
}

/** A rig over the REAL intake, reader client and face crop, with the fake service behind them. */
export async function wiredRig(svc: FakeService, env: Record<string, string> = READER_ENV, extra: { globalPerDay?: number; log?: (l: string) => void } = {}): Promise<Rig> {
  const ports = kuliahImportPortsFrom(env, { fetchImpl: svc.fetch, dataDir: '/unused', ...(extra.log !== undefined ? { log: extra.log } : {}) });
  return buildRig({ ports, ...(extra.globalPerDay !== undefined ? { globalPerDay: extra.globalPerDay } : {}) });
}

/** Test-only: forgets what the usage table holds (a shared rig runs more jobs than one surau may in a day). */
export function forgetUsage(rig: Rig): void {
  rig.db.prepare('DELETE FROM kuliah_import_usage').run();
  // the refused files of the day that the free intake budget counts
  rig.db.prepare("DELETE FROM kuliah_import_jobs WHERE status = 'failed'").run();
  // and the request limiters of the suraus the rig uses (a long list of cases is more than 30 reads in ten minutes)
  for (const surau of [SURAU_A, SURAU_B]) {
    rig.app.surau.limiters.kuliahImport.reset(`s:${surau}`);
    rig.app.surau.limiters.kuliahImportPdf.reset(`s:${surau}`);
  }
}

/**
 * Makes the (fake) reader return `raw` as its result, uploads one picture and drives it. Returns the status and the job
 * as the app would read it. The usage table is emptied first so a long list of cases does not meet the day limit.
 */
export async function readWith(rig: Rig, raw: unknown): Promise<{ status: string; job: Record<string, any> }> {
  forgetUsage(rig);
  (rig.reader as unknown as { script: { result: unknown } }).script.result = raw;
  const up = await rig.upload(rig.media, png());
  if (up.status !== 202) throw new Error(`upload refused: ${up.status} ${JSON.stringify(up.json)}`);
  await rig.drive();
  const got = await rig.call(rig.media, 'GET', `/api/kuliah/import/jobs/${up.json.job.id}`);
  return { status: String(got.json.job.status), job: got.json.job };
}

/** The keys a draft row may carry (the contract's `DraftRow`). */
export const DRAFT_ROW_KEYS = [
  'id', 'date', 'outsideMonth', 'isLecture', 'label', 'slot', 'time', 'timeSource', 'prayerTime', 'topic', 'lecturerText', 'otherText',
  'lecturer', 'page', 'face', 'faceIndex', 'confidence', 'duplicateOf', 'state', 'flags', 'ticked',
] as const;
