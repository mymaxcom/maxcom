import { createHash } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { can } from '@surau/core';
import { verifyP256 } from '../auth/crypto.ts';
import type { JsonWebKey } from '../auth/crypto.ts';
import { getDeviceWithKey } from '../auth/devices.ts';
import { CameraError } from '../live/camera.ts';
import { effectiveRolesFor } from '../auth/opsDevice.ts';
import { getUserRow, serverRoleOf } from '../auth/users.ts';
import { LOCAL_SURAU_ID } from '../tenant.ts';

/**
 * The phone's signature inside a relayed change (a saved video source, the saved camera). SECURITY code.
 *
 * The cloud holds the box's PUBLIC sync key, so a sealed text alone does not prove a phone of this surau wrote it. The
 * phone therefore signs the change with its enrolled device key (the key the box checks at unlock) and the sealed
 * plaintext is `{"v":2,"body":"<json text>","sig":"<base64url r||s>"}`. The signed bytes are UTF-8 of
 * `maxcom-relay-sig-v1|<kind>|` + body: no other message this key signs starts that way (`surau-unlock\n`,
 * `surau-op\n`, `maxcom-link-move\n`, `maxcom-wake-dev\n`, `surau-self-check`), so a signature made for one can
 * never be shown as another. The phone's twin is `apps/surau-app/lib/sync/camera_relay_seal.dart`.
 *
 * The device is read from this box's own store, as it is NOW: it must exist, be of this surau, not be removed, and its
 * person must be active and hold `live:settings`. Any fault is one answer (null): the caller refuses with `unsigned`
 * and logs nothing of the body or the keys.
 *
 * The body also names the box key the phone sealed to (`boxKey`, its RFC 7638 thumbprint). The cloud hands the phone
 * that key, so a key the cloud swapped in, or the key of an earlier link, would let it read a signed change and seal it
 * again to the real key: the box takes the change only when `boxKey` is the thumbprint of its own current sync key.
 */

export type RelayKind = 'source' | 'camera';

/**
 * A relayed message no phone was proven to have written (it does not open, is not signed, or its signed number, box or
 * op is not the cloud's). It is refused, and its number is NOT kept: otherwise the cloud could file a made-up message
 * under a huge number and make every later change `stale` (gate X2).
 */
export class RelayUnproven extends CameraError {
  constructor(code: 'unsigned' | 'unreadable') {
    super(code === 'unsigned' ? 403 : 400, code, code);
  }
}

export const RELAY_SIG_PREFIX = 'maxcom-relay-sig-v1';

/** The exact bytes a phone signs for one relayed change. */
export const relaySigMessage = (kind: RelayKind, body: string): Buffer => Buffer.from(`${RELAY_SIG_PREFIX}|${kind}|${body}`, 'utf8');

/** RFC 7638 thumbprint of a P-256 public key: SHA-256 of `{"crv","kty","x","y"}` in that order, base64url. */
export function jwkThumbprint(jwk: JsonWebKey): string {
  return createHash('sha256').update(JSON.stringify({ crv: jwk.crv, kty: jwk.kty, x: jwk.x, y: jwk.y })).digest('base64url');
}

const SIG_RE = /^[A-Za-z0-9_-]{86}$/;
const WRAPPER_KEYS = ['body', 'sig', 'v'];

const isRec = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * Opens the signed wrapper of one relayed change. Returns the body and the device that signed it, or null when the
 * wrapper is not v2, the signature does not verify, or the device may not change live settings. Never throws.
 */
export function openSignedRelay(db: DatabaseSync, kind: RelayKind, plaintext: string, boxPublicJwk: JsonWebKey): { body: Record<string, unknown>; deviceId: string } | null {
  try {
    const w: unknown = JSON.parse(plaintext);
    if (!isRec(w) || Object.keys(w).sort().join(',') !== WRAPPER_KEYS.join(',')) return null;
    if (w.v !== 2 || typeof w.body !== 'string' || typeof w.sig !== 'string' || !SIG_RE.test(w.sig)) return null;
    const body: unknown = JSON.parse(w.body);
    if (!isRec(body)) return null;
    // sealed to this box's current key, not to a key the cloud swapped in or the key of an earlier link
    if (typeof body.boxKey !== 'string' || body.boxKey !== jwkThumbprint(boxPublicJwk)) return null;
    const deviceId = body.deviceId;
    if (typeof deviceId !== 'string' || deviceId.length < 1 || deviceId.length > 100) return null;

    const device = getDeviceWithKey(db, deviceId);
    if (device === undefined || device.publicJwk === null || device.revokedAt !== null) return null;
    if (device.surauId !== LOCAL_SURAU_ID) return null;
    const user = getUserRow(db, device.userId);
    if (user === undefined || !user.active || user.deleted) return null;
    if (!can(effectiveRolesFor(db, user, device.id, { role: serverRoleOf(db) }), 'live:settings')) return null;
    if (!verifyP256(device.publicJwk, relaySigMessage(kind, w.body), Buffer.from(w.sig, 'base64url'))) return null;
    return { body, deviceId: device.id };
  } catch {
    return null;
  }
}
