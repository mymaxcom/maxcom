import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { encodePng } from '../src/imageResize.ts';
import { IntakeError } from '../src/kuliahImport/intake.ts';
import { createPdfTool, limitedArgv, PDF_LIMITS, type PdfBox } from '../src/kuliahImport/pdfTool.ts';

const JOB = 'abcdefghij0123456789';

function pngOf(w: number, h: number): Buffer {
  return encodePng({ width: w, height: h, data: new Uint8Array(w * h * 4).fill(255) });
}

/** A PNG header that claims a size the body does not have. */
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

type ExecReply = { stdout?: string; stderr?: string; exitCode?: number | null; timedOut?: boolean };
interface Call { argv: readonly string[]; timeoutSeconds: number; maxOutputBytes: number }

class FakeBox implements PdfBox {
  files = new Map<string, Buffer>();
  puts: Array<{ jobId: string; name: string; bytes: Buffer }> = [];
  calls: Call[] = [];
  gets: Array<{ name: string; maxBytes: number }> = [];
  replies: Record<string, ExecReply> = {};
  onExec: ((argv: readonly string[]) => void) | null = null;
  async put(jobId: string, name: string, bytes: Buffer): Promise<void> {
    this.puts.push({ jobId, name, bytes });
    this.files.set(name, bytes);
  }
  async exec(_jobId: string, argv: readonly string[], o: { timeoutSeconds: number; maxOutputBytes: number }) {
    this.calls.push({ argv, ...o });
    this.onExec?.(argv);
    const tool = argv[argv.indexOf('--') + 1] ?? argv[0]!;
    if (tool === 'rm') this.files.delete('source.pdf');
    const r = this.replies[tool] ?? {};
    return { stdout: r.stdout ?? '', stderr: r.stderr ?? '', exitCode: r.exitCode === undefined ? 0 : r.exitCode, timedOut: r.timedOut ?? false };
  }
  async get(_jobId: string, name: string, maxBytes: number): Promise<Buffer> {
    this.gets.push({ name, maxBytes });
    const f = this.files.get(name);
    if (!f) throw new Error('missing');
    if (f.length > maxBytes) throw new Error('too large');
    return f;
  }
}

function info(pages: number, enc = 'no', size = '595.276 x 841.89 pts (A4)'): string {
  return `Title:          x\nEncrypted:      ${enc}\nPages:          ${pages}\nPage size:      ${size}\n`;
}

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'ki-pdf-')); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

const PDF = Buffer.from('%PDF-1.4\n%fake body\n');

async function code(p: Promise<unknown>): Promise<IntakeError> {
  try { await p; } catch (e) { if (e instanceof IntakeError) return e; throw e; }
  throw new Error('did not throw');
}

describe('createPdfTool', () => {
  it('createPdfTool is null without a box', () => {
    expect(createPdfTool(null)).toBeNull();
  });
});

describe('limitedArgv', () => {
  it('limitedArgv starts with prlimit and holds only fixed strings', () => {
    const a = limitedArgv('pdfinfo', ['source.pdf']);
    expect(a.slice(0, 1)).toEqual(['prlimit']);
    expect(a).toEqual([
      'prlimit', `--as=${PDF_LIMITS.addressSpaceBytes}`, `--cpu=${PDF_LIMITS.cpuSeconds}`,
      `--fsize=${PDF_LIMITS.fileBytes}`, `--nofile=${PDF_LIMITS.openFiles}`, '--', 'pdfinfo', 'source.pdf',
    ]);
    expect(a.every((s) => /^[A-Za-z0-9=._-]+$/.test(s))).toBe(true);
  });
});

