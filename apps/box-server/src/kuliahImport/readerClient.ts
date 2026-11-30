import { readFile } from 'node:fs/promises';
import { hookEventFrom, verifyStandardWebhook } from './hookVerify.ts';
import { ReaderError } from './reader.ts';
import type { ExecResult, HookEvent, ReaderBox, ReaderFailure, ReaderPage, ReaderPoll, TimetableReader } from './reader.ts';
import { readerPrompt } from './readerPrompt.ts';

export interface ReaderConfig {
  /** https origin and base path, from SURAU_READER_API; no trailing slash. */
  apiBase: string;
  key: string;
  vmId: string;
  workerId: string;
  hookSecret: string;
  /** For example 'Asia/Kuala_Lumpur'. */
  timezone: string;
}

const ID_RE = /^[A-Za-z0-9_-]{8,80}$/;
const PRINTABLE_RE = /^[\x21-\x7e]{20,400}$/;
const JOB_RE = /^[0-9a-z]{20}$/;
const NAME_RE = /^[a-z0-9.-]{1,32}$/;
const RUN_ID_RE = /^[A-Za-z0-9_-]{4,120}$/;

const CALL_TIMEOUT_MS = 8_000;
const UPLOAD_TIMEOUT_MS = 30_000;
const WAKE_STEP_MS = 5_000;
const WAKE_TOTAL_MS = 120_000;
/** A start of a stopped or cold VM answered in about 40 s on 30 Nov 2026; this is the wait for that one call. */
const START_TIMEOUT_MS = 75_000;
/** A warm (member opened the import screen) sends at most one start call in this window. */
const WARM_WINDOW_MS = 120_000;
/** A start call is not sent again within this time (a VM still booting from the last one must not be restarted). */
const START_REPEAT_MS = 60_000;
/**
 * Where the service keeps the shell output of earlier runs (seen on the reader machine on 30 Nov 2026: it held text read
 * from other suraus' timetables). Cleared together with other jobs' folders before every read.
 */
const AGENT_LOGS = '/workspace/.reader/tool-output';
const CALL_RETRIES = 2;
const CHUNK_BYTES = 8 * 1024 * 1024;
const RESULT_MAX_BYTES = 262_144;
const PAGE_UPLOAD_MAX_BYTES = 16 * 1024 * 1024;
const TEXT_UPLOAD_MAX_BYTES = 256 * 1024;
const CONTROL_READ_BYTES = 64 * 1024;
const MAX_PAGES = 12;
const MAX_TRACKED_JOBS = 500;
const BOX_ENV = { PATH: '/usr/bin:/bin', LC_ALL: 'C.UTF-8' } as const;

/** Reader settings from the environment only (never from synced settings); null unless every value is present and well formed. */
export function readerConfigFrom(env: NodeJS.ProcessEnv): ReaderConfig | null {
  const get = (k: string): string => (env[k] ?? '').trim();
  const rawApi = get('SURAU_READER_API');
  const key = get('SURAU_READER_KEY');
  const vmId = get('SURAU_READER_VM');
  const workerId = get('SURAU_READER_WORKER');
  const hookSecret = get('SURAU_READER_HOOK_SECRET');
  if (rawApi === '' || key === '' || vmId === '' || workerId === '' || hookSecret === '') return null;
  if (rawApi.includes('?') || rawApi.includes('#')) return null;
  let u: URL;
  try { u = new URL(rawApi); } catch { return null; }
  if (u.protocol !== 'https:' || u.username !== '' || u.password !== '' || u.search !== '' || u.hash !== '' || u.host === '') return null;
  if (!ID_RE.test(vmId) || !ID_RE.test(workerId)) return null;
  if (!PRINTABLE_RE.test(key) || !PRINTABLE_RE.test(hookSecret)) return null;
  const apiBase = `${u.origin}${u.pathname.replace(/\/+$/, '')}`;
  return { apiBase, key, vmId, workerId, hookSecret, timezone: 'Asia/Kuala_Lumpur' };
}

/** A refused execute call: the key has no such right. Lets cleanup fall back to overwriting. */
class ExecRefusedError extends ReaderError {
  constructor() {
    super('reader_unavailable');
    this.name = 'ExecRefusedError';
  }
}

interface Answer { status: number; retryAfter: number | undefined; bytes: Buffer }

