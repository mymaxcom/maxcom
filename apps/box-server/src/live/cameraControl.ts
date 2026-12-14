import { randomBytes } from 'node:crypto';
import { createSocket } from 'node:dgram';
import { request as httpRequest } from 'node:http';
import { connect } from 'node:net';
import { CAMERA_PRESETS_MAX, CAMERA_EXPOSURE_STEPS, cameraUrlError } from '@surau/core';
import { OnvifClient, tcpOpens } from './onvif.ts';
import { parseCameraProfile } from '@surau/core';
import type { CameraControlActionName, CameraControlCapability, CameraControlProtocol, CameraControlRequest, CameraControlResult, CameraControlSetting, CameraProfile, CameraProfileStepResult } from '@surau/core';
import { CAMERA_MSG, CameraError } from './camera.ts';

/**
 * Network control of the mimbar camera (Lane X): a short fixed list of actions, each one message to the saved camera.
 *
 * The box sends packets to a device on the LAN, so everything here is fixed: the target host is always the host of the
 * saved camera address (the caller passes it, never a request), the port is fixed per protocol, the host must be a
 * private IPv4 address that is not the box itself, and the action is one of a fixed list. One message per call, a
 * short wait for the camera's reply, no retry, and no connection kept open between calls.
 *
 * Packets (maker command sheets for this camera, see the lane report):
 * - The camera's own HTTP interface, fixed port 80 (default protocol): POST /camera/sdk/<action> with a fixed JSON body,
 *   no login sent (the interface has none), no redirect followed, answer body never kept (cut at 16 KB), 2 s timeout.
 *   preset     trigger_preset {"id":n-1}
 *   focus      af {"mode":1|2|3}          (1 continuous, 2 single, 3 manual); only for the profile
 *   tracking   ai_trace {"target":0|1}    (0 none, 1 human)
 *   Confirmed = HTTP 2xx and, for focus and tracking, the state socket (ws /ws/, first message) shows the new value.
 *   The interface documents no exposure and no reset command: with this protocol those two go by OSC as below.
 * - OSC over TCP port 57110, OSC 1.0 stream framing (4-byte big-endian length, then the message), one int32 argument.
 *   exposure   /OBSBOT/WebCam/General/SetExposureCompensate  i = EV * 10 (one of the camera's 19 steps)
 *   preset     /OBSBOT/Camera/TailAir/TriggerPreset          i = preset number - 1
 *   reset      /OBSBOT/WebCam/General/ResetGimbal            i = 0
 *   tracking   /OBSBOT/Camera/TailAir/SetAiMode              i = 1 (normal tracking) or 0 (none)
 * - VISCA over IP on UDP port 52381: 8-byte header (type 0x0100 command, payload length, sequence) + the VISCA command.
 *   preset     81 01 04 3F 02 pp FF   (pp = preset number - 1)
 *   reset      81 01 06 04 FF         (HOME)
 *   tracking   81 01 8E 01 pp FF      (pp = 01 normal tracking, 00 none)
 *   exposure   none: the VISCA sheet has no exposure compensation command, so it is refused with `not_supported`.
 *   power      81 01 04 00 02 FF (on) / 81 01 04 00 03 FF (standby), standard CAM_Power; confirmed by the inquiry below.
 *              The maker's Tail Air sheet does not list it: the scan offers `power` only when the camera answers the
 *              power inquiry, so a camera that does not know it never gets the action.
 *   Inquiries (build 2 scan, read-only): header type 0x0110 (inquiry), payload length, sequence, then
 *   CAM_VersionInq 81 09 00 02 FF (reply y0 50 vendor(2) model(2) rom(2) socket FF) and
 *   CAM_PowerInq   81 09 04 00 FF (reply y0 50 02 FF on, y0 50 03 FF standby). A reply is the header type 0x0111 and a
 *   VISCA answer; 60 xx (error) also shows a VISCA server is there. Replies are checked for size, length and the FF end.
 * - ONVIF PTZ (SOAP over HTTP, the camera's own PTZ address, login by WS-UsernameToken as onvif.ts does):
 *   preset     GotoPreset with the n-th preset token of GetPresets (n = 1 to 3)
 *   reset      GotoHomePosition
 *   tracking, focus, exposure, power: none (no standard command), refused with `not_supported`.
 * - Camera power over the camera's own HTTP interface or OSC: the maker's command sheets (OSC definition for Tail Air,
 *   read 10 Dec 2026) have no sleep or wake command, only a read of the run state; so `power` is not supported there.
 */

export const OSC_PORT = 57110;
export const VISCA_PORT = 52381;
export const HTTP_PORT = 80;

