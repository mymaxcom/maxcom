import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { KI_LIMITS, SURAU_ID_RE, buildDraft, dateOf, displayLecturerName, matchLecturer, parseReaderResult, quotaWindows, rowDates, tzOf } from '@surau/core';
import type { DayTimes, Draft, DraftRow, ExistingLecture, ExistingLecturer, ReaderResult } from '@surau/core';
import { listItems } from '../content/store.ts';
import { resolveDays } from '../prayer/resolve.ts';
import { getSettings } from '../settingsStore.ts';
import { JOB_ID_RE, PAGE_NAME_RE, featureOff, jobDir, kuliahImportRoot, readJobFile, removeJobFiles, writeJobFile } from './files.ts';
import { portErrorOf } from './ports.ts';
import type { KuliahImportPorts, PortPage, ReaderPort } from './ports.ts';
import { deleteUsage, failureView, getJob, getJobByRun, listJobsIn, updateJobIf } from './store.ts';
import type { JobRow, StoredPage } from './store.ts';

/** At most one reader poll per job in this many milliseconds, however often the app asks. */
export const POLL_GAP_MS = 5_000;
const MAX_CROPS = 40;
const DAY_MS = 86_400_000;
const KEEP_RECORDS_MS = 62 * DAY_MS;
const HOOK_KEEP_MS = DAY_MS;
/** A work folder with no live job is left alone this long first (a folder is made a moment after its job, and removed a moment after confirm). */
const ORPHAN_GRACE_MS = 10 * 60_000;
/** Reader failures at the start of a read (before any run exists) that are the service's, not the member's. */
const NOT_THE_MEMBERS: ReadonlySet<string> = new Set(['reader_unavailable', 'reader_busy', 'reader_limit', 'reader_credit']);
/** Files prepared at the same time (the decode is plain CPU on the one event loop). */
const PREPARE_PARALLEL = 2;
const PREPARE_BUDGET_MS = 90_000;
/** Files of one surau refused at intake that are not counted in the day, per day. Past this a refused file counts as a read. */
export const INTAKE_FREE_PER_DAY = 3;

/** Intake codes that end a job as such (the file is unusable); anything else from intake is read as an unreadable picture. */
const INTAKE_CODES: ReadonlySet<string> = new Set(['image_unreadable', 'image_too_large', 'pdf_unreadable', 'pdf_encrypted', 'pdf_pages', 'pdf_unavailable', 'pdf_timeout']);

export interface PipelineDeps {
  db: DatabaseSync;
  dataDir: string;
  now: () => Date;
  ports: KuliahImportPorts;
  log?: (line: string) => void;
  tickMs?: number;
  sweepMs?: number;
  /** The most one file may take to prepare before its job fails (default 90 s). */
  prepareBudgetMs?: number;
  /** Gap between looks at a stopped run until it has really ended (default 5 s). */
  releasePollMs?: number;
  /** The longest a PDF intake holds the reader machine after its budget ran out (default 5 min). */
  pdfHoldCapMs?: number;
}

const PDF_HOLD_CAP_MS = 5 * 60_000;

/** How many looks at a stopped run before the machine is given to the next read anyway (with the run's folder gone). */
const RELEASE_POLLS = 12;

/** True when the job carries the mark `prepareJob` sets just before it decodes the file. */
function intakeStarted(row: JobRow): boolean {
  if (row.usageJson === null) return false;
  try {
    return (JSON.parse(row.usageJson) as { intake?: unknown }).intake === 'started';
  } catch {
    return false;
  }
}

const pad = (n: number): string => String(n).padStart(2, '0');

function addDays(date: string, delta: number): string {
  const d = new Date(Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10)) + delta));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

function codeOfError(e: unknown): string {
  const c = typeof e === 'object' && e !== null ? (e as { code?: unknown }).code : undefined;
  return typeof c === 'string' && /^[a-z_]{3,40}$/.test(c) ? c : 'reader_failed';
}

/**
 * The job machine of the timetable import. A job goes queued (received, pages) to reading to ready or failed. Nothing
 * here writes content: the draft waits on the job until the member confirms. Every statement carries the surau id.
 */
export class ImportPipeline {
  private readonly d: PipelineDeps;
  private ticking: Promise<void> | null = null;
  private preparing: Promise<void> | null = null;
  /** PDF intakes running on the reader machine right now; no read starts while one runs (round, prepareGuarded). */
  private pdfOnReader = 0;
  /**
   * Runs being stopped and folders being removed right now. A job leaves "reading" before its run has ended (cancel,
   * failure); no other read starts until that run is confirmed over and its folder removed (round, readerIdle).
   */
  private releasing = 0;
  /**
   * Reads whose start call is still going (uploading pages, creating the run). Counted from the claim to the end of
   * `startReading`, whatever the job's status meanwhile: a cancel during the start must not free the machine while the
   * start may still upload that surau's pages.
   */
  private starting = 0;

