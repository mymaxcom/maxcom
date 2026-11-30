import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import type { KuliahImportPorts, PortPage } from '../src/kuliahImport/ports.ts';
import { PAGE_H, PAGE_W, buildRig, png, rawResult, rawRow } from './support/kuliahImportRig.ts';
import type { Rig } from './support/kuliahImportRig.ts';
import { TEST_PIN, loginAs } from './authHelpers.ts';

/*
 * One surau's files on the reader machine at a time: a PDF is opened there only while no read runs, and no read starts
 * while a PDF intake runs. The reader folder is cleared before a job leaves `reading`.
 */

let rig: Rig | null = null;
const gates: Gate[] = [];
afterEach(async () => {
  // a test that stopped early must not leave an intake waiting for ever
  for (const g of gates.splice(0)) g.open();
  await rig?.close();
  rig = null;
});

const tick = (ms = 25): Promise<void> => new Promise((r) => setTimeout(r, ms));
const tagged = (tag: string): Buffer => Buffer.concat([png(), Buffer.from(`\n${tag}`)]);
const pdfOf = (tag: string): Buffer => Buffer.from(`%PDF-1.4\n% ${tag}\n`);
const has = (b: Buffer, tag: string): boolean => b.includes(tag);

interface Gate { promise: Promise<void>; open: () => void }
function gate(): Gate {
  let open = (): void => undefined;
  const promise = new Promise<void>((r) => { open = r; });
  const g = { promise, open };
  gates.push(g);
  return g;
}

/** A reader whose runs stay running until finished; it records each call with the status of the job in the database at that moment. */
function holdingReader(statusOf: (jobId: string) => string) {
  const events: string[] = [];
  const finish = new Set<string>();
  const runOfJob = new Map<string, string>();
  let n = 0;
  return {
    events, finish, runOfJob,
    async start(job: { jobId: string }) { n += 1; runOfJob.set(job.jobId, `run_iso_${n}`); events.push(`start:${job.jobId}`); return { runId: `run_iso_${n}` }; },
    async poll(runId: string) { return finish.has(runId) ? { state: 'done' as const } : { state: 'running' as const }; },
    async fetchResult(jobId: string) { events.push(`fetch:${jobId}`); return rawResult([rawRow(3)]); },
    async stop() { /* nothing */ },
    async cleanup(jobId: string) { events.push(`cleanup:${jobId}:${statusOf(jobId)}`); },
    verifyHook() { return null; },
  };
}

interface Seen { jobId: string; kind: string; readingAtPrepare: number }

/** Own intake: pictures and PDFs, gates by a tag in the file, and a record of how many reads ran when each file was prepared. */
function buildIntake(gateBy: Record<string, Gate>, fail: Set<string>, seen: Seen[], readingNow: () => number): KuliahImportPorts['prepare'] {
  return async (bytes, workDir, jobId) => {
    const kind: 'png' | 'pdf' = has(bytes, '%PDF-') ? 'pdf' : 'png';
    for (const [tag, g] of Object.entries(gateBy)) if (has(bytes, tag)) await g.promise;
    for (const tag of fail) if (has(bytes, tag)) throw Object.assign(new Error('image_unreadable'), { code: 'image_unreadable', status: 400 });
    seen.push({ jobId, kind, readingAtPrepare: readingNow() });
    const path = join(workDir, 'page-1.png');
    writeFileSync(path, png());
    const pages: PortPage[] = [{ index: 1, mime: 'image/png', width: PAGE_W, height: PAGE_H, path }];
    return { kind, sha256: createHash('sha256').update(bytes).digest('hex'), pages, textLayer: null };
  };
}

