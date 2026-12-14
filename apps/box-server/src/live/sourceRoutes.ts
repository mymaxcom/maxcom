import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { DatabaseSync } from 'node:sqlite';
import { CAMERA_PASSWORD_MASK, LEGACY_SOURCE_ID, VIDEO_SOURCES_MAX } from '@surau/core';
import type { MaskedVideoSource, VideoSourceInput, VideoSourceState } from '@surau/core';
import { actorOf, deviceOf } from '../actor.ts';
import type { Limiters } from '../auth/authz.ts';
import { reqSurau } from '../reqSurau.ts';
import { getSettings } from '../settingsStore.ts';
import { CAMERA_MSG, CameraError, cameraHostOf, cameraPullUrl } from './camera.ts';
import type { CameraTester, PullMode } from './camera.ts';
import { CAMERA_TEST_MSG } from './cameraRoutes.ts';
import { CameraController, CONTROL_MSG, mergeControlSetting, parseControlRequest, refuseUnsupported, withCapability } from './cameraControl.ts';
import { CameraDetector, loginOfAddress, realDetectIo, SCAN_MSG, scanSaved, scansRunningOf } from './cameraDetect.ts';
import type { ScanOutcome } from './cameraDetect.ts';
import { OnvifClient } from './onvif.ts';
import { LIVE_MSG, LiveError } from './sessions.ts';
import type { LiveSessions } from './sessions.ts';
import type { FirewallState } from './firewall.ts';
import type { SourceIngest } from './sourceIngest.ts';
import type { SourceStore } from './sourceStore.ts';
import type { SourceTester } from './sourceTest.ts';

/**
 * The routes of the saved video sources (plan 2026.12.1, Task 7); every one has a row in ROUTE_PERMISSIONS
 * (auth/authz.ts). Box role only, never on a follower or the cloud (the caller does not register them there).
 *
 * What an answer may hold: a list, a change, a test and a control answer never hold a password, key, passphrase or
 * stream id. Only `GET .../ingest` and `POST .../key` do, and both are `no-store`, audited, and limited per session. An
 * audit row names the source id and the action; no address, no name, no value. An error text is fixed.
 */

export interface SourceRouteDeps {
  db: DatabaseSync;
  store: SourceStore;
  ingest: Pick<SourceIngest, 'ingestOf' | 'stateOf' | 'reconcile' | 'rotated' | 'removed' | 'wrongKeyWarning'>;
  /** The rtsp tester of the camera; null when the box has no MediaMTX client. */
  tester: CameraTester | null;
  /** The srt and push tester; null when the box has no MediaMTX client. */
  sourceTester: SourceTester | null;
  /** True while a live holds the source as main, small or sound. A saved source in use cannot be deleted or re-addressed. */
  inUse: (id: string) => boolean;
  sessions: Pick<LiveSessions, 'current'> & Partial<Pick<LiveSessions, 'cameraAddressFor'>>;
  limiters: Pick<Limiters, 'cameraTest' | 'cameraSource' | 'cameraControl'>;
  boxIps: readonly string[];
  /** Network control of the camera; the real controller (fixed ports) when left out. */
  control?: CameraController;
  /** The capability scan of a saved camera (build 2); the real one (same controller and ONVIF client) when left out. */
  detector?: CameraDetector;
  /** Called after source `external` was removed (the link backup drops its copy); errors are swallowed. */
  onCameraRemoved?: () => void;
  /** True while an RTMP listener change waits for the live to end (SourceIngest.listenerChangeOwed). */
  listenerChangeOwed?: () => boolean;
  /** The state of the RTMP firewall rule (TCP 1935); left out, it is not checked. */
  rtmpRule?: () => Promise<FirewallState>;
}

const SMALL = { bodyLimit: 8 * 1024 } as const;
const TOO_MANY = 'Terlalu banyak percubaan. Cuba sebentar lagi.';
const TEST_BUSY_LIVE = 'Siaran sedang berjalan. Uji sambungan selepas siaran tamat.';
const STANDBY_LIVE = 'Kamera tidak boleh direhatkan semasa siaran berjalan.';
const MODES: readonly PullMode[] = ['auto', 'tcp', 'udp'];

