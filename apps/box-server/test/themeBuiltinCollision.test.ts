import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.ts';
import { getAssetPath, putAsset } from '../src/assets/store.ts';
import { getSettings, getVersion, putFeature } from '../src/settingsStore.ts';
import { PACK_MIME } from '../src/themes/packFormat.ts';
import { createThemeStore, hashOf, retireCollidingPacks } from '../src/themes/store.ts';
import { LOCAL_SURAU_ID } from '../src/tenant.ts';
import { ensureSurau } from './support/surauRow.ts';
import { manifestJson as json, zip } from './support/themePacks.ts';

const apps: FastifyInstance[] = [];
const dirs: string[] = [];
afterEach(async () => {
  for (const a of apps.splice(0)) await a.close().catch(() => undefined);
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

function box(role?: 'cloud'): { app: FastifyInstance; db: DatabaseSync; dir: string } {
  const dir = mkdtempSync(join(tmpdir(), 'surau-collide-'));
  dirs.push(dir);
  const app = buildApp(join(dir, 'test.db'), role === 'cloud' ? { dataDir: dir, role, boxId: 'c'.repeat(16) } : { dataDir: dir });
  apps.push(app);
  return { app, db: app.surau.db, dir };
}

const record = (assetId: string, title = 'Tema lama') => ({
  assetId, version: 2, title, base: 'creative', contract: 1, bytes: 900, fonts: [], screens: [], images: {}, defaults: {},
});

/** A pack stored before this release under a name that is a built-in theme now: written as the old box wrote it (no check). */
function legacyPack(db: DatabaseSync, dir: string, surauId: string, name: string, marker: string): { assetId: string; folder: string } {
  const z = zip({ 'theme.json': json({ name, title: 'Tema lama', version: 2 }), 'theme.css': `.stage{--accent:#0a0} /* ${marker} */` });
  const asset = putAsset(db, dir, z, PACK_MIME, 'sync');
  const folder = join(dir, 'themes', name, hashOf(asset.id));
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, 'bundle.css'), '.stage{}');
  const row = db.prepare("SELECT json FROM settings WHERE surau_id = ? AND feature = 'themeStyle'").get(surauId);
  const stored = typeof row?.json === 'string' ? (JSON.parse(row.json) as { packs?: Record<string, unknown> }) : {};
  const next = { ...stored, packs: { ...(stored.packs ?? {}), [name]: record(asset.id) } };
  db.prepare(
    `INSERT INTO settings (surau_id, feature, json, updated_at, updated_by, rev, edited_at, origin) VALUES (?, 'themeStyle', ?, '2026-11-20T00:00:00.000Z', 'local', 'r1|dev', '2026-11-20T00:00:00.000Z', 'local')
     ON CONFLICT(surau_id, feature) DO UPDATE SET json = excluded.json`,
  ).run(surauId, JSON.stringify(next));
  return { assetId: asset.id, folder };
}

const rawPacks = (db: DatabaseSync, surauId: string): Record<string, unknown> => {
  const row = db.prepare("SELECT json FROM settings WHERE surau_id = ? AND feature = 'themeStyle'").get(surauId);
  return typeof row?.json === 'string' ? ((JSON.parse(row.json) as { packs?: Record<string, unknown> }).packs ?? {}) : {};
};