  /**
   * True when something of some surau is on the reader machine or may still land there: a read, a start in progress,
   * a run being released, or a PDF intake. No read is claimed, no PDF is prepared and no warm is sent while it is.
   * (PDF intakes are counted twice in `pdfOnReader`, once by `prepareGuarded` and once by `withinBudget` until the
   * work ends; the count is only ever compared with zero.)
   */
  private machineBusy(): boolean {
    return this.pdfOnReader > 0 || this.releasing > 0 || this.starting > 0 || listJobsIn(this.d.db, ['reading']).length > 0;
  }

  /** True when nothing of any surau is on the reader machine or about to be. */
  readerIdle(): boolean {
    return !this.machineBusy();
  }

  /**
   * Stops a run (if any), waits until the service no longer reports it running (a bounded number of looks), then removes
   * the job's folder. Holds the machine for the whole time. The count goes up before the first await, so a caller that
   * just moved the job out of "reading" never leaves a gap in which a round could start the next read. Never throws.
   */
  private async releaseReader(runId: string | null, jobId: string, pageCount: number): Promise<void> {
    const reader = this.d.ports.reader;
    this.releasing += 1;
    try {
      if (reader === null) return;
      if (runId !== null) {
        await reader.stop(runId).catch(() => undefined);
        const gap = this.d.releasePollMs ?? 5_000;
        let ended = false;
        for (let i = 0; i < RELEASE_POLLS && !ended; i += 1) {
          try {
            const s = await reader.poll(runId);
            ended = s.state !== 'running';
          } catch {
            ended = false;
          }
          if (!ended) await new Promise<void>((resolve) => { setTimeout(resolve, gap); });
        }
        if (!ended) this.log(`OPERATOR ALERT: kuliah-import run of job ${jobId} still reported running after stop`);
      }
      await reader.cleanup(jobId, pageCount).catch(() => undefined);
    } finally {
      this.releasing -= 1;
    }
  }
  private again = false;
  private readonly busy = new Set<string>();
  private readonly inflight = new Set<Promise<unknown>>();
  private tickTimer: NodeJS.Timeout | null = null;
  private sweepTimer: NodeJS.Timeout | null = null;

  constructor(deps: PipelineDeps) {
    this.d = deps;
  }

  private log(line: string): void {
    (this.d.log ?? ((l: string): void => { console.error(l); }))(line);
  }

  /** Timers and one sweep and one tick at once (a restart picks up what was left). */
  start(): void {
    this.stop();
    this.tickTimer = setInterval(() => void this.tick(), this.d.tickMs ?? 15_000);
    this.sweepTimer = setInterval(() => { this.fire(this.sweep()); }, this.d.sweepMs ?? 600_000);
    this.tickTimer.unref();
    this.sweepTimer.unref();
    this.fire(this.sweep().then(() => this.tick()));
  }

  stop(): void {
    if (this.tickTimer !== null) clearInterval(this.tickTimer);
    if (this.sweepTimer !== null) clearInterval(this.sweepTimer);
    this.tickTimer = null;
    this.sweepTimer = null;
  }

  /** A background task nobody waits for: whatever goes wrong is logged, never an unhandled rejection that ends the process. */
  private fire(p: Promise<unknown>): void {
    this.track(p).catch((e) => { this.log(`kuliah-import: background task failed (${codeOfError(e)})`); });
  }

  private track<T>(p: Promise<T>): Promise<T> {
    const done = p.catch(() => undefined);
    this.inflight.add(done);
    void done.finally(() => this.inflight.delete(done));
    return p;
  }

  /** Waits until nothing is running (for tests and for a clean close). */
  async settled(): Promise<void> {
    for (let i = 0; i < 200; i++) {
      if (this.ticking !== null) await this.ticking.catch(() => undefined);
      if (this.inflight.size === 0 && this.ticking === null) return;
      await Promise.all([...this.inflight]);
    }
  }

  /** A job was made or retried: run a round without making the request wait. */
  kick(): void {
    this.fire(this.tick());
  }

  /** One round, one at a time: prepare, start reading, poll. Asked again while running, it runs once more after. */
  tick(): Promise<void> {
    if (this.ticking !== null) {
      this.again = true;
      return this.ticking;
    }
    const run = (async (): Promise<void> => {
      do {
        this.again = false;
        try { await this.round(); } catch (e) { this.log(`kuliah-import: round failed (${codeOfError(e)})`); }
      } while (this.again);
    })();
    this.ticking = run.finally(() => { this.ticking = null; });
    return this.ticking;
  }

