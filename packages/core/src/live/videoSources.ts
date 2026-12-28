/**
 * Saved video sources and the two-picture live (plan 2026.12.1, "Shared contract").
 *
 * The saved camera of today becomes one entry of a list of up to 8 sources (an RTSP camera the box pulls, an SRT
 * camera the box pulls, or a laptop or camera that pushes to the box over RTMP or SRT). A live shows one source as the
 * main picture and may add a second one as a small picture in a corner. Pure rules, no I/O. The address rules are the
 * camera rules of `cameraUrl.ts` (private IPv4 only, never the box itself); error texts are short English
 * descriptions that never echo an address, name or password.
 */

import { CAMERA_PASSWORD_MASK, CAMERA_URL_MAX, cameraQuerySecrets, cameraUrlError, maskCameraUrl } from './cameraUrl.ts';
import type { CameraControlSetting } from './types.ts';
import type { CapabilityReason } from './boxCapability.ts';

/** At most this many saved sources per box. */
export const VIDEO_SOURCES_MAX = 8;
/** The upgraded single camera. Equals the box's `CAMERA_ID`. */
export const LEGACY_SOURCE_ID = 'external';

/** `ndi` is not accepted anywhere. */
export type VideoSourceType = 'rtsp' | 'srt' | 'rtmp';
/** rtsp: pull. srt: pull or push. rtmp: push. */
export type VideoSourceMode = 'pull' | 'push';
/** What the admin picked when adding a source. */
export type VideoSourceKind = 'ipCamera' | 'laptop' | 'pushCamera' | 'srtCamera';

/** ipCamera: rtsp pull. laptop: rtmp push. pushCamera: srt or rtmp push. srtCamera: srt pull. */
export const VIDEO_SOURCE_KINDS: Record<VideoSourceKind, { type: VideoSourceType[]; mode: VideoSourceMode }> = {
  ipCamera: { type: ['rtsp'], mode: 'pull' },
  laptop: { type: ['rtmp'], mode: 'push' },
  pushCamera: { type: ['srt', 'rtmp'], mode: 'push' },
  srtCamera: { type: ['srt'], mode: 'pull' },
};

/** `waiting` is a push source with nothing arriving. */
export type VideoSourceState = 'ready' | 'unreachable' | 'waiting' | 'unknown';

/** What a box test of a source found. Same shape as the box's camera test result. */
export interface CameraTestResult {
  code: 'ok' | 'unreachable' | 'login' | 'path' | 'codec' | 'busy' | 'not_configured' | 'bad_address' | 'unavailable';
  ok: boolean;
  at: string;
  /** null when the source was not reached. */
  hasAudio: boolean | null;
  codecs: string[];
  transport: 'tcp' | 'udp' | null;
  /** Only with `bad_address`: which rule the address broke (never the address itself). */
  reason?: 'not_rtsp' | 'not_ipv4' | 'not_private' | 'is_box' | 'bad_port' | 'bad_login_chars' | 'bad_path' | 'too_long';
}

export interface MaskedVideoSource {
  /** `external` or `s` and 8 characters of a-z and 0-9. */
  id: string;
  /** 1 to 40 characters after trim, unique per box ignoring case. */
  name: string;
  kind: VideoSourceKind;
  type: VideoSourceType;
  mode: VideoSourceMode;
  /** "Tawarkan sumber ini". */
  enabled: boolean;
  /** Pull: the address with the password masked. Push: empty. */
  url: string;
  username: string | null;
  hasPassword: boolean;
  /** Push: 1 to 8, else null. */
  slot: number | null;
  state: VideoSourceState;
  lastTest: CameraTestResult | null;
  /** rtsp only, else null. */
  control: CameraControlSetting | null;
  /** Restored from the cloud: the password must be typed again, or a new key must be copied again. */
  secretNeeded?: true;
}

export interface VideoSourceInput {
  name: string;
  kind: VideoSourceKind;
  type: VideoSourceType;
  url?: string;
  username?: string;
  password?: string;
  enabled?: boolean;
}

