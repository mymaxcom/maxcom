import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReaderPort } from '../src/kuliahImport/ports.ts';
import { FakeReader } from '../src/kuliahImport/reader.ts';
import { buildRig, png, rawResult, rawRow } from './support/kuliahImportRig.ts';
import type { Rig } from './support/kuliahImportRig.ts';
import { TEST_PIN, loginAs } from './authHelpers.ts';

/** The reader machine is held for a run that was stopped until the run is seen ended and its folder is cleaned. */

let rig: Rig | null = null;
let errors: { mock: { calls: unknown[][] }; mockRestore(): void };
beforeEach(() => { errors = vi.spyOn(console, 'error').mockImplementation(() => undefined); });
afterEach(async () => {
  errors.mockRestore();
  await rig?.close();
  rig = null;
});

interface Ctl extends ReaderPort {
  calls: string[];
  finish: Set<string>;
  stopped: Set<string>;
  /** What a stopped run's poll answers: 'gate' waits for `openGate` and then says ended; 'running' never ends. */
  afterStop: 'gate' | 'running';
  throwWhileRunning: boolean;
  openGate(): void;
}

function ctlReader(afterStop: Ctl['afterStop']): Ctl {
  const calls: string[] = [];
  let open: () => void = () => undefined;
  const gate = new Promise<void>((resolve) => { open = resolve; });
  let n = 0;
  const c: Ctl = {
    calls, finish: new Set(), stopped: new Set(), afterStop, throwWhileRunning: false, openGate: () => open(),
    async start(job) { calls.push(`start:${job.jobId}`); n += 1; return { runId: `run_ctl_${n}` }; },
    async poll(runId) {
      calls.push(`poll:${runId}`);
      if (c.stopped.has(runId)) {
        if (c.afterStop === 'running') return { state: 'running' };
        await gate;
        return { state: 'failed', code: 'reader_stopped' };
      }
      if (c.throwWhileRunning) throw new Error('network down');
      return c.finish.has(runId) ? { state: 'done' } : { state: 'running' };
    },
    async fetchResult(jobId) { calls.push(`fetch:${jobId}`); return rawResult([rawRow(3)]); },
    async stop(runId) { calls.push(`stop:${runId}`); c.stopped.add(runId); },
    async cleanup(jobId) { calls.push(`cleanup:${jobId}`); },
    verifyHook() { return null; },
  };
  return c;
}

const sleep = (ms: number): Promise<void> => new Promise((r) => { setTimeout(r, ms); });
async function until(cond: () => boolean, what: string): Promise<void> {
  for (let i = 0; i < 400; i += 1) {
    if (cond()) return;
    await sleep(5);
  }
  throw new Error(`timed out waiting for ${what}`);
}
const starts = (c: Ctl): string[] => c.calls.filter((x) => x.startsWith('start:'));
const logged = (needle: string): boolean => errors.mock.calls.some((a) => String(a[0]).includes(needle));
const pollAfterStop = (c: Ctl, runId: string): boolean => c.calls.indexOf(`stop:${runId}`) >= 0 && c.calls.slice(c.calls.indexOf(`stop:${runId}`) + 1).includes(`poll:${runId}`);

describe('a cancelled read holds the reader machine until its run has ended', () => {
  it('the next surau read starts only after the cancelled run polls as ended and the clean-up ran', async () => {
    const ctl = ctlReader('gate');
    rig = await buildRig({ reader: ctl, releasePollMs: 1 });
    const a = await rig.upload(rig.media, png());
    await rig.drive(2, 0);
    expect(starts(ctl)).toHaveLength(1);
    const b = await rig.upload(rig.other, png());
    await rig.drive(1, 0);
    expect(starts(ctl)).toHaveLength(1);

    // the member's cancel is answered at once; the machine stays held while the run is released in the background
    const res = await rig.call(rig.media, 'POST', `/api/kuliah/import/jobs/${a.json.job.id}/cancel`);
    expect(res.status).toBe(200);
    expect(res.json.job.status).toBe('cancelled');
    await until(() => pollAfterStop(ctl, 'run_ctl_1'), 'the poll after the stop');
    // the run is stopped but not yet seen ended: the other surau's read must not start. The drive waits for every
    // background task, the release included, so it is awaited only after the gate opens.
    const driving = rig.drive(2, 0);
    await sleep(100);
    expect(starts(ctl)).toHaveLength(1);
    expect(ctl.calls.some((x) => x.startsWith('cleanup:'))).toBe(false);

    ctl.openGate();
    await driving;
    await until(() => ctl.calls.includes(`cleanup:${a.json.job.id}`), 'the clean-up');
    await rig.drive(2, 0);
    expect(starts(ctl)).toHaveLength(2);
    const at = (x: string): number => ctl.calls.indexOf(x);
    expect(at('stop:run_ctl_1')).toBeLessThan(at(`cleanup:${a.json.job.id}`));
    expect(at(`cleanup:${a.json.job.id}`)).toBeLessThan(at(`start:${b.json.job.id}`));
  });

  it('a run that keeps saying running holds the machine for 12 polls, then lets go with a log line', async () => {
    const ctl = ctlReader('running');
    rig = await buildRig({ reader: ctl, releasePollMs: 1 });
    const a = await rig.upload(rig.media, png());
    await rig.drive(2, 0);
    const b = await rig.upload(rig.other, png());
    await rig.drive(1, 0);
    const before = ctl.calls.length;
    const res = await rig.call(rig.media, 'POST', `/api/kuliah/import/jobs/${a.json.job.id}/cancel`);
    expect(res.status).toBe(200);
    await until(() => ctl.calls.includes(`cleanup:${a.json.job.id}`), 'the clean-up after 12 polls');
    const after = ctl.calls.slice(before);
    expect(after.filter((x) => x === 'poll:run_ctl_1')).toHaveLength(12);
    expect(after[after.length - 1]).toBe(`cleanup:${a.json.job.id}`);
    expect(logged('still reported running after stop')).toBe(true);
    await rig.drive(2, 0);
    expect(starts(ctl)).toEqual([`start:${a.json.job.id}`, `start:${b.json.job.id}`]);
  });
});

