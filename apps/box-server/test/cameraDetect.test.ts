import { createSocket, type Socket as UdpSocket } from 'node:dgram';
import { afterEach, describe, expect, it } from 'vitest';
import Fastify from 'fastify';
import type { FastifyInstance } from 'fastify';
import type { CameraControlCapability } from '@surau/core';
import { createLimiters } from '../src/auth/authz.ts';
import { CameraStore } from '../src/live/camera.ts';
import { CameraController, VISCA_POWER_INQ, VISCA_VERSION_INQ, parseControlRequest, parseViscaModel, parseViscaPower, refuseUnsupported, viscaReplyPayload } from '../src/live/cameraControl.ts';
import { CameraDetector, loginOfAddress } from '../src/live/cameraDetect.ts';
import type { DetectIo, DetectLogin } from '../src/live/cameraDetect.ts';
import { registerCameraRoutes } from '../src/live/cameraRoutes.ts';
import { OnvifClient } from '../src/live/onvif.ts';
import type { OnvifTransport, SoapAnswer } from '../src/live/onvif.ts';
import type { PtzInfo } from '../src/live/onvif.ts';
import { registerSourceRoutes } from '../src/live/sourceRoutes.ts';
import { SourceStore } from '../src/live/sourceStore.ts';
import { LOCAL_SURAU_ID } from '../src/tenant.ts';
import { loginAs } from './authHelpers.ts';
import { changeLogText, startLiveHarness } from './support/liveHarness.ts';
import type { LiveHarness } from './support/liveHarness.ts';

const CAM = '10.168.1.20';
const BOX = '10.168.1.40';
const ADDRESS = `rtsp://viewer:lihat123@${CAM}:554/main`;
const hex = (b: Buffer): string => b.toString('hex');

const closers: Array<() => Promise<void> | void> = [];
const harnesses: LiveHarness[] = [];
const apps: FastifyInstance[] = [];
afterEach(async () => {
  for (const c of closers.splice(0)) await c();
  for (const h of harnesses.splice(0)) await h.close();
  for (const a of apps.splice(0)) await a.close();
});

/* ---------------------------------------------------------------- the detector, with recorded answers */

const PTZ: PtzInfo = { xaddr: `http://${CAM}/onvif/ptz`, profile: 'prof1', presets: ['p1', 'p2', 'p3'], home: true, model: 'Model X' };

/** A scripted camera: each field is what that probe answers (null / false = silent). */
function io(o: { state?: boolean; osc?: boolean; version?: number[] | null; power?: number[] | null; ptz?: PtzInfo | null; boxIps?: string[]; hang?: Array<'state' | 'visca' | 'onvif'> } = {}): { io: DetectIo; asked: string[]; logins: Array<DetectLogin | null> } {
  const asked: string[] = [];
  const logins: Array<DetectLogin | null> = [];
  const never = <T>(): Promise<T> => new Promise<T>(() => undefined);
  const fake: DetectIo = {
    assertHost: (h) => {
      asked.push(`host:${h}`);
      if (h !== CAM) throw Object.assign(new Error('bad'), { code: 'bad_address' });
    },
    state: (h) => {
      asked.push(`state:${h}`);
      return o.hang?.includes('state') ? never() : Promise.resolve(o.state === true);
    },
    oscOpen: (h) => {
      asked.push(`osc:${h}`);
      return Promise.resolve(o.osc === true);
    },
    visca: (h, q) => {
      asked.push(`visca:${h}:${hex(q)}`);
      if (o.hang?.includes('visca')) return never();
      const isVersion = hex(q) === hex(VISCA_VERSION_INQ);
      const r = isVersion ? o.version : o.power;
      return Promise.resolve(r === undefined || r === null ? null : Buffer.from(r));
    },
    onvif: (h, l) => {
      asked.push(`onvif:${h}`);
      logins.push(l);
      return o.hang?.includes('onvif') ? never() : Promise.resolve(o.ptz ?? null);
    },
  };
  return { io: fake, asked, logins };
}
const VERSION_OK = [0x90, 0x50, 0x00, 0x01, 0x04, 0x12, 0x01, 0x02, 0x03, 0xff];
const POWER_ON = [0x90, 0x50, 0x02, 0xff];
const POWER_STANDBY = [0x90, 0x50, 0x03, 0xff];
const SYNTAX_ERROR = [0x90, 0x60, 0x02, 0xff];
const NOW = new Date('2026-12-10T08:30:00.000Z');
const detector = (f: DetectIo, probeMs = 200): CameraDetector => new CameraDetector(f, { probeMs, now: () => NOW.getTime() });

describe('the capability scan', () => {
  it('nothing answers: no protocol, no action, no presets, and the time of the check', async () => {
    const s = io();
    expect(await detector(s.io).scan(CAM, null)).toEqual({ protocol: null, found: [], actions: [], presets: 0, power: null, model: null, checkedAt: NOW.toISOString(), reachable: true, loginFailed: false });
  });

  it('http answers with OSC open: http is chosen, osc is found, and reset and exposure are offered; power never', async () => {
    const s = io({ state: true, osc: true });
    const c = await detector(s.io).scan(CAM, null);
    expect(c).toMatchObject({ protocol: 'http', found: ['http', 'osc'], actions: ['preset', 'reset', 'tracking', 'focus', 'exposure'], presets: 3, power: null });
    expect(c.actions).not.toContain('power');
  });

  it('osc is looked at only when http answered; http alone offers no reset or exposure', async () => {
    const off = io({ state: false, osc: true });
    expect((await detector(off.io).scan(CAM, null)).found).toEqual([]);
    expect(off.asked.some((a) => a.startsWith('osc:'))).toBe(false);
    const alone = io({ state: true, osc: false });
    const c = await detector(alone.io).scan(CAM, null);
    expect(c).toMatchObject({ protocol: 'http', found: ['http'], actions: ['preset', 'tracking', 'focus'] });
  });

  it('visca: the model ids and the power state come from the two inquiries; power is offered because the camera answered it', async () => {
    const s = io({ version: VERSION_OK, power: POWER_STANDBY });
    const c = await detector(s.io).scan(CAM, null);
    expect(c).toMatchObject({ protocol: 'visca', found: ['visca'], actions: ['preset', 'reset', 'tracking', 'power'], presets: 3, power: 'standby', model: 'VISCA 0001-0412' });
    // exactly the two read-only inquiries, to the saved host only
    expect(s.asked.filter((a) => a.startsWith('visca:'))).toEqual([`visca:${CAM}:81090002ff`, `visca:${CAM}:81090400ff`]);
  });

  it('visca that answers only with refusals is not found: it counts only after one 50 answer', async () => {
    const s = io({ version: SYNTAX_ERROR, power: SYNTAX_ERROR });
    const c = await detector(s.io).scan(CAM, null);
    expect(c).toMatchObject({ protocol: null, found: [], actions: [], power: null, model: null });
  });

  it('visca that answers the version but refuses the power inquiry is found, with no power action and no state claimed', async () => {
    const c = await detector(io({ version: VERSION_OK, power: SYNTAX_ERROR }).io).scan(CAM, null);
    expect(c).toMatchObject({ protocol: 'visca', found: ['visca'], actions: ['preset', 'reset', 'tracking'], power: null });
  });

  it('http with a camera that answers the power inquiry: power is offered and its state reported, even though http is chosen', async () => {
    const c = await detector(io({ state: true, version: VERSION_OK, power: POWER_STANDBY }).io).scan(CAM, null);
    expect(c).toMatchObject({ protocol: 'http', power: 'standby' });
    expect(c.actions).toContain('power');
    const none = await detector(io({ state: true }).io).scan(CAM, null);
    expect(none.actions).not.toContain('power');
    expect(none.power).toBeNull();
  });

  it('a refused ONVIF login is said in the result (loginFailed), not read as "not supported"; a scan that found the camera says reachable', async () => {
    const f = io({ state: true });
    f.io.onvif = () => Promise.reject(Object.assign(new Error('x'), { code: 'login' }));
    const c = await detector(f.io).scan(CAM, { username: 'a', password: 'b' });
    expect(c).toMatchObject({ protocol: 'http', loginFailed: true, reachable: true });
    const g = io({});
    g.io.onvif = () => Promise.reject(Object.assign(new Error('x'), { code: 'login' }));
    expect(await detector(g.io).scan(CAM, { username: 'a', password: 'b' })).toMatchObject({ protocol: null, loginFailed: true });
    expect(await detector(io({ state: true }).io).scan(CAM, null)).toMatchObject({ loginFailed: false });
  });

  it('the whole scan has one deadline: the ONVIF look is cut off at it, and stopped for good when the scan answers', async () => {
    const f = io({ state: true });
    let seen: AbortSignal | undefined;
    f.io.onvif = (_h, _l, signal) => {
      seen = signal;
      return new Promise(() => undefined);
    };
    const t0 = Date.now();
    const c = await new CameraDetector(f.io, { probeMs: 5000, scanMs: 150, now: () => NOW.getTime() }).scan(CAM, null);
    expect(Date.now() - t0).toBeLessThan(1500);
    expect(c.protocol).toBe('http');
    expect(seen?.aborted).toBe(true);
    // a fast scan stops its probes too
    let fastSeen: AbortSignal | undefined;
    const g = io({ state: true });
    g.io.onvif = (_h, _l, signal) => {
      fastSeen = signal;
      return Promise.resolve(null);
    };
    await detector(g.io).scan(CAM, null);
    expect(fastSeen?.aborted).toBe(true);
  });

  it('onvif alone: presets and reset follow what the camera has; focus, tracking, exposure and power are never offered', async () => {
    const full = await detector(io({ ptz: PTZ }).io).scan(CAM, null);
    expect(full).toMatchObject({ protocol: 'onvif', found: ['onvif'], actions: ['preset', 'reset'], presets: 3, power: null, model: 'Model X' });
    const noHome = await detector(io({ ptz: { ...PTZ, home: false, presets: ['p1'] } }).io).scan(CAM, null);
    expect(noHome).toMatchObject({ protocol: 'onvif', actions: ['preset'], presets: 1 });
    const homeOnly = await detector(io({ ptz: { ...PTZ, presets: [] } }).io).scan(CAM, null);
    expect(homeOnly).toMatchObject({ protocol: 'onvif', actions: ['reset'], presets: 0 });
  });

  it('prefers http, then visca, then onvif, and lists every protocol that answered in the contract order', async () => {
    const all = await detector(io({ state: true, osc: true, version: VERSION_OK, power: POWER_ON, ptz: PTZ }).io).scan(CAM, null);
    expect(all.protocol).toBe('http');
    expect(all.found).toEqual(['http', 'osc', 'visca', 'onvif']);
    // the camera answered the power inquiry, so power is offered whichever protocol is chosen
    expect(all.actions).toContain('power');
    expect(all.power).toBe('on');
    const v = await detector(io({ version: VERSION_OK, power: POWER_ON, ptz: PTZ }).io).scan(CAM, null);
    expect(v).toMatchObject({ protocol: 'visca', found: ['visca', 'onvif'], power: 'on' });
  });

  it('a probe that hangs is cut off after its own time and only means that protocol did not answer', async () => {
    const s = io({ state: true, version: VERSION_OK, power: POWER_ON, hang: ['state', 'onvif'] });
    const t0 = Date.now();
    const c = await detector(s.io, 60).scan(CAM, null);
    expect(Date.now() - t0).toBeLessThan(1500);
    expect(c).toMatchObject({ protocol: 'visca', found: ['visca'] });
  });

  it('a probe that throws is a silent protocol, never an exception', async () => {
    const s = io({ version: VERSION_OK });
    s.io.state = () => Promise.reject(new Error('boom'));
    s.io.onvif = () => Promise.reject(new Error('boom'));
    expect((await detector(s.io).scan(CAM, null)).found).toEqual(['visca']);
  });

  it('a host that is not the saved camera address rule is refused before anything is asked', async () => {
    const s = io({ state: true });
    await expect(detector(s.io).scan('8.8.8.8', null)).rejects.toMatchObject({ code: 'bad_address' });
    expect(s.asked).toEqual(['host:8.8.8.8']);
  });

  it('the login goes to the ONVIF probe only and is not in the result', async () => {
    const s = io({ ptz: PTZ });
    const c = await detector(s.io).scan(CAM, { username: 'viewer', password: 'lihat123' });
    expect(s.logins).toEqual([{ username: 'viewer', password: 'lihat123' }]);
    expect(JSON.stringify(c)).not.toContain('lihat123');
    expect(JSON.stringify(c)).not.toContain('viewer');
  });

  it('the model is cleaned: printable only, at most 40 characters', async () => {
    const c = await detector(io({ ptz: { ...PTZ, model: 'x'.repeat(80) } }).io).scan(CAM, null);
    expect(c.model).toHaveLength(40);
  });

  it('reads the login out of a saved address, decoded; none when the address has none', () => {
    expect(loginOfAddress(ADDRESS)).toEqual({ username: 'viewer', password: 'lihat123' });
    expect(loginOfAddress('rtsp://kamera%40surau:p%3Aw%25@10.168.1.20/x')).toEqual({ username: 'kamera@surau', password: 'p:w%' });
    expect(loginOfAddress('rtsp://viewer@10.168.1.20/x')).toEqual({ username: 'viewer', password: '' });
    expect(loginOfAddress('rtsp://10.168.1.20:554/main?a=b@c')).toBeNull();
  });
});

