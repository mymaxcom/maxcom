import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { DatabaseSync } from 'node:sqlite';
import { actorOf, deviceOf } from '../actor.ts';
import type { Limiters } from '../auth/authz.ts';
import { reqSurau } from '../reqSurau.ts';
import { LOCAL_SURAU_ID } from '../tenant.ts';
import { getSettings } from '../settingsStore.ts';
import { CAMERA_MSG, CameraError, cameraHostOf, cameraPullUrl } from './camera.ts';
import type { CameraStore, CameraTestCode, CameraTester, PullMode } from './camera.ts';
import { LiveError } from './sessions.ts';
import type { LiveSessions } from './sessions.ts';
import { ONVIF_MSG, OnvifClient, OnvifError } from './onvif.ts';
import { maskCameraUrl, LEGACY_SOURCE_ID } from '@surau/core';
import { CameraController, CONTROL_MSG, mergeControlSetting, parseControlRequest, refuseUnsupported, withCapability } from './cameraControl.ts';
import { CameraDetector, loginOfAddress, realDetectIo, SCAN_MSG, scanSaved, scansRunningOf } from './cameraDetect.ts';
import type { ScanOutcome } from './cameraDetect.ts';
import type { SourceStore } from './sourceStore.ts';

export interface CameraRouteDeps {
  db: DatabaseSync;
  store: CameraStore;
  /** The box tester; null when the box has no MediaMTX client (the test then answers "unavailable"). */
  tester: CameraTester | null;
  /** `cameraAddressFor` decides who may read the full address during a live (C5, the "camera in use" flag); the box always passes its sessions (only a bare test stand-in leaves it out). */
  sessions: Pick<LiveSessions, 'current'> & Partial<Pick<LiveSessions, 'cameraAddressFor' | 'releaseCamera'>>;
  limiters: Pick<Limiters, 'cameraTest' | 'cameraSource' | 'cameraDiscover' | 'cameraFill' | 'cameraControl'>;
  /** The box's own LAN addresses: an address pointing at the box itself is refused. */
  boxIps: readonly string[];
  /** ONVIF discovery (O1); the real network client when left out. */
  onvif?: OnvifClient;
  /** Network control of the camera (Lane X); the real controller (fixed ports) when left out. */
  control?: CameraController;
  /** The capability scan of the saved camera (build 2); the real one (same controller and ONVIF client) when left out. */
  detector?: CameraDetector;
  /** The wait before a live that wakes the camera: poll its power state every `pollMs` up to `maxMs`, then wait `settleMs` before the profile (defaults 1000, 20000, 2000). */
  wake?: { pollMs?: number; maxMs?: number; settleMs?: number };
  /** Called once after the camera record was removed (the link backup drops its copy); errors are swallowed. */
  onCameraRemoved?: () => void;
  /** True while a live holds source `external` (main, small or sound): the camera is then not changed or removed. Absent: never. */
  inUse?: (id: string) => boolean;
  /** Called after the camera file changed (the list of saved sources reads it again; the inbound slots are reconciled). Errors are swallowed. */
  onChanged?: () => void;
  /** True while the source tester holds the spare test path (the camera test then answers `busy`). */
  spareBusy?: () => boolean;
  /** The saved sources: another saved camera than the old one is read and kept here when a live starts with it. */
  sources?: Pick<SourceStore, 'get' | 'setControl'>;
}

/** Fixed result texts (BM); the box never returns anything MediaMTX or the camera said. */
export const CAMERA_TEST_MSG: Record<CameraTestCode, string> = {
  ok: 'Berjaya. MAXCOM menerima gambar dari kamera.',
  unreachable: 'Gagal: kamera tidak dapat dihubungi',
  login: 'Gagal: nama pengguna atau kata laluan salah',
  path: 'Gagal: alamat strim tidak dijumpai',
  codec: 'Gagal: codec tidak disokong, guna H.264',
  busy: 'Ujian lain sedang berjalan. Cuba sebentar lagi.',
  not_configured: CAMERA_MSG.nothing,
  bad_address: CAMERA_MSG.badAddress,
  unavailable: 'Alat siaran tidak tersedia di Box.',
};