describe('a read that fails after a failed poll holds the machine the same way', () => {
  it('no other read starts until the stopped run polls as ended and the folder is cleaned', async () => {
    const ctl = ctlReader('gate');
    ctl.throwWhileRunning = true;
    rig = await buildRig({ reader: ctl, releasePollMs: 1 });
    const a = await rig.upload(rig.media, png());
    await rig.drive(2, 0);
    const b = await rig.upload(rig.other, png());
    await rig.drive(1, 0);
    expect(logged('poll failed')).toBe(true);
    expect(starts(ctl)).toHaveLength(1);

    // past the 180 s limit with a poll that cannot be answered: the job fails, its run is stopped, the machine is held
    rig.advance(181_000);
    const failing = rig.drive(1, 0);
    await until(() => pollAfterStop(ctl, 'run_ctl_1'), 'the poll after the stop');
    await rig.app.kuliahImport.pipeline!.tick();
    expect(starts(ctl)).toHaveLength(1);
    expect(ctl.calls.some((x) => x.startsWith('cleanup:'))).toBe(false);

    ctl.openGate();
    await failing;
    await rig.drive(2, 0);
    expect(starts(ctl)).toHaveLength(2);
    expect(ctl.calls.indexOf(`cleanup:${a.json.job.id}`)).toBeGreaterThan(ctl.calls.indexOf('stop:run_ctl_1'));
    expect(ctl.calls.indexOf(`cleanup:${a.json.job.id}`)).toBeLessThan(ctl.calls.indexOf(`start:${b.json.job.id}`));
  });
});

describe('a PDF waiting for its intake gets the machine before a later picture', () => {
  it('after the running read ends, the PDF is prepared before the picture of the third surau is claimed', async () => {
    const ctl = ctlReader('gate');
    const kindsAtStart: string[] = [];
    const base = ctl.start.bind(ctl);
    ctl.start = async (job) => {
      kindsAtStart.push(rig!.prepared.map((p) => p.kind).join(','));
      return base(job);
    };
    rig = await buildRig({ reader: ctl, pdf: true, releasePollMs: 1 });
    const third = 'zcharlie-surau';
    rig.db.prepare('INSERT OR IGNORE INTO suraus (id, name, created_at, created_by) VALUES (?, ?, ?, ?)').run(third, 'Surau Contoh C', new Date().toISOString(), 'test');
    const carol = await loginAs(rig.app, 'media', TEST_PIN, third);

    await rig.upload(rig.media, png());
    await rig.drive(2, 0);
    expect(starts(ctl)).toHaveLength(1);
    // the picture of C comes first, the PDF of B after it; neither can start while A reads
    const c = await rig.upload(carol, png());
    const bp = await rig.upload(rig.other, Buffer.from('%PDF-1.4 jadual'));
    expect(c.status).toBe(202);
    expect(bp.status).toBe(202);
    await rig.drive(1, 0);
    expect(starts(ctl)).toHaveLength(1);
    expect(rig.prepared.map((p) => p.kind)).toEqual(['png', 'png']);

    ctl.finish.add('run_ctl_1');
    await rig.drive(6);
    expect(starts(ctl).length).toBeGreaterThanOrEqual(2);
    // the first read after the PDF was waiting saw the PDF already prepared
    expect(kindsAtStart[1]).toContain('pdf');
  });
});

