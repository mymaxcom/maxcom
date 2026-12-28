import type { DatabaseSync } from 'node:sqlite';
import { DAY_KEYS, HIJRI_MONTHS_MS, dateOf, dateTimeInstant, klWeekday, tzOf } from '@surau/core';
import type { ImageRef, ImageSlotKey } from '@surau/core';
import { getItem, listItems } from '../content/store.ts';
import { addDays, resolveDays } from '../prayer/resolve.ts';
import { getSettings } from '../settingsStore.ts';
import { NOTICE_STALE_MS, readLiveNoticeRow } from '../sync/liveNoticeCloud.ts';

/**
 * The public documents of the surau website items: one item, one document. SECURITY: an allow list. Every field is
 * picked by name here; nothing is copied from a stored row (no id, no phone number, no asset id).
 */

export const PUBLIC_ITEMS = ['solat-hari-ini', 'solat-bulan', 'kuliah-hari-ini', 'kuliah-bulan', 'siaran-langsung', 'hebahan'] as const;
export type PublicItem = (typeof PUBLIC_ITEMS)[number];
export const isPublicItem = (v: string): v is PublicItem => (PUBLIC_ITEMS as readonly string[]).includes(v);

/** The kinds of post a surau may show on its website, one at a time (migration 041). Each is also its picture's slot. */
export const POST_KINDS = ['poster', 'programKhas', 'pengumuman'] as const;
export type PostKind = (typeof POST_KINDS)[number];
export const isPostKind = (v: string): v is PostKind => (POST_KINDS as readonly string[]).includes(v);

/** The picture a post holds; undefined when it has none. */
export function postPicture(db: DatabaseSync, surauId: string, kind: PostKind, id: string): ImageRef | undefined {
  return kind === 'pengumuman' ? getItem(db, kind, id, surauId)?.pictureAssetId : getItem(db, kind, id, surauId)?.assetId;
}

const PRAYERS = ['imsak', 'subuh', 'syuruk', 'zohor', 'asar', 'maghrib', 'isyak'] as const;
const MAX_KULIAH_A_DAY = 40;
// the slots the edge accepts (infra worker feed.ts)
const SLOTS: readonly string[] = ['subuh', 'zohor', 'asar', 'maghrib', 'isyak', 'lain'];
const REQUIRED_PRAYERS = ['subuh', 'zohor', 'asar', 'maghrib', 'isyak'] as const;
const HHMM_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
// the edge's limits (infra worker feed.ts): it refuses the whole document past any of them
const NAME_MAX = 200;
const TEXT_MAX = 300;
const TIME_MAX = 40;
const BODY_MAX = 2000;
/** Also the most posts that can still show a surau may mark. */
export const MAX_POSTS = 30;
const DOC_MAX_BYTES = 256 * 1024;

export interface PublicDoc {
  v: 1;
  item: PublicItem;
  surau: string;
  tz: string;
  updated: string;
  sites: string[];
  data: Record<string, unknown>;
}

/** One public line: control and format characters and half characters (lone surrogates) removed, trimmed, cut to `max` UTF-16 units (never half a character). */
const line = (v: unknown, max: number): string => {
  if (typeof v !== 'string') return '';
  // eslint-disable-next-line no-control-regex
  const clean = v.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/[\p{Cf}\p{Cs}]/gu, '').trim();
  let out = '';
  for (const c of clean) {
    if (out.length + c.length > max) break;
    out += c;
  }
  return out;
};

/** Public text of several lines: every line cleaned as `line` does, at most one empty line in a row. */
const lines = (v: unknown, max: number): string => {
  if (typeof v !== 'string') return '';
  const clean = v.split(/\r\n|[\n\r\u2028\u2029]/).map((l) => line(l, max)).join('\n').replace(/\n{3,}/g, '\n\n').trim();
  return clean.length <= max ? clean : clean.slice(0, max).replace(/[\ud800-\udbff]$/, '').trimEnd();
};

