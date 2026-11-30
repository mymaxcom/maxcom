import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { makeJobDir, writeJobFile } from '../src/kuliahImport/files.ts';
import { IntakeError, prepareFile } from '../src/kuliahImport/intake.ts';
import { putItem } from '../src/content/store.ts';
import { createSurau, deleteEmptySurau, surauUsage } from '../src/surau/registry.ts';
import { ImportPipeline } from '../src/kuliahImport/pipeline.ts';
import { FakeReader, ReaderError } from '../src/kuliahImport/reader.ts';
import { TEST_PIN, loginAs } from './authHelpers.ts';
import { insertJob, insertUsage, newJobId } from '../src/kuliahImport/store.ts';
import { FakeService, hookHeaders, runEvent, wiredRig } from './security/kuliahFixtures.ts';
import { PAGE_H, PAGE_W, SURAU_A, SURAU_B, buildRig, png, putPenceramah, rawRow, setMaghrib } from './support/kuliahImportRig.ts';
import type { Rig } from './support/kuliahImportRig.ts';

/** Fixes of the 2026.11.16 gate for the timetable import (server side). */

let rig: Rig | null = null;
afterEach(async () => {
  await rig?.close();
  rig = null;
});

const OFF_FILE = 'kuliah-import.off';
/** A job straight in the tables, received and idle (no upload route, so no round has started on it yet). */
function seedReceived(r: Rig, surau = SURAU_A): string {
  const id = newJobId();
  const body = png();
  const user = r.db.prepare('SELECT id FROM users LIMIT 1').get() as { id: string };
  const now = new Date(r.clock.ms);
  insertJob(r.db, { surauId: surau, id, fileName: 'jadual.png', kind: 'png', sha256: createHash('sha256').update(body).digest('hex'), bytes: body.length, createdBy: user.id, deviceId: null, now });
  insertUsage(r.db, surau, id, now);
  writeJobFile(makeJobDir(r.dir, surau, id), 'source.bin', body);
  return id;
}
const jobRow = (r: Rig, id: string): Record<string, any> => r.db.prepare('SELECT * FROM kuliah_import_jobs WHERE id = ?').get(id) as Record<string, any>;

describe('N1: a job is marked before its file is decoded, and the off switch stops the pipeline', () => {
  it('marks the job as started before the decode runs', async () => {
    const seen: Array<string | null> = [];
    rig = await buildRig({
      prepare: async (bytes, workDir, jobId) => {
        seen.push(jobRow(rig!, jobId).usage_json as string | null);
        const path = join(workDir, 'page-1.png');
        writeFileSync(path, png());
        return { kind: 'png', sha256: createHash('sha256').update(bytes).digest('hex'), pages: [{ index: 1, mime: 'image/png', width: PAGE_W, height: PAGE_H, path }], textLayer: null };
      },
    });
    const up = await rig.upload(rig.media, png());
    expect(up.status).toBe(202);
    await rig.drive();
    expect(seen).toHaveLength(1);
    expect(JSON.parse(seen[0]!)).toMatchObject({ intake: 'started' });
  });

  it('never decodes again a job that was marked and left idle (a crash during the decode)', async () => {
    rig = await buildRig();
    const id = seedReceived(rig);
    // what a process that died inside the decode leaves behind
    rig.db.prepare("UPDATE kuliah_import_jobs SET usage_json = ? WHERE id = ?").run(JSON.stringify({ attempts: 0, intake: 'started' }), id);
    await rig.drive();
    expect(rig.prepared).toHaveLength(0);
    const row = jobRow(rig, id);
    expect(row.status).toBe('failed');
    expect(row.failure_code).toBe('image_unreadable');
  });

  it('prepares and starts nothing while the off file exists, and carries on when it is removed', async () => {
    rig = await buildRig();
    const id = seedReceived(rig);
    writeFileSync(join(rig.dir, OFF_FILE), '');
    await rig.drive();
    expect(rig.prepared).toHaveLength(0);
    expect(jobRow(rig, id)).toMatchObject({ status: 'queued', stage: 'received' });
    rmSync(join(rig.dir, OFF_FILE), { force: true });
    await rig.drive();
    expect(rig.prepared).toHaveLength(1);
    expect(jobRow(rig, id).status).toBe('ready');
  });
});


