import { createHash, randomInt } from 'node:crypto';
import { chmodSync, copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  CAMERA_CONTROL_DEFAULT,
  CAMERA_CONTROL_PROTOCOLS,
  CAMERA_PASSWORD_MASK,
  CAMERA_PROFILE_DEFAULT,
  LEGACY_SOURCE_ID,
  VIDEO_SOURCES_MAX,
  VIDEO_SOURCE_KINDS,
  hasMaskedCameraQuery,
  isMaskedCameraUrl,
  maskCameraUrl,
  maskSrtUrl,
  parseCameraCapability,
  parseCameraProfile,
  restoreMaskedCameraQuery,
  srtUrlError,
  srtUrlSecrets,
  videoSourceInputError,
} from '@surau/core';
import type { CameraControlSetting, MaskedVideoSource, VideoSourceInput, VideoSourceKind, VideoSourceMode, VideoSourceState, VideoSourceType } from '@surau/core';
import { openSecret, sealSecret } from '../auth/crypto.ts';
import { loadBoxKey, secretDir } from '../auth/secrets.ts';
import { CAMERA_MSG, CameraError, CameraStore, cameraAddressReason, cameraHostOf, cameraPullUrl, cameraSecrets, deriveCameraKey, passwordStaysBehind } from './camera.ts';
import type { CameraRecord, CameraTestCode, CameraTestResult } from './camera.ts';

/**
 * The saved video sources of the box (plan 2026.12.1, Task 5): a list of up to 8, sealed in `secret/live-sources.json`
 * with the camera key. The single camera of earlier builds is source `external`.
 *
 * Two files, one meaning for `external`. `live-camera.json` stays a mirror of it in the old format, so a build
 * from before this one reads the camera as it always did. `live-sources.json` carries `legacyStamp`, the hash of the
 * mirror as this build last wrote it. A different hash on load means an older build edited (or deleted) the camera, and
 * that edit wins for `external`. The other sources are never touched by it.
 *
 * Writes that touch both files go mirror first, then list. A cut between them leaves a list whose stamp is stale, and
 * the next load reads the mirror, which is the new state. Every file is written to a temporary name and renamed.
 *
 * A list that cannot be opened is never deleted: it is read as "import from the old file", and the first write after
 * copies it aside before it is replaced. A list from a newer build is never written over at all. Error texts and logs
 * here never hold an address, a name, a password, a key or a passphrase.
 */

/* ---------------------------------------------------------------- the record */

export interface SourceRecord {
  id: string;
  name: string;
  kind: VideoSourceKind;
  type: VideoSourceType;
  mode: VideoSourceMode;
  enabled: boolean;
  /** Pull sources: address, login and control (rtsp). */
  camera?: CameraRecord;
  /** Push sources. */
  slot?: number;
  key?: string;
  passphrase?: string;
  lastTest: CameraTestResult | null;
  /** Restored from the cloud: the password must be typed again, or a new key must be copied again. */
  secretNeeded?: true;
  createdAt: string;
}

interface ListFile {
  v: 1;
  sources: SourceRecord[];
  legacyStamp: string | null;
}

const NAME_MAX = 40;
const LOGIN_MAX = 128;
// no control characters in the separate login boxes
// eslint-disable-next-line no-control-regex
const LOGIN_OK = /^[^\u0000-\u001f\u007f]*$/;
// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u001f\u007f]/;
const ID_RE = /^(external|s[a-z0-9]{8})$/;
const KEY_RE = /^[A-Za-z0-9]{24}$/;
const PASS_RE = /^[A-Za-z0-9]{16}$/;
const ALNUM = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
const ID_CHARS = 'abcdefghijklmnopqrstuvwxyz0123456789';
const KEY_LENGTH = 24;
const PASSPHRASE_LENGTH = 16;
const LEGACY_NAME = 'Kamera';
/** The value the setting `liveCamera.name` has until someone names the camera: it then says nothing, and the source keeps its own name. */
const DEFAULT_SETTING_NAME = 'Kamera luaran';
const TEST_CODES: readonly CameraTestCode[] = ['ok', 'unreachable', 'login', 'path', 'codec', 'busy', 'not_configured', 'bad_address', 'unavailable'];

const MSG = {
  notFound: 'Sumber video tidak dijumpai.',
  full: 'Sebanyak lapan sumber video telah disimpan.',
  nameTaken: 'Nama sumber video ini telah digunakan.',
  badName: 'Nama sumber video tidak sah.',
  badRequest: 'Maklumat sumber video tidak sah.',
  unavailable: 'Senarai sumber video tidak dapat dibaca atau ditulis sekarang.',
  writeFailed: 'Sumber video tidak dapat disimpan.',
  notPush: 'Sumber ini tiada kunci.',
} as const;

function randomText(chars: string, n: number): string {
  let out = '';
  for (let i = 0; i < n; i++) out += chars[randomInt(chars.length)];
  return out;
}

const sha256 = (text: string): string => createHash('sha256').update(text).digest('hex');