/* ---------------------------------------------------------------- VISCA: framing of the inquiries, parsing of the answers */

describe('VISCA inquiries and power', () => {
  it('parses the answers defensively', () => {
    expect(parseViscaPower(Buffer.from(POWER_ON))).toBe('on');
    expect(parseViscaPower(Buffer.from(POWER_STANDBY))).toBe('standby');
    expect(parseViscaPower(Buffer.from([0x90, 0x50, 0x04, 0xff]))).toBeNull(); // internal power circuit error
    expect(parseViscaPower(Buffer.from(SYNTAX_ERROR))).toBeNull();
    expect(parseViscaModel(Buffer.from(VERSION_OK))).toBe('VISCA 0001-0412');
    expect(parseViscaModel(Buffer.from([0x90, 0x50, 0xff]))).toBeNull();
    const head = (type: number, len: number): Buffer => Buffer.from([type >> 8, type & 0xff, len >> 8, len & 0xff, 0, 0, 0, 1]);
    const good = Buffer.concat([head(0x0111, 4), Buffer.from(POWER_ON)]);
    expect(hex(viscaReplyPayload(good) ?? Buffer.alloc(0))).toBe('90500200'.slice(0, 6) + 'ff');
    expect(viscaReplyPayload(Buffer.concat([head(0x0110, 4), Buffer.from(POWER_ON)]))).toBeNull(); // not a reply
    expect(viscaReplyPayload(Buffer.concat([head(0x0111, 9), Buffer.from(POWER_ON)]))).toBeNull(); // length does not match
    expect(viscaReplyPayload(Buffer.concat([head(0x0111, 4), Buffer.from([0x90, 0x50, 0x02, 0x00])]))).toBeNull(); // no FF end
    expect(viscaReplyPayload(Buffer.concat([head(0x0111, 3), Buffer.from([0x90, 0x41, 0xff])]))).toBeNull(); // an acknowledge belongs to a command
    expect(viscaReplyPayload(Buffer.concat([head(0x0111, 4), Buffer.from([0x10, 0x50, 0x02, 0xff])]))).toBeNull(); // no camera address bit
    expect(viscaReplyPayload(Buffer.alloc(5))).toBeNull();
    expect(viscaReplyPayload(Buffer.concat([head(0x0111, 40), Buffer.alloc(40, 0xff)]))).toBeNull(); // far too long
  });

  interface Fake {
    sock: UdpSocket;
    port: number;
    got: Buffer[];
    state: 'on' | 'standby';
    /** How the fake answers: `full` = acks commands and answers inquiries; `inquiry-garbage` = noise only; `silent`. */
    mode: 'full' | 'garbage' | 'silent' | 'noack';
    moves: boolean;
  }
  async function fake(mode: Fake['mode'] = 'full', state: Fake['state'] = 'standby'): Promise<Fake> {
    const sock = createSocket('udp4');
    const f: Fake = { sock, port: 0, got: [], state, mode, moves: false };
    sock.on('message', (m, r) => {
      f.got.push(Buffer.from(m));
      if (f.mode === 'silent') return;
      const type = m.readUInt16BE(0);
      const cmd = m.subarray(8);
      const reply = (body: number[]): void => {
        const head = Buffer.from([0x01, 0x11, 0x00, body.length, m[4] ?? 0, m[5] ?? 0, m[6] ?? 0, m[7] ?? 0]);
        sock.send(Buffer.concat([head, Buffer.from(body)]), r.port, r.address);
      };
      if (f.mode === 'garbage') return void sock.send(Buffer.from('not visca at all'), r.port, r.address);
      if (type === 0x0110) {
        if (hex(cmd) === hex(VISCA_VERSION_INQ)) return reply(VERSION_OK);
        if (hex(cmd) === hex(VISCA_POWER_INQ)) return reply(f.state === 'on' ? POWER_ON : POWER_STANDBY);
        return reply(SYNTAX_ERROR);
      }
      if (hex(cmd) === '8101040002ff') f.state = 'on';
      if (hex(cmd) === '8101040003ff') f.state = 'standby';
      if (f.mode !== 'noack') reply([0x90, 0x41, 0xff]);
    });
    await new Promise<void>((r) => sock.bind(0, '127.0.0.1', r));
    f.port = sock.address().port;
    closers.push(() => new Promise<void>((r) => sock.close(() => r())));
    return f;
  }
  const ctl = (port: number, waitMs = 200): CameraController => new CameraController({ ports: { osc: 1, visca: port }, waitMs, httpMs: 600, boxIps: [BOX], dial: () => '127.0.0.1' });

  it('an inquiry goes out with the inquiry header 0x0110 and gets the payload back', async () => {
    const f = await fake();
    const c = ctl(f.port);
    const v = await c.viscaInquire(CAM, VISCA_VERSION_INQ);
    expect(hex(v ?? Buffer.alloc(0))).toBe(hex(Buffer.from(VERSION_OK)));
    expect(hex(f.got[0] ?? Buffer.alloc(0))).toMatch(/^01100005[0-9a-f]{8}81090002ff$/);
    const p = await c.viscaInquire(CAM, VISCA_POWER_INQ);
    expect(parseViscaPower(p ?? Buffer.alloc(0))).toBe('standby');
    expect(hex(f.got[1] ?? Buffer.alloc(0))).toMatch(/^01100005[0-9a-f]{8}81090400ff$/);
  });

  it('silence and noise give null, a refused host sends nothing', async () => {
    const quiet = await fake('silent');
    expect(await ctl(quiet.port, 60).viscaInquire(CAM, VISCA_VERSION_INQ)).toBeNull();
    const noise = await fake('garbage');
    expect(await ctl(noise.port, 60).viscaInquire(CAM, VISCA_VERSION_INQ)).toBeNull();
    const none = await fake();
    await expect(ctl(none.port).viscaInquire('8.8.8.8', VISCA_VERSION_INQ)).rejects.toMatchObject({ code: 'bad_address' });
    await expect(ctl(none.port).viscaInquire(BOX, VISCA_VERSION_INQ)).rejects.toMatchObject({ code: 'bad_address' });
    expect(none.got).toEqual([]);
  });

  it('a reply from another port is ignored', async () => {
    const f = await fake('silent');
    const c = new CameraController({ ports: { osc: 1, visca: f.port + 1 }, waitMs: 60, boxIps: [BOX], dial: () => '127.0.0.1' });
    expect(await c.viscaInquire(CAM, VISCA_VERSION_INQ)).toBeNull();
  });

  it('power on and standby: CAM_Power with the command header 0x0100, confirmed only when CAM_PowerInq shows the wanted state', async () => {
    const f = await fake('full', 'standby');
    const c = ctl(f.port);
    const on = await c.send(CAM, 'visca', { action: 'power', on: true });
    expect(on).toEqual({ sent: true, confirmed: true });
    expect(hex(f.got[0] ?? Buffer.alloc(0))).toMatch(/^01000006[0-9a-f]{8}8101040002ff$/);
    expect(f.state).toBe('on');
    // the next datagram after the command is the read-only power inquiry
    expect(hex(f.got[1] ?? Buffer.alloc(0))).toMatch(/^01100005[0-9a-f]{8}81090400ff$/);
    const off = await c.send(CAM, 'visca', { action: 'power', on: false });
    expect(off).toEqual({ sent: true, confirmed: true });
    expect(hex(f.got.find((g) => g.readUInt16BE(0) === 0x0100 && g.subarray(8).toString('hex') === '8101040003ff') ?? Buffer.alloc(0))).toMatch(/^01000006[0-9a-f]{8}8101040003ff$/);
    expect(f.state).toBe('standby');
  });

  it('a power command the camera does not acknowledge is sent but not confirmed; one it acknowledges but does not follow is not confirmed either', async () => {
    const f = await fake('noack');
    const r = await ctl(f.port, 60).send(CAM, 'visca', { action: 'power', on: true });
    expect(r).toEqual({ sent: true, confirmed: false });
    const stuck = await fake('full', 'standby');
    stuck.sock.removeAllListeners('message');
    stuck.sock.on('message', (m, rinfo) => {
      const body = m.readUInt16BE(0) === 0x0110 ? POWER_STANDBY : [0x90, 0x41, 0xff]; // acks the command, stays in standby
      const head = Buffer.from([0x01, 0x11, 0x00, body.length, 0, 0, 0, 1]);
      stuck.sock.send(Buffer.concat([head, Buffer.from(body)]), rinfo.port, rinfo.address);
    });
    expect(await ctl(stuck.port, 60).send(CAM, 'visca', { action: 'power', on: true })).toEqual({ sent: true, confirmed: false });
  });

  it('power goes by VISCA whatever protocol was chosen for the rest (the route only lets it through when the scan saw the inquiry answered)', async () => {
    for (const protocol of ['http', 'osc', 'onvif'] as const) {
      const f = await fake();
      const c = ctl(f.port);
      const r = await c.send(CAM, protocol, { action: 'power', on: true });
      expect(r.sent, protocol).toBe(true);
      expect(f.got.some((g) => g.subarray(8).toString('hex') === '8101040002ff'), protocol).toBe(true);
    }
  });

  it('power is part of the fixed list of the request body and checked for shape', () => {
    expect(parseControlRequest({ action: 'power', on: true })).toEqual({ action: 'power', on: true });
    expect(parseControlRequest({ action: 'power', on: false, host: '8.8.8.8' })).toEqual({ action: 'power', on: false });
    for (const bad of [{ action: 'power' }, { action: 'power', on: 'yes' }, { action: 'power', on: 1 }]) expect(parseControlRequest(bad)).toBeNull();
  });
});