/** A single action: everything except the profile, which is a list of these. */
export type SingleControlAction = Exclude<CameraControlRequest, { action: 'applyProfile' }>;
/** The actions that have an OSC or HTTP message (everything but power). */
type MessageAction = Exclude<SingleControlAction, { action: 'power' }>;
/** What a call may need besides the host: the saved camera's login, for ONVIF only (never logged, never returned). */
export interface ControlContext {
  login?: { username: string; password: string } | null;
  /** The stored scan: the profile skips the steps it does not list (null or absent = never scanned, every step is tried). */
  capability?: CameraControlCapability | null;
}
/** The steps the profile is made of; `focus` exists only here (no route takes it). */
type StepAction = SingleControlAction | { action: 'focus'; mode: 1 | 2 | 3 };

const NOT_SUPPORTED = 'Tindakan ini tidak disokong oleh kaedah kawalan yang dipilih.';
const BAD_ACTION = 'Tindakan kamera tidak sah.';
const UNSUPPORTED = 'Kamera ini tidak menyokong kawalan dari MAXCOM.';
export const CONTROL_MSG = { badAction: BAD_ACTION, notSupported: NOT_SUPPORTED, controlUnsupported: UNSUPPORTED } as const;

/** The scan's word for a request action; null for the profile (it is a list of steps, each one checked by the protocol). */
export function capabilityNameOf(a: CameraControlRequest): CameraControlActionName | null {
  switch (a.action) {
    case 'preset':
      return 'preset';
    case 'resetPosition':
      return 'reset';
    case 'aiTracking':
      return 'tracking';
    case 'exposure':
      return 'exposure';
    case 'power':
      return 'power';
    case 'applyProfile':
      return null;
  }
}

/**
 * Refuses (400 `not_supported`, nothing sent) an action the scan showed the camera cannot do. A camera that was never
 * scanned keeps what it had before the scan existed, except `power`, which is offered only after a scan found it.
 */
export function refuseUnsupported(capability: CameraControlCapability | null, a: CameraControlRequest): void {
  const name = capabilityNameOf(a);
  if (name === null) return;
  if (capability === null ? name === 'power' : !capability.actions.includes(name)) throw new CameraError(400, 'not_supported', NOT_SUPPORTED);
}

/**
 * The body of the control-setting route merged into the stored setting. Every field present must be valid and the body
 * must change something. A `protocol` in the body is read as nothing (an older app still sends it): the protocol is
 * the one the scan chose. Switching control on needs a scan that found a protocol (`control_unsupported`).
 */
export function mergeControlSetting(body: unknown, now: CameraControlSetting): { ok: true; next: CameraControlSetting } | { ok: false; code: 'bad_setting' | 'control_unsupported' } {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return { ok: false, code: 'bad_setting' };
  const o = body as { enabled?: unknown; profile?: unknown; applyOnLive?: unknown; wakeOnLive?: unknown };
  if (o.enabled !== undefined && typeof o.enabled !== 'boolean') return { ok: false, code: 'bad_setting' };
  if (o.applyOnLive !== undefined && typeof o.applyOnLive !== 'boolean') return { ok: false, code: 'bad_setting' };
  if (o.wakeOnLive !== undefined && typeof o.wakeOnLive !== 'boolean') return { ok: false, code: 'bad_setting' };
  const profile = o.profile === undefined ? null : parseCameraProfile(o.profile);
  if (o.profile !== undefined && profile === null) return { ok: false, code: 'bad_setting' };
  if (o.enabled === undefined && o.profile === undefined && o.applyOnLive === undefined && o.wakeOnLive === undefined) {
    // an older app that sends only its protocol changes nothing here: the answer is the setting as it is
    if ((body as { protocol?: unknown }).protocol !== undefined) return { ok: true, next: now };
    return { ok: false, code: 'bad_setting' };
  }
  if (o.enabled === true && (now.capability === null || now.capability.protocol === null)) return { ok: false, code: 'control_unsupported' };
  return {
    ok: true,
    next: { enabled: o.enabled ?? now.enabled, protocol: now.protocol, profile: profile ?? now.profile, applyOnLive: o.applyOnLive ?? now.applyOnLive, capability: now.capability, wakeOnLive: o.wakeOnLive ?? now.wakeOnLive },
  };
}

/** What each protocol was offered for before there was a scan: everything it has a command for, never power. */
export const UNSCANNED_ACTIONS: Record<CameraControlProtocol, readonly CameraControlActionName[]> = {
  http: ['preset', 'reset', 'tracking', 'focus', 'exposure'],
  osc: ['preset', 'reset', 'tracking', 'exposure'],
  visca: ['preset', 'reset', 'tracking'],
  onvif: ['preset', 'reset'],
};

/**
 * The setting after a scan. The protocol is the one the scan chose, and control is off when a camera that never answered
 * is still silent. A scan must not destroy a good earlier result: when nothing answers now but an earlier scan found a
 * protocol (the camera is asleep, or off for a moment), or when the earlier scan found the camera in standby and this one
 * does not see it awake, the stored protocol, actions, presets, model and the enabled flag stay; only the check time,
 * `reachable` (false when nothing answered) and `loginFailed` change, and the power state when the camera told it.
 *
 * A camera switched on before the scan existed has no earlier result. When its first scan finds nothing, the stored
 * protocol and the enabled flag stay too, and what that protocol could do then is kept as the earlier result, so that
 * control can be switched off and on again.
 */
