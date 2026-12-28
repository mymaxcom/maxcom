import { createPublicKey } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { openSecret, sealSecret } from '../auth/crypto.ts';
import { tx } from '../auth/users.ts';

/**
 * The cloud's outbox towards the Worker's admin routes (SECURITY code; Plan 6 "no lost set").
 *
 * Rows are written in the same transaction as the change that causes them (triggers of migration 009 for the
 * dirty seq and the device allowlist; `enqueueSitePut` / `enqueueSiteDelete` for the wake secret;
 * `enqueueCameraMark` for a relayed camera or video source change waiting for its box). The sender
 * delivers them with backoff until the Worker answers 2xx, so a Worker that is down never loses a change.
 *
 *  - The Worker address and the admin token come from the environment (never from synced settings).
 *  - With no Worker configured the outbox is off: nothing is queued and anything left over is dropped, except what must
 *    leave the website (`feed_delete`, `feed_photo_delete`): that is queued and kept until the outbox is on.
 *  - The `site_put` body holds the wake secret and is stored sealed under the cloud's key.
 *  - `last_error` and the log carry a short reason code only: never the token, a header, a URL or a response body.
 */

export interface WorkerAdminConfig {
  /** https base address of the Worker, no trailing slash. */
  url: string;
  /** Bearer token of the `/_admin` routes. */
  token: string;
  fetchImpl?: typeof fetch;
}

/**
 * The cloud's Worker admin settings from the environment (SURAU_WORKER_URL + SURAU_WORKER_ADMIN_TOKEN); null when
 * not both set (always-on cloud: no Worker, no outbox). Never read from synced settings.
 */
export function workerAdminFrom(env: NodeJS.ProcessEnv): WorkerAdminConfig | null {
  const url = (env.SURAU_WORKER_URL ?? '').trim().replace(/\/+$/, '');
  const token = (env.SURAU_WORKER_ADMIN_TOKEN ?? '').trim();
  if (!url.startsWith('https://') || token === '') return null;
  return { url, token };
}

export const BACKOFF_MIN_MS = 5_000;
export const BACKOFF_MAX_MS = 10 * 60 * 1000;
/** A website row the edge refused is shown as failed and tried again after this. */
const FEED_AGAIN_MS = 60 * 60 * 1000;
const POLL_MS = 2_000;
const CALL_TIMEOUT_MS = 15_000;
const FLAG = 'worker_outbox';

type Row = Record<string, unknown>;

export const backoffMs = (attempts: number): number => Math.min(BACKOFF_MAX_MS, BACKOFF_MIN_MS * 2 ** Math.max(0, attempts - 1));

/** Is the outbox on (a Worker is configured on this cloud)? */
export function outboxOn(db: DatabaseSync): boolean {
  return db.prepare('SELECT value FROM sync_state WHERE key = ?').get(FLAG)?.value === '1';
}

/**
 * Switch the outbox on or off at start. Off drops whatever was queued but the website removals. From off to on, every
 * website item that is on is due again with all its pictures; those it had sent are queued for removal, which the new
 * document's own pictures replace.
 */