const TEST_BUSY_LIVE = 'Siaran sedang berjalan. Uji sambungan selepas siaran tamat.';
const TOO_MANY = 'Terlalu banyak percubaan. Cuba sebentar lagi.';
const IN_USE = 'Kamera sedang digunakan oleh siaran. Cuba selepas siaran tamat.';
const STANDBY_LIVE = 'Kamera tidak boleh direhatkan semasa siaran berjalan.';

const MODES: readonly PullMode[] = ['auto', 'tcp', 'udp'];

/** Routes of the external camera; every one has a row in ROUTE_PERMISSIONS (auth/authz.ts). */
/** What the box can do with the camera outside a request. */
export interface CameraRouteHandle {
  /** Sends the saved profile once when the opt-in and the "apply when a live starts" switch are both on. Best effort: never throws, never waits longer than the camera's own timeouts. */
  applyOnLive(sourceId?: string): Promise<void>;
}

export function registerCameraRoutes(app: FastifyInstance, deps: CameraRouteDeps): CameraRouteHandle {
  const { store, tester } = deps;
  const onvif = deps.onvif ?? new OnvifClient({ boxIps: deps.boxIps });
  const controller = deps.control ?? new CameraController({ boxIps: deps.boxIps, onvif });
  const detector = deps.detector ?? new CameraDetector(realDetectIo(controller, onvif));

  const audit = (request: FastifyRequest, entityId: string, after: Record<string, unknown>): void => {
    deps.db
      .prepare('INSERT INTO change_log (surau_id, at, actor, entity, entity_id, before_json, after_json, device_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .run(reqSurau(request), new Date().toISOString(), actorOf(request), 'live-camera', entityId, null, JSON.stringify(after), deviceOf(request) ?? null);
  };

  const fail = (reply: FastifyReply, error: unknown): FastifyReply => {
    if (error instanceof CameraError) return reply.code(error.status).header('Cache-Control', 'no-store').send({ errors: [error.message], code: error.code, ...(error.detail !== undefined ? { detail: error.detail } : {}) });
    // never the error text: it could come from anywhere near the address
    return reply.code(500).header('Cache-Control', 'no-store').send({ errors: ['Kamera tidak dapat diproses.'], code: 'camera_error' });
  };

  // the saved camera is source `external`: the list of sources re-reads the camera file by itself, this only lets the rest of the box know
  const changed = (): void => {
    try {
      deps.onChanged?.();
    } catch {
      /* a change never fails because of what listens to it */
    }
  };
  const running = scansRunningOf(deps.db);
  const sleep = (ms: number): Promise<void> => new Promise((res) => setTimeout(res, ms));
  const readUrl = (): string | null => {
    const r = store.get();
    return r === null ? null : cameraPullUrl(r);
  };
  /** One safe scan of the saved camera (see `scanSaved`); a good result is kept with the camera before this returns. */
  const scanAndKeep = async (): Promise<ScanOutcome> => {
    const out = await scanSaved({ detector, running, key: LEGACY_SOURCE_ID, readUrl, live: () => deps.sessions.current() !== null, protocol: store.getMasked().control.protocol });
    if (out.ok && !store.setControl(withCapability(store.getMasked().control, out.capability))) throw new CameraError(404, 'no_camera', CAMERA_MSG.nothing);
    return out;
  };
  const refuseScan = (reply: FastifyReply, out: Extract<ScanOutcome, { ok: false }>): FastifyReply => reply.code(out.status).header('Cache-Control', 'no-store').send({ errors: [out.message], code: out.code });
  /** The Box keeps the last power state it learned (a confirmed command, the wake poll, a power read) with the scan. */
  const keepPower = (power: 'on' | 'standby' | null): void => {
    const now = store.getMasked().control;
    if (power === null || now.capability === null || now.capability.power === power) return;
    store.setControl({ ...now, capability: { ...now.capability, power } });
  };
  const inUse = (): boolean => deps.inUse?.(LEGACY_SOURCE_ID) === true;
  const refuseInUse = (reply: FastifyReply): FastifyReply => reply.code(409).header('Cache-Control', 'no-store').send({ errors: [IN_USE], code: 'source_in_use' });

  const limitKey = (request: FastifyRequest): string => {
    const a = request.auth;
    return a != null && a.kind === 'user' ? `s:${a.sessionId}` : `ip:${request.ip}`;
  };

  app.get('/api/live/camera', async (_request, reply) => {
    return reply.header('Cache-Control', 'no-store').send(store.getMasked());
  });

  app.put('/api/live/camera', async (request, reply) => {
    try {
      const body = request.body;
      if (typeof body !== 'object' || body === null || Array.isArray(body)) throw new CameraError(400, 'bad_address', CAMERA_MSG.badAddress);
      const b = body as Record<string, unknown>;
      if (inUse()) return refuseInUse(reply);
      const masked = store.save({
        url: typeof b.url === 'string' ? b.url : '',
        ...(typeof b.username === 'string' ? { username: b.username } : {}),
        ...(typeof b.password === 'string' ? { password: b.password } : {}),
      });
      // masked address only: the password never enters the audit
      audit(request, 'save', { url: masked.url, hasPassword: masked.hasPassword });
      changed();
      return reply.header('Cache-Control', 'no-store').send(masked);
    } catch (error) {
      return fail(reply, error);
    }
  });

  app.delete('/api/live/camera', async (request, reply) => {
    try {
      if (inUse()) return refuseInUse(reply);
      store.clear();
      changed();
      try {
        deps.onCameraRemoved?.();
      } catch {
        /* removing the camera never fails because of what listens to it */
      }
      audit(request, 'clear', {});
      return reply.header('Cache-Control', 'no-store').send(store.getMasked());
    } catch (error) {
      return fail(reply, error);
    }
  });

  app.post('/api/live/camera/test', async (request, reply) => {
    try {
      const hit = deps.limiters.cameraTest.hit(limitKey(request));
      if (!hit.ok) return reply.code(429).header('Retry-After', String(hit.retryAfterSec)).header('Cache-Control', 'no-store').send({ errors: [TOO_MANY], code: 'too_many' });
      if (deps.sessions.current() !== null) {
        return reply.code(409).header('Cache-Control', 'no-store').send({ errors: [TEST_BUSY_LIVE], code: 'live_busy' });
      }
      const asked = (request.body as { transport?: unknown } | null)?.transport;
      const setting = getSettings(deps.db, reqSurau(request)).liveCamera.transport;
      const mode = (MODES as readonly unknown[]).includes(asked) ? (asked as PullMode) : (MODES as readonly unknown[]).includes(setting) ? (setting as PullMode) : 'auto';
      const record = store.get();
      const result =
        tester === null
          ? { code: 'unavailable' as const, ok: false, at: new Date().toISOString(), hasAudio: null, codecs: [], transport: null }
          : deps.spareBusy?.() === true
            ? { code: 'busy' as const, ok: false, at: new Date().toISOString(), hasAudio: null, codecs: [], transport: null }
            : await tester.testCamera(record, mode, deps.boxIps);
      // only a test that reached the camera or failed on the network is kept with the record
      if (result.code !== 'busy' && result.code !== 'not_configured' && result.code !== 'bad_address' && result.code !== 'unavailable') store.setLastTest(result, record === null ? undefined : cameraPullUrl(record));
      audit(request, 'test', { code: result.code });
      return reply.header('Cache-Control', 'no-store').send({ ...result, message: CAMERA_TEST_MSG[result.code] });
    } catch (error) {
      return fail(reply, error);
    }
  });

  // The phone pulls the camera itself (hybrid topology): it reads the full address here, in memory only.
  app.get('/api/live/camera/source', async (request, reply) => {
    try {
      const hit = deps.limiters.cameraSource.hit(limitKey(request));
      if (!hit.ok) return reply.code(429).header('Retry-After', String(hit.retryAfterSec)).header('Cache-Control', 'no-store').send({ errors: [TOO_MANY], code: 'too_many' });
      const record = store.get();
      if (record === null) return reply.code(404).header('Cache-Control', 'no-store').send({ errors: [CAMERA_MSG.nothing], code: 'not_configured' });
      // C5 and the "camera in use" flag: while a live holds the camera only the device that pulls it gets the address;
      // everyone else joins the shared picture through the box. The refusal is on record too.
      try {
        deps.sessions.cameraAddressFor?.(deviceOf(request) ?? null);
      } catch (error) {
        if (!(error instanceof LiveError)) throw error;
        audit(request, 'source-refused', { device: deviceOf(request) ?? null, code: error.code });
        return reply.code(error.status).header('Cache-Control', 'no-store').send({ errors: [error.message], code: error.code });
      }
      audit(request, 'source-read', { device: deviceOf(request) ?? null });
      return reply.header('Cache-Control', 'no-store').send({ url: cameraPullUrl(record) });
    } catch (error) {
      return fail(reply, error);
    }
  });

  // O4: the device that pulled the camera lets go of it (its "camera in use" flag clears); only the live's own device may.
  app.post('/api/live/camera/release', async (request, reply) => {
    try {
      const a = request.auth;
      const deviceId = a != null && a.kind === 'user' ? a.deviceId : null;
      const b = request.body;
      const sessionId = typeof b === 'object' && b !== null && typeof (b as { sessionId?: unknown }).sessionId === 'string' ? (b as { sessionId: string }).sessionId : '';
      if (sessionId === '') return reply.code(400).header('Cache-Control', 'no-store').send({ errors: ['Sesi siaran tidak sah.'], code: 'bad_session' });
      try {
        deps.sessions.releaseCamera?.(deviceId, sessionId);
      } catch (error) {
        if (!(error instanceof LiveError)) throw error;
        return reply.code(error.status).header('Cache-Control', 'no-store').send({ errors: [error.message], code: error.code });
      }
      audit(request, 'source-release', { device: deviceId });
      return reply.code(204).header('Cache-Control', 'no-store').send();
    } catch (error) {
      return fail(reply, error);
    }
  });

  // Lane X: the opt-in for network control of the camera and its profile (live:settings). The address is not touched.
  // Every field is optional but the body must change something; a field that is present must be valid. The protocol is
  // the one the scan chose; switching control on needs a scan that found one (409 `control_unsupported`).
  app.put('/api/live/camera/control', async (request, reply) => {
    try {
      // an older app switches control on without a scan: the Box looks first (same rules as the scan route), then decides
      const b = request.body;
      if (typeof b === 'object' && b !== null && (b as { enabled?: unknown }).enabled === true && store.get() !== null && store.getMasked().control.capability === null) {
        if (deps.sessions.current() !== null) return reply.code(409).header('Cache-Control', 'no-store').send({ errors: [SCAN_MSG.live], code: 'live_running' });
        const hit = deps.limiters.cameraControl.hit(deviceOf(request) ?? limitKey(request));
        if (!hit.ok) return reply.code(429).header('Retry-After', String(hit.retryAfterSec)).header('Cache-Control', 'no-store').send({ errors: [TOO_MANY], code: 'too_many' });
        const out = await scanAndKeep();
        if (!out.ok) return refuseScan(reply, out);
        audit(request, 'control-scan', { protocol: out.capability.protocol, found: out.capability.found, actions: out.capability.actions });
      }
      const merged = mergeControlSetting(request.body, store.getMasked().control);
      if (!merged.ok) {
        // no camera saved is its own answer, before "this camera cannot be controlled"
        if (merged.code === 'control_unsupported' && store.get() === null) return reply.code(404).header('Cache-Control', 'no-store').send({ errors: [CAMERA_MSG.nothing], code: 'not_configured' });
        return merged.code === 'bad_setting'
          ? reply.code(400).header('Cache-Control', 'no-store').send({ errors: [CONTROL_MSG.badAction], code: 'bad_setting' })
          : reply.code(409).header('Cache-Control', 'no-store').send({ errors: [CONTROL_MSG.controlUnsupported], code: 'control_unsupported' });
      }
      const next = merged.next;
      if (!store.setControl(next)) return reply.code(404).header('Cache-Control', 'no-store').send({ errors: [CAMERA_MSG.nothing], code: 'not_configured' });
      audit(request, 'control-setting', { enabled: next.enabled, protocol: next.protocol, profile: next.profile, applyOnLive: next.applyOnLive, wakeOnLive: next.wakeOnLive });
      changed();
      return reply.header('Cache-Control', 'no-store').send(store.getMasked());
    } catch (error) {
      return fail(reply, error);
    }
  });

  // Build 2: "Semak kamera". The read-only capability scan of the SAVED camera (live:settings); the host comes from the
  // saved address only. Never during a live. The answer and the audit hold no login and no raw answer of the camera.
  app.post('/api/live/camera/control/scan', async (request, reply) => {
    try {
      const record = store.get();
      if (record === null) return reply.code(404).header('Cache-Control', 'no-store').send({ errors: [CAMERA_MSG.nothing], code: 'no_camera' });
      if (deps.sessions.current() !== null) return reply.code(409).header('Cache-Control', 'no-store').send({ errors: [SCAN_MSG.live], code: 'live_running' });
      const hit = deps.limiters.cameraControl.hit(deviceOf(request) ?? limitKey(request));
      if (!hit.ok) return reply.code(429).header('Retry-After', String(hit.retryAfterSec)).header('Cache-Control', 'no-store').send({ errors: [TOO_MANY], code: 'too_many' });
      const out = await scanAndKeep();
      if (!out.ok) return refuseScan(reply, out);
      audit(request, 'control-scan', { protocol: out.capability.protocol, found: out.capability.found, actions: out.capability.actions });
      changed();
      // what is KEPT with the camera (a scan that finds nothing keeps an earlier good result), so the app can mirror it
      const kept = store.getMasked().control;
      return reply.header('Cache-Control', 'no-store').send({ capability: kept.capability, enabled: kept.enabled });
    } catch (error) {
      return fail(reply, error);
    }
  });

  // Lane X: one fixed action to the saved camera (live:control). The target is ALWAYS the saved camera's host; with the
  // opt-in off (the default) the route does not exist as far as the caller can tell and nothing is sent.
  app.post('/api/live/camera/control', async (request, reply) => {
    try {
      const record = store.get();
      const setting = store.getMasked().control;
      if (record === null || !setting.enabled) return reply.code(404).header('Cache-Control', 'no-store').send({ errors: ['Kawalan kamera tidak dihidupkan.'], code: 'control_off' });
      const key = deviceOf(request) ?? limitKey(request);
      const hit = deps.limiters.cameraControl.hit(key);
      if (!hit.ok) return reply.code(429).header('Retry-After', String(hit.retryAfterSec)).header('Cache-Control', 'no-store').send({ errors: [TOO_MANY], code: 'too_many' });
      const action = parseControlRequest(request.body);
      if (action === null) return reply.code(400).header('Cache-Control', 'no-store').send({ errors: [CONTROL_MSG.badAction], code: 'bad_action' });
      const host = cameraHostOf(cameraPullUrl(record));
      if (host === null) throw new CameraError(400, 'bad_address', CAMERA_MSG.badAddress);
      // a camera in a live is never put to rest
      if (action.action === 'power' && !action.on && deps.sessions.current() !== null) return reply.code(409).header('Cache-Control', 'no-store').send({ errors: [STANDBY_LIVE], code: 'live_running' });
      // applyProfile sends the SAVED profile (never one from the request); it is one call for the limit
      refuseUnsupported(setting.capability, action);
      const ctx = { login: loginOfAddress(cameraPullUrl(record)), capability: setting.capability };
      const result = action.action === 'applyProfile' ? await controller.applyProfile(host, setting.protocol, setting.profile, ctx) : await controller.send(host, setting.protocol, action, ctx);
      // what was asked and whether it was answered; never the address
      audit(request, 'control', { ...action, protocol: setting.protocol, sent: result.sent, confirmed: result.confirmed, ...(result.steps !== undefined ? { steps: result.steps } : {}) });
      if (action.action === 'power' && result.confirmed) keepPower(action.on ? 'on' : 'standby');
      return reply.header('Cache-Control', 'no-store').send(result);
    } catch (error) {
      return fail(reply, error);
    }
  });

  // Build 2: the power state alone (live:control). One CAM_PowerInq to the saved camera, nothing else: no scan and no ONVIF
  // login, so the app can read the state again after a standby. The Box keeps what it learns with the scan.
  app.get('/api/live/camera/control/power', async (request, reply) => {
    try {
      const record = store.get();
      const setting = store.getMasked().control;
      if (record === null || !setting.enabled) return reply.code(404).header('Cache-Control', 'no-store').send({ errors: ['Kawalan kamera tidak dihidupkan.'], code: 'control_off' });
      const hit = deps.limiters.cameraControl.hit(deviceOf(request) ?? limitKey(request));
      if (!hit.ok) return reply.code(429).header('Retry-After', String(hit.retryAfterSec)).header('Cache-Control', 'no-store').send({ errors: [TOO_MANY], code: 'too_many' });
      refuseUnsupported(setting.capability, { action: 'power', on: true });
      const host = cameraHostOf(cameraPullUrl(record));
      if (host === null) throw new CameraError(400, 'bad_address', CAMERA_MSG.badAddress);
      const power = await controller.powerState(host);
      keepPower(power);
      return reply.header('Cache-Control', 'no-store').send({ power });
    } catch (error) {
      return fail(reply, error);
    }
  });

  // O1: "Cari kamera di rangkaian". The probe leaves from the box's LAN interfaces; the answer is name + IP only.
  // N2: the search is also on the sources routes (the same handlers), so the one camera form needs no old route
  for (const base of ['/api/live/camera', '/api/live/sources']) {
  app.post(`${base}/discover`, async (request, reply) => {
    try {
      const hit = deps.limiters.cameraDiscover.hit(limitKey(request));
      if (!hit.ok) return reply.code(429).header('Retry-After', String(hit.retryAfterSec)).header('Cache-Control', 'no-store').send({ errors: [TOO_MANY], code: 'too_many' });
      const cameras = await onvif.discover();
      audit(request, 'discover', { found: cameras.length });
      return reply.header('Cache-Control', 'no-store').send({ cameras });
    } catch (error) {
      return fail(reply, error);
    }
  });

  // O1: asks one camera for its RTSP address. The answer holds the login typed here merged into the address, once, for
  // the person who typed it to save through PUT /api/live/camera; nothing of it is audited or logged.
  app.post(`${base}/discover/fill`, async (request, reply) => {
    try {
      const hit = deps.limiters.cameraFill.hit(limitKey(request));
      if (!hit.ok) return reply.code(429).header('Retry-After', String(hit.retryAfterSec)).header('Cache-Control', 'no-store').send({ errors: [TOO_MANY], code: 'too_many' });
      const b = request.body;
      if (typeof b !== 'object' || b === null || Array.isArray(b)) throw new OnvifError('bad_address');
      const { ip, username, password } = b as Record<string, unknown>;
      if (typeof ip !== 'string' || (username !== undefined && typeof username !== 'string') || (password !== undefined && typeof password !== 'string')) throw new OnvifError('bad_address');
      const url = await onvif.fill(ip, username ?? '', password ?? '');
      audit(request, 'discover-fill', { ip, hasLogin: (username ?? '') !== '' });
      return reply.header('Cache-Control', 'no-store').send({ url, masked: maskCameraUrl(url) });
    } catch (error) {
      if (error instanceof OnvifError) {
        const status = error.code === 'bad_address' ? 400 : 422; // never 401: the app reads that as an expired session
        return reply.code(status).header('Cache-Control', 'no-store').send({ errors: [ONVIF_MSG[error.code]], code: error.code });
      }
      return fail(reply, error);
    }
  });
  }
  return {
    async applyOnLive(sourceId: string = LEGACY_SOURCE_ID): Promise<void> {
      try {
        const legacy = sourceId === LEGACY_SOURCE_ID;
        // another saved camera: its own record and control; only an rtsp pull source has them (a pushed source returns here)
        const other = legacy ? null : (deps.sources?.get(sourceId) ?? null);
        if (!legacy && (other === null || other.mode !== 'pull' || other.type !== 'rtsp' || other.camera === undefined)) return;
        const record = legacy ? store.get() : (other!.camera ?? null);
        const setting = legacy ? store.getMasked().control : (other!.camera?.control ?? null);
        if (setting === null) return;
        const keep = (power: 'on' | 'standby' | null): void => {
          if (legacy) return keepPower(power);
          if (power === null) return;
          // the setting read before the wake is up to ~22 s old: take the current one, change only the power state
          const now = deps.sources?.get(sourceId)?.camera?.control;
          if (now === undefined || now === null || now.capability === null || now.capability.power === power) return;
          deps.sources?.setControl(sourceId, { ...now, capability: { ...now.capability, power } });
        };
        if (record === null || !setting.enabled || (!setting.applyOnLive && !setting.wakeOnLive)) return;
        const url = cameraPullUrl(record);
        const host = cameraHostOf(url);
        if (host === null) return;
        const ctx = { login: loginOfAddress(url), capability: setting.capability };
        const log = (after: Record<string, unknown>): void => {
          deps.db
            .prepare('INSERT INTO change_log (surau_id, at, actor, entity, entity_id, before_json, after_json, device_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
            .run(LOCAL_SURAU_ID, new Date().toISOString(), 'system', 'live-camera', 'control', null, JSON.stringify(after), null);
        };
        // wake first, only where the scan showed the camera has a power command (best effort, like the profile)
        if (setting.wakeOnLive && setting.capability?.actions.includes('power') === true) {
          try {
            const woke = await controller.send(host, setting.protocol, { action: 'power', on: true }, ctx);
            log({ action: 'power', on: true, when: 'live-start', protocol: setting.protocol, sent: woke.sent, confirmed: woke.confirmed });
            if (woke.sent) {
              // a camera that was asleep needs a while: ask its power state (1 s apart, 20 s at most), then give it 2 s before the profile
              const pollMs = deps.wake?.pollMs ?? 1000;
              const maxMs = deps.wake?.maxMs ?? 20000;
              const started = Date.now();
              let state: 'on' | 'standby' | null = null;
              let polls = 0;
              for (;;) {
                polls++;
                state = await controller.powerState(host).catch(() => null);
                if (state === 'on' || Date.now() - started >= maxMs) break;
                await sleep(pollMs);
              }
              log({ action: 'power-wait', when: 'live-start', polls, state });
              if (state === 'on') {
                keep('on');
                await sleep(deps.wake?.settleMs ?? 2000);
                log({ action: 'power-settled', when: 'live-start' });
              }
            }
          } catch {
            /* a camera that cannot be woken does not stop the live */
          }
        }
        if (!setting.applyOnLive) return;
        const result = await controller.applyProfile(host, setting.protocol, setting.profile, ctx);
        log({ action: 'applyProfile', when: 'live-start', protocol: setting.protocol, sent: result.sent, confirmed: result.confirmed, steps: result.steps ?? [] });
      } catch {
        /* a live never fails or waits because of the camera's profile */
      }
    },
  };
}