/** The first day of this month and the last day of the next, in the surau's time zone. */
export function monthSpan(tz: string, now: Date): [string, string] {
  const [y, m] = dateOf(now, tz).split('-').map(Number) as [number, number];
  const iso = (t: number): string => new Date(t).toISOString().slice(0, 10);
  return [iso(Date.UTC(y, m - 1, 1)), iso(Date.UTC(y, m + 1, 0))];
}

function solatDays(db: DatabaseSync, surauId: string, from: string, to: string): Record<string, unknown>[] {
  const settings = getSettings(db, surauId);
  const adjust = Number(settings.hijriDate.adjustDays) || 0;
  // the surau's own Hijri adjustment shifts which day's Hijri date is shown, so a little more is resolved
  const days = resolveDays(db, settings, addDays(from, -3), addDays(to, 3), surauId);
  const hijri = new Map(days.map((d) => [d.date, d.hijri]));
  return days
    .filter((d) => d.date >= from && d.date <= to && REQUIRED_PRAYERS.every((p) => HHMM_RE.test(d.times[p] ?? '')))
    .map((d) => {
      const h = hijri.get(addDays(d.date, adjust));
      const times: Record<string, string> = {};
      for (const p of PRAYERS) if (HHMM_RE.test(d.times[p] ?? '')) times[p] = d.times[p];
      return { date: d.date, ...(h ? { hijri: `${h.d} ${HIJRI_MONTHS_MS[h.m - 1]} ${h.y}` } : {}), times };
    });
}

function kuliahDays(db: DatabaseSync, surauId: string, from: string, to: string, photoOf: (ref: ImageRef) => string | undefined): Record<string, unknown>[] {
  const byDate = new Map<string, Record<string, unknown>[]>();
  const list = listItems(db, 'kuliah', {}, surauId)
    .filter((k) => k.status !== 'batal' && k.date >= from && k.date <= to)
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  for (const k of list) {
    const day = byDate.get(k.date) ?? [];
    byDate.set(k.date, day);
    if (day.length >= MAX_KULIAH_A_DAY) continue;
    const p = getItem(db, 'penceramah', k.penceramahId, surauId);
    const speaker = p === null ? '' : line([p.title, p.name].filter(Boolean).join(' '), NAME_MAX);
    const kitab = k.kitabId === undefined ? '' : line(getItem(db, 'kitab', k.kitabId, surauId)?.title, TEXT_MAX);
    const topic = line(k.topic, TEXT_MAX);
    const photo = p?.photoAssetId === undefined ? undefined : photoOf(p.photoAssetId);
    day.push({
      time: line(k.time, TIME_MAX),
      ...(SLOTS.includes(k.slot) ? { slot: k.slot } : {}),
      title: line(k.label, TEXT_MAX),
      ...(topic ? { topic } : {}),
      ...(kitab ? { kitab } : {}),
      ...(speaker ? { speaker } : {}),
      ...(photo ? { photo } : {}),
    });
  }
  return [...byDate].map(([date, kuliah]) => ({ date, kuliah }));
}

/**
 * The live document from the kept notice. A public live is published with its video id, an unlisted one without it. A
 * private live, or one whose box says nothing about it, is not announced at all. Whether the video may be embedded is
 * not known here, so it is not said.
 */
function liveData(db: DatabaseSync, surauId: string, surauName: string, now: Date): Record<string, unknown> {
  const row = readLiveNoticeRow(db, surauId, now.getTime());
  if (row === null || (row.view.privacy !== 'public' && row.view.privacy !== 'unlisted')) return { live: false };
  const k = (row.view.kuliah ?? null) as { title?: unknown; speaker?: unknown } | null;
  const speaker = line(k?.speaker, NAME_MAX);
  return {
    live: true,
    // the same fallback as the YouTube broadcast title
    title: line(k?.title, TEXT_MAX) || line(surauName === '' ? 'Siaran langsung' : `Kuliah ${surauName}`, TEXT_MAX),
    ...(speaker ? { speaker } : {}),
    startedAt: String(row.view.startedAt),
    ...(row.view.privacy === 'public' ? { videoId: String(row.view.videoId) } : {}),
    expiresAt: new Date(row.updatedAt + NOTICE_STALE_MS).toISOString(),
  };
}