export function withCapability(now: CameraControlSetting, capability: CameraControlCapability): CameraControlSetting {
  const old = now.capability;
  if (old !== null && old.protocol !== null && (capability.protocol === null || (old.power === 'standby' && capability.power !== 'on'))) {
    return { ...now, capability: { ...old, power: capability.power ?? old.power, checkedAt: capability.checkedAt, reachable: capability.protocol !== null, loginFailed: capability.loginFailed } };
  }
  if (old === null && capability.protocol === null && now.enabled) {
    const actions = [...UNSCANNED_ACTIONS[now.protocol]];
    return { ...now, capability: { ...capability, protocol: now.protocol, actions, presets: actions.includes('preset') ? CAMERA_PRESETS_MAX : 0, reachable: false } };
  }
  return { ...now, protocol: capability.protocol ?? now.protocol, enabled: capability.protocol === null ? false : now.enabled, capability };
}

/**
 * The body of the control route, checked for shape and range. Null = refuse (400 `bad_action`). Only the fields of the
 * fixed list are read: a host, address or port in the body is not part of the result.
 */
export function parseControlRequest(body: unknown): CameraControlRequest | null {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return null;
  const b = body as Record<string, unknown>;
  switch (b.action) {
    case 'exposure': {
      const ev = b.ev;
      if (typeof ev !== 'number' || !Number.isFinite(ev) || ev < -3 || ev > 3) return null;
      return { action: 'exposure', ev };
    }
    case 'preset': {
      const p = b.preset;
      if (p !== 1 && p !== 2 && p !== 3) return null;
      return { action: 'preset', preset: p };
    }
    case 'resetPosition':
      return { action: 'resetPosition' };
    case 'aiTracking':
      return typeof b.on === 'boolean' ? { action: 'aiTracking', on: b.on } : null;
    case 'power':
      return typeof b.on === 'boolean' ? { action: 'power', on: b.on } : null;
    // the profile is never taken from the request: the box sends the one it saved
    case 'applyProfile':
      return { action: 'applyProfile' };
    default:
      return null;
  }
}

/** The exposure step (tenths of an EV) the camera accepts that is nearest to `ev`. */
export function nearestExposureStep(ev: number): number {
  const tenths = ev * 10;
  let best = CAMERA_EXPOSURE_STEPS[0] ?? 0;
  for (const s of CAMERA_EXPOSURE_STEPS) if (Math.abs(s - tenths) < Math.abs(best - tenths)) best = s;
  return best;
}

/* ---------------------------------------------------------------- packets */

const pad4 = (b: Buffer): Buffer => Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4)]);
const oscString = (s: string): Buffer => pad4(Buffer.concat([Buffer.from(s, 'ascii'), Buffer.from([0])]));

/** One OSC message with a single int32 argument, in OSC 1.0 stream framing (length prefix). */
function oscFrame(address: string, value: number): Buffer {
  const arg = Buffer.alloc(4);
  arg.writeInt32BE(value);
  const msg = Buffer.concat([oscString(address), oscString(',i'), arg]);
  const len = Buffer.alloc(4);
  len.writeUInt32BE(msg.length);
  return Buffer.concat([len, msg]);
}

export function oscPacket(a: MessageAction): Buffer {
  switch (a.action) {
    case 'exposure':
      return oscFrame('/OBSBOT/WebCam/General/SetExposureCompensate', nearestExposureStep(a.ev));
    case 'preset':
      return oscFrame('/OBSBOT/Camera/TailAir/TriggerPreset', a.preset - 1);
    case 'resetPosition':
      return oscFrame('/OBSBOT/WebCam/General/ResetGimbal', 0);
    case 'aiTracking':
      return oscFrame('/OBSBOT/Camera/TailAir/SetAiMode', a.on ? 1 : 0);
  }
}

/** The VISCA command bytes of an action, or null when the sheet has no command for it. */
function viscaCommand(a: SingleControlAction): Buffer | null {
  switch (a.action) {
    case 'power':
      return Buffer.from([0x81, 0x01, 0x04, 0x00, a.on ? 0x02 : 0x03, 0xff]);
    case 'exposure':
      return null;
    case 'preset':
      return Buffer.from([0x81, 0x01, 0x04, 0x3f, 0x02, a.preset - 1, 0xff]);
    case 'resetPosition':
      return Buffer.from([0x81, 0x01, 0x06, 0x04, 0xff]);
    case 'aiTracking':
      return Buffer.from([0x81, 0x01, 0x8e, 0x01, a.on ? 0x01 : 0x00, 0xff]);
  }
}

