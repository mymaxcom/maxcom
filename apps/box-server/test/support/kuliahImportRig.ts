import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import { PNG } from 'pngjs';
import { parseJakimCsv } from '@surau/core';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { FakeReader } from '../../src/kuliahImport/reader.ts';
import type { FakeReaderScript } from '../../src/kuliahImport/reader.ts';
import type { KuliahImportOption } from '../../src/kuliahImport/index.ts';
import type { KuliahImportPorts, PortPage, ReaderPort } from '../../src/kuliahImport/ports.ts';
import { importDays } from '../../src/prayerStore.ts';
import { TEST_PIN, loginAs } from '../authHelpers.ts';
import type { Login } from '../authHelpers.ts';
import { buildCloud } from './fakeCloud.ts';
import type { TestCloud } from './fakeCloud.ts';
import { jpeg } from './jpeg.ts';

export const SURAU_A = 'zalpha-surau';
export const SURAU_B = 'zbravo-surau';
/** 27 Nov 2026, noon in the surau's time zone. */
export const START = Date.parse('2026-11-27T04:00:00.000Z');
const SGR = parseJakimCsv(readFileSync(fileURLToPath(new URL('../../../../packages/core/test/fixtures/SGR01-2026.csv', import.meta.url)), 'utf8'));

export const PAGE_W = 200;
export const PAGE_H = 300;

/** A real PNG (the page the fake intake leaves in the job folder). */
export function png(width = PAGE_W, height = PAGE_H): Buffer {
  const p = new PNG({ width, height });
  p.data.fill(255);
  return PNG.sync.write(p);
}

/** One row as the reader writes it (raw, before the server cleans it). */
export function rawRow(day: number, o: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    day, otherMonth: false, isLecture: true, label: 'Kuliah Maghrib', topic: 'Tafsir Surah Contoh', lecturer: 'Ustaz Ahmad bin Ali', otherText: null,
    face: { x: 20, y: 20, w: 60, h: 60 }, confidence: 0.95, ...o,
  };
}

export function rawResult(rows: Record<string, unknown>[], month = 12, year = 2026): Record<string, unknown> {
  return { month, year, heading: `Jadual Kuliah ${month}/${year}`, imageWidth: PAGE_W, imageHeight: PAGE_H, rows };
}

/** The type of a file by its first bytes, the way the real intake does (a fake: no decoder here). */
function fakeSniff(bytes: Buffer): 'jpeg' | 'png' | 'pdf' {
  const refuse = (code: string, status: number, detail?: Record<string, number>): never => { throw Object.assign(new Error(code), { code, status, ...(detail ? { detail } : {}) }); };
  if (bytes.length === 0) return refuse('empty', 400);
  let kind: 'jpeg' | 'png' | 'pdf';
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) kind = 'jpeg';
  else if (bytes[0] === 0x89 && bytes.toString('latin1', 1, 4) === 'PNG') kind = 'png';
  else if (bytes.subarray(0, 1024).includes('%PDF-', 0, 'latin1')) kind = 'pdf';
  else return refuse('unsupported_type', 400);
  const max = kind === 'pdf' ? 10 * 1024 * 1024 : 8 * 1024 * 1024;
  if (bytes.length > max) return refuse('too_large', 413, { bytes: bytes.length, max });
  return kind;
}

export interface Prepared { jobId: string; kind: string }

export interface RigOptions {
  /** Script of the default reader, or a reader of the test's own (null: not configured). */
  script?: FakeReaderScript;
  reader?: ReaderPort | null;
  globalPerDay?: number;
  pdf?: boolean;
  /** Replaces all ports (the wired test: real intake, reader client and crop over a fake service). */
  ports?: KuliahImportPorts;
  /** Replaces the fake intake. */
  prepare?: KuliahImportPorts['prepare'];
  crop?: KuliahImportPorts['crop'];
  /** The most one file may take to prepare (default: the pipeline's own). */
  prepareBudgetMs?: number;
  /** Gap between looks at a stopped run (default here 1 ms, so a reader that never ends does not hold a test for a minute). */
  releasePollMs?: number;
  /** The longest a PDF intake holds the reader machine after its budget (default: the pipeline's own). */
  pdfHoldCapMs?: number;
}

