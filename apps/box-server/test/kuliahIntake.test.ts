import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const spy = vi.hoisted(() => ({ decoded: [] as Buffer[] }));
vi.mock('../src/imageResize.ts', async (orig) => {
  const real = await orig<typeof import('../src/imageResize.ts')>();
  return {
    ...real,
    decodeImage: (b: Buffer) => { spy.decoded.push(b); return real.decodeImage(b); },
  };
});

import { decodeImage, encodeJpeg, encodePng } from '../src/imageResize.ts';
import { IntakeError, prepareFile, sniffFile } from '../src/kuliahImport/intake.ts';
import { createPdfTool, type PdfBox } from '../src/kuliahImport/pdfTool.ts';

const JOB = 'abcdefghij0123456789';
const MB = 1024 * 1024;

function rgba(w: number, h: number): { width: number; height: number; data: Uint8Array } {
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      data[i] = (x * 255) / w; data[i + 1] = (y * 255) / h; data[i + 2] = 90; data[i + 3] = 255;
    }
  }
  return { width: w, height: h, data };
}
const jpegOf = (w: number, h: number): Buffer => encodeJpeg(rgba(w, h), 80);
const pngOf = (w: number, h: number): Buffer => encodePng(rgba(w, h));

function headerPng(w: number, h: number): Buffer {
  const b = Buffer.alloc(33);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(b, 0);
  b.writeUInt32BE(13, 8);
  b.write('IHDR', 12, 'latin1');
  b.writeUInt32BE(w, 16);
  b.writeUInt32BE(h, 20);
  b[24] = 8;
  b[25] = 6;
  return b;
}

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'ki-in-')); spy.decoded.length = 0; });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

async function fail(p: Promise<unknown>): Promise<IntakeError> {
  try { await p; } catch (e) { if (e instanceof IntakeError) return e; throw e; }
  throw new Error('did not throw');
}

describe('sniffFile', () => {
  it('sniffFile knows jpeg, png and pdf by their first bytes', () => {
    expect(sniffFile(jpegOf(20, 20))).toBe('jpeg');
    expect(sniffFile(pngOf(20, 20))).toBe('png');
    expect(sniffFile(Buffer.from('%PDF-1.7\n...'))).toBe('pdf');
    expect(sniffFile(Buffer.concat([Buffer.alloc(900, 0x20), Buffer.from('%PDF-1.4')]))).toBe('pdf');
  });

  it('sniffFile reads %PDF- only within the first 1024 bytes', () => {
    const late = Buffer.concat([Buffer.alloc(1020, 0x20), Buffer.from('%PDF-1.4')]);
    expect(() => sniffFile(late)).toThrow(IntakeError);
  });

  it('sniffFile refuses webp, gif, svg, html and an empty body', () => {
    const webp = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBPVP8 ')]);
    const bodies: Buffer[] = [webp, Buffer.from('GIF89a......'), Buffer.from('<svg xmlns="x"/>'), Buffer.from('<!doctype html><p>x</p>'), Buffer.from('MZ\u0090\u0000')];
    for (const b of bodies) {
      let e: unknown;
      try { sniffFile(b); } catch (x) { e = x; }
      expect(e).toBeInstanceOf(IntakeError);
      expect((e as IntakeError).code).toBe('unsupported_type');
      expect((e as IntakeError).status).toBe(400);
    }
    let e: unknown;
    try { sniffFile(Buffer.alloc(0)); } catch (x) { e = x; }
    expect((e as IntakeError).code).toBe('empty');
    expect((e as IntakeError).status).toBe(400);
  });

  it('sniffFile ignores the declared type', () => {
    // The function takes only bytes: a jpeg body is a jpeg whatever it was called.
    const html = Buffer.from('<html>image/jpeg</html>');
    expect(sniffFile.length).toBe(1);
    expect(() => sniffFile(html)).toThrow(IntakeError);
    expect(sniffFile(jpegOf(20, 20))).toBe('jpeg');
  });

  it('sniffFile refuses a picture over 8 MB and a pdf over 10 MB with 413', () => {
    const big = Buffer.alloc(8 * MB + 1);
    Buffer.from([0xff, 0xd8, 0xff]).copy(big, 0);
    let e: unknown;
    try { sniffFile(big); } catch (x) { e = x; }
    expect((e as IntakeError).code).toBe('too_large');
    expect((e as IntakeError).status).toBe(413);
    const pdf = Buffer.alloc(10 * MB + 1);
    pdf.write('%PDF-1.4', 0);
    try { sniffFile(pdf); e = null; } catch (x) { e = x; }
    expect((e as IntakeError).code).toBe('too_large');
    const ok = Buffer.alloc(10 * MB);
    ok.write('%PDF-1.4', 0);
    expect(sniffFile(ok)).toBe('pdf');
  });
});

