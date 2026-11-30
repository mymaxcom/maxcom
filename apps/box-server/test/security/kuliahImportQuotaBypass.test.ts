import { existsSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { putFeature } from '../../src/settingsStore.ts';
import { ReaderError, FakeReader } from '../../src/kuliahImport/reader.ts';
import { TEST_PIN, loginAs } from '../authHelpers.ts';
import type { Login } from '../authHelpers.ts';
import { buildRig, png, SURAU_A, SURAU_B } from '../support/kuliahImportRig.ts';
import type { Rig } from '../support/kuliahImportRig.ts';
import { FakeService, pdfBytes, wiredRig } from './kuliahFixtures.ts';

/**
 * The limits an adversary leans on: parallel creates, two devices, cancel and retry loops, failed reads, the off file,
 * the global ceiling, the surau's time zone. Each test builds its own rig because the counts are the subject.
 */

let rig: Rig | null = null;
afterEach(async () => {
  vi.restoreAllMocks();
  await rig?.close();
  rig = null;
});

const usage = (r: Rig, surau = SURAU_A): number => Number(r.db.prepare('SELECT COUNT(*) AS n FROM kuliah_import_usage WHERE surau_id = ?').get(surau)!.n);
const jobs = (r: Rig, surau = SURAU_A): number => Number(r.db.prepare('SELECT COUNT(*) AS n FROM kuliah_import_jobs WHERE surau_id = ?').get(surau)!.n);

/** The same person with a fresh session (the clock was moved far ahead, so the first one went idle). */
async function fresh(r: Rig): Promise<Login> {
  const token = await r.media.relogin();
  return { ...r.media, headers: { authorization: `Bearer ${token}` } };
}

/** Uploads one picture as `who` and drives it to its end. */
async function one(r: Rig, who: Login): Promise<{ status: number; code?: string; headers: Record<string, any>; id?: string }> {
  const up = await r.upload(who, png());
  if (up.status === 202) await r.drive();
  return { status: up.status, code: up.json.code, headers: up.headers, id: up.json.job?.id };
}

describe('the day, the month and the ceiling', () => {
  it('11 uploads in a day through two devices: ten are taken, the eleventh is 429 limit_day with a Retry-After', async () => {
    rig = await buildRig();
    const second = await loginAs(rig.app, 'admin', TEST_PIN, SURAU_A);
    const seen: Array<number> = [];
    for (let i = 0; i < 10; i++) seen.push((await one(rig, i % 2 === 0 ? rig.media : second)).status);
    expect(seen).toEqual(Array(10).fill(202));
    const last = await one(rig, second);
    expect(last.status).toBe(429);
    expect(last.code).toBe('limit_day');
    expect(Number(last.headers['retry-after'])).toBeGreaterThan(0);
    expect(Number(last.headers['retry-after'])).toBeLessThanOrEqual(86_400);
    expect(usage(rig)).toBe(10);
    expect(jobs(rig)).toBe(10);
    const again = await one(rig, rig.media);
    expect(again.status).toBe(429);
  }, 120_000);

  it('15 creates fired at the same moment from two devices make one job and one usage row', async () => {
    rig = await buildRig();
    const second = await loginAs(rig.app, 'admin', TEST_PIN, SURAU_A);
    const all = await Promise.all(Array.from({ length: 15 }, (_, i) => rig!.upload(i % 2 === 0 ? rig!.media : second, png())));
    expect(all.filter((r) => r.status === 202)).toHaveLength(1);
    expect(all.filter((r) => r.status === 409).every((r) => r.json.code === 'busy')).toBe(true);
    expect(usage(rig)).toBe(1);
    expect(jobs(rig)).toBe(1);
  }, 60_000);

  it('a second create while the first is still queued or reading is busy and names the first, and costs nothing', async () => {
    rig = await buildRig({ script: { pollStates: [{ state: 'running' }] } });
    const a = await rig.upload(rig.media, png());
    expect(a.status).toBe(202);
    await rig.drive(1, 0);
    const b = await rig.upload(rig.media, png());
    expect(b.status).toBe(409);
    expect(b.json.code).toBe('busy');
    expect(b.json.detail.jobId).toBe(a.json.job.id);
    expect(usage(rig)).toBe(1);
    // surau B is not held back by A's job
    const c = await rig.upload(rig.other, png());
    expect(c.status).toBe(202);
  });

  it('41 in a month: the 40th is taken, the 41st is 429 limit_month, however many days it took', async () => {
    rig = await buildRig();
    const at = new Date(rig.clock.ms - 3 * 86_400_000).toISOString();
    for (let i = 0; i < 38; i++) rig.db.prepare('INSERT INTO kuliah_import_usage (surau_id, job_id, at) VALUES (?, ?, ?)').run(SURAU_A, `seed${String(i).padStart(16, '0')}`, at);
    expect((await one(rig, rig.media)).status).toBe(202);
    expect((await one(rig, rig.media)).status).toBe(202);
    const over = await one(rig, rig.media);
    expect(over.status).toBe(429);
    expect(over.code).toBe('limit_month');
    expect(usage(rig)).toBe(40);
  }, 60_000);

  it('the limit is the surau\'s: another surau at its own limit does not block this one, and this one does not borrow from it', async () => {
    rig = await buildRig();
    for (let i = 0; i < 10; i++) rig.db.prepare('INSERT INTO kuliah_import_usage (surau_id, job_id, at) VALUES (?, ?, ?)').run(SURAU_B, `seedb${String(i).padStart(15, '0')}`, new Date(rig.clock.ms).toISOString());
    expect((await one(rig, rig.other)).code).toBe('limit_day');
    expect((await one(rig, rig.media)).status).toBe(202);
  });

  it('the global ceiling stops every surau and is not a counted day of any one', async () => {
    rig = await buildRig({ globalPerDay: 2 });
    expect((await one(rig, rig.media)).status).toBe(202);
    expect((await one(rig, rig.other)).status).toBe(202);
    const a = await one(rig, rig.media);
    expect(a.status).toBe(503);
    expect(a.code).toBe('limit_global');
    const b = await one(rig, rig.other);
    expect(b.code).toBe('limit_global');
    expect(usage(rig) + usage(rig, SURAU_B)).toBe(2);
    expect(jobs(rig)).toBe(1);
  }, 60_000);

  it('a day at the end of the local day and the first minutes of the next: the count restarts at local midnight, not at UTC midnight', async () => {
    rig = await buildRig();
    // 23:59 in Kuala Lumpur on 27 Nov 2026 is 15:59 UTC
    rig.clock.ms = Date.parse('2026-11-27T15:53:00.000Z'); // ten uploads take about six clock minutes
    const me = await fresh(rig);
    for (let i = 0; i < 10; i++) expect((await one(rig, me)).status).toBe(202);
    const refused = await one(rig, me);
    expect(refused.status).toBe(429);
    // the Retry-After is the time to local midnight, which is about one minute away
    expect(Number(refused.headers['retry-after'])).toBeLessThanOrEqual(120);
    rig.clock.ms = Date.parse('2026-11-27T16:01:00.000Z');
    const next = await one(rig, me);
    expect(next.status).toBe(202);
  }, 120_000);
});

describe('loops that try to get the count back', () => {
  it('cancel then create, ten times: the file is not given back', async () => {
    rig = await buildRig({ script: { pollStates: [{ state: 'running' }] } });
    for (let i = 0; i < 10; i++) {
      const up = await rig.upload(rig.media, png());
      expect(up.status, `round ${i}`).toBe(202);
      const c = await rig.call(rig.media, 'POST', `/api/kuliah/import/jobs/${up.json.job.id}/cancel`);
      expect(c.status).toBe(200);
    }
    const eleventh = await rig.upload(rig.media, png());
    expect(eleventh.status).toBe(429);
    expect(eleventh.json.code).toBe('limit_day');
    expect(usage(rig)).toBe(10);
  }, 120_000);

  it('retry in a loop stops at two and never counts', async () => {
    const reader = new FakeReader({ startError: new ReaderError('reader_failed') });
    rig = await buildRig({ reader });
    const up = await rig.upload(rig.media, png());
    await rig.drive();
    const id: string = up.json.job.id;
    let ok = 0;
    let refused = 0;
    for (let i = 0; i < 12; i++) {
      const r = await rig.call(rig.media, 'POST', `/api/kuliah/import/jobs/${id}/retry`);
      if (r.status === 202) { ok += 1; await rig.drive(); } else { refused += 1; expect(r.status).toBe(409); expect(r.json.code).toBe('not_retryable'); }
    }
    expect(ok).toBe(2);
    expect(refused).toBe(10);
    expect(usage(rig)).toBe(1);
    expect(reader.calls.filter((c) => c.startsWith('start:'))).toHaveLength(3);
  }, 60_000);

  it('retry fired 10 times at once starts the reader once', async () => {
    const reader = new FakeReader({ startError: new ReaderError('reader_failed') });
    rig = await buildRig({ reader });
    const up = await rig.upload(rig.media, png());
    await rig.drive();
    const all = await Promise.all(Array.from({ length: 10 }, () => rig!.call(rig!.media, 'POST', `/api/kuliah/import/jobs/${up.json.job.id}/retry`)));
    expect(all.filter((r) => r.status === 202)).toHaveLength(1);
    await rig.drive();
    expect(reader.calls.filter((c) => c.startsWith('start:'))).toHaveLength(2);
    expect(usage(rig)).toBe(1);
  }, 60_000);

  it('a retry cannot be used to slip past another active job of the surau', async () => {
    const reader = new FakeReader({ startError: new ReaderError('reader_failed') });
    rig = await buildRig({ reader });
    const first = await rig.upload(rig.media, png());
    await rig.drive();
    // a second job is now waiting in the surau
    (reader as unknown as { script: { startError?: unknown } }).script.startError = undefined;
    (reader as unknown as { script: { pollStates: unknown[] } }).script.pollStates = [{ state: 'running' }];
    const second = await rig.upload(rig.media, png());
    expect(second.status).toBe(202);
    await rig.drive(1, 0);
    const r = await rig.call(rig.media, 'POST', `/api/kuliah/import/jobs/${first.json.job.id}/retry`);
    expect(r.status).toBe(409);
    expect(r.json.code).toBe('busy');
  }, 60_000);

  it('failed reads count: ten failing jobs use the day, and an unreadable picture does not', async () => {
    rig = await buildRig({ reader: new FakeReader({ startError: new ReaderError('reader_failed') }) });
    for (let i = 0; i < 10; i++) expect((await one(rig, rig.media)).status).toBe(202);
    expect(usage(rig)).toBe(10);
    expect((await one(rig, rig.media)).code).toBe('limit_day');
  }, 120_000);

  it('a file refused before its job (wrong type, empty) never uses the day; a picture refused at intake is free for the first 3 of the day only', async () => {
    rig = await buildRig({
      prepare: async () => { throw Object.assign(new Error('image_unreadable'), { code: 'image_unreadable', status: 400 }); },
    });
    for (let i = 0; i < 12; i++) {
      const up = await rig.upload(rig.media, png());
      expect(up.status, `round ${i}`).toBe(202);
      await rig.drive();
    }
    expect((await rig.upload(rig.media, Buffer.from('not a picture'))).status).toBe(400);
    expect((await rig.upload(rig.media, Buffer.alloc(0))).status).toBe(400);
    // 12 refused pictures: the first 3 are free, the other 9 keep their usage row (bounds the decode work a surau can cause)
    expect(usage(rig)).toBe(9);
    expect((await rig.call(rig.media, 'GET', '/api/kuliah/import/state')).json.quota.dayUsed).toBe(9);
  }, 120_000);
});

describe('the off file', () => {
  it('stops create, retry and the state at once and starts again without a restart; a job already ready can still be confirmed', async () => {
    rig = await buildRig();
    const ready = await rig.readyJob(rig.media);
    const off = join(rig.dir, 'kuliah-import.off');
    writeFileSync(off, '');
    try {
      const a = await rig.upload(rig.media, png());
      expect(a.status).toBe(503);
      expect(a.json.code).toBe('feature_off');
      expect((await rig.call(rig.media, 'GET', '/api/kuliah/import/state')).json.enabled).toBe(false);
      const r = await rig.call(rig.media, 'POST', `/api/kuliah/import/jobs/${ready.id}/retry`);
      expect(r.status).toBe(503);
      expect(usage(rig)).toBe(1);
      expect(jobs(rig)).toBe(1);
    } finally {
      rmSync(off, { force: true });
    }
    expect(existsSync(off)).toBe(false);
    expect((await rig.upload(rig.media, png())).status).toBe(202);
  }, 60_000);
});

describe('the surau\'s time zone as a lever', () => {
  // KNOWN WEAKNESS (finding K1, low): the day window is cut at local midnight of the zone in force NOW, so a
  // Pentadbir who changes the zone moves the window start later than the earlier uploads and gets the day back.
  // The test states the safe behaviour and is marked as failing on purpose until the day is counted as a rolling
  // window or the zone change is taken into account.
  it.fails('changing the surau time zone does not give the day back', async () => {
    rig = await buildRig();
    rig.clock.ms = Date.parse('2026-11-27T16:40:00.000Z'); // 00:40 on 28 Nov in Kuala Lumpur
    const me = await fresh(rig);
    for (let i = 0; i < 10; i++) expect((await one(rig, me)).status).toBe(202);
    rig.clock.ms = Date.parse('2026-11-27T17:30:00.000Z');
    expect((await one(rig, me)).status).toBe(429);
    // Bangkok's midnight (17:00 UTC) lies between the uploads and now, so its day window starts after them
    putFeature(rig.db, 'location', { timezone: 'Asia/Bangkok' }, 'user:test', undefined, SURAU_A);
    expect((await one(rig, me)).status).toBe(429);
  }, 120_000);

  it('a zone that is not a zone falls back to Kuala Lumpur and cannot break the check', async () => {
    rig = await buildRig();
    rig.db.prepare("INSERT OR REPLACE INTO settings (surau_id, feature, json, updated_at, updated_by) VALUES (?, 'location', ?, ?, 'test')").run(SURAU_A, JSON.stringify({ timezone: '../../etc/passwd' }), new Date().toISOString());
    const st = await rig.call(rig.media, 'GET', '/api/kuliah/import/state');
    expect(st.status).toBe(200);
    expect((await one(rig, rig.media)).status).toBe(202);
  }, 60_000);

  it('the day count of one surau does not move when another surau changes its zone', async () => {
    rig = await buildRig();
    expect((await one(rig, rig.media)).status).toBe(202);
    putFeature(rig.db, 'location', { timezone: 'Pacific/Kiritimati' }, 'user:test', undefined, SURAU_B);
    expect((await rig.call(rig.media, 'GET', '/api/kuliah/import/state')).json.quota.dayUsed).toBe(1);
  }, 60_000);
});

describe('refused files in a flood: the request limiter', () => {
  let svc: FakeService;
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    svc = new FakeService();
    svc.pdfinfoExit = 1;
    svc.pdfinfoStderr = 'Syntax Error: broken';
  });

  // The refused PDF is not counted (design), so without a request limiter one member could keep the reader machine
  // busy for ever with files that always fail. 30 in 10 minutes is the cap, the same as the finance photo route.
  it('6 PDFs in 10 minutes from one surau hit the PDF limiter, and the reader machine is no longer asked', async () => {
    rig = await wiredRig(svc);
    const answers: number[] = [];
    for (let i = 0; i < 40; i++) {
      const up = await rig.upload(rig.media, pdfBytes(`n${i}`), 'rosak.pdf');
      answers.push(up.status);
      if (up.status === 202) await rig.drive(1, 0);
    }
    expect(answers.filter((s) => s === 202).length).toBeLessThanOrEqual(6);
    expect(answers.slice(-5).every((s) => s === 429)).toBe(true);
    expect(svc.execs.filter((e) => e.argv.includes('pdfinfo')).length).toBeLessThanOrEqual(6);
    // 6 refused PDFs: the first 3 of the day are free, the other 3 keep their usage row
    expect(usage(rig)).toBe(3);
  }, 180_000);

  it('the limiter is per surau: another surau is not held back, and a good picture still works for the first', async () => {
    rig = await wiredRig(svc);
    for (let i = 0; i < 40; i++) {
      const up = await rig.upload(rig.media, pdfBytes(`n${i}`), 'rosak.pdf');
      if (up.status === 202) await rig.drive(1, 0);
    }
    const b = await rig.upload(rig.other, pdfBytes('b'), 'rosak.pdf');
    expect(b.status).toBe(202);
  }, 180_000);
});

