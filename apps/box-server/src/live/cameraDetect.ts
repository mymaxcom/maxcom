import { CAMERA_CONTROL_ACTIONS, CAMERA_CONTROL_PROTOCOLS, CAMERA_PRESETS_MAX, sanitiseCameraModel } from '@surau/core';
import type { CameraControlActionName, CameraControlCapability, CameraControlProtocol } from '@surau/core';
import { cameraHostOf, CAMERA_MSG, CameraError } from './camera.ts';
import { UNSCANNED_ACTIONS, VISCA_POWER_INQ, VISCA_VERSION_INQ, parseViscaModel, parseViscaPower } from './cameraControl.ts';
import type { CameraController } from './cameraControl.ts';
import type { OnvifClient, PtzInfo } from './onvif.ts';

/**
 * The capability scan of the SAVED camera (2026.12.1 build 2): which control protocols the camera answers, what the
 * chosen one can do, how many presets, the power state, a short model text.
 *
 * Read-only and narrow, like the controller: the host is the saved camera's (the caller passes it, never a request),
 * it must pass the controller's address rule (private IPv4, not the box), every probe has its own short wait and size
 * cap and sends nothing that changes the camera. Probes run in parallel; a probe that fails or hangs only means that
 * protocol did not answer. Nothing a camera said is returned except the cleaned `model`, and no login is ever logged,
 * kept or returned.
 *
 *   http    the camera's state socket (ws /ws/) answers with its first message (as the controller reads it to confirm)
 *   osc     only together with a positive http result (same maker), or when the saved camera is already set to OSC:
 *           a TCP connect to the OSC port, nothing sent
 *   visca   CAM_VersionInq and CAM_PowerInq over VISCA over IP (type 0x0110); VISCA counts as found only after at least
 *           one `50` answer (a refusal alone does not make a VISCA camera); the power state only when CAM_PowerInq is
 *           answered with a state
 *   onvif   GetCapabilities, GetProfiles, GetNodes, GetPresets (and the model) on the PTZ service of that host
 *
 * The protocol is chosen http, then visca, then onvif, then OSC for a camera already set to it. The actions are only what that protocol can do on this camera;
 * `power` wherever the camera showed it knows the power inquiry (it answered with a state), whichever protocol was
 * chosen: power always goes by VISCA.
 *
 * The whole scan has ONE deadline (`scanMs`, 6 s): the probes get its AbortSignal, so nothing is still talking to the
 * camera after the answer, and the ONVIF look makes at most one login attempt.
 */

/** The reads a scan needs; the real ones come from `realDetectIo`, tests pass recorded answers. */
export interface DetectIo {
  /** Throws a 400 `bad_address` unless `host` is a plain private IPv4 address that is not the box itself. */
  assertHost(host: string): void;
  /** The state socket answered. */
  state(host: string): Promise<boolean>;
  /** The OSC port accepts a connection. */
  oscOpen(host: string): Promise<boolean>;
  /** One VISCA inquiry: the payload of a well-formed reply, or null. */
  visca(host: string, inquiry: Buffer): Promise<Buffer | null>;
  /** The look at the ONVIF PTZ service; null = no PTZ answered. Rejects with a `login` error when the camera refuses the login. `signal` is the scan's deadline. */
  onvif(host: string, login: DetectLogin | null, signal?: AbortSignal): Promise<PtzInfo | null>;
}

export interface DetectLogin {
  username: string;
  password: string;
}

export function realDetectIo(controller: CameraController, onvif: OnvifClient): DetectIo {
  return {
    assertHost: (h) => controller.assertHost(h),
    state: (h) => controller.stateAnswers(h),
    oscOpen: (h) => controller.oscOpens(h),
    visca: (h, q) => controller.viscaInquire(h, q),
    onvif: (h, l, signal) => onvif.ptzInfo(h, l?.username ?? '', l?.password ?? '', signal),
  };
}

export interface DetectOptions {
  /** Longest time of one probe, whatever it is doing (default 6000 ms). */
  probeMs?: number;
  /** The one deadline of the whole scan (default 6000 ms): at its end every probe is cut off. */
  scanMs?: number;
  now?: () => number;
}