/** `GET /api/live/sources/:id/ingest`, push sources only. */
export interface VideoSourceIngest {
  type: 'rtmp' | 'srt';
  /** rtmp: `rtmp://<lan-ip>:1935`. srt: `srt://<lan-ip>:8890`. */
  address: string;
  /** rtmp: `surau-src-<slot>?user=src<slot>&pass=<key>`. */
  streamKey?: string;
  /** srt: `publish:surau-src-<slot>:src<slot>:<key>`. */
  streamId?: string;
  /** srt: 16 characters. */
  passphrase?: string;
}

/* ---------------------------------------------------------------- the SRT address */

const SRT_SCHEME = 'srt://';
/** A private host that stands in for the real one when the query is checked with the camera's character rules. */
const PROBE_HOST = '10.0.0.1';
const SRT_PASSPHRASE_MIN = 10;
const SRT_PASSPHRASE_MAX = 79;
const SRT_LATENCY_MAX = 60000;
const SRT_KEY_LENGTHS: readonly string[] = ['16', '24', '32'];
// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u001f\u007f]/;

/** The only query keys a pulled SRT address may carry. The box is always the caller, so `mode` may only say `caller`. */
const SRT_QUERY_KEYS: readonly string[] = ['streamid', 'passphrase', 'latency', 'pbkeylen', 'mode'];

function srtValueError(key: string, raw: string): string | null {
  if (key === 'mode') return raw === 'caller' ? null : 'mode must be caller';
  if (key === 'latency') return /^[0-9]{1,5}$/.test(raw) && Number(raw) <= SRT_LATENCY_MAX ? null : 'latency must be a number of milliseconds';
  if (key === 'pbkeylen') return SRT_KEY_LENGTHS.includes(raw) ? null : 'pbkeylen must be 16, 24 or 32';
  let text: string;
  try {
    text = decodeURIComponent(raw);
  } catch {
    return `${key} is not valid text`;
  }
  // a decoded value must not carry a control character, or a character that could start another parameter
  if (CONTROL.test(text) || /[&?%]/.test(text)) return `${key} holds a character that is not allowed`;
  if (key === 'passphrase' && (text.length < SRT_PASSPHRASE_MIN || text.length > SRT_PASSPHRASE_MAX)) return `passphrase must be ${SRT_PASSPHRASE_MIN} to ${SRT_PASSPHRASE_MAX} characters`;
  return null;
}

/**
 * Error text for an SRT address the box pulls from (`srt://10.168.1.60:9000?streamid=...&passphrase=...`), or null
 * when it is acceptable. The host rules are the camera's (private IPv4 only, not a name, not the box itself, port
 * required). No login and no path. The query may hold each of `streamid`, `passphrase`, `latency`, `pbkeylen` and
 * `mode=caller` once; any other key, a second copy of a key, or `mode=listener` is refused (a listener would open a
 * port on the box and pull from nowhere in particular).
 */