describe('the warm route leaves a machine in use alone', () => {
  const warms = (r: Rig): number => (r.reader as FakeReader).calls.filter((x) => x === 'warm').length;

  it('does not warm while a job is reading', async () => {
    rig = await buildRig({ script: { pollStates: [{ state: 'running' }] } });
    await rig.upload(rig.media, png());
    await rig.drive(2, 0);
    expect(rig.app.kuliahImport.pipeline!.readerIdle()).toBe(false);
    const res = await rig.call(rig.other, 'POST', '/api/kuliah/import/warm');
    expect(res.status).toBe(202);
    await sleep(20);
    expect(warms(rig)).toBe(0);
  });

  it('does not warm while a PDF intake runs on the machine, and warms again when it is idle', async () => {
    let settle: () => void = () => undefined;
    rig = await buildRig({
      pdf: true,
      prepare: async (bytes, workDir) => {
        if (bytes.includes('%PDF-')) return new Promise((_, reject) => { settle = () => reject(new Error('stop')); });
        const path = join(workDir, 'page-1.png');
        writeFileSync(path, png());
        return { kind: 'png', sha256: createHash('sha256').update(bytes).digest('hex'), pages: [{ index: 1, mime: 'image/png', width: 200, height: 300, path }], textLayer: null };
      },
    });
    try {
      await rig.upload(rig.media, Buffer.from('%PDF-1.4 jadual'));
      await rig.app.kuliahImport.pipeline!.tick();
      expect(rig.app.kuliahImport.pipeline!.readerIdle()).toBe(false);
      const res = await rig.call(rig.other, 'POST', '/api/kuliah/import/warm');
      expect(res.status).toBe(202);
      await sleep(20);
      expect(warms(rig)).toBe(0);
    } finally {
      settle();
    }
    await sleep(20);
    await rig.drive(2, 0);
    expect(rig.app.kuliahImport.pipeline!.readerIdle()).toBe(true);
    await rig.call(rig.other, 'POST', '/api/kuliah/import/warm');
    await sleep(20);
    expect(warms(rig)).toBe(1);
  });
});

/** A reader whose first start call is held open until the test settles it (a resolved run id, or a thrown error). */
function heldStart(ctl: Ctl): { settle(v: { runId: string } | Error): void; entered(): boolean } {
  let settle: (v: { runId: string } | Error) => void = () => undefined;
  let held = false;
  const base = ctl.start.bind(ctl);
  ctl.start = (job) => {
    if (held) return base(job);
    held = true;
    ctl.calls.push(`start:${job.jobId}`);
    return new Promise((resolve, reject) => { settle = (v) => (v instanceof Error ? reject(v) : resolve(v)); });
  };
  return { settle: (v) => settle(v), entered: () => held };
}

async function tickUntil(r: Rig, cond: () => boolean, what: string): Promise<void> {
  for (let i = 0; i < 200; i += 1) {
    await r.app.kuliahImport.pipeline!.tick();
    if (cond()) return;
    await sleep(5);
  }
  throw new Error(`timed out waiting for ${what}`);
}

async function tickFor(r: Rig, n: number): Promise<void> {
  for (let i = 0; i < n; i += 1) { await r.app.kuliahImport.pipeline!.tick(); await sleep(10); }
}