describe('prepareFile pictures', () => {
  it('prepareFile keeps a small jpeg as page 1', async () => {
    const src = jpegOf(300, 200);
    const r = await prepareFile(src, dir, JOB, { pdf: null });
    expect(r.kind).toBe('jpeg');
    expect(r.sha256).toBe(createHash('sha256').update(src).digest('hex'));
    expect(r.textLayer).toBeNull();
    expect(r.pages).toEqual([{ index: 1, mime: 'image/jpeg', width: 300, height: 200, path: join(dir, 'page-1.jpg') }]);
    expect(readFileSync(join(dir, 'page-1.jpg')).equals(src)).toBe(true);
    expect(readFileSync(join(dir, 'source.bin')).equals(src)).toBe(true);
  });

  it('prepareFile keeps a small png as page-1.png', async () => {
    const src = pngOf(120, 90);
    const r = await prepareFile(src, dir, JOB, { pdf: null });
    expect(r.kind).toBe('png');
    expect(r.pages[0]).toEqual({ index: 1, mime: 'image/png', width: 120, height: 90, path: join(dir, 'page-1.png') });
    expect(readdirSync(dir).sort()).toEqual(['page-1.png', 'source.bin']);
  });

  it('prepareFile scales a 4000 px png to 2000 px', async () => {
    const src = pngOf(4000, 1000);
    const r = await prepareFile(src, dir, JOB, { pdf: null });
    expect(r.kind).toBe('png');
    const p = r.pages[0]!;
    expect(p.mime).toBe('image/jpeg');
    expect(p.path).toBe(join(dir, 'page-1.jpg'));
    expect(p.width).toBe(2000);
    expect(p.height).toBe(500);
    const out = decodeImage(readFileSync(p.path));
    expect([out.width, out.height]).toEqual([2000, 500]);
    expect(existsSync(join(dir, 'page-1.png'))).toBe(false);
  });

  it('prepareFile refuses a png header that claims 60000 x 60000 before decoding', async () => {
    const e = await fail(prepareFile(headerPng(60000, 60000), dir, JOB, { pdf: null }));
    expect(e.code).toBe('image_too_large');
    expect(e.status).toBe(400);
    expect(spy.decoded.length).toBe(0);
    expect(readdirSync(dir)).toEqual([]);
  });

  it('prepareFile refuses a picture under 16 px and over 16 million pixels', async () => {
    expect((await fail(prepareFile(headerPng(8, 400), dir, JOB, { pdf: null }))).code).toBe('image_unreadable');
    expect((await fail(prepareFile(headerPng(7000, 7000), dir, JOB, { pdf: null }))).code).toBe('image_too_large');
    expect(spy.decoded.length).toBe(0);
  });

  it('prepareFile refuses a truncated jpeg', async () => {
    const whole = jpegOf(400, 300);
    const cut = whole.subarray(0, Math.floor(whole.length / 3));
    const e = await fail(prepareFile(Buffer.from(cut), dir, JOB, { pdf: null }));
    expect(e.code).toBe('image_unreadable');
    expect(readdirSync(dir)).toEqual([]);
  });

  it('prepareFile refuses a jpeg that has no frame header', async () => {
    const junk = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x04, 0x00, 0x00]), Buffer.alloc(50)]);
    expect((await fail(prepareFile(junk, dir, JOB, { pdf: null }))).code).toBe('image_unreadable');
  });

  it('prepareFile removes its files on failure', async () => {
    // Header looks fine, body does not decode: source.bin was already written.
    const bad = Buffer.concat([headerPng(100, 100), Buffer.alloc(40, 1)]);
    const e = await fail(prepareFile(bad, dir, JOB, { pdf: null }));
    expect(e.code).toBe('image_unreadable');
    expect(readdirSync(dir)).toEqual([]);
  });

  it('prepareFile refuses a job id that is not a server made id', async () => {
    for (const id of ['../../etc', 'ABCDEFGHIJ0123456789', 'short', 'abcdefghij012345678 ', '']) {
      await expect(prepareFile(jpegOf(40, 40), dir, id, { pdf: null })).rejects.toThrow();
    }
    expect(readdirSync(dir)).toEqual([]);
  });

  it('prepareFile never uses a file name: only bytes go in', () => {
    expect(prepareFile.length).toBe(4);
  });
});

