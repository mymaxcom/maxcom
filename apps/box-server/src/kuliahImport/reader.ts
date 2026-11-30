import { hookEventFrom } from './hookVerify.ts';

/** Why the timetable reader service could not give an answer. Plain codes: nothing from the service is carried along. */
export type ReaderFailure =
  | 'reader_unavailable'
  | 'reader_limit'
  | 'reader_busy'
  | 'reader_credit'
  | 'reader_waiting'
  | 'reader_failed'
  | 'reader_stopped'
  | 'timeout'
  | 'result_missing'
  | 'result_too_large';

export class ReaderError extends Error {
  readonly code: ReaderFailure;
  readonly retryAfterSec: number | undefined;
  constructor(code: ReaderFailure, retryAfterSec?: number) {
    super(code);
    this.name = 'ReaderError';
    this.code = code;
    this.retryAfterSec = retryAfterSec;
  }
}

export interface ReaderPage {
  index: number;
  mime: 'image/png' | 'image/jpeg';
  /** Local file the page is read from. */
  path: string;
  /** Already in the job folder (a PDF page): not uploaded again. */
  onReader?: true;
}

export interface ExecResult { stdout: string; stderr: string; exitCode: number | null; timedOut: boolean }

/**
 * File and command access to the job folder `/workspace/jobs/<jobId>/` on the reader VM. `jobId` must match
 * /^[0-9a-z]{20}$/ and `name` /^[a-z0-9.-]{1,32}$/ (no slash, not starting with a dot), else it throws before any request.
 * The first call for a job makes the folder.
 */
export interface ReaderBox {
  put(jobId: string, name: string, bytes: Buffer): Promise<void>;
  exec(jobId: string, argv: readonly string[], o: { timeoutSeconds: number; maxOutputBytes: number }): Promise<ExecResult>;
  /** Ranged reads of at most 8 MiB each until `maxBytes`; ReaderError('result_too_large') past it, ('result_missing') on 404. */
  get(jobId: string, name: string, maxBytes: number): Promise<Buffer>;
  /** Removes the job folder. Never throws. */
  remove(jobId: string): Promise<void>;
}

export type ReaderPoll = { state: 'running' } | { state: 'done' } | { state: 'failed'; code: ReaderFailure };
export interface HookEvent { id: string; type: 'completed' | 'failed' | 'stopped' | 'waiting'; runId: string }

export interface TimetableReader {
  /** Wakes the reader VM, makes the job folder, uploads the pages (and `text.txt`), starts one run. Idempotent for the same (jobId, attempt). */
  start(job: { jobId: string; attempt: number; pages: readonly ReaderPage[]; textLayer: string | null }): Promise<{ runId: string }>;
  poll(runId: string): Promise<ReaderPoll>;
  /** The parsed JSON of result.json, as `unknown`. Never validated here. */
  fetchResult(jobId: string): Promise<unknown>;
  stop(runId: string): Promise<void>;
  cleanup(jobId: string, pageCount: number): Promise<void>;
  /** Null unless the signature, the time and the shape are good. */
  verifyHook(rawBody: Buffer, headers: Readonly<Record<string, string | string[] | undefined>>, now: Date): HookEvent | null;
  /**
   * Asks the service to start the reader VM ahead of a read (a member opened the import screen). At most one start
   * call in a short window; later calls in the window do nothing. Never throws.
   */
  warm?(): Promise<void>;
}

export interface FakeReaderScript {
  result?: unknown;
  pollStates?: ReaderPoll[];
  startError?: ReaderError;
  hookSecretOk?: boolean;
}

/** For tests of other lanes: scripted answers, records its calls, no network. */
export class FakeReader implements TimetableReader {
  readonly calls: string[] = [];
  private readonly script: FakeReaderScript;
  private polls = 0;
  private runs = 0;

  constructor(script: FakeReaderScript = {}) {
    this.script = script;
  }

  async start(job: { jobId: string; attempt: number; pages: readonly ReaderPage[]; textLayer: string | null }): Promise<{ runId: string }> {
    this.calls.push(`start:${job.jobId}:${job.attempt}`);
    if (this.script.startError) throw this.script.startError;
    this.runs += 1;
    return { runId: `run_fake_${this.runs}` };
  }

  private readonly stopped = new Set<string>();

  async poll(runId: string): Promise<ReaderPoll> {
    this.calls.push(`poll:${runId}`);
    // as the real service: a stopped run is reported stopped
    if (this.stopped.has(runId)) return { state: 'failed', code: 'reader_stopped' };
    const states = this.script.pollStates ?? [{ state: 'done' }];
    const out = states[Math.min(this.polls, states.length - 1)] ?? { state: 'done' };
    this.polls += 1;
    return out;
  }

  async fetchResult(jobId: string): Promise<unknown> {
    this.calls.push(`fetchResult:${jobId}`);
    if (this.script.result === undefined) throw new ReaderError('result_missing');
    return this.script.result;
  }

  async stop(runId: string): Promise<void> {
    this.calls.push(`stop:${runId}`);
    this.stopped.add(runId);
  }

  async cleanup(jobId: string, pageCount: number): Promise<void> {
    this.calls.push(`cleanup:${jobId}:${pageCount}`);
  }

  async warm(): Promise<void> {
    this.calls.push('warm');
  }

  verifyHook(rawBody: Buffer, headers: Readonly<Record<string, string | string[] | undefined>>, _now: Date): HookEvent | null {
    this.calls.push('verifyHook');
    if (this.script.hookSecretOk === false) return null;
    const idHeader = headers['webhook-id'];
    const id = typeof idHeader === 'string' && idHeader !== '' ? idHeader : 'fake-hook';
    let body: unknown;
    try { body = JSON.parse(rawBody.toString('utf8')); } catch { return null; }
    return hookEventFrom(id, body);
  }
}
