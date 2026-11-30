import { rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { KI_LIMITS } from '@surau/core';
import { IntakeError, type PageImage } from './intake.ts';

/**
 * PDF handling for the timetable import. The PDF is never opened on the cloud server. It is put in
 * the job folder of the remote reader machine and turned into page pictures and a text layer there,
 * by fixed argument arrays (poppler tools under prlimit). Nothing from the file, its name or the
 * request becomes part of an argument, a path or the environment.
 */

/** The remote place the PDF is handled in. The reader client implements it. Paths are under the job
 *  folder the box derives from `jobId`; `name` matches /^[a-z0-9.-]{1,32}$/. */
export interface PdfBox {
  put(jobId: string, name: string, bytes: Buffer): Promise<void>;
  exec(jobId: string, argv: readonly string[], o: { timeoutSeconds: number; maxOutputBytes: number }): Promise<{ stdout: string; stderr: string; exitCode: number | null; timedOut: boolean }>;
  get(jobId: string, name: string, maxBytes: number): Promise<Buffer>;
  /** Removes the job's whole folder on the reader machine. Never throws. */
  remove?(jobId: string): Promise<void>;
}

export interface PdfTool {
  pageCount(jobId: string, bytes: Buffer): Promise<number>;
  render(jobId: string, pages: number, workDir: string): Promise<PageImage[]>;
  text(jobId: string, pages: number): Promise<string | null>;
  dropSource(jobId: string): Promise<void>;
}

export const PDF_LIMITS = {
  timeoutSeconds: 25,
  addressSpaceBytes: 1024 * 1024 * 1024,
  cpuSeconds: 20,
  fileBytes: 40 * 1024 * 1024,
  openFiles: 64,
  maxOutputBytes: 16 * 1024,
  pngBytesPerPage: 16 * 1024 * 1024,
} as const;

/** The environment the box gives every command (the box applies it; the cloud sends no value). */
export const PDF_ENV = { PATH: '/usr/bin:/bin', LC_ALL: 'C.UTF-8' } as const;

const MAX_PAGES = KI_LIMITS.pdfPages;
const PAGE_SIDE_MIN = 16;
const PAGE_SIDE_MAX = KI_LIMITS.pageMaxSide;
const MAX_INCHES = 200;
const TEXT_FILE_BYTES = 256 * 1024;
const TEXT_LAYER_CHARS = KI_LIMITS.textLayerChars;
const JOB_ID = /^[0-9a-z]{20}$/;
const PNG_SIG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** `prlimit` limits inside the machine, then the tool and its fixed arguments. */
export function limitedArgv(tool: 'pdfinfo' | 'pdftoppm' | 'pdftotext', args: readonly string[]): string[] {
  return [
    'prlimit',
    `--as=${PDF_LIMITS.addressSpaceBytes}`,
    `--cpu=${PDF_LIMITS.cpuSeconds}`,
    `--fsize=${PDF_LIMITS.fileBytes}`,
    `--nofile=${PDF_LIMITS.openFiles}`,
    '--',
    tool,
    ...args,
  ];
}

function checkJob(jobId: string): void {
  if (typeof jobId !== 'string' || !JOB_ID.test(jobId)) throw new Error('invalid job id');
}

function checkPages(pages: number): void {
  if (!Number.isInteger(pages) || pages < 1 || pages > MAX_PAGES) throw new Error('invalid page count');
}

/** The log line of a failed tool run: the tool, its exit code and whether it timed out. Never the tool's output (it may hold parts of the file). */
function logLine(tool: string, exitCode: number | null, timedOut: boolean): string {
  return `reader ${tool}: exit ${exitCode === null ? 'none' : String(exitCode)}${timedOut ? ' timed out' : ''}`;
}

export function createPdfTool(box: PdfBox | null, log: (line: string) => void = () => {}): PdfTool | null {
  if (!box) return null;
  const b: PdfBox = box;

  async function run(jobId: string, tool: 'pdfinfo' | 'pdftoppm' | 'pdftotext', args: readonly string[]) {
    let r: Awaited<ReturnType<PdfBox['exec']>>;
    try {
      r = await b.exec(jobId, limitedArgv(tool, args), { timeoutSeconds: PDF_LIMITS.timeoutSeconds, maxOutputBytes: PDF_LIMITS.maxOutputBytes });
    } catch {
      throw new IntakeError('pdf_unavailable', 503);
    }
    if (r.timedOut) {
      log(logLine(tool, r.exitCode, true));
      throw new IntakeError('pdf_timeout', 503);
    }
    if (r.exitCode !== 0) {
      log(logLine(tool, r.exitCode, false));
      if (tool === 'pdfinfo' && /incorrect password/i.test(r.stderr)) throw new IntakeError('pdf_encrypted', 400);
      throw new IntakeError('pdf_unreadable', 400);
    }
    return r;
  }

  async function fetch(jobId: string, name: string, maxBytes: number): Promise<Buffer> {
    try {
      return await b.get(jobId, name, maxBytes);
    } catch {
      throw new IntakeError('pdf_unreadable', 400);
    }
  }

  return {
    async pageCount(jobId, bytes) {
      checkJob(jobId);
      try {
        await b.put(jobId, 'source.pdf', bytes);
      } catch {
        throw new IntakeError('pdf_unavailable', 503);
      }
      const r = await run(jobId, 'pdfinfo', ['source.pdf']);
      const enc = /^Encrypted:\s+(\S+)/m.exec(r.stdout);
      if (enc && enc[1]!.toLowerCase() === 'yes') throw new IntakeError('pdf_encrypted', 400);
      const pg = /^Pages:\s+(\d+)\s*$/m.exec(r.stdout);
      const pages = pg ? Number(pg[1]) : 0;
      if (!Number.isInteger(pages) || pages < 1) throw new IntakeError('pdf_unreadable', 400);
      if (pages > MAX_PAGES) throw new IntakeError('pdf_pages', 400, { pages, max: MAX_PAGES });
      const sz = /^Page size:\s+([\d.]+) x ([\d.]+) pts/m.exec(r.stdout);
      if (sz) {
        const w = Number(sz[1]);
        const h = Number(sz[2]);
        if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0 || w / 72 > MAX_INCHES || h / 72 > MAX_INCHES) {
          throw new IntakeError('pdf_unreadable', 400);
        }
      }
      return pages;
    },

    async render(jobId, pages, workDir) {
      checkJob(jobId);
      checkPages(pages);
      await run(jobId, 'pdftoppm', ['-png', '-r', '150', '-scale-to', '2000', '-f', '1', '-l', String(pages), 'source.pdf', 'page']);
      const got: Array<{ index: number; name: string; bytes: Buffer; width: number; height: number }> = [];
      for (let n = 1; n <= pages; n++) {
        const name = `page-${n}.png`;
        const bytes = await fetch(jobId, name, PDF_LIMITS.pngBytesPerPage);
        if (bytes.length < 24 || !PNG_SIG.every((v, i) => bytes[i] === v) || bytes.toString('latin1', 12, 16) !== 'IHDR') {
          throw new IntakeError('pdf_unreadable', 400);
        }
        const width = bytes.readUInt32BE(16);
        const height = bytes.readUInt32BE(20);
        if (width < PAGE_SIDE_MIN || width > PAGE_SIDE_MAX || height < PAGE_SIDE_MIN || height > PAGE_SIDE_MAX) {
          throw new IntakeError('pdf_unreadable', 400);
        }
        got.push({ index: n, name, bytes, width, height });
      }
      const out: PageImage[] = [];
      try {
        for (const g of got) {
          const path = join(workDir, g.name);
          writeFileSync(path, g.bytes, { mode: 0o600 });
          // not marked as on the reader: the job folder there is removed after intake (dropSource), the read uploads this copy
          out.push({ index: g.index, mime: 'image/png', width: g.width, height: g.height, path });
        }
      } catch (e) {
        for (const g of got) {
          try { rmSync(join(workDir, g.name), { force: true }); } catch { /* best effort */ }
        }
        throw e;
      }
      return out;
    },

    async text(jobId, pages) {
      checkJob(jobId);
      checkPages(pages);
      await run(jobId, 'pdftotext', ['-f', '1', '-l', String(pages), '-layout', '-enc', 'UTF-8', '-nopgbrk', 'source.pdf', 'text.txt']);
      const raw = (await fetch(jobId, 'text.txt', TEXT_FILE_BYTES)).toString('utf8');
      const cleaned = raw
        .replace(/\r\n?/g, '\n')
        .replace(/\t/g, ' ')
        .replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f]/g, '');
      const cut = [...cleaned].slice(0, TEXT_LAYER_CHARS).join('');
      return cut.trim() === '' ? null : cut;
    },

    /**
     * After intake the job leaves nothing on the reader machine: the pages and the text are on the cloud, and the read
     * uploads them again. So no surau's file waits on the reader machine while another surau's read runs. Falls back to
     * removing the source only when the box cannot remove a folder. Never throws.
     */
    async dropSource(jobId) {
      try {
        checkJob(jobId);
        if (typeof b.remove === 'function') await b.remove(jobId);
        else await b.exec(jobId, ['rm', '-f', 'source.pdf'], { timeoutSeconds: PDF_LIMITS.timeoutSeconds, maxOutputBytes: PDF_LIMITS.maxOutputBytes });
      } catch {
        /* never throws */
      }
    },
  };
}
