import { randomInt } from 'node:crypto';
import { isIP } from 'node:net';
import { VIDEO_SOURCES_MAX } from '@surau/core';
import type { VideoSourceIngest, VideoSourceState } from '@surau/core';
import { mediamtxPasswordHash } from './mediamtx.ts';
import type { MediamtxApi } from './mediamtx.ts';
import type { SourceRecord, SourceStore } from './sourceStore.ts';

/**
 * Inbound slots of the saved push sources (plan 2026.12.1, Task 6). Each push source owns one MediaMTX path
 * `surau-src-<n>` and one user `src<n>` whose only permission is to publish on that path; the user exists only while the
 * source is saved and offered. Keys reach MediaMTX hashed, through its loopback API only: not in its file, not in a log,
 * not in an error text.
 *
 * `reconcile` compares the saved sources with what MediaMTX holds and changes the difference, narrowing first (users,
 * stray users, the listener when it is on the wrong address) and widening last (passphrase, user, then the listener). A
 * step that fails stops the pass before anything is widened and the pass is tried again after a pause.
 *
 * The RTMP listener (TCP 1935) is switched on only while a saved RTMP source is offered and only on the one surau address.
 * With no single address it stays off. Switching it at run time cuts a running reader for seconds (bench check I3), so
 * while a live is open the change is owed: it is applied by this class when the live ends (it polls `liveOpen`).
 */

export const SLOT_PATH = (n: number): string => `surau-src-${n}`;
export const SLOT_USER = (n: number): string => `src${n}`;
export const RTMP_PORT = 1935;
const SRT_PORT = 8890;

/** The calls of the MediaMTX client this class needs (tests give a fake). */
export type IngestApi = Pick<MediamtxApi, 'authUserAdd' | 'authUserRemove' | 'pathsPatch' | 'globalPatch' | 'globalGet' | 'connsOf' | 'kickPublisher' | 'pathGet'>;

export interface SourceIngestOptions {
  api: () => IngestApi | null;
  store: Pick<SourceStore, 'list' | 'get' | 'secrets' | 'fileState'>;
  /** The surau address in the form the media sockets bind to (`mediaBindHost`): an IP, brackets for IPv6, '' when there is no single one. */
  lanHost: () => string;
  liveOpen: () => boolean;
  log: (line: string) => void;
  /** Receives every key and passphrase held, so the log redactor of the box knows them. */
  redact?: (values: string[]) => void;
  now?: () => number;
  /** First pause before a failed pass is tried again (doubles up to twelve times this). */
  retryMs?: number;
  /** How often a wrong-protocol publisher on an slot is looked for, while one could exist. */
  watchMs?: number;
  /** How often an owed listener change looks at whether the live has ended. */
  owedPollMs?: number;
}

const WINDOW_MS = 60_000;
const WRONG_KEY_LIMIT = 20;
const REFUSED = /\[(?:RTMP|SRT)\].*authenticat/i;
const ALNUM = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
const BLOCKER_LENGTH = 24;

interface HeldUser {
  pass: string;
  permissions: unknown;
  ips: unknown;
}

function readUsers(v: unknown): Map<string, HeldUser> {
  const out = new Map<string, HeldUser>();
  if (!Array.isArray(v)) return out;
  for (const x of v) {
    const u = x as { user?: unknown; pass?: unknown; permissions?: unknown; ips?: unknown } | null;
    if (u !== null && typeof u === 'object' && typeof u.user === 'string') out.set(u.user, { pass: typeof u.pass === 'string' ? u.pass : '', permissions: u.permissions, ips: u.ips });
  }
  return out;
}

function sameUser(held: HeldUser | undefined, before: string, pass: string, path: string): boolean {
  if (held === undefined || before !== pass) return false;
  const p = held.permissions;
  if (!Array.isArray(p) || p.length !== 1) return false;
  const only = p[0] as { action?: unknown; path?: unknown } | null;
  if (only === null || typeof only !== 'object' || only.action !== 'publish' || only.path !== path) return false;
  return held.ips === undefined || held.ips === null || (Array.isArray(held.ips) && held.ips.length === 0);
}

