import { createPublicKey, sign, verify, createPrivateKey } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type { JsonWebKey } from '../auth/crypto.ts';
import { BOX_CALL_WINDOW_MS, HDR_NONCE, HDR_SIG, HDR_TS, NONCE_KEEP_MS, sha256Hex, sitePublicKey } from '../sync/boxCall.ts';

/**
 * Signed relay of the lecture timetable import (release 2026.11.16 b2, decision kuliah-import-box-relay.md).
 * SECURITY scope.
 *
 * On the surau network the app talks only to its box. The box checks the person, then carries the call to the cloud
 * under `/api/sync/kuliah-relay/...` with the site's bearer token AND an ES256 signature by the box's sync key over:
 * this version, the method, the exact path with its query, the box id, the acting person's id, the time, a one-time
 * nonce and the body's hash. The cloud checks it with the public key it stored at link (`sites.public_jwk`), spends
 * the nonce once (the same replay store as the signed box calls), and only then acts as that person. A stolen bearer
 * token alone cannot relay, a captured call cannot be sent twice, and neither the person, the path, the query nor
 * the body can be swapped under a signature.
 */

export const RELAY_VERSION = 'maxcom-kirelay-v1';
export const HDR_USER = 'x-maxcom-acting-user';
export const RELAY_PREFIX = '/api/sync/kuliah-relay';

const NONCE_RE = /^[A-Za-z0-9_-]{22,64}$/;
const SIG_RE = /^[A-Za-z0-9_-]{86}$/;
const TS_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/;
/** A person's id as the sync stores it (sync/peopleIds.ts). */
export const USER_ID_RE = /^[A-Za-z0-9_-]{1,100}$/;
/** The relay paths: the import's own routes under the relay prefix (warm included), with at most the `name` query of an upload. */
const RELAY_PATH_RE =
  /^\/api\/sync\/kuliah-relay\/(import\/state|import\/warm|import\/jobs(\?name=[A-Za-z0-9%._~!*'()-]{0,600})?|import\/jobs\/[0-9a-z]{20}(\/(pages|faces)\/\d{1,2}|\/(retry|cancel|confirm))?|imports|imports\/[0-9a-z]{20}(\/undo)?)$/;

export function isRelayPath(pathWithQuery: string): boolean {
  return pathWithQuery.length <= 700 && RELAY_PATH_RE.test(pathWithQuery);
}

/** The exact bytes that are signed. */
export function relayMessage(p: { method: string; path: string; boxId: string; userId: string; ts: string; nonce: string; bodyHash: string }): string {
  return [RELAY_VERSION, p.method.toUpperCase(), p.path, p.boxId, p.userId, p.ts, p.nonce, p.bodyHash].join('|');
}

/** Box side: the headers of one relayed call (time, nonce, signature, acting person). */
export function signRelay(
  privateJwk: JsonWebKey,
  p: { method: string; path: string; boxId: string; userId: string; body: Buffer; now: Date; nonce: string },
): Record<string, string> {
  const ts = p.now.toISOString();
  const msg = relayMessage({ method: p.method, path: p.path, boxId: p.boxId, userId: p.userId, ts, nonce: p.nonce, bodyHash: sha256Hex(p.body) });
  const key = createPrivateKey({ key: privateJwk as never, format: 'jwk' });
  const sig = sign('sha256', Buffer.from(msg), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url');
  return { [HDR_TS]: ts, [HDR_NONCE]: p.nonce, [HDR_SIG]: sig, [HDR_USER]: p.userId };
}

/**
 * Cloud side, BEFORE the body is read: the headers of a relayed call have the right shape and its time is inside the
 * window. Cheap; it only turns away what can never verify, so junk does not take an upload slot or get read. The full
 * check (signature, nonce, person) is verifyRelay, after the body.
 */
export function relayHeadersPlausible(headers: Record<string, unknown>, now: Date): 'ok' | 'bad_sig' | 'clock' {
  const ts = header(headers, HDR_TS);
  const nonce = header(headers, HDR_NONCE);
  const sig = header(headers, HDR_SIG);
  const userId = header(headers, HDR_USER);
  if (ts === null || nonce === null || sig === null || userId === null || !TS_RE.test(ts) || !NONCE_RE.test(nonce) || !SIG_RE.test(sig) || !USER_ID_RE.test(userId)) {
    return 'bad_sig';
  }
  const at = Date.parse(ts);
  if (!Number.isFinite(at) || Math.abs(now.getTime() - at) > BOX_CALL_WINDOW_MS) return 'clock';
  return 'ok';
}

export type RelayRefusal = { status: 403; code: 'no_key' | 'bad_sig' | 'clock' } | { status: 409; code: 'replay' };

function header(headers: Record<string, unknown>, name: string): string | null {
  const v = headers[name];
  return typeof v === 'string' ? v : null;
}

/**
 * Cloud side: checks one relayed call of `boxId` (the site the bearer token resolved to, never a header). Every field
 * is shape-checked before any crypto; the nonce is spent only after the signature and the time checked out, so a
 * forged call cannot burn a nonce the real box is about to use. Returns the acting person's id, or the refusal.
 */
export function verifyRelay(
  db: DatabaseSync,
  p: {
    method: string; path: string; boxId: string; headers: Record<string, unknown>; body: Buffer; now: Date;
    /** The paths this door takes (default: the import's). */
    pathOk?: (pathWithQuery: string) => boolean;
  },
): { userId: string } | RelayRefusal {
  const jwk = sitePublicKey(db, p.boxId);
  if (jwk === null) return { status: 403, code: 'no_key' };
  const ts = header(p.headers, HDR_TS);
  const nonce = header(p.headers, HDR_NONCE);
  const sig = header(p.headers, HDR_SIG);
  const userId = header(p.headers, HDR_USER);
  if (
    ts === null || nonce === null || sig === null || userId === null ||
    !TS_RE.test(ts) || !NONCE_RE.test(nonce) || !SIG_RE.test(sig) || !USER_ID_RE.test(userId) || !(p.pathOk ?? isRelayPath)(p.path)
  ) {
    return { status: 403, code: 'bad_sig' };
  }
  const msg = relayMessage({ method: p.method, path: p.path, boxId: p.boxId, userId, ts, nonce, bodyHash: sha256Hex(p.body) });
  let good = false;
  try {
    const key = createPublicKey({ key: jwk as never, format: 'jwk' });
    good = verify('sha256', Buffer.from(msg), { key, dsaEncoding: 'ieee-p1363' }, Buffer.from(sig, 'base64url'));
  } catch {
    good = false;
  }
  if (!good) return { status: 403, code: 'bad_sig' };
  const at = Date.parse(ts);
  if (!Number.isFinite(at) || Math.abs(p.now.getTime() - at) > BOX_CALL_WINDOW_MS) return { status: 403, code: 'clock' };
  db.prepare('DELETE FROM sync_nonces WHERE at < ?').run(new Date(p.now.getTime() - NONCE_KEEP_MS).toISOString());
  // the relay's nonces share the store with the signed box calls; the prefix keeps the two spaces apart
  const put = db.prepare('INSERT INTO sync_nonces (box_id, nonce, at) VALUES (?, ?, ?) ON CONFLICT(box_id, nonce) DO NOTHING')
    .run(p.boxId, `r:${nonce}`, p.now.toISOString());
  if (Number(put.changes) === 0) return { status: 409, code: 'replay' };
  return { userId };
}
