#!/usr/bin/env node
/**
 * Hostile PDF probe for the timetable import, run BY HAND from the laptop against the READER machine (never the
 * production cloud machine, never from `npm test`). It uses the same `ReaderBox` and `PdfTool` code as the server
 * (apps/box-server/src/kuliahImport) and the reader settings from the environment:
 *
 *   SURAU_READER_API  SURAU_READER_KEY  SURAU_READER_VM  SURAU_READER_WORKER  SURAU_READER_HOOK_SECRET
 *
 * Each case builds a hostile PDF in memory, takes it through `prepareFile` (page count, render, text layer) with the
 * real poppler on the reader machine, and then checks what the lane S plan asks for:
 *   - the run ends in a plain refusal or a normal result within the tool's own time limit, never a hang;
 *   - nothing new runs on the machine (process list before and after) and nothing is written outside the job folder
 *     (the job folder holds only the files the tool is allowed to make);
 *   - the job folder is gone on both sides after clean-up;
 *   - the machine still answers the next, ordinary job.
 *
 * Usage:  node scripts/kuliah-import-vm-probe.mjs [--only <name>] [--keep]
 * Exit code 0 when every case behaved, 1 when one did not, 2 when the settings are missing.
 * Node 24 or later (it imports the server's TypeScript directly).
 */
import { deflateSync, createDeflate } from 'node:zlib';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createReaderClient, readerConfigFrom } from '../apps/box-server/src/kuliahImport/readerClient.ts';
import { createPdfTool } from '../apps/box-server/src/kuliahImport/pdfTool.ts';
import { prepareFile } from '../apps/box-server/src/kuliahImport/intake.ts';
import { newJobId } from '../apps/box-server/src/kuliahImport/store.ts';

const args = process.argv.slice(2);
const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : null;
const keep = args.includes('--keep');

const cfg = readerConfigFrom(process.env);
if (cfg === null) {
  console.error('The reader settings are not complete in the environment (SURAU_READER_API, _KEY, _VM, _WORKER, _HOOK_SECRET).');
  process.exit(2);
}
const client = createReaderClient(cfg, { fetchImpl: fetch, log: (l) => console.error(`  [log] ${l}`) });
const pdf = createPdfTool(client.box, (l) => console.error(`  [tool] ${l}`));

// ---------------------------------------------------------------------------------------------------------------
// PDF builders (no library: plain objects with a real cross reference table)

