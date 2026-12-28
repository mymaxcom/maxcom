import { createHmac, randomBytes } from 'node:crypto';
import { setTimeout as pause } from 'node:timers/promises';
import type { DatabaseSync } from 'node:sqlite';
import { dateOf, tzOf } from '@surau/core';
import type { AdjustedImage, ImageRef, ImageSlotKey } from '@surau/core';
import { getAssetPath } from '../assets/store.ts';
import { sha256hex } from '../auth/crypto.ts';
import { createRateLimiter } from '../auth/ratelimit.ts';
import { tx } from '../auth/users.ts';
import { getSettings } from '../settingsStore.ts';
import { surauHoldsAsset } from '../surau/storage.ts';
import { enqueueFeed, enqueueFeedPhoto, enqueueFeedPhotoDelete, outboxOn } from '../sync/workerOutbox.ts';
import { buildDoc, postPicture, showablePosts } from './documents.ts';
import type { PostKind, PublicItem } from './documents.ts';
import { makeInThread } from './makePicture.ts';
import type { MakePicture } from './makePicture.ts';

/**
 * Publishes the items that are on: whatever is marked dirty (migration 040) and really changed, and everything, with
 * its pictures, when the surau's month changes (the edge keeps what it has for 62 days). A picture is made once, a
 * couple a sweep, in a thread; a document goes out without the ones not made yet and again when they are ready. Edits of
 * the posts of `hebahan` go out at most once in 2 minutes.
 * SECURITY: a code is never logged; the outbox and the edge know its hash only.
 */

const ALPHABET = 'abcdefghijklmnopqrstuvwxyz234567';
export const SWEEP_MS = 30_000;
const PICTURES_A_SWEEP = 2;
const PICTURE_PAUSE_MS = 1_000;
const PICTURE_AGAIN_MS = 10 * 60_000;
/** The least time between two documents of `hebahan` that only an edit of its posts asks for. */
const EDITS_MS = 2 * 60_000;
/** This many edits in 10 minutes may skip that wait for a dropped picture. */
const DROP_SKIPS = 5;
/** A surau's posts send at most this many new pictures in NEW_PICTURES_MS; the others wait. */
const NEW_PICTURES = 5;
const NEW_PICTURES_MS = 10 * 60_000;
/** The least time between two turnings on of `hebahan` whose first pictures go without that limit. */
const FIRST_FILL_MS = 24 * 3_600_000;
/** The most pictures remembered as sent, for a surau. */
const SENT_KEPT = 1_000;
/** How long a "Tidak" of an unmarked post is kept (routes.ts). */
const NO_KEPT_MS = 48 * 3_600_000;

const base32 = (bytes: Buffer, length: number): string => Array.from(bytes.subarray(0, length), (b) => ALPHABET[b & 31]).join('');
export const newCode = (): string => base32(randomBytes(26), 26);
export const codeHash = (item: PublicItem, code: string): string => sha256hex(`${item}:${code}`);

export interface PublisherDeps {
  db: DatabaseSync;
  dataDir: string;
  sealKey: Buffer | null;
  now: () => Date;
  /** Tests only. */
  make?: MakePicture;
  pauseMs?: number;
}

/** `none`: the post has no picture. `failed`: its picture cannot be published. `waiting`: not made yet, or the item is off. */
export type PostPictureState = 'ready' | 'waiting' | 'failed' | 'none';

export interface PublicPublisher {
  /** What has become of the public version of a post's picture. */
  pictureState(surauId: string, kind: PostKind, id: string): PostPictureState;
  /** `hebahan` is turned on: the pictures of the posts marked now are not limited, once in 24 hours. */
  firstFill(surauId: string): void;
  /** Queue one item of one surau now, if it is on and due. Never throws: what fails here is left to the sweep. */
  publish(surauId: string, item: PublicItem): void;
  /** Queue everything that is due now. Returns the number of documents queued. */
  sweep(): number;
  /** Make a few of the pictures that wait. Returns how many are ready to go out. */
  makePictures(): Promise<number>;
  start(): void;
  stop(): void;
}