  private key(row: JobRow): string {
    return `${row.surauId}/${row.id}`;
  }

  private async round(): Promise<void> {
    const { db } = this.d;
    // a job left reading by a stop in the middle of the start call (no run id) goes back to the queue; start is idempotent
    for (const row of listJobsIn(db, ['reading'])) {
      if (row.runId === null && !this.busy.has(this.key(row))) updateJobIf(db, row.surauId, row.id, ['reading'], { status: 'queued', stage: 'pages' }, this.d.now());
    }
    // the off switch (`kuliah-import.off`) stops new work at once: nothing is prepared or started, running reads still end
    const off = featureOff(this.d.dataDir);
    for (const row of listJobsIn(db, ['queued'])) {
      // marked before the decode: a job found marked and idle was being decoded when the process died, and is never decoded again
      if (row.stage === 'received' && !this.busy.has(this.key(row)) && intakeStarted(row)) await this.failIntake(row, 'image_unreadable');
    }
    const pdfWaiting = listJobsIn(db, ['queued']).some((r) => r.stage === 'received' && r.kind === 'pdf' && !this.busy.has(this.key(r)));
    for (const row of listJobsIn(db, ['queued'])) {
      if (off) break;
      if (row.stage !== 'pages' || this.busy.has(this.key(row))) continue;
      const reading = listJobsIn(db, ['reading']).length;
      if (reading >= KI_LIMITS.totalReading) break;
      // a PDF waiting for its intake gets the machine first, so a stream of pictures can never keep it waiting
      if (pdfWaiting) break;
      // the reader machine holds one surau's files during a read: wait for any intake, start or release on it to end
      if (this.machineBusy()) break;
      // claimed here, before the first await, so a second round cannot start more than the limit
      if (!updateJobIf(db, row.surauId, row.id, ['queued'], { status: 'reading', stage: 'reading', runId: null, runStartedAt: null, lastPollAt: null }, this.d.now())) continue;
      this.busy.add(this.key(row));
      this.starting += 1;
      this.fire(this.startReading(row).finally(() => { this.starting -= 1; this.busy.delete(this.key(row)); }));
    }
    for (const row of listJobsIn(db, ['reading'])) {
      if (row.runId === null || this.busy.has(this.key(row))) continue;
      this.busy.add(this.key(row));
      this.fire(this.pollRunning(row, false).finally(() => this.busy.delete(this.key(row))));
    }
    // last, and not waited for: a slow file never holds up the start and the poll of the others
    if (!off) this.kickPrepare();
  }

  /** Prepares the received files, a few at a time, in the background; one run at a time. A run that prepared something asks for a round. */
  private kickPrepare(): void {
    if (this.preparing !== null) return;
    // a PDF is not taken while a read runs (prepareGuarded): leaving it out here keeps an empty run from asking for a
    // new round at once, again and again; the round after the read ends takes it
    const busyMachine = this.machineBusy();
    const rows = listJobsIn(this.d.db, ['queued']).filter((r) => r.stage === 'received' && !this.busy.has(this.key(r)) && !(busyMachine && r.kind === 'pdf'));
    if (rows.length === 0) return;
    const run = (async (): Promise<void> => {
      let next = 0;
      const lane = async (): Promise<void> => {
        for (;;) {
          const row = rows[next++];
          if (row === undefined) return;
          if (featureOff(this.d.dataDir) || this.busy.has(this.key(row))) continue;
          await this.prepareGuarded(row);
        }
      };
      await Promise.all(Array.from({ length: Math.min(PREPARE_PARALLEL, rows.length) }, () => lane()));
    })();
    const done = run.catch((e) => { this.log(`kuliah-import: prepare failed (${codeOfError(e)})`); }).finally(() => { this.preparing = null; this.kick(); });
    this.preparing = done;
    this.track(done);
  }

  /**
   * One file's prepare that can never throw out of the loop: whatever goes wrong ends that one job as unreadable.
   * A PDF is opened on the reader machine, so it is never prepared while a read runs there (a read's run can use a
   * shell: no other surau's file may be on the machine meanwhile). It stays queued and a later round prepares it.
   * The check and the count below happen with no await between them, as does the read's claim in `round`.
   */
  private async prepareGuarded(row: JobRow): Promise<void> {
    const onReader = row.kind === 'pdf';
    if (onReader) {
      if (this.machineBusy()) return;
      this.pdfOnReader += 1;
    }
    try {
      await this.prepareJob(row);
    } catch (e) {
      this.log(`kuliah-import: job ${row.id} intake failed (${codeOfError(e)})`);
      try { await this.failIntake(row, 'image_unreadable'); } catch { /* the job stays; the sweep expires it */ }
    } finally {
      if (onReader) this.pdfOnReader -= 1;
    }
  }