interface CallOptions {
  method: 'GET' | 'POST' | 'PUT';
  path: string;
  query?: Record<string, string>;
  headers?: Record<string, string>;
  body?: string | Buffer;
  timeoutMs?: number;
  /** Largest answer body read; one byte more is read to show an overflow. */
  readLimit?: number;
  /** Retries on a network error and on 502, 503 and 504. Only for calls that are safe to repeat. */
  retries?: number;
}

function parseJson(bytes: Buffer): unknown {
  if (bytes.length === 0) return null;
  try { return JSON.parse(bytes.toString('utf8')) as unknown; } catch { return null; }
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** The error code of a JSON answer (`code`, `error` or `error.code`), upper case, short. Never the message. */
function errorCodeOf(bytes: Buffer): string {
  const v = parseJson(bytes);
  if (!isRecord(v)) return '';
  const c = typeof v.code === 'string' ? v.code : typeof v.error === 'string' ? v.error : isRecord(v.error) && typeof v.error.code === 'string' ? v.error.code : '';
  return c.slice(0, 64).toUpperCase();
}

async function readBounded(res: Response, limit: number): Promise<Buffer> {
  if (res.body === null) return Buffer.from(await res.arrayBuffer()).subarray(0, limit + 1);
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let n = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    n += value.length;
    if (n > limit) {
      await reader.cancel().catch(() => undefined);
      break;
    }
  }
  return Buffer.concat(chunks).subarray(0, limit + 1);
}