describe('pageCount', () => {
  it('pageCount uploads source.pdf and refuses an encrypted pdf', async () => {
    const box = new FakeBox();
    box.replies.pdfinfo = { stdout: info(2) };
    const tool = createPdfTool(box)!;
    expect(await tool.pageCount(JOB, PDF)).toBe(2);
    expect(box.puts).toEqual([{ jobId: JOB, name: 'source.pdf', bytes: PDF }]);
    expect(box.calls[0]!.argv.slice(-2)).toEqual(['pdfinfo', 'source.pdf']);
    expect(box.calls[0]!.timeoutSeconds).toBe(PDF_LIMITS.timeoutSeconds);
    expect(box.calls[0]!.maxOutputBytes).toBe(PDF_LIMITS.maxOutputBytes);

    box.replies.pdfinfo = { stdout: info(2, 'yes (print:yes copy:no)') };
    expect((await code(tool.pageCount(JOB, PDF))).code).toBe('pdf_encrypted');
    box.replies.pdfinfo = { stdout: '', stderr: 'Command Line Error: Incorrect password', exitCode: 1 };
    expect((await code(tool.pageCount(JOB, PDF))).code).toBe('pdf_encrypted');
  });

  it('pageCount refuses 7 pages with detail', async () => {
    const box = new FakeBox();
    box.replies.pdfinfo = { stdout: info(7) };
    const e = await code(createPdfTool(box)!.pageCount(JOB, PDF));
    expect(e.code).toBe('pdf_pages');
    expect(e.status).toBe(400);
    expect(e.detail).toEqual({ pages: 7, max: 6 });
  });

  it('pageCount refuses a 5 metre page', async () => {
    const box = new FakeBox();
    // 17000 pt is about 236 inches, over the 200 inch cap.
    box.replies.pdfinfo = { stdout: info(1, 'no', '17000 x 842 pts') };
    expect((await code(createPdfTool(box)!.pageCount(JOB, PDF))).code).toBe('pdf_unreadable');
  });

  it('pageCount refuses zero pages, a missing Pages line and a failed exit', async () => {
    const box = new FakeBox();
    const tool = createPdfTool(box)!;
    box.replies.pdfinfo = { stdout: info(0) };
    expect((await code(tool.pageCount(JOB, PDF))).code).toBe('pdf_unreadable');
    box.replies.pdfinfo = { stdout: 'Title: x\n' };
    expect((await code(tool.pageCount(JOB, PDF))).code).toBe('pdf_unreadable');
    box.replies.pdfinfo = { stdout: info(1), exitCode: 1 };
    expect((await code(tool.pageCount(JOB, PDF))).code).toBe('pdf_unreadable');
    box.replies.pdfinfo = { stdout: info(1), exitCode: null };
    expect((await code(tool.pageCount(JOB, PDF))).code).toBe('pdf_unreadable');
  });

  it('a timed out exec gives pdf_timeout', async () => {
    const box = new FakeBox();
    box.replies.pdfinfo = { timedOut: true, exitCode: null };
    const e = await code(createPdfTool(box)!.pageCount(JOB, PDF));
    expect(e.code).toBe('pdf_timeout');
    expect(e.status).toBe(503);
  });

  it('a box that cannot be reached gives pdf_unavailable', async () => {
    const box = new FakeBox();
    box.put = async () => { throw new Error('connection refused'); };
    const e = await code(createPdfTool(box)!.pageCount(JOB, PDF));
    expect(e.code).toBe('pdf_unavailable');
    expect(e.status).toBe(503);
  });

  it('the log names the tool and the exit code only: nothing of stderr, which may hold parts of the file', async () => {
    const box = new FakeBox();
    box.replies.pdfinfo = { stderr: 'x'.repeat(500) + 'secret', exitCode: 1 };
    const logs: string[] = [];
    const e = await code(createPdfTool(box, (m) => logs.push(m))!.pageCount(JOB, PDF));
    expect(e.code).toBe('pdf_unreadable');
    expect(e.message).not.toContain('xxxx');
    expect(logs).toEqual(['reader pdfinfo: exit 1']);
  });

  it('a timeout is logged with its flag, still without stderr', async () => {
    const box = new FakeBox();
    box.replies.pdfinfo = { stderr: 'page text secret', exitCode: null, timedOut: true };
    const logs: string[] = [];
    const e = await code(createPdfTool(box, (m) => logs.push(m))!.pageCount(JOB, PDF));
    expect(e.code).toBe('pdf_timeout');
    expect(logs).toEqual(['reader pdfinfo: exit none timed out']);
  });

  it('an incorrect-password stderr still means encrypted, and its text is not logged', async () => {
    const box = new FakeBox();
    box.replies.pdfinfo = { stderr: 'Command Line Error: Incorrect password', exitCode: 1 };
    const logs: string[] = [];
    const e = await code(createPdfTool(box, (m) => logs.push(m))!.pageCount(JOB, PDF));
    expect(e.code).toBe('pdf_encrypted');
    expect(logs.join(' ')).not.toMatch(/password/i);
  });
});