/* ---------------------------------------------------------------- ONVIF PTZ with recorded SOAP answers */

function soap(body: string): SoapAnswer {
  return { status: 200, text: `<?xml version="1.0"?><s:Envelope xmlns:s="http://www.w3.org/2003/05/soap-envelope"><s:Body>${body}</s:Body></s:Envelope>` };
}
interface Recorded {
  transport: OnvifTransport;
  posts: Array<{ ip: string; port: number; path: string; body: string }>;
}
/** The camera's recorded answers; `presets` and `home` are what it has, `fault` makes it refuse the login. */
function recorded(o: { presets?: string[]; home?: boolean; ptz?: boolean; fault?: boolean; noPtzProfile?: boolean; model?: string; ptzPort?: number; mediaPort?: number } = {}): Recorded {
  const posts: Recorded['posts'] = [];
  const presets = o.presets ?? ['p1', 'p2', 'p3', 'p4'];
  const transport: OnvifTransport = {
    probe: async () => [],
    post: async (ip, port, path, body) => {
      posts.push({ ip, port, path, body });
      if (o.fault) return { status: 401, text: '' };
      if (body.includes('<GetCapabilities')) {
        const ptz = o.ptz === false ? '' : `<tt:PTZ><tt:XAddr>http://${CAM}${o.ptzPort === undefined ? '' : `:${o.ptzPort}`}/onvif/ptz_service</tt:XAddr></tt:PTZ>`;
        return soap(`<tds:GetCapabilitiesResponse><tds:Capabilities><tt:Media><tt:XAddr>http://${CAM}${o.mediaPort === undefined ? '' : `:${o.mediaPort}`}/onvif/media_service</tt:XAddr></tt:Media>${ptz}</tds:Capabilities></tds:GetCapabilitiesResponse>`);
      }
      if (body.includes('<GetProfiles')) return soap(`<trt:GetProfilesResponse><trt:Profiles token="prof0"><tt:Name>sub</tt:Name></trt:Profiles><trt:Profiles token="prof1"><tt:Name>main</tt:Name>${o.noPtzProfile ? '' : '<tt:PTZConfiguration token="ptzc"/>'}</trt:Profiles></trt:GetProfilesResponse>`);
      if (body.includes('<GetNodes')) return soap(`<tptz:GetNodesResponse><tptz:PTZNode token="n1"><tt:HomeSupported>${o.home === false ? 'false' : 'true'}</tt:HomeSupported></tptz:PTZNode></tptz:GetNodesResponse>`);
      if (body.includes('<GetPresets')) return soap(`<tptz:GetPresetsResponse>${presets.map((t) => `<tptz:Preset token="${t}"><tt:Name>${t}</tt:Name></tptz:Preset>`).join('')}</tptz:GetPresetsResponse>`);
      if (body.includes('<GetDeviceInformation')) return soap(`<tds:GetDeviceInformationResponse><tds:Manufacturer>Maker</tds:Manufacturer><tds:Model>${o.model ?? 'Model X'}</tds:Model></tds:GetDeviceInformationResponse>`);
      if (body.includes('<GotoPreset') || body.includes('<GotoHomePosition')) return soap('<tptz:Done/>');
      return { status: 400, text: 'nope' };
    },
  };
  return { transport, posts };
}
const onvifClient = (r: Recorded): OnvifClient => new OnvifClient({ transport: r.transport, boxIps: [BOX], now: () => NOW.getTime() });

describe('ONVIF PTZ', () => {
  it('looks at the PTZ service read-only: addresses, the PTZ profile, HOME, three preset tokens at most, a cleaned model', async () => {
    const r = recorded({ model: 'Model\u0001 X' });
    const info = await onvifClient(r).ptzInfo(CAM, 'viewer', 'lihat123');
    expect(info).toEqual({ xaddr: `http://${CAM}/onvif/ptz_service`, profile: 'prof1', presets: ['p1', 'p2', 'p3'], home: true, model: 'Model X' });
    // only reads, only on the camera's own address
    expect(r.posts.map((p) => p.ip)).toEqual(Array(r.posts.length).fill(CAM));
    expect(r.posts.some((p) => p.body.includes('<Goto'))).toBe(false);
    expect(r.posts.map((p) => p.path).filter((x, i, a) => a.indexOf(x) === i)).toEqual(['/onvif/device_service', '/onvif/media_service', '/onvif/ptz_service']);
  });

  it('is null for a camera without PTZ, without a PTZ profile, or with neither presets nor HOME', async () => {
    expect(await onvifClient(recorded({ ptz: false })).ptzInfo(CAM, '', '')).toBeNull();
    expect(await onvifClient(recorded({ noPtzProfile: true })).ptzInfo(CAM, '', '')).toBeNull();
    expect(await onvifClient(recorded({ presets: [], home: false })).ptzInfo(CAM, '', '')).toBeNull();
  });

  it('a refused login is an error code, never a result; a preset token with markup is dropped', async () => {
    await expect(onvifClient(recorded({ fault: true })).ptzInfo(CAM, 'viewer', 'wrong')).rejects.toMatchObject({ code: 'login' });
    const odd = await onvifClient(recorded({ presets: ['ok1', '&lt;x&gt;', 'a b'] })).ptzInfo(CAM, '', '');
    expect(odd?.presets).toEqual(['ok1']);
  });

  it('a host that is not a private camera address is refused before any request', async () => {
    const r = recorded();
    await expect(onvifClient(r).ptzInfo('8.8.8.8', '', '')).rejects.toMatchObject({ code: 'bad_address' });
    await expect(onvifClient(r).ptzInfo(BOX, '', '')).rejects.toMatchObject({ code: 'bad_address' });
    expect(r.posts).toEqual([]);
  });

  it('preset n = GotoPreset with the n-th token; reset = GotoHomePosition; the login rides in the WS-UsernameToken, never in plain', async () => {
    const r = recorded();
    const c = new CameraController({ boxIps: [BOX], onvif: onvifClient(r) });
    const login = { username: 'viewer', password: 'lihat123' };
    expect(await c.send(CAM, 'onvif', { action: 'preset', preset: 2 }, { login })).toEqual({ sent: true, confirmed: true });
    const go = r.posts.filter((p) => p.body.includes('<GotoPreset'));
    expect(go).toHaveLength(1);
    expect(go[0]?.body).toContain('<ProfileToken>prof1</ProfileToken><PresetToken>p2</PresetToken>');
    expect(go[0]?.path).toBe('/onvif/ptz_service');
    expect(go[0]?.body).toContain('<wsse:Username>viewer</wsse:Username>');
    expect(go[0]?.body).toContain('PasswordDigest');
    expect(go[0]?.body).not.toContain('lihat123');
    r.posts.length = 0;
    expect(await c.send(CAM, 'onvif', { action: 'resetPosition' }, { login })).toEqual({ sent: true, confirmed: true });
    expect(r.posts.filter((p) => p.body.includes('<GotoHomePosition'))).toHaveLength(1);
  });

  it('a camera without that preset, without HOME, or that cannot be asked, is answered not sent (no exception)', async () => {
    const few = new CameraController({ boxIps: [BOX], onvif: onvifClient(recorded({ presets: ['p1'] })) });
    expect(await few.send(CAM, 'onvif', { action: 'preset', preset: 3 })).toEqual({ sent: false, confirmed: false });
    const noHome = new CameraController({ boxIps: [BOX], onvif: onvifClient(recorded({ home: false })) });
    expect(await noHome.send(CAM, 'onvif', { action: 'resetPosition' })).toEqual({ sent: false, confirmed: false });
    const locked = new CameraController({ boxIps: [BOX], onvif: onvifClient(recorded({ fault: true })) });
    expect(await locked.send(CAM, 'onvif', { action: 'preset', preset: 1 })).toEqual({ sent: false, confirmed: false });
  });

  it('tracking and exposure have no ONVIF command: not_supported and nothing sent (power goes by VISCA)', async () => {
    const r = recorded();
    const c = new CameraController({ boxIps: [BOX], onvif: onvifClient(r) });
    for (const a of [{ action: 'aiTracking', on: true }, { action: 'exposure', ev: 1 }] as const) {
      await expect(c.send(CAM, 'onvif', a), a.action).rejects.toMatchObject({ code: 'not_supported' });
    }
    expect(r.posts).toEqual([]);
  });

  it('the one-tap profile over ONVIF sends the preset step only', async () => {
    const r = recorded();
    const c = new CameraController({ boxIps: [BOX], onvif: onvifClient(r), settleMs: 0 });
    const res = await c.applyProfile(CAM, 'onvif', { preset: 3, focus: 'single', tracking: 'human', exposureEv: 1 });
    expect(res).toEqual({ sent: true, confirmed: true, steps: [{ step: 'preset', sent: true, confirmed: true }] });
    expect(r.posts.filter((p) => p.body.includes('<GotoPreset'))[0]?.body).toContain('<PresetToken>p3</PresetToken>');
  });
});