/** What a prepare returns for a one page picture (the fake intake's own shape). */
async function onePage(bytes: Buffer, workDir: string, extra: { textLayer?: string | null } = {}) {
  const path = join(workDir, 'page-1.png');
  writeFileSync(path, png());
  return { kind: 'png' as const, sha256: createHash('sha256').update(bytes).digest('hex'), pages: [{ index: 1, mime: 'image/png' as const, width: PAGE_W, height: PAGE_H, path }], textLayer: extra.textLayer ?? null };
}

describe('Q2 + M1: one job never stalls the import of the others', () => {
  it('a job whose file cannot even be read ends as unreadable and the next surau still gets its read', async () => {
    rig = await buildRig();
    const a = seedReceived(rig);
    // the work file is a folder: reading it throws before any decode starts
    rmSync(join(rig.dir, 'kuliah-import', SURAU_A, a, 'source.bin'));
    mkdirSync(join(rig.dir, 'kuliah-import', SURAU_A, a, 'source.bin'));
    rig.advance(1000); // the job of surau A is the oldest
    const b = await rig.upload(rig.other, png());
    await rig.drive();
    expect(jobRow(rig, a)).toMatchObject({ status: 'failed', failure_code: 'image_unreadable' });
    expect(jobRow(rig, b.json.job.id).status).toBe('ready');
  });

  it('a read starts and ends while another file is still being prepared', async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((r) => { release = r; });
    rig = await buildRig({
      prepare: async (bytes, workDir) => {
        if (workDir.includes(SURAU_B)) await gate; // the file of surau B stays in its prepare
        return onePage(bytes, workDir);
      },
    });
    const a = await rig.upload(rig.media, png());
    rig.advance(1000); // A is the older job, so the old loop prepared it first and then waited on B
    const b = await rig.upload(rig.other, png());
    const p = rig.app.kuliahImport.pipeline!;
    for (let i = 0; i < 6; i += 1) {
      await Promise.race([p.tick(), new Promise((r) => setTimeout(r, 300))]);
      await new Promise((r) => setTimeout(r, 50));
      rig.advance(6000);
    }
    expect(jobRow(rig, a.json.job.id)).toMatchObject({ status: 'ready' });
    expect(jobRow(rig, b.json.job.id)).toMatchObject({ status: 'queued', stage: 'received' });
    release();
    await rig.drive();
    expect(jobRow(rig, b.json.job.id).status).toBe('ready');
  });

  it('a file that takes longer than its budget fails its job (a PDF as a timeout) and frees the pipeline', async () => {
    let settle: () => void = () => undefined;
    rig = await buildRig({
      pdf: true, prepareBudgetMs: 150, pdfHoldCapMs: 60_000,
      prepare: async (bytes, workDir) => {
        if (bytes.includes('%PDF-')) return new Promise((_, reject) => { settle = () => reject(new Error('late')); });
        return onePage(bytes, workDir);
      },
    });
    const reader = rig.reader as FakeReader;
    const slow = await rig.upload(rig.media, Buffer.from('%PDF-1.4 hostile'));
    const fine = await rig.upload(rig.other, png());
    await new Promise((r) => setTimeout(r, 400));
    await rig.drive();
    expect(jobRow(rig, slow.json.job.id)).toMatchObject({ status: 'failed', failure_code: 'pdf_timeout' });
    // the budget ran out but the PDF work still runs on the reader machine: no read starts yet
    expect(jobRow(rig, fine.json.job.id).status).toBe('queued');
    expect(reader.calls.some((c) => c.startsWith('start'))).toBe(false);
    // the work ends: the machine is free and the other surau's picture is read
    settle();
    await new Promise((r) => setTimeout(r, 20));
    await rig.drive();
    expect(jobRow(rig, fine.json.job.id).status).toBe('ready');
    expect(reader.calls.some((c) => c.startsWith('start'))).toBe(true);
  });

  it('a PDF whose work never ends frees the machine when the hold cap passes, with a log line', async () => {
    const lines = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      rig = await buildRig({
        pdf: true, prepareBudgetMs: 100, pdfHoldCapMs: 500,
        prepare: async (bytes, workDir) => {
          if (bytes.includes('%PDF-')) return new Promise(() => undefined);
          return onePage(bytes, workDir);
        },
      });
      const reader = rig.reader as FakeReader;
      const slow = await rig.upload(rig.media, Buffer.from('%PDF-1.4 hostile'));
      const fine = await rig.upload(rig.other, png());
      await new Promise((r) => setTimeout(r, 250));
      await rig.drive();
      expect(jobRow(rig, slow.json.job.id)).toMatchObject({ status: 'failed', failure_code: 'pdf_timeout' });
      expect(jobRow(rig, fine.json.job.id).status).toBe('queued');
      expect(reader.calls.some((c) => c.startsWith('start'))).toBe(false);
      await new Promise((r) => setTimeout(r, 450));
      await rig.drive();
      expect(jobRow(rig, fine.json.job.id).status).toBe('ready');
      expect(lines.mock.calls.some((a) => String(a[0]).includes('hold cap'))).toBe(true);
    } finally {
      lines.mockRestore();
    }
  });

  it('a surau may start at most 6 PDF reads in 10 minutes', async () => {
    rig = await buildRig({ pdf: true });
    const pdf = Buffer.from('%PDF-1.4 jadual');
    const codes: number[] = [];
    for (let i = 0; i < 7; i += 1) {
      const up = await rig.upload(rig.media, pdf);
      codes.push(up.status);
      await rig.drive(2);
    }
    expect(codes.slice(0, 6)).toEqual([202, 202, 202, 202, 202, 202]);
    expect(codes[6]).toBe(429);
  });

  it('counts the refused files of a surau in the day once the first 3 are used', async () => {
    rig = await buildRig({ prepare: async () => { throw Object.assign(new Error('image_unreadable'), { code: 'image_unreadable', status: 400 }); } });
    const used = (): number => Number((rig!.db.prepare('SELECT COUNT(*) AS n FROM kuliah_import_usage WHERE surau_id = ?').get(SURAU_A) as { n: number }).n);
    const seen: number[] = [];
    for (let i = 0; i < 5; i += 1) {
      const up = await rig.upload(rig.media, png());
      expect(up.status).toBe(202);
      await rig.drive(2);
      seen.push(used());
    }
    expect(seen).toEqual([0, 0, 0, 1, 2]);
  });
});

