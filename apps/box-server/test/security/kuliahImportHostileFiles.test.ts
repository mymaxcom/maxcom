import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { IntakeError, prepareFile, sniffFile } from '../../src/kuliahImport/intake.ts';
import type { PdfTool } from '../../src/kuliahImport/pdfTool.ts';
import { png, SURAU_A } from '../support/kuliahImportRig.ts';
import type { Rig } from '../support/kuliahImportRig.ts';
import { jpeg } from '../support/jpeg.ts';
import {
  FakeService, HTML_FILE, JPEG_PDF_POLYGLOT, SVG_FILE, ZIP_FILE, forgetUsage, jpegClaiming, pdfAt, pdfBytes, pngBomb, pngClaiming, realJpeg, wiredRig,
} from './kuliahFixtures.ts';

/**
 * Hostile files at the door: what the intake decides from the bytes alone, and what the routes do with the refusals.
 * Part one calls the intake directly; part two goes through the routes over the real parts and a fake reader service.
 */

const codeOf = async (p: Promise<unknown> | (() => unknown)): Promise<string> => {
  try {
    await (typeof p === 'function' ? p() : p);
  } catch (e) {
    if (e instanceof IntakeError) return e.code;
    throw e;
  }
  return 'accepted';
};

describe('intake: the bytes decide, before any decode', () => {
  let work: string;
  beforeEach(() => {
    work = mkdtempSync(join(tmpdir(), 'ki-sec-'));
  });
  afterAll(() => undefined);
  const cleanup = (): void => { rmSync(work, { recursive: true, force: true }); };
  const spyPdf = (): PdfTool & { used: number } => {
    const t = {
      used: 0,
      pageCount: async () => { t.used += 1; throw new IntakeError('pdf_unreadable', 400); },
      render: async () => { t.used += 1; return []; },
      text: async () => { t.used += 1; return null; },
      dropSource: async () => { t.used += 1; },
    };
    return t;
  };
  const JOB = 'abcdefghij0123456789';

  it('a zero byte body is empty', () => {
    expect(() => sniffFile(Buffer.alloc(0))).toThrowError(expect.objectContaining({ code: 'empty' }));
    cleanup();
  });

  it('SVG, HTML and a ZIP are not pictures whatever type they were sent with', () => {
    for (const f of [SVG_FILE, HTML_FILE, ZIP_FILE, Buffer.from('GIF89a....'), Buffer.from('RIFF....WEBPVP8 '), Buffer.from('MZ\x90\x00')]) {
      expect(() => sniffFile(f)).toThrowError(expect.objectContaining({ code: 'unsupported_type' }));
    }
    cleanup();
  });

  it('a JPEG header followed by garbage is unreadable and leaves no file behind', async () => {
    const bad = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(300, 1)]);
    expect(await codeOf(prepareFile(bad, work, JOB, { pdf: null }))).toBe('image_unreadable');
    expect(readdirSync(work)).toEqual([]);
    cleanup();
  });

  it('a JPEG with a good header and no picture data is unreadable and leaves no file behind', async () => {
    expect(await codeOf(prepareFile(jpeg(3000, 640, 480), work, JOB, { pdf: null }))).toBe('image_unreadable');
    expect(readdirSync(work)).toEqual([]);
    cleanup();
  });

  it('a truncated PNG is unreadable and leaves no file behind', async () => {
    const whole = png(300, 400);
    for (const cut of [8, 20, 33, Math.floor(whole.length / 2), whole.length - 12]) {
      expect(await codeOf(prepareFile(whole.subarray(0, cut), work, JOB, { pdf: null })), `cut at ${cut}`).toMatch(/^image_unreadable$/);
    }
    expect(readdirSync(work)).toEqual([]);
    cleanup();
  });

  it('a PNG that claims 60000 x 60000 is refused from the header, before any decode', async () => {
    expect(await codeOf(prepareFile(pngClaiming(60000, 60000), work, JOB, { pdf: null }))).toBe('image_too_large');
    expect(await codeOf(prepareFile(pngClaiming(8000, 8000), work, JOB, { pdf: null }))).toBe('image_too_large');
    expect(await codeOf(prepareFile(pngClaiming(4294967295, 1), work, JOB, { pdf: null }))).toBe('image_too_large');
    expect(await codeOf(prepareFile(pngClaiming(0, 0), work, JOB, { pdf: null }))).toBe('image_unreadable');
    expect(await codeOf(prepareFile(pngClaiming(1, 1), work, JOB, { pdf: null }))).toBe('image_unreadable');
    expect(readdirSync(work)).toEqual([]);
    cleanup();
  });

  it('a PNG that inflates to hundreds of MB from a small file is refused without holding that memory', async () => {
    const bomb = pngBomb(300);
    expect(bomb.length).toBeLessThan(1_000_000);
    const before = process.memoryUsage().rss;
    const t0 = Date.now();
    expect(await codeOf(prepareFile(bomb, work, JOB, { pdf: null }))).toBe('image_unreadable');
    expect(Date.now() - t0).toBeLessThan(15_000);
    // the decoder must not have grown to the inflated size (300 MB): allow generous slack for the allocator
    expect(process.memoryUsage().rss - before).toBeLessThan(250 * 1024 * 1024);
    expect(readdirSync(work)).toEqual([]);
    cleanup();
  }, 60_000);

  it('a JPEG over 16 megapixels or over 8000 px a side is refused from the header', async () => {
    expect(await codeOf(prepareFile(jpegClaiming(5000, 3400), work, JOB, { pdf: null }))).toBe('image_too_large');
    expect(await codeOf(prepareFile(jpegClaiming(8001, 100), work, JOB, { pdf: null }))).toBe('image_too_large');
    expect(await codeOf(prepareFile(jpegClaiming(65535, 65535), work, JOB, { pdf: null }))).toBe('image_too_large');
    expect(await codeOf(prepareFile(jpegClaiming(8, 8), work, JOB, { pdf: null }))).toBe('image_unreadable');
    cleanup();
  });

  it('a polyglot that starts as a JPEG is a JPEG: the PDF part never reaches the PDF tool', async () => {
    expect(sniffFile(JPEG_PDF_POLYGLOT)).toBe('jpeg');
    const pdf = spyPdf();
    await codeOf(prepareFile(JPEG_PDF_POLYGLOT, work, JOB, { pdf }));
    expect(pdf.used).toBe(0);
    cleanup();
  });

  it('a PDF marker after byte 1024 is not a PDF; one inside the first 1024 bytes is', () => {
    expect(() => sniffFile(pdfAt(2000))).toThrowError(expect.objectContaining({ code: 'unsupported_type' }));
    expect(() => sniffFile(pdfAt(1020))).toThrowError(expect.objectContaining({ code: 'unsupported_type' }));
    expect(sniffFile(pdfAt(900))).toBe('pdf');
    cleanup();
  });

  it('the size limit is one byte: 8 MB of picture and 10 MB of PDF pass, one more is too large', () => {
    const img = (n: number): Buffer => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(n - 3)]);
    const pdf = (n: number): Buffer => Buffer.concat([Buffer.from('%PDF-'), Buffer.alloc(n - 5)]);
    expect(sniffFile(img(8 * 1024 * 1024))).toBe('jpeg');
    expect(() => sniffFile(img(8 * 1024 * 1024 + 1))).toThrowError(expect.objectContaining({ code: 'too_large' }));
    expect(sniffFile(pdf(10 * 1024 * 1024))).toBe('pdf');
    expect(() => sniffFile(pdf(10 * 1024 * 1024 + 1))).toThrowError(expect.objectContaining({ code: 'too_large' }));
    cleanup();
  });

  it('a job id that is not a server made id is refused before anything is written', async () => {
    for (const id of ['../../x', 'a b', 'abc;rm', 'ABCDEFGHIJ0123456789', 'abcdefghij012345678', 'abcdefghij01234567890', 'abcdefghij012345678\n']) {
      await expect(prepareFile(png(), work, id, { pdf: null }), id).rejects.toThrow('invalid job id');
    }
    expect(readdirSync(work)).toEqual([]);
    cleanup();
  });

  it('a PDF with no PDF tool configured is refused as unavailable, never opened here', async () => {
    expect(await codeOf(prepareFile(pdfBytes(), work, JOB, { pdf: null }))).toBe('pdf_unavailable');
    cleanup();
  });
});