/** A VISCA over IP command datagram: header (type 0x0100, payload length, sequence) + the command. */
export function viscaPacket(a: SingleControlAction, seq: number): Buffer | null {
  const cmd = viscaCommand(a);
  if (cmd === null) return null;
  const head = Buffer.alloc(8);
  head.writeUInt16BE(0x0100, 0);
  head.writeUInt16BE(cmd.length, 2);
  head.writeUInt32BE(seq >>> 0, 4);
  return Buffer.concat([head, cmd]);
}

const OSC_ANSWER_CAP = 16 * 1024;
/** An OSC address that names a refusal (`/OBSBOT/Error`, `.../Failed`). */
const OSC_ERROR_ADDRESS = /error|fail|nack|invalid|unsupported|denied|refus/i;

/** Reads a NUL-terminated, 4-byte padded OSC string at `at`: the text and the offset after it, or null when malformed. */
function readOscString(b: Buffer, at: number): { text: string; next: number } | null {
  const end = b.indexOf(0, at);
  if (end === -1) return null;
  const next = at + Math.ceil((end - at + 1) / 4) * 4;
  if (next > b.length) return null;
  return { text: b.subarray(at, end).toString('latin1'), next };
}

/**
 * The verdict on the camera's answer to one OSC message (stream framing: 4-byte length, then address pattern, optional
 * type tag string and arguments): `ok` for a well-formed answer whose address is not an error (a missing tag string is
 * legal in older OSC), `error` for a well-formed answer whose LAST address segment names a refusal, `incomplete` while
 * the frame has not fully arrived, and `unreadable` for anything this parser cannot read (no length prefix, a bundle):
 * such an answer still shows the camera replied and is counted as confirmed, as it was before the verdict existed.
 */
export function oscAnswerVerdict(answer: Buffer): 'ok' | 'error' | 'incomplete' | 'unreadable' {
  if (answer.length < 4) return 'incomplete';
  const len = answer.readUInt32BE(0);
  if (len < 4 || len > OSC_ANSWER_CAP || len % 4 !== 0) return 'unreadable';
  if (answer.length < 4 + len) return 'incomplete';
  const msg = answer.subarray(4, 4 + len);
  const addr = readOscString(msg, 0);
  if (addr === null || !addr.text.startsWith('/')) return 'unreadable';
  // only the last segment names the outcome: a status path such as `/x/failover/state` is no refusal
  const last = addr.text.slice(addr.text.lastIndexOf('/') + 1);
  return OSC_ERROR_ADDRESS.test(last) ? 'error' : 'ok';
}

/** VISCA inquiries (the build 2 scan); the header of an inquiry is type 0x0110, a reply 0x0111. */
export const VISCA_VERSION_INQ = Buffer.from([0x81, 0x09, 0x00, 0x02, 0xff]);
export const VISCA_POWER_INQ = Buffer.from([0x81, 0x09, 0x04, 0x00, 0xff]);
const VISCA_REPLY_MAX = 32;

/**
 * The VISCA payload of one reply datagram, or null when it is not a well-formed inquiry answer: the IP header must be
 * type 0x0111 and its length must match the datagram, the payload must be short, start with a camera address byte
 * (0x90 to 0xF0), carry `50` (answer) or `6x` (error) in its second byte and end with 0xFF. Acknowledges and
 * completions (4x, 5x) belong to commands and are not an answer to an inquiry.
 */
export function viscaReplyPayload(m: Buffer): Buffer | null {
  if (m.length < 9 || m.length > 8 + VISCA_REPLY_MAX || m.readUInt16BE(0) !== 0x0111) return null;
  if (m.readUInt16BE(2) !== m.length - 8) return null;
  const p = m.subarray(8);
  const addr = p[0] ?? 0;
  const kind = p[1] ?? 0;
  if ((addr & 0x80) === 0 || p[p.length - 1] !== 0xff) return null;
  if (kind !== 0x50 && kind >> 4 !== 6) return null;
  return Buffer.from(p);
}

/** The power state in a CAM_PowerInq answer (`y0 50 02 FF` on, `y0 50 03 FF` standby); null for anything else, an error included. */
export function parseViscaPower(p: Buffer): 'on' | 'standby' | null {
  if (p.length !== 4 || p[1] !== 0x50) return null;
  return p[2] === 0x02 ? 'on' : p[2] === 0x03 ? 'standby' : null;
}

/** The ids in a CAM_VersionInq answer (`y0 50 vendor(2) model(2) rom(2) socket FF`) as short neutral text; null for anything else. */
export function parseViscaModel(p: Buffer): string | null {
  if (p.length !== 10 || p[1] !== 0x50) return null;
  const hex = (i: number): string => p.readUInt16BE(i).toString(16).toUpperCase().padStart(4, '0');
  return `VISCA ${hex(2)}-${hex(4)}`;
}

