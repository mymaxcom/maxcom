import type { DatabaseSync } from 'node:sqlite';
import { UNSTATED_SOURCE, attributionOf, dateOf, hadisPool, klDateOf, klInstant, tzOf } from '@surau/core';
import type { AyatCard, ContentKind, Hadis, HadisSettings, ImageRef, ImageSlotKey, KioskContent, KioskHadis, KuliahView, Settings, TugasanView } from '@surau/core';
import { resolveImageId } from './imageAdjust.ts';
import { getAssetPath } from './assets/store.ts';
import { buildTabung } from './finance/tabung.ts';
import { getItem, listItems } from './content/store.ts';
import { readAudioIndex } from './islamic/fetch.ts';
import { AYAT_COUNTS, BUNDLED_DIR, ayatForDay, quranCached, quranCredits } from './islamic/quranStore.ts';
import type { AyatSettings } from './islamic/quranStore.ts';

const DAY_MS = 24 * 60 * 60_000;

type Raw = Record<string, unknown> | undefined;
const feat = (s: Settings, k: string): Raw => (s as unknown as Record<string, Raw>)[k];
const num = (v: unknown, fallback: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);

/** Drops the audit fields (who changed it, when): the kiosk never needs them. */
function pub<T extends { updatedAt?: string; updatedBy?: string }>(item: T): T {
  const { updatedAt: _a, updatedBy: _b, ...rest } = item;
  return rest as unknown as T;
}

const listIn = <K extends ContentKind>(db: DatabaseSync, kind: K, surauId: string) => listItems(db, kind, undefined, surauId).map(pub);

function addDays(date: string, n: number): string {
  return klDateOf(new Date(klInstant(date, '12:00').getTime() + n * DAY_MS));
}

/**
 * A hadis as the TV gets it: the BM attribution and the credit already resolved, no audit fields. Only an item
 * that carries the box-written `ext` is a HadeethEnc hadis (grade chip, credit); an own item never shows either.
 */
function kioskHadis(h: Hadis): KioskHadis {
  const provider = h.ext?.provider === 'hadeethenc' ? h.ext : null;
  const attr = provider ? attributionOf(provider.attributionAr) : null;
  // A HadeethEnc attribution MAXCOM has no Malay name for is left out: raw Arabic does not belong on the Malay card.
  const attribution = provider
    ? attr?.short ?? null
    : h.source === UNSTATED_SOURCE ? null : h.source;
  return {
    id: h.id,
    textMs: h.textMs,
    ...(h.textAr !== undefined ? { textAr: h.textAr } : {}),
    ...(h.intro !== undefined ? { intro: h.intro } : {}),
    // the English translation rides beside the Malay one: each TV picks by its own language
    ...(h.textEn !== undefined ? { textEn: h.textEn } : {}),
    ...(h.introEn !== undefined ? { introEn: h.introEn } : {}),
    ...(h.title !== undefined ? { title: h.title } : {}),
    ...(provider && h.grade !== undefined ? { grade: h.grade } : {}),
    attribution,
    ...(attr?.short === 'Muttafaq alaih' && attr.long !== null ? { attributionLong: attr.long } : {}),
    ...(provider && provider.attributionAr.trim() !== '' ? { attributionAr: provider.attributionAr } : {}),
    ...(provider ? { credit: 'HadeethEnc.com' as const } : {}),
  };
}

/**
 * The KL date the "Pilihan harian" Quran reading started for this surau: stored once (sync_state) the first day the
 * card is built in daily mode, then read back; day 0 shows Al-Fatihah 1-3.
 */
export function ayatDailyAnchor(db: DatabaseSync, surauId: string, today: string): string {
  const key = `ayat_daily_anchor:${surauId}`;
  try {
    db.prepare('INSERT OR IGNORE INTO sync_state (key, value) VALUES (?, ?)').run(key, today);
    const row = db.prepare('SELECT value FROM sync_state WHERE key = ?').get(key);
    const v = row === undefined ? null : String(row.value);
    return v !== null && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : today;
  } catch {
    return today;
  }
}

function ayatSettingsOf(settings: Settings): AyatSettings {
  const a = feat(settings, 'ayatCard') ?? {};
  const pick = a.pick === 'manual' || a.pick === 'random' ? a.pick : 'daily';
  return { pick, surah: num(a.surah, 2), ayatFrom: num(a.ayatFrom, 255), ayatTo: num(a.ayatTo, 255) };
}

/**
 * `bundleDir`: the texts shipped with the program (default the real folder). The content carries the Malay and the
 * English translation together, because a TV may have its own language (tvProfiles): the TV picks.
 */