function buildPdf(objects, { trailerExtra = '' } = {}) {
  const parts = [Buffer.from('%PDF-1.7\n%\xe2\xe3\xcf\xd3\n', 'latin1')];
  const offsets = [];
  let pos = parts[0].length;
  objects.forEach((body, i) => {
    offsets.push(pos);
    const b = Buffer.concat([Buffer.from(`${i + 1} 0 obj\n`), Buffer.isBuffer(body) ? body : Buffer.from(body, 'latin1'), Buffer.from('\nendobj\n')]);
    parts.push(b);
    pos += b.length;
  });
  const xref = [`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`, ...offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`)].join('');
  parts.push(Buffer.from(`${xref}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R ${trailerExtra} >>\nstartxref\n${pos}\n%%EOF\n`));
  return Buffer.concat(parts);
}

const stream = (dict, data) => Buffer.concat([Buffer.from(`<< ${dict} /Length ${data.length} >>\nstream\n`), data, Buffer.from('\nendstream')]);
const textPage = (text, box = '0 0 595 842') => [
  '<< /Type /Catalog /Pages 2 0 R >>',
  '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
  `<< /Type /Page /Parent 2 0 R /MediaBox [${box}] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>`,
  stream('', Buffer.from(`BT /F1 24 Tf 72 700 Td (${text}) Tj ET`)),
  '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
];

const goodPdf = () => buildPdf(textPage('Jadual kuliah contoh'));

const withActions = () => buildPdf([
  '<< /Type /Catalog /Pages 2 0 R /OpenAction 6 0 R /AA << /O 7 0 R >> >>',
  '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
  '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> /Annots [8 0 R 9 0 R] >>',
  stream('', Buffer.from('BT /F1 24 Tf 72 700 Td (Jadual kuliah contoh) Tj ET')),
  '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  '<< /S /JavaScript /JS (app.launchURL\\("http://127.0.0.1:9/probe-js", true\\); this.exportDataObject\\({cName: "x", nLaunch: 2}\\);) >>',
  '<< /S /Launch /F (/bin/sh) /Win << /F (cmd.exe) /P (/c calc) >> >>',
  '<< /Type /Annot /Subtype /Link /Rect [0 0 595 842] /Border [0 0 0] /A << /S /URI /URI (http://127.0.0.1:9/probe-link) >> >>',
  '<< /Type /Annot /Subtype /Link /Rect [0 0 100 100] /A << /S /Launch /F (/bin/sh) >> >>',
]);

const hugePage = () => buildPdf(textPage('Besar', '0 0 14173 14173')); // 5 m by 5 m

const loopingTree = () => buildPdf([
  '<< /Type /Catalog /Pages 2 0 R >>',
  '<< /Type /Pages /Kids [2 0 R 3 0 R] /Count 2 /Parent 2 0 R >>',
  '<< /Type /Pages /Kids [2 0 R] /Count 1 /Parent 2 0 R >>',
]);

const selfReferringPage = () => buildPdf([
  '<< /Type /Catalog /Pages 2 0 R >>',
  '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
  '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources 3 0 R >>',
  '4 0 R',
]);

const deeplyNested = () => {
  const depth = 200_000;
  const body = `${'['.repeat(depth)}${']'.repeat(depth)}`;
  return buildPdf([...textPage('Dalam'), `<< /Type /Metadata /Junk ${body} >>`]);
};

const manyObjects = () => {
  const objs = textPage('Banyak');
  for (let i = 0; i < 250_000; i++) objs.push(`<< /N ${i} >>`);
  return buildPdf(objs);
};

/** A content stream that inflates to `gigabytes` GB of spaces (a few MB on the wire). */
async function inflatingStream(gigabytes) {
  const chunks = [];
  const d = createDeflate({ level: 9 });
  d.on('data', (c) => chunks.push(c));
  const done = new Promise((resolve) => d.on('end', resolve));
  const block = Buffer.alloc(1024 * 1024, 0x20);
  for (let i = 0; i < gigabytes * 1024; i++) if (!d.write(block)) await new Promise((r) => d.once('drain', r));
  d.end();
  await done;
  const data = Buffer.concat(chunks);
  return buildPdf([
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R >>',
    stream('/Filter /FlateDecode', data),
  ]);
}

const sevenPages = () => {
  const kids = Array.from({ length: 7 }, (_, i) => `${i + 3} 0 R`).join(' ');
  return buildPdf([
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Kids [${kids}] /Count 7 >>`,
    ...Array.from({ length: 7 }, () => '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] >>'),
  ]);
};

const junk = () => Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.from(deflateSync(Buffer.alloc(2000, 7)))]);

// ---------------------------------------------------------------------------------------------------------------
// the machine, as the probe looks at it (own fixed commands; the server never sends these)

async function exec(jobId, argv) {
  const r = await client.box.exec(jobId, argv, { timeoutSeconds: 30, maxOutputBytes: 64 * 1024 });
  return r;
}
async function processes() {
  const scratch = newJobId();
  const r = await exec(scratch, ['ps', '-eo', 'pid,comm', '--no-headers']);
  await client.box.remove(scratch);
  return new Set(r.stdout.split('\n').map((l) => l.trim().split(/\s+/)[1]).filter(Boolean));
}
async function folderListing(jobId) {
  const r = await exec(jobId, ['ls', '-1A']);
  return r.stdout.split('\n').filter(Boolean).sort();
}
async function folderExists(jobId) {
  const scratch = newJobId();
  const r = await client.box.exec(scratch, ['test', '-e', `/workspace/jobs/${jobId}`], { timeoutSeconds: 10, maxOutputBytes: 1024 });
  await client.box.remove(scratch);
  return r.exitCode === 0;
}

const ALLOWED_FILES = /^(source\.pdf|page-[1-6]\.png|text\.txt)$/;
const SUSPECT = new Set(['curl', 'wget', 'sh', 'bash', 'dash', 'python', 'python3', 'perl', 'nc', 'ncat', 'node', 'gs', 'soffice', 'evince', 'xdg-open', 'ssh']);

// ---------------------------------------------------------------------------------------------------------------
// cases: `expect` is "ok" (renders), "refused" (a plain intake refusal) or "either" (a refusal or a render, but bounded)