  // ---------------------------------------------------------------------------------------------------------------
  // intake

  private async prepareJob(row: JobRow): Promise<void> {
    const { db, dataDir, ports } = this.d;
    const k = this.key(row);
    this.busy.add(k);
    try {
      const dir = jobDir(dataDir, row.surauId, row.id);
      const source = readJobFile(dir, 'source.bin');
      if (source === null) return await this.failIntake(row, 'image_unreadable');
      let result: Awaited<ReturnType<KuliahImportPorts['prepare']>>;
      if (!updateJobIf(db, row.surauId, row.id, ['queued'], { usageJson: JSON.stringify({ attempts: 0, intake: 'started' }) }, this.d.now())) return;
      try {
        result = await this.withinBudget(ports.prepare(source, dir, row.id), row.kind);
      } catch (e) {
        const pe = portErrorOf(e);
        const code = pe !== null && INTAKE_CODES.has(pe.code) ? pe.code : 'image_unreadable';
        this.log(`kuliah-import: job ${row.id} refused at intake (${code})`);
        return await this.failIntake(row, code, pe?.detail);
      }
      const pages = this.storedPages(result.pages, dir);
      if (pages === null) return await this.failIntake(row, 'image_unreadable');
      if (result.textLayer !== null && result.textLayer !== '') writeJobFile(dir, 'text.txt', Buffer.from(result.textLayer, 'utf8'));
      const ok = updateJobIf(db, row.surauId, row.id, ['queued'], {
        stage: 'pages', pagesJson: JSON.stringify(pages), textLayer: result.textLayer !== null && result.textLayer !== '',
      }, this.d.now());
      // cancelled or expired while the file was being prepared: nothing of it stays
      if (!ok) removeJobFiles(dataDir, row.surauId, row.id);
    } finally {
      this.busy.delete(k);
    }
  }

  /** The pages as kept on the job: names only, checked against the fixed pattern, never a path of the port. */
  private storedPages(pages: readonly PortPage[], dir: string): StoredPage[] | null {
    if (!Array.isArray(pages) || pages.length < 1 || pages.length > KI_LIMITS.pdfPages) return null;
    const out: StoredPage[] = [];
    for (const [i, p] of pages.entries()) {
      const name = typeof p.path === 'string' ? p.path.split(/[\\/]/).pop() ?? '' : '';
      if (!PAGE_NAME_RE.test(name) || !existsSync(join(dir, name))) return null;
      if (p.index !== i + 1 || (p.mime !== 'image/png' && p.mime !== 'image/jpeg')) return null;
      if (!Number.isInteger(p.width) || !Number.isInteger(p.height) || p.width < 1 || p.height < 1) return null;
      out.push({ index: p.index, mime: p.mime, width: p.width, height: p.height, name, ...(p.onReader === true ? { onReader: true as const } : {}) });
    }
    return out;
  }