describe('a read whose start call is still open holds the machine, even when it is cancelled', () => {
  it('after the cancel B does not start; when the start answers, its run is stopped and cleaned, and only then B reads', async () => {
    const ctl = ctlReader('gate');
    const held = heldStart(ctl);
    rig = await buildRig({ reader: ctl, releasePollMs: 1 });
    const a = await rig.upload(rig.media, png());
    await tickUntil(rig, held.entered, 'the held start of A');
    const b = await rig.upload(rig.other, png());
    await sleep(30);

    const res = await rig.call(rig.media, 'POST', `/api/kuliah/import/jobs/${a.json.job.id}/cancel`);
    expect(res.status).toBe(200);
    expect(res.json.job.status).toBe('cancelled');
    await tickFor(rig, 5);
    expect(starts(ctl)).toEqual([`start:${a.json.job.id}`]);
    expect(rig.app.kuliahImport.pipeline!.readerIdle()).toBe(false);

    held.settle({ runId: 'run_held' });
    await until(() => pollAfterStop(ctl, 'run_held'), 'the stopped run polled');
    // the stopped run is not yet seen ended (gate closed): B still waits
    await tickFor(rig, 5);
    expect(starts(ctl)).toHaveLength(1);

    ctl.openGate();
    await rig.drive(4, 0);
    expect(starts(ctl)).toEqual([`start:${a.json.job.id}`, `start:${b.json.job.id}`]);
    const at = (x: string): number => ctl.calls.indexOf(x);
    const lastCleanup = ctl.calls.lastIndexOf(`cleanup:${a.json.job.id}`);
    expect(at('stop:run_held')).toBeGreaterThanOrEqual(0);
    expect(lastCleanup).toBeGreaterThan(at('stop:run_held'));
    expect(lastCleanup).toBeLessThan(at(`start:${b.json.job.id}`));
  });

  it('when the held start then throws (reader busy), A is cleaned and B starts only after that', async () => {
    const ctl = ctlReader('gate');
    const held = heldStart(ctl);
    rig = await buildRig({ reader: ctl, releasePollMs: 1 });
    const a = await rig.upload(rig.media, png());
    await tickUntil(rig, held.entered, 'the held start of A');
    const b = await rig.upload(rig.other, png());
    await sleep(30);
    const res = await rig.call(rig.media, 'POST', `/api/kuliah/import/jobs/${a.json.job.id}/cancel`);
    expect(res.status).toBe(200);
    await tickFor(rig, 5);
    expect(starts(ctl)).toHaveLength(1);
    const cleanupsBefore = ctl.calls.filter((x) => x === `cleanup:${a.json.job.id}`).length;

    held.settle(Object.assign(new Error('reader_busy'), { code: 'reader_busy' }));
    await until(() => ctl.calls.filter((x) => x === `cleanup:${a.json.job.id}`).length > cleanupsBefore, 'the clean-up of A after the failed start');
    await rig.drive(4, 0);
    expect(starts(ctl)).toEqual([`start:${a.json.job.id}`, `start:${b.json.job.id}`]);
    expect(ctl.calls.lastIndexOf(`cleanup:${a.json.job.id}`)).toBeLessThan(ctl.calls.indexOf(`start:${b.json.job.id}`));
    const got = await rig.call(rig.media, 'GET', `/api/kuliah/import/jobs/${a.json.job.id}`);
    expect(got.json.job.status).toBe('cancelled');
  });
});

describe('a PDF is not prepared while a cancelled run is still being released', () => {
  it('the PDF intake of surau B waits for the release to end, then runs', async () => {
    const ctl = ctlReader('gate');
    rig = await buildRig({ reader: ctl, pdf: true, releasePollMs: 1 });
    const a = await rig.upload(rig.media, png());
    await rig.drive(2, 0);
    expect(starts(ctl)).toHaveLength(1);
    const res = await rig.call(rig.media, 'POST', `/api/kuliah/import/jobs/${a.json.job.id}/cancel`);
    expect(res.status).toBe(200);
    await until(() => pollAfterStop(ctl, 'run_ctl_1'), 'the poll after the stop');

    const bp = await rig.upload(rig.other, Buffer.from('%PDF-1.4 jadual'));
    expect(bp.status).toBe(202);
    await tickFor(rig, 6);
    expect(rig.prepared.filter((p) => p.kind === 'pdf')).toHaveLength(0);
    expect(rig.app.kuliahImport.pipeline!.readerIdle()).toBe(false);

    ctl.openGate();
    await until(() => ctl.calls.includes(`cleanup:${a.json.job.id}`), 'the clean-up');
    await rig.drive(6, 0);
    expect(rig.prepared.filter((p) => p.kind === 'pdf')).toHaveLength(1);
  });
});

describe('the sweep releases an expired read the same way', () => {
  it('the next read does not start until the stopped run polls ended and the clean-up ran', async () => {
    const ctl = ctlReader('gate');
    rig = await buildRig({ reader: ctl, releasePollMs: 1 });
    const a = await rig.upload(rig.media, png());
    await rig.drive(2, 0);
    expect(starts(ctl)).toHaveLength(1);
    const b = await rig.upload(rig.other, png());
    await rig.drive(1, 0);
    expect(starts(ctl)).toHaveLength(1);

    rig.db.prepare('UPDATE kuliah_import_jobs SET expires_at = ? WHERE id = ?').run(new Date(rig.clock.ms - 1000).toISOString(), a.json.job.id);
    const sweeping = rig.app.kuliahImport.pipeline!.sweep();
    await until(() => pollAfterStop(ctl, 'run_ctl_1'), 'the poll after the stop');
    await tickFor(rig, 5);
    expect(starts(ctl)).toHaveLength(1);
    expect(ctl.calls.some((x) => x.startsWith('cleanup:'))).toBe(false);

    ctl.openGate();
    await sweeping;
    await rig.drive(4, 0);
    expect(starts(ctl)).toHaveLength(2);
    const at = (x: string): number => ctl.calls.indexOf(x);
    expect(at('stop:run_ctl_1')).toBeLessThan(at(`cleanup:${a.json.job.id}`));
    expect(at(`cleanup:${a.json.job.id}`)).toBeLessThan(at(`start:${b.json.job.id}`));
    const got = await rig.call(rig.media, 'GET', `/api/kuliah/import/jobs/${a.json.job.id}`);
    expect(got.json.job.status).toBe('expired');
  });
});