type PhotoOf = (ref: ImageRef, slot?: ImageSlotKey) => string | undefined;

/** How long a programme stays after its start, as on the TV (core rotation.ts). */
const hideAfter = (settings: ReturnType<typeof getSettings>): number => {
  const v = settings.programKhas?.hideAfterMinutes;
  return typeof v === 'number' && Number.isFinite(v) ? v : 5;
};

/** A marked post that can still show. */
interface ShowablePost {
  /** `<kind>/<id>`; never part of a document. */
  key: string;
  /** The first day from today on which it shows. */
  first: string;
  /** Its public form; null when it has nothing to show (yet). */
  make: (photoOf: PhotoOf) => Record<string, unknown> | null;
}

/**
 * The marked posts that can still show, now or later, in display order: not ended, not cancelled. The one filter of the
 * document, of the number of marked posts and of their limit.
 *
 * Each carries the days it may be shown; the edge picks the ones of the moment by the
 * post's own dates, times and weekdays, read as the TV reads them (core rotation.ts). The mark alone decides whether a
 * post is public: it is, also when its feature is off on the TV. Announcements first, then programmes, then posters. A
 * cancelled programme is left out. A poster's title is the surau's own label for it and never goes out; a poster without
 * its picture has nothing to show.
 */
export function showablePosts(db: DatabaseSync, surauId: string, now: Date): ShowablePost[] {
  const settings = getSettings(db, surauId);
  const tz = tzOf(settings);
  const hideAfterMinutes = hideAfter(settings);
  const today = dateOf(now, tz);
  const marks = new Set(db.prepare('SELECT kind, item_id FROM public_posts WHERE surau_id = ?').all(surauId).map((r) => `${String(r.kind)}/${String(r.item_id)}`));
  if (marks.size === 0) return [];
  const marked = <T extends { id: string }>(kind: string, list: T[]): T[] => list.filter((x) => marks.has(`${kind}/${x.id}`));
  const pictureOf = (photoOf: PhotoOf, ref: ImageRef | undefined, slot: ImageSlotKey): { photo?: string } => {
    const photo = ref === undefined ? undefined : photoOf(ref, slot);
    return photo === undefined ? {} : { photo };
  };
  const found: ShowablePost[] = [];
  const later = (from: string | undefined): string => (from === undefined || from < today ? today : from);
  const news = marked('pengumuman', listItems(db, 'pengumuman', {}, surauId))
    .filter((p) => today <= p.to && p.from <= p.to)
    .sort((a, b) => b.priority - a.priority || a.from.localeCompare(b.from));
  for (const p of news) {
    const text = lines(p.body, BODY_MAX);
    found.push({
      key: `pengumuman/${p.id}`,
      first: later(p.from),
      make: (photoOf) => ({ kind: 'pengumuman', from: p.from, to: p.to, title: line(p.title, TEXT_MAX), ...(text ? { text } : {}), ...pictureOf(photoOf, p.pictureAssetId, 'pengumuman') }),
    });
  }
  const programmes = marked('programKhas', listItems(db, 'programKhas', {}, surauId))
    .filter((p) => p.status !== 'batal' && today <= p.showTo && p.showFrom <= p.showTo)
    .sort((a, b) => a.at.localeCompare(b.at));
  for (const p of programmes) {
    const at = dateTimeInstant(p.at, tz);
    if (at === null) continue;
    const until = new Date(at.getTime() + hideAfterMinutes * 60_000);
    if (until <= now) continue;
    const text = lines(p.note, BODY_MAX);
    const time = p.at.slice(11, 16);
    found.push({
      key: `programKhas/${p.id}`,
      first: later(p.showFrom),
      make: (photoOf) => ({
        kind: 'programKhas',
        from: p.showFrom,
        to: p.showTo,
        until: until.toISOString(),
        title: line(p.title, TEXT_MAX),
        date: p.at.slice(0, 10),
        // the app writes 23:59 for a programme without a time
        ...(HHMM_RE.test(time) && time !== '23:59' ? { time } : {}),
        ...(text ? { text } : {}),
        ...pictureOf(photoOf, p.assetId, 'programKhas'),
      }),
    });
  }
  const posters = marked('poster', listItems(db, 'poster', {}, surauId))
    .filter((p) => (p.to === undefined || today <= p.to) && p.days.length > 0)
    .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
  for (const p of posters) {
    const start = later(p.from);
    const first = [0, 1, 2, 3, 4, 5, 6].map((n) => addDays(start, n)).find((day) => p.days.includes('umum') || p.days.includes(DAY_KEYS[klWeekday(day)]!));
    // its weekdays never fall inside its dates
    if (first === undefined || (p.to !== undefined && first > p.to)) continue;
    found.push({
      key: `poster/${p.id}`,
      first,
      make: (photoOf) => {
        const { photo } = pictureOf(photoOf, p.assetId, 'poster');
        return photo === undefined
          ? null
          : {
              kind: 'poster',
              ...(p.from === undefined ? {} : { from: p.from }),
              ...(p.to === undefined ? {} : { to: p.to }),
              ...(p.days.includes('umum') ? {} : { days: [...new Set(p.days)] }),
              photo,
            };
      },
    });
  }
  return found;
}

