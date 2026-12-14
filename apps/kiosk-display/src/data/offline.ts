import { sanitizeThemeStyles } from '@surau/core';
import type { KioskContent, Settings, ThemeStyleEntry } from '@surau/core';
import { packHash, resolveTheme } from '../themes/index.ts';

const SHA256 = /^[0-9a-f]{64}$/;

/** Every picture the content refers to (speaker and duty photos, covers, posters, notice pictures, programme and calendar images, the donation QR), once each. Never an uploaded video: it is read in ranges, not kept. */
export function assetIdsOf(content: KioskContent): string[] {
  const found = new Set<string>();
  const add = (v: unknown): void => {
    if (typeof v === 'string' && SHA256.test(v)) found.add(v);
  };
  for (const k of content.kuliah) {
    add(k.penceramah?.photoAssetId);
    add(k.kitab?.coverAssetId);
  }
  for (const p of content.posters) add(p.assetId);
  // A notice's picture (pengumuman bergambar, 2026.11.11): optional (`KioskPengumuman.pictureAssetId`).
  for (const p of content.pengumuman) add(p.pictureAssetId);
  for (const p of content.programKhas) add(p.assetId);
  for (const t of content.takwim) add(t.assetId);
  for (const t of content.tugasan) add(t.petugas?.photoAssetId);
  add(content.tabung?.qrAssetId);
  return [...found];
}

/** Every menu picture id the surau set for a theme (all-screens layer and each screen). */
export function menuImageIds(settings: Settings, theme: string, override?: ThemeStyleEntry): string[] {
  const all = sanitizeThemeStyles(settings.themeStyle?.styles);
  const e = override ?? (Object.prototype.hasOwnProperty.call(all, theme) ? all[theme] : undefined);
  if (!e) return [];
  const ids = new Set<string>();
  if (e.semua.bgImage) ids.add(e.semua.bgImage);
  for (const s of Object.values(e.skrin)) if (s?.bgImage) ids.add(s.bgImage);
  return [...ids];
}

/**
 * The box files the settings refer to: the whole backgrounds list (another one shows tomorrow), the menu pictures of the
 * theme on stage (and of the base it falls back to) and the first Subuh azan.
 */
export function settingsAssetIds(settings: Settings): string[] {
  const found = new Set<string>();
  const add = (v: unknown): void => {
    if (typeof v === 'string' && SHA256.test(v)) found.add(v);
  };
  const bg = settings.backgrounds;
  if (bg.enabled && Array.isArray(bg.images)) for (const v of bg.images as unknown[]) add(v);
  const theme = resolveTheme(settings);
  for (const name of new Set([theme.name, theme.base])) for (const v of menuImageIds(settings, name)) add(v);
  if (settings.firstAzanSubuh?.enabled === true) add(settings.firstAzanSubuh.audioFile);
  return [...found];
}

/** The files kept under an address of their own: the surau logo, and the stylesheet and pictures of an uploaded theme. */
export function ownAddressUrls(settings: Settings, logo: string | null): string[] {
  const out = logo !== null ? [logo] : [];
  const { name, pack, cssUrl } = resolveTheme(settings);
  if (pack !== null && cssUrl !== null) {
    out.push(cssUrl);
    for (const [key, ext] of Object.entries(pack.images)) out.push(`/themes/${name}/${packHash(pack)}/images/${key}.${ext}`);
  }
  return out;
}
