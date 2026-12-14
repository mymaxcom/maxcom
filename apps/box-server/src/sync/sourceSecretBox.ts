import type { DatabaseSync } from 'node:sqlite';
import { CAMERA_PASSWORD_MASK, LEGACY_SOURCE_ID } from '@surau/core';
import type { VideoSourceInput } from '@surau/core';
import { CameraError } from '../live/camera.ts';
import type { SourceRecord, SourceStore } from '../live/sourceStore.ts';
import { LOCAL_SURAU_ID } from '../tenant.ts';
import { setBoxMergedFeature } from './agent.ts';
import { openFromCloud, relayAad } from './cameraRelayCrypto.ts';
import { openSignedRelay, RelayUnproven } from './relaySignature.ts';
import { cleanSourceBackup, sourceBackupOf, sourceBackupsOf } from './sourceSecretCloud.ts';
import type { SourceBackup } from './sourceSecretCloud.ts';
import { loadSyncKey } from './syncKey.ts';

/**
 * The box's side of the video source backup and relay (plan 2026.12.1, Task 10; cloud side: `sourceSecretCloud.ts`
 * and `sourceRelayCloud.ts`). It rides the moments the saved camera's sync already uses and adds no timer of its own:
 *
 *  - After a source is saved, changed or removed through the box routes (or a relayed change was applied) the box sends
 *    the whole list (`PUT /api/sync/source-secret`) as backup records: never a password, passphrase, stream id or
 *    inbound key. The change is first marked pending (`sync_state`) and the mark is cleared only when the cloud
 *    confirmed. While a mark is set the box never restores.
 *  - A box with no source of its own (a replaced box) asks the cloud once after it starts. What comes back is saved
 *    through the box's own `SourceStore` (so it passes the same rules), only where nothing is saved under that id or
 *    name, and every secret is asked for again: a pull source with a password is marked `secretNeeded`, a push source
 *    gets a NEW key here and is marked `secretNeeded`.
 *  - The saved camera `external` (N2) rides this path only after the cloud said `merged: true` (the answer of a plain
 *    probe, or of a read with `?merged=1`; an older cloud never says it). Until then, and whenever a cloud refuses the
 *    merged list (it was put back), the box sends the plain list and the camera keeps its own backup (`cameraSecretBox.ts`).
 *    The flag is `sync_state.source_merged`. A restore still hands the camera to the camera's own restore.
 *  - A cloud that answers 404 to the new routes is an older cloud: nothing is lost here, the mark stays, and the
 *    cloud is asked again only after six hours.
 *  - One relayed message is one source, sealed to this box. The box applies a number once, only above the last it
 *    applied, only when the sealed text names the source the cloud filed it under, and never for a source a live uses
 *    (acknowledged `refused`, code `in_use`).
 *  - The sealed text must also carry the signature of an enrolled phone of this surau whose person holds
 *    `live:settings` (`relaySignature.ts`): the cloud has the box's public key and could seal a change itself. Anything
 *    else, an older app's unsigned message included, is refused with the one code `unsigned`.
 *  - Nothing here logs an address, a name, a login or a key. A failure is a short fixed reason.
 */

export type SourceSecretOutcome = 'stored' | 'restored' | 'none' | 'skipped' | 'unsupported' | 'failed';
export type SourceRelayOutcome = 'none' | 'applied' | 'refused' | 'rejected' | 'skipped' | 'unsupported' | 'failed';

export interface SourceSecretDeps {
  db: DatabaseSync;
  dataDir: string;
  now: () => Date;
  store: SourceStore;
  /** True while a live holds the source as a picture or for its sound. */
  inUse?: ((id: string) => boolean) | undefined;
  boxId?: string | undefined;
  /** Linked to a cloud and `cloudSync` on. */
  linked: () => boolean;
  /** One request to the cloud: status and the (size-capped) JSON body only; null when it did not get through. */
  call: (method: 'GET' | 'PUT' | 'POST', body: unknown, path: string) => Promise<{ status: number; json: Record<string, unknown> } | null>;
  /** Wakes an asleep cloud (the sync agent's signed call). */
  wake?: (() => Promise<unknown>) | undefined;
  /**
   * Called after the saved sources changed here WITHOUT passing a local route: a relayed change was applied, or sources
   * were restored from the cloud. The box makes MediaMTX match them (its users, keys and RTMP listener). `removedSlot` is
   * the slot of a push source that was deleted (its running connection is ended too). Never throws into the sync.
   */
  onChanged?: ((removedSlot?: number) => void) | undefined;
}