describe('a pack named like a new built-in theme', () => {
  it('a stored pack named bar is retired at start and the packs map can be written again', () => {
    const { db, dir } = box();
    putFeature(db, 'themeStyle', { packs: { 'hijau-siti': record('b'.repeat(64), 'Hijau Siti') } }, 'test', undefined, LOCAL_SURAU_ID);
    legacyPack(db, dir, LOCAL_SURAU_ID, 'bar', 'x');
    // before: a save that carries the stored map with that record changed (an older box's newer copy of it) is refused
    const stale = { ...rawPacks(db, LOCAL_SURAU_ID), bar: record('e'.repeat(64), 'Tema lama dua') };
    expect(() => putFeature(db, 'themeStyle', { packs: stale }, 'test', undefined, LOCAL_SURAU_ID)).toThrow();
    // starting the store (a box start) retires it
    createThemeStore({ db, dataDir: dir, now: () => new Date(), role: 'box' });
    expect(rawPacks(db, LOCAL_SURAU_ID).bar).toEqual({ removed: true });
    expect(Object.keys(getSettings(db, LOCAL_SURAU_ID).themeStyle.packs)).toEqual(['hijau-siti']);
    // after: a whole-map save works, and so does a normal install-style entry write
    expect(() => putFeature(db, 'themeStyle', { packs: rawPacks(db, LOCAL_SURAU_ID) }, 'test', undefined, LOCAL_SURAU_ID)).not.toThrow();
    expect(() => putFeature(db, 'themeStyle', { packs: { 'biru-laut': record('c'.repeat(64), 'Biru Laut') } }, 'test', undefined, LOCAL_SURAU_ID)).not.toThrow();
    expect(Object.keys(getSettings(db, LOCAL_SURAU_ID).themeStyle.packs).sort()).toEqual(['biru-laut', 'hijau-siti']);
  });

  it('retiring removes the bundle folder and keeps the styles', () => {
    const { db, dir } = box();
    const { assetId, folder } = legacyPack(db, dir, LOCAL_SURAU_ID, 'flipboard', 'y');
    putFeature(db, 'themeStyle', { styles: { flipboard: { semua: { accent: '#ff0000', shade: 50 } } } }, 'test', undefined, LOCAL_SURAU_ID);
    putFeature(db, 'kioskTemplate', { templateId: 'flipboard' }, 'test', undefined, LOCAL_SURAU_ID);
    expect(existsSync(folder)).toBe(true);
    expect(retireCollidingPacks(db, { dataDir: dir, now: new Date() })).toEqual(['flipboard']);
    expect(existsSync(folder)).toBe(false);
    expect(existsSync(join(dir, 'themes', 'flipboard'))).toBe(false);
    const s = getSettings(db, LOCAL_SURAU_ID);
    expect(s.themeStyle.styles.flipboard?.semua).toMatchObject({ accent: '#ff0000', shade: 50 });
    expect(s.kioskTemplate.templateId).toBe('flipboard');
    expect(rawPacks(db, LOCAL_SURAU_ID).flipboard).toEqual({ removed: true });
    // the stored file no record points at goes too, on a box
    expect(getAssetPath(db, dir, assetId)).toBeNull();
  });

  it('nothing is retired on a clean box', () => {
    const { db, dir } = box();
    putFeature(db, 'themeStyle', { packs: { 'hijau-siti': record('b'.repeat(64)) } }, 'test', undefined, LOCAL_SURAU_ID);
    const before = getVersion(db, LOCAL_SURAU_ID);
    const log = Number(db.prepare('SELECT COUNT(*) AS n FROM change_log').get()!.n);
    expect(retireCollidingPacks(db, { dataDir: dir, now: new Date() })).toEqual([]);
    expect(getVersion(db, LOCAL_SURAU_ID)).toBe(before);
    expect(Number(db.prepare('SELECT COUNT(*) AS n FROM change_log').get()!.n)).toBe(log);
    // and a second run after a retirement finds nothing more
    legacyPack(db, dir, LOCAL_SURAU_ID, 'bar', 'z');
    expect(retireCollidingPacks(db, { dataDir: dir, now: new Date() })).toEqual(['bar']);
    expect(retireCollidingPacks(db, { dataDir: dir, now: new Date() })).toEqual([]);
  });

  it('the cloud retires per surau', () => {
    const { db, dir } = box('cloud');
    for (const id of ['sdm-a', 'sdm-b', 'sdm-c']) ensureSurau(db, id, `Surau ${id}`);
    legacyPack(db, dir, 'sdm-a', 'bar', 'a');
    legacyPack(db, dir, 'sdm-b', 'flipboard', 'b');
    putFeature(db, 'themeStyle', { packs: { 'hijau-siti': record('d'.repeat(64)) } }, 'test', undefined, 'sdm-c');
    expect(retireCollidingPacks(db, { dataDir: dir, now: new Date(), role: 'cloud' }).sort()).toEqual(['bar', 'flipboard']);
    expect(rawPacks(db, 'sdm-a').bar).toEqual({ removed: true });
    expect(rawPacks(db, 'sdm-b').flipboard).toEqual({ removed: true });
    expect(Object.keys(rawPacks(db, 'sdm-c'))).toEqual(['hijau-siti']);
    expect(Object.keys(getSettings(db, 'sdm-c').themeStyle.packs)).toEqual(['hijau-siti']);
    expect(existsSync(join(dir, 'themes', 'bar'))).toBe(false);
    expect(existsSync(join(dir, 'themes', 'flipboard'))).toBe(false);
    // the cloud keeps the surau's own stored file (its holder table owns it)
  });

  it('a name that is not a built-in is never retired', () => {
    const { db, dir } = box();
    putFeature(db, 'themeStyle', { packs: { 'bar-hijau': record('b'.repeat(64)) } }, 'test', undefined, LOCAL_SURAU_ID);
    expect(retireCollidingPacks(db, { dataDir: dir, now: new Date() })).toEqual([]);
    expect(Object.keys(getSettings(db, LOCAL_SURAU_ID).themeStyle.packs)).toEqual(['bar-hijau']);
  });
});