/** The login of a saved camera address (`rtsp://user:pass@host/...`), decoded; null when it has none. */
export function loginOfAddress(url: string): DetectLogin | null {
  const m = /^rtsp:\/\/([^/?#]*)@/i.exec(url);
  if (m === null) return null;
  // greedy up to the LAST '@' of the authority: the part before it is the login
  const info = m[1] ?? '';
  const colon = info.indexOf(':');
  const dec = (v: string): string => {
    try {
      return decodeURIComponent(v);
    } catch {
      return v;
    }
  };
  const username = dec(colon === -1 ? info : info.slice(0, colon));
  const password = colon === -1 ? '' : dec(info.slice(colon + 1));
  return username === '' ? null : { username, password };
}

const ORDER = (a: CameraControlActionName, b: CameraControlActionName): number => CAMERA_CONTROL_ACTIONS.indexOf(a) - CAMERA_CONTROL_ACTIONS.indexOf(b);

export class CameraDetector {
  private readonly io: DetectIo;
  private readonly probeMs: number;
  private readonly scanMs: number;
  private readonly now: () => number;

  constructor(io: DetectIo, o: DetectOptions = {}) {
    this.io = io;
    this.probeMs = o.probeMs ?? 6000;
    this.scanMs = o.scanMs ?? 6000;
    this.now = o.now ?? Date.now;
  }

  /** Runs every probe on `host` and returns what answered. Throws only for a refused host (nothing is sent then). */
  async scan(host: string, login: DetectLogin | null, stored?: CameraControlProtocol): Promise<CameraControlCapability> {
    this.io.assertHost(host);
    const deadline = new AbortController();
    const stop = setTimeout(() => deadline.abort(), this.scanMs);
    try {
      return await this.run(host, login, deadline.signal, stored);
    } finally {
      clearTimeout(stop);
      deadline.abort(); // whatever is still in flight stops talking to the camera
    }
  }

  private async run(host: string, login: DetectLogin | null, signal: AbortSignal, stored: CameraControlProtocol | undefined): Promise<CameraControlCapability> {
    const guarded = <T>(p: () => Promise<T>, fallback: T): Promise<T> =>
      new Promise<T>((resolve) => {
        const finish = (v: T): void => {
          clearTimeout(timer);
          signal.removeEventListener('abort', onAbort);
          resolve(v);
        };
        const onAbort = (): void => finish(fallback);
        const timer = setTimeout(() => finish(fallback), this.probeMs);
        if (signal.aborted) return finish(fallback);
        signal.addEventListener('abort', onAbort, { once: true });
        p().then(finish, () => finish(fallback));
      });
    let loginFailed = false;
    const [http, versionReply, powerReply, ptz] = await Promise.all([
      guarded(() => this.io.state(host), false),
      guarded(() => this.io.visca(host, VISCA_VERSION_INQ), null),
      guarded(() => this.io.visca(host, VISCA_POWER_INQ), null),
      guarded(async () => {
        try {
          return await this.io.onvif(host, login, signal);
        } catch (e) {
          if ((e as { code?: unknown } | null)?.code === 'login') loginFailed = true;
          throw e;
        }
      }, null),
    ]);
    // OSC rides the same maker as the HTTP interface: looked at only when http answered, or when the camera is set to it
    const osc = http || stored === 'osc' ? await guarded(() => this.io.oscOpen(host), false) : false;
    // VISCA is there only when a `50` answer came back at least once; a refusal alone is not a VISCA camera
    const viscaFound = [versionReply, powerReply].some((r) => r !== null && r[1] === 0x50);
    const power = powerReply === null ? null : parseViscaPower(powerReply);

    const answered = new Set<CameraControlProtocol>();
    if (http) answered.add('http');
    if (osc) answered.add('osc');
    if (viscaFound) answered.add('visca');
    if (ptz !== null) answered.add('onvif');
    const found = CAMERA_CONTROL_PROTOCOLS.filter((p) => answered.has(p));
    const protocol: CameraControlProtocol | null = http ? 'http' : viscaFound ? 'visca' : ptz !== null ? 'onvif' : osc ? 'osc' : null;

    const actions = new Set<CameraControlActionName>();
    let presets = 0;
    if (protocol === 'http') {
      // the camera's own interface: position, tracking and focus; reset and exposure go by OSC where that is open
      for (const a of ['preset', 'tracking', 'focus'] as const) actions.add(a);
      if (osc) for (const a of ['reset', 'exposure'] as const) actions.add(a);
      presets = CAMERA_PRESETS_MAX;
    } else if (protocol === 'osc') {
      for (const a of UNSCANNED_ACTIONS.osc) actions.add(a);
      presets = CAMERA_PRESETS_MAX;
    } else if (protocol === 'visca') {
      for (const a of ['preset', 'reset', 'tracking'] as const) actions.add(a);
      presets = CAMERA_PRESETS_MAX;
    } else if (protocol === 'onvif' && ptz !== null) {
      presets = Math.min(ptz.presets.length, CAMERA_PRESETS_MAX);
      if (presets > 0) actions.add('preset');
      if (ptz.home) actions.add('reset');
    }
    // power is VISCA's, and offered whenever the camera answered the power inquiry with a state, whichever protocol was chosen
    if (protocol !== null && power !== null) actions.add('power');

    const viscaModel = versionReply === null ? null : parseViscaModel(versionReply);
    const model = sanitiseCameraModel(protocol === 'onvif' ? (ptz?.model ?? null) : protocol === 'visca' ? (viscaModel ?? ptz?.model ?? null) : (ptz?.model ?? viscaModel));
    return {
      protocol,
      found,
      actions: [...actions].sort(ORDER),
      presets,
      // the state is reported whenever the camera answered the power inquiry with one
      power: protocol === null ? null : power,
      model,
      checkedAt: new Date(this.now()).toISOString(),
      reachable: true,
      loginFailed,
    };
  }
}

/* ---------------------------------------------------------------- one scan at a time, on a camera that did not change */

export const SCAN_MSG = {
  live: 'Siaran sedang berjalan. Semak kamera selepas siaran tamat.',
  running: 'Semakan kamera sedang berjalan. Cuba sebentar lagi.',
  changed: 'Alamat kamera berubah semasa semakan. Semak sekali lagi.',
} as const;

const scansRunning = new WeakMap<object, Set<string>>();
/** The cameras being scanned now, one set per `owner` (the box's database), shared by every route that scans. */
export function scansRunningOf(owner: object): Set<string> {
  let set = scansRunning.get(owner);
  if (set === undefined) scansRunning.set(owner, (set = new Set<string>()));
  return set;
}

export type ScanOutcome = { ok: true; capability: CameraControlCapability } | { ok: false; status: 409; code: 'scan_running' | 'camera_changed' | 'live_running'; message: string };

/**
 * One scan of one saved camera, made safe: a camera is scanned by one request at a time (`running`, a second one is
 * refused `scan_running`); the address is read before and after, and a result for an address that changed meanwhile is
 * dropped (`camera_changed`); a live that started meanwhile drops it too (`live_running`). Nothing is stored here: the
 * caller keeps the capability only when this answers `ok`. Throws only `CameraError` (a refused address).
 */
export async function scanSaved(o: { detector: CameraDetector; running: Set<string>; key: string; readUrl: () => string | null; live: () => boolean; protocol?: CameraControlProtocol }): Promise<ScanOutcome> {
  const url = o.readUrl();
  if (url === null) throw new CameraError(404, 'no_camera', CAMERA_MSG.nothing);
  const host = cameraHostOf(url);
  if (host === null) throw new CameraError(400, 'bad_address', CAMERA_MSG.badAddress);
  if (o.running.has(o.key)) return { ok: false, status: 409, code: 'scan_running', message: SCAN_MSG.running };
  o.running.add(o.key);
  let capability: CameraControlCapability;
  try {
    capability = await o.detector.scan(host, loginOfAddress(url), o.protocol);
  } finally {
    o.running.delete(o.key);
  }
  if (o.readUrl() !== url) return { ok: false, status: 409, code: 'camera_changed', message: SCAN_MSG.changed };
  if (o.live()) return { ok: false, status: 409, code: 'live_running', message: SCAN_MSG.live };
  return { ok: true, capability };
}