describe('render', () => {
  it('render sends the exact argv and never the upload name', async () => {
    const box = new FakeBox();
    box.files.set('page-1.png', pngOf(40, 60));
    box.files.set('page-2.png', pngOf(40, 60));
    await createPdfTool(box)!.render(JOB, 2, dir);
    const call = box.calls.find((c) => c.argv.includes('pdftoppm'))!;
    expect(call.argv).toEqual([
      'prlimit', `--as=${PDF_LIMITS.addressSpaceBytes}`, `--cpu=${PDF_LIMITS.cpuSeconds}`,
      `--fsize=${PDF_LIMITS.fileBytes}`, `--nofile=${PDF_LIMITS.openFiles}`, '--',
      'pdftoppm', '-png', '-r', '150', '-scale-to', '2000', '-f', '1', '-l', '2', 'source.pdf', 'page',
    ]);
    expect(call.timeoutSeconds).toBe(25);
  });

  it('render leaves pages unmarked (the folder on the reader is removed after intake) and writes them under their fixed names', async () => {
    const box = new FakeBox();
    box.files.set('page-1.png', pngOf(40, 60));
    box.files.set('page-2.png', pngOf(80, 100));
    const pages = await createPdfTool(box)!.render(JOB, 2, dir);
    expect(pages).toEqual([
      { index: 1, mime: 'image/png', width: 40, height: 60, path: join(dir, 'page-1.png') },
      { index: 2, mime: 'image/png', width: 80, height: 100, path: join(dir, 'page-2.png') },
    ]);
    expect(readdirSync(dir).sort()).toEqual(['page-1.png', 'page-2.png']);
    expect(box.gets.every((g) => g.maxBytes === PDF_LIMITS.pngBytesPerPage)).toBe(true);
  });

  it('render refuses a downloaded page that is not a PNG', async () => {
    const box = new FakeBox();
    box.files.set('page-1.png', Buffer.from('<html>not a png at all, but long enough to look like a header</html>'));
    const e = await code(createPdfTool(box)!.render(JOB, 1, dir));
    expect(e.code).toBe('pdf_unreadable');
    expect(readdirSync(dir)).toEqual([]);
  });

  it('render refuses a page header of 9000 px before writing it', async () => {
    const box = new FakeBox();
    box.files.set('page-1.png', pngOf(40, 60));
    box.files.set('page-2.png', headerPng(9000, 100));
    const e = await code(createPdfTool(box)!.render(JOB, 2, dir));
    expect(e.code).toBe('pdf_unreadable');
    expect(readdirSync(dir)).toEqual([]);
  });

  it('render refuses a page under 16 px and a page over the byte limit', async () => {
    const box = new FakeBox();
    box.files.set('page-1.png', headerPng(8, 100));
    expect((await code(createPdfTool(box)!.render(JOB, 1, dir))).code).toBe('pdf_unreadable');
    box.files.set('page-1.png', Buffer.alloc(PDF_LIMITS.pngBytesPerPage + 1));
    expect((await code(createPdfTool(box)!.render(JOB, 1, dir))).code).toBe('pdf_unreadable');
  });

  it('render gives pdf_timeout and pdf_unreadable for a timeout and a failed exit', async () => {
    const box = new FakeBox();
    box.replies.pdftoppm = { timedOut: true, exitCode: null };
    expect((await code(createPdfTool(box)!.render(JOB, 1, dir))).code).toBe('pdf_timeout');
    box.replies.pdftoppm = { exitCode: 1 };
    expect((await code(createPdfTool(box)!.render(JOB, 1, dir))).code).toBe('pdf_unreadable');
  });

  it('render refuses a page count outside 1 to 6', async () => {
    const tool = createPdfTool(new FakeBox())!;
    await expect(tool.render(JOB, 0, dir)).rejects.toThrow();
    await expect(tool.render(JOB, 7, dir)).rejects.toThrow();
    await expect(tool.render(JOB, 1.5, dir)).rejects.toThrow();
  });

  it('a job id that is not a server made id is refused before any call', async () => {
    const box = new FakeBox();
    const tool = createPdfTool(box)!;
    await expect(tool.pageCount('../x', PDF)).rejects.toThrow();
    await expect(tool.render('a b', 1, dir)).rejects.toThrow();
    await expect(tool.text('', 1)).rejects.toThrow();
    expect(box.calls.length + box.puts.length).toBe(0);
  });
});