export class SourceIngest {
  private readonly o: SourceIngestOptions;
  private readonly now: () => number;
  private readonly retryMs: number;
  private readonly watchMs: number;
  private readonly owedPollMs: number;
  /** A passphrase nobody is given: an rtmp slot carries it so an SRT publish to that slot cannot connect. */
  private readonly blocker: string;
  private chain: Promise<unknown> = Promise.resolve();
  private queued: Promise<void> | null = null;
  /** Slots whose connection must be ended once the user and key on them are right. */
  private readonly pendingKick = new Set<number>();
  /** The passphrase last set on each slot path, to give a freed slot back its empty one. */
  private readonly lastPass = new Map<number, string>();
  /** The key hash this class last set for each slot user (MediaMTX does not give a stored password back). */
  private readonly lastHash = new Map<number, string>();
  /** The state this class last set the listener to; null before the first time. */
  private applied: boolean | null = null;
  private owed = false;
  private failures = 0;
  private retryTimer: NodeJS.Timeout | null = null;
  private owedTimer: NodeJS.Timeout | null = null;
  private watchTimer: NodeJS.Timeout | null = null;
  private sweeping = false;
  private closed = false;
  private refusals: number[] = [];
  private lastWrongKeyLog = Number.NEGATIVE_INFINITY;

  // no parameter properties: the box runs under Node's strip-only TypeScript mode
  constructor(o: SourceIngestOptions) {
    this.o = o;
    this.now = o.now ?? Date.now;
    this.retryMs = o.retryMs ?? 5000;
    this.watchMs = o.watchMs ?? 5000;
    this.owedPollMs = o.owedPollMs ?? 2000;
    let b = '';
    for (let i = 0; i < BLOCKER_LENGTH; i++) b += ALNUM[randomInt(ALNUM.length)];
    this.blocker = b;
  }

  /* ------------------------------------------------ the surau address */

  /** The one surau address, or null when there is not exactly one usable address (then no listener is ever opened). */
  private surauHost(): string | null {
    const raw = this.o.lanHost().trim();
    const bare = raw.startsWith('[') && raw.endsWith(']') ? raw.slice(1, -1) : raw;
    const kind = isIP(bare);
    if (kind === 0) return null;
    const low = bare.toLowerCase();
    if (low === '0.0.0.0' || /^[0:]+$/.test(low) || low.startsWith('127.') || low === '::1' || low.startsWith('169.254.') || low.startsWith('fe80:')) return null;
    return kind === 6 ? `[${bare}]` : bare;
  }

  /** What the app shows a user to copy into the laptop or camera, or null for a pull source or a box with no single address. */
  ingestOf(id: string): VideoSourceIngest | null {
    const s = this.o.store.get(id);
    if (s === null || s.mode !== 'push' || s.slot === undefined || s.key === undefined) return null;
    const host = this.surauHost();
    if (host === null) return null;
    if (s.type === 'rtmp') return { type: 'rtmp', address: `rtmp://${host}:${RTMP_PORT}`, streamKey: `${SLOT_PATH(s.slot)}?user=${SLOT_USER(s.slot)}&pass=${s.key}` };
    if (s.type === 'srt' && s.passphrase !== undefined) return { type: 'srt', address: `srt://${host}:${SRT_PORT}`, streamId: `publish:${SLOT_PATH(s.slot)}:${SLOT_USER(s.slot)}:${s.key}`, passphrase: s.passphrase };
    return null;
  }