/* ---------------------------------------------------------------- reading the records back */

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function parseControl(v: unknown): CameraControlSetting | undefined {
  if (!isObj(v) || typeof v.enabled !== 'boolean') return undefined;
  const protocol = (CAMERA_CONTROL_PROTOCOLS as readonly unknown[]).includes(v.protocol) ? (v.protocol as CameraControlSetting['protocol']) : CAMERA_CONTROL_DEFAULT.protocol;
  return { enabled: v.enabled, protocol, profile: parseCameraProfile(v.profile, true) ?? { ...CAMERA_PROFILE_DEFAULT }, applyOnLive: v.applyOnLive === true, capability: parseCameraCapability(v.capability), wakeOnLive: v.wakeOnLive === true };
}

function parseTest(v: unknown): CameraTestResult | null {
  if (!isObj(v)) return null;
  if (typeof v.code !== 'string' || !(TEST_CODES as readonly string[]).includes(v.code) || typeof v.at !== 'string') return null;
  return {
    code: v.code as CameraTestCode,
    ok: v.ok === true,
    at: v.at,
    hasAudio: typeof v.hasAudio === 'boolean' ? v.hasAudio : null,
    codecs: Array.isArray(v.codecs) ? v.codecs.filter((c): c is string => typeof c === 'string').slice(0, 8) : [],
    transport: v.transport === 'tcp' || v.transport === 'udp' ? v.transport : null,
  };
}

function parseSource(v: unknown): SourceRecord | null {
  if (!isObj(v)) return null;
  if (typeof v.id !== 'string' || !ID_RE.test(v.id)) return null;
  if (typeof v.name !== 'string') return null;
  const name = v.name.trim();
  if (name.length < 1 || name.length > NAME_MAX || CONTROL.test(name)) return null;
  if (typeof v.kind !== 'string' || !Object.prototype.hasOwnProperty.call(VIDEO_SOURCE_KINDS, v.kind)) return null;
  const kind = v.kind as VideoSourceKind;
  const spec = VIDEO_SOURCE_KINDS[kind];
  if (typeof v.type !== 'string' || !(spec.type as string[]).includes(v.type)) return null;
  const type = v.type as VideoSourceType;
  if (v.mode !== spec.mode || typeof v.enabled !== 'boolean') return null;
  if (v.id === LEGACY_SOURCE_ID && (kind !== 'ipCamera' || type !== 'rtsp')) return null;
  const rec: SourceRecord = {
    id: v.id,
    name,
    kind,
    type,
    mode: spec.mode,
    enabled: v.enabled,
    lastTest: parseTest(v.lastTest),
    createdAt: typeof v.createdAt === 'string' ? v.createdAt : new Date(0).toISOString(),
  };
  if (v.secretNeeded === true) rec.secretNeeded = true;
  if (spec.mode === 'pull') {
    const c = v.camera;
    if (!isObj(c) || typeof c.url !== 'string' || !c.url.startsWith(`${type}://`)) return null;
    const camera: CameraRecord = { url: c.url };
    if (typeof c.username === 'string' && c.username !== '') camera.username = c.username;
    if (typeof c.password === 'string' && c.password !== '') camera.password = c.password;
    const control = type === 'rtsp' ? parseControl(c.control) : undefined;
    if (control !== undefined) camera.control = control;
    rec.camera = camera;
    return rec;
  }
  if (typeof v.slot !== 'number' || !Number.isInteger(v.slot) || v.slot < 1 || v.slot > VIDEO_SOURCES_MAX) return null;
  if (typeof v.key !== 'string' || !KEY_RE.test(v.key)) return null;
  rec.slot = v.slot;
  rec.key = v.key;
  if (type === 'srt') {
    if (typeof v.passphrase !== 'string' || !PASS_RE.test(v.passphrase)) return null;
    rec.passphrase = v.passphrase;
  }
  return rec;
}

type ListRead = { status: 'none' } | { status: 'io' } | { status: 'unsupported' } | { status: 'damaged'; sources: SourceRecord[]; stamp: string | null } | { status: 'ok'; sources: SourceRecord[]; stamp: string | null };

type TextRead = { kind: 'none' } | { kind: 'io' } | { kind: 'text'; text: string };

function readText(path: string): TextRead {
  try {
    return { kind: 'text', text: readFileSync(path, 'utf8') };
  } catch (e) {
    return (e as NodeJS.ErrnoException).code === 'ENOENT' ? { kind: 'none' } : { kind: 'io' };
  }
}

/* ---------------------------------------------------------------- the address of a pull source */

interface RtspParts {
  user: string | null;
  pass: string | null;
  /** host[:port] and the path and query. */
  rest: string;
}