export interface Rig {
  cloud: TestCloud;
  app: FastifyInstance;
  db: DatabaseSync;
  dir: string;
  reader: ReaderPort | null;
  prepared: Prepared[];
  cropped: string[];
  /** Surau A: a media person, a person with no assets right (treasurer), and a media person of surau B. */
  media: Login;
  treasurer: Login;
  other: Login;
  clock: { ms: number };
  advance(ms: number): void;
  call(who: Login | null, method: 'GET' | 'POST' | 'PUT' | 'DELETE', url: string, payload?: unknown, headers?: Record<string, string>): Promise<{ status: number; json: Record<string, any>; body: Buffer; headers: Record<string, any> }>;
  upload(who: Login | null, bytes: Buffer, name?: string, type?: string): Promise<{ status: number; json: Record<string, any>; headers: Record<string, any> }>;
  /** Runs the pipeline rounds (with the clock stepping on) until nothing more happens. */
  drive(rounds?: number, stepMs?: number): Promise<void>;
  /** Uploads a picture and drives it to ready; returns the job. */
  readyJob(who?: Login, rows?: Record<string, unknown>[]): Promise<Record<string, any>>;
  close(): Promise<void>;
}

export function aliPage(): Buffer { return png(); }

export async function buildRig(o: RigOptions = {}): Promise<Rig> {
  const clock = { ms: START };
  const prepared: Prepared[] = [];
  const cropped: string[] = [];
  const reader: ReaderPort | null = o.ports !== undefined ? o.ports.reader : o.reader !== undefined ? o.reader : new FakeReader({ result: rawResult([rawRow(3)]), ...(o.script ?? {}) });
  const ports: KuliahImportPorts = o.ports ?? {
    sniff: fakeSniff,
    prepare: o.prepare ?? (async (bytes, workDir, jobId) => {
      const kind = fakeSniff(bytes);
      if (bytes.includes('SEVENPAGES')) throw Object.assign(new Error('pdf_pages'), { code: 'pdf_pages', status: 400, detail: { pages: 7, max: 6 } });
      prepared.push({ jobId, kind });
      const pages: PortPage[] = [];
      const n = kind === 'pdf' ? 2 : 1;
      for (let i = 1; i <= n; i++) {
        const path = join(workDir, `page-${i}.png`);
        writeFileSync(path, png());
        pages.push({ index: i, mime: 'image/png', width: PAGE_W, height: PAGE_H, path, ...(kind === 'pdf' ? { onReader: true as const } : {}) });
      }
      return { kind, sha256: createHash('sha256').update(bytes).digest('hex'), pages, textLayer: kind === 'pdf' ? 'Jadual kuliah bulan Disember' : null };
    }),
    reader,
    crop: o.crop ?? ((pagePath) => { cropped.push(pagePath); return jpeg(4000, 512, 512); }),
    ...(o.pdf !== undefined ? { pdf: o.pdf } : {}),
  };
  const option: KuliahImportOption = { ports, tickMs: 3_600_000, sweepMs: 3_600_000, ...(o.globalPerDay !== undefined ? { globalPerDay: o.globalPerDay } : {}), ...(o.prepareBudgetMs !== undefined ? { prepareBudgetMs: o.prepareBudgetMs } : {}), releasePollMs: o.releasePollMs ?? 1, ...(o.pdfHoldCapMs !== undefined ? { pdfHoldCapMs: o.pdfHoldCapMs } : {}) };
  const cloud = buildCloud('0c10ad000000000c', { now: () => new Date(clock.ms), kuliahImport: option });
  const app = cloud.app;
  const db = app.surau.db;
  for (const id of [SURAU_A, SURAU_B]) {
    db.prepare('INSERT OR IGNORE INTO suraus (id, name, created_at, created_by) VALUES (?, ?, ?, ?)').run(id, `Surau Contoh ${id}`, new Date().toISOString(), 'test');
  }
  await app.ready();
  const media = await loginAs(app, 'media', TEST_PIN, SURAU_A);
  const treasurer = await loginAs(app, 'treasurer', TEST_PIN, SURAU_A);
  const other = await loginAs(app, 'media', TEST_PIN, SURAU_B);

  const call: Rig['call'] = async (who, method, url, payload, headers = {}) => {
    const res = await app.inject({
      method, url, headers: { ...(who !== null ? who.headers : {}), ...headers },
      ...(payload !== undefined ? { payload: payload as object } : {}),
    });
    let json: Record<string, any> = {};
    try { json = res.json() as Record<string, any>; } catch { json = {}; }
    return { status: res.statusCode, json, body: res.rawPayload, headers: res.headers };
  };
  const upload: Rig['upload'] = async (who, bytes, name = 'jadual.png', type = 'application/octet-stream') => {
    const res = await app.inject({
      method: 'POST', url: `/api/kuliah/import/jobs?name=${encodeURIComponent(name)}`,
      headers: { ...(who !== null ? who.headers : {}), 'content-type': type }, payload: bytes,
    });
    let json: Record<string, any> = {};
    try { json = res.json() as Record<string, any>; } catch { json = {}; }
    return { status: res.statusCode, json, headers: res.headers };
  };
  const rig: Rig = {
    cloud, app, db, dir: cloud.dir, reader, prepared, cropped, media, treasurer, other, clock,
    advance: (ms) => { clock.ms += ms; },
    call, upload,
    drive: async (rounds = 6, stepMs = 6000) => {
      const p = app.kuliahImport.pipeline;
      if (p === null) return;
      for (let i = 0; i < rounds; i++) {
        await p.tick();
        await p.settled();
        clock.ms += stepMs;
      }
    },
    readyJob: async (who = media, rows) => {
      if (rows !== undefined && reader instanceof FakeReader) (reader as unknown as { script: FakeReaderScript }).script.result = rawResult(rows);
      const up = await upload(who, png());
      if (up.status !== 202) throw new Error(`upload refused: ${up.status} ${JSON.stringify(up.json)}`);
      await rig.drive();
      const got = await call(who, 'GET', `/api/kuliah/import/jobs/${up.json.job.id}`);
      return got.json.job as Record<string, any>;
    },
    close: () => cloud.close(),
  };
  return rig;
}