describe('refuseUnsupported', () => {
  const cap = (actions: CameraControlCapability['actions']): CameraControlCapability => ({ protocol: 'onvif', found: ['onvif'], actions, presets: 1, power: null, model: null, checkedAt: NOW.toISOString(), reachable: true, loginFailed: false });
  it('refuses what the scan did not find; a never-scanned camera keeps its old actions except power', () => {
    expect(() => refuseUnsupported(cap(['preset']), { action: 'resetPosition' })).toThrow();
    expect(() => refuseUnsupported(cap(['preset']), { action: 'preset', preset: 1 })).not.toThrow();
    expect(() => refuseUnsupported(cap(['preset']), { action: 'applyProfile' })).not.toThrow();
    expect(() => refuseUnsupported(null, { action: 'resetPosition' })).not.toThrow();
    expect(() => refuseUnsupported(null, { action: 'power', on: true })).toThrow();
  });
});

/* ---------------------------------------------------------------- the routes */

const PERMIT = { kind: 'user', userId: 'u1', deviceId: 'd1', roles: ['live'], sessionId: 's1', ops: false };
function permit(app: FastifyInstance): void {
  app.addHook('onRequest', async (request) => {
    (request as { auth: unknown }).auth = PERMIT;
    (request as { tenant: unknown }).tenant = { surauId: LOCAL_SURAU_ID };
  });
}
async function cameraApp(o: { script: Parameters<typeof io>[0]; live?: boolean; liveRef?: { on: boolean }; camera?: boolean; control?: CameraController; probeMs?: number; wake?: { pollMs?: number; maxMs?: number; settleMs?: number } }) {
  const h = await startLiveHarness();
  harnesses.push(h);
  const store = new CameraStore(h.dataDir, { boxIps: [BOX] });
  if (o.camera !== false) store.save({ url: ADDRESS });
  const scripted = io(o.script);
  scripted.io.assertHost = (host) => new CameraController({ boxIps: [BOX] }).assertHost(host);
  const app = Fastify();
  apps.push(app);
  permit(app);
  const handle = registerCameraRoutes(app, {
    db: h.app.surau.db,
    store,
    tester: null,
    sessions: { current: () => ((o.liveRef?.on ?? o.live) ? ({ id: 'x', deviceId: 'd9', source: 'android' } as never) : null) },
    limiters: createLimiters(),
    boxIps: [BOX],
    detector: detector(scripted.io, o.probeMs ?? 200),
    ...(o.wake !== undefined ? { wake: o.wake } : {}),
    ...(o.control !== undefined ? { control: o.control } : {}),
  });
  await app.ready();
  return { app, h, store, handle, scripted };
}
const scanCamera = (m: { app: FastifyInstance }) => m.app.inject({ method: 'POST', url: '/api/live/camera/control/scan' });
const putControl = (m: { app: FastifyInstance }, payload: object) => m.app.inject({ method: 'PUT', url: '/api/live/camera/control', payload });
const postControl = (m: { app: FastifyInstance }, payload: object) => m.app.inject({ method: 'POST', url: '/api/live/camera/control', payload });

describe('POST /api/live/camera/control/scan', () => {
  it('scans the saved camera, keeps the result with it, answers { capability } and audits protocol, found and actions only', async () => {
    const m = await cameraApp({ script: { version: VERSION_OK, power: POWER_ON } });
    const r = await scanCamera(m);
    expect(r.statusCode).toBe(200);
    expect(r.headers['cache-control']).toBe('no-store');
    const body = r.json() as { capability: CameraControlCapability };
    expect(body.capability).toMatchObject({ protocol: 'visca', found: ['visca'], actions: ['preset', 'reset', 'tracking', 'power'], presets: 3, power: 'on', model: 'VISCA 0001-0412', checkedAt: NOW.toISOString() });
    expect(m.store.getMasked().control).toMatchObject({ enabled: false, protocol: 'visca', capability: body.capability });
    // the saved camera's host and its login only; the host is the saved one
    expect(m.scripted.asked).toContain(`state:${CAM}`);
    expect(m.scripted.logins).toEqual([{ username: 'viewer', password: 'lihat123' }]);
    const log = changeLogText(m.h.app);
    expect(log).toContain('control-scan');
    expect(log).not.toContain('lihat123');
    expect(log).not.toContain(CAM);
    expect(r.body).not.toContain('lihat123');
  });

  it('nothing answers: the capability says so, control is off, and it cannot be switched on (409 control_unsupported)', async () => {
    const m = await cameraApp({ script: {} });
    const r = await scanCamera(m);
    expect(r.statusCode).toBe(200);
    expect((r.json() as { capability: CameraControlCapability }).capability).toMatchObject({ protocol: null, found: [], actions: [], presets: 0 });
    const on = await putControl(m, { enabled: true });
    expect(on.statusCode).toBe(409);
    expect(on.json()).toMatchObject({ code: 'control_unsupported' });
    expect(m.store.getMasked().control.enabled).toBe(false);
  });

  it('a scan that finds nothing switches control off when it was on', async () => {
    const m = await cameraApp({ script: { version: VERSION_OK } });
    await scanCamera(m);
    expect((await putControl(m, { enabled: true })).statusCode).toBe(200);
    m.scripted.io.visca = () => Promise.resolve(null);
    const r = await scanCamera(m);
    // nothing answers now, but an earlier scan found the camera: that result stays, control stays on, and the scan says it did not answer
    expect(r.json()).toMatchObject({ enabled: true, capability: { protocol: 'visca', reachable: false } });
    expect(m.store.getMasked().control).toMatchObject({ enabled: true, protocol: 'visca', capability: { protocol: 'visca', reachable: false } });
  });

  it('a camera that never answered: the first scan finds nothing, so protocol is null, control is off and the answer says so', async () => {
    const m = await cameraApp({ script: {} });
    const r = await scanCamera(m);
    expect(r.json()).toMatchObject({ enabled: false, capability: { protocol: null, reachable: true } });
    expect(m.store.getMasked().control.enabled).toBe(false);
  });

  it('an asleep camera keeps its power action, presets and model: a later scan that finds nothing only sets checkedAt and reachable false', async () => {
    const m = await cameraApp({ script: { state: true, osc: true, version: VERSION_OK, power: POWER_ON, ptz: PTZ } });
    const first = (await scanCamera(m)).json();
    expect(first.capability.actions).toContain('power');
    m.scripted.io.state = () => Promise.resolve(false);
    m.scripted.io.oscOpen = () => Promise.resolve(false);
    m.scripted.io.visca = () => Promise.resolve(null);
    m.scripted.io.onvif = () => Promise.resolve(null);
    const later = (await scanCamera(m)).json();
    expect(later.capability).toMatchObject({ protocol: first.capability.protocol, actions: first.capability.actions, presets: first.capability.presets, model: first.capability.model, power: 'on', reachable: false });
    expect(later.enabled).toBe(false);
  });

  it('a scan while the stored power is standby never downgrades: a poorer answer keeps the stored result, an awake camera is read in full', async () => {
    const m = await cameraApp({ script: { state: true, osc: true, version: VERSION_OK, power: POWER_STANDBY } });
    const first = (await scanCamera(m)).json();
    expect(first.capability).toMatchObject({ protocol: 'http', power: 'standby' });
    // the camera sleeps: only VISCA answers, which alone would choose a poorer protocol
    m.scripted.io.state = () => Promise.resolve(false);
    m.scripted.io.oscOpen = () => Promise.resolve(false);
    const asleep = (await scanCamera(m)).json();
    expect(asleep.capability).toMatchObject({ protocol: 'http', actions: first.capability.actions, power: 'standby', reachable: true });
    expect(m.store.getMasked().control.protocol).toBe('http');
    // it wakes: a full answer replaces the stored one
    m.scripted.io.state = () => Promise.resolve(true);
    m.scripted.io.visca = (_h, q) => Promise.resolve(Buffer.from(hex(q) === hex(VISCA_VERSION_INQ) ? VERSION_OK : POWER_ON));
    expect((await scanCamera(m)).json().capability).toMatchObject({ protocol: 'http', power: 'on' });
  });

  it('404 no_camera when none is saved; 409 live_running during a live, and nothing is asked then', async () => {
    const none = await cameraApp({ script: { state: true }, camera: false });
    const r = await scanCamera(none);
    expect(r.statusCode).toBe(404);
    expect(r.json()).toMatchObject({ code: 'no_camera' });
    const live = await cameraApp({ script: { state: true }, live: true });
    const l = await scanCamera(live);
    expect(l.statusCode).toBe(409);
    expect(l.json()).toMatchObject({ code: 'live_running' });
    expect(live.scripted.asked).toEqual([]);
  });

  it('is limited like the other control calls (10 a minute per device)', async () => {
    const m = await cameraApp({ script: {} });
    const codes: number[] = [];
    for (let i = 0; i < 11; i++) codes.push((await scanCamera(m)).statusCode);
    expect(codes).toEqual([...Array(10).fill(200), 429]);
  });
});