  /** Push: ready while something arrives on the slot path, else waiting. Anything else: unknown. */
  async stateOf(id: string): Promise<VideoSourceState> {
    const s = this.o.store.get(id);
    if (s === null || s.mode !== 'push' || s.slot === undefined) return 'unknown';
    if (!s.enabled) return 'waiting';
    const api = this.o.api();
    if (api === null) return 'unknown';
    try {
      return (await api.pathGet(SLOT_PATH(s.slot))).ready ? 'ready' : 'waiting';
    } catch {
      return 'unknown';
    }
  }

  /** True while a listener change waits for the live to end. */
  listenerChangeOwed(): boolean {
    return this.owed;
  }

  /* ------------------------------------------------ calls from the box */

  /**
   * Makes MediaMTX match the saved sources. Safe at any time and from several places at once: passes run one at a time,
   * and calls that arrive before a waiting pass starts share it. Never throws; a failed pass is tried again by itself.
   */
  reconcile(): Promise<void> {
    if (this.closed) return Promise.resolve();
    if (this.queued !== null) return this.queued;
    const p = this.exclusive(async () => {
      this.queued = null;
      await this.runPass();
    });
    this.queued = p;
    return p;
  }

  /** After a key change of a saved source: the new key is set, then the old publisher is disconnected. */
  rotated(id: string): Promise<void> {
    const s = this.o.store.get(id);
    if (s?.slot !== undefined) this.pendingKick.add(s.slot);
    return this.reconcile();
  }

  /** After a source was deleted: its user goes and its running connection is ended. */
  removed(slot: number): Promise<void> {
    if (Number.isInteger(slot) && slot >= 1 && slot <= VIDEO_SOURCES_MAX) this.pendingKick.add(slot);
    return this.reconcile();
  }

  /**
   * Ends a connection on a slot that came in by the other protocol. A user may publish on its path by RTMP or by SRT
   * (MediaMTX permissions are per path), so an RTMP publisher with the right key could enter an SRT slot, whose
   * passphrase only protects SRT. The box cannot refuse it at connect; it finds it and ends it.
   */
  sweep(): Promise<void> {
    return this.exclusive(async () => {
      const api = this.o.api();
      if (api === null) return;
      try {
        await this.sweepActive(api, this.activeSlots());
      } catch {
        this.o.log('ingest: the connections could not be checked (reason: mediamtx_apply)');
      }
    });
  }

  /** Counts refused inbound logins from MediaMTX output lines. The line names no slot, so the warning is for the box. */
  noteLogLines(lines: readonly string[]): void {
    const t = this.now();
    for (const line of lines) if (REFUSED.test(line)) this.refusals.push(t);
    if (this.refusals.length > 1000) this.refusals = this.refusals.slice(-1000);
    this.prune(t);
    if (this.refusals.length >= WRONG_KEY_LIMIT && t - this.lastWrongKeyLog >= WINDOW_MS) {
      this.lastWrongKeyLog = t;
      this.o.log('ingest: many inbound logins were refused in the last minute (warning: ingest_wrong_key)');
    }
  }

  /** True while twenty or more inbound logins were refused in the last minute (warning `ingest_wrong_key`). */
  wrongKeyWarning(): boolean {
    this.prune(this.now());
    return this.refusals.length >= WRONG_KEY_LIMIT;
  }

  close(): void {
    this.closed = true;
    for (const t of [this.retryTimer, this.owedTimer, this.watchTimer]) if (t !== null) clearTimeout(t);
    this.retryTimer = null;
    this.owedTimer = null;
    this.watchTimer = null;
  }

  /* ------------------------------------------------ the pass */

  private prune(t: number): void {
    if (this.refusals.length > 0 && (this.refusals[0] as number) <= t - WINDOW_MS) this.refusals = this.refusals.filter((x) => x > t - WINDOW_MS);
  }

  private exclusive<T>(job: () => Promise<T>): Promise<T> {
    const next = this.chain.then(job, job);
    this.chain = next.catch(() => undefined);
    return next;
  }