/** Puts a day with the given maghrib time (and a later isyak) into a surau's official days. */
export function setMaghrib(db: DatabaseSync, surauId: string, date: string, maghrib: string): void {
  const base = SGR.find((d) => d.date === date);
  if (base === undefined) throw new Error(`no official day ${date}`);
  importDays(db, 'SGR01', [{ ...base, times: { ...base.times, maghrib, isyak: '20:40' } }], 'test', undefined, undefined, surauId);
}

export function officialDay(date: string) {
  const d = SGR.find((x) => x.date === date);
  if (d === undefined) throw new Error(`no official day ${date}`);
  return d;
}

/** A lecturer record put straight into the content store of a surau (the test's own, bypassing the routes). */
export function putPenceramah(r: Rig, surau: string, id: string, name: string, photoAssetId?: string): void {
  const at = new Date().toISOString();
  r.db.prepare(
    `INSERT INTO content_items (surau_id, kind, id, json, updated_at, updated_by, deleted_at, rev, edited_at, origin) VALUES (?, 'penceramah', ?, ?, ?, 'test', NULL, ?, ?, 'local')`,
  ).run(surau, id, JSON.stringify({ id, name, ...(photoAssetId ? { photoAssetId } : {}), updatedAt: at, updatedBy: 'test' }), at, at, at);
}

export function allDays() { return SGR; }

/**
 * The import option for a cloud that only needs the feature to be configured (the isolation matrix): a reader that
 * answers every question with a scripted result and no timers. It never reaches a network.
 */
export function configuredOption(): KuliahImportOption {
  const ports: KuliahImportPorts = {
    sniff: fakeSniff,
    prepare: async () => { throw Object.assign(new Error('image_unreadable'), { code: 'image_unreadable', status: 400 }); },
    reader: new FakeReader({ result: rawResult([rawRow(3)]) }),
    crop: () => null,
  };
  return { ports, tickMs: 3_600_000, sweepMs: 3_600_000 };
}