describe('PUT /api/live/camera/control after the scan', () => {
  it('the protocol of the body is not read: it stays the one the scan chose; wakeOnLive is kept; nothing to change is 400', async () => {
    const m = await cameraApp({ script: { version: VERSION_OK, power: POWER_STANDBY } });
    await scanCamera(m);
    const r = await putControl(m, { enabled: true, protocol: 'osc', wakeOnLive: true });
    expect(r.statusCode).toBe(200);
    expect(r.json().control).toMatchObject({ enabled: true, protocol: 'visca', wakeOnLive: true });
    expect((await putControl(m, { wakeOnLive: 'yes' })).statusCode).toBe(400);
    // an older app that sends only its protocol changes nothing: 200 and the setting as it is
    const noop = await putControl(m, { protocol: 'osc' });
    expect(noop.statusCode).toBe(200);
    expect(noop.json().control).toMatchObject({ enabled: true, protocol: 'visca', wakeOnLive: true });
    expect((await putControl(m, {})).statusCode).toBe(400);
    expect((await putControl(m, { wakeOnLive: false })).json().control.wakeOnLive).toBe(false);
  });

  it('never scanned: 409 control_unsupported; no camera saved: 404', async () => {
    const m = await cameraApp({ script: {} });
    const r = await putControl(m, { enabled: true });
    expect(r.statusCode).toBe(409);
    expect(r.json()).toMatchObject({ code: 'control_unsupported' });
    const none = await cameraApp({ script: {}, camera: false });
    expect((await putControl(none, { enabled: true })).statusCode).toBe(404);
  });
});

describe('POST /api/live/camera/control with power', () => {
  async function power(o: { script: Parameters<typeof io>[0]; mode?: 'full' | 'noack' }) {
    const sock = createSocket('udp4');
    const got: Buffer[] = [];
    let state: 'on' | 'standby' = 'standby';
    sock.on('message', (m, r) => {
      got.push(Buffer.from(m));
      const cmd = m.subarray(8).toString('hex');
      const body = m.readUInt16BE(0) === 0x0110 ? (state === 'on' ? POWER_ON : POWER_STANDBY) : [0x90, 0x41, 0xff];
      if (cmd === '8101040002ff') state = 'on';
      if (cmd === '8101040003ff') state = 'standby';
      sock.send(Buffer.concat([Buffer.from([0x01, 0x11, 0x00, body.length, m[4] ?? 0, m[5] ?? 0, m[6] ?? 0, m[7] ?? 0]), Buffer.from(body)]), r.port, r.address);
    });
    await new Promise<void>((r) => sock.bind(0, '127.0.0.1', r));
    closers.push(() => new Promise<void>((r) => sock.close(() => r())));
    const port = sock.address().port;
    const control = new CameraController({ ports: { osc: 1, visca: port }, waitMs: 200, httpMs: 600, boxIps: [BOX], dial: () => '127.0.0.1' });
    const m = await cameraApp({ script: o.script, control });
    return { m, got, state: () => state };
  }

  it('visca: a power action goes out as CAM_Power and is audited; the capability decides, so a camera without power refuses it', async () => {
    const p = await power({ script: { version: VERSION_OK, power: POWER_STANDBY } });
    await scanCamera(p.m);
    await putControl(p.m, { enabled: true });
    const r = await postControl(p.m, { action: 'power', on: true });
    expect(r.statusCode).toBe(200);
    expect(r.json()).toEqual({ sent: true, confirmed: true });
    expect(p.state()).toBe('on');
    expect(p.got.some((g) => g.subarray(8).toString('hex') === '8101040002ff')).toBe(true);
    const log = changeLogText(p.m.h.app);
    expect(log).toContain('power');
    expect(log).not.toContain('lihat123');
    // a camera that answered the version but refused the power inquiry has no power in its capability
    const q = await power({ script: { version: VERSION_OK, power: SYNTAX_ERROR } });
    await scanCamera(q.m);
    await putControl(q.m, { enabled: true });
    const refused = await postControl(q.m, { action: 'power', on: true });
    expect(refused.statusCode).toBe(400);
    expect(refused.json()).toMatchObject({ code: 'not_supported' });
    expect(q.got.filter((g) => g.readUInt16BE(0) === 0x0100)).toEqual([]);
  });

  it('http: power is not supported when the camera never answered the power inquiry, whatever the body says', async () => {
    const m = await cameraApp({ script: { state: true, osc: true } });
    await scanCamera(m);
    await putControl(m, { enabled: true });
    const r = await postControl(m, { action: 'power', on: false });
    expect(r.statusCode).toBe(400);
    expect(r.json()).toMatchObject({ code: 'not_supported' });
  });

  it('an action the scan did not find is refused before anything is sent (onvif without HOME cannot reset)', async () => {
    const r = recorded({ home: false });
    const control = new CameraController({ boxIps: [BOX], onvif: onvifClient(r) });
    const m = await cameraApp({ script: { ptz: { ...PTZ, home: false } }, control });
    await scanCamera(m);
    await putControl(m, { enabled: true });
    const res = await postControl(m, { action: 'resetPosition' });
    expect(res.statusCode).toBe(400);
    expect(res.json()).toMatchObject({ code: 'not_supported' });
    expect(r.posts).toEqual([]);
    const ok = await postControl(m, { action: 'preset', preset: 1 });
    expect(ok.statusCode).toBe(200);
    expect(ok.json()).toEqual({ sent: true, confirmed: true });
    // the saved login reached the ONVIF call
    expect(r.posts.every((p) => p.body.includes('<wsse:Username>viewer</wsse:Username>'))).toBe(true);
  });
});

describe('wake before a live', () => {
  it('wakeOnLive sends power on first (best effort); off by default; the profile follows when both are on', async () => {
    const sock = createSocket('udp4');
    const got: string[] = [];
    sock.on('message', (m, r) => {
      const cmd = m.subarray(8).toString('hex');
      got.push(`${m.readUInt16BE(0).toString(16)}:${cmd}`);
      const body = m.readUInt16BE(0) === 0x0110 ? POWER_ON : [0x90, 0x41, 0xff];
      sock.send(Buffer.concat([Buffer.from([0x01, 0x11, 0x00, body.length, m[4] ?? 0, m[5] ?? 0, m[6] ?? 0, m[7] ?? 0]), Buffer.from(body)]), r.port, r.address);
    });
    await new Promise<void>((r) => sock.bind(0, '127.0.0.1', r));
    closers.push(() => new Promise<void>((r) => sock.close(() => r())));
    const control = new CameraController({ ports: { osc: 1, visca: sock.address().port }, waitMs: 200, httpMs: 600, settleMs: 0, boxIps: [BOX], dial: () => '127.0.0.1' });
    const m = await cameraApp({ script: { version: VERSION_OK, power: POWER_STANDBY }, control });
    await scanCamera(m);
    await putControl(m, { enabled: true });
    await m.handle.applyOnLive();
    expect(got).toEqual([]); // both switches off: nothing is sent
    await putControl(m, { wakeOnLive: true });
    await m.handle.applyOnLive();
    expect(got[0]).toBe('100:8101040002ff');
    expect(got.some((g) => g.startsWith('100:8101063f') || g.includes('8101043f02'))).toBe(false); // no profile: applyOnLive is off
    expect(changeLogText(m.h.app)).toContain('live-start');
    got.length = 0;
    await putControl(m, { applyOnLive: true });
    await m.handle.applyOnLive();
    expect(got[0]).toBe('100:8101040002ff');
    expect(got.some((g) => g.includes('8101043f02'))).toBe(true);
  });
});

async function sourcesApp(o: { script: Parameters<typeof io>[0]; live?: boolean; inUse?: boolean; control?: CameraController }) {
  const h = await startLiveHarness();
  harnesses.push(h);
  const store = new SourceStore(h.dataDir, { boxIps: [BOX] });
  const ingest = { ingestOf: () => null, stateOf: async () => 'unknown' as const, reconcile: async () => undefined, rotated: async () => undefined, removed: async () => undefined, wrongKeyWarning: () => false };
  const scripted = io(o.script);
  scripted.io.assertHost = (host) => new CameraController({ boxIps: [BOX] }).assertHost(host);
  const app = Fastify();
  apps.push(app);
  permit(app);
  registerSourceRoutes(app, {
    db: h.app.surau.db,
    store,
    ingest,
    tester: null,
    sourceTester: null,
    inUse: () => o.inUse === true,
    sessions: { current: () => (o.live ? ({ id: 'x', deviceId: 'd9', source: 'android' } as never) : null) },
    limiters: createLimiters(),
    boxIps: [BOX],
    detector: detector(scripted.io),
    ...(o.control !== undefined ? { control: o.control } : {}),
  });
  await app.ready();
  const rtsp = store.create({ name: 'Kamera dewan', kind: 'ipCamera', type: 'rtsp', url: `rtsp://${CAM}:554/main`, username: 'viewer', password: 'lihat123' } as never);
  const push = store.create({ name: 'Laptop imam', kind: 'laptop', type: 'rtmp' } as never);
  return { app, h, store, scripted, rtsp, push };
}
const call = (m: { app: FastifyInstance }, method: 'POST' | 'PUT', url: string, payload?: object) => m.app.inject({ method, url, ...(payload !== undefined ? { payload } : {}) });