const BACKUP_PATH = '/api/sync/source-secret';
const RELAY_PATH = '/api/sync/source-relay';
const PENDING_KEY = 'source_secret_pending';
const SYNCED_KEY = 'source_secret_synced';
const MERGED_KEY = 'source_merged';
const RELAY_SEQ_KEY = 'source_relay_seq';
const RELAY_RESULT_KEY = 'source_relay_result';
/** An older cloud is not asked again for this long. */
const UNSUPPORTED_WAIT_MS = 6 * 3_600_000;
const RELAY_ROUND_MAX = 8;
const ROW_ID_RE = /^(external|s[a-z0-9]{8}|new[0-9]{1,12})$/;
const REAL_ID_RE = /^s[a-z0-9]{8}$/;
const SOURCE_KEYS = new Set(['id', 'name', 'kind', 'type', 'url', 'username', 'password', 'enabled']);

const isRec = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** The codes a box may answer with: a fixed vocabulary, never the text of what failed. */
const CODES: Record<string, string> = {
  bad_address: 'bad_address',
  bad_login: 'bad_login',
  password_again: 'password_again',
  bad_name: 'bad_name',
  name_taken: 'name_taken',
  sources_full: 'sources_full',
  source_not_found: 'not_found',
  not_found: 'not_found',
  in_use: 'in_use',
  unreadable: 'unreadable',
  unsigned: 'unsigned',
};

/**
 * Saves what a backup (or a store move) carries, where nothing is saved under that id or name yet. Every secret is asked
 * for again. Never replaces, changes or removes a saved source, never throws; stops at the eighth source.
 */
export function restoreSources(store: SourceStore, list: readonly SourceBackup[]): { created: number } {
  let created = 0;
  for (const b of list) {
    if (b.id === LEGACY_SOURCE_ID) continue;
    const have = store.list();
    if (have.some((s) => s.id === b.id || s.name.toLowerCase() === b.name.toLowerCase())) continue;
    const input: VideoSourceInput = b.mode === 'push'
      ? { name: b.name, kind: b.kind, type: b.type, enabled: b.enabled }
      : { name: b.name, kind: b.kind, type: b.type, enabled: b.enabled, url: b.url, ...(b.username !== undefined ? { username: b.username } : {}) };
    try {
      store.create(input, { secretNeeded: b.mode === 'push' || b.hasPassword });
      created += 1;
    } catch (error) {
      if (error instanceof CameraError && error.code === 'sources_full') break;
    }
  }
  return { created };
}

/** The cloud's answer to a merged list shows it does not know the merged list: no such route, or stored without saying `merged: true`. */
function cloudLacksMerged(r: { status: number; json: Record<string, unknown> }): boolean {
  return r.status === 404 || (r.status >= 200 && r.status < 300 && r.json.merged !== true);
}

/** The same source as a create message says: same kind, type, address and login (the stored password stands for the one sent). */
function sameCreate(have: SourceRecord, f: Record<string, unknown>): boolean {
  if (f.kind !== have.kind || f.type !== have.type || (f.enabled !== undefined && f.enabled !== have.enabled)) return false;
  return !addressChanged(have, f);
}

/** Typing back what is stored (or shown: dots for the password) is no change, as on the Wi-Fi route. */
function addressChanged(have: SourceRecord, f: Record<string, unknown>): boolean {
  const cam = have.camera;
  const shown = sourceBackupOf(have);
  if (f.url !== undefined && f.url !== shown.url && (cam === undefined || f.url !== cam.url)) return true;
  if (f.username !== undefined && f.username !== (shown.username ?? '') && f.username !== (cam?.username ?? '')) return true;
  if (f.password !== undefined) {
    const same = f.password === CAMERA_PASSWORD_MASK || f.password === (cam?.password ?? '') || (f.password === '' && !shown.hasPassword);
    if (!same) return true;
  }
  return false;
}