export function srtUrlError(url: string, boxIps: readonly string[] = []): string | null {
  if (typeof url !== 'string') return 'must be text';
  if (url.length === 0) return 'is required';
  if (url.length > CAMERA_URL_MAX) return `must be at most ${CAMERA_URL_MAX} characters`;
  if (!url.startsWith(SRT_SCHEME)) return 'must start with srt://';
  const rest = url.slice(SRT_SCHEME.length);
  const cut = rest.search(/[/?#]/);
  const authority = cut === -1 ? rest : rest.slice(0, cut);
  const tail = cut === -1 ? '' : rest.slice(cut);

  if (authority.includes('@')) return 'must not contain a login';
  if (!authority.includes(':')) return 'port must be a number 1 to 65535';
  // host, port, private range and the box itself: the camera rules, on the same address written as rtsp
  const host = cameraUrlError(`rtsp://${authority}`, boxIps);
  if (host !== null) return host;
  if (tail === '') return null;

  if (!tail.startsWith('?')) return 'must not have a path';
  // character rules of the camera's query (no space, quote, control character, fragment or bad percent code)
  const chars = cameraUrlError(`rtsp://${PROBE_HOST}${tail}`);
  if (chars !== null) return chars;

  const seen = new Set<string>();
  for (const pair of tail.slice(1).split('&')) {
    const eq = pair.indexOf('=');
    if (eq <= 0) return 'each setting after ? must be name=value';
    const key = pair.slice(0, eq);
    const value = pair.slice(eq + 1);
    if (!SRT_QUERY_KEYS.includes(key)) return 'holds a setting that is not allowed';
    if (seen.has(key)) return `${key} is given twice`;
    seen.add(key);
    if (value === '') return `${key} is empty`;
    const e = srtValueError(key, value);
    if (e !== null) return e;
  }
  return null;
}

/** Query keys whose value is secret: the passphrase, and the stream id (it often carries a login). */
function isSrtSecretKey(key: string): boolean {
  let k = key.toLowerCase();
  try {
    k = decodeURIComponent(key).toLowerCase();
  } catch {
    // the written form is compared
  }
  return k === 'passphrase' || k === 'streamid';
}

/**
 * The address with each password replaced by dots: a login's password and the camera password parameters
 * (`maskCameraUrl`), and the SRT `passphrase` and `streamid`. Never throws and never returns the secret.
 */
export function maskSrtUrl(url: string): string {
  if (typeof url !== 'string') return '';
  const s = maskCameraUrl(url);
  const q = s.indexOf('?');
  if (q === -1) return s;
  const hash = s.indexOf('#', q);
  const query = s.slice(q + 1, hash === -1 ? undefined : hash);
  const after = hash === -1 ? '' : s.slice(hash);
  let changed = false;
  const out = query.split('&').map((p) => {
    const eq = p.indexOf('=');
    if (eq === -1 || eq === p.length - 1 || !isSrtSecretKey(p.slice(0, eq))) return p;
    changed = true;
    return `${p.slice(0, eq)}=${CAMERA_PASSWORD_MASK}`;
  });
  return changed ? `${s.slice(0, q + 1)}${out.join('&')}${after}` : s;
}

/** The secret values an SRT address holds (passphrase, stream id and its parts), as written and decoded (for the log redactor). */
export function srtUrlSecrets(url: string): string[] {
  if (typeof url !== 'string') return [];
  const out: string[] = [];
  const add = (v: string): void => {
    if (v !== '' && !out.includes(v)) out.push(v);
  };
  const q = url.indexOf('?');
  if (q !== -1) {
    const hash = url.indexOf('#', q);
    for (const p of url.slice(q + 1, hash === -1 ? undefined : hash).split('&')) {
      const eq = p.indexOf('=');
      if (eq === -1 || !isSrtSecretKey(p.slice(0, eq))) continue;
      const raw = p.slice(eq + 1);
      add(raw);
      try {
        const text = decodeURIComponent(raw);
        add(text);
        // a log may print only the password part of a stream id
        for (const part of text.split(/[:,]/)) if (part.length >= 6 && part !== text) add(part);
      } catch {
        // the written form is already listed
      }
    }
  }
  for (const v of cameraQuerySecrets(url)) add(v);
  return out;
}

/* ---------------------------------------------------------------- a saved source as typed */

const NAME_MAX = 40;
const LOGIN_FIELD_MAX = 128;
const INPUT_KEYS: readonly string[] = ['name', 'kind', 'type', 'url', 'username', 'password', 'enabled'];

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isKind(v: unknown): v is VideoSourceKind {
  return typeof v === 'string' && Object.prototype.hasOwnProperty.call(VIDEO_SOURCE_KINDS, v);
}

function loginFieldError(label: string, v: unknown): string | null {
  if (v === undefined) return null;
  if (typeof v !== 'string' || v.length > LOGIN_FIELD_MAX || CONTROL.test(v)) return `${label} is not valid`;
  return null;
}

/**
 * Error text for a typed source (`POST` and `PUT /api/live/sources`), or null when it is acceptable: the name (1 to 40
 * characters after trim), the pairing of kind and type from `VIDEO_SOURCE_KINDS`, and the address by type (`cameraUrlError`
 * for rtsp, `srtUrlError` for an srt pull, none for a push source). A login is only for rtsp. Unknown keys are refused.
 * That the name is unique on the box is the box's check.
 */
export function videoSourceInputError(v: unknown, boxIps: readonly string[] = []): string | null {
  if (!isRecord(v)) return 'must be an object';
  for (const k of Object.keys(v)) if (!INPUT_KEYS.includes(k)) return 'holds a field that is not allowed';

  const name = v.name;
  if (typeof name !== 'string') return 'name is required';
  const trimmed = name.trim();
  if (trimmed.length < 1 || trimmed.length > NAME_MAX) return `name must be 1 to ${NAME_MAX} characters`;
  if (CONTROL.test(trimmed)) return 'name holds a character that is not allowed';

  if (!isKind(v.kind)) return 'kind is not one of the allowed kinds';
  const spec = VIDEO_SOURCE_KINDS[v.kind];
  if (typeof v.type !== 'string' || !(spec.type as string[]).includes(v.type)) return 'type does not fit the kind';
  if (v.enabled !== undefined && typeof v.enabled !== 'boolean') return 'enabled must be true or false';

  const url = v.url;
  if (spec.mode === 'push') {
    if (url !== undefined && url !== '') return 'a source that sends to the box has no address';
    if (v.username !== undefined || v.password !== undefined) return 'a source that sends to the box has no login';
    return null;
  }
  if (typeof url !== 'string') return 'address is required';
  const e = v.type === 'srt' ? srtUrlError(url, boxIps) : cameraUrlError(url, boxIps);
  if (e !== null) return `address ${e}`;
  if (v.type === 'srt') {
    if (v.username !== undefined || v.password !== undefined) return 'an SRT address takes no login';
    return null;
  }
  return loginFieldError('username', v.username) ?? loginFieldError('password', v.password);
}

/* ---------------------------------------------------------------- two pictures */

export type PipCorner = 'tl' | 'tr' | 'bl' | 'br';
export const PIP_CORNERS: readonly PipCorner[] = ['tl', 'tr', 'bl', 'br'];
export const PIP_CORNER_DEFAULT: PipCorner = 'br';
/**
 * How the small picture stands (beside `PipCorner`, which keeps its four values): `corner` lays it over the large one,
 * `side` puts the two beside each other on the TV and `corner` then says the side (tl, bl = left; tr, br = right).
 */
export type SmallLayout = 'corner' | 'side';
export const SMALL_LAYOUTS: readonly SmallLayout[] = ['corner', 'side'];
export const SMALL_LAYOUT_DEFAULT: SmallLayout = 'corner';
/** What a picture shows: a camera may be cut at the sides to fill, a screen (laptop slide) may not. */
export type PictureKind = 'camera' | 'screen';
/** The small picture is this share of the frame's width. Fixed. */
export const PIP_WIDTH_FRACTION = 0.26;

/** A source id, or `phone`. */
export type PictureRef = string;

export interface LivePictureRequest {
  main?: PictureRef;
  small?: PictureRef | null;
  swap?: true;
  show?: boolean;
  corner?: PipCorner;
  layout?: SmallLayout;
}

export interface LivePictureStatus {
  main: { ref: PictureRef; name: string; state: 'received' | 'lost' };
  small: { ref: PictureRef; name: string; state: 'received' | 'lost' | 'hidden' } | null;
  corner: PipCorner;
  /** Absent on an older box: `corner`. */
  layout?: SmallLayout;
  show: boolean;
  canPip: boolean;
  /** Why two pictures are not offered on this box: the older codes, or since 2026.12.1 the capability reason of `pip`. */
  pipReason?: 'android' | 'encoder' | CapabilityReason;
  /** The phone may show the finished picture. */
  preview: boolean;
  /**
   * Task 14: true while the phone is one of two pictures over a saved main picture: it must publish its picture on the second
   * track (`POST /api/live/whip?track=picture`, the start answer's `ingest.picture`) beside its sound. Absent otherwise.
   */
  phoneTrack?: true;
  /**
   * An Android phone that controls a box-pulled live sends its own camera by SRT while `phoneTrack` is true. The SRT target is
   * told only to the device that started the live (never to another device, never logged).
   */
  phoneSrt?: { host: string; port: number; streamId: string; passphrase: string };
}

const SOURCE_ID = /^s[a-z0-9]{8}$/;

/** `phone`, `external` or the id of a saved source. */
export function isPictureRef(v: unknown): v is PictureRef {
  return v === 'phone' || v === LEGACY_SOURCE_ID || (typeof v === 'string' && SOURCE_ID.test(v));
}

function isCorner(v: unknown): v is PipCorner {
  return typeof v === 'string' && (PIP_CORNERS as readonly string[]).includes(v);
}

const PICTURE_KEYS: readonly string[] = ['main', 'small', 'swap', 'show', 'corner', 'layout'];

/**
 * The body of `POST /api/live/picture`, checked for shape. Null = refuse it (400). Unknown keys are refused, `swap`
 * may not come with `main` or `small`, and the small picture may not be the main one. Only the checked fields are returned.
 */
export function parseLivePictureRequest(body: unknown): LivePictureRequest | null {
  if (!isRecord(body)) return null;
  for (const k of Object.keys(body)) if (!PICTURE_KEYS.includes(k)) return null;
  const out: LivePictureRequest = {};
  if (Object.prototype.hasOwnProperty.call(body, 'main')) {
    if (!isPictureRef(body.main)) return null;
    out.main = body.main;
  }
  if (Object.prototype.hasOwnProperty.call(body, 'small')) {
    if (body.small !== null && !isPictureRef(body.small)) return null;
    out.small = body.small;
  }
  if (Object.prototype.hasOwnProperty.call(body, 'swap')) {
    if (body.swap !== true) return null;
    if ('main' in out || 'small' in out) return null;
    out.swap = true;
  }
  if (Object.prototype.hasOwnProperty.call(body, 'show')) {
    if (typeof body.show !== 'boolean') return null;
    out.show = body.show;
  }
  if (Object.prototype.hasOwnProperty.call(body, 'corner')) {
    if (!isCorner(body.corner)) return null;
    out.corner = body.corner;
  }
  if (Object.prototype.hasOwnProperty.call(body, 'layout')) {
    if (!(SMALL_LAYOUTS as readonly unknown[]).includes(body.layout)) return null;
    out.layout = body.layout as SmallLayout;
  }
  if (out.main !== undefined && out.small !== undefined && out.small !== null && out.main === out.small) return null;
  return out;
}

const even = (n: number): number => Math.floor(n / 2) * 2;

/**
 * Where the small picture sits in a frame of `w` by `h`: even numbers, inside the frame. In a 1920x1080 frame it is
 * 498x280 with its left edge at x=32 or x=1390 and its top edge at y=310 or y=630: below the TV's clock and next prayer
 * on every theme (they swap sides in Arabic, so both top corners use it) and above a one-line kuliah strip. Other sizes keep
 * the same shares.
 */
export function pipRect(corner: PipCorner, w: number, h: number): { x: number; y: number; w: number; h: number } {
  if (!isCorner(corner)) throw new RangeError('unknown corner');
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) throw new RangeError('frame size must be positive');
  const pw = even(w * PIP_WIDTH_FRACTION);
  const ph = even((pw * h) / w);
  if (pw < 2 || ph < 2) throw new RangeError('frame is too small');
  const mx = even((w * 32) / 1920);
  const top = even((h * 310) / 1080);
  const bottom = even((h * 170) / 1080);
  const x = corner === 'tl' || corner === 'bl' ? mx : even(w - mx - pw);
  const y = corner === 'tl' || corner === 'tr' ? top : even(h - bottom - ph);
  return { x: Math.max(0, x), y: Math.max(0, y), w: pw, h: ph };
}