describe('the sources routes', () => {

  it('scans one saved rtsp source: the result is kept with that source, the audit names the source id and the result words only', async () => {
    const m = await sourcesApp({ script: { ptz: PTZ } });
    const r = await call(m, 'POST', `/api/live/sources/${m.rtsp.id}/control/scan`);
    expect(r.statusCode).toBe(200);
    expect((r.json() as { capability: CameraControlCapability }).capability).toMatchObject({ protocol: 'onvif', found: ['onvif'], actions: ['preset', 'reset'], presets: 3 });
    expect(m.scripted.logins).toEqual([{ username: 'viewer', password: 'lihat123' }]);
    const list = (await m.app.inject({ method: 'GET', url: '/api/live/sources' })).json() as { sources: Array<{ id: string; control: { protocol: string; capability: { protocol: string } } | null }> };
    expect(list.sources.find((s) => s.id === m.rtsp.id)?.control).toMatchObject({ protocol: 'onvif', capability: { protocol: 'onvif' } });
    const log = changeLogText(m.h.app);
    expect(log).toContain('control-scan');
    expect(log).not.toContain('lihat123');
    expect(r.body).not.toContain('lihat123');
  });

  it('nothing answered: control cannot be switched on (409 control_unsupported); a bad body is 400', async () => {
    const m = await sourcesApp({ script: {} });
    await call(m, 'POST', `/api/live/sources/${m.rtsp.id}/control/scan`);
    const on = await call(m, 'PUT', `/api/live/sources/${m.rtsp.id}/control`, { enabled: true });
    expect(on.statusCode).toBe(409);
    expect(on.json()).toMatchObject({ code: 'control_unsupported' });
    expect((await call(m, 'PUT', `/api/live/sources/${m.rtsp.id}/control`, { enabled: 'yes' })).statusCode).toBe(400);
  });

  it('after a good scan it switches on with the scanned protocol, wakeOnLive is kept, and a control action is checked against the scan', async () => {
    const m = await sourcesApp({ script: { ptz: { ...PTZ, home: false } } });
    await call(m, 'POST', `/api/live/sources/${m.rtsp.id}/control/scan`);
    const on = await call(m, 'PUT', `/api/live/sources/${m.rtsp.id}/control`, { enabled: true, protocol: 'visca', wakeOnLive: true });
    expect(on.statusCode).toBe(200);
    expect(on.json().control).toMatchObject({ enabled: true, protocol: 'onvif', wakeOnLive: true });
    const refused = await call(m, 'POST', `/api/live/sources/${m.rtsp.id}/control`, { action: 'resetPosition' });
    expect(refused.statusCode).toBe(400);
    expect(refused.json()).toMatchObject({ code: 'not_supported' });
    const power = await call(m, 'POST', `/api/live/sources/${m.rtsp.id}/control`, { action: 'power', on: true });
    expect(power.statusCode).toBe(400);
  });

  it('404 source_not_found, 409 not_rtsp for a push source, 409 live_running during a live', async () => {
    const m = await sourcesApp({ script: { state: true } });
    expect((await call(m, 'POST', '/api/live/sources/s0000000x/control/scan')).json()).toMatchObject({ code: 'source_not_found' });
    expect((await call(m, 'POST', `/api/live/sources/${m.push.id}/control/scan`)).json()).toMatchObject({ code: 'not_rtsp' });
    const live = await sourcesApp({ script: { state: true }, live: true });
    const l = await call(live, 'POST', `/api/live/sources/${live.rtsp.id}/control/scan`);
    expect(l.statusCode).toBe(409);
    expect(l.json()).toMatchObject({ code: 'live_running' });
    expect(live.scripted.asked).toEqual([]);
  });
});

describe('roles on a real box app', () => {
  it('the scan routes need live:settings: the live role has it; Media is refused at the door', async () => {
    const h = await startLiveHarness();
    harnesses.push(h);
    const live = await loginAs(h.app, 'live');
    const media = await loginAs(h.app, 'media');
    for (const url of ['/api/live/camera/control/scan', '/api/live/sources/external/control/scan']) {
      const denied = await h.app.inject({ method: 'POST', url, headers: media.headers, remoteAddress: '10.168.1.41' });
      expect(denied.statusCode, `media ${url}`).toBe(403);
      const r = await h.app.inject({ method: 'POST', url, headers: live.headers, remoteAddress: '10.168.1.41' });
      expect([401, 403], `live ${url} ${r.body}`).not.toContain(r.statusCode);
      expect(r.statusCode).toBe(404);
    }
  });
});

/* ---------------------------------------------------------------- build 2 gate fixes */

interface Visca {
  port: number;
  events: string[];
  state: () => 'on' | 'standby';
}
/** A VISCA camera on a local UDP port. `wakeAfter`: after the power-on command it still says standby to that many inquiries. `wrongSeq`: every reply carries another sequence number. */
async function viscaServer(o: { state?: 'on' | 'standby'; wakeAfter?: number; wrongSeq?: boolean } = {}): Promise<Visca> {
  const sock = createSocket('udp4');
  let state: 'on' | 'standby' = o.state ?? 'standby';
  let waking = -1;
  const events: string[] = [];
  sock.on('message', (m, r) => {
    const cmd = m.subarray(8).toString('hex');
    const reply = (body: number[]): void => {
      const seq = o.wrongSeq === true ? (m.readUInt32BE(4) + 1) >>> 0 : m.readUInt32BE(4);
      const head = Buffer.alloc(8);
      head.writeUInt16BE(0x0111, 0);
      head.writeUInt16BE(body.length, 2);
      head.writeUInt32BE(seq, 4);
      sock.send(Buffer.concat([head, Buffer.from(body)]), r.port, r.address);
    };
    if (m.readUInt16BE(0) === 0x0110) {
      if (cmd === hex(VISCA_VERSION_INQ)) return reply(VERSION_OK);
      if (waking > 0) {
        waking -= 1;
        events.push('inq:standby');
        return reply(POWER_STANDBY);
      }
      if (waking === 0) state = 'on';
      events.push(`inq:${state}`);
      return reply(state === 'on' ? POWER_ON : POWER_STANDBY);
    }
    events.push(`cmd:${cmd}`);
    if (cmd === '8101040002ff') {
      if ((o.wakeAfter ?? 0) > 0) waking = o.wakeAfter ?? 0;
      else state = 'on';
    }
    if (cmd === '8101040003ff') state = 'standby';
    reply([0x90, 0x41, 0xff]);
  });
  await new Promise<void>((r) => sock.bind(0, '127.0.0.1', r));
  closers.push(() => new Promise<void>((r) => sock.close(() => r())));
  return { port: sock.address().port, events, state: () => state };
}
const viscaCtl = (port: number): CameraController => new CameraController({ ports: { osc: 1, visca: port }, waitMs: 200, httpMs: 600, settleMs: 0, boxIps: [BOX], dial: () => '127.0.0.1' });
const powerCmds = (v: Visca): string[] => v.events.filter((e) => e.startsWith('cmd:81010400'));
const sleepMs = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

describe('standby is refused during a live (F1)', () => {
  it('the single camera: power off is 409 live_running and nothing is sent; power on is always allowed', async () => {
    const v = await viscaServer({ state: 'on' });
    const live = { on: false };
    const m = await cameraApp({ script: { version: VERSION_OK, power: POWER_ON }, control: viscaCtl(v.port), liveRef: live });
    await scanCamera(m);
    await putControl(m, { enabled: true });
    live.on = true;
    const off = await postControl(m, { action: 'power', on: false });
    expect(off.statusCode).toBe(409);
    expect(off.json()).toMatchObject({ code: 'live_running', errors: ['Kamera tidak boleh direhatkan semasa siaran berjalan.'] });
    expect(powerCmds(v)).toEqual([]);
    expect((await postControl(m, { action: 'power', on: true })).statusCode).toBe(200);
    expect(powerCmds(v)).toEqual(['cmd:8101040002ff']);
    live.on = false;
    expect((await postControl(m, { action: 'power', on: false })).statusCode).toBe(200);
    expect(v.state()).toBe('standby');
  });

  it('a source: power off is 409 live_running while a live uses that source; power on is allowed; a source not in the live may rest', async () => {
    const v = await viscaServer({ state: 'on' });
    const busy = await sourcesApp({ script: { version: VERSION_OK, power: POWER_ON }, inUse: true, control: viscaCtl(v.port) });
    await call(busy, 'POST', `/api/live/sources/${busy.rtsp.id}/control/scan`);
    await call(busy, 'PUT', `/api/live/sources/${busy.rtsp.id}/control`, { enabled: true });
    const off = await call(busy, 'POST', `/api/live/sources/${busy.rtsp.id}/control`, { action: 'power', on: false });
    expect(off.statusCode).toBe(409);
    expect(off.json()).toMatchObject({ code: 'live_running' });
    expect(powerCmds(v)).toEqual([]);
    expect((await call(busy, 'POST', `/api/live/sources/${busy.rtsp.id}/control`, { action: 'power', on: true })).statusCode).toBe(200);
    const w = await viscaServer({ state: 'on' });
    const free = await sourcesApp({ script: { version: VERSION_OK, power: POWER_ON }, control: viscaCtl(w.port) });
    await call(free, 'POST', `/api/live/sources/${free.rtsp.id}/control/scan`);
    await call(free, 'PUT', `/api/live/sources/${free.rtsp.id}/control`, { enabled: true });
    expect((await call(free, 'POST', `/api/live/sources/${free.rtsp.id}/control`, { action: 'power', on: false })).statusCode).toBe(200);
    expect(powerCmds(w)).toEqual(['cmd:8101040003ff']);
  });
});

describe('a scan is made safe (F3)', () => {
  const slowState = (m: Awaited<ReturnType<typeof cameraApp>>, ms: number, then?: () => void): void => {
    m.scripted.io.state = async () => {
      await sleepMs(ms);
      then?.();
      return true;
    };
  };
  it('one scan at a time on a camera: the second asks get 409 scan_running while the first runs, and a later one is fine', async () => {
    const m = await cameraApp({ script: {}, probeMs: 1000 });
    slowState(m, 150);
    const [a, b] = await Promise.all([scanCamera(m), scanCamera(m)]);
    expect([a.statusCode, b.statusCode].sort()).toEqual([200, 409]);
    const refused = a.statusCode === 409 ? a : b;
    expect(refused.json()).toMatchObject({ code: 'scan_running' });
    expect((await scanCamera(m)).statusCode).toBe(200);
  });

  it('the camera address changed during the scan: the result is dropped with 409 camera_changed and nothing is kept', async () => {
    const m = await cameraApp({ script: {}, probeMs: 1000 });
    slowState(m, 50, () => void m.store.save({ url: 'rtsp://10.168.1.21:554/main' }));
    const r = await scanCamera(m);
    expect(r.statusCode).toBe(409);
    expect(r.json()).toMatchObject({ code: 'camera_changed' });
    expect(m.store.getMasked().control.capability).toBeNull();
  });

  it('a live that started during the scan: 409 live_running and nothing is kept', async () => {
    const live = { on: false };
    const m = await cameraApp({ script: {}, probeMs: 1000, liveRef: live });
    slowState(m, 50, () => {
      live.on = true;
    });
    const r = await scanCamera(m);
    expect(r.statusCode).toBe(409);
    expect(r.json()).toMatchObject({ code: 'live_running' });
    expect(m.store.getMasked().control.capability).toBeNull();
  });

  it('the same for a saved source: scan_running, camera_changed, live_running', async () => {
    const m = await sourcesApp({ script: {} });
    const url = `/api/live/sources/${m.rtsp.id}/control/scan`;
    m.scripted.io.state = async () => {
      await sleepMs(150);
      return true;
    };
    const [a, b] = await Promise.all([call(m, 'POST', url), call(m, 'POST', url)]);
    expect([a.statusCode, b.statusCode].sort()).toEqual([200, 409]);
    expect((a.statusCode === 409 ? a : b).json()).toMatchObject({ code: 'scan_running' });
    m.scripted.io.state = async () => {
      await sleepMs(30);
      m.store.update(m.rtsp.id, { url: 'rtsp://10.168.1.22:554/main', username: 'viewer', password: 'lihat123' });
      return true;
    };
    const changed = await call(m, 'POST', url);
    expect(changed.statusCode).toBe(409);
    expect(changed.json()).toMatchObject({ code: 'camera_changed' });
  });
});

