import type { DatabaseSync } from 'node:sqlite';
import type { Limiters } from '../auth/authz.ts';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { KI_LIMITS } from '@surau/core';
import type { ChangeBus } from '../events.ts';
import { cropFace } from './faceCrop.ts';
import { prepareFile, sniffFile } from './intake.ts';
import { ImportPipeline } from './pipeline.ts';
import { createPdfTool } from './pdfTool.ts';
import type { KuliahImportPorts } from './ports.ts';
import { createReaderClient, readerConfigFrom } from './readerClient.ts';
import { registerKuliahImportRoutes } from './routes.ts';
import type { KuliahRouteDeps } from './routes.ts';

export { globalPerDayFrom } from './quota.ts';
export type { KuliahImportPorts } from './ports.ts';

/** `AppOptions.kuliahImport`: the outside parts, and the tuning a test shortens. */
export interface KuliahImportOption {
  ports: KuliahImportPorts;
  /** The ceiling over all suraus per day (default `KI_LIMITS.globalPerDay`). */
  globalPerDay?: number;
  /** How often the pipeline looks at its jobs (default 15 s). */
  tickMs?: number;
  /** How often old jobs and records are swept (default 10 min). */
  sweepMs?: number;
  /** The most one file may take to prepare before its job fails (default 90 s). */
  prepareBudgetMs?: number;
  /** Gap between looks at a stopped run until it has ended (default 5 s). */
  releasePollMs?: number;
  /** The longest a PDF intake holds the reader machine after its budget ran out (default 5 min). */
  pdfHoldCapMs?: number;
}

declare module 'fastify' {
  interface FastifyInstance {
    /** The timetable import's job machine: the cloud role with the option given, else null. */
    kuliahImport: { pipeline: ImportPipeline | null };
  }
}

/** Parts that refuse everything: used until the real ones are connected (and by a cloud given no option). */
function refusingPorts(): KuliahImportPorts {
  const refuse = (): never => { throw Object.assign(new Error('reader_unavailable'), { code: 'reader_unavailable', status: 503 }); };
  return { sniff: refuse, prepare: async () => refuse(), reader: null, crop: () => null, pdf: false };
}

/**
 * Connects the real parts: file intake, the timetable reader service (from the environment alone: `SURAU_READER_API`,
 * `SURAU_READER_KEY`, `SURAU_READER_VM`, `SURAU_READER_WORKER`, `SURAU_READER_HOOK_SECRET`) and the face crop. Without a
 * complete reader setting the reader is null and the feature answers `reader_unavailable`. PDF files need the reader
 * machine (they are opened there, never here); `SURAU_KULIAH_IMPORT_PDF=off` turns PDFs off alone.
 * Every outside call goes through `o.fetchImpl`.
 */
export function kuliahImportPortsFrom(env: NodeJS.ProcessEnv, o: { fetchImpl: typeof fetch; dataDir: string; log?: (line: string) => void }): KuliahImportPorts {
  const log = o.log ?? ((line: string): void => { console.error(line); });
  const cfg = readerConfigFrom(env);
  const client = cfg === null ? null : createReaderClient(cfg, { fetchImpl: o.fetchImpl, log });
  const pdfOff = (env.SURAU_KULIAH_IMPORT_PDF ?? '').trim().toLowerCase() === 'off';
  const pdf = client === null || pdfOff ? null : createPdfTool(client.box, log);
  return {
    sniff: sniffFile,
    prepare: (bytes, workDir, jobId) => prepareFile(bytes, workDir, jobId, { pdf }),
    reader: client,
    crop: cropFace,
    pdf: pdf !== null,
  };
}

/** One line for the start log: which parts are on, no values. */
export function partsLine(ports: KuliahImportPorts): string {
  return `Kuliah import: reader: ${ports.reader !== null ? 'on' : 'off'}, pdf: ${ports.reader !== null && ports.pdf !== false ? 'on' : 'off'}`;
}

export interface KuliahImportDeps {
  db: DatabaseSync;
  dataDir: string;
  bus: ChangeBus;
  now: () => Date;
  role: 'box' | 'cloud';
  actorOf: (request: FastifyRequest) => string;
  deviceOf: (request: FastifyRequest) => string | undefined;
  option: KuliahImportOption | undefined;
  /** False for an in-memory database with no data folder (some tests): no timer and no work folder. */
  realDataDir: boolean;
  limiters: Limiters;
  /** A box only: the signed relay of the import to the cloud (b2). */
  relay?: KuliahRouteDeps['relay'];
}

/**
 * Registers the routes on both roles. The pipeline, its timers and the work folders exist only on the cloud role with
 * the option given; a box relays every route to its cloud (b2) and writes no import table.
 */
export function registerKuliahImport(app: FastifyInstance, d: KuliahImportDeps): void {
  const on = d.role === 'cloud' && d.option !== undefined && d.realDataDir;
  const ports = d.option?.ports ?? refusingPorts();
  const pipeline = on
    ? new ImportPipeline({
      db: d.db, dataDir: d.dataDir, now: d.now, ports,
      ...(d.option!.tickMs !== undefined ? { tickMs: d.option!.tickMs } : {}),
      ...(d.option!.sweepMs !== undefined ? { sweepMs: d.option!.sweepMs } : {}),
      ...(d.option!.prepareBudgetMs !== undefined ? { prepareBudgetMs: d.option!.prepareBudgetMs } : {}),
      ...(d.option!.releasePollMs !== undefined ? { releasePollMs: d.option!.releasePollMs } : {}),
      ...(d.option!.pdfHoldCapMs !== undefined ? { pdfHoldCapMs: d.option!.pdfHoldCapMs } : {}),
    })
    : null;
  app.decorate('kuliahImport', { pipeline });
  registerKuliahImportRoutes(app, {
    db: d.db, dataDir: d.dataDir, bus: d.bus, now: d.now, role: d.role, actorOf: d.actorOf, deviceOf: d.deviceOf,
    ports, pipeline, globalPerDay: d.option?.globalPerDay ?? KI_LIMITS.globalPerDay, limiters: d.limiters,
    ...(d.relay !== undefined ? { relay: d.relay } : {}),
  });
  if (pipeline !== null) {
    app.addHook('onReady', async () => { pipeline.start(); });
    app.addHook('onClose', async () => {
      pipeline.stop();
      await pipeline.settled();
    });
  }
}