describe('the routes over the real intake and a fake reader service', () => {
  let svc: FakeService;
  let rig: Rig;
  let errors: { mockRestore(): void };

  beforeAll(async () => {
    errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    svc = new FakeService();
    rig = await wiredRig(svc);
  }, 120_000);
  afterAll(async () => {
    errors.mockRestore();
    await rig.close();
  });
  beforeEach(() => {
    forgetUsage(rig);
    svc.pdfPages = 2;
    svc.encrypted = false;
    svc.pageSize = '595 x 842 pts (A4)';
    svc.renderPage = () => png(400, 600);
    svc.pdfinfoExit = 0;
    svc.execTimedOut = false;
    svc.calls.length = 0;
    svc.execs.length = 0;
    svc.runs.length = 0;
  });

  const jobRows = (): number => Number(rig.db.prepare('SELECT COUNT(*) AS n FROM kuliah_import_jobs').get()!.n);
  const usageRows = (): number => Number(rig.db.prepare('SELECT COUNT(*) AS n FROM kuliah_import_usage').get()!.n);
  const folderOf = (id: string): string => join(rig.dir, 'kuliah-import', SURAU_A, id);
  const finish = async (id: string): Promise<Record<string, any>> => {
    await rig.drive();
    return (await rig.call(rig.media, 'GET', `/api/kuliah/import/jobs/${id}`)).json.job;
  };

  it('SVG, HTML, ZIP and a script sent as image/jpeg or application/pdf are refused at once: no job, no usage, no folder, no outside call', async () => {
    const before = jobRows();
    for (const [bytes, type] of [[SVG_FILE, 'image/jpeg'], [HTML_FILE, 'image/png'], [ZIP_FILE, 'application/pdf'], [Buffer.from('#!/bin/sh\nrm -rf /'), 'image/jpeg']] as const) {
      const up = await rig.upload(rig.media, bytes, 'jadual.jpg', type);
      expect(up.status).toBe(400);
      expect(up.json.code).toBe('unsupported_type');
    }
    expect(jobRows()).toBe(before);
    expect(usageRows()).toBe(0);
    expect(svc.calls).toEqual([]);
  });

  it('an empty body and a body with only a type are refused', async () => {
    const a = await rig.upload(rig.media, Buffer.alloc(0), 'a.jpg', 'image/jpeg');
    expect(a.status).toBe(400);
    expect(a.json.code).toBe('empty');
    const b = await rig.call(rig.media, 'POST', '/api/kuliah/import/jobs', undefined, { 'content-type': 'application/json' });
    expect(b.status).toBe(400);
    expect(usageRows()).toBe(0);
  });

  it('JSON, form and multipart bodies are read as bytes and refused by their content, not by their type', async () => {
    for (const [type, payload] of [
      ['application/json', '{"file":"x"}'],
      ['application/x-www-form-urlencoded', 'a=b'],
      ['multipart/form-data; boundary=x', '--x\r\nContent-Disposition: form-data; name="f"\r\n\r\nzzz\r\n--x--'],
      ['text/plain', 'hello'],
    ] as const) {
      const r = await rig.app.inject({ method: 'POST', url: '/api/kuliah/import/jobs', headers: { ...rig.media.headers, 'content-type': type }, payload });
      expect(r.statusCode, type).toBe(400);
      expect(r.json().code, type).toBe('unsupported_type');
    }
  });

  it('10 MB of PDF plus one byte and 8 MB of picture plus one byte are 413 and nothing is kept', async () => {
    const bigPdf = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(10 * 1024 * 1024 - 8)]);
    expect(bigPdf.length).toBe(10 * 1024 * 1024 + 1);
    const a = await rig.upload(rig.media, bigPdf, 'besar.pdf');
    expect(a.status).toBe(413);
    expect(a.json.code).toBe('too_large');
    const bigImg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(8 * 1024 * 1024 - 2)]);
    const b = await rig.upload(rig.media, bigImg, 'besar.jpg');
    expect(b.status).toBe(413);
    expect(usageRows()).toBe(0);
    expect(svc.calls).toEqual([]);
  });

  it('a body far over the cap is refused by the server while it is still being read', async () => {
    const huge = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(12 * 1024 * 1024)]);
    const r = await rig.app.inject({ method: 'POST', url: '/api/kuliah/import/jobs', headers: { ...rig.media.headers, 'content-type': 'application/pdf' }, payload: huge });
    expect(r.statusCode).toBe(413);
    expect(usageRows()).toBe(0);
  });

  it('a chunked upload with no length that runs past the limit is 413 and nothing is kept', async () => {
    let sent = 0;
    const stream = new Readable({
      read() {
        if (sent >= 14 * 1024 * 1024) { this.push(null); return; }
        const first = sent === 0;
        const c = Buffer.alloc(1024 * 1024, 0x20);
        if (first) c.write('%PDF-1.4\n');
        sent += c.length;
        this.push(c);
      },
    });
    const r = await rig.app.inject({
      method: 'POST', url: '/api/kuliah/import/jobs', headers: { ...rig.media.headers, 'content-type': 'application/pdf', 'transfer-encoding': 'chunked' }, payload: stream,
    });
    expect(r.statusCode).toBe(413);
    expect(usageRows()).toBe(0);
    expect(svc.calls).toEqual([]);
  });

  it('a content-length that lies (short) cannot smuggle more bytes than the cap', async () => {
    const r = await rig.app.inject({
      method: 'POST', url: '/api/kuliah/import/jobs', headers: { ...rig.media.headers, 'content-type': 'application/pdf', 'content-length': '100' },
      payload: Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(12 * 1024 * 1024)]),
    });
    expect([400, 413]).toContain(r.statusCode);
    expect(usageRows()).toBe(0);
  });

  it('an unauthenticated caller with a big body is refused before the body is used: no job, no outside call', async () => {
    const r = await rig.app.inject({ method: 'POST', url: '/api/kuliah/import/jobs', headers: { 'content-type': 'application/pdf' }, payload: Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(2 * 1024 * 1024)]) });
    expect([401, 403]).toContain(r.statusCode);
    expect(usageRows()).toBe(0);
    expect(svc.calls).toEqual([]);
  });

  it('a polyglot JPEG with a PDF inside is read as a picture: the reader machine never sees a PDF command', async () => {
    const up = await rig.upload(rig.media, JPEG_PDF_POLYGLOT, 'jadual.pdf', 'application/pdf');
    expect(up.status).toBe(202);
    expect(up.json.job.kind).toBe('jpeg');
    const job = await finish(up.json.job.id);
    expect(job.status).toBe('failed');
    expect(job.failure.code).toBe('image_unreadable');
    expect(svc.execs.filter((e) => e.argv.includes('pdfinfo'))).toEqual([]);
    expect(usageRows()).toBe(0);
  });

  it('a corrupt picture, a truncated PNG and a decompression bomb each fail the job and leave no folder; the first 3 refusals of a day are not counted', async () => {
    for (const [bytes, name] of [
      [Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(500, 3)]), 'a.jpg'],
      [png(300, 400).subarray(0, 120), 'b.png'],
      [pngBomb(150), 'c.png'],
      [pngClaiming(60000, 60000), 'd.png'],
      [jpegClaiming(5000, 3400), 'e.jpg'],
    ] as const) {
      const up = await rig.upload(rig.media, bytes, name);
      expect(up.status, name).toBe(202);
      const job = await finish(up.json.job.id);
      expect(job.status, name).toBe('failed');
      expect(['image_unreadable'], name).toContain(job.failure.code);
      expect(existsSync(folderOf(up.json.job.id)), name).toBe(false);
    }
    // five refusals: the first 3 of the day are free, the 4th and 5th keep their usage row (a bounded decode budget per surau)
    expect(usageRows()).toBe(2);
    expect(svc.runs).toEqual([]);
  }, 60_000);

  it('a PDF of 7 pages and a PDF the tool calls encrypted are refused, not counted, and the job folder is removed from the reader machine', async () => {
    svc.pdfPages = 7;
    const a = await rig.upload(rig.media, pdfBytes(), 'tujuh.pdf');
    const ja = await finish(a.json.job.id);
    expect(ja.failure).toMatchObject({ code: 'pdf_pages', retryable: false });
    svc.pdfPages = 2;
    svc.encrypted = true;
    const b = await rig.upload(rig.media, pdfBytes(), 'kunci.pdf');
    const jb = await finish(b.json.job.id);
    expect(jb.failure).toMatchObject({ code: 'pdf_encrypted', retryable: false });
    // an encrypted file that pdfinfo itself refuses to open (needs a password)
    svc.encrypted = false;
    svc.pdfinfoExit = 1;
    svc.pdfinfoStderr = 'Command Line Error: Incorrect password';
    const c = await rig.upload(rig.media, pdfBytes(), 'kunci2.pdf');
    const jc = await finish(c.json.job.id);
    expect(jc.failure).toMatchObject({ code: 'pdf_encrypted' });
    expect(usageRows()).toBe(0);
    expect(svc.runs).toEqual([]);
    expect(svc.execs.filter((e) => e.argv[0] === 'rm' && e.argv.includes('-rf')).length).toBeGreaterThanOrEqual(3);
    for (const id of [a, b, c].map((x) => x.json.job.id as string)) expect(existsSync(folderOf(id))).toBe(false);
  });

  it('a PDF that makes the tool run past its time is a plain failure, not counted, and the next job still works', async () => {
    svc.execTimedOut = true;
    const a = await rig.upload(rig.media, pdfBytes(), 'lama.pdf');
    const ja = await finish(a.json.job.id);
    expect(ja.status).toBe('failed');
    expect(ja.failure.code).toBe('pdf_unreadable');
    expect(usageRows()).toBe(0);
    svc.execTimedOut = false;
    const b = await rig.upload(rig.media, realJpeg(200, 300), 'ok.jpg');
    expect(b.status).toBe(202);
    expect((await finish(b.json.job.id)).status).toBe('ready');
  });

  it('a page size the tool reports as enormous is refused', async () => {
    svc.pageSize = '20000 x 20000 pts (A0)';
    const a = await rig.upload(rig.media, pdfBytes(), 'besar.pdf');
    expect((await finish(a.json.job.id)).failure.code).toBe('pdf_unreadable');
    expect(usageRows()).toBe(0);
  });

  it('a rendered page that is HTML, a PNG that claims 60000 px or a file past the page cap is refused before any decode on the cloud', async () => {
    const cases: Array<[string, (n: number) => Buffer]> = [
      ['html', () => HTML_FILE],
      ['claims 60000', () => pngClaiming(60000, 60000)],
      ['claims 5 px', () => pngClaiming(5, 5)],
      ['300 MB', () => Buffer.concat([png().subarray(0, 24), Buffer.alloc(300 * 1024 * 1024)])],
      ['empty', () => Buffer.alloc(0)],
    ];
    for (const [name, make] of cases) {
      svc.renderPage = make;
      const up = await rig.upload(rig.media, pdfBytes(), 'x.pdf');
      const job = await finish(up.json.job.id);
      expect(job.status, name).toBe('failed');
      expect(job.failure.code, name).toBe('pdf_unreadable');
      expect(existsSync(folderOf(up.json.job.id)), name).toBe(false);
      forgetUsage(rig);
    }
    expect(svc.runs).toEqual([]);
  }, 60_000);

  it('the stderr of a failing tool is logged cut and clean, never shown to the member', async () => {
    svc.pdfinfoExit = 1;
    svc.pdfinfoStderr = `Syntax Error: \u001b[31m${'A'.repeat(5000)}\nsecret-looking line`;
    const up = await rig.upload(rig.media, pdfBytes(), 'rosak.pdf');
    const job = await finish(up.json.job.id);
    expect(JSON.stringify(job)).not.toContain('Syntax Error');
    expect(JSON.stringify(job)).not.toContain('AAAA');
  });
});