/** Past MAX_POSTS, those shown today stay, then the soonest to come. Only a post that stays asks for its picture. */
function posts(db: DatabaseSync, surauId: string, now: Date, photoOf: PhotoOf): Record<string, unknown>[] {
  const found = showablePosts(db, surauId, now);
  const kept = new Set([...found].sort((a, b) => a.first.localeCompare(b.first)).slice(0, MAX_POSTS));
  return found.filter((f) => kept.has(f)).map((f) => f.make(photoOf)).filter((p) => p !== null);
}

/** A document past the edge's size loses the topics and kitab, then its last days (or its last posts), so that the rest still publishes. */
function fit(doc: PublicDoc): PublicDoc {
  const tooBig = (): boolean => Buffer.byteLength(JSON.stringify(doc)) > DOC_MAX_BYTES;
  const posts = doc.data.posts as unknown[] | undefined;
  while (posts !== undefined && posts.length > 0 && tooBig()) posts.pop();
  const days = doc.data.days as { kuliah?: Record<string, unknown>[] }[] | undefined;
  if (days === undefined || !tooBig()) return doc;
  for (const day of days) {
    for (const k of day.kuliah ?? []) {
      delete k.topic;
      delete k.kitab;
    }
  }
  while (days.length > 0 && tooBig()) days.pop();
  return doc;
}

export function buildDoc(
  db: DatabaseSync,
  o: { surauId: string; item: PublicItem; sites: string[]; now: Date; photoOf: PhotoOf },
): PublicDoc {
  const settings = getSettings(db, o.surauId);
  const tz = tzOf(settings);
  const own = line(settings.surauInfo.name, NAME_MAX);
  const surau = own || line(db.prepare('SELECT name FROM suraus WHERE id = ?').get(o.surauId)?.name, NAME_MAX);
  const [from, to] = monthSpan(tz, o.now);
  const data =
    o.item === 'siaran-langsung'
      ? liveData(db, o.surauId, surau, o.now)
      : o.item === 'hebahan'
        ? { posts: posts(db, o.surauId, o.now, o.photoOf) }
      : o.item === 'solat-hari-ini' || o.item === 'solat-bulan'
        ? { days: solatDays(db, o.surauId, from, to) }
        : { days: kuliahDays(db, o.surauId, from, to, o.photoOf) };
  return fit({ v: 1, item: o.item, surau, tz, updated: o.now.toISOString(), sites: o.sites, data });
}