// ---------- PDF through a fake box ----------

type Reply = { stdout?: string; stderr?: string; exitCode?: number | null; timedOut?: boolean };
class FakeBox implements PdfBox {
  files = new Map<string, Buffer>();
  calls: string[][] = [];
  puts: Buffer[] = [];
  replies: Record<string, Reply> = {};
  async put(_j: string, name: string, bytes: Buffer): Promise<void> { this.puts.push(bytes); this.files.set(name, bytes); }
  async exec(_j: string, argv: readonly string[]) {
    this.calls.push([...argv]);
    const tool = argv[argv.indexOf('--') + 1] ?? argv[0]!;
    if (tool === 'rm') this.files.delete('source.pdf');
    const r = this.replies[tool] ?? {};
    return { stdout: r.stdout ?? '', stderr: r.stderr ?? '', exitCode: r.exitCode === undefined ? 0 : r.exitCode, timedOut: r.timedOut ?? false };
  }
  async get(_j: string, name: string, maxBytes: number): Promise<Buffer> {
    const f = this.files.get(name);
    if (!f || f.length > maxBytes) throw new Error('missing');
    return f;
  }
}
const info = (pages: number): string => `Encrypted:      no\nPages:          ${pages}\nPage size:      595.276 x 841.89 pts (A4)\n`;
const PDF = Buffer.from('%PDF-1.4\n1 0 obj << /JS (app.alert(1)) >> endobj\n');