export function setOutboxOn(db: DatabaseSync, on: boolean): void {
  if (on && !outboxOn(db)) {
    db.exec(`
      INSERT INTO worker_outbox (kind, key, body, created_at)
        SELECT 'feed_photo_delete', 'feed/' || p.code_hash || '/photo/' || j.value, '{}', strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
          FROM public_items p, json_each(p.photos) j WHERE p.code_hash IS NOT NULL
        ON CONFLICT(key) DO NOTHING;
      UPDATE public_items SET dirty = 1, doc_hash = NULL, photos = '[]' WHERE code_hash IS NOT NULL;
    `);
  }
  db.prepare('INSERT INTO sync_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(FLAG, on ? '1' : '0');
  if (!on) db.exec("DELETE FROM worker_outbox WHERE kind NOT IN ('feed_delete', 'feed_photo_delete')");
}

const UPSERT =
  `INSERT INTO worker_outbox (kind, key, body, created_at) VALUES (?, ?, ?, ?)
   ON CONFLICT(key) DO UPDATE SET kind = excluded.kind, body = excluded.body, state = 'pending', attempts = 0, next_at = '', last_error = NULL, rev = worker_outbox.rev + 1`;

/** Queue the wake secret of a linked site (sealed). Caller owns the transaction. A re-link replaces the item. */
export function enqueueSitePut(db: DatabaseSync, sealKey: Buffer | null | undefined, boxId: string, wakeSecret: string, now = new Date()): void {
  if (!sealKey || !outboxOn(db)) return;
  db.prepare(UPSERT).run('site_put', `site/${boxId}`, sealSecret(sealKey, JSON.stringify({ wakeSecret })), now.toISOString());
}

/** Queue the removal of a site's wake secret and forget its pending dirty flag. Caller owns the transaction. */
export function enqueueSiteDelete(db: DatabaseSync, boxId: string, now = new Date()): void {
  if (!outboxOn(db)) return;
  db.prepare(UPSERT).run('site_delete', `site/${boxId}`, '{}', now.toISOString());
  db.prepare('DELETE FROM worker_outbox WHERE key = ?').run(`dirty/${boxId}`);
}

/** Queue a website item's document under its code hash, or (null) its removal. Caller owns the transaction. */
export function enqueueFeed(db: DatabaseSync, hash: string, doc: unknown, now = new Date()): void {
  if (doc !== null && !outboxOn(db)) return;
  if (doc === null) db.prepare('DELETE FROM worker_outbox WHERE key LIKE ?').run(`feed/${hash}/%`);
  db.prepare(UPSERT).run(doc === null ? 'feed_delete' : 'feed_put', `feed/${hash}`, JSON.stringify(doc ?? {}), now.toISOString());
}

/**
 * The key of a withdrawal: the edge refused the item's new document for good, so the old one is taken away (with all its
 * pictures) while the refused row stays to show the failure. Everything else of that address waits until it is done.
 */
const goneKey = (hash: string): string => `feed/${hash}/gone`;

/**
 * How the last document of a website address stands on its way: `failed` from the first try that did not get through
 * (also of the withdrawal it waits for), as the edge still shows the one before; null when nothing is on its way.
 */
export function feedOnItsWay(db: DatabaseSync, hash: string): 'waiting' | 'failed' | null {
  const rows = db.prepare("SELECT state, attempts FROM worker_outbox WHERE (key = ? AND kind = 'feed_put') OR key = ?").all(`feed/${hash}`, goneKey(hash));
  if (rows.length === 0) return null;
  return rows.some((r) => r.state === 'failed' || Number(r.attempts) > 0) ? 'failed' : 'waiting';
}

/**
 * Website posts are chosen one by one, so a document the edge refuses must not leave the old one public: it may show a
 * post since unmarked or deleted. The other items keep their last document, as before. Nothing for an address no longer
 * in use (its removal is queued already).
 */
function withdrawRefused(db: DatabaseSync, hash: string, now: Date): void {
  if (db.prepare("SELECT 1 AS x FROM public_items WHERE code_hash = ? AND item = 'hebahan'").get(hash) === undefined) return;
  db.prepare('DELETE FROM worker_outbox WHERE key LIKE ?').run(`feed/${hash}/%`);
  db.prepare(UPSERT).run('feed_delete', goneKey(hash), '{}', now.toISOString());
  db.prepare("UPDATE public_items SET published_at = NULL, photos = '[]' WHERE code_hash = ?").run(hash);
}

/**
 * A refused `hebahan` document is not sent again as it was, its pictures are gone from the edge: it is made anew, with
 * them, by the publisher's next sweep.
 */
const REMAKE_REFUSED = `UPDATE public_items SET dirty = 1, doc_hash = NULL, photos = '[]' WHERE item = 'hebahan' AND code_hash IN
  (SELECT substr(key, 6) FROM worker_outbox WHERE kind = 'feed_put' AND state = 'failed' AND next_at <= ?)`;
const NOT_REFUSED_POSTS = `NOT (kind = 'feed_put' AND substr(key, 6) IN (SELECT code_hash FROM public_items WHERE item = 'hebahan' AND code_hash IS NOT NULL))`;

/** Queue one public picture of a website item. Caller owns the transaction. */
export function enqueueFeedPhoto(db: DatabaseSync, hash: string, pid: string, type: string, bytes: Buffer, now = new Date()): void {
  if (!outboxOn(db)) return;
  db.prepare(UPSERT).run('feed_photo', `feed/${hash}/photo/${pid}`, JSON.stringify({ type, b64: bytes.toString('base64') }), now.toISOString());
}

/**
 * Queue the removal of a picture the item's new document no longer names. Same key as its put, so whichever was asked
 * last replaces the other. It is not sent while that document is still waiting (`docWaiting`). Caller owns the transaction.
 */
export function enqueueFeedPhotoDelete(db: DatabaseSync, hash: string, pid: string, now = new Date()): void {
  db.prepare(UPSERT).run('feed_photo_delete', `feed/${hash}/photo/${pid}`, '{}', now.toISOString());
}

const CAMERA_MARK = (boxId: string): string => `camera_mark/${boxId}`;

/** A relayed change (the saved camera's or a video source's) that no box has acknowledged yet. */
function relayWaiting(db: DatabaseSync, boxId: string): boolean {
  for (const table of ['camera_relay', 'source_relay']) {
    try {
      if (db.prepare(`SELECT 1 AS x FROM ${table} WHERE box_id = ? AND state = 'pending' LIMIT 1`).get(boxId) !== undefined) return true;
    } catch {
      // the table is made when its routes are registered; none yet means nothing waits
    }
  }
  return false;
}

/**
 * Tell the Worker that a relayed camera change waits for this box (`on`), or that the box answered it. The box's
 * signed `GET /dirty` then carries `camera: true` and the box runs a waking cycle (migration 024). A clear is queued
 * only when a mark was queued (a `sync_state` note), so the box's regular checks do not each cost a Worker call.
 * Nothing secret is queued. Caller owns the transaction.
 */
export function enqueueCameraMark(db: DatabaseSync, boxId: string, on: boolean, now = new Date()): void {
  if (!outboxOn(db)) return;
  // one mark serves both relays: it stays while the camera's or a video source's change still waits for this box
  if (!on && relayWaiting(db, boxId)) return;
  const noted = db.prepare('SELECT 1 AS x FROM sync_state WHERE key = ?').get(CAMERA_MARK(boxId)) !== undefined;
  if (!on && !noted) return;
  db.prepare(UPSERT).run(on ? 'camera_put' : 'camera_delete', `camera/${boxId}`, '{}', now.toISOString());
  if (on) db.prepare('INSERT INTO sync_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(CAMERA_MARK(boxId), now.toISOString());
  else db.prepare('DELETE FROM sync_state WHERE key = ?').run(CAMERA_MARK(boxId));
}

export interface OutboxStatus {
  pending: number;
  failed: number;
  lastError: string | null;
}

export function outboxStatus(db: DatabaseSync): OutboxStatus {
  const n = (state: string): number => Number(db.prepare('SELECT COUNT(*) AS n FROM worker_outbox WHERE state = ?').get(state)?.n ?? 0);
  const last = db.prepare('SELECT last_error FROM worker_outbox WHERE last_error IS NOT NULL ORDER BY id DESC LIMIT 1').get();
  return { pending: n('pending'), failed: n('failed'), lastError: typeof last?.last_error === 'string' ? last.last_error : null };
}

const isPlain = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** A clean EC P-256 public key: kty, crv, x, y only (no `d`, no extras), a real point. */
function publicJwkOk(v: unknown): boolean {
  if (!isPlain(v) || v.kty !== 'EC' || v.crv !== 'P-256' || typeof v.x !== 'string' || typeof v.y !== 'string') return false;
  for (const k of Object.keys(v)) if (k !== 'kty' && k !== 'crv' && k !== 'x' && k !== 'y') return false;
  try {
    createPublicKey({ key: v as never, format: 'jwk' });
    return true;
  } catch {
    return false;
  }
}

interface Call {
  method: 'PUT' | 'DELETE';
  path: string;
  body?: unknown;
  /** Sent as it is, with its own content type, instead of a JSON body. */
  raw?: { type: string; bytes: Buffer };
}

class Unsendable extends Error {
  readonly code: string;
  constructor(code: string) {
    super(code);
    this.code = code;
  }
}

export interface SenderOptions {
  db: DatabaseSync;
  config: WorkerAdminConfig;
  sealKey?: Buffer | null;
  now?: () => Date;
  /** Run the timer chain (default true). Tests turn it off and call `drain()`. */
  auto?: boolean;
  pollMs?: number;
}

export class WorkerOutboxSender {
  private timer: NodeJS.Timeout | null = null;
  private running = false;
  private stopped = false;
  private readonly o: SenderOptions;

  constructor(o: SenderOptions) {
    this.o = o;
  }

  start(): void {
    // a fixed admin token (or a Worker that is back) must recover rows an older run gave up on
    this.requeueFailed();
    if (this.o.auto === false || this.timer !== null || this.stopped) return;
    this.schedule(this.o.pollMs ?? POLL_MS);
  }

  /** Put every failed row back to pending (called at start). A real validation error fails again and stays visible. */
  requeueFailed(): number {
    try {
      this.o.db.prepare(REMAKE_REFUSED).run('9999');
      const r = this.o.db.prepare(`UPDATE worker_outbox SET state = 'pending', attempts = 0, next_at = '' WHERE state = 'failed' AND ${NOT_REFUSED_POSTS}`).run();
      return Number(r.changes);
    } catch {
      return 0;
    }
  }

  stop(): void {
    this.stopped = true;
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
  }

  status(): OutboxStatus {
    return outboxStatus(this.o.db);
  }

  private schedule(ms: number): void {
    if (this.stopped) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.drain().finally(() => this.schedule(this.o.pollMs ?? POLL_MS));
    }, ms);
    this.timer.unref();
  }

  /**
   * Send every due item once, in id order (one row per key, so order per key holds), the website rows after all others.
   * Stops at the first retryable failure, except of a website row, which never holds back anything else.
   */
  async drain(onlyKey?: string): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      const nowIso = (this.o.now?.() ?? new Date()).toISOString();
      this.o.db.prepare(REMAKE_REFUSED).run(nowIso);
      this.o.db.prepare(`UPDATE worker_outbox SET state = 'pending' WHERE state = 'failed' AND key LIKE 'feed/%' AND next_at <= ? AND ${NOT_REFUSED_POSTS}`).run(nowIso);
      const rows = onlyKey
        ? this.o.db.prepare("SELECT * FROM worker_outbox WHERE key = ? AND state = 'pending' AND next_at <= ?").all(onlyKey, nowIso)
        : this.o.db.prepare("SELECT * FROM worker_outbox WHERE state = 'pending' AND next_at <= ? ORDER BY key LIKE 'feed/%', id").all(nowIso);
      for (const row of rows) {
        if (this.stopped) return;
        // replaced or dropped since the pass read it: the newer row goes in its own turn
        if (!this.isCurrent(row)) continue;
        const feed = String(row.key).startsWith('feed/');
        // a slow website row must not make the rest wait for the whole pass
        if (feed && onlyKey === undefined && this.otherDue(nowIso)) return;
        if (feed && this.withdrawalFirst(row)) continue;
        if (row.kind === 'feed_photo_delete' && !this.photoDeleteDue(row)) continue;
        if (!(await this.sendOne(row)) && !feed) return;
      }
    } catch (error) {
      // the database may be closing; the reason code is enough
      if (!this.stopped) console.error('worker outbox pass failed', error instanceof Error ? error.name : 'error');
    } finally {
      this.running = false;
    }
  }

  private isCurrent(row: Row): boolean {
    return this.o.db.prepare('SELECT 1 AS x FROM worker_outbox WHERE id = ? AND rev = ?').get(Number(row.id), Number(row.rev)) !== undefined;
  }

  private otherDue(nowIso: string): boolean {
    return this.o.db.prepare("SELECT 1 AS x FROM worker_outbox WHERE state = 'pending' AND next_at <= ? AND key NOT LIKE 'feed/%' LIMIT 1").get(nowIso) !== undefined;
  }

  /** The withdrawal of this address has not reached the edge yet: sent later, it would take away what goes now. */
  private withdrawalFirst(row: Row): boolean {
    const gone = goneKey(String(row.key).split('/')[1]!);
    // the removal of the address itself replaces the withdrawal, so it never waits
    return row.key !== gone && row.kind !== 'feed_delete' && this.o.db.prepare('SELECT 1 AS x FROM worker_outbox WHERE key = ?').get(gone) !== undefined;
  }

  /**
   * A picture goes only after the edge has the document that no longer names it: the row of `feed/<hash>` is gone and
   * no new document is due.
   */
  private photoDeleteDue(row: Row): boolean {
    const key = String(row.key);
    const { db } = this.o;
    const doc = key.slice(0, key.indexOf('/photo/'));
    if (db.prepare('SELECT 1 AS x FROM worker_outbox WHERE key = ?').get(doc) !== undefined) return false;
    return db.prepare('SELECT 1 AS x FROM public_items WHERE code_hash = ? AND dirty = 1').get(doc.slice('feed/'.length)) === undefined;
  }

  /** Try one key now; true when the Worker has accepted it (the row is gone). Used at link time. */
  async flushKey(key: string): Promise<boolean> {
    await this.drain(key);
    return this.o.db.prepare('SELECT 1 AS x FROM worker_outbox WHERE key = ?').get(key) === undefined;
  }

  private callFor(row: Row): Call {
    const key = String(row.key);
    const id = encodeURIComponent(key.slice(key.indexOf('/') + 1));
    let body: unknown;
    switch (String(row.kind)) {
      case 'dirty': {
        body = JSON.parse(String(row.body));
        const seq = isPlain(body) ? body.seq : undefined;
        if (typeof seq !== 'number' || !Number.isInteger(seq) || seq <= 0) throw new Unsendable('bad_seq');
        return { method: 'PUT', path: `/_admin/dirty/${id}`, body: { seq } };
      }
      case 'dev_put': {
        body = JSON.parse(String(row.body));
        if (!isPlain(body) || !publicJwkOk(body.jwk) || typeof body.revoked !== 'boolean') throw new Unsendable('bad_jwk');
        return { method: 'PUT', path: `/_admin/dev/${id}`, body: { jwk: body.jwk, revoked: body.revoked } };
      }
      case 'dev_delete':
        return { method: 'DELETE', path: `/_admin/dev/${id}` };
      case 'site_put': {
        if (!this.o.sealKey) throw new Unsendable('no_seal_key');
        let wakeSecret: unknown;
        try {
          wakeSecret = (JSON.parse(openSecret(this.o.sealKey, String(row.body))) as { wakeSecret?: unknown }).wakeSecret;
        } catch {
          throw new Unsendable('unsealable');
        }
        if (typeof wakeSecret !== 'string' || wakeSecret === '') throw new Unsendable('unsealable');
        return { method: 'PUT', path: `/_admin/site/${id}`, body: { wakeSecret } };
      }
      case 'site_delete':
        return { method: 'DELETE', path: `/_admin/site/${id}` };
      case 'camera_put':
        return { method: 'PUT', path: `/_admin/camera/${id}` };
      case 'camera_delete':
        return { method: 'DELETE', path: `/_admin/camera/${id}` };
      case 'feed_put':
        return { method: 'PUT', path: `/_admin/${key}`, body: JSON.parse(String(row.body)) };
      case 'feed_delete':
      case 'feed_photo_delete':
        return { method: 'DELETE', path: `/_admin/${key.replace(/\/gone$/, '')}` };
      case 'feed_photo': {
        body = JSON.parse(String(row.body));
        if (!isPlain(body) || typeof body.type !== 'string' || typeof body.b64 !== 'string') throw new Unsendable('bad_photo');
        return { method: 'PUT', path: `/_admin/${key}`, raw: { type: body.type, bytes: Buffer.from(body.b64, 'base64') } };
      }
      default:
        throw new Unsendable('bad_kind');
    }
  }

  /** Returns false to stop the pass (the Worker is unreachable or unwell). */
  private async sendOne(row: Row): Promise<boolean> {
    const { db, config } = this.o;
    const id = Number(row.id);
    const rev = Number(row.rev);
    const key = String(row.key);
    let call: Call;
    try {
      call = this.callFor(row);
    } catch (error) {
      this.fail(id, rev, key, error instanceof Unsendable ? error.code : 'bad_item', true);
      return true;
    }
    let status = 0;
    let reason = '';
    try {
      const res = await (config.fetchImpl ?? fetch)(`${config.url.replace(/\/+$/, '')}${call.path}`, {
        method: call.method,
        redirect: 'manual',
        // a PUT or DELETE with nothing to say still sends `{}` as JSON (never a bodyless write)
        headers: { Authorization: `Bearer ${config.token}`, 'Content-Type': call.raw?.type ?? 'application/json' },
        body: call.raw === undefined ? JSON.stringify(call.body ?? {}) : new Uint8Array(call.raw.bytes),
        signal: AbortSignal.timeout(CALL_TIMEOUT_MS),
      });
      status = res.status;
      await res.arrayBuffer().catch(() => undefined);
    } catch (error) {
      reason = error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError') ? 'timeout' : 'network';
    }
    const ok = status >= 200 && status < 300 ? true : call.method === 'DELETE' && status === 404;
    if (ok) {
      // only if nobody replaced the row while it was in flight
      db.prepare('DELETE FROM worker_outbox WHERE id = ? AND rev = ?').run(id, rev);
      if (row.kind === 'feed_put') {
        // unless its removal was asked meanwhile
        db.prepare("UPDATE public_items SET published_at = ? WHERE code_hash = ? AND NOT EXISTS (SELECT 1 FROM worker_outbox WHERE key = ? AND kind = 'feed_delete')").run(
          (this.o.now?.() ?? new Date()).toISOString(),
          key.slice('feed/'.length),
          key,
        );
      }
      return true;
    }
    if (status !== 0) reason = `http_${status}`;
    // 401/403 are an operator problem (wrong or expired admin token): keep retrying with the capped backoff,
    // the admin fixes the token and the queue drains. 400/404/409/422 are real validation errors: failed, visible.
    // a PUT 404 for the camera mark is an older Worker without that route: tried again after the Worker is updated (S9)
    const retryable =
      status === 0 || status >= 500 || status === 408 || status === 429 || status === 401 || status === 403 || (status === 404 && call.method === 'PUT' && (call.path.startsWith('/_admin/camera/') || call.path.startsWith('/_admin/feed/')));
    if (retryable) {
      this.retryLater(id, rev, key, reason);
      return false;
    }
    this.fail(id, rev, key, reason, false);
    return true;
  }

  private retryLater(id: number, rev: number, key: string, reason: string): void {
    const attempts = Number(this.o.db.prepare('SELECT attempts FROM worker_outbox WHERE id = ? AND rev = ?').get(id, rev)?.attempts ?? 0) + 1;
    const nextAt = new Date((this.o.now?.() ?? new Date()).getTime() + backoffMs(attempts)).toISOString();
    this.o.db.prepare('UPDATE worker_outbox SET attempts = ?, next_at = ?, last_error = ? WHERE id = ? AND rev = ?').run(attempts, nextAt, reason, id, rev);
    console.error(`worker outbox: ${key} will retry (${reason})`);
  }

  private fail(id: number, rev: number, key: string, reason: string, local: boolean): void {
    const { db } = this.o;
    const feed = key.startsWith('feed/');
    const now = this.o.now?.() ?? new Date();
    const nextAt = feed ? new Date(now.getTime() + FEED_AGAIN_MS).toISOString() : '';
    const [hash, pid] = key.slice('feed/'.length).split('/photo/');
    tx(db, () => {
      const row = db
        .prepare("UPDATE worker_outbox SET state = 'failed', attempts = attempts + 1, next_at = ?, last_error = ? WHERE id = ? AND rev = ? RETURNING kind")
        .get(nextAt, reason, id, rev);
      if (row === undefined) return;
      if (row.kind === 'feed_put') withdrawRefused(db, hash!, now);
      // a refused picture is not recorded as sent: the next document asks for it again
      if (feed && pid !== undefined) {
        db.prepare('UPDATE public_items SET photos = (SELECT json_group_array(value) FROM json_each(public_items.photos) WHERE value <> ?) WHERE code_hash = ?').run(pid, hash!);
      }
    });
    console.error(`worker outbox: ${key} failed, ${feed ? 'tried again later' : 'not retried'} (${local ? 'unsendable ' : ''}${reason})`);
  }
}