export class SourceSecretSync {
  private readonly o: SourceSecretDeps;
  private bootDone = false;
  private busy: Promise<SourceSecretOutcome> | null = null;
  private relayBusy = false;
  private pushBlockedUntil = 0;
  private relayBlockedUntil = 0;

  constructor(o: SourceSecretDeps) {
    this.o = o;
    // what the box tells the cloud follows its own merged flag
    try {
      setBoxMergedFeature(this.merged());
    } catch {
      /* the flag is read again at the next change */
    }
  }

  private stateGet(key: string): string | null {
    const r = this.o.db.prepare('SELECT value FROM sync_state WHERE key = ?').get(key);
    return r === undefined || r.value === null ? null : String(r.value);
  }

  private stateSet(key: string, value: string): void {
    this.o.db.prepare('INSERT INTO sync_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, value);
  }

  private pending(): boolean {
    return this.stateGet(PENDING_KEY) !== null;
  }

  private setPending(on: boolean): void {
    if (on) this.stateSet(PENDING_KEY, this.o.now().toISOString());
    else this.o.db.prepare('DELETE FROM sync_state WHERE key = ?').run(PENDING_KEY);
  }

  private blocked(until: number): boolean {
    return this.o.now().getTime() < until;
  }

  private told(removedSlot?: number): void {
    try {
      this.o.onChanged?.(removedSlot);
    } catch {
      /* what listens never stops the sync */
    }
  }

  /** The cloud said it takes the saved camera on this path (and has not refused it since). */
  merged(): boolean {
    return this.stateGet(MERGED_KEY) === '1';
  }

  private setMerged(on: boolean): void {
    if (on) this.stateSet(MERGED_KEY, '1');
    else this.o.db.prepare('DELETE FROM sync_state WHERE key = ?').run(MERGED_KEY);
    setBoxMergedFeature(on);
  }

  private backups(merged: boolean = this.merged()): SourceBackup[] {
    return sourceBackupsOf(this.o.store.list(), { external: merged });
  }

  /** False while the sealed list cannot be read as it is (a locked file, a newer build, a damaged file). */
  private listReadable(): boolean {
    const f = this.o.store.fileState();
    return f === 'ok' || f === 'none';
  }

  /** Called after a source was saved, changed or removed here: marks the change and tries to deliver it. Never throws. */
  changed(): Promise<SourceSecretOutcome> {
    try {
      this.setPending(true);
    } catch {
      return Promise.resolve('failed');
    }
    return this.push().then((first) => (first === 'stored' && this.pending() ? this.push() : first));
  }

  /** Makes the cloud match this box. Clears the pending mark on success. */
  push(): Promise<SourceSecretOutcome> {
    if (this.busy !== null) return this.busy;
    const run = (async (): Promise<SourceSecretOutcome> => {
      try {
        if (!this.o.linked()) return 'skipped';
        if (this.blocked(this.pushBlockedUntil)) return 'skipped';
        // a list that cannot be read now reads as empty: sending it would wipe the cloud's rows; the mark stays
        if (!this.listReadable()) return 'failed';
        let sentMerged = this.merged();
        let list = this.backups(sentMerged);
        const send = async (): Promise<{ status: number; json: Record<string, unknown> } | null> => {
          let r = await this.o.call('PUT', sentMerged ? { sources: list, merged: true } : { sources: list }, BACKUP_PATH);
          if ((r === null || r.status === 503) && this.o.wake !== undefined) {
            await this.o.wake().catch(() => undefined);
            r = await this.o.call('PUT', sentMerged ? { sources: list, merged: true } : { sources: list }, BACKUP_PATH);
          }
          return r;
        };
        let res = await send();
        // a cloud that does not know the merged list (it was put back to an older build) answers 404, or 2xx without `merged: true`:
        // only then is the flag cleared. A 400 is also what a real data problem answers (same code), so it clears the flag only
        // when the plain list that follows is stored by a cloud that does not say `merged: true`
        if (sentMerged && res !== null && (res.status === 400 || cloudLacksMerged(res))) {
          const unknown = cloudLacksMerged(res);
          sentMerged = false;
          list = this.backups(false);
          if (unknown) this.setMerged(false);
          res = await send();
          if (!unknown && res !== null && res.status >= 200 && res.status < 300 && res.json.merged !== true) this.setMerged(false);
        }
        if (res === null) return 'failed';
        if (res.status === 404) {
          // an older cloud has no such route: nothing is lost, and it is asked again later
          this.pushBlockedUntil = this.o.now().getTime() + UNSUPPORTED_WAIT_MS;
          return 'unsupported';
        }
        if (res.status < 200 || res.status >= 300) return 'failed';
        // the handshake: a plain answer that says `merged: true` comes from a cloud that knows the one path
        if (!sentMerged && res.json.merged === true) {
          this.setMerged(true);
          if (this.o.store.get(LEGACY_SOURCE_ID) !== null) {
            sentMerged = true;
            list = this.backups(true);
            const again = await send();
            if (again === null || again.status < 200 || again.status >= 300 || again.json.merged !== true) {
              // not taken after all: back to the plain list, which was stored a moment ago; the flag goes only when the cloud
              // does not know the merged list (a refusal or a failed try keeps it, and the mark stays for the next try)
              if (again !== null && cloudLacksMerged(again)) this.setMerged(false);
              sentMerged = false;
              list = this.backups(false);
            }
          }
        }
        this.stateSet(SYNCED_KEY, '1');
        // the list may have changed while the request was out: the mark stays then, and the next try sends it
        if (JSON.stringify(this.backups(sentMerged)) === JSON.stringify(list) && this.merged() === sentMerged) this.setPending(false);
        return 'stored';
      } catch {
        return 'failed';
      }
    })().finally(() => {
      this.busy = null;
    });
    this.busy = run;
    return run;
  }

  /** A box with no source of its own asks the cloud for its surau's backup. Never throws. */
  async restore(): Promise<SourceSecretOutcome> {
    try {
      if (!this.o.linked()) return 'skipped';
      if (this.pending() || this.backups().length > 0) return 'skipped';
      if (this.blocked(this.pushBlockedUntil)) return 'skipped';
      // an empty list that is only unreadable is not a box with no source
      if (!this.listReadable()) return 'failed';
      const ask = (): Promise<{ status: number; json: Record<string, unknown> } | null> => this.o.call('GET', undefined, `${BACKUP_PATH}?merged=1`);
      let res = await ask();
      if ((res === null || res.status === 503) && this.o.wake !== undefined) {
        await this.o.wake().catch(() => undefined);
        res = await ask();
      }
      if (res === null) return 'failed';
      if (res.status === 404) {
        this.pushBlockedUntil = this.o.now().getTime() + UNSUPPORTED_WAIT_MS;
        return 'unsupported';
      }
      if (res.status !== 200 || !Array.isArray(res.json.sources)) return 'failed';
      // a source saved by hand while the request was out wins
      if (this.pending() || this.backups().length > 0) return 'skipped';
      const list: SourceBackup[] = [];
      if (res.json.merged === true) this.setMerged(true);
      for (const item of res.json.sources) {
        const c = cleanSourceBackup(item, { external: true });
        if (c !== null) list.push(c);
      }
      this.stateSet(SYNCED_KEY, '1');
      if (list.length === 0) return 'none';
      const { created } = restoreSources(this.o.store, list);
      // the new ids differ from the backed up ones: the cloud is made equal to this box
      if (created > 0) {
        this.setPending(true);
        void this.push();
        this.told();
      }
      return 'restored';
    } catch {
      return 'failed';
    }
  }

  /**
   * Once after start, a box already in step with its cloud asks (a read, nothing written) whether the cloud now takes the
   * merged list: a cloud that was upgraded since the last change. The answer sets the flag, and a saved camera is sent on the
   * one path at once. Never throws.
   */
  private async probe(): Promise<void> {
    try {
      if (this.merged()) return;
      const res = await this.o.call('GET', undefined, `${BACKUP_PATH}?merged=1`);
      if (res === null || res.status !== 200 || res.json.merged !== true) return;
      this.setMerged(true);
      if (this.o.store.get(LEGACY_SOURCE_ID) !== null) {
        this.setPending(true);
        await this.push();
      }
    } catch {
      /* the next start asks again */
    }
  }

  /** One timer round of the camera sync: deliver a pending change, else (once after start) push existing sources or restore missing ones. */
  async tick(): Promise<void> {
    try {
      if (!this.o.linked()) return;
      if (this.pending()) {
        await this.push();
        return;
      }
      if (this.bootDone) return;
      // already in step with this cloud (a flag from an earlier start): no request at all
      if (this.stateGet(SYNCED_KEY) !== null) {
        this.bootDone = true;
        await this.probe();
        return;
      }
      const out = this.backups().length > 0 ? await this.push() : await this.restore();
      if (out !== 'failed') this.bootDone = true;
    } catch {
      /* the next round tries again */
    }
  }

  // ---- a change sent through the cloud (set from anywhere) -------------------------------------------------------

  /** Looks for waiting changes (one request each, at most eight) at the moments the camera relay is looked at. */
  async relayAll(): Promise<void> {
    for (let i = 0; i < RELAY_ROUND_MAX; i++) {
      const out = await this.relayPoll();
      if (out !== 'applied' && out !== 'refused') return;
    }
  }

  /**
   * Asks the cloud whether a source change sealed for this box waits, opens it with the box's own key, applies it
   * through the same `SourceStore` rules as the Wi-Fi form, and answers the cloud with the masked result. A number at
   * or below the last applied one is never applied again. It never wakes the cloud. Never throws.
   */
  async relayPoll(): Promise<SourceRelayOutcome> {
    if (this.relayBusy) return 'skipped';
    this.relayBusy = true;
    try {
      return await this.relayRun();
    } catch {
      return 'failed';
    } finally {
      this.relayBusy = false;
    }
  }

  private async relayRun(): Promise<SourceRelayOutcome> {
    if (!this.o.linked() || this.o.boxId === undefined) return 'skipped';
    if (this.blocked(this.relayBlockedUntil)) return 'skipped';
    const res = await this.o.call('GET', undefined, RELAY_PATH);
    if (res === null) return 'failed';
    if (res.status === 404) {
      // a cloud that has the route says `none`; any other 404 is an older cloud, asked again only after hours
      if (res.json.code === 'none') return 'none';
      this.relayBlockedUntil = this.o.now().getTime() + UNSUPPORTED_WAIT_MS;
      return 'unsupported';
    }
    if (res.status !== 200) return 'failed';
    const { seq, op, boxId, sourceId, sealed } = res.json;
    if (typeof seq !== 'number' || !Number.isSafeInteger(seq) || seq < 1 || (op !== 'put' && op !== 'delete') || boxId !== this.o.boxId) return 'rejected';
    if (typeof sourceId !== 'string' || !ROW_ID_RE.test(sourceId)) return 'rejected';
    const last = Number(this.stateGet(RELAY_SEQ_KEY) ?? '0');
    if (seq < last) {
      // numbered before a change this box already applied: refused and said so, nothing applied or remembered
      await this.relayAck({ seq, ok: false, code: 'stale' });
      return 'refused';
    }
    if (seq === last) {
      // applied before and the answer did not get through: say the same thing again, change nothing
      let prev: Record<string, unknown> = {};
      try {
        const v: unknown = JSON.parse(this.stateGet(RELAY_RESULT_KEY) ?? '{}');
        if (isRec(v)) prev = v;
      } catch {
        prev = {};
      }
      if (prev.seq !== seq) return 'rejected';
      await this.relayAck({ seq, ok: prev.ok === true, ...(typeof prev.code === 'string' ? { code: prev.code } : {}), ...(isRec(prev.display) ? { display: prev.display } : {}) });
      return prev.ok === true ? 'applied' : 'refused';
    }

    let ok = false;
    let code: string | undefined;
    let display: SourceBackup | undefined;
    let removedSlot: number | undefined;
    try {
      const done = this.apply(seq, op, sourceId, sealed);
      ok = true;
      display = done.display;
      removedSlot = done.removedSlot;
    } catch (error) {
      // the list cannot be read or written just now: the number is not spent, the same message is tried again next round
      if (error instanceof CameraError && error.code === 'sources_unavailable') return 'failed';
      // no phone proved this message: refused, and its number is not kept (the cloud chose it)
      if (error instanceof RelayUnproven) {
        await this.relayAck({ seq, ok: false, code: error.code });
        return 'refused';
      }
      code = error instanceof CameraError ? (CODES[error.code] ?? 'error') : 'error';
    }
    // the number is kept before the answer goes, so a lost answer cannot make the same value apply twice
    this.stateSet(RELAY_SEQ_KEY, String(seq));
    this.stateSet(RELAY_RESULT_KEY, JSON.stringify({ seq, ok, ...(code !== undefined ? { code } : {}), ...(display !== undefined ? { display } : {}) }));
    await this.relayAck({ seq, ok, ...(code !== undefined ? { code } : {}), ...(display !== undefined ? { display } : {}) });
    if (ok) {
      // MediaMTX learns of the change at once (a new push source gets its user and the listener; a deleted one loses them)
      this.told(removedSlot);
      void this.changed();
    }
    return ok ? 'applied' : 'refused';
  }

  /** Opens and applies one message. Returns the masked source after a put, and the slot of a deleted push source; throws a `CameraError` with a fixed code. */
  private apply(seq: number, op: 'put' | 'delete', rowId: string, sealed: unknown): { display?: SourceBackup; removedSlot?: number } {
    const bad = (): CameraError => new CameraError(400, 'unreadable', 'unreadable');
    const unsigned = (): CameraError => new RelayUnproven('unsigned');
    const key = loadSyncKey(this.o.dataDir);
    if (key === null || typeof sealed !== 'string' || this.o.boxId === undefined) throw new RelayUnproven('unreadable');
    let text: string;
    try {
      text = openFromCloud(key.privateJwk, sealed, relayAad(this.o.boxId, seq));
    } catch {
      throw new RelayUnproven('unreadable');
    }
    // only a change signed by a phone of this surau that may change live settings; the signed body binds number, box and op
    const signed = openSignedRelay(this.o.db, 'source', text, key.publicJwk);
    if (signed === null) throw unsigned();
    const plain = signed.body;
    if (plain.seq !== seq || plain.boxId !== this.o.boxId || plain.op !== op) throw unsigned();
    if (!isRec(plain.source)) throw bad();
    const src = plain.source;
    for (const k of Object.keys(src)) if (!SOURCE_KEYS.has(k)) throw bad();
    const id = src.id;
    if (id !== undefined && typeof id !== 'string') throw bad();
    // the sealed text must name the source the cloud filed it under (a new source has no id and is filed under `new<n>`)
    if (REAL_ID_RE.test(rowId) || rowId === LEGACY_SOURCE_ID ? id !== rowId : id !== undefined) throw bad();
    const store = this.o.store;
    // the saved camera (N2): the same checks as any source; the phone's signature above is what proves it
    // only once the cloud has said it takes the camera on this path (an older cloud never files it, and a box that has not learned it refuses)
    if (id === LEGACY_SOURCE_ID) {
      if (!this.merged()) throw new CameraError(400, 'bad_request', 'bad request');
      return this.applyCamera(op, src, signed.deviceId);
    }

    if (op === 'delete') {
      if (id === undefined) throw bad();
      if (store.get(id) === null) throw new CameraError(404, 'source_not_found', 'not found');
      if (this.o.inUse?.(id) === true) throw new CameraError(409, 'in_use', 'in use');
      const slot = store.get(id)?.slot;
      store.remove(id);
      this.audit(id, 'remove', signed.deviceId);
      return slot === undefined ? {} : { removedSlot: slot };
    }

    const fields: Record<string, unknown> = {};
    for (const k of ['name', 'kind', 'type', 'url', 'username', 'password', 'enabled']) if (src[k] !== undefined) fields[k] = src[k];
    let saved;
    if (id === undefined) {
      // a create played again after it was applied (the process stopped before the number was kept) is the same source
      const twin = typeof fields.name === 'string' ? store.list().find((s) => s.name.toLowerCase() === (fields.name as string).trim().toLowerCase()) : undefined;
      saved = twin !== undefined && sameCreate(twin, fields) ? twin : store.create(fields as unknown as VideoSourceInput);
    } else {
      const have = store.get(id);
      if (have === null) throw new CameraError(404, 'source_not_found', 'not found');
      // the address, the login and the key stay while a live uses the source; the name and "Tawarkan" may change
      if (addressChanged(have, fields) && this.o.inUse?.(id) === true) throw new CameraError(409, 'in_use', 'in use');
      // switching a push source off removes its slot user and kicks the sender: the picture of the live would be cut
      if (have.mode === 'push' && have.enabled && fields.enabled === false && this.o.inUse?.(id) === true) throw new CameraError(409, 'in_use', 'in use');
      saved = store.update(id, fields as Partial<VideoSourceInput>);
    }
    this.audit(saved.id, id === undefined ? 'create' : 'update', signed.deviceId);
    return { display: sourceBackupOf(saved) };
  }

  /** A signed change to the saved camera `external`, through the camera's own store (its address and login rules) and the source store (name, "offered"). */
  private applyCamera(op: 'put' | 'delete', src: Record<string, unknown>, deviceId: string): { display?: SourceBackup } {
    const store = this.o.store;
    const cameraStore = store.legacy();
    if (op === 'delete') {
      if (this.o.inUse?.(LEGACY_SOURCE_ID) === true) throw new CameraError(409, 'in_use', 'in use');
      if (store.get(LEGACY_SOURCE_ID) === null) throw new CameraError(404, 'source_not_found', 'not found');
      cameraStore.clear();
      this.audit(LEGACY_SOURCE_ID, 'remove', deviceId);
      return {};
    }
    const have = store.get(LEGACY_SOURCE_ID);
    const fields: Record<string, unknown> = {};
    for (const k of ['name', 'url', 'username', 'password', 'enabled']) if (src[k] !== undefined) fields[k] = src[k];
    if (fields.url !== undefined && typeof fields.url !== 'string') throw new CameraError(400, 'unreadable', 'unreadable');
    const addressGiven = fields.url !== undefined || fields.username !== undefined || fields.password !== undefined;
    if (have === null && typeof fields.url !== 'string') throw new CameraError(404, 'source_not_found', 'not found');
    if (have !== null && addressGiven && addressChanged(have, fields) && this.o.inUse?.(LEGACY_SOURCE_ID) === true) throw new CameraError(409, 'in_use', 'in use');
    // a refused part (the name, the offered switch) leaves the camera exactly as it was: the address goes back when the rest throws
    const before = addressGiven ? cameraStore.snapshotRaw() : null;
    let saved: SourceRecord | null;
    try {
      if (addressGiven) {
        cameraStore.save({
          url: typeof fields.url === 'string' ? fields.url : (have?.camera?.url ?? ''),
          ...(typeof fields.username === 'string' ? { username: fields.username } : {}),
          ...(typeof fields.password === 'string' ? { password: fields.password } : {}),
        });
      }
      const rest: Partial<VideoSourceInput> = {};
      if (fields.name !== undefined) rest.name = fields.name as string;
      if (fields.enabled !== undefined) rest.enabled = fields.enabled as boolean;
      saved = Object.keys(rest).length > 0 ? store.update(LEGACY_SOURCE_ID, rest) : store.get(LEGACY_SOURCE_ID);
      if (saved === null) throw new CameraError(404, 'source_not_found', 'not found');
    } catch (error) {
      if (addressGiven) {
        try {
          cameraStore.restoreRaw(before);
        } catch {
          /* the first error is the one that matters */
        }
      }
      throw error;
    }
    this.audit(LEGACY_SOURCE_ID, have === null ? 'create' : 'update', deviceId);
    return { display: sourceBackupOf(saved) };
  }

  private audit(id: string, action: string, deviceId: string): void {
    try {
      this.o.db
        .prepare('INSERT INTO change_log (surau_id, at, actor, entity, entity_id, before_json, after_json, device_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
        .run(LOCAL_SURAU_ID, this.o.now().toISOString(), 'cloud-relay', 'live-source', id, null, JSON.stringify({ action }), deviceId);
    } catch {
      /* the history never stops a change */
    }
  }

  private async relayAck(body: { seq: number; ok: boolean; code?: string; display?: unknown }): Promise<void> {
    await this.o.call('POST', body.ok ? { seq: body.seq, ok: true, ...(body.display !== undefined ? { display: body.display } : {}) } : { seq: body.seq, ok: false, code: body.code ?? 'error' }, `${RELAY_PATH}/ack`);
  }
}