describe('prepareFile pdf', () => {
  it('a pdf goes to the box, comes back as pages and a text layer, and the source is dropped', async () => {
    const box = new FakeBox();
    box.replies.pdfinfo = { stdout: info(2) };
    box.files.set('page-1.png', pngOf(60, 80));
    box.files.set('page-2.png', pngOf(60, 80));
    box.files.set('text.txt', Buffer.from('Jadual Kuliah\n'));
    const r = await prepareFile(PDF, dir, JOB, { pdf: createPdfTool(box) });
    expect(r.kind).toBe('pdf');
    expect(r.sha256).toBe(createHash('sha256').update(PDF).digest('hex'));
    expect(r.textLayer).toBe('Jadual Kuliah\n');
    // not marked as on the reader: the job folder there is removed after intake and the read uploads these pages
    expect(r.pages.map((p) => [p.index, p.onReader, p.mime])).toEqual([[1, undefined, 'image/png'], [2, undefined, 'image/png']]);
    const order = box.calls.map((c) => c[c.indexOf('--') + 1] ?? c[0]);
    expect(order).toEqual(['pdfinfo', 'pdftoppm', 'pdftotext', 'rm']);
    expect(box.files.has('source.pdf')).toBe(false);
    expect(readdirSync(dir).sort()).toEqual(['page-1.png', 'page-2.png', 'source.bin']);
  });

  it('a box that can remove a folder has the whole job folder removed after success and after failure', async () => {
    for (const pages of [1, 9]) {
      const box = new FakeBox();
      const removed: string[] = [];
      (box as PdfBox).remove = async (jobId: string) => { removed.push(jobId); };
      box.replies.pdfinfo = { stdout: info(pages) };
      box.files.set('page-1.png', pngOf(60, 80));
      box.files.set('text.txt', Buffer.alloc(0));
      const d = mkdtempSync(join(tmpdir(), 'ki-in3-'));
      try {
        if (pages === 1) await prepareFile(PDF, d, JOB, { pdf: createPdfTool(box) });
        else expect((await fail(prepareFile(PDF, d, JOB, { pdf: createPdfTool(box) }))).code).toBe('pdf_pages');
        expect(removed, `pages ${pages}`).toEqual([JOB]);
        expect(box.calls.some((c) => c[0] === 'rm'), `pages ${pages}`).toBe(false);
      } finally {
        rmSync(d, { recursive: true, force: true });
      }
    }
  });

  it('the cloud side never passes PDF bytes to any decoder', async () => {
    const box = new FakeBox();
    box.replies.pdfinfo = { stdout: info(1) };
    box.files.set('page-1.png', pngOf(60, 80));
    box.files.set('text.txt', Buffer.alloc(0));
    await prepareFile(PDF, dir, JOB, { pdf: createPdfTool(box) });
    expect(spy.decoded.length).toBe(0);
    expect(box.puts).toEqual([PDF]);
  });

  it('dropSource runs after success and after failure', async () => {
    const ok = new FakeBox();
    ok.replies.pdfinfo = { stdout: info(1) };
    ok.files.set('page-1.png', pngOf(60, 80));
    ok.files.set('text.txt', Buffer.alloc(0));
    await prepareFile(PDF, dir, JOB, { pdf: createPdfTool(ok) });
    expect(ok.calls.some((c) => c[0] === 'rm' && c.join(' ') === 'rm -f source.pdf')).toBe(true);

    const bad = new FakeBox();
    bad.replies.pdfinfo = { stdout: info(9) };
    const dir2 = mkdtempSync(join(tmpdir(), 'ki-in2-'));
    try {
      const e = await fail(prepareFile(PDF, dir2, JOB, { pdf: createPdfTool(bad) }));
      expect(e.code).toBe('pdf_pages');
      expect(bad.calls.some((c) => c.join(' ') === 'rm -f source.pdf')).toBe(true);
      expect(readdirSync(dir2)).toEqual([]);
    } finally {
      rmSync(dir2, { recursive: true, force: true });
    }
  });

  it('a pdf render failure removes the pages already written', async () => {
    const box = new FakeBox();
    box.replies.pdfinfo = { stdout: info(2) };
    box.files.set('page-1.png', pngOf(60, 80));
    box.files.set('page-2.png', Buffer.from('not a png, and long enough to be read as one header'));
    const e = await fail(prepareFile(PDF, dir, JOB, { pdf: createPdfTool(box) }));
    expect(e.code).toBe('pdf_unreadable');
    expect(readdirSync(dir)).toEqual([]);
    expect(box.calls.some((c) => c.join(' ') === 'rm -f source.pdf')).toBe(true);
  });

  it('a pdf without a configured box is refused with 503 and nothing is written', async () => {
    const e = await fail(prepareFile(PDF, dir, JOB, { pdf: null }));
    expect(e.code).toBe('pdf_unavailable');
    expect(e.status).toBe(503);
    expect(readdirSync(dir)).toEqual([]);
  });

  it('a pdf that times out gives pdf_timeout', async () => {
    const box = new FakeBox();
    box.replies.pdfinfo = { stdout: info(1) };
    box.replies.pdftoppm = { timedOut: true, exitCode: null };
    const e = await fail(prepareFile(PDF, dir, JOB, { pdf: createPdfTool(box) }));
    expect(e.code).toBe('pdf_timeout');
  });

  it('an unsupported body never reaches the box', async () => {
    const box = new FakeBox();
    const e = await fail(prepareFile(Buffer.from('<html></html>'), dir, JOB, { pdf: createPdfTool(box) }));
    expect(e.code).toBe('unsupported_type');
    expect(box.calls.length + box.puts.length).toBe(0);
  });
});