const HTTP_ANSWER_CAP = 16 * 1024;
const WS_CAP = 128 * 1024;

interface HttpCall {
  path: string;
  body: string;
  /** The state value that shows the camera took it (key of the state JSON, wanted value); none = HTTP status only. */
  expect?: { key: string; value: number };
}

/** The fixed HTTP request of a step, or null when the HTTP interface has no command for it. */
function httpCall(a: StepAction): HttpCall | null {
  switch (a.action) {
    case 'preset':
      return { path: '/camera/sdk/trigger_preset', body: JSON.stringify({ id: a.preset - 1 }) };
    case 'focus':
      return { path: '/camera/sdk/af', body: JSON.stringify({ mode: a.mode }), expect: { key: 'af_mode', value: a.mode } };
    case 'aiTracking':
      return { path: '/camera/sdk/ai_trace', body: JSON.stringify({ target: a.on ? 1 : 0 }), expect: { key: 'target', value: a.on ? 1 : 0 } };
    default:
      return null;
  }
}

const stepOf = (a: StepAction): CameraProfileStepResult['step'] => (a.action === 'aiTracking' ? 'tracking' : a.action === 'focus' ? 'focus' : a.action === 'exposure' ? 'exposure' : 'preset');

/* ---------------------------------------------------------------- sending */

export interface CameraControllerOptions {
  /** Fixed ports per protocol; tests point them at a local fake. */
  ports?: { osc: number; visca: number; http?: number };
  /** Longest wait for the camera's reply, and for a TCP connection (default 1000 ms). */
  waitMs?: number;
  /** Longest time of one HTTP request, and of the state read-back after it (default 2000 ms). */
  httpMs?: number;
  /** Pause after the preset step of the profile over HTTP, before the next step: the camera is still moving (default 3000 ms). */
  settleMs?: number;
  /** The box's own LAN addresses: an address pointing at the box itself is refused. */
  boxIps?: readonly string[];
  /** The address actually dialled for a validated host (the host itself unless a test redirects it to a local fake). */
  dial?: (host: string) => string;
  /** ONVIF PTZ client; the real network client when left out. Tests pass one with a recorded transport. */
  onvif?: OnvifClient;
}

const DOTTED = /^[0-9]{1,3}(\.[0-9]{1,3}){3}$/;

export class CameraController {
  private readonly ports: { osc: number; visca: number; http: number };
  private readonly waitMs: number;
  private readonly httpMs: number;
  private readonly settleMs: number;
  private readonly boxIps: readonly string[];
  private readonly dial: (host: string) => string;
  private readonly onvif: OnvifClient;
  private seq = 0;

  constructor(o: CameraControllerOptions = {}) {
    this.ports = { osc: OSC_PORT, visca: VISCA_PORT, http: HTTP_PORT, ...o.ports };
    this.waitMs = o.waitMs ?? 1000;
    this.httpMs = o.httpMs ?? 2000;
    this.settleMs = o.settleMs ?? 3000;
    this.boxIps = o.boxIps ?? [];
    this.dial = o.dial ?? ((h) => h);
    this.onvif = o.onvif ?? new OnvifClient({ boxIps: this.boxIps });
  }

  /** Throws a 400 `bad_address` unless `host` is a plain private IPv4 address that is not the box itself. */
  assertHost(host: string): void {
    const ok = typeof host === 'string' && DOTTED.test(host) && cameraUrlError(`rtsp://${host}/`, this.boxIps) === null;
    if (!ok) throw new CameraError(400, 'bad_address', CAMERA_MSG.badAddress);
  }

  /**
   * Sends one message. Throws `CameraError` only for a refused host or an action the protocol has no command for
   * (nothing is sent then). A camera that is silent, or a connection that fails, is an answer, never an exception.
   */
  async send(host: string, protocol: CameraControlProtocol, action: SingleControlAction, ctx: ControlContext = {}): Promise<CameraControlResult> {
    this.assertHost(host);
    // power is always VISCA, whatever protocol the scan chose for the rest: the maker's HTTP and OSC sheets have no power
    // command and nothing is guessed. The route only lets it through when the scan saw the camera answer the power inquiry.
    if (action.action === 'power') return this.sendViscaPower(this.dial(host), action.on);
    if (protocol === 'onvif') return this.sendOnvif(host, action, ctx);
    if (protocol === 'visca') {
      this.seq = (this.seq % 0xffffffff) + 1;
      const packet = viscaPacket(action, this.seq);
      if (packet === null) throw new CameraError(400, 'not_supported', NOT_SUPPORTED);
      return this.sendUdp(this.dial(host), packet);
    }
    if (protocol === 'http') {
      const call = httpCall(action);
      // the HTTP interface has no exposure or reset command: those two go by OSC
      if (call === null) return this.sendTcp(this.dial(host), oscPacket(action));
      return this.sendHttp(this.dial(host), call);
    }
    return this.sendTcp(this.dial(host), oscPacket(action));
  }