export function createPublicPublisher(d: PublisherDeps): PublicPublisher {
  const { db, dataDir } = d;
  const make = d.make ?? makeInThread;
  let timer: NodeJS.Timeout | null = null;
  let making = false;
  let stopped = false;
  /** When each surau last had a picture made (a running number), so that they take turns. */
  const served = new Map<string, number>();
  let turn = 0;
  let current: { key: string; cancel: () => void } | null = null;
  /** What each surau's last `hebahan` document was made from, and when an edit last caused one. Lost at a restart: at most one document more. */
  const lastPosts = new Map<string, { hash: string; sites: string; marks: string; showing: Map<string, string>; editAt: number | null }>();
  /** The suraus with a picture of a post made since their last `hebahan` document. */
  const pictured = new Set<string>();
  const dropSkips = createRateLimiter({ windowMs: 10 * 60_000, max: DROP_SKIPS, now: () => d.now().getTime() });
  /** The pictures of posts each surau has sent, by key, with when each was first sent. Lost at a restart. */
  const sentBefore = new Map<string, Map<string, number>>();
  /** The pictures of posts that are ready and wait for that limit, by surau. */
  const heldBack = new Map<string, Set<string>>();
  /** Each surau's last first fill: when, and its pictures by key. Lost at a restart: what a fill had not sent yet then follows the limit. */
  const fills = new Map<string, { at: number; keys: Set<string> }>();

  function firstFill(surauId: string): void {
    try {
      const at = d.now().getTime();
      const last = fills.get(surauId);
      if (last !== undefined && at - last.at < FIRST_FILL_MS) return;
      const keys = new Set<string>();
      for (const r of db.prepare('SELECT kind, item_id FROM public_posts WHERE surau_id = ?').all(surauId)) {
        const kind = String(r.kind) as PostKind;
        const ref = postPicture(db, surauId, kind, String(r.item_id));
        if (ref !== undefined) keys.add(pictureKey(ref, kind).key);
      }
      // nothing to fill: the free one is still to come
      if (keys.size > 0) fills.set(surauId, { at, keys });
    } catch (error) {
      console.error('public first fill failed', error instanceof Error ? error.name : 'error');
    }
  }

  /** The key the public version of a picture is kept under, with what it is made from. */
  function pictureKey(ref: ImageRef, slot: ImageSlotKey): { key: string; asset: string; adjust: string | null } {
    const { asset, crop, bg, rotate }: AdjustedImage = typeof ref === 'string' ? { asset: ref } : ref;
    const adjust = crop === undefined && bg === undefined && rotate === undefined ? null : JSON.stringify({ asset, crop, bg, rotate });
    return { key: sha256hex(slot === 'penceramah' ? (adjust ?? asset) : `${slot}\n${adjust ?? asset}`), asset, adjust };
  }

  function pictureState(surauId: string, kind: PostKind, id: string): PostPictureState {
    const ref = postPicture(db, surauId, kind, id);
    if (ref === undefined) return 'none';
    if (db.prepare("SELECT 1 AS x FROM public_items WHERE surau_id = ? AND item = 'hebahan' AND code_hash IS NOT NULL").get(surauId) === undefined) return 'waiting';
    const { key, asset } = pictureKey(ref, kind);
    if (!surauHoldsAsset(db, 'cloud', surauId, asset)) return 'waiting';
    const kept = db.prepare('SELECT state, type FROM public_pictures WHERE key = ?').get(key);
    if (kept?.state === 'ready') return heldBack.get(surauId)?.has(key) === true ? 'waiting' : 'ready';
    // `failed` is also written before the try, and for one stopped by the time limit that has its second try to come
    const waits = kept?.state !== 'failed' || current?.key === key || String(kept.type).startsWith('timeout ');
    return waits ? 'waiting' : 'failed';
  }

  /** The next picture to make: the oldest one of the surau whose last turn is longest ago. */
  function nextPicture(): Record<string, unknown> | undefined {
    const firsts = db
      .prepare(
        `SELECT MIN(p.id) AS id, COALESCE(a.surau_id, '') AS surau FROM public_pictures p LEFT JOIN surau_assets a ON a.asset_id = p.source_id
          WHERE p.state = 'waiting' GROUP BY a.surau_id ORDER BY 1`,
      )
      .all();
    const lastTurn = (r: Record<string, unknown>): number => served.get(String(r.surau)) ?? 0;
    const pick = firsts.sort((a, b) => lastTurn(a) - lastTurn(b))[0];
    if (pick === undefined) return undefined;
    served.set(String(pick.surau), ++turn);
    return db.prepare('SELECT key, source_id, adjust, slot FROM public_pictures WHERE id = ?').get(Number(pick.id));
  }

  /**
   * The kept public version of a picture: its key when it is ready, else undefined (a new one is put in line).
   * The adjustment is part of the key, so an adjusted picture is never answered with the original;
   * so is the slot of a post's picture, which is made larger than a speaker's.
   */
  function readyPicture(ref: ImageRef, surauId: string, slot: ImageSlotKey): string | undefined {
    const { key, asset, adjust } = pictureKey(ref, slot);
    if (!surauHoldsAsset(db, 'cloud', surauId, asset)) return undefined;
    const kept = db.prepare('SELECT state FROM public_pictures WHERE key = ?').get(key);
    if (kept === undefined) db.prepare('INSERT INTO public_pictures (key, source_id, adjust, slot) VALUES (?, ?, ?, ?)').run(key, asset, adjust, slot);
    return kept?.state === 'ready' ? key : undefined;
  }

  /**
   * What the new `hebahan` document comes from, and whether it is an edit that has to `wait`. An edit is what remains when
   * the address, the websites, the marks and the pictures made are as they were. One that takes something off the page of
   * today never waits: a post that ends, one whose first day moves past today. A picture that was sent and is no longer
   * named (`dropped`; also when the one that replaces it is not made yet) skips the wait a few times only, else switching
   * pictures would send without limit.
   */
  function postsChange(row: Record<string, unknown>, now: Date, dropped: boolean): { wait: boolean; keep: () => void } {
    const surauId = String(row.surau_id);
    const last = lastPosts.get(surauId);
    const next = {
      hash: String(row.code_hash),
      sites: String(row.sites),
      marks: JSON.stringify(db.prepare('SELECT kind, item_id FROM public_posts WHERE surau_id = ? ORDER BY kind, item_id').all(surauId)),
      showing: new Map(showablePosts(db, surauId, now).map((p) => [p.key, p.first])),
    };
    const today = dateOf(now, tzOf(getSettings(db, surauId)));
    const stays = ([key, first]: [string, string]): boolean => {
      const from = next.showing.get(key);
      return from !== undefined && (first > today || from <= today);
    };
    // no doc_hash: refused or withdrawn, to be sent anew
    const edit =
      last !== undefined && row.doc_hash !== null && !pictured.has(surauId) && last.hash === next.hash && last.sites === next.sites && last.marks === next.marks;
    const since = last?.editAt == null ? null : now.getTime() - last.editAt;
    const held = edit && since !== null && since >= 0 && since < EDITS_MS && [...last.showing].every(stays);
    const skips = held && dropped && dropSkips.check!(surauId).ok;
    return {
      wait: held && !skips,
      keep: () => {
        if (skips) dropSkips.hit(surauId);
        lastPosts.set(surauId, { ...next, editAt: edit ? now.getTime() : (last?.editAt ?? null) });
        pictured.delete(surauId);
      },
    };
  }

  /** Returns whether a document was queued (not when it equals the last one, or has to wait). */
  function publishRow(row: Record<string, unknown>, sealKey: Buffer, now: Date, month: string): boolean {
    const surauId = String(row.surau_id);
    const item = String(row.item) as PublicItem;
    const hash = String(row.code_hash);
    const sent = new Set(JSON.parse(String(row.photos)) as string[]);
    const photos = new Map<string, string>();
    const known = sentBefore.get(surauId) ?? new Map<string, number>();
    const t = now.getTime();
    let room = NEW_PICTURES - [...known.values()].filter((at) => at > t - NEW_PICTURES_MS && at <= t).length;
    /** New to this document: keys that count once it is queued. */
    const fresh = new Set<string>();
    const held = new Set<string>();
    const photoOf = (ref: ImageRef, slot: ImageSlotKey = 'penceramah'): string | undefined => {
      const key = readyPicture(ref, surauId, slot);
      if (key === undefined) return undefined;
      // keyed with a secret and the item's own hash: says nothing about the asset and differs between items
      const pid = base32(createHmac('sha256', sealKey).update(`public-photo\n${hash}\n${key}`).digest(), 16);
      // a new picture of a post past the limit is left out for now, as one not made yet is
      if (item === 'hebahan' && !sent.has(pid) && !known.has(key) && !fresh.has(key) && fills.get(surauId)?.keys.has(key) !== true) {
        if (room <= 0) {
          held.add(key);
          return undefined;
        }
        room -= 1;
        fresh.add(key);
      }
      photos.set(pid, key);
      return pid;
    };
    const sites = JSON.parse(String(row.sites)) as string[];
    const doc = buildDoc(db, { surauId, item, sites, now, photoOf });
    // what the new document names (it may have lost days to the size limit)
    const days = (doc.data.days ?? []) as { kuliah?: { photo?: string }[] }[];
    const named = new Set(days.flatMap((day) => (day.kuliah ?? []).flatMap((k) => (k.photo === undefined ? [] : [k.photo]))));
    for (const post of (doc.data.posts ?? []) as { photo?: string }[]) if (post.photo !== undefined) named.add(post.photo);
    const docHash = sha256hex(JSON.stringify({ ...doc, updated: '' }));
    if (item === 'hebahan') heldBack.set(surauId, held);
    // a picture still waits: the next sweeps ask again
    const dirty = held.size > 0 ? 1 : 0;
    const renew = row.published_month !== month;
    if (!renew && row.doc_hash === docHash) {
      db.prepare('UPDATE public_items SET dirty = ? WHERE surau_id = ? AND item = ?').run(dirty, surauId, item);
      return false;
    }
    const change = item === 'hebahan' ? postsChange(row, now, [...sent].some((pid) => !named.has(pid))) : null;
    // still marked dirty: the next sweeps ask again
    if (change?.wait === true && !renew) return false;
    tx(db, () => {
      for (const pid of named) {
        if (!renew && sent.has(pid)) continue;
        const p = db.prepare('SELECT type, bytes FROM public_pictures WHERE key = ?').get(photos.get(pid)!)!;
        enqueueFeedPhoto(db, hash, pid, String(p.type), Buffer.from(p.bytes as Uint8Array), now);
      }
      enqueueFeed(db, hash, doc, now);
      // what was sent, and what still waits to be (a refused one is no longer in `photos`)
      const prefix = `feed/${hash}/photo/`;
      const waiting = db.prepare("SELECT key FROM worker_outbox WHERE kind = 'feed_photo' AND key LIKE ?").all(`${prefix}%`);
      for (const pid of new Set([...sent, ...waiting.map((w) => String(w.key).slice(prefix.length))])) if (!named.has(pid)) enqueueFeedPhotoDelete(db, hash, pid, now);
      db.prepare('UPDATE public_items SET dirty = ?, doc_hash = ?, published_month = ?, photos = ? WHERE surau_id = ? AND item = ?').run(dirty, docHash, month, JSON.stringify([...named]), surauId, item);
    });
    if (item === 'hebahan') {
      // only those the document still names (the size limit may have left a post out)
      for (const [pid, key] of photos) {
        if (!named.has(pid)) continue;
        if (fresh.has(key)) known.set(key, t);
        else if (!known.has(key)) known.set(key, t - NEW_PICTURES_MS);
      }
      while (known.size > SENT_KEPT) known.delete(known.keys().next().value!);
      sentBefore.set(surauId, known);
    }
    change?.keep();
    return true;
  }

  /**
   * Suspended, asleep (its box follows another), or every box it had linked is revoked. A surau that never linked a box
   * may publish: the cloud lets it work on its own.
   */
  const isClosed = (surauId: string): boolean =>
    db.prepare('SELECT 1 AS x FROM suraus WHERE id = ? AND (suspended_at IS NOT NULL OR asleep_at IS NOT NULL)').get(surauId) !== undefined ||
    db.prepare('SELECT COUNT(*) AS n, COUNT(revoked_at) AS gone FROM sites WHERE surau_id = ? AND linked_at IS NOT NULL HAVING n > 0 AND n = gone').get(surauId) !== undefined;

  /** A closed surau has nothing public: what was published is removed, the code is kept for later. */
  function withdraw(row: Record<string, unknown>, now: Date): void {
    if (row.dirty === 0 && row.published_month === null) return;
    tx(db, () => {
      enqueueFeed(db, String(row.code_hash), null, now);
      db.prepare("UPDATE public_items SET dirty = 0, published_at = NULL, published_month = NULL, doc_hash = NULL, photos = '[]' WHERE surau_id = ? AND item = ?").run(
        String(row.surau_id),
        String(row.item),
      );
    });
  }

  /** One item: withdrawn or queued as it is due. Never throws. */
  function handle(row: Record<string, unknown>): boolean {
    try {
      const surauId = String(row.surau_id);
      const now = d.now();
      if (isClosed(surauId)) {
        withdraw(row, now);
        return false;
      }
      if (d.sealKey === null || !outboxOn(db)) return false;
      const month = dateOf(now, tzOf(getSettings(db, surauId))).slice(0, 7);
      if (row.dirty === 0 && row.published_month === month) return false;
      return publishRow(row, d.sealKey, now, month);
    } catch (error) {
      console.error('public item publish failed', String(row.item), error instanceof Error ? error.name : 'error');
      return false;
    }
  }

  const sweep = (): number => {
    db.prepare('DELETE FROM public_post_noes WHERE asked_at <= ?').run(new Date(d.now().getTime() - NO_KEPT_MS).toISOString());
    return db.prepare('SELECT * FROM public_items WHERE code_hash IS NOT NULL').all().filter(handle).length;
  };

  /**
   * A picture stopped by the time limit is put in line once more, later: the server may only have been busy. A failed row
   * has no use for its `type`, so it says so there: `timeout <when>`, then `again` for the second and last try.
   */
  const retryTimedOut = (): void =>
    void db
      .prepare("UPDATE public_pictures SET state = 'waiting', type = 'again' WHERE state = 'failed' AND type LIKE 'timeout %' AND type <= ?")
      .run(`timeout ${new Date(d.now().getTime() - PICTURE_AGAIN_MS).toISOString()}`);

  async function makePictures(): Promise<number> {
    if (making || stopped) return 0;
    making = true;
    let ready = 0;
    try {
      retryTimedOut();
      for (let i = 0; i < PICTURES_A_SWEEP; i++) {
        if (i > 0) await pause(d.pauseMs ?? PICTURE_PAUSE_MS, undefined, { ref: false });
        if (stopped) break;
        const row = nextPicture();
        if (row === undefined) break;
        const key = String(row.key);
        const found = getAssetPath(db, dataDir, String(row.source_id));
        if (found === null) {
          // the file is not here (yet): asked again by the next document
          db.prepare('DELETE FROM public_pictures WHERE key = ?').run(key);
          continue;
        }
        // on record before the try: a picture that brings the process down is not tried again
        db.prepare("UPDATE public_pictures SET state = 'failed' WHERE key = ?").run(key);
        const work = make(found.path, row.adjust === null ? null : (JSON.parse(String(row.adjust)) as AdjustedImage), String(row.slot) as ImageSlotKey);
        current = { key, cancel: work.cancel };
        const picture = await work.done;
        if (stopped) break;
        current = null;
        if (picture === 'timeout') {
          db.prepare("UPDATE public_pictures SET type = ? WHERE key = ? AND type IS NULL").run(`timeout ${d.now().toISOString()}`, key);
          continue;
        }
        if (picture === null) continue;
        db.prepare("UPDATE public_pictures SET state = 'ready', type = ?, bytes = ? WHERE key = ?").run(picture.type, picture.bytes, key);
        db.prepare(
          `UPDATE public_items SET dirty = 1 WHERE code_hash IS NOT NULL AND item IN ('kuliah-hari-ini', 'kuliah-bulan', 'hebahan')
             AND surau_id IN (SELECT surau_id FROM surau_assets WHERE asset_id = ?)`,
        ).run(String(row.source_id));
        if (row.slot !== 'penceramah') for (const s of db.prepare('SELECT surau_id FROM surau_assets WHERE asset_id = ?').all(String(row.source_id))) pictured.add(String(s.surau_id));
        ready += 1;
      }
    } catch (error) {
      if (!stopped) console.error('public picture failed', error instanceof Error ? error.name : 'error');
    } finally {
      making = false;
    }
    return ready;
  }

  return {
    pictureState,
    firstFill,
    publish(surauId, item) {
      try {
        const row = db.prepare('SELECT * FROM public_items WHERE surau_id = ? AND item = ? AND code_hash IS NOT NULL').get(surauId, item);
        if (row !== undefined) handle(row);
      } catch (error) {
        console.error('public item publish failed', item, error instanceof Error ? error.name : 'error');
      }
    },
    sweep,
    makePictures,
    start() {
      if (timer !== null) return;
      timer = setInterval(() => {
        try {
          sweep();
          void makePictures();
        } catch (error) {
          console.error('public item sweep failed', error instanceof Error ? error.name : 'error');
        }
      }, SWEEP_MS);
      timer.unref();
    },
    stop() {
      if (timer !== null) clearInterval(timer);
      timer = null;
      stopped = true;
      if (current === null) return;
      // an ordinary stop is not the picture's fault: it waits for the next start
      try {
        db.prepare("UPDATE public_pictures SET state = 'waiting' WHERE key = ?").run(current.key);
      } catch {
        // the database is closed already
      }
      current.cancel();
      current = null;
    },
  };
}