describe('older apps (F4)', () => {
  it('a body with only a protocol is a 200 no-op that returns the setting as it is', async () => {
    const m = await cameraApp({ script: { version: VERSION_OK, power: POWER_ON } });
    const before = m.store.getMasked().control;
    const r = await putControl(m, { protocol: 'osc' });
    expect(r.statusCode).toBe(200);
    expect(r.json().control).toEqual(before);
    expect(m.scripted.asked.filter((a) => a.startsWith('visca'))).toEqual([]);
  });

  it('switching control on with no scan yet runs the scan first and then decides: a camera the scan finds is never 409', async () => {
    const m = await cameraApp({ script: { version: VERSION_OK, power: POWER_ON } });
    const r = await putControl(m, { enabled: true, protocol: 'http' });
    expect(r.statusCode).toBe(200);
    expect(r.json().control).toMatchObject({ enabled: true, protocol: 'visca', capability: { protocol: 'visca' } });
    expect(changeLogText(m.h.app)).toContain('control-scan');
    // a camera the scan does not find is still refused
    const none = await cameraApp({ script: {} });
    const refused = await putControl(none, { enabled: true });
    expect(refused.statusCode).toBe(409);
    expect(refused.json()).toMatchObject({ code: 'control_unsupported' });
    // not during a live
    const busy = await cameraApp({ script: { version: VERSION_OK }, live: true });
    const blocked = await putControl(busy, { enabled: true });
    expect(blocked.statusCode).toBe(409);
    expect(blocked.json()).toMatchObject({ code: 'live_running' });
    expect(busy.scripted.asked.filter((a) => a.startsWith('visca'))).toEqual([]);
  });

  it('the same for a saved source', async () => {
    const m = await sourcesApp({ script: { ptz: PTZ } });
    const noop = await call(m, 'PUT', `/api/live/sources/${m.rtsp.id}/control`, { protocol: 'osc' });
    expect(noop.statusCode).toBe(200);
    const on = await call(m, 'PUT', `/api/live/sources/${m.rtsp.id}/control`, { enabled: true });
    expect(on.statusCode).toBe(200);
    expect(on.json().control).toMatchObject({ enabled: true, protocol: 'onvif' });
  });
});

describe('wake before a live waits for the camera (F5)', () => {
  it('after power on it asks the power state until on, waits, and only then sends the profile; every step is on record', async () => {
    const v = await viscaServer({ state: 'standby', wakeAfter: 6 });
    const m = await cameraApp({ script: { version: VERSION_OK, power: POWER_STANDBY }, control: viscaCtl(v.port), wake: { pollMs: 20, maxMs: 5000, settleMs: 30 } });
    await scanCamera(m);
    await putControl(m, { enabled: true, wakeOnLive: true, applyOnLive: true });
    await m.handle.applyOnLive();
    const firstOn = v.events.indexOf('inq:on');
    const preset = v.events.findIndex((e) => e.startsWith('cmd:8101043f02'));
    expect(firstOn).toBeGreaterThan(-1);
    expect(preset).toBeGreaterThan(firstOn);
    const log = changeLogText(m.h.app);
    expect(log).toContain('power-wait');
    expect(log).toContain('power-settled');
    expect(m.store.getMasked().control.capability?.power).toBe('on');
  });

  it('a camera that never wakes costs at most the bound; the profile is still tried', async () => {
    const v = await viscaServer({ state: 'standby', wakeAfter: 1000 });
    const m = await cameraApp({ script: { version: VERSION_OK, power: POWER_STANDBY }, control: viscaCtl(v.port), wake: { pollMs: 30, maxMs: 300, settleMs: 0 } });
    await scanCamera(m);
    await putControl(m, { enabled: true, wakeOnLive: true, applyOnLive: true });
    const t0 = Date.now();
    await m.handle.applyOnLive();
    expect(Date.now() - t0).toBeLessThan(3500);
    expect(changeLogText(m.h.app)).toContain('power-wait');
    expect(v.events.some((e) => e.startsWith('cmd:8101043f02'))).toBe(true);
  });
});

describe('the power state read and what the Box keeps (F14, F8)', () => {
  it('a confirmed power command updates the stored state; the read route sends only CAM_PowerInq (no scan, no ONVIF) and keeps what it learns', async () => {
    const v = await viscaServer({ state: 'standby' });
    const m = await cameraApp({ script: { state: true, version: VERSION_OK, power: POWER_STANDBY, ptz: PTZ }, control: viscaCtl(v.port) });
    await scanCamera(m);
    await putControl(m, { enabled: true });
    // http was chosen, and power still works: it goes by VISCA
    expect(m.store.getMasked().control).toMatchObject({ protocol: 'http', capability: { power: 'standby' } });
    expect((await postControl(m, { action: 'power', on: true })).json()).toEqual({ sent: true, confirmed: true });
    expect(m.store.getMasked().control.capability?.power).toBe('on');
    const askedBefore = m.scripted.asked.length;
    v.events.length = 0;
    const got = await m.app.inject({ method: 'GET', url: '/api/live/camera/control/power' });
    expect(got.statusCode).toBe(200);
    expect(got.json()).toEqual({ power: 'on' });
    expect(v.events).toEqual(['inq:on']);
    expect(m.scripted.asked.length).toBe(askedBefore);
    // the camera is put to rest elsewhere: the read keeps the new state
    await postControl(m, { action: 'power', on: false });
    expect(m.store.getMasked().control.capability?.power).toBe('standby');
  });

  it('the read route needs control on and a power action in the scan', async () => {
    const off = await cameraApp({ script: { version: VERSION_OK, power: POWER_ON } });
    expect((await off.app.inject({ method: 'GET', url: '/api/live/camera/control/power' })).statusCode).toBe(404);
    const none = await cameraApp({ script: { state: true } });
    await scanCamera(none);
    await putControl(none, { enabled: true });
    const r = await none.app.inject({ method: 'GET', url: '/api/live/camera/control/power' });
    expect(r.statusCode).toBe(400);
    expect(r.json()).toMatchObject({ code: 'not_supported' });
  });

  it('the same for a source', async () => {
    const v = await viscaServer({ state: 'standby' });
    const m = await sourcesApp({ script: { version: VERSION_OK, power: POWER_STANDBY }, control: viscaCtl(v.port) });
    await call(m, 'POST', `/api/live/sources/${m.rtsp.id}/control/scan`);
    await call(m, 'PUT', `/api/live/sources/${m.rtsp.id}/control`, { enabled: true });
    expect((await call(m, 'POST', `/api/live/sources/${m.rtsp.id}/control`, { action: 'power', on: true })).json()).toEqual({ sent: true, confirmed: true });
    v.events.length = 0;
    const got = await m.app.inject({ method: 'GET', url: `/api/live/sources/${m.rtsp.id}/control/power` });
    expect(got.json()).toEqual({ power: 'on' });
    expect(v.events).toEqual(['inq:on']);
    const list = (await m.app.inject({ method: 'GET', url: '/api/live/sources' })).json() as { sources: Array<{ id: string; control: { capability: { power: string } } }> };
    expect(list.sources.find((s) => s.id === m.rtsp.id)?.control.capability.power).toBe('on');
  });
});

describe('VISCA replies and the profile (F9)', () => {
  it('a reply with another sequence number is not the answer: an inquiry gets null, a command is not confirmed', async () => {
    const wrong = await viscaServer({ state: 'on', wrongSeq: true });
    const c = viscaCtl(wrong.port);
    expect(await c.powerState(CAM)).toBeNull();
    expect(await c.viscaInquire(CAM, VISCA_VERSION_INQ)).toBeNull();
    expect(await c.send(CAM, 'visca', { action: 'resetPosition' })).toEqual({ sent: true, confirmed: false });
    const right = await viscaServer({ state: 'on' });
    expect(await viscaCtl(right.port).powerState(CAM)).toBe('on');
    expect(await viscaCtl(right.port).send(CAM, 'visca', { action: 'resetPosition' })).toEqual({ sent: true, confirmed: true });
  });

  it('the profile skips the steps the scan did not list: no exposure message to a camera whose scan has no exposure', async () => {
    const c = new CameraController({ ports: { osc: 1, visca: 1 }, waitMs: 100, httpMs: 200, settleMs: 0, boxIps: [BOX], dial: () => '127.0.0.1' });
    const profile = { preset: 1, focus: 'continuous', tracking: 'human', exposureEv: 1 } as const;
    const cap = (actions: CameraControlCapability['actions']): CameraControlCapability => ({ protocol: 'osc', found: ['osc'], actions, presets: 3, power: null, model: null, checkedAt: NOW.toISOString(), reachable: true, loginFailed: false });
    const all = await c.applyProfile(CAM, 'osc', profile, {});
    expect(all.steps?.map((s) => s.step)).toEqual(['preset', 'tracking', 'exposure']);
    const some = await c.applyProfile(CAM, 'osc', profile, { capability: cap(['preset']) });
    expect(some.steps?.map((s) => s.step)).toEqual(['preset']);
    const none = await c.applyProfile(CAM, 'osc', profile, { capability: cap([]) });
    expect(none.steps).toEqual([]);
  });
});