  /**
   * The one-tap profile: preset, focus, tracking, exposure, in that order. A step that fails does not stop the next; a
   * step the protocol has no documented command for is left out of the answer. Never throws for what the camera does.
   */
  async applyProfile(host: string, protocol: CameraControlProtocol, profile: CameraProfile, ctx: ControlContext = {}): Promise<CameraControlResult> {
    this.assertHost(host);
    const plan: StepAction[] = [
      { action: 'preset', preset: profile.preset },
      { action: 'focus', mode: profile.focus === 'continuous' ? 1 : profile.focus === 'single' ? 2 : 3 },
      { action: 'aiTracking', on: profile.tracking === 'human' },
      { action: 'exposure', ev: profile.exposureEv },
    ];
    const steps: CameraProfileStepResult[] = [];
    const listed = ctx.capability?.actions;
    for (const a of plan) {
      const step = stepOf(a);
      // a step the scan did not list is not sent (no exposure message to a closed OSC port)
      if (listed !== undefined && !listed.includes(step)) continue;
      let r: CameraControlResult;
      try {
        if (a.action === 'focus') {
          const call = httpCall(a);
          if (protocol !== 'http' || call === null) continue; // no documented focus command over OSC or VISCA
          r = await this.sendHttp(this.dial(host), call);
        } else {
          r = await this.send(host, protocol, a, ctx);
        }
      } catch (e) {
        if (e instanceof CameraError && e.code === 'not_supported') continue;
        r = { sent: false, confirmed: false };
      }
      steps.push({ step, sent: r.sent, confirmed: r.confirmed });
      if (step === 'preset' && r.sent && protocol === 'http' && this.settleMs > 0) await new Promise((res) => setTimeout(res, this.settleMs));
    }
    return { sent: steps.some((x) => x.sent), confirmed: steps.length > 0 && steps.every((x) => x.confirmed), steps };
  }

  /**
   * ONVIF PTZ: preset = GotoPreset with the n-th preset token, reset = GotoHomePosition. Everything else has no standard
   * command (`not_supported`, nothing sent). The look at the PTZ service goes first (read-only); a camera that cannot
   * be asked, or has no such preset, is an answer (`sent: false`), never an exception.
   */
  private async sendOnvif(host: string, action: SingleControlAction, ctx: ControlContext): Promise<CameraControlResult> {
    if (action.action !== 'preset' && action.action !== 'resetPosition') throw new CameraError(400, 'not_supported', NOT_SUPPORTED);
    const user = ctx.login?.username ?? '';
    const pass = ctx.login?.password ?? '';
    try {
      const done = action.action === 'preset' ? await this.onvif.ptzGotoPreset(host, user, pass, action.preset) : await this.onvif.ptzHome(host, user, pass);
      return { sent: done, confirmed: done };
    } catch {
      return { sent: false, confirmed: false };
    }
  }

  /** The state socket answered with a JSON object (the HTTP protocol is there). Read-only; false on anything odd. */
  async stateAnswers(host: string): Promise<boolean> {
    this.assertHost(host);
    return (await this.readState(this.dial(host), this.httpMs)) !== null;
  }

  /** The power state of the camera by CAM_PowerInq alone (read-only, one datagram); null when it does not answer with a state. */
  async powerState(host: string): Promise<'on' | 'standby' | null> {
    this.assertHost(host);
    const reply = await this.inquireAt(this.dial(host), VISCA_POWER_INQ, this.waitMs);
    return reply === null ? null : parseViscaPower(reply);
  }

  /** Does the OSC port accept a TCP connection? Nothing is written and nothing read. Read-only. */
  async oscOpens(host: string): Promise<boolean> {
    this.assertHost(host);
    return tcpOpens(this.dial(host), this.ports.osc, this.waitMs);
  }

  /**
   * One VISCA inquiry (read-only): returns the payload of the camera's answer (`y0 50 ...` or an error `y0 6z ...`), or
   * null when nothing valid came back in the wait. A reply is accepted only from the camera's own address and port.
   */
  async viscaInquire(host: string, inquiry: Buffer): Promise<Buffer | null> {
    this.assertHost(host);
    return this.inquireAt(this.dial(host), inquiry, this.waitMs);
  }

  private async sendViscaPower(address: string, on: boolean): Promise<CameraControlResult> {
    this.seq = (this.seq % 0xffffffff) + 1;
    const packet = viscaPacket({ action: 'power', on }, this.seq);
    if (packet === null) throw new CameraError(400, 'not_supported', NOT_SUPPORTED);
    const r = await this.sendUdp(address, packet);
    if (!r.sent || !r.confirmed) return r;
    // confirmed only when the power inquiry shows the wanted state (a camera waking up may need a moment)
    const want = on ? 'on' : 'standby';
    const deadline = Date.now() + this.httpMs;
    for (let i = 0; i < 4 && Date.now() < deadline; i++) {
      const reply = await this.inquireAt(address, VISCA_POWER_INQ, Math.min(this.waitMs, Math.max(50, deadline - Date.now())));
      if (reply !== null && parseViscaPower(reply) === want) return { sent: true, confirmed: true };
      await new Promise((res) => setTimeout(res, 300));
    }
    return { sent: true, confirmed: false };
  }