describe('text', () => {
  it('text is cut to the limit and keeps line breaks only', async () => {
    const box = new FakeBox();
    box.files.set('text.txt', Buffer.from('Kuliah\u0000 Maghrib\r\nUstaz\u0007 Ahmad\tbin Ali\n' + 'a'.repeat(70_000), 'utf8'));
    const t = (await createPdfTool(box)!.text(JOB, 1))!;
    expect(t.length).toBe(60_000);
    expect(t.startsWith('Kuliah Maghrib\nUstaz Ahmad bin Ali\n')).toBe(true);
    expect(/[\u0000-\u0009\u000b-\u001f\u007f]/.test(t)).toBe(false);
    const argv = box.calls[0]!.argv;
    expect(argv.slice(argv.indexOf('pdftotext'))).toEqual([
      'pdftotext', '-f', '1', '-l', '1', '-layout', '-enc', 'UTF-8', '-nopgbrk', 'source.pdf', 'text.txt',
    ]);
    expect(box.gets[0]).toEqual({ name: 'text.txt', maxBytes: 256 * 1024 });
  });

  it('text gives null for an empty layer', async () => {
    const box = new FakeBox();
    box.files.set('text.txt', Buffer.from(' \n\n  \u0000\n'));
    expect(await createPdfTool(box)!.text(JOB, 1)).toBeNull();
  });

  it('text gives pdf_timeout on a timeout', async () => {
    const box = new FakeBox();
    box.replies.pdftotext = { timedOut: true, exitCode: null };
    expect((await code(createPdfTool(box)!.text(JOB, 1))).code).toBe('pdf_timeout');
  });
});

describe('dropSource', () => {
  it('dropSource removes source.pdf with a fixed argv and never throws', async () => {
    const box = new FakeBox();
    const tool = createPdfTool(box)!;
    await tool.dropSource(JOB);
    expect(box.calls[0]!.argv).toEqual(['rm', '-f', 'source.pdf']);
    box.exec = async () => { throw new Error('gone'); };
    await expect(tool.dropSource(JOB)).resolves.toBeUndefined();
  });

  it('dropSource removes the whole job folder when the box can, without an rm call, and never throws', async () => {
    const box = new FakeBox();
    const removed: string[] = [];
    (box as PdfBox).remove = async (jobId: string) => { removed.push(jobId); };
    const tool = createPdfTool(box)!;
    await tool.dropSource(JOB);
    expect(removed).toEqual([JOB]);
    expect(box.calls).toEqual([]);
    (box as PdfBox).remove = async () => { throw new Error('gone'); };
    await expect(tool.dropSource(JOB)).resolves.toBeUndefined();
    expect(box.calls).toEqual([]);
  });
});