export const SOURCE_MSG = {
  inUse: 'Sumber ini sedang digunakan oleh siaran. Cuba selepas siaran tamat.',
  notFound: 'Sumber video tidak dijumpai.',
  notPush: 'Sumber ini tiada kunci kerana Box yang mengambil gambarnya.',
  notRtsp: 'Kawalan dan alamat penuh hanya untuk sumber RTSP.',
  noAddress: 'Box tiada satu alamat surau yang tetap. Sambungkan Box ke rangkaian surau dahulu.',
  waiting: 'Belum ada gambar diterima. Mulakan hantaran dari laptop atau kamera.',
  badRequest: 'Maklumat sumber video tidak sah.',
  failed: 'Sumber video tidak dapat diproses.',
} as const;

const SOURCE_KEYS_PUT: readonly string[] = ['name', 'enabled', 'url', 'username', 'password'];

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

export function registerSourceRoutes(app: FastifyInstance, deps: SourceRouteDeps): void {
  const { store, ingest } = deps;
  const onvif = new OnvifClient({ boxIps: deps.boxIps });
  const controller = deps.control ?? new CameraController({ boxIps: deps.boxIps, onvif });
  const detector = deps.detector ?? new CameraDetector(realDetectIo(controller, onvif));

  const audit = (request: FastifyRequest, entityId: string, after: Record<string, unknown>, mustLog = false): void => {
    // a failing row never turns a change that was made into an error answer; a read of a secret is not given without its row
    try {
      deps.db
        .prepare('INSERT INTO change_log (surau_id, at, actor, entity, entity_id, before_json, after_json, device_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
        .run(reqSurau(request), new Date().toISOString(), actorOf(request), 'live-source', entityId, null, JSON.stringify(after), deviceOf(request) ?? null);
    } catch (error) {
      if (mustLog) throw error;
    }
  };

  const send = (reply: FastifyReply, status: number, body: unknown): FastifyReply => reply.code(status).header('Cache-Control', 'no-store').send(body);
  const refuse = (reply: FastifyReply, status: number, code: string, message: string): FastifyReply => send(reply, status, { errors: [message], code });
  const tooMany = (reply: FastifyReply, retryAfterSec: number): FastifyReply => reply.code(429).header('Retry-After', String(retryAfterSec)).header('Cache-Control', 'no-store').send({ errors: [TOO_MANY], code: 'too_many' });

  const fail = (reply: FastifyReply, error: unknown): FastifyReply => {
    if (error instanceof CameraError) return send(reply, error.status, { errors: [error.message], code: error.code, ...(error.detail !== undefined ? { detail: error.detail } : {}) });
    // never the error text: it could come from anywhere near an address or a key
    return send(reply, 500, { errors: [SOURCE_MSG.failed], code: 'source_error' });
  };

  const limitKey = (request: FastifyRequest): string => {
    const a = request.auth;
    return a != null && a.kind === 'user' ? `s:${a.sessionId}` : `ip:${request.ip}`;
  };

  const running = scansRunningOf(deps.db);
  /** One safe scan of a saved rtsp source (see `scanSaved`); a good result is kept with the source before this returns. */
  const scanAndKeep = async (id: string): Promise<ScanOutcome> => {
    const readUrl = (): string | null => {
      const r = store.get(id);
      return r === null || r.camera === undefined ? null : cameraPullUrl(r.camera);
    };
    const out = await scanSaved({ detector, running, key: id, readUrl, live: () => deps.sessions.current() !== null, protocol: store.get(id)?.camera?.control?.protocol });
    if (out.ok) {
      const now = (await maskedOne(id))?.control;
      if (now === null || now === undefined || !store.setControl(id, withCapability(now, out.capability))) throw new CameraError(404, 'no_camera', CAMERA_MSG.nothing);
    }
    return out;
  };
  /** The Box keeps the last power state it learned (a confirmed command, a power read) with the scan. */
  const keepPower = async (id: string, power: 'on' | 'standby' | null): Promise<void> => {
    const now = (await maskedOne(id))?.control;
    if (power === null || now === null || now === undefined || now.capability === null || now.capability.power === power) return;
    store.setControl(id, { ...now, capability: { ...now.capability, power } });
  };

  const idOf = (request: FastifyRequest): string => String((request.params as { id?: unknown } | null)?.id ?? '');

  /** Push: what MediaMTX says. Pull: the last test. */
  const stateMap = async (): Promise<Map<string, VideoSourceState>> => {
    const out = new Map<string, VideoSourceState>();
    const list = store.list();
    await Promise.all(
      list.map(async (s) => {
        if (s.mode === 'push') out.set(s.id, await ingest.stateOf(s.id).catch((): VideoSourceState => 'unknown'));
        else out.set(s.id, s.lastTest === null ? 'unknown' : s.lastTest.ok ? 'ready' : 'unreachable');
      }),
    );
    return out;
  };
  const maskedOne = async (id: string): Promise<MaskedVideoSource | null> => {
    const states = await stateMap();
    return store.listMasked((x) => states.get(x) ?? 'unknown').find((m) => m.id === id) ?? null;
  };

  const settled = (): void => {
    void ingest.reconcile();
  };

  app.get('/api/live/sources', async (_request, reply) => {
    try {
      const states = await stateMap();
      const sources = store.listMasked((id) => states.get(id) ?? 'unknown');
      // wrong inbound logins are counted for the whole box (the log line names no source)
      const warnings: string[] = [];
      if (ingest.wrongKeyWarning()) warnings.push('ingest_wrong_key');
      if (deps.listenerChangeOwed?.() === true) warnings.push('rtmp_after_live');
      if (deps.rtmpRule !== undefined && store.list().some((s) => s.type === 'rtmp')) {
        const rule = await deps.rtmpRule().catch((): FirewallState => 'unknown');
        if (rule === 'missing' || rule === 'wrong') warnings.push('rtmp_port_blocked');
      }
      return send(reply, 200, { sources, max: VIDEO_SOURCES_MAX, warnings });
    } catch (error) {
      return fail(reply, error);
    }
  });

  app.post('/api/live/sources', SMALL, async (request, reply) => {
    try {
      if (!isObj(request.body)) throw new CameraError(400, 'bad_request', SOURCE_MSG.badRequest);
      const rec = store.create(request.body as unknown as VideoSourceInput);
      settled();
      audit(request, rec.id, { action: 'create' });
      return send(reply, 201, await maskedOne(rec.id));
    } catch (error) {
      return fail(reply, error);
    }
  });

  app.put('/api/live/sources/:id', SMALL, async (request, reply) => {
    try {
      const id = idOf(request);
      const prev = store.get(id);
      if (prev === null) return refuse(reply, 404, 'source_not_found', SOURCE_MSG.notFound);
      const b = request.body;
      if (!isObj(b) || Object.keys(b).length === 0 || Object.keys(b).some((k) => !SOURCE_KEYS_PUT.includes(k))) throw new CameraError(400, 'bad_request', SOURCE_MSG.badRequest);
      if (deps.inUse(id)) {
        // the address, login or key of a source in a live is not changed; typing back what is shown (dots for the password) is no change
        const shown = (await maskedOne(id)) as MaskedVideoSource;
        const urlChanged = b.url !== undefined && b.url !== shown.url;
        const userChanged = b.username !== undefined && b.username !== (shown.username ?? '');
        const passChanged = b.password !== undefined && b.password !== CAMERA_PASSWORD_MASK && !(b.password === '' && !shown.hasPassword);
        if (urlChanged || userChanged || passChanged) return refuse(reply, 409, 'source_in_use', SOURCE_MSG.inUse);
        // switching a push source off removes its slot user and kicks the sender: the picture of the live would be cut
        if (prev.mode === 'push' && prev.enabled && b.enabled === false) return refuse(reply, 409, 'source_in_use', SOURCE_MSG.inUse);
      }
      const next = store.update(id, b as Partial<VideoSourceInput>);
      settled();
      audit(request, id, { action: 'update' });
      return send(reply, 200, await maskedOne(next.id));
    } catch (error) {
      return fail(reply, error);
    }
  });

  app.delete('/api/live/sources/:id', SMALL, async (request, reply) => {
    try {
      const id = idOf(request);
      const rec = store.get(id);
      if (rec === null) return refuse(reply, 404, 'source_not_found', SOURCE_MSG.notFound);
      if (deps.inUse(id)) return refuse(reply, 409, 'source_in_use', SOURCE_MSG.inUse);
      store.remove(id);
      if (id === LEGACY_SOURCE_ID) {
        try {
          deps.onCameraRemoved?.();
        } catch {
          /* removing the camera never fails because of what listens to it */
        }
      }
      if (rec.slot !== undefined) void ingest.removed(rec.slot);
      else settled();
      audit(request, id, { action: 'delete' });
      return reply.code(204).header('Cache-Control', 'no-store').send();
    } catch (error) {
      return fail(reply, error);
    }
  });

  app.post('/api/live/sources/:id/test', SMALL, async (request, reply) => {
    try {
      const hit = deps.limiters.cameraTest.hit(limitKey(request));
      if (!hit.ok) return tooMany(reply, hit.retryAfterSec);
      const id = idOf(request);
      const rec = store.get(id);
      if (rec === null) return refuse(reply, 404, 'source_not_found', SOURCE_MSG.notFound);
      // a push source is only read; a pull test drives the spare path and so waits for the live to end
      if (rec.mode === 'pull' && deps.sessions.current() !== null) return refuse(reply, 409, 'live_busy', TEST_BUSY_LIVE);
      const spareBusy = (): boolean => (deps.tester?.busy ?? false) || (deps.sourceTester?.busy ?? false);
      const unavailable = { code: 'unavailable' as const, ok: false, at: new Date().toISOString(), hasAudio: null, codecs: [] as string[], transport: null };
      let result: Awaited<ReturnType<SourceTester['test']>>;
      if (rec.mode === 'pull' && spareBusy()) {
        result = { ...unavailable, code: 'busy' };
      } else if (rec.type === 'rtsp') {
        const asked = (request.body as { transport?: unknown } | null)?.transport;
        const setting = getSettings(deps.db, reqSurau(request)).liveCamera.transport;
        const mode = (MODES as readonly unknown[]).includes(asked) ? (asked as PullMode) : (MODES as readonly unknown[]).includes(setting) ? (setting as PullMode) : 'auto';
        result = deps.tester === null || rec.camera === undefined ? unavailable : await deps.tester.testCamera(rec.camera, mode, deps.boxIps);
      } else {
        result = deps.sourceTester === null ? unavailable : await deps.sourceTester.test(rec);
      }
      // only a pull test that reached the source or failed on the network is kept with it (a push source's state is read live)
      const keep = rec.mode === 'pull' && result.code !== 'busy' && result.code !== 'not_configured' && result.code !== 'bad_address' && result.code !== 'unavailable';
      if (keep && rec.camera !== undefined) {
        const { detail: _detail, ...plain } = result;
        store.setLastTest(id, plain, cameraPullUrl(rec.camera));
      }
      audit(request, id, { action: 'test', code: result.code });
      const message = result.detail === 'waiting' ? SOURCE_MSG.waiting : CAMERA_TEST_MSG[result.code];
      return send(reply, 200, { ...result, message });
    } catch (error) {
      return fail(reply, error);
    }
  });

  // The only two answers that hold a key: no-store, limited per session, audited as `source_key_read` and `source_key_rotate`.
  app.get('/api/live/sources/:id/ingest', SMALL, async (request, reply) => {
    try {
      const hit = deps.limiters.cameraSource.hit(limitKey(request));
      if (!hit.ok) return tooMany(reply, hit.retryAfterSec);
      const id = idOf(request);
      const rec = store.get(id);
      if (rec === null) return refuse(reply, 404, 'source_not_found', SOURCE_MSG.notFound);
      if (rec.mode !== 'push') return refuse(reply, 409, 'not_push', SOURCE_MSG.notPush);
      const out = ingest.ingestOf(id);
      if (out === null) return refuse(reply, 409, 'no_surau_address', SOURCE_MSG.noAddress);
      audit(request, id, { action: 'source_key_read' }, true);
      return send(reply, 200, out);
    } catch (error) {
      return fail(reply, error);
    }
  });

  app.post('/api/live/sources/:id/key', SMALL, async (request, reply) => {
    try {
      const hit = deps.limiters.cameraSource.hit(limitKey(request));
      if (!hit.ok) return tooMany(reply, hit.retryAfterSec);
      const id = idOf(request);
      const rec = store.get(id);
      if (rec === null) return refuse(reply, 404, 'source_not_found', SOURCE_MSG.notFound);
      if (rec.mode !== 'push') return refuse(reply, 409, 'not_push', SOURCE_MSG.notPush);
      if (deps.inUse(id)) return refuse(reply, 409, 'source_in_use', SOURCE_MSG.inUse);
      // no address, no new key: the answer would have nothing to show and the old values would stop working
      if (ingest.ingestOf(id) === null) return refuse(reply, 409, 'no_surau_address', SOURCE_MSG.noAddress);
      store.rotateKey(id);
      void ingest.rotated(id);
      audit(request, id, { action: 'source_key_rotate' });
      const out = ingest.ingestOf(id);
      if (out === null) return refuse(reply, 409, 'no_surau_address', SOURCE_MSG.noAddress);
      return send(reply, 200, out);
    } catch (error) {
      return fail(reply, error);
    }
  });

  // The opt-in for network control of an rtsp source and its profile (live:settings). The address is not touched.
  // The protocol is the one the scan chose; switching control on needs a scan that found one (409 `control_unsupported`).
  app.put('/api/live/sources/:id/control', SMALL, async (request, reply) => {
    try {
      const id = idOf(request);
      const rec = store.get(id);
      if (rec === null) return refuse(reply, 404, 'source_not_found', SOURCE_MSG.notFound);
      if (rec.type !== 'rtsp') return refuse(reply, 409, 'not_rtsp', SOURCE_MSG.notRtsp);
      let now = (await maskedOne(id))?.control;
      if (now === null || now === undefined) return refuse(reply, 409, 'not_rtsp', SOURCE_MSG.notRtsp);
      // an older app switches control on without a scan: the Box looks first (same rules as the scan route), then decides
      const b = request.body;
      if (isObj(b) && b.enabled === true && now.capability === null && rec.camera !== undefined) {
        if (deps.sessions.current() !== null) return refuse(reply, 409, 'live_running', SCAN_MSG.live);
        const hit = deps.limiters.cameraControl.hit(deviceOf(request) ?? limitKey(request));
        if (!hit.ok) return tooMany(reply, hit.retryAfterSec);
        const out = await scanAndKeep(id);
        if (!out.ok) return refuse(reply, out.status, out.code, out.message);
        audit(request, id, { action: 'control-scan', protocol: out.capability.protocol, found: out.capability.found, actions: out.capability.actions });
        now = (await maskedOne(id))?.control;
        if (now === null || now === undefined) return refuse(reply, 409, 'not_rtsp', SOURCE_MSG.notRtsp);
      }
      const merged = mergeControlSetting(request.body, now);
      if (!merged.ok) return merged.code === 'bad_setting' ? refuse(reply, 400, 'bad_setting', CONTROL_MSG.badAction) : refuse(reply, 409, 'control_unsupported', CONTROL_MSG.controlUnsupported);
      const next = merged.next;
      if (!store.setControl(id, next)) return refuse(reply, 409, 'not_rtsp', SOURCE_MSG.notRtsp);
      audit(request, id, { action: 'control-setting', enabled: next.enabled, protocol: next.protocol, applyOnLive: next.applyOnLive, wakeOnLive: next.wakeOnLive });
      return send(reply, 200, await maskedOne(id));
    } catch (error) {
      return fail(reply, error);
    }
  });

  // Build 2: the read-only capability scan of a saved rtsp source (live:settings); the host comes from the saved address
  // only. Never during a live. The answer and the audit hold no login and no raw answer of the camera.
  app.post('/api/live/sources/:id/control/scan', SMALL, async (request, reply) => {
    try {
      const id = idOf(request);
      const rec = store.get(id);
      if (rec === null) return refuse(reply, 404, 'source_not_found', SOURCE_MSG.notFound);
      if (rec.type !== 'rtsp') return refuse(reply, 409, 'not_rtsp', SOURCE_MSG.notRtsp);
      if (rec.camera === undefined) return refuse(reply, 404, 'no_camera', CAMERA_MSG.nothing);
      if (deps.sessions.current() !== null) return refuse(reply, 409, 'live_running', SCAN_MSG.live);
      const hit = deps.limiters.cameraControl.hit(deviceOf(request) ?? limitKey(request));
      if (!hit.ok) return tooMany(reply, hit.retryAfterSec);
      const out = await scanAndKeep(id);
      if (!out.ok) return refuse(reply, out.status, out.code, out.message);
      audit(request, id, { action: 'control-scan', protocol: out.capability.protocol, found: out.capability.found, actions: out.capability.actions });
      // what is KEPT with the source (a scan that finds nothing keeps an earlier good result), so the app can mirror it
      const kept = (await maskedOne(id))?.control;
      return send(reply, 200, { capability: kept?.capability ?? null, enabled: kept?.enabled ?? false });
    } catch (error) {
      return fail(reply, error);
    }
  });

  // One fixed action to the saved camera (live:control). The target is ALWAYS the saved camera's host; with the opt-in
  // off (the default) the route does not exist as far as the caller can tell and nothing is sent.
  app.post('/api/live/sources/:id/control', SMALL, async (request, reply) => {
    try {
      const id = idOf(request);
      const rec = store.get(id);
      const setting = rec === null || rec.type !== 'rtsp' ? null : ((await maskedOne(id))?.control ?? null);
      if (rec === null || rec.camera === undefined || setting === null || !setting.enabled) return refuse(reply, 404, 'control_off', 'Kawalan kamera tidak dihidupkan.');
      const hit = deps.limiters.cameraControl.hit(deviceOf(request) ?? limitKey(request));
      if (!hit.ok) return tooMany(reply, hit.retryAfterSec);
      const action = parseControlRequest(request.body);
      if (action === null) return refuse(reply, 400, 'bad_action', CONTROL_MSG.badAction);
      const host = cameraHostOf(cameraPullUrl(rec.camera));
      if (host === null) throw new CameraError(400, 'bad_address', CAMERA_MSG.badAddress);
      // a camera that a live uses is never put to rest; the saved camera (`external`) not during any live, as on its own route
      const held = deps.inUse(id) || (id === LEGACY_SOURCE_ID && deps.sessions.current() !== null);
      if (action.action === 'power' && !action.on && held) return refuse(reply, 409, 'live_running', STANDBY_LIVE);
      refuseUnsupported(setting.capability, action);
      const ctx = { login: loginOfAddress(cameraPullUrl(rec.camera)), capability: setting.capability };
      const result = action.action === 'applyProfile' ? await controller.applyProfile(host, setting.protocol, setting.profile, ctx) : await controller.send(host, setting.protocol, action, ctx);
      // what was asked and whether it was answered; never the address
      audit(request, id, { ...action, protocol: setting.protocol, sent: result.sent, confirmed: result.confirmed, ...(result.steps !== undefined ? { steps: result.steps } : {}) });
      if (action.action === 'power' && result.confirmed) await keepPower(id, action.on ? 'on' : 'standby');
      return send(reply, 200, result);
    } catch (error) {
      return fail(reply, error);
    }
  });

  // Build 2: the power state alone (live:control). One CAM_PowerInq to the saved camera, nothing else: no scan and no ONVIF
  // login, so the app can read the state again after a standby. The Box keeps what it learns with the scan.
  app.get('/api/live/sources/:id/control/power', SMALL, async (request, reply) => {
    try {
      const id = idOf(request);
      const rec = store.get(id);
      const setting = rec === null || rec.type !== 'rtsp' ? null : ((await maskedOne(id))?.control ?? null);
      if (rec === null || rec.camera === undefined || setting === null || !setting.enabled) return refuse(reply, 404, 'control_off', 'Kawalan kamera tidak dihidupkan.');
      const hit = deps.limiters.cameraControl.hit(deviceOf(request) ?? limitKey(request));
      if (!hit.ok) return tooMany(reply, hit.retryAfterSec);
      refuseUnsupported(setting.capability, { action: 'power', on: true });
      const host = cameraHostOf(cameraPullUrl(rec.camera));
      if (host === null) throw new CameraError(400, 'bad_address', CAMERA_MSG.badAddress);
      const power = await controller.powerState(host);
      await keepPower(id, power);
      return send(reply, 200, { power });
    } catch (error) {
      return fail(reply, error);
    }
  });

  // The phone pulls an rtsp source itself (hybrid topology): it reads the full address here, in memory only.
  app.get('/api/live/sources/:id/source', SMALL, async (request, reply) => {
    try {
      const hit = deps.limiters.cameraSource.hit(limitKey(request));
      if (!hit.ok) return tooMany(reply, hit.retryAfterSec);
      const id = idOf(request);
      const rec = store.get(id);
      if (rec === null) return refuse(reply, 404, 'source_not_found', SOURCE_MSG.notFound);
      if (rec.type !== 'rtsp' || rec.camera === undefined) return refuse(reply, 409, 'not_rtsp', SOURCE_MSG.notRtsp);
      // a source switched off is not offered, so its address is not given out either
      if (!rec.enabled) return refuse(reply, 409, 'camera_off', LIVE_MSG.cameraOff);
      // the "camera in use" rule of the old route (`GET /api/live/camera/source`), applied per source: while a live holds
      // this source only the device that pulls it gets the address; any other source during a live is the starter's alone
      try {
        deps.sessions.cameraAddressFor?.(deviceOf(request) ?? null, id);
      } catch (error) {
        if (!(error instanceof LiveError)) throw error;
        audit(request, id, { action: 'source-refused', device: deviceOf(request) ?? null, code: error.code });
        return refuse(reply, error.status, error.code, error.message);
      }
      audit(request, id, { action: 'source-read', device: deviceOf(request) ?? null }, true);
      return send(reply, 200, { url: cameraPullUrl(rec.camera) });
    } catch (error) {
      return fail(reply, error);
    }
  });
}
