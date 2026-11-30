import { createHmac, timingSafeEqual } from 'node:crypto';
import type { HookEvent } from './reader.ts';

/** Standard Webhooks check. The time window is 5 minutes both ways; the body is at most 64 KiB. */
export const HOOK_TOLERANCE_MS = 300_000;
export const HOOK_MAX_BYTES = 64 * 1024;

const ID_RE = /^[A-Za-z0-9_.-]{1,128}$/;
const TS_RE = /^[0-9]{1,12}$/;
const B64_RE = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;
const MAX_SIGNATURES = 10;
const RUN_ID_RE = /^[A-Za-z0-9_-]{4,120}$/;

function decodeBase64(v: string): Buffer | null {
  if (v === '' || v.length > 1024 || !B64_RE.test(v)) return null;
  return Buffer.from(v, 'base64');
}

/** One header, exactly once, as a string. A repeated header (array) or a missing one gives null. */
function single(headers: Readonly<Record<string, string | string[] | undefined>>, name: string): string | null {
  let found: string | null = null;
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() !== name) continue;
    if (typeof v !== 'string' || found !== null) return null;
    found = v;
  }
  return found;
}

/**
 * Signed content is `${id}.${timestamp}.${rawBody}` (raw bytes, exactly as received). Key: base64 decode of the secret after its
 * `whsec_` prefix. `webhook-signature` is a space separated list of `v1,<base64>`; any one equal under `timingSafeEqual` passes.
 * The body is parsed only after the check.
 */
export function verifyStandardWebhook(
  rawBody: Buffer,
  headers: Readonly<Record<string, string | string[] | undefined>>,
  secret: string,
  now: Date,
): { id: string; body: unknown } | null {
  if (!Buffer.isBuffer(rawBody) || rawBody.length === 0 || rawBody.length > HOOK_MAX_BYTES) return null;
  const id = single(headers, 'webhook-id');
  const timestamp = single(headers, 'webhook-timestamp');
  const signature = single(headers, 'webhook-signature');
  if (id === null || timestamp === null || signature === null) return null;
  if (!ID_RE.test(id) || !TS_RE.test(timestamp) || signature.length > 2048) return null;
  const seconds = Number(timestamp);
  if (!Number.isSafeInteger(seconds)) return null;
  if (Math.abs(now.getTime() - seconds * 1000) > HOOK_TOLERANCE_MS) return null;

  const key = decodeBase64(secret.startsWith('whsec_') ? secret.slice(6) : secret);
  if (key === null || key.length === 0) return null;
  const expected = createHmac('sha256', key)
    .update(Buffer.concat([Buffer.from(`${id}.${timestamp}.`), rawBody]))
    .digest();

  let ok = false;
  const parts = signature.split(' ').filter((p) => p !== '').slice(0, MAX_SIGNATURES);
  for (const part of parts) {
    const comma = part.indexOf(',');
    if (comma < 0 || part.slice(0, comma) !== 'v1') continue;
    const got = decodeBase64(part.slice(comma + 1));
    if (got === null || got.length !== expected.length) continue;
    if (timingSafeEqual(got, expected)) ok = true; // no early exit: every listed value is compared
  }
  if (!ok) return null;

  try {
    return { id, body: JSON.parse(rawBody.toString('utf8')) as unknown };
  } catch {
    return null;
  }
}

const EVENT_TYPES = new Set(['completed', 'failed', 'stopped', 'waiting']);

/**
 * The event from an already verified body. Only the type and the run id are read; any answer text in the body is ignored.
 * The type may carry a `run.` prefix. The run id is looked for in `data.run_id`, `data.runId`, `data.id`, `run_id`, `runId`, `run.id`.
 */
export function hookEventFrom(id: string, body: unknown): HookEvent | null {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return null;
  const b = body as Record<string, unknown>;
  const rawType = typeof b.type === 'string' ? b.type : typeof b.event === 'string' ? b.event : '';
  const type = rawType.replace(/^run[._]/, '');
  if (!EVENT_TYPES.has(type)) return null;
  const data = typeof b.data === 'object' && b.data !== null && !Array.isArray(b.data) ? (b.data as Record<string, unknown>) : {};
  const run = typeof b.run === 'object' && b.run !== null && !Array.isArray(b.run) ? (b.run as Record<string, unknown>) : {};
  const candidates = [data.run_id, data.runId, data.id, b.run_id, b.runId, run.id];
  const runId = candidates.find((c): c is string => typeof c === 'string' && RUN_ID_RE.test(c));
  if (runId === undefined) return null;
  return { id, type: type as HookEvent['type'], runId };
}
