/**
 * The outside world of the timetable import, as structural types. The server code in this folder talks only to
 * these shapes; `index.ts` connects the real parts (file intake, the timetable reader service, the face crop).
 */
export interface PortPage { index: number; mime: 'image/png' | 'image/jpeg'; width: number; height: number; path: string; onReader?: true }

/** Throws an error carrying `{ code, status, detail? }` for a file that cannot be taken. */
export type SniffPort = (bytes: Buffer) => 'jpeg' | 'png' | 'pdf';

export type PreparePort = (bytes: Buffer, workDir: string, jobId: string) => Promise<{
  kind: 'jpeg' | 'png' | 'pdf';
  sha256: string;
  /** A PDF page carries `onReader: true`; pages pass through to the reader unchanged. */
  pages: PortPage[];
  textLayer: string | null;
}>;

export interface ReaderPort {
  start(job: { jobId: string; attempt: number; pages: readonly PortPage[]; textLayer: string | null }): Promise<{ runId: string }>;
  poll(runId: string): Promise<{ state: 'running' } | { state: 'done' } | { state: 'failed'; code: string }>;
  fetchResult(jobId: string): Promise<unknown>;
  stop(runId: string): Promise<void>;
  cleanup(jobId: string, pageCount: number): Promise<void>;
  verifyHook(rawBody: Buffer, headers: Readonly<Record<string, string | string[] | undefined>>, now: Date): { id: string; type: 'completed' | 'failed' | 'stopped' | 'waiting'; runId: string } | null;
  /** Starts the reader VM ahead of a read; at most one start in a short window; never throws. */
  warm?(): Promise<void>;
}

export type CropPort = (pagePath: string, rect: { x: number; y: number; w: number; h: number }) => Buffer | null;

export interface KuliahImportPorts {
  sniff: SniffPort;
  prepare: PreparePort;
  /** Null: the reader service is not configured. */
  reader: ReaderPort | null;
  crop: CropPort;
  /** False: PDF files are not taken (no remote place to open them). Default: true when `reader` is set. */
  pdf?: boolean;
}

export interface PortError { code: string; status: number; detail?: Record<string, number> }

/** The `{ code, status, detail }` an intake error carries, or null for any other throw. */
export function portErrorOf(e: unknown): PortError | null {
  if (typeof e !== 'object' || e === null) return null;
  const r = e as { code?: unknown; status?: unknown; detail?: unknown };
  if (typeof r.code !== 'string' || typeof r.status !== 'number') return null;
  const detail = typeof r.detail === 'object' && r.detail !== null && !Array.isArray(r.detail)
    ? Object.fromEntries(Object.entries(r.detail as Record<string, unknown>).filter(([, v]) => typeof v === 'number' && Number.isFinite(v))) as Record<string, number>
    : undefined;
  return { code: r.code, status: r.status, ...(detail !== undefined ? { detail } : {}) };
}