  private inquireAt(address: string, inquiry: Buffer, ms: number): Promise<Buffer | null> {
    return new Promise((resolve) => {
      let done = false;
      let timer: NodeJS.Timeout | null = null;
      const socket = createSocket('udp4');
      const finish = (v: Buffer | null): void => {
        if (done) return;
        done = true;
        if (timer !== null) clearTimeout(timer);
        try {
          socket.close();
        } catch {
          /* already closed */
        }
        resolve(v);
      };
      socket.on('error', () => finish(null));
      this.seq = (this.seq % 0xffffffff) + 1;
      const seq = this.seq >>> 0;
      socket.on('message', (m, from) => {
        if (from.address !== address || from.port !== this.ports.visca) return;
        // the answer to THIS inquiry: a late answer to an earlier one carries another sequence number
        if (m.length < 8 || m.readUInt32BE(4) !== seq) return;
        const payload = viscaReplyPayload(m);
        if (payload !== null) finish(payload);
      });
      timer = setTimeout(() => finish(null), ms);
      const head = Buffer.alloc(8);
      head.writeUInt16BE(0x0110, 0);
      head.writeUInt16BE(inquiry.length, 2);
      head.writeUInt32BE(seq, 4);
      socket.send(Buffer.concat([head, inquiry]), this.ports.visca, address, (err) => {
        if (err) finish(null);
      });
    });
  }

  /** HTTP: one POST, no redirect, bounded time and answer size; then, where the interface shows it, the state read back. */
  private async sendHttp(address: string, call: HttpCall): Promise<CameraControlResult> {
    const deadline = Date.now() + this.httpMs;
    const r = await this.post(address, call.path, call.body, this.httpMs);
    const ok = r.status >= 200 && r.status < 300;
    if (!ok || call.expect === undefined) return { sent: r.sent, confirmed: ok };
    return { sent: r.sent, confirmed: await this.stateIs(address, call.expect.key, call.expect.value, deadline) };
  }