describe('ONVIF look in a scan (F3, F6, F15)', () => {
  it('a preset with a bad token is missing, and so are the ones after it (numbered in the camera order first)', async () => {
    const info = await onvifClient(recorded({ presets: ['p1', 'bad token', 'p3'] })).ptzInfo(CAM, '', '');
    expect(info?.presets).toEqual(['p1']);
    const second = await onvifClient(recorded({ presets: ['p1', 'p2', 'p 3'] })).ptzInfo(CAM, '', '');
    expect(second?.presets).toEqual(['p1', 'p2']);
    // preset 3 of the camera is its third entry, never "the third good token"
    const four = await onvifClient(recorded({ presets: ['p1', 'p2', 'p3', 'p4'] })).ptzInfo(CAM, '', '');
    expect(four?.presets).toEqual(['p1', 'p2', 'p3']);
  });

  it('the camera names its own service addresses: another port than the one reached (or 80, 8000, 8080, 8899) means PTZ is not offered', async () => {
    expect(await onvifClient(recorded({ ptzPort: 9999 })).ptzInfo(CAM, '', '')).toBeNull();
    expect(await onvifClient(recorded({ mediaPort: 22 })).ptzInfo(CAM, '', '')).toBeNull();
    for (const port of [80, 8000, 8080, 8899]) expect((await onvifClient(recorded({ ptzPort: port })).ptzInfo(CAM, '', ''))?.xaddr, String(port)).toContain(`${CAM}`);
  });

  it('at most one login attempt in a scan, and a refused login is a login error', async () => {
    const r = recorded({ fault: true });
    await expect(onvifClient(r).ptzInfo(CAM, 'viewer', 'lihat123')).rejects.toMatchObject({ code: 'login' });
    expect(r.posts.filter((p) => p.body.includes('UsernameToken'))).toHaveLength(1);
  });

  it('a clock that is far off is read first (no login), so the one login attempt is already right', async () => {
    const posts: string[] = [];
    const transport: OnvifTransport = {
      probe: async () => [],
      post: async (_ip, _port, _path, body) => {
        const login = body.includes('UsernameToken');
        posts.push(login ? 'login' : body.includes('GetSystemDateAndTime') ? 'clock' : 'other');
        if (body.includes('GetSystemDateAndTime')) return soap('<tds:GetSystemDateAndTimeResponse><tds:SystemDateAndTime><tt:UTCDateTime><tt:Time><tt:Hour>10</tt:Hour><tt:Minute>0</tt:Minute><tt:Second>0</tt:Second></tt:Time><tt:Date><tt:Year>2026</tt:Year><tt:Month>12</tt:Month><tt:Day>10</tt:Day></tt:Date></tt:UTCDateTime></tds:SystemDateAndTime></tds:GetSystemDateAndTimeResponse>');
        return { status: 401, text: '' };
      },
    };
    await expect(new OnvifClient({ transport, boxIps: [BOX], now: () => NOW.getTime() }).ptzInfo(CAM, 'viewer', 'x')).rejects.toMatchObject({ code: 'login' });
    expect(posts).toEqual(['clock', 'login']);
  });

  it('the deadline cuts the look off: nothing is sent after it, and a request in flight is aborted', async () => {
    const stopped = new AbortController();
    stopped.abort();
    const r = recorded();
    await expect(onvifClient(r).ptzInfo(CAM, '', '', stopped.signal)).rejects.toMatchObject({ code: 'unreachable' });
    expect(r.posts).toEqual([]);
    let started = 0;
    const transport: OnvifTransport = {
      probe: async () => [],
      post: (_ip, _port, _path, _body, signal) => {
        started++;
        return new Promise((_res, rej) => signal?.addEventListener('abort', () => rej(new Error('aborted')), { once: true }));
      },
    };
    const live = new AbortController();
    const look = new OnvifClient({ transport, boxIps: [BOX], now: () => NOW.getTime() }).ptzInfo(CAM, 'viewer', 'x', live.signal);
    setTimeout(() => live.abort(), 40);
    await expect(look).rejects.toMatchObject({ code: 'unreachable' });
    expect(started).toBeLessThanOrEqual(2);
  });
});

/* ---------------------------------------------------------------- a camera set up before the scan existed */

const beforeScan = (m: { store: CameraStore }, protocol: 'http' | 'osc', enabled: boolean): void => {
  m.store.setControl({ ...m.store.getMasked().control, enabled, protocol, capability: null });
};

describe('a camera set up before the scan existed', () => {
  it('a first scan that finds nothing keeps the protocol and control on, and it can be switched off and on again', async () => {
    const m = await cameraApp({ script: {} });
    beforeScan(m, 'osc', true);
    const r = await scanCamera(m);
    expect(r.json()).toMatchObject({ enabled: true, capability: { protocol: 'osc', found: [], reachable: false } });
    expect(m.store.getMasked().control).toMatchObject({ enabled: true, protocol: 'osc' });
    expect((await putControl(m, { enabled: false })).statusCode).toBe(200);
    expect((await putControl(m, { enabled: true })).statusCode).toBe(200);
    expect((await scanCamera(m)).json()).toMatchObject({ enabled: true, capability: { protocol: 'osc' } });
  });

  it('a camera that was never enabled does not become enabled', async () => {
    const m = await cameraApp({ script: {} });
    beforeScan(m, 'osc', false);
    expect((await scanCamera(m)).json()).toMatchObject({ enabled: false, capability: { protocol: null } });
    expect((await putControl(m, { enabled: true })).statusCode).toBe(409);
    expect(m.store.getMasked().control.enabled).toBe(false);
  });

  it('stored osc and only the OSC port answers: the scan resolves to osc and control can be switched on', async () => {
    const m = await cameraApp({ script: { osc: true } });
    beforeScan(m, 'osc', false);
    const r = await putControl(m, { enabled: true });
    expect(r.statusCode).toBe(200);
    expect(r.json().control).toMatchObject({ enabled: true, protocol: 'osc', capability: { protocol: 'osc', found: ['osc'], actions: ['preset', 'reset', 'tracking', 'exposure'], presets: 3, reachable: true } });
  });
});

describe('switching control on without a scan is limited like the scan', () => {
  it('the single camera: 429 after ten scans, and nothing is asked', async () => {
    const m = await cameraApp({ script: {} });
    for (let i = 0; i < 10; i++) await scanCamera(m);
    m.store.save({ url: 'rtsp://10.168.1.21:554/main' });
    expect(m.store.getMasked().control.capability).toBeNull();
    const before = m.scripted.asked.length;
    const r = await putControl(m, { enabled: true });
    expect(r.statusCode).toBe(429);
    expect(r.headers['retry-after']).toBeDefined();
    expect(m.scripted.asked.length).toBe(before);
  });

  it('a saved source: 429 after ten scans, and nothing is asked', async () => {
    const m = await sourcesApp({ script: {} });
    for (let i = 0; i < 10; i++) await call(m, 'POST', `/api/live/sources/${m.rtsp.id}/control/scan`);
    const other = m.store.create({ name: 'Kamera dua', kind: 'ipCamera', type: 'rtsp', url: `rtsp://${CAM}:554/two` } as never);
    const before = m.scripted.asked.length;
    const r = await call(m, 'PUT', `/api/live/sources/${other.id}/control`, { enabled: true });
    expect(r.statusCode).toBe(429);
    expect(m.scripted.asked.length).toBe(before);
  });
});

describe('the saved camera is one camera on both sets of routes', () => {
  it('one scan at a time across the camera route and the sources route', async () => {
    const m = await cameraApp({ script: {}, probeMs: 1000 });
    const scripted = io({});
    scripted.io.assertHost = (host) => new CameraController({ boxIps: [BOX] }).assertHost(host);
    scripted.io.state = async () => {
      await sleepMs(150);
      return true;
    };
    m.scripted.io.state = scripted.io.state;
    const other = Fastify();
    apps.push(other);
    permit(other);
    const ingest = { ingestOf: () => null, stateOf: async () => 'unknown' as const, reconcile: async () => undefined, rotated: async () => undefined, removed: async () => undefined, wrongKeyWarning: () => false };
    registerSourceRoutes(other, { db: m.h.app.surau.db, store: new SourceStore(m.h.dataDir, { boxIps: [BOX] }), ingest, tester: null, sourceTester: null, inUse: () => false, sessions: { current: () => null }, limiters: createLimiters(), boxIps: [BOX], detector: detector(scripted.io, 1000) });
    await other.ready();
    const [a, b] = await Promise.all([scanCamera(m), other.inject({ method: 'POST', url: '/api/live/sources/external/control/scan' })]);
    expect([a.statusCode, b.statusCode].sort()).toEqual([200, 409]);
    expect((a.statusCode === 409 ? a : b).json()).toMatchObject({ code: 'scan_running' });
  });

  it('source external: power off is refused during any live, as on the camera route', async () => {
    const v = await viscaServer({ state: 'on' });
    const h = await startLiveHarness();
    harnesses.push(h);
    new CameraStore(h.dataDir, { boxIps: [BOX] }).save({ url: ADDRESS });
    const scripted = io({ version: VERSION_OK, power: POWER_ON });
    scripted.io.assertHost = (host) => new CameraController({ boxIps: [BOX] }).assertHost(host);
    const live = { on: false };
    const app = Fastify();
    apps.push(app);
    permit(app);
    const ingest = { ingestOf: () => null, stateOf: async () => 'unknown' as const, reconcile: async () => undefined, rotated: async () => undefined, removed: async () => undefined, wrongKeyWarning: () => false };
    registerSourceRoutes(app, { db: h.app.surau.db, store: new SourceStore(h.dataDir, { boxIps: [BOX] }), ingest, tester: null, sourceTester: null, inUse: () => false, sessions: { current: () => (live.on ? ({ id: 'x', deviceId: 'd9', source: 'android' } as never) : null) }, limiters: createLimiters(), boxIps: [BOX], detector: detector(scripted.io), control: viscaCtl(v.port) });
    await app.ready();
    const url = '/api/live/sources/external/control';
    expect((await call({ app }, 'PUT', url, { enabled: true })).statusCode).toBe(200);
    live.on = true;
    const off = await call({ app }, 'POST', url, { action: 'power', on: false });
    expect(off.statusCode).toBe(409);
    expect(off.json()).toMatchObject({ code: 'live_running' });
    expect(powerCmds(v)).toEqual([]);
    expect((await call({ app }, 'POST', url, { action: 'power', on: true })).statusCode).toBe(200);
  });
});
