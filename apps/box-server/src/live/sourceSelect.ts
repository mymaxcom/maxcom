import type { VideoSourceKind } from '@surau/core';
import { LEGACY_SOURCE_ID, srtUrlSecrets } from '@surau/core';
import { cameraPullUrl, cameraSecrets } from './camera.ts';
import type { CameraRecord, CameraTestResult } from './camera.ts';
import { SLOT_PATH } from './sourceIngest.ts';
import type { SourceStore } from './sourceStore.ts';

/**
 * Which saved source a live pulls, and how MediaMTX is told to pull it (plan 2026.12.1, Task 9). The sessions ask this
 * file; they hold no knowledge of source kinds. A password or key appears only inside the patch handed to MediaMTX and
 * in the `secrets` list the log redactor receives. It is never returned in a name, a state or an error.
 */

/** The slice of the camera store the sessions use (the same shape as `CameraSource` in sessions.ts). */
export interface CameraSlice {
  get(): CameraRecord | null;
  readonly lastTest: CameraTestResult | null;
}

export interface SourceLookup {
  /** One saved source as a camera slice; null = not found. */
  camera(id: string): CameraSlice | null;
  /** The patch for `surau-cam` and the values the log must never show; null = not found. */
  pull(id: string, transport: 'tcp' | 'udp'): { patch: Record<string, unknown>; secrets: string[] } | null;
  /** The name of the source; '' when it is not found. */
  name(id: string): string;
  /** "Tawarkan sumber ini": false when the source is not found. */
  offered(id: string): boolean;
  /** What the admin added the source as; null when not found. Optional: a test double may omit it (read as a camera). */
  kind?(id: string): VideoSourceKind | null;
  /**
   * What the Box last learned of a saved source without touching it: `resting` (the camera was last put to rest),
   * `unreachable` (the last test failed) or null (nothing known against it, or not found). Optional: a test double may omit it.
   */
  hint?(id: string): 'resting' | 'unreachable' | null;
}

export const RTSP_PORT = 8554;
const BOX_USER = 'box';

/** What the single camera has always been pulled with: its address, kept on for the whole live, over `transport`. */
export function legacyPull(camera: CameraSlice, transport: 'tcp' | 'udp'): { patch: Record<string, unknown>; secrets: string[] } | null {
  const record = camera.get();
  if (record === null) return null;
  const url = cameraPullUrl(record);
  return { patch: { source: url, sourceOnDemand: false, rtspTransport: transport }, secrets: cameraSecrets({ ...record, url }) };
}

/** The camera test of a source says whether the box can pass its pictures on (H.264) and whether it has sound. */
export function sourceLookup(store: SourceStore, boxLogin: () => { user: string; pass: string }): SourceLookup {
  return {
    camera(id) {
      const rec = store.get(id);
      if (rec === null) return null;
      return {
        // a push source has no address of its own: the live reads it back from its slot, so a placeholder stands in for "saved"
        get: () => store.get(id)?.camera ?? (rec.mode === 'push' && rec.slot !== undefined ? { url: `rtsp://127.0.0.1:${RTSP_PORT}/${SLOT_PATH(rec.slot)}` } : null),
        get lastTest() {
          return store.get(id)?.lastTest ?? null;
        },
      };
    },
    pull(id, transport) {
      const rec = store.get(id);
      if (rec === null) return null;
      if (rec.mode === 'push') {
        if (rec.slot === undefined) return null;
        const login = boxLogin();
        const url = `rtsp://${encodeURIComponent(login.user)}:${encodeURIComponent(login.pass)}@127.0.0.1:${RTSP_PORT}/${SLOT_PATH(rec.slot)}`;
        // the box reads its own slot over loopback and over TCP: no other transport is meaningful there
        return { patch: { source: url, sourceOnDemand: false, rtspTransport: 'tcp' }, secrets: [login.pass, encodeURIComponent(login.pass)] };
      }
      if (rec.camera === undefined) return null;
      if (rec.type === 'srt') {
        return { patch: { source: rec.camera.url, sourceOnDemand: false }, secrets: [...cameraSecrets(rec.camera), ...srtUrlSecrets(rec.camera.url)] };
      }
      return legacyPull({ get: () => rec.camera ?? null, lastTest: rec.lastTest }, transport);
    },
    name: (id) => store.get(id)?.name ?? '',
    kind: (id) => store.get(id)?.kind ?? null,
    offered: (id) => store.get(id)?.enabled === true,
    hint(id) {
      const rec = store.get(id);
      if (rec === null) return null;
      if (rec.camera?.control?.capability?.power === 'standby') return 'resting';
      return rec.lastTest !== null && !rec.lastTest.ok ? 'unreachable' : null;
    },
  };
}

/**
 * Why a start or a switch to a source is refused, or null when it may go on. `camera` is the slice of that source (null
 * = not saved), `offered` its "Tawarkan" switch, `settingsOn` the old "Kamera luaran" setting that still rules `external`.
 */
export function sourceRefusal(id: string, camera: CameraSlice | null, offered: boolean, settingsOn: boolean): 'source_not_found' | 'camera_off' | 'camera_not_set' | null {
  if (id === LEGACY_SOURCE_ID) {
    if (!settingsOn) return 'camera_off';
    return camera?.get() == null ? 'camera_not_set' : null;
  }
  if (camera === null) return 'source_not_found';
  if (!offered) return 'camera_off';
  return camera.get() == null ? 'camera_not_set' : null;
}