  private post(address: string, path: string, body: string, ms: number): Promise<{ sent: boolean; status: number }> {
    return new Promise((resolve) => {
      let done = false;
      let sent = false;
      let status = 0;
      const req = httpRequest({
        host: address,
        port: this.ports.http,
        method: 'POST',
        path,
        agent: false,
        headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body), Connection: 'close' },
      });
      const timer = setTimeout(() => finish(), ms);
      function finish(): void {
        if (done) return;
        done = true;
        clearTimeout(timer);
        req.destroy();
        resolve({ sent, status });
      }
      req.on('error', finish);
      req.on('finish', () => {
        sent = true;
      });
      req.on('response', (res) => {
        status = res.statusCode ?? 0;
        let size = 0;
        res.on('data', (c: Buffer) => {
          size += c.length;
          if (size > HTTP_ANSWER_CAP) finish(); // the answer is never kept; a runaway one is cut off
        });
        res.on('end', finish);
        res.on('error', finish);
        res.on('close', finish);
      });
      req.end(body);
    });
  }

  /** The state socket of the camera: true when its state shows `key` = `value` (a few reads, until the deadline). */
  private async stateIs(address: string, key: string, value: number, deadline: number): Promise<boolean> {
    for (let i = 0; i < 4 && Date.now() < deadline; i++) {
      const state = await this.readState(address, Math.max(50, deadline - Date.now()));
      if (state !== null && state[key] === value) return true;
      await new Promise((res) => setTimeout(res, 150));
    }
    return false;
  }

  /** First message of ws://<camera>/ws/ as JSON, read with a minimal client (text frames, no mask, size capped); null on anything odd. */
  private readState(address: string, ms: number): Promise<Record<string, unknown> | null> {
    return new Promise((resolve) => {
      let done = false;
      let buf: Buffer = Buffer.alloc(0);
      let headed = false;
      const payload: Buffer[] = [];
      let size = 0;
      const socket = connect({ host: address, port: this.ports.http });
      const timer = setTimeout(() => finish(null), ms);
      function finish(v: Record<string, unknown> | null): void {
        if (done) return;
        done = true;
        clearTimeout(timer);
        socket.destroy();
        resolve(v);
      }
      socket.on('error', () => finish(null));
      socket.on('close', () => finish(null));
      socket.on('connect', () => {
        socket.write(`GET /ws/ HTTP/1.1\r\nHost: ${address}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: ${randomBytes(16).toString('base64')}\r\nSec-WebSocket-Version: 13\r\n\r\n`);
      });
      socket.on('data', (d: Buffer) => {
        buf = Buffer.concat([buf, d]);
        if (buf.length > WS_CAP + 4096) return finish(null);
        if (!headed) {
          const end = buf.indexOf('\r\n\r\n');
          if (end === -1) return;
          if (!/^HTTP\/1\.1 101 /.test(buf.subarray(0, end).toString('latin1'))) return finish(null);
          buf = buf.subarray(end + 4);
          headed = true;
        }
        for (;;) {
          if (buf.length < 2) return;
          const b0 = buf[0] ?? 0;
          const b1 = buf[1] ?? 0;
          if ((b1 & 0x80) !== 0) return finish(null); // a server never masks
          let len = b1 & 0x7f;
          let off = 2;
          if (len === 126) {
            if (buf.length < 4) return;
            len = buf.readUInt16BE(2);
            off = 4;
          } else if (len === 127) {
            return finish(null); // far above the cap
          }
          if (size + len > WS_CAP) return finish(null);
          if (buf.length < off + len) return;
          const op = b0 & 0x0f;
          const chunk = buf.subarray(off, off + len);
          buf = buf.subarray(off + len);
          if (op === 0x8) return finish(null);
          if (op === 0x9 || op === 0xa) continue;
          if (op !== 0x1 && op !== 0x0) return finish(null);
          payload.push(Buffer.from(chunk));
          size += len;
          if ((b0 & 0x80) !== 0) {
            try {
              const j: unknown = JSON.parse(Buffer.concat(payload).toString('utf8'));
              return finish(typeof j === 'object' && j !== null && !Array.isArray(j) ? (j as Record<string, unknown>) : null);
            } catch {
              return finish(null);
            }
          }
        }
      });
    });
  }

  /** OSC: connect, write the one framed message, read until a full answer or the wait ends, close. */
  private sendTcp(address: string, packet: Buffer): Promise<CameraControlResult> {
    return new Promise((resolve) => {
      let done = false;
      let sent = false;
      let timer: NodeJS.Timeout | null = null;
      let answer: Buffer = Buffer.alloc(0);
      const socket = connect({ host: address, port: this.ports.osc });
      const finish = (confirmed: boolean): void => {
        if (done) return;
        done = true;
        if (timer !== null) clearTimeout(timer);
        socket.destroy();
        resolve({ sent, confirmed });
      };
      // a connection that does not come up within the wait counts as "not sent"
      timer = setTimeout(() => finish(false), this.waitMs);
      socket.setNoDelay(true);
      socket.on('error', () => finish(false));
      // a cut-off answer still shows the camera replied (as before the verdict existed)
      socket.on('close', () => finish(answer.length > 0));
      // the answer is one OSC message in stream framing (it may arrive in pieces): confirmed unless it is a well-formed refusal
      socket.on('data', (d: Buffer) => {
        answer = Buffer.concat([answer, d]);
        if (answer.length > OSC_ANSWER_CAP) return finish(true);
        const verdict = oscAnswerVerdict(answer);
        if (verdict !== 'incomplete') finish(verdict !== 'error');
      });
      socket.on('connect', () => {
        socket.write(packet, (err) => {
          if (err) return finish(false);
          sent = true;
          // the reply wait starts when the message has left
          if (timer !== null) clearTimeout(timer);
          timer = setTimeout(() => finish(answer.length > 0), this.waitMs);
        });
      });
    });
  }

  /** VISCA over IP: one datagram, then wait for an acknowledge or completion from the same host and port. */
  private sendUdp(address: string, packet: Buffer): Promise<CameraControlResult> {
    return new Promise((resolve) => {
      let done = false;
      let sent = false;
      let timer: NodeJS.Timeout | null = null;
      const socket = createSocket('udp4');
      const finish = (confirmed: boolean): void => {
        if (done) return;
        done = true;
        if (timer !== null) clearTimeout(timer);
        try {
          socket.close();
        } catch {
          /* already closed */
        }
        resolve({ sent, confirmed });
      };
      socket.on('error', () => finish(false));
      socket.on('message', (m, from) => {
        if (from.address !== address || from.port !== this.ports.visca) return;
        // a reply is the IP header (type 0x0111) and a VISCA answer: 4x acknowledge, 5x completion, 6x error
        if (m.length < 10 || m.readUInt16BE(0) !== 0x0111) return;
        if (m.readUInt32BE(4) !== packet.readUInt32BE(4)) return; // not the answer to this command
        const kind = (m[9] ?? 0) >> 4;
        if (kind === 4 || kind === 5) finish(true);
        else if (kind === 6) finish(false);
      });
      timer = setTimeout(() => finish(false), this.waitMs);
      socket.send(packet, this.ports.visca, address, (err) => {
        if (err) return finish(false);
        sent = true;
      });
    });
  }
}