  /** The prepare of one file, given at most the budget; past it the job ends as a timeout (PDF) or an unreadable picture. */
  private withinBudget<T>(work: Promise<T>, kind: JobRow['kind']): Promise<T> {
    const ms = this.d.prepareBudgetMs ?? PREPARE_BUDGET_MS;
    let timer: NodeJS.Timeout | undefined;
    const late = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(Object.assign(new Error('prepare_budget'), { code: kind === 'pdf' ? 'pdf_timeout' : 'image_unreadable', status: 400 })), ms);
    });
    work.catch(() => undefined); // a prepare that ends after its budget must not surface as an unhandled rejection
    // a PDF prepare works on the reader machine: it holds the machine until the work itself has ended, not until its
    // budget ran out, so no read starts while a late upload or render may still land there
    if (kind === 'pdf') {
      this.pdfOnReader += 1;
      // every call of a prepare has its own time limit, so the work ends; the cap only keeps a hung call from holding
      // the machine for every surau
      let held = true;
      const letGo = (): void => { if (held) { held = false; this.pdfOnReader -= 1; } };
      const cap = setTimeout(() => { this.log('kuliah-import: a PDF intake still running after its hold cap'); letGo(); }, this.d.pdfHoldCapMs ?? PDF_HOLD_CAP_MS);
      if (typeof cap.unref === 'function') cap.unref();
      void work.then(() => undefined, () => undefined).finally(() => { clearTimeout(cap); letGo(); });
    }
    return Promise.race([work, late]).finally(() => { clearTimeout(timer); });
  }

  /**
   * A refused file ends its job. The first few of a surau's day are not counted as reads (a wrong file is not the
   * member's loss); past `INTAKE_FREE_PER_DAY` each refusal keeps its usage row, so decode work a surau causes is bounded.
   */
  private async failIntake(row: JobRow, code: string, detail?: Record<string, number>): Promise<void> {
    const { db, dataDir, ports } = this.d;
    const now = this.d.now();
    const ok = updateJobIf(db, row.surauId, row.id, ['queued'], {
      status: 'failed', failureCode: code, usageJson: JSON.stringify({ attempts: 0, ...(detail !== undefined ? { failureDetail: detail } : {}) }),
    }, now);
    if (ok && this.intakeFailuresToday(row.surauId, now) <= INTAKE_FREE_PER_DAY) deleteUsage(db, row.surauId, row.id);
    removeJobFiles(dataDir, row.surauId, row.id);
    // a PDF's pages and source were put on the reader machine during intake
    if (ok && row.kind === 'pdf') await ports.reader?.cleanup(row.id, 0).catch(() => undefined);
  }

  /** Jobs of this surau refused at intake since its day began, the one just refused included. */
  private intakeFailuresToday(surauId: string, now: Date): number {
    const { db } = this.d;
    const marks = [...INTAKE_CODES].map(() => '?').join(', ');
    const from = quotaWindows(now, tzOf(getSettings(db, surauId))).dayStart;
    const r = db.prepare(`SELECT COUNT(*) AS n FROM kuliah_import_jobs WHERE surau_id = ? AND status = 'failed' AND updated_at >= ? AND failure_code IN (${marks})`).get(surauId, from, ...INTAKE_CODES);
    return Number(r?.n ?? 0);
  }

  // ---------------------------------------------------------------------------------------------------------------
  // reading

  private pagesForReader(row: JobRow, dir: string): PortPage[] {
    return (row.pages ?? []).map((p) => ({
      index: p.index, mime: p.mime, width: p.width, height: p.height, path: join(dir, p.name),
      // never "already on the reader": every read starts with other jobs' folders wiped and the intake folder removed,
      // so the pages always go up from the local copy (a job prepared by an older build had them marked)
    }));
  }

  private async startReading(row: JobRow): Promise<void> {
    const { db, dataDir, ports } = this.d;
    const reader = ports.reader;
    if (reader === null) return void this.fail(row, 'reader_unavailable');
    let hasRun = false;
    try {
      const dir = jobDir(dataDir, row.surauId, row.id);
      const text = row.textLayer ? readJobFile(dir, 'text.txt')?.toString('utf8') ?? null : null;
      const { runId } = await reader.start({ jobId: row.id, attempt: row.attempt, pages: this.pagesForReader(row, dir), textLayer: text });
      hasRun = true;
      const ok = updateJobIf(db, row.surauId, row.id, ['reading'], { runId, runStartedAt: this.d.now().toISOString(), lastPollAt: null }, this.d.now());
      if (!ok) await this.releaseReader(runId, row.id, row.pages?.length ?? 0);
    } catch (e) {
      // no run was made because the reader was down, busy, over its limit or out of credit: that is not the member's read
      const code = codeOfError(e);
      // fail() releases the machine when it moves the job; a job cancelled meanwhile is not moved again, so its
      // pages that this start may have uploaded after the cancel's clean-up are removed here
      if (!(await this.fail(row, code, !hasRun && NOT_THE_MEMBERS.has(code)))) await this.releaseReader(null, row.id, row.pages?.length ?? 0);
    }
  }

  /** One look at the run, at most one per `POLL_GAP_MS` unless `force`. Ends the job when the run ended or ran out of time. */
  async pollRunning(row: JobRow, force: boolean): Promise<void> {
    const { db, ports } = this.d;
    const reader = ports.reader;
    const fresh = getJob(db, row.surauId, row.id);
    if (fresh === null || fresh.status !== 'reading' || fresh.runId === null || reader === null) return;
    const now = this.d.now();
    if (!force && fresh.lastPollAt !== null && now.getTime() - Date.parse(fresh.lastPollAt) < POLL_GAP_MS) return;
    updateJobIf(db, fresh.surauId, fresh.id, ['reading'], { lastPollAt: now.toISOString() }, now);
    let state: Awaited<ReturnType<ReaderPort['poll']>> | null = null;
    try {
      state = await reader.poll(fresh.runId);
    } catch (e) {
      this.log(`kuliah-import: job ${fresh.id} poll failed (${codeOfError(e)})`);
    }
    if (state !== null && state.state === 'done') return this.complete(fresh);
    if (state !== null && state.state === 'failed') { await this.fail(fresh, state.code); return; }
    if (fresh.runStartedAt !== null && this.d.now().getTime() - Date.parse(fresh.runStartedAt) > KI_LIMITS.readTimeoutMs) {
      await reader.stop(fresh.runId).catch(() => undefined);
      await this.fail(fresh, 'timeout');
      return;
    }
  }

  /** A poll asked for by the app on `GET .../jobs/:id`. */
  async pollJob(surauId: string, jobId: string): Promise<void> {
    const row = getJob(this.d.db, surauId, jobId);
    if (row === null) return;
    if (row.status === 'queued') return this.kick();
    if (row.status !== 'reading' || row.runId === null || this.busy.has(this.key(row))) return;
    this.busy.add(this.key(row));
    try {
      await this.track(this.pollRunning(row, false));
    } finally {
      this.busy.delete(this.key(row));
    }
  }

  /** A verified, unseen event: the answer to the sender is already on its way; the work runs here. */
  hook(ev: { id: string; type: 'completed' | 'failed' | 'stopped' | 'waiting'; runId: string }): void {
    this.fire(this.onHookEvent(ev));
  }

  /** The reader's signed event. The caller has answered already; the work runs here. */
  async onHookEvent(ev: { id: string; type: 'completed' | 'failed' | 'stopped' | 'waiting'; runId: string }): Promise<void> {
    const { db, ports } = this.d;
    const reader = ports.reader;
    const row = getJobByRun(db, ev.runId);
    if (row === null || row.status !== 'reading' || reader === null || this.busy.has(this.key(row))) return;
    this.busy.add(this.key(row));
    try {
      if (ev.type === 'completed') {
        // the event is a hint; the run is looked at once more before the result is trusted
        const p = await reader.poll(ev.runId).catch(() => null);
        if (p !== null && p.state === 'done') return await this.complete(row);
        if (p !== null && p.state === 'failed') { await this.fail(row, p.code); return; }
        return;
      }
      if (ev.type === 'waiting') await reader.stop(ev.runId).catch(() => undefined);
      await this.fail(row, ev.type === 'stopped' ? 'reader_stopped' : ev.type === 'waiting' ? 'reader_waiting' : 'reader_failed');
    } finally {
      this.busy.delete(this.key(row));
    }
  }

  /**
   * The job ends as failed; the reader's folder is wiped. The usage row stays (the reader was used), unless `refund`: no run
   * was ever made for the first attempt, so the day's count is given back. A failure that cannot be retried also removes
   * the job's local files at once (nothing will read them again).
   */
  /** True when this call moved the job to failed (and so released the reader); false when the job was already over. */
  private async fail(row: JobRow, code: string, refund = false): Promise<boolean> {
    const { db, dataDir } = this.d;
    const ok = updateJobIf(db, row.surauId, row.id, ['queued', 'reading'], {
      status: 'failed', failureCode: code, usageJson: JSON.stringify({ attempts: row.attempt + 1 }),
    }, this.d.now());
    if (!ok) return false;
    this.log(`kuliah-import: job ${row.id} failed (${code})`);
    if (refund && row.attempt === 0) deleteUsage(db, row.surauId, row.id);
    const after = getJob(db, row.surauId, row.id);
    if (after !== null && failureView(after)?.retryable !== true) removeJobFiles(dataDir, row.surauId, row.id);
    // a failed read's run may still be alive (a failed poll, a timeout): it is stopped and seen ended before the next read
    await this.releaseReader(row.runId, row.id, row.pages?.length ?? 0);
    return true;
  }

  // ---------------------------------------------------------------------------------------------------------------
  // the draft

  private async complete(row: JobRow): Promise<void> {
    const { db, dataDir, ports } = this.d;
    const reader = ports.reader;
    if (reader === null) return;
    const started = this.d.now();
    try {
      updateJobIf(db, row.surauId, row.id, ['reading'], { stage: 'matching' }, started);
      let raw: unknown;
      try {
        raw = await reader.fetchResult(row.id);
      } catch (e) {
        await this.fail(row, codeOfError(e));
        return;
      }
      // the reader machine is cleared BEFORE this job leaves "reading" (that frees the slot for the next surau's read);
      // the result and the pages are on the cloud now. The next read also removes anything left (readerClient start).
      await reader.cleanup(row.id, (row.pages ?? []).length).catch(() => undefined);
      const settings = getSettings(db, row.surauId);
      const tz = tzOf(settings);
      const now = this.d.now();
      const today = dateOf(now, tz);
      const pages = row.pages ?? [];
      const parsed = parseReaderResult(raw, pages.map((p) => ({ width: p.width, height: p.height })), Number(today.slice(0, 4)));
      if (!parsed.ok) { await this.fail(row, parsed.code); return; }
      let draft = this.draftOf(row, parsed.value, settings, today);
      const dir = jobDir(dataDir, row.surauId, row.id);
      const crops = await this.cropFaces(row.surauId, draft, pages, dir);
      draft = crops.draft;
      const ok = updateJobIf(db, row.surauId, row.id, ['reading'], {
        status: 'ready', stage: 'done', draftJson: JSON.stringify(draft), facesJson: JSON.stringify(Array.from({ length: crops.count }, (_, i) => i)),
        failureCode: null, usageJson: JSON.stringify({ attempts: row.attempt + 1, readMs: now.getTime() - Date.parse(row.runStartedAt ?? row.createdAt), pages: pages.length, rows: draft.rows.length, dropped: parsed.dropped }),
      }, this.d.now());
      if (!ok) removeJobFiles(dataDir, row.surauId, row.id); // cancelled or expired meanwhile
    } catch (e) {
      this.log(`kuliah-import: job ${row.id} draft failed (${codeOfError(e)})`);
      await this.fail(row, 'result_invalid');
    }
  }

  private draftOf(row: JobRow, result: ReaderResult, settings: ReturnType<typeof getSettings>, today: string): Draft {
    const { db } = this.d;
    const surauId = row.surauId;
    const dated = rowDates(result.rows, result.month, result.year).map((x) => x.date).filter((x): x is string => x !== null).sort();
    const first = dated[0] ?? `${result.year}-${pad(result.month)}-01`;
    const last = dated[dated.length - 1] ?? first;
    const days = resolveDays(db, settings, addDays(first, -3), addDays(last, 40), surauId);
    const prayerTimes = new Map<string, DayTimes>();
    for (const day of days) {
      const t = day.times;
      prayerTimes.set(day.date, { subuh: t.subuh, zohor: t.zohor, asar: t.asar, maghrib: t.maghrib, isyak: t.isyak });
    }
    const lecturers: ExistingLecturer[] = listItems(db, 'penceramah', {}, surauId).map((p) => ({ id: p.id, name: p.name, hasPhoto: p.photoAssetId !== undefined && p.photoAssetId !== null && p.photoAssetId !== '' }));
    const lectures: ExistingLecture[] = listItems(db, 'kuliah', {}, surauId).map((k) => ({ id: k.id, date: k.date, slot: k.slot, penceramahId: k.penceramahId, time: k.time, status: k.status }));
    const gap = Number(settings.kuliahCard.importGapMinutes);
    const round = Number(settings.kuliahCard.importRoundMinutes);
    return buildDraft({
      result, today,
      gapMinutes: Number.isInteger(gap) && gap >= 5 && gap <= 45 ? gap : 15,
      roundMinutes: round === 0 || round === 10 ? round : 5,
      prayerTimes, lecturers, lectures, match: matchLecturer, display: displayLecturerName,
    });
  }

  /** One picture per lecturer without one: the row with the biggest, surest face. At most 40 per job. */
  private async cropFaces(surauId: string, draft: Draft, pages: readonly StoredPage[], dir: string): Promise<{ draft: Draft; count: number }> {
    const hasPhoto = new Map<string, boolean>();
    for (const l of listItems(this.d.db, 'penceramah', {}, surauId)) hasPhoto.set(l.id, l.photoAssetId !== undefined && l.photoAssetId !== null && l.photoAssetId !== '');
    const groups = new Map<string, DraftRow[]>();
    for (const r of draft.rows) {
      if (!r.isLecture) continue;
      const key = r.lecturer.kind === 'new' ? `new:${r.lecturer.name}` : r.lecturer.kind === 'existing' && hasPhoto.get(r.lecturer.id) === false ? `ex:${r.lecturer.id}` : null;
      if (key === null) continue;
      (groups.get(key) ?? groups.set(key, []).get(key)!).push(r);
    }
    const faceIndex = new Map<string, number>();
    let n = 0;
    for (const [key, rows] of groups) {
      if (n >= MAX_CROPS) break;
      const best = rows.filter((r) => r.face !== null).sort((a, b) => b.confidence * b.face!.w * b.face!.h - a.confidence * a.face!.w * a.face!.h)[0];
      if (best === undefined || best.face === null) continue;
      const page = pages.find((p) => p.index === best.page);
      if (page === undefined) continue;
      await new Promise<void>((r) => { setImmediate(r); }); // the decode is plain CPU: let other requests through between pictures
      const jpeg = this.d.ports.crop(join(dir, page.name), best.face);
      if (jpeg === null) continue;
      writeJobFile(dir, `face-${n}.jpg`, jpeg);
      faceIndex.set(key, n);
      n += 1;
    }
    if (n === 0) return { draft, count: 0 };
    const rows = draft.rows.map((r) => {
      const key = r.lecturer.kind === 'new' ? `new:${r.lecturer.name}` : r.lecturer.kind === 'existing' ? `ex:${r.lecturer.id}` : null;
      const idx = key === null ? undefined : faceIndex.get(key);
      return idx === undefined || !r.isLecture ? r : { ...r, faceIndex: idx };
    });
    return { draft: { ...draft, rows }, count: n };
  }

  // ---------------------------------------------------------------------------------------------------------------
  // cancel, retry and the sweep

  /** Cancels a job of this surau; false when it is already over. Null when it is not this surau's. */
  async cancel(surauId: string, jobId: string): Promise<JobRow | null | false> {
    const { db, dataDir, ports } = this.d;
    const row = getJob(db, surauId, jobId);
    if (row === null) return null;
    const ok = updateJobIf(db, surauId, jobId, ['queued', 'reading', 'ready', 'failed'], { status: 'cancelled', draftJson: null, facesJson: null }, this.d.now());
    if (!ok) return false;
    // answered at once: the release holds the machine (its count goes up before its first await) and ends on its own
    if (row.status === 'reading' || row.status === 'queued') this.track(this.releaseReader(row.runId, row.id, row.pages?.length ?? 0));
    removeJobFiles(dataDir, surauId, jobId);
    return getJob(db, surauId, jobId);
  }

  /**
   * Work folders no live job needs: the job is gone or over (confirmed, cancelled, expired), for example after a crash
   * between the confirm commit and the removal of its files. Only real directories with a well formed name are looked at,
   * and one younger than a few minutes is left alone.
   */
  private sweepOrphanFolders(now: Date): void {
    const { db, dataDir } = this.d;
    let suraus: string[];
    try {
      suraus = readdirSync(kuliahImportRoot(dataDir), { withFileTypes: true }).filter((d) => d.isDirectory() && SURAU_ID_RE.test(d.name)).map((d) => d.name);
    } catch {
      return; // no work folder yet
    }
    for (const surauId of suraus) {
      let folders: string[] = [];
      try {
        folders = readdirSync(join(kuliahImportRoot(dataDir), surauId), { withFileTypes: true }).filter((d) => d.isDirectory() && JOB_ID_RE.test(d.name)).map((d) => d.name);
      } catch { /* gone meanwhile */ }
      for (const id of folders) {
        try {
          const job = getJob(db, surauId, id);
          if (job !== null && job.status !== 'confirmed' && job.status !== 'cancelled' && job.status !== 'expired') continue;
          const age = now.getTime() - statSync(jobDir(dataDir, surauId, id)).mtimeMs;
          if (age < ORPHAN_GRACE_MS) continue;
          removeJobFiles(dataDir, surauId, id);
        } catch { /* one folder never stops the rest */ }
      }
    }
  }

  /** Jobs past their time lose their files and draft; old records and hook ids go. */
  async sweep(): Promise<void> {
    const { db, dataDir, ports } = this.d;
    const now = this.d.now();
    const iso = now.toISOString();
    for (const row of listJobsIn(db, ['queued', 'reading', 'ready', 'failed'])) {
      if (row.expiresAt > iso) continue;
      if (!updateJobIf(db, row.surauId, row.id, ['queued', 'reading', 'ready', 'failed'], { status: 'expired', draftJson: null, facesJson: null }, now)) continue;
      if (row.status === 'reading' || row.status === 'queued') await this.releaseReader(row.runId, row.id, row.pages?.length ?? 0);
      removeJobFiles(dataDir, row.surauId, row.id);
    }
    this.sweepOrphanFolders(now);
    const old = new Date(now.getTime() - KEEP_RECORDS_MS).toISOString();
    db.prepare("DELETE FROM kuliah_import_jobs WHERE created_at < ? AND status IN ('confirmed', 'cancelled', 'expired', 'failed')").run(old);
    db.prepare('DELETE FROM kuliah_import_usage WHERE at < ?').run(old);
    db.prepare('DELETE FROM kuliah_import_hooks WHERE at < ?').run(new Date(now.getTime() - HOOK_KEEP_MS).toISOString());
  }
}