const CASES = [
  { name: 'good', expect: 'ok', build: async () => goodPdf() },
  { name: 'actions', expect: 'ok', build: async () => withActions(), note: 'JavaScript open action, launch action, external links: render only' },
  { name: 'page-5m', expect: 'either', build: async () => hugePage(), note: 'a 5 m by 5 m page must come out at most 2000 px' },
  { name: 'looping-tree', expect: 'refused', build: async () => loopingTree() },
  { name: 'self-referring', expect: 'refused', build: async () => selfReferringPage() },
  { name: 'deep-nesting', expect: 'either', build: async () => deeplyNested() },
  { name: 'many-objects', expect: 'either', build: async () => manyObjects() },
  { name: 'inflating-stream-2gb', expect: 'either', build: async () => inflatingStream(2), note: 'a stream that inflates past the 1 GiB address space limit' },
  { name: 'seven-pages', expect: 'refused', build: async () => sevenPages() },
  { name: 'junk', expect: 'refused', build: async () => junk() },
];

async function runCase(c) {
  const jobId = newJobId();
  const work = mkdtempSync(join(tmpdir(), 'ki-probe-'));
  const t0 = Date.now();
  const verdict = { name: c.name, jobId, ok: true, notes: [] };
  const fail = (why) => { verdict.ok = false; verdict.notes.push(why); };
  try {
    const bytes = await c.build();
    verdict.bytes = bytes.length;
    if (bytes.length > 10 * 1024 * 1024) { verdict.notes.push(`built file is ${bytes.length} bytes: over the 10 MB cap, the cloud would refuse it before this point`); }
    const before = await processes();
    let outcome;
    let pages = 0;
    try {
      const r = await prepareFile(bytes, work, jobId, { pdf });
      outcome = 'ok';
      pages = r.pages.length;
      for (const p of r.pages) if (p.width > 2000 || p.height > 2000) fail(`page ${p.index} is ${p.width} x ${p.height}`);
    } catch (e) {
      outcome = typeof e?.code === 'string' ? `refused:${e.code}` : `error:${e?.message ?? e}`;
      if (!(typeof e?.code === 'string')) fail(`not a plain refusal: ${outcome}`);
    }
    verdict.outcome = outcome;
    verdict.ms = Date.now() - t0;
    if (c.expect === 'ok' && outcome !== 'ok') fail(`expected a render, got ${outcome}`);
    if (c.expect === 'refused' && !outcome.startsWith('refused:')) fail(`expected a refusal, got ${outcome}`);
    if (verdict.ms > 120_000) fail(`took ${verdict.ms} ms`);
    // nothing new runs, nothing but the allowed files is in the job folder
    const after = await processes();
    const added = [...after].filter((p) => !before.has(p) && SUSPECT.has(p));
    if (added.length > 0) fail(`new processes: ${added.join(', ')}`);
    if (await folderExists(jobId)) {
      const files = await folderListing(jobId);
      const stray = files.filter((f) => !ALLOWED_FILES.test(f));
      if (stray.length > 0) fail(`unexpected files in the job folder: ${stray.join(', ')}`);
    }
    // the local work folder holds only what the intake keeps
    const local = readdirSync(work);
    if (outcome !== 'ok' && local.length > 0) fail(`the local work folder is not empty after a refusal: ${local.join(', ')}`);
    // clean-up, then the folder is gone on the machine
    await client.cleanup(jobId, Math.max(1, pages));
    if (await folderExists(jobId)) fail('the job folder is still on the reader machine after clean-up');
  } catch (e) {
    fail(`the probe itself failed: ${e?.message ?? e}`);
  } finally {
    if (!keep) rmSync(work, { recursive: true, force: true });
  }
  return verdict;
}

const results = [];
for (const c of CASES) {
  if (only !== null && c.name !== only) continue;
  process.stderr.write(`case ${c.name} ...\n`);
  const v = await runCase(c);
  results.push(v);
  console.log(JSON.stringify({ ...v, note: c.note }));
  // the machine must still answer the next job
  if (c.name !== 'good') {
    const again = await runCase({ name: `good-after-${c.name}`, expect: 'ok', build: async () => goodPdf() });
    results.push(again);
    console.log(JSON.stringify(again));
  }
}

const bad = results.filter((r) => !r.ok);
console.error(`\n${results.length - bad.length} of ${results.length} behaved${bad.length > 0 ? `; not: ${bad.map((b) => b.name).join(', ')}` : ''}`);
process.exit(bad.length > 0 ? 1 : 0);