  private activeSlots(): Map<number, SourceRecord> {
    const out = new Map<number, SourceRecord>();
    for (const s of this.o.store.list()) {
      if (s.mode === 'push' && s.enabled && s.slot !== undefined && s.key !== undefined && (s.type !== 'srt' || s.passphrase !== undefined)) out.set(s.slot, s);
    }
    return out;
  }

  private async runPass(): Promise<void> {
    try {
      await this.pass();
      this.failures = 0;
      if (this.retryTimer !== null) {
        clearTimeout(this.retryTimer);
        this.retryTimer = null;
      }
    } catch {
      // a fixed text: the error of a call is never copied (it must not carry a value)
      if (this.failures === 0) this.o.log('ingest: the inbound sources could not be applied to MediaMTX, trying again (reason: mediamtx_apply)');
      this.failures += 1;
      this.scheduleRetry();
    }
  }

  private scheduleRetry(): void {
    if (this.closed || this.retryTimer !== null) return;
    const delay = this.retryMs * Math.min(2 ** (this.failures - 1), 12);
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      void this.reconcile();
    }, delay);
    this.retryTimer.unref();
  }

  private async setListener(api: IngestApi, on: boolean, addr: string | null): Promise<void> {
    await api.globalPatch(on && addr !== null ? { rtmp: true, rtmpAddress: addr } : { rtmp: false });
    this.applied = on;
  }

  private async kickSlot(api: IngestApi, n: number): Promise<void> {
    for (const c of await api.connsOf(SLOT_PATH(n))) await api.kickPublisher(c);
    this.pendingKick.delete(n);
  }

  private async pass(): Promise<void> {
    const api = this.o.api();
    if (api === null) return;
    // a list that cannot be read now reads as empty: nothing may be narrowed from it, the pass is tried again later
    const file = this.o.store.fileState();
    if (file === 'io' || file === 'unsupported') throw new Error('sources_unavailable');
    const active = this.activeSlots();
    this.o.redact?.([...this.o.store.secrets(), this.blocker]);
    const host = this.surauHost();
    const wantAddr = host === null ? null : `${host}:${RTMP_PORT}`;
    const wantOn = wantAddr !== null && [...active.values()].some((s) => s.type === 'rtmp');
    const g = await api.globalGet();
    const have = readUsers(g.authInternalUsers);
    const addr = typeof g.rtmpAddress === 'string' ? g.rtmpAddress : '';
    let listening = g.rtmp === true;
    const errors: unknown[] = [];
    const attempt = async (job: () => Promise<void>): Promise<void> => {
      try {
        await job();
      } catch (e) {
        errors.push(e);
      }
    };
    let deferred = false;
    // slots whose user could not be removed: their passphrase stays until the user is gone
    const userStays = new Set<number>();

    // narrowing: users no saved, offered source owns
    for (const name of have.keys()) {
      const m = /^src(\d+)$/.exec(name);
      if (m === null) continue;
      const n = Number(m[1]);
      const slot = n >= 1 && n <= VIDEO_SOURCES_MAX;
      if (slot && active.has(n)) continue;
      if (slot) this.pendingKick.add(n);
      if (slot) this.lastHash.delete(n);
      const before = errors.length;
      await attempt(() => api.authUserRemove(name));
      if (slot && errors.length > before) userStays.add(n);
    }
    // a slot nobody owns any more has no passphrase left
    for (let n = 1; n <= VIDEO_SOURCES_MAX; n++) {
      if (active.has(n) || userStays.has(n)) continue;
      const last = this.lastPass.get(n);
      if (last === undefined || last === '') continue;
      await attempt(async () => {
        await api.pathsPatch(SLOT_PATH(n), { srtPublishPassphrase: '' });
        this.lastPass.set(n, '');
      });
    }
    // narrowing: a listener that is open on an address that is not the surau address closes at once, live or not
    if (listening && (wantAddr === null || addr !== wantAddr)) {
      await attempt(async () => {
        await this.setListener(api, false, null);
        listening = false;
      });
    } else if (listening && !wantOn) {
      if (this.o.liveOpen()) deferred = true;
      else
        await attempt(async () => {
          await this.setListener(api, false, null);
          listening = false;
        });
    }
    for (const n of [...this.pendingKick]) if (!active.has(n)) await attempt(() => this.kickSlot(api, n));
    if (errors.length > 0) throw errors[0];

    // widening: the passphrase before the user, the listener last
    for (const [n, s] of active) {
      const pass = s.type === 'srt' ? (s.passphrase as string) : this.blocker;
      await api.pathsPatch(SLOT_PATH(n), { srtPublishPassphrase: pass });
      this.lastPass.set(n, pass);
      const hash = mediamtxPasswordHash(s.key as string);
      const held = have.get(SLOT_USER(n));
      // MediaMTX hides the stored password when it is asked: then the hash set last by this class stands for it
      const readable = held !== undefined && held.pass.startsWith('sha256:');
      const before = readable ? held.pass : this.lastHash.get(n);
      if (!sameUser(held, before === undefined ? '' : before, hash, SLOT_PATH(n))) {
        // a user that is replaced had another key: its running connection (a rotated key, a slot given to a new source) goes
        if (held !== undefined && before !== undefined && before !== hash) this.pendingKick.add(n);
        await api.authUserAdd({ user: SLOT_USER(n), pass: hash, permissions: [{ action: 'publish', path: SLOT_PATH(n) }] });
      }
      this.lastHash.set(n, hash);
    }
    if (wantOn && !listening) {
      // MediaMTX forgot a listener this class had set (a restart): the picture is gone anyway, so it is put back at once
      const forgotten = this.applied === true;
      if (this.o.liveOpen() && !forgotten) deferred = true;
      else {
        await this.setListener(api, true, wantAddr);
        listening = true;
      }
    }

    // the connections of a rotated key are ended now that the new key is in place; wrong-protocol ones too
    for (const n of [...this.pendingKick]) await this.kickSlot(api, n);
    await this.sweepActive(api, active);

    this.setOwed(deferred);
    this.setWatch(listening && [...active.values()].some((s) => s.type === 'srt'));
  }

  private async sweepActive(api: IngestApi, active: Map<number, SourceRecord>): Promise<void> {
    for (const [n, s] of active) {
      const wrong = s.type === 'srt' ? 'rtmpConn' : 'srtConn';
      for (const c of await api.connsOf(SLOT_PATH(n))) if (c.type === wrong) await api.kickPublisher(c);
    }
  }

  /* ------------------------------------------------ owed change and watch */

  private setOwed(owed: boolean): void {
    if (owed && !this.owed) this.o.log('ingest: the RTMP listener change waits for the live to end (reason: live_open)');
    this.owed = owed;
    if (!owed) {
      if (this.owedTimer !== null) clearTimeout(this.owedTimer);
      this.owedTimer = null;
      return;
    }
    if (this.owedTimer !== null || this.closed) return;
    const tick = (): void => {
      this.owedTimer = null;
      if (this.closed || !this.owed) return;
      if (this.o.liveOpen()) {
        this.owedTimer = setTimeout(tick, this.owedPollMs);
        this.owedTimer.unref();
        return;
      }
      void this.reconcile();
    };
    this.owedTimer = setTimeout(tick, this.owedPollMs);
    this.owedTimer.unref();
  }

  private setWatch(on: boolean): void {
    if (!on || this.closed) {
      if (this.watchTimer !== null) clearInterval(this.watchTimer);
      this.watchTimer = null;
      return;
    }
    if (this.watchTimer !== null) return;
    this.watchTimer = setInterval(() => {
      if (this.sweeping) return;
      this.sweeping = true;
      void this.sweep().finally(() => {
        this.sweeping = false;
      });
    }, this.watchMs);
    this.watchTimer.unref();
  }
}