describe('one surau at a time on the reader machine', () => {
  async function setup(gates: Record<string, Gate> = {}, fail: Set<string> = new Set()) {
    const seen: Seen[] = [];
    const reading = (): number => Number((rig!.db.prepare("SELECT COUNT(*) AS n FROM kuliah_import_jobs WHERE status = 'reading'").get() as { n: number }).n);
    const statusOf = (id: string): string => String((rig!.db.prepare('SELECT status FROM kuliah_import_jobs WHERE id = ?').get(id) as { status: string } | undefined)?.status);
    const reader = holdingReader(statusOf);
    rig = await buildRig({
      reader: reader as never,
      prepare: buildIntake(gates, fail, seen, () => reading()),
    });
    return { seen, reader, statusOf, reading };
  }

  // While a read runs, a PDF stays `received` and kickPrepare leaves it out (an empty run must not ask for a new round at
  // once, again and again); the round after the read ends takes it.
  it('a PDF is not prepared while a read runs: it stays queued, and is prepared once the read has ended', async () => {
    const { seen, reader, statusOf } = await setup();
    const a = await rig!.upload(rig!.media, tagged('A-PNG'));
    await rig!.drive(3);
    expect(statusOf(a.json.job.id)).toBe('reading');
    const b = await rig!.upload(rig!.other, pdfOf('B-PDF'));
    expect(b.status).toBe(202);
    await rig!.drive(4);
    // the other surau's PDF was not opened while the first surau's read ran
    expect(statusOf(b.json.job.id)).toBe('queued');
    expect(rig!.db.prepare('SELECT stage FROM kuliah_import_jobs WHERE id = ?').get(b.json.job.id)).toMatchObject({ stage: 'received' });
    expect(seen.map((s) => s.kind)).toEqual(['png']);
    // the read ends; now the PDF is prepared (with no read running) and read in its turn
    reader.finish.add(reader.runOfJob.get(a.json.job.id)!);
    await rig!.drive(6);
    expect(statusOf(a.json.job.id)).toBe('ready');
    const pdfSeen = seen.find((s) => s.kind === 'pdf');
    expect(pdfSeen, 'the pdf was prepared').toBeDefined();
    expect(pdfSeen!.readingAtPrepare).toBe(0);
    expect(statusOf(b.json.job.id)).not.toBe('failed');
  });

  it('no read starts while a PDF intake runs (two suraus, interleaved)', async () => {
    const g = { 'WARM-UP': gate(), 'B-PDF': gate() };
    const { seen, reader, statusOf } = await setup(g, new Set(['WARM-UP']));
    // a first file holds the intake lane; the PDF and a picture of two suraus wait behind it and are taken in one batch
    const first = await rig!.upload(rig!.media, tagged('WARM-UP'));
    expect(first.status).toBe(202);
    rig!.db.prepare('INSERT OR IGNORE INTO suraus (id, name, created_at, created_by) VALUES (?, ?, ?, ?)').run('zcharlie-surau', 'Surau Contoh C', new Date().toISOString(), 'test');
    const third = await loginAs(rig!.app, 'media', TEST_PIN, 'zcharlie-surau');
    const pdf = await rig!.upload(rig!.other, pdfOf('B-PDF'));
    expect(pdf.status).toBe(202);
    const pic = await rig!.upload(third, tagged('C-PNG'));
    expect(pic.status).toBe(202);
    g['WARM-UP'].open();
    // the picture is prepared (the PDF is held open): it must not be read while the PDF intake runs
    for (let i = 0; i < 40 && !seen.some((s) => s.kind === 'png'); i++) await tick();
    expect(seen.map((s) => s.kind)).toEqual(['png']);
    const p = rig!.app.kuliahImport.pipeline!;
    for (let i = 0; i < 3; i++) { await p.tick(); await tick(); }
    expect(statusOf(pic.json.job.id)).toBe('queued');
    expect(reader.events.filter((e) => e.startsWith('start:'))).toEqual([]);
    // the PDF intake ends: the picture's read starts
    g['B-PDF'].open();
    await p.settled();
    await rig!.drive(3);
    // one read starts (whichever of the two queued jobs is first in line), never two
    const reading = [pic, pdf].filter((j) => statusOf(j.json.job.id) === 'reading');
    expect(reading).toHaveLength(1);
    expect(reader.events.filter((e) => e.startsWith('start:'))).toHaveLength(1);
  });

  it('the reader folder is cleared before the job leaves reading', async () => {
    const { reader, statusOf } = await setup();
    const a = await rig!.upload(rig!.media, tagged('A-PNG'));
    await rig!.drive(3);
    expect(statusOf(a.json.job.id)).toBe('reading');
    reader.finish.add(reader.runOfJob.get(a.json.job.id)!);
    await rig!.drive(3);
    expect(statusOf(a.json.job.id)).toBe('ready');
    const id: string = a.json.job.id;
    // the clean-up saw the job still in `reading`, and it came after the result was fetched
    expect(reader.events.filter((e) => e.includes(id))).toEqual([`start:${id}`, `fetch:${id}`, `cleanup:${id}:reading`]);
  });
});