describe('upload bodies held in memory at once', () => {
  // KNOWN WEAKNESS (finding K4, medium): the body of an upload is read into memory before the route can refuse it,
  // so one signed-in member can hold many 10 MB bodies at once (the cloud service has a 700 MB memory cap) by
  // sending parallel uploads whose bodies arrive slowly. The safe behaviour: at most a few bodies per surau and in
  // total are read at the same time, the rest are refused at once, before their body is read.
  it('parallel slow uploads from one member are refused beyond a small number, before their bodies are read', async () => {
    rig = await buildRig();
    let release: () => void = () => undefined;
    const gate = new Promise<void>((r) => { release = r; });
    const slow = (): Readable => {
      let sent = false;
      return new Readable({
        async read() {
          if (!sent) { sent = true; this.push(Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(1024 * 1024)])); return; }
          await gate;
          this.push(null);
        },
      });
    };
    const settled: number[] = [];
    const calls = Array.from({ length: 12 }, () => rig!.app.inject({
      method: 'POST', url: '/api/kuliah/import/jobs', headers: { ...rig!.media.headers, 'content-type': 'application/octet-stream', 'transfer-encoding': 'chunked' }, payload: slow(),
    }).then((r) => { settled.push(r.statusCode); return r.statusCode; }));
    await new Promise((r) => setTimeout(r, 1500));
    const early = [...settled];
    release();
    await Promise.all(calls);
    // while the first bodies were still arriving, the surplus had already been turned away
    expect(early.length).toBeGreaterThanOrEqual(6);
    expect(early.every((s) => s === 503 || s === 429 || s === 409)).toBe(true);
  }, 60_000);
});