/** The login is the part before the LAST `@` of the authority, split at the first `:` (as the camera record does). */
function splitRtsp(url: string): RtspParts | null {
  const scheme = 'rtsp://';
  if (typeof url !== 'string' || !url.startsWith(scheme)) return null;
  const body = url.slice(scheme.length);
  const cut = body.search(/[/?#]/);
  const authority = cut === -1 ? body : body.slice(0, cut);
  const tail = cut === -1 ? '' : body.slice(cut);
  const at = authority.lastIndexOf('@');
  if (at === -1) return { user: null, pass: null, rest: authority + tail };
  const info = authority.slice(0, at);
  const colon = info.indexOf(':');
  return { user: colon === -1 ? info : info.slice(0, colon), pass: colon === -1 ? null : info.slice(colon + 1), rest: authority.slice(at + 1) + tail };
}

/** An SRT address as host:port and its query pairs. */
function splitSrt(url: string): { authority: string; pairs: Array<{ key: string; value: string }> } | null {
  const scheme = 'srt://';
  if (typeof url !== 'string' || !url.startsWith(scheme)) return null;
  const body = url.slice(scheme.length);
  const q = body.indexOf('?');
  const authority = q === -1 ? body : body.slice(0, q);
  const pairs = q === -1 ? [] : body.slice(q + 1).split('&').map((p) => {
    const eq = p.indexOf('=');
    return eq === -1 ? { key: p, value: '' } : { key: p.slice(0, eq), value: p.slice(eq + 1) };
  });
  return { authority, pairs };
}

function joinSrt(authority: string, pairs: Array<{ key: string; value: string }>): string {
  return `srt://${authority}${pairs.length === 0 ? '' : `?${pairs.map((p) => `${p.key}=${p.value}`).join('&')}`}`;
}

interface AddressInput {
  url?: string;
  username?: string;
  password?: string;
}

/**
 * The record an address edit produces, by the rules of the present camera save: dots in the address or in the password
 * box stand for the stored password only when host, port and path are unchanged, a separate password left out keeps the
 * stored one, an empty one removes it, and the control opt-in follows the host. Never echoes what was typed.
 */
function resolvePull(type: VideoSourceType, prev: CameraRecord | undefined, input: AddressInput, boxIps: readonly string[]): CameraRecord {
  const typedUrl = input.url ?? prev?.url;
  if (typeof typedUrl !== 'string') throw new CameraError(400, 'bad_address', CAMERA_MSG.badAddress);
  return type === 'srt' ? resolveSrt(prev, typedUrl.trim(), input, boxIps) : resolveRtsp(prev, typedUrl.trim(), input, boxIps);
}

function resolveSrt(prev: CameraRecord | undefined, typed: string, input: AddressInput, boxIps: readonly string[]): CameraRecord {
  if (input.username !== undefined || input.password !== undefined) throw new CameraError(400, 'bad_login', CAMERA_MSG.badLogin);
  let url = typed;
  if (url.includes(CAMERA_PASSWORD_MASK)) {
    const t = splitSrt(url);
    const old = prev === undefined ? null : splitSrt(prev.url);
    if (t === null || old === null || t.authority !== old.authority) throw new CameraError(400, 'password_again', CAMERA_MSG.passwordAgain);
    for (const p of t.pairs) {
      if (p.value !== CAMERA_PASSWORD_MASK) continue;
      const was = old.pairs.find((o) => o.key === p.key && o.value !== '' && o.value !== CAMERA_PASSWORD_MASK);
      if (was === undefined) throw new CameraError(400, 'password_again', CAMERA_MSG.passwordAgain);
      p.value = was.value;
    }
    url = joinSrt(t.authority, t.pairs);
  }
  if (srtUrlError(url, boxIps) !== null) throw new CameraError(400, 'bad_address', CAMERA_MSG.badAddress);
  return { url };
}

function resolveRtsp(prev: CameraRecord | undefined, typed: string, input: AddressInput, boxIps: readonly string[]): CameraRecord {
  let url = typed;
  if (hasMaskedCameraQuery(url)) {
    // dots in a password parameter of the query stand for the stored one: put back only for the same address
    const restored = prev === undefined ? null : restoreMaskedCameraQuery(url, prev.url);
    if (restored === null) throw new CameraError(400, 'password_again', CAMERA_MSG.passwordAgain);
    url = restored;
  }
  const parts = splitRtsp(url);
  if (isMaskedCameraUrl(url)) {
    // the dots stand for the stored password; it is put back only for the same login
    const old = prev === undefined ? null : splitRtsp(prev.url);
    if (parts === null || old === null || old.user !== parts.user || old.pass === null || old.pass === '') {
      throw new CameraError(400, 'bad_address', CAMERA_MSG.maskedNoPassword);
    }
    // a changed host, port or path could send the stored password somewhere else: it is typed again then
    if (old.rest !== parts.rest) throw new CameraError(400, 'password_again', CAMERA_MSG.passwordAgain);
    url = `rtsp://${parts.user ?? ''}:${old.pass}@${parts.rest}`;
  }
  const refused = cameraAddressReason(url, boxIps);
  if (refused !== null) throw new CameraError(400, 'bad_address', CAMERA_MSG.badAddress, { reason: refused });

  const record: CameraRecord = { url };
  const p = splitRtsp(url);
  if (p !== null && p.user === null) {
    const username = input.username;
    if (username !== undefined && (typeof username !== 'string' || username.length > LOGIN_MAX || !LOGIN_OK.test(username))) {
      throw new CameraError(400, 'bad_login', CAMERA_MSG.badLogin);
    }
    let password = input.password;
    if (password !== undefined && (typeof password !== 'string' || password.length > LOGIN_MAX || !LOGIN_OK.test(password))) {
      throw new CameraError(400, 'bad_login', CAMERA_MSG.badLogin);
    }
    if (password === CAMERA_PASSWORD_MASK) {
      // the dots stand for the stored password; it is put back only for the same host, port and path
      const old = prev === undefined ? null : splitRtsp(prev.url);
      if (prev?.password !== undefined && (old === null || old.rest !== p.rest)) throw new CameraError(400, 'password_again', CAMERA_MSG.passwordAgain);
    }
    // a password left out is the stored one only for the same scheme, host and port: another host is typed again
    if (password === undefined && prev?.password !== undefined && passwordStaysBehind(prev.url, url)) throw new CameraError(400, 'password_again', CAMERA_MSG.passwordAgain);
    if (password === CAMERA_PASSWORD_MASK || password === undefined) password = prev?.password;
    if (username !== undefined && username !== '') record.username = username;
    if (record.username !== undefined && password !== undefined && password !== '') record.password = password;
  }
  // the opt-in belongs to the camera, not to the stream path: it is kept while the host stays the same
  if (prev?.control !== undefined && cameraHostOf(prev.url) === cameraHostOf(url)) record.control = prev.control;
  return record;
}

/* ---------------------------------------------------------------- the store */

interface View {
  sources: SourceRecord[];
  /** The stamp the list file carries. */
  legacyStamp: string | null;
  /** Hash of the mirror file as it is now; null when there is none. */
  mirrorHash: string | null;
  file: 'none' | 'ok' | 'damaged' | 'unsupported' | 'io';
}

export interface SourceStoreOptions {
  boxIps?: readonly string[];
  now?: () => Date;
  /** The feature setting of the old single camera, for the first import. Default on. */
  legacyEnabled?: () => boolean;
  /**
   * Writes that setting. Given together with `legacyEnabled`, source `external` has ONE "on" switch: the setting. Reading
   * the source gives the setting's value and switching the source writes the setting (the old app and the cloud card
   * write the same setting, and a start reads it). Absent, the source keeps a flag of its own (a store used alone).
   */
  setLegacyEnabled?: (on: boolean) => void;
  /**
   * The setting `liveCamera.name` (N2): the first camera has ONE name. Given together with `setLegacyName`, the name of
   * source `external` is the setting's value when someone has named the camera there (anything but the default text), and
   * renaming the source writes the setting. Absent, the source keeps its own name (a store used alone).
   */
  legacyName?: () => string;
  setLegacyName?: (name: string) => void;
  /** For tests: called after the mirror file changed and before the list is written. */
  afterMirror?: () => void;
}

export class SourceStore {
  private readonly dir: string;
  private readonly listPath: string;
  private readonly mirrorPath: string;
  private readonly key: Buffer;
  private readonly boxIps: readonly string[];
  private readonly now: () => Date;
  private readonly legacyEnabled: () => boolean;
  private readonly setLegacyEnabled: ((on: boolean) => void) | undefined;
  private readonly afterMirror: (() => void) | undefined;
  private readonly legacyName: (() => string) | undefined;
  private readonly setLegacyName: ((name: string) => void) | undefined;
  private readonly mirror: CameraStore;
  private cache: { list: string | null; mirror: string | null; view: View } | null = null;

  constructor(dataDir: string, o: SourceStoreOptions = {}) {
    this.dir = secretDir(dataDir);
    this.listPath = join(this.dir, 'live-sources.json');
    this.mirrorPath = join(this.dir, 'live-camera.json');
    this.key = deriveCameraKey(loadBoxKey(dataDir));
    this.boxIps = o.boxIps ?? [];
    this.now = o.now ?? (() => new Date());
    this.legacyEnabled = o.legacyEnabled ?? ((): boolean => true);
    this.setLegacyEnabled = o.legacyEnabled !== undefined ? o.setLegacyEnabled : undefined;
    this.afterMirror = o.afterMirror;
    this.legacyName = o.legacyName !== undefined && o.setLegacyName !== undefined ? o.legacyName : undefined;
    this.setLegacyName = this.legacyName !== undefined ? o.setLegacyName : undefined;
    this.mirror = new CameraStore(dataDir, { boxIps: this.boxIps, now: this.now });
  }

  /** The mirror: the old camera store. Old routes and old sync code keep using it. */
  legacy(): CameraStore {
    return this.mirror;
  }

  /** For the timestamp of a test result. */
  stamp(): string {
    return this.now().toISOString();
  }

  /* ------------------------------------------------ reading */

  private readList(text: TextRead): ListRead {
    if (text.kind === 'none') return { status: 'none' };
    if (text.kind === 'io') return { status: 'io' };
    let parsed: unknown;
    try {
      parsed = JSON.parse(openSecret(this.key, text.text.trim()));
    } catch {
      console.warn('live sources: the sealed list cannot be opened (reason: sources_unreadable)');
      return { status: 'damaged', sources: [], stamp: null };
    }
    if (!isObj(parsed) || !Array.isArray(parsed.sources) || typeof parsed.v !== 'number') {
      console.warn('live sources: the sealed list has an unknown shape (reason: sources_unreadable)');
      return { status: 'damaged', sources: [], stamp: null };
    }
    if (parsed.v !== 1) {
      console.warn('live sources: the sealed list is from a newer build (reason: sources_newer)');
      return { status: 'unsupported' };
    }
    const sources: SourceRecord[] = [];
    let bad = false;
    const ids = new Set<string>();
    const slots = new Set<number>();
    const names = new Set<string>();
    // eight others at most; `external` may be a ninth entry (an older build saved its camera again): it is never dropped for the count
    for (const raw of parsed.sources) {
      const s = parseSource(raw);
      if (s === null || ids.has(s.id) || names.has(s.name.toLowerCase()) || (s.slot !== undefined && slots.has(s.slot)) || (s.id !== LEGACY_SOURCE_ID && sources.filter((x) => x.id !== LEGACY_SOURCE_ID).length >= VIDEO_SOURCES_MAX)) {
        bad = true;
        continue;
      }
      ids.add(s.id);
      names.add(s.name.toLowerCase());
      if (s.slot !== undefined) slots.add(s.slot);
      sources.push(s);
    }
    if (bad) console.warn('live sources: a record of the sealed list is not valid and is left out (reason: sources_record_bad)');
    const stamp = typeof parsed.legacyStamp === 'string' ? parsed.legacyStamp : null;
    return { status: bad ? 'damaged' : 'ok', sources, stamp };
  }

  private view(): View {
    const list = readText(this.listPath);
    const mirror = readText(this.mirrorPath);
    const lk = list.kind === 'text' ? list.text : list.kind === 'none' ? null : undefined;
    const mk = mirror.kind === 'text' ? mirror.text : mirror.kind === 'none' ? null : undefined;
    if (this.cache !== null && lk !== undefined && mk !== undefined && this.cache.list === lk && this.cache.mirror === mk) return this.cache.view;
    const v = this.build(this.readList(list), mirror);
    if (lk !== undefined && mk !== undefined) this.cache = { list: lk, mirror: mk, view: v };
    return v;
  }

  /** The list with source `external` settled against the mirror file (see the note at the top). */
  private build(l: ListRead, mirror: TextRead): View {
    const sources = l.status === 'ok' || l.status === 'damaged' ? l.sources.map((s) => structuredClone(s)) : [];
    const stamp = l.status === 'ok' || l.status === 'damaged' ? l.stamp : null;
    const file = l.status;
    const mirrorHash = mirror.kind === 'text' ? sha256(mirror.text) : null;
    const at = sources.findIndex((s) => s.id === LEGACY_SOURCE_ID);
    const ext = at === -1 ? undefined : sources[at];
    if (mirror.kind === 'text' && !(ext !== undefined && stamp === mirrorHash)) {
      const rec = this.mirror.get();
      if (rec !== null) {
        const imported = this.importLegacy(rec, ext, sources);
        if (at === -1) sources.unshift(imported);
        else sources[at] = imported;
      } else if (existsSync(this.mirrorPath)) {
        console.warn('live sources: the old camera file cannot be opened, the saved camera is kept (reason: camera_unreadable)');
      }
    } else if (mirror.kind === 'none' && ext !== undefined && stamp !== null) {
      // the old camera file is gone: an older build deleted the camera (or a removal was cut short)
      sources.splice(at, 1);
    }
    const ordered = [...sources.filter((s) => s.id === LEGACY_SOURCE_ID), ...sources.filter((s) => s.id !== LEGACY_SOURCE_ID)];
    return { sources: ordered, legacyStamp: stamp, mirrorHash, file };
  }

  private importLegacy(rec: CameraRecord, prev: SourceRecord | undefined, others: SourceRecord[]): SourceRecord {
    const taken = new Set(others.filter((s) => s.id !== LEGACY_SOURCE_ID).map((s) => s.name.toLowerCase()));
    let name = prev?.name ?? LEGACY_NAME;
    for (let n = 2; taken.has(name.toLowerCase()); n++) name = `${LEGACY_NAME} ${n}`;
    const out: SourceRecord = {
      id: LEGACY_SOURCE_ID,
      name,
      kind: 'ipCamera',
      type: 'rtsp',
      mode: 'pull',
      enabled: prev?.enabled ?? this.legacyEnabled(),
      camera: structuredClone(rec),
      lastTest: this.mirror.lastTest,
      createdAt: prev?.createdAt ?? this.now().toISOString(),
    };
    if (this.mirror.backup()?.passwordNeeded === true) out.secretNeeded = true;
    return out;
  }

  /** A copy of a record as it is read: `external` carries the setting's value when the store is bound to it. */
  private read(s: SourceRecord): SourceRecord {
    const out = structuredClone(s);
    if (out.id === LEGACY_SOURCE_ID && this.setLegacyEnabled !== undefined) out.enabled = this.legacyEnabled();
    if (out.id === LEGACY_SOURCE_ID) out.name = this.nameOfLegacy(out.name);
    return out;
  }

  /** The name of `external`: the setting when the camera was named there, else the stored name. */
  private nameOfLegacy(stored: string): string {
    const typed = (this.legacyName?.() ?? '').trim();
    return typed !== '' && typed !== DEFAULT_SETTING_NAME && typed.length <= NAME_MAX && !CONTROL.test(typed) ? typed : stored;
  }

  /**
   * Once at start: a camera that was renamed on the sources page of build 6 (the setting still has its default text)
   * puts that name into the setting, so the old form and the new page say the same. Nothing is changed when the setting
   * already holds a name. Never throws.
   */
  adoptLegacyName(): void {
    try {
      if (this.legacyName === undefined || this.setLegacyName === undefined) return;
      const ext = this.view().sources.find((x) => x.id === LEGACY_SOURCE_ID);
      if (ext === undefined || ext.name === LEGACY_NAME || (this.legacyName() ?? '').trim() !== DEFAULT_SETTING_NAME) return;
      this.setLegacyName(ext.name);
    } catch {
      /* the name stays as the list has it */
    }
  }

  /**
   * The state of the sealed list file now. `io` (a read error such as a locked file) and `unsupported` (a newer build)
   * give an empty `list()` that is not the truth: whoever narrows something from the list must wait then.
   */
  fileState(): 'none' | 'ok' | 'damaged' | 'unsupported' | 'io' {
    return this.view().file;
  }

  list(): SourceRecord[] {
    return this.view().sources.map((s) => this.read(s));
  }

  get(id: string): SourceRecord | null {
    const s = this.view().sources.find((x) => x.id === id);
    return s === undefined ? null : this.read(s);
  }

  listMasked(state: (id: string) => VideoSourceState): MaskedVideoSource[] {
    return this.view().sources.map((s) => this.maskOne(this.read(s), state(s.id)));
  }

  private maskOne(s: SourceRecord, state: VideoSourceState): MaskedVideoSource {
    const base = { id: s.id, name: s.name, kind: s.kind, type: s.type, mode: s.mode, enabled: s.enabled, state, lastTest: s.lastTest === null ? null : structuredClone(s.lastTest) };
    if (s.camera === undefined) {
      return { ...base, url: '', username: null, hasPassword: false, slot: s.slot ?? null, control: null, ...(s.secretNeeded === true ? { secretNeeded: true as const } : {}) };
    }
    const c = s.camera;
    if (s.type === 'srt') {
      const hasPassword = srtUrlSecrets(c.url).length > 0;
      return { ...base, url: maskSrtUrl(c.url), username: null, hasPassword, slot: null, control: null, ...(s.secretNeeded === true && !hasPassword ? { secretNeeded: true as const } : {}) };
    }
    const p = splitRtsp(c.url);
    const user = p?.user ?? c.username ?? null;
    const hasPassword = p !== null && p.user !== null ? p.pass !== null && p.pass !== '' : c.password !== undefined;
    return {
      ...base,
      url: maskCameraUrl(c.url),
      username: user !== '' ? user : null,
      hasPassword,
      slot: null,
      control: c.control !== undefined ? structuredClone(c.control) : { ...CAMERA_CONTROL_DEFAULT, profile: { ...CAMERA_PROFILE_DEFAULT } },
      ...(s.secretNeeded === true && !hasPassword ? { secretNeeded: true as const } : {}),
    };
  }

  /** Every password, key and passphrase held, for the log redactors. */
  secrets(): string[] {
    const out = new Set<string>();
    for (const s of this.view().sources) {
      if (s.camera !== undefined) {
        for (const v of cameraSecrets(s.camera)) out.add(v);
        if (s.type === 'srt') for (const v of srtUrlSecrets(s.camera.url)) out.add(v);
      }
      if (s.key !== undefined) out.add(s.key);
      if (s.passphrase !== undefined) out.add(s.passphrase);
    }
    out.delete('');
    return [...out];
  }

  /* ------------------------------------------------ changing */

  create(input: VideoSourceInput, o: { secretNeeded?: boolean } = {}): SourceRecord {
    const v = this.writable();
    const refused = videoSourceInputError(input, this.boxIps);
    if (refused !== null) throw this.inputError(input, refused);
    const spec = VIDEO_SOURCE_KINDS[input.kind];
    if (v.sources.length >= VIDEO_SOURCES_MAX) throw new CameraError(409, 'sources_full', MSG.full);
    const name = input.name.trim();
    this.assertNameFree(v.sources, name, null);
    const rec: SourceRecord = {
      id: this.freshId(v.sources),
      name,
      kind: input.kind,
      type: input.type,
      mode: spec.mode,
      enabled: input.enabled ?? true,
      lastTest: null,
      createdAt: this.now().toISOString(),
    };
    if (spec.mode === 'pull') {
      if (input.password === CAMERA_PASSWORD_MASK) throw new CameraError(400, 'password_again', CAMERA_MSG.passwordAgain);
      rec.camera = resolvePull(input.type, undefined, { url: input.url, username: input.username, password: input.password }, this.boxIps);
    } else {
      rec.slot = this.freeSlot(v.sources);
      rec.key = randomText(ALNUM, KEY_LENGTH);
      if (input.type === 'srt') rec.passphrase = randomText(ALNUM, PASSPHRASE_LENGTH);
    }
    if (o.secretNeeded === true) rec.secretNeeded = true;
    this.commit(v, [...v.sources, rec]);
    return structuredClone(rec);
  }

  update(id: string, input: Partial<VideoSourceInput>, o: { secretNeeded?: boolean } = {}): SourceRecord {
    const v = this.writable();
    const at = v.sources.findIndex((s) => s.id === id);
    if (at === -1) throw new CameraError(404, 'source_not_found', MSG.notFound);
    if (typeof input !== 'object' || input === null) throw new CameraError(400, 'bad_request', MSG.badRequest);
    const prev = v.sources[at]!;
    const next = structuredClone(prev);
    if ((input.kind !== undefined && input.kind !== prev.kind) || (input.type !== undefined && input.type !== prev.type)) {
      throw new CameraError(400, 'bad_request', MSG.badRequest);
    }
    if (input.name !== undefined) {
      const name = typeof input.name === 'string' ? input.name.trim() : '';
      if (name.length < 1 || name.length > NAME_MAX || CONTROL.test(name)) throw new CameraError(400, 'bad_name', MSG.badName);
      this.assertNameFree(v.sources, name, id);
      next.name = name;
    }
    if (input.enabled !== undefined) {
      if (typeof input.enabled !== 'boolean') throw new CameraError(400, 'bad_request', MSG.badRequest);
      next.enabled = input.enabled;
    }
    const writeName = id === LEGACY_SOURCE_ID && input.name !== undefined && this.setLegacyName !== undefined ? next.name : undefined;
    const writeSetting = id === LEGACY_SOURCE_ID && input.enabled !== undefined && this.setLegacyEnabled !== undefined ? input.enabled : undefined;
    if (input.url !== undefined || input.username !== undefined || input.password !== undefined) {
      if (prev.camera === undefined) throw new CameraError(400, 'bad_request', MSG.badRequest);
      const camera = resolvePull(prev.type, prev.camera, { url: input.url, username: input.username, password: input.password }, this.boxIps);
      if (cameraPullUrl(prev.camera) !== cameraPullUrl(camera)) next.lastTest = null;
      next.camera = camera;
      if (o.secretNeeded === true) next.secretNeeded = true;
      else delete next.secretNeeded;
    }
    const sources = v.sources.map((s, i) => (i === at ? next : s));
    // the one switch first: a setting that cannot be written refuses the whole change, the list stays as it was
    const was = writeSetting !== undefined ? this.legacyEnabled() : undefined;
    if (writeSetting !== undefined) this.setLegacyEnabled!(writeSetting);
    const nameWas = writeName !== undefined ? this.legacyName!() : undefined;
    if (writeName !== undefined) {
      try {
        this.setLegacyName!(writeName);
      } catch (e) {
        if (was !== undefined) {
          try {
            this.setLegacyEnabled!(was);
          } catch {
            /* the first error is the one that matters */
          }
        }
        throw e;
      }
    }
    try {
      this.commit(v, sources);
    } catch (e) {
      if (nameWas !== undefined) {
        try {
          this.setLegacyName!(nameWas);
        } catch {
          /* the first error is the one that matters */
        }
      }
      // the list was not written: the switch goes back, so the two never disagree
      if (was !== undefined) {
        try {
          this.setLegacyEnabled!(was);
        } catch {
          /* the first error is the one that matters */
        }
      }
      throw e;
    }
    return this.read(next);
  }

  remove(id: string): boolean {
    const v = this.writable();
    if (!v.sources.some((s) => s.id === id)) return false;
    this.commit(v, v.sources.filter((s) => s.id !== id));
    return true;
  }

  /** A new key, and a new passphrase for an srt source. Nothing else changes. */
  rotateKey(id: string): SourceRecord {
    const v = this.writable();
    const at = v.sources.findIndex((s) => s.id === id);
    if (at === -1) throw new CameraError(404, 'source_not_found', MSG.notFound);
    const next = structuredClone(v.sources[at]!);
    if (next.mode !== 'push') throw new CameraError(409, 'not_push', MSG.notPush);
    next.key = randomText(ALNUM, KEY_LENGTH);
    if (next.type === 'srt') next.passphrase = randomText(ALNUM, PASSPHRASE_LENGTH);
    delete next.secretNeeded;
    this.commit(v, v.sources.map((s, i) => (i === at ? next : s)));
    return structuredClone(next);
  }

  /**
   * Keeps the result with the source. Ignored when the source is gone, or when `testedUrl` (the pull address the test
   * used) is no longer the saved one: a test can run for seconds while the address is changed.
   */
  setLastTest(id: string, result: CameraTestResult | null, testedUrl?: string): void {
    const v = this.writable();
    const at = v.sources.findIndex((s) => s.id === id);
    if (at === -1) return;
    const cur = v.sources[at]!;
    if (testedUrl !== undefined && cur.camera !== undefined && cameraPullUrl(cur.camera) !== testedUrl) return;
    const next = { ...structuredClone(cur), lastTest: result === null ? null : structuredClone(result) };
    this.commit(v, v.sources.map((s, i) => (i === at ? next : s)));
  }

  /** The control opt-in of an rtsp source; false for any other source or one that is not saved. The address is not touched. */
  setControl(id: string, control: CameraControlSetting): boolean {
    const v = this.writable();
    const at = v.sources.findIndex((s) => s.id === id);
    const cur = at === -1 ? undefined : v.sources[at];
    if (cur === undefined || cur.camera === undefined || cur.type !== 'rtsp') return false;
    const next = structuredClone(cur);
    next.camera = { ...next.camera!, control: { enabled: control.enabled, protocol: control.protocol, profile: { ...control.profile }, applyOnLive: control.applyOnLive, capability: control.capability === null ? null : structuredClone(control.capability), wakeOnLive: control.wakeOnLive } };
    this.commit(v, v.sources.map((s, i) => (i === at ? next : s)));
    return true;
  }

  /* ------------------------------------------------ helpers */

  /** The current view, or a refusal when the list cannot be written safely now. */
  private writable(): View {
    const v = this.view();
    if (v.file === 'io' || v.file === 'unsupported') throw new CameraError(503, 'sources_unavailable', MSG.unavailable);
    return v;
  }

  private assertNameFree(sources: readonly SourceRecord[], name: string, self: string | null): void {
    const low = name.toLowerCase();
    if (sources.some((s) => s.id !== self && (s.id === LEGACY_SOURCE_ID ? this.nameOfLegacy(s.name) : s.name).toLowerCase() === low)) throw new CameraError(409, 'name_taken', MSG.nameTaken);
  }

  private freshId(sources: readonly SourceRecord[]): string {
    for (;;) {
      const id = `s${randomText(ID_CHARS, 8)}`;
      if (!sources.some((s) => s.id === id)) return id;
    }
  }

  private freeSlot(sources: readonly SourceRecord[]): number {
    const used = new Set(sources.map((s) => s.slot).filter((n): n is number => n !== undefined));
    for (let n = 1; n <= VIDEO_SOURCES_MAX; n++) if (!used.has(n)) return n;
    throw new CameraError(409, 'sources_full', MSG.full);
  }

  /** Maps the core rule's description to the box's refusal codes. The text is never returned. */
  private inputError(input: VideoSourceInput, refused: string): CameraError {
    if (refused.startsWith('address ')) {
      const reason = input.type === 'rtsp' && typeof input.url === 'string' ? cameraAddressReason(input.url, this.boxIps) : null;
      return new CameraError(400, 'bad_address', CAMERA_MSG.badAddress, reason === null ? undefined : { reason });
    }
    if (refused.startsWith('username ') || refused.startsWith('password ') || refused.includes('takes no login')) return new CameraError(400, 'bad_login', CAMERA_MSG.badLogin);
    if (refused.startsWith('name ')) return new CameraError(400, 'bad_name', MSG.badName);
    return new CameraError(400, 'bad_request', MSG.badRequest);
  }

  /* ------------------------------------------------ writing */

  private writeAtomic(path: string, text: string): void {
    try {
      mkdirSync(this.dir, { recursive: true, mode: 0o700 });
      const tmp = `${path}.tmp`;
      writeFileSync(tmp, text, { mode: 0o600 });
      try {
        chmodSync(tmp, 0o600);
      } catch {
        /* unsupported filesystem; on Windows the folder ACL protects it */
      }
      try {
        renameSync(tmp, path);
      } catch (e) {
        rmSync(tmp, { force: true });
        throw e;
      }
    } catch {
      throw new CameraError(500, 'sources_write_failed', MSG.writeFailed);
    }
  }

  /** What the old file holds for this source, as the old store writes it. */
  private mirrorBody(s: SourceRecord): string {
    return JSON.stringify({ ...s.camera, ...(s.lastTest !== null ? { lastTest: s.lastTest } : {}), ...(s.secretNeeded === true ? { passwordNeeded: true } : {}) });
  }

  /** A copy of a damaged list is kept beside it before it is replaced; the same bytes are copied once. */
  private keepDamaged(): void {
    let bytes: Buffer;
    try {
      bytes = readFileSync(this.listPath);
    } catch {
      return;
    }
    const names = ['live-sources.damaged.json', ...[2, 3, 4, 5].map((n) => `live-sources.damaged-${n}.json`)];
    // the first free name; when all five are taken the last one is replaced
    let to = join(this.dir, names[names.length - 1]!);
    for (const name of names) {
      const p = join(this.dir, name);
      if (!existsSync(p)) {
        to = p;
        break;
      }
      try {
        if (readFileSync(p).equals(bytes)) return;
      } catch {
        /* try the next name */
      }
    }
    try {
      copyFileSync(this.listPath, to);
      try {
        chmodSync(to, 0o600);
      } catch {
        /* unsupported filesystem */
      }
    } catch {
      throw new CameraError(500, 'sources_write_failed', MSG.writeFailed);
    }
    console.warn('live sources: the damaged list was kept beside the new one (reason: sources_kept_aside)');
  }

  /** Writes the new state: the mirror first when `external` changed, then the list. */
  private commit(v: View, next: SourceRecord[]): void {
    if (v.file === 'damaged') this.keepDamaged();
    const before = v.sources.find((s) => s.id === LEGACY_SOURCE_ID);
    const after = next.find((s) => s.id === LEGACY_SOURCE_ID);
    // the order of the list: external first, then creation order
    const ordered = [...next.filter((s) => s.id === LEGACY_SOURCE_ID), ...next.filter((s) => s.id !== LEGACY_SOURCE_ID)];
    let stamp = after === undefined ? null : v.mirrorHash;
    if (after === undefined && before !== undefined) {
      try {
        rmSync(this.mirrorPath, { force: true });
        rmSync(`${this.mirrorPath}.tmp`, { force: true });
      } catch {
        throw new CameraError(500, 'sources_write_failed', MSG.writeFailed);
      }
      this.afterMirror?.();
    } else if (after !== undefined && (before === undefined || this.mirrorBody(before) !== this.mirrorBody(after))) {
      const text = sealSecret(this.key, this.mirrorBody(after));
      this.writeAtomic(this.mirrorPath, text);
      stamp = sha256(text);
      this.afterMirror?.();
    }
    const file: ListFile = { v: 1, sources: ordered, legacyStamp: stamp };
    this.writeAtomic(this.listPath, sealSecret(this.key, JSON.stringify(file)));
  }
}