export function createReaderClient(
  cfg: ReaderConfig,
  deps: { fetchImpl: typeof fetch; sleep?: (ms: number) => Promise<void>; now?: () => Date; log?: (line: string) => void },
): TimetableReader & { box: ReaderBox } {
  const fetchImpl = deps.fetchImpl;
  const sleep = deps.sleep ?? ((ms: number) => new Promise<void>((resolve) => { setTimeout(resolve, ms); }));
  const log = deps.log ?? ((line: string) => { console.error(line); });
  const vm = `${cfg.apiBase}/sandboxes/${cfg.vmId}`;
  const folderReady = new Set<string>();
  const uploaded = new Map<string, Set<string>>();

  const dirOf = (jobId: string): string => `/workspace/jobs/${jobId}`;
  const checkJob = (jobId: string): void => {
    if (typeof jobId !== 'string' || !JOB_RE.test(jobId)) throw new Error('bad job id');
  };
  const checkName = (name: string): void => {
    if (typeof name !== 'string' || !NAME_RE.test(name) || name.startsWith('.')) throw new Error('bad file name');
  };
  const checkRun = (runId: string): void => {
    if (typeof runId !== 'string' || !RUN_ID_RE.test(runId)) throw new Error('bad run id');
  };

  /** One HTTP call. A network error or a timeout is status 0. The key goes only to the service address built from the config. */
  async function once(o: CallOptions): Promise<Answer> {
    const q = o.query ? `?${new URLSearchParams(o.query).toString()}` : '';
    const limit = o.readLimit ?? CONTROL_READ_BYTES;
    try {
      const res = await fetchImpl(`${o.path}${q}`, {
        method: o.method,
        headers: { authorization: `Bearer ${cfg.key}`, ...(o.headers ?? {}) },
        body: o.body,
        redirect: 'error',
        signal: AbortSignal.timeout(o.timeoutMs ?? CALL_TIMEOUT_MS),
      });
      const bytes = await readBounded(res, limit);
      const ra = Number(res.headers.get('retry-after'));
      const retryAfter = Number.isFinite(ra) && ra >= 0 ? Math.min(Math.floor(ra), 86_400) : undefined;
      return { status: res.status, retryAfter, bytes };
    } catch {
      return { status: 0, retryAfter: undefined, bytes: Buffer.alloc(0) };
    }
  }

  async function send(o: CallOptions): Promise<Answer> {
    const retries = o.retries ?? 0;
    let a = await once(o);
    for (let i = 0; i < retries && (a.status === 0 || a.status === 502 || a.status === 503 || a.status === 504); i += 1) {
      await sleep(1_000 * (i + 1));
      a = await once(o);
    }
    return a;
  }

  const ok = (a: Answer): boolean => a.status >= 200 && a.status < 300;

  /** Maps a refused answer to a plain failure. Alerts name the code only: never the key, the secret or a body. */
  function failure(a: Answer): ReaderError {
    const code = errorCodeOf(a.bytes);
    let out: ReaderFailure;
    if (a.status === 429) out = code === 'AI_LIMIT_REACHED' ? 'reader_limit' : 'reader_busy';
    else if (a.status === 409) out = code === 'RUN_IN_PROGRESS' ? 'reader_busy' : code === 'MODEL_UNAVAILABLE' ? 'reader_unavailable' : 'reader_failed';
    else if (a.status === 402) out = 'reader_credit';
    else if (a.status === 401 || a.status === 403 || a.status === 0 || a.status >= 500) out = 'reader_unavailable';
    else out = 'reader_failed';
    if (out === 'reader_credit' || out === 'reader_limit') log(`OPERATOR ALERT: ${out}`);
    else if (a.status === 401) log('OPERATOR ALERT: reader_unavailable 401');
    return new ReaderError(out, out === 'reader_limit' ? a.retryAfter : undefined);
  }

  /**
   * An explicit start of the reader VM. A file call alone did not wake a VM the service had moved to its cold state
   * (30 Nov 2026: 90 s of file calls, still cold; one start call: running in 38 s). Calls made while one is in flight
   * share it. Never throws: gives the HTTP status, 0 on a network error or a timeout. Logs the status and code only.
   */
  let starting: Promise<number> | null = null;
  /** When the last start call was sent (warm or a job's first call); one start per window is enough for a booting VM. */
  let lastStart = Number.NEGATIVE_INFINITY;
  const clock = (): number => (deps.now ? deps.now().getTime() : Date.now());
  function startVm(): Promise<number> {
    if (starting !== null) return starting;
    if (clock() - lastStart < START_REPEAT_MS) return Promise.resolve(202);
    starting = (async () => {
      const a = await once({ method: 'POST', path: `${vm}/start`, headers: { 'content-type': 'application/json' }, body: '{}', timeoutMs: START_TIMEOUT_MS });
      // only a start the service accepted counts: after a refused or lost one the next caller tries again
      if (ok(a)) lastStart = clock();
      if (!ok(a)) log(`reader: start answered ${a.status}${errorCodeOf(a.bytes) === '' ? '' : ` ${errorCodeOf(a.bytes)}`}`);
      return a.status;
    })().finally(() => { starting = null; });
    return starting;
  }
  let lastWarm = Number.NEGATIVE_INFINITY;

  /**
   * The first call of a job makes the job folder. When the VM is not ready, one explicit start is sent, then the call is
   * repeated every 5 s for up to 120 s. A VM that never gets ready is logged with the last answer's status.
   */
  async function ensureFolder(jobId: string): Promise<void> {
    if (folderReady.has(jobId)) return;
    let waited = 0;
    let started = false;
    for (;;) {
      const a = await send({
        method: 'POST',
        path: `${vm}/files/directory`,
        query: { path: dirOf(jobId) },
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ recursive: true }),
      });
      if (ok(a) || (a.status === 409 && errorCodeOf(a.bytes).includes('EXIST'))) break;
      const wake = a.status === 0 || a.status === 409 || a.status === 423 || a.status === 502 || a.status === 503;
      if (!wake) throw failure(a);
      if (!started) {
        started = true;
        const t0 = clock();
        await startVm();
        waited += clock() - t0;
        continue;
      }
      if (waited + WAKE_STEP_MS > WAKE_TOTAL_MS) {
        log(`reader: not ready after ${Math.round(waited / 1000)} s, last answer ${a.status}`);
        throw new ReaderError('reader_unavailable');
      }
      await sleep(WAKE_STEP_MS);
      waited += WAKE_STEP_MS;
    }
    if (folderReady.size >= MAX_TRACKED_JOBS) folderReady.delete(folderReady.values().next().value as string);
    folderReady.add(jobId);
  }

  function track(jobId: string, name: string): void {
    let set = uploaded.get(jobId);
    if (!set) {
      if (uploaded.size >= MAX_TRACKED_JOBS) uploaded.delete(uploaded.keys().next().value as string);
      set = new Set();
      uploaded.set(jobId, set);
    }
    set.add(name);
  }

  async function putFile(jobId: string, name: string, bytes: Buffer, retries: number): Promise<Answer> {
    return send({
      method: 'PUT',
      path: `${vm}/files/content`,
      query: { path: `${dirOf(jobId)}/${name}` },
      headers: { 'content-type': 'application/octet-stream' },
      body: bytes,
      timeoutMs: UPLOAD_TIMEOUT_MS,
      retries,
    });
  }

  async function execIn(cwd: string, argv: readonly string[], o: { timeoutSeconds: number; maxOutputBytes: number }): Promise<ExecResult> {
    if (!Array.isArray(argv) || argv.length === 0 || argv.length > 64) throw new Error('bad argv');
    for (const a of argv) if (typeof a !== 'string' || a.length > 2_048 || a.includes('\u0000')) throw new Error('bad argv');
    if (!Number.isInteger(o.timeoutSeconds) || o.timeoutSeconds < 1 || o.timeoutSeconds > 600) throw new Error('bad timeout');
    if (!Number.isInteger(o.maxOutputBytes) || o.maxOutputBytes < 1 || o.maxOutputBytes > 1024 * 1024) throw new Error('bad output cap');
    const a = await send({
      method: 'POST',
      path: `${vm}/execute`,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ argv, cwd, env: BOX_ENV, timeoutSeconds: o.timeoutSeconds, maxOutputBytes: o.maxOutputBytes }),
      timeoutMs: (o.timeoutSeconds + 10) * 1_000,
      readLimit: Math.min(8 * 1024 * 1024, o.maxOutputBytes * 6 + CONTROL_READ_BYTES),
    });
    if (a.status === 403) throw new ExecRefusedError();
    if (!ok(a)) throw failure(a);
    const v = parseJson(a.bytes);
    const r = isRecord(v) && isRecord(v.result) ? v.result : null;
    if (!r || typeof r.stdout !== 'string' || typeof r.stderr !== 'string' || typeof r.timedOut !== 'boolean') throw new ReaderError('reader_failed');
    if (!(r.exitCode === null || (typeof r.exitCode === 'number' && Number.isInteger(r.exitCode)))) throw new ReaderError('reader_failed');
    return { stdout: r.stdout.slice(0, o.maxOutputBytes), stderr: r.stderr.slice(0, o.maxOutputBytes), exitCode: r.exitCode, timedOut: r.timedOut };
  }

  async function getFile(jobId: string, name: string, maxBytes: number): Promise<Buffer> {
    const chunks: Buffer[] = [];
    let total = 0;
    for (;;) {
      const want = Math.min(CHUNK_BYTES, maxBytes + 1 - total);
      const a = await send({
        method: 'GET',
        path: `${vm}/files/content`,
        query: { path: `${dirOf(jobId)}/${name}`, offset: String(total), maxBytes: String(want) },
        timeoutMs: UPLOAD_TIMEOUT_MS,
        readLimit: want,
        retries: CALL_RETRIES,
      });
      if (a.status === 404) throw new ReaderError('result_missing');
      if (!ok(a)) throw failure(a);
      if (a.bytes.length > want) throw new ReaderError('result_too_large');
      chunks.push(a.bytes);
      total += a.bytes.length;
      if (total > maxBytes) throw new ReaderError('result_too_large');
      if (a.bytes.length < want) break;
    }
    return Buffer.concat(chunks);
  }

  /**
   * A file the reader's agent wrote is read only when it is a regular file (not a link to another job's file) and neither it
   * nor its job folder is a symbolic link. One fixed command, the names checked above; the answer is the exit code alone.
   */
  async function requireRegularFile(jobId: string, name: string): Promise<void> {
    const file = `${dirOf(jobId)}/${name}`;
    const r = await execIn('/workspace', ['test', '-f', file, '-a', '!', '-L', file, '-a', '!', '-L', dirOf(jobId)], { timeoutSeconds: 20, maxOutputBytes: 4_096 });
    if (r.timedOut) throw new ReaderError('reader_unavailable');
    // 1 is "no": missing, or not a regular file, or a link. Anything else is a failed check, never "yes".
    if (r.exitCode !== 0) throw new ReaderError(r.exitCode === 1 ? 'result_missing' : 'reader_failed');
  }

  async function removeRaw(jobId: string): Promise<'ok' | 'refused' | 'error'> {
    try {
      const r = await execIn('/workspace', ['rm', '-rf', '--', dirOf(jobId)], { timeoutSeconds: 20, maxOutputBytes: 4_096 });
      return r.exitCode === 0 && !r.timedOut ? 'ok' : 'error';
    } catch (e) {
      return e instanceof ExecRefusedError ? 'refused' : 'error';
    }
  }

  const box: ReaderBox = {
    async put(jobId, name, bytes) {
      checkJob(jobId);
      checkName(name);
      await ensureFolder(jobId);
      const a = await putFile(jobId, name, bytes, CALL_RETRIES);
      if (!ok(a)) throw failure(a);
      track(jobId, name);
    },
    async exec(jobId, argv, o) {
      checkJob(jobId);
      await ensureFolder(jobId);
      return execIn(dirOf(jobId), argv, o);
    },
    async get(jobId, name, maxBytes) {
      checkJob(jobId);
      checkName(name);
      if (!Number.isInteger(maxBytes) || maxBytes < 0) throw new Error('bad limit');
      await requireRegularFile(jobId, name);
      return getFile(jobId, name, maxBytes);
    },
    async remove(jobId) {
      try {
        if (typeof jobId !== 'string' || !JOB_RE.test(jobId)) return;
        const r = await removeRaw(jobId);
        if (r === 'refused') await overwrite(jobId, MAX_PAGES);
        else if (r === 'error') log('reader remove: the job folder could not be removed');
      } catch {
        // never throws
      } finally {
        // the folder is gone (or is wiped before the next read): a later call for this job makes it again
        folderReady.delete(jobId);
        uploaded.delete(jobId);
      }
    },
  };

  async function overwrite(jobId: string, pageCount: number): Promise<void> {
    const names = new Set<string>(uploaded.get(jobId) ?? []);
    names.add('result.json');
    // pages made ON the machine (a PDF rendered there) were never uploaded, so every page name is cleared too
    for (let n = 1; n <= Math.min(Math.max(0, Math.floor(pageCount)), MAX_PAGES); n += 1) {
      names.add(`page-${n}.png`);
      names.add(`page-${n}.jpg`);
    }
    names.add('text.txt');
    names.add('source.pdf');
    for (const name of names) {
      const a = await putFile(jobId, name, Buffer.alloc(0), 0);
      if (!ok(a)) log('reader cleanup: a file could not be cleared');
    }
  }

  async function stopRun(runId: string): Promise<void> {
    try {
      if (typeof runId !== 'string' || !RUN_ID_RE.test(runId)) return;
      await send({ method: 'POST', path: `${cfg.apiBase}/runs/${runId}/stop` });
    } catch {
      // never throws
    }
  }

  return {
    box,

    async start(job) {
      checkJob(job.jobId);
      if (!Number.isInteger(job.attempt) || job.attempt < 0 || job.attempt > 99) throw new Error('bad attempt');
      if (!Array.isArray(job.pages) || job.pages.length === 0 || job.pages.length > MAX_PAGES) throw new Error('bad pages');
      const pages: ReaderPage[] = [...job.pages].sort((a, b) => a.index - b.index);
      for (const p of pages) {
        if (!Number.isInteger(p.index) || p.index < 1 || p.index > MAX_PAGES) throw new Error('bad page index');
        if (p.mime !== 'image/png' && p.mime !== 'image/jpeg') throw new Error('bad page type');
      }
      await ensureFolder(job.jobId);
      // While this job reads, the reader machine holds this job's files only: any folder another job left behind (a
      // failed removal, a stop in the middle) is removed first. The run can use a shell, so another surau's file must
      // never be there to be found. A removal that fails stops the read (fail closed).
      let wipe: ExecResult;
      try {
        // the log folder may not exist yet on a new machine; find on a missing path would fail the read
        await execIn('/workspace', ['mkdir', '-p', AGENT_LOGS], { timeoutSeconds: 20, maxOutputBytes: 4_096 });
        wipe = await execIn('/workspace', ['find', '/workspace/jobs', AGENT_LOGS, '-mindepth', '1', '-maxdepth', '1', '!', '-name', job.jobId, '-exec', 'rm', '-rf', '--', '{}', '+'], { timeoutSeconds: 60, maxOutputBytes: 4_096 });
      } catch {
        log('reader: other job folders could not be checked');
        throw new ReaderError('reader_unavailable');
      }
      if (wipe.timedOut || wipe.exitCode !== 0) {
        log(`reader: other job folders could not be removed (exit ${wipe.exitCode === null ? 'none' : String(wipe.exitCode)})`);
        throw new ReaderError('reader_unavailable');
      }
      for (const p of pages) {
        if (p.onReader === true) continue;
        let bytes: Buffer;
        try {
          bytes = await readFile(p.path);
        } catch {
          throw new ReaderError('reader_failed');
        }
        if (bytes.length === 0 || bytes.length > PAGE_UPLOAD_MAX_BYTES) throw new ReaderError('reader_failed');
        await box.put(job.jobId, `page-${p.index}.${p.mime === 'image/png' ? 'png' : 'jpg'}`, bytes);
      }
      const hasText = typeof job.textLayer === 'string' && job.textLayer !== '';
      if (hasText && !pages.some((p) => p.onReader === true)) {
        const text = Buffer.from(job.textLayer as string, 'utf8').subarray(0, TEXT_UPLOAD_MAX_BYTES);
        await box.put(job.jobId, 'text.txt', text);
      }
      const a = await send({
        method: 'POST',
        path: `${cfg.apiBase}/runs`,
        headers: { 'content-type': 'application/json', 'idempotency-key': `${job.jobId}.${job.attempt}` },
        body: JSON.stringify({ prompt: readerPrompt(job.jobId, pages.length, hasText), agentId: cfg.workerId, sandboxId: cfg.vmId, timezone: cfg.timezone }),
        retries: CALL_RETRIES,
      });
      if (!ok(a)) throw failure(a);
      const v = parseJson(a.bytes);
      const id = isRecord(v) ? (isRecord(v.run) && typeof v.run.id === 'string' ? v.run.id : typeof v.id === 'string' ? v.id : '') : '';
      if (!RUN_ID_RE.test(id)) throw new ReaderError('reader_failed');
      return { runId: id };
    },

    async poll(runId): Promise<ReaderPoll> {
      checkRun(runId);
      const a = await send({ method: 'GET', path: `${cfg.apiBase}/runs/${runId}`, retries: CALL_RETRIES });
      if (!ok(a)) throw failure(a);
      const v = parseJson(a.bytes);
      const raw = isRecord(v) ? (isRecord(v.run) && typeof v.run.status === 'string' ? v.run.status : typeof v.status === 'string' ? v.status : '') : '';
      switch (raw.toLowerCase()) {
        case 'completed': return { state: 'done' };
        case 'failed': return { state: 'failed', code: 'reader_failed' };
        case 'stopped': return { state: 'failed', code: 'reader_stopped' };
        case 'waiting':
          await stopRun(runId);
          return { state: 'failed', code: 'reader_waiting' };
        default: return { state: 'running' };
      }
    },

    async fetchResult(jobId) {
      checkJob(jobId);
      await requireRegularFile(jobId, 'result.json');
      const bytes = await getFile(jobId, 'result.json', RESULT_MAX_BYTES);
      try {
        return JSON.parse(bytes.toString('utf8')) as unknown;
      } catch {
        throw new ReaderError('result_missing');
      }
    },

    stop: stopRun,

    async cleanup(jobId, pageCount) {
      try {
        if (typeof jobId !== 'string' || !JOB_RE.test(jobId)) return;
        const r = await removeRaw(jobId);
        if (r === 'refused') await overwrite(jobId, pageCount);
        else if (r === 'error') log('reader cleanup: the job folder could not be removed');
      } catch {
        log('reader cleanup failed');
      } finally {
        folderReady.delete(jobId);
        uploaded.delete(jobId);
      }
    },

    // Replay is the route's to decide: it records the delivery id in the database AFTER the check and answers a repeated id
    // as it answered the first (204), so a redelivery after a failed insert still works and a replay does nothing twice.
    verifyHook(rawBody, headers, now): HookEvent | null {
      const v = verifyStandardWebhook(rawBody, headers, cfg.hookSecret, now);
      if (v === null) return null;
      return hookEventFrom(v.id, v.body);
    },

    async warm(): Promise<void> {
      const t = clock();
      if (t - lastWarm < WARM_WINDOW_MS) return;
      lastWarm = t;
      try { await startVm(); } catch { /* startVm never throws; kept for the contract */ }
    },
  };
}