export function buildKioskContent(db: DatabaseSync, dataDir: string, now: Date, settings: Settings, surauId: string, bundleDir: string = BUNDLED_DIR): KioskContent {
  const list = <K extends ContentKind>(d: DatabaseSync, kind: K) => listIn(d, kind, surauId);
  const tz = tzOf(settings);
  const today = dateOf(now, tz);
  /** The kiosk loads plain `/assets/<id>`: an adjusted picture is swapped for its derived asset id. */
  const img = (slot: ImageSlotKey, ref: ImageRef | undefined): string | undefined =>
    ref === undefined ? undefined : resolveImageId(db, dataDir, slot, ref, surauId);
  const withImg = <K extends string>(key: K, id: string | undefined): { [P in K]?: string } =>
    (id === undefined ? {} : { [key]: id }) as { [P in K]?: string };

  const kuliahLast = addDays(today, Math.max(0, num(feat(settings, 'kuliahCard')?.daysAhead, 7)));
  const kuliah: KuliahView[] = [];
  for (const k of listItems(db, 'kuliah', undefined, surauId)) {
    if (k.date < today || k.date > kuliahLast) continue;
    // A speaker deleted on the other side of a sync leaves the kuliah on the TV, without a name (never silently gone).
    const p = getItem(db, 'penceramah', k.penceramahId, surauId);
    const kit = k.kitabId === undefined ? null : getItem(db, 'kitab', k.kitabId, surauId);
    const view: KuliahView = {
      ...pub(k),
      penceramah: p === null ? null : { name: p.name, ...(p.title !== undefined ? { title: p.title } : {}), ...withImg('photoAssetId', img('penceramah', p.photoAssetId)) },
      ...(kit ? { kitab: { title: kit.title, ...withImg('coverAssetId', img('kitab', kit.coverAssetId)) } } : {}),
    };
    kuliah.push(view);
  }
  kuliah.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time) || a.id.localeCompare(b.id));

  const pengumuman = list(db, 'pengumuman')
    .filter((p) => p.from <= today && today <= p.to)
    .map(({ pictureAssetId, ...rest }) => ({ ...rest, ...withImg('pictureAssetId', img('pengumuman', pictureAssetId)) }));
  const ticker = list(db, 'ticker').filter((t) => t.from <= today && today <= t.to);
  const posters = list(db, 'poster').map((p) => ({ ...p, assetId: img('poster', p.assetId) ?? '' })).sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
  // Videos: an upload whose file this box lacks (the item arrived by sync from another box) is left out, never a black screen.
  const videos = list(db, 'video')
    .filter((v) => v.source !== 'upload' || (v.assetId !== undefined && getAssetPath(db, dataDir, v.assetId) !== null))
    .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
  const programKhas = list(db, 'programKhas')
    .filter((p) => p.showTo >= today)
    .map(({ assetId, ...rest }) => ({ ...rest, ...withImg('assetId', img('programKhas', assetId)) }));

  const takwimCount = Math.max(0, Math.floor(num(feat(settings, 'takwim')?.count, 3)));
  const takwim = list(db, 'takwim')
    .filter((t) => t.date >= today)
    .map(({ assetId, ...rest }) => ({ ...rest, ...withImg('assetId', img('takwim', assetId)) }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
    .slice(0, takwimCount);

  const tugasanLast = addDays(today, Math.max(0, num(feat(settings, 'tugasan')?.daysAhead, 14)));
  const tugasan: TugasanView[] = [];
  for (const t of listItems(db, 'tugasan', undefined, surauId)) {
    if (t.date < today || t.date > tugasanLast) continue;
    const p = getItem(db, 'petugas', t.petugasId, surauId);
    if (!p) continue;
    tugasan.push({
      ...pub(t),
      petugas: { name: p.name, ...withImg('photoAssetId', img('petugas', p.photoAssetId)) },
    });
  }
  tugasan.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));

  // Hadis: today's pool by source, grade, order and the day's window (the rotation shows one per cycle).
  const hadisPicked = hadisPool(listItems(db, 'hadis', undefined, surauId), (feat(settings, 'hadis') ?? {}) as Partial<HadisSettings>, today);
  const hadisToday = hadisPicked.map(kioskHadis);

  const worldTimes = list(db, 'worldTime').sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
  const zikir = list(db, 'zikir').sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));

  const slots = list(db, 'tilawahSlot').filter((s) => s.enabled);
  const reciter = String(feat(settings, 'tilawah')?.reciter ?? 'Husary_64kbps');
  const available: KioskContent['tilawah']['available'] = {};
  let reciterName: string | null = null;
  for (const surah of new Set(slots.map((s) => s.surah))) {
    const idx = readAudioIndex(dataDir, reciter, surah);
    if (idx && idx.ayatCount === AYAT_COUNTS[surah - 1]) {
      available[surah] = { reciter, reciterName: idx.reciterName, ayatCount: idx.ayatCount };
      reciterName ??= idx.reciterName;
    }
  }

  const quran = quranCached(dataDir, bundleDir);
  const credit = quranCredits(quran);
  const ayatSettings = ayatSettingsOf(settings);
  // the daily reading carries on from the day it started (kept once per surau, so restarts and the whole day agree)
  const anchor = ayatSettings.pick === 'daily' && quran ? ayatDailyAnchor(db, surauId, today) : today;
  const ayatOn = (date: string): AyatCard | null => (quran ? ayatForDay(quran, ayatSettings, date, anchor) : null);

  return {
    date: today,
    kuliah,
    pengumuman,
    ticker,
    posters,
    videos,
    programKhas,
    takwim,
    hadisToday,
    // Kept for a TV on a cached older bundle, whose content check wants this key (it ignores the value).
    hadis: null,
    worldTimes,
    tugasan,
    ayat: { today: ayatOn(today), tomorrow: ayatOn(addDays(today, 1)) },
    zikir,
    tilawah: { slots, available },
    credits: {
      translation: credit.ms?.ms ?? '',
      ...(credit.en ? { translationEn: credit.en.en } : {}),
      font: 'Tulisan Al-Quran: KFGQPC Uthmanic Hafs',
      audio: `Bacaan: ${reciterName ?? reciter} (EveryAyah.com)`,
    },
    tabung: buildTabung(db, now, settings, surauId),
  };
}