describe('M2: the intake cap is what the reader needs', () => {
  const header = (w: number, h: number): Buffer => {
    const b = Buffer.alloc(33);
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(b, 0);
    b.writeUInt32BE(13, 8);
    b.write('IHDR', 12, 'latin1');
    b.writeUInt32BE(w, 16);
    b.writeUInt32BE(h, 20);
    return b;
  };
  const codeOf = async (w: number, h: number): Promise<string> => {
    const dir = mkdtempSync(join(tmpdir(), 'ki-cap-'));
    try {
      await prepareFile(header(w, h), dir, 'abcdefghij0123456789', { pdf: null });
      return 'accepted';
    } catch (e) {
      return e instanceof IntakeError ? e.code : String(e);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  };

  it('refuses a side over 4096 px and a picture over 12 megapixels from the header alone', async () => {
    expect(await codeOf(4097, 100)).toBe('image_too_large');
    expect(await codeOf(4000, 3100)).toBe('image_too_large');
  });
  it('lets a 12 megapixel header through to the decode (which then fails on the empty body)', async () => {
    expect(await codeOf(4000, 3000)).toBe('image_unreadable');
  });
});

describe('M3: one read at a time on the reader machine', () => {
  it('a second surau waits while a first read is running', async () => {
    rig = await buildRig({ script: { pollStates: [{ state: 'running' }] } });
    const a = await rig.upload(rig.media, png());
    rig.advance(1000);
    const b = await rig.upload(rig.other, png());
    await rig.drive(4);
    const status = (id: string): string => String(jobRow(rig!, id).status);
    expect([status(a.json.job.id), status(b.json.job.id)].sort()).toEqual(['queued', 'reading']);
    expect(Number((rig.db.prepare("SELECT COUNT(*) AS n FROM kuliah_import_jobs WHERE status = 'reading'").get() as { n: number }).n)).toBe(1);
  });

  it('a result.json that is a link on the reader machine is never read: the job ends as failed', async () => {
    const svc = new FakeService();
    svc.links.add('/result.json');
    rig = await wiredRig(svc);
    const up = await rig.upload(rig.media, png());
    expect(up.status).toBe(202);
    await rig.drive();
    expect(jobRow(rig, up.json.job.id)).toMatchObject({ status: 'failed', failure_code: 'result_missing' });
    expect(svc.checks.some((c) => c.includes('-L') && String(c[2]).endsWith('/result.json'))).toBe(true);
    // the same job with a regular file is read
    svc.links.clear();
    const ok = await rig.upload(rig.other, png());
    await rig.drive();
    expect(jobRow(rig, ok.json.job.id).status).toBe('ready');
  });
});

describe('Q8: what confirm calls a duplicate', () => {
  const row = (id: string, over: Record<string, unknown> = {}) => ({
    id, date: '2026-12-04', slot: 'maghrib', time: '19:25', label: 'Kuliah', topic: 'Fiqh', lecturer: { id: 'p-ali' }, ...over,
  });
  const confirm = async (r: Rig, job: Record<string, any>, rows: unknown[]) =>
    r.call(r.media, 'POST', `/api/kuliah/import/jobs/${job.id}/confirm`, { sha256: job.sha256, newLecturers: [], rows });
  const store = (r: Rig, over: Record<string, unknown>) =>
    putItem(r.db, 'kuliah', { date: '2026-12-04', slot: 'maghrib', time: '19:25', label: 'Kuliah', penceramahId: 'p-ali', status: 'aktif', ...over }, 'user:test', undefined, SURAU_A);

  it('a cancelled (batal) lecture of the same date, slot and lecturer does not block the new one', async () => {
    rig = await buildRig();
    putPenceramah(rig, SURAU_A, 'p-ali', 'Ustaz Ahmad bin Ali');
    const job = await rig.readyJob(rig.media, [rawRow(4)]);
    store(rig, { status: 'batal' });
    const res = await confirm(rig, job, [row('r1')]);
    expect(res.status).toBe(200);
    expect(res.json).toMatchObject({ lectures: 1, skippedDuplicate: 0 });
  });

  it('a live lecture of the same date, slot and lecturer is still a duplicate', async () => {
    rig = await buildRig();
    putPenceramah(rig, SURAU_A, 'p-ali', 'Ustaz Ahmad bin Ali');
    const job = await rig.readyJob(rig.media, [rawRow(4)]);
    store(rig, {});
    const res = await confirm(rig, job, [row('r1')]);
    expect(res.status).toBe(409);
    expect(res.json.code).toBe('nothing_to_save');
  });

  it('two "lain" lectures of one lecturer on one day with different times are both saved; the same time is a duplicate', async () => {
    rig = await buildRig();
    putPenceramah(rig, SURAU_A, 'p-ali', 'Ustaz Ahmad bin Ali');
    const job = await rig.readyJob(rig.media, [rawRow(4), rawRow(4, { topic: 'Kedua' }), rawRow(4, { topic: 'Ketiga' })]);
    store(rig, { slot: 'lain', time: '10:00' });
    // a stored 10:00 and a new 11:00 and a repeated 11:00 inside the list
    const res = await confirm(rig, job, [row('r1', { slot: 'lain', time: '11:00' }), row('r2', { slot: 'lain', time: '10:00' }), row('r3', { slot: 'lain', time: '11:00' })]);
    expect(res.status).toBe(200);
    expect(res.json).toMatchObject({ lectures: 1, skippedDuplicate: 2 });
    const times = rig.db.prepare("SELECT json FROM content_items WHERE surau_id = ? AND kind = 'kuliah'").all(SURAU_A).map((x) => JSON.parse(String(x.json)).time).sort();
    expect(times).toEqual(['10:00', '11:00']);
  });

  it('the draft the job keeps follows the same rule for a stored cancelled or later "lain" lecture', async () => {
    rig = await buildRig();
    putPenceramah(rig, SURAU_A, 'p-ali', 'Ustaz Ahmad bin Ali');
    setMaghrib(rig.db, SURAU_A, '2026-12-04', '19:25');
    store(rig, { status: 'batal' });
    store(rig, { slot: 'lain', time: '10:00' });
    const job = await rig.readyJob(rig.media, [rawRow(4, { label: 'Kuliah Maghrib' }), rawRow(4, { label: 'Kuliah', timeText: '11:00' })]);
    const rows = job.draft.rows as Array<{ state: string; slot: string; duplicateOf: string | null }>;
    expect(rows.map((r) => r.state)).toEqual(['ok', 'ok']);
    expect(rows[1]).toMatchObject({ slot: 'lain', duplicateOf: null });
  });
});

describe('Q4: a start that fails before a run exists gives the read back', () => {
  const used = (r: Rig): number => Number((r.db.prepare('SELECT COUNT(*) AS n FROM kuliah_import_usage WHERE surau_id = ?').get(SURAU_A) as { n: number }).n);

  it('a reader that is down at the start does not use up the day', async () => {
    rig = await buildRig({ script: { startError: new ReaderError('reader_unavailable') } });
    const up = await rig.upload(rig.media, png());
    await rig.drive();
    expect(jobRow(rig, up.json.job.id)).toMatchObject({ status: 'failed', failure_code: 'reader_unavailable' });
    expect(used(rig)).toBe(0);
  });

  it('a reader that is busy, over its limit or out of credit at the start does not use up the day either', async () => {
    for (const code of ['reader_busy', 'reader_limit', 'reader_credit'] as const) {
      rig = await buildRig({ script: { startError: new ReaderError(code) } });
      const up = await rig.upload(rig.media, png());
      await rig.drive();
      expect(jobRow(rig, up.json.job.id).status, code).toBe('failed');
      expect(used(rig), code).toBe(0);
      await rig.close();
      rig = null;
    }
  });

  it('a start that fails for another reason keeps the usage row', async () => {
    rig = await buildRig({ script: { startError: new ReaderError('reader_failed') } });
    const up = await rig.upload(rig.media, png());
    await rig.drive();
    expect(jobRow(rig, up.json.job.id).status).toBe('failed');
    expect(used(rig)).toBe(1);
  });

  it('a run that was made and then failed keeps its usage row', async () => {
    rig = await buildRig({ script: { pollStates: [{ state: 'failed', code: 'reader_failed' }] } });
    const up = await rig.upload(rig.media, png());
    await rig.drive();
    expect(jobRow(rig, up.json.job.id).status).toBe('failed');
    expect(used(rig)).toBe(1);
  });
});

describe('Q5: a failing sweep or background task never ends the process', () => {
  it('a rejecting sweep (timer and first run) is logged, not an unhandled rejection', async () => {
    rig = await buildRig();
    const unhandled: unknown[] = [];
    const onUnhandled = (e: unknown): void => { unhandled.push(e); };
    process.on('unhandledRejection', onUnhandled);
    const logs: string[] = [];
    try {
      const p = new ImportPipeline({
        db: rig.db, dataDir: rig.dir, now: () => new Date(rig!.clock.ms), tickMs: 3_600_000, sweepMs: 20, log: (l) => { logs.push(l); },
        ports: { sniff: () => 'png', prepare: async () => { throw new Error('unused'); }, reader: null, crop: () => null, pdf: false },
      });
      vi.spyOn(p, 'sweep').mockRejectedValue(new Error('boom'));
      p.start();
      await new Promise((r) => setTimeout(r, 120));
      p.stop();
      await p.settled();
    } finally {
      process.off('unhandledRejection', onUnhandled);
    }
    expect(unhandled).toEqual([]);
    expect(logs.filter((l) => l.includes('background task failed')).length).toBeGreaterThanOrEqual(2);
  });
});

describe('Q6: a pushed live notice does not make a surau non-empty', () => {
  it('an otherwise empty surau with a live notice is empty and can be deleted, notice and all', async () => {
    rig = await buildRig();
    const s = createSurau(rig.db, { name: 'Kosong dengan notis' }, 'test');
    rig.db.prepare('INSERT INTO live_notice (surau_id, json, updated_at) VALUES (?, ?, ?)').run(s.id, '{"text":"x"}', new Date().toISOString());
    expect(surauUsage(rig.db, s.id)).toEqual({ counts: {}, empty: true });
    deleteEmptySurau(rig.db, s.id, 'test');
    expect(Number((rig.db.prepare('SELECT COUNT(*) AS n FROM live_notice WHERE surau_id = ?').get(s.id) as { n: number }).n)).toBe(0);
  });
});

describe('Q7: a redelivered hook is answered 204 and a failed insert does not lose the delivery', () => {
  it('the same verified delivery id answers 204 every time and acts once', async () => {
    const svc = new FakeService();
    svc.statuses = ['running'];
    rig = await wiredRig(svc);
    const up = await rig.upload(rig.media, png());
    await rig.drive(2, 0);
    const ts = Math.floor(rig.clock.ms / 1000);
    const body = runEvent('run_wired_1', 'run.failed');
    const post = () => rig!.app.inject({ method: 'POST', url: '/api/hooks/reader', headers: hookHeaders('msg_redeliver', ts, body), payload: body });
    expect((await post()).statusCode).toBe(204);
    expect((await post()).statusCode).toBe(204);
    await rig.app.kuliahImport.pipeline!.settled();
    expect(jobRow(rig, up.json.job.id).status).toBe('failed');
    expect(Number((rig.db.prepare('SELECT COUNT(*) AS n FROM kuliah_import_hooks').get() as { n: number }).n)).toBe(1);
  });

  it('a delivery whose database insert failed is accepted when it is sent again', async () => {
    const svc = new FakeService();
    svc.statuses = ['running'];
    rig = await wiredRig(svc);
    const up = await rig.upload(rig.media, png());
    await rig.drive(2, 0);
    const ts = Math.floor(rig.clock.ms / 1000);
    const body = runEvent('run_wired_1', 'run.failed');
    const post = () => rig!.app.inject({ method: 'POST', url: '/api/hooks/reader', headers: hookHeaders('msg_retry', ts, body), payload: body });
    rig.db.exec('ALTER TABLE kuliah_import_hooks RENAME TO kuliah_import_hooks_away');
    expect((await post()).statusCode).toBe(401); // the insert failed: the sender is told to try again
    rig.db.exec('ALTER TABLE kuliah_import_hooks_away RENAME TO kuliah_import_hooks');
    expect((await post()).statusCode).toBe(204);
    await rig.app.kuliahImport.pipeline!.settled();
    expect(jobRow(rig, up.json.job.id).status).toBe('failed');
  });
});

describe('Q9: work folders of jobs that are gone or over are swept', () => {
  it('removes a folder with no job row and one of a confirmed job, keeps a live job and a young folder', async () => {
    rig = await buildRig();
    const base = join(rig.dir, 'kuliah-import', SURAU_A);
    const make = (id: string): string => { const d = join(base, id); mkdirSync(d, { recursive: true }); writeFileSync(join(d, 'source.bin'), 'x'); return d; };
    const live = seedReceived(rig);
    const orphan = make('orphan00000000000001');
    const confirmedId = seedReceived(rig);
    rig.db.prepare("UPDATE kuliah_import_jobs SET status = 'confirmed' WHERE id = ?").run(confirmedId);
    const young = make('young000000000000001');
    const old = new Date(rig.clock.ms - 30 * 60_000);
    for (const d of [orphan, join(base, confirmedId), join(base, live)]) utimesSync(d, old, old);
    utimesSync(young, new Date(rig.clock.ms), new Date(rig.clock.ms));
    await rig.app.kuliahImport.pipeline!.sweep();
    expect(existsSync(orphan)).toBe(false);
    expect(existsSync(join(base, confirmedId))).toBe(false);
    expect(existsSync(join(base, live))).toBe(true);
    expect(existsSync(young)).toBe(true);
  });
});

describe('L2 + L3: files of a job that cannot be retried are removed, and a refused PDF is cleaned on the reader machine', () => {
  it('a failure the member cannot retry removes the local files at once; a retryable one keeps them', async () => {
    rig = await buildRig({ script: { pollStates: [{ state: 'failed', code: 'no_timetable' as never }] } });
    const a = await rig.upload(rig.media, png());
    await rig.drive();
    expect(jobRow(rig, a.json.job.id)).toMatchObject({ status: 'failed', failure_code: 'no_timetable' });
    expect(existsSync(join(rig.dir, 'kuliah-import', SURAU_A, a.json.job.id))).toBe(false);
    await rig.close();
    rig = await buildRig({ script: { pollStates: [{ state: 'failed', code: 'reader_failed' }] } });
    const b = await rig.upload(rig.media, png());
    await rig.drive();
    expect(jobRow(rig, b.json.job.id)).toMatchObject({ status: 'failed', failure_code: 'reader_failed' });
    expect(existsSync(join(rig.dir, 'kuliah-import', SURAU_A, b.json.job.id))).toBe(true);
  });

  it('a PDF refused at intake has its folder on the reader machine removed', async () => {
    rig = await buildRig({ pdf: true, prepare: async () => { throw Object.assign(new Error('pdf_unreadable'), { code: 'pdf_unreadable', status: 400 }); } });
    const up = await rig.upload(rig.media, Buffer.from('%PDF-1.4 rosak'));
    await rig.drive();
    expect(jobRow(rig, up.json.job.id)).toMatchObject({ status: 'failed', failure_code: 'pdf_unreadable' });
    const calls = (rig.reader as unknown as { calls: string[] }).calls;
    expect(calls).toContain(`cleanup:${up.json.job.id}:0`);
  });

  it('a picture refused at intake makes no call to the reader machine', async () => {
    rig = await buildRig({ prepare: async () => { throw Object.assign(new Error('image_unreadable'), { code: 'image_unreadable', status: 400 }); } });
    const up = await rig.upload(rig.media, png());
    await rig.drive();
    expect(jobRow(rig, up.json.job.id).status).toBe('failed');
    expect((rig.reader as unknown as { calls: string[] }).calls.filter((c) => c.startsWith('cleanup'))).toEqual([]);
  });
});

describe('L4: the global upload body cap is not three accounts', () => {
  it('five suraus holding two slow bodies each (10 bodies) are all admitted', async () => {
    rig = await buildRig();
    const extra = ['zcharlie-surau', 'zdelta-surau', 'zecho-surau'];
    for (const id of extra) rig.db.prepare('INSERT OR IGNORE INTO suraus (id, name, created_at, created_by) VALUES (?, ?, ?, ?)').run(id, `Surau ${id}`, new Date().toISOString(), 'test');
    const logins = [rig.media, rig.other, ...(await Promise.all(extra.map((id) => loginAs(rig!.app, 'media', TEST_PIN, id))))];
    let release: () => void = () => undefined;
    const gate = new Promise<void>((r) => { release = r; });
    const slow = (): Readable => {
      let sent = false;
      return new Readable({
        async read() {
          if (!sent) { sent = true; this.push(Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(64 * 1024)])); return; }
          await gate;
          this.push(null);
        },
      });
    };
    const early: number[] = [];
    const calls = logins.flatMap((who) => [0, 1].map(() => rig!.app.inject({
      method: 'POST', url: '/api/kuliah/import/jobs', headers: { ...who.headers, 'content-type': 'application/octet-stream', 'transfer-encoding': 'chunked' }, payload: slow(),
    }).then((r) => { early.push(r.statusCode); return r.statusCode; })));
    await new Promise((r) => setTimeout(r, 1200));
    const turnedAway = early.filter((s) => s === 503).length;
    release();
    await Promise.all(calls);
    expect(turnedAway).toBe(0);
  }, 60_000);
});
