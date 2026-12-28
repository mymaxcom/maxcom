import { klInstant } from '@surau/core';
import { afterEach, describe, expect, it } from 'vitest';
import { generateSyncKeyPair } from '../src/sync/syncKey.ts';
import { loginAs } from './authHelpers.ts';
import { buildCloud } from './support/fakeCloud.ts';
import type { TestCloud } from './support/fakeCloud.ts';
import { insertSite } from './support/sites.ts';
import type { TestSite } from './support/sites.ts';

/**
 * The live notice away from the surau: the box pushes the public notice view, the cloud keeps one row per surau and
 * answers `GET /api/live/notice` from it (never longer than 5 minutes after the last push). No credential is in it.
 */

const closers: Array<() => Promise<void>> = [];
afterEach(async () => {
  for (const c of closers.splice(0)) await c();
});

const OTHER = 'other';
const VID = 'dQw4w9WgXcQ';
const WATCH = `https://www.youtube.com/live/${VID}`;

interface Rig {
  cloud: TestCloud;
  clock: { t: number; now: () => Date };
  a: TestSite;
}

async function rig(): Promise<Rig> {
  const clock = { t: klInstant('2026-11-19', '20:00').getTime(), now: (): Date => new Date(clock.t) };
  const cloud = buildCloud('boxid0001', { now: clock.now });
  closers.push(cloud.close);
  const db = cloud.app.surau.db;
  db.prepare('INSERT INTO suraus (id, name, created_at, created_by) VALUES (?, ?, ?, ?)').run(OTHER, 'Surau Lain', clock.now().toISOString(), 'test');
  const a = insertSite(db, { boxId: 'aaaa000000000001' });
  db.prepare('UPDATE sites SET public_jwk = ? WHERE box_id = ?').run(JSON.stringify(generateSyncKeyPair().publicJwk), a.boxId);
  return { cloud, clock, a };
}

const view = (o: Record<string, unknown> = {}): Record<string, unknown> => ({
  active: true,
  videoId: VID,
  watchUrl: WATCH,
  startedAt: '2026-11-19T11:55:00.000Z',
  kuliah: { title: 'Kuliah Maghrib', speaker: 'Penceramah Contoh', time: '19:15' },
  editedText: null,
  editedBy: null,
  editedAt: null,
  frame: false,
  ...o,
});

const put = (r: Rig, body: unknown, headers: Record<string, string> = r.a.headers) =>
  r.cloud.app.inject({ method: 'PUT', url: '/api/sync/live-notice', headers, payload: body as object });
const get = (r: Rig, headers: Record<string, string>) => r.cloud.app.inject({ method: 'GET', url: '/api/live/notice', headers });

describe('the live notice through the cloud', () => {
  it('site push then cloud GET returns active for that surau', async () => {
    const r = await rig();
    const admin = await loginAs(r.cloud.app, 'admin');
    expect((await get(r, admin.headers)).json()).toEqual({ active: false });
    const res = await put(r, view({ editedText: `Kongsi ${WATCH}`, editedBy: 'Ahli Contoh', editedAt: '2026-11-19T12:01:00.000Z' }));
    expect(res.statusCode).toBe(200);
    const got = await get(r, admin.headers);
    expect(got.statusCode).toBe(200);
    expect(got.json()).toEqual(view({ editedText: `Kongsi ${WATCH}`, editedBy: 'Ahli Contoh', editedAt: '2026-11-19T12:01:00.000Z' }));
    // the picture is never held here
    expect((await r.cloud.app.inject({ method: 'GET', url: '/api/live/notice/frame.jpg', headers: admin.headers })).statusCode).toBe(404);
  });

  it('keeps the word joiner after a dot inside a word, and no other invisible character', async () => {
    const r = await rig();
    const admin = await loginAs(r.cloud.app, 'admin');
    await put(r, view({ editedText: 'Kitab.\u2060com \u2060a\u2060b .\u2060 x\u200by\u202ez', editedBy: 'Ahli Contoh', editedAt: '2026-11-19T12:01:00.000Z' }));
    expect(((await get(r, admin.headers)).json() as { editedText: string }).editedText).toBe('Kitab.\u2060com ab . xyz');
  });

  it('says whether the live is private when its privacy is known, and nothing when it is not', async () => {
    const r = await rig();
    const admin = await loginAs(r.cloud.app, 'admin');
    await put(r, view({ privacy: 'private' }));
    expect((await get(r, admin.headers)).json()).toEqual(view({ private: true, unlisted: false }));
    await put(r, view({ privacy: 'public' }));
    expect((await get(r, admin.headers)).json()).toEqual(view({ private: false, unlisted: false }));
    await put(r, view({ privacy: 'unlisted' }));
    expect((await get(r, admin.headers)).json()).toEqual(view({ private: false, unlisted: true }));
    await put(r, view());
    expect((await get(r, admin.headers)).json()).toEqual(view());
  });

  it('a row older than 5 minutes reads as not active', async () => {
    const r = await rig();
    const admin = await loginAs(r.cloud.app, 'admin');
    await put(r, view());
    r.clock.t += 5 * 60_000 - 1000;
    expect(((await get(r, admin.headers)).json() as { active: boolean }).active).toBe(true);
    r.clock.t += 2000;
    expect((await get(r, admin.headers)).json()).toEqual({ active: false });
    // a heartbeat brings it back
    await put(r, view());
    expect(((await get(r, admin.headers)).json() as { active: boolean }).active).toBe(true);
  });

  it('another surau never sees the row', async () => {
    const r = await rig();
    await put(r, view());
    const other = await loginAs(r.cloud.app, 'admin', undefined, OTHER);
    expect((await get(r, other.headers)).json()).toEqual({ active: false });
    const rows = r.cloud.app.surau.db.prepare('SELECT surau_id FROM live_notice').all();
    expect(rows).toEqual([{ surau_id: 'sdm' }]);
  });

  it('a user session cannot PUT', async () => {
    const r = await rig();
    const admin = await loginAs(r.cloud.app, 'admin');
    expect((await put(r, view(), admin.headers)).statusCode).not.toBe(200);
    expect(r.cloud.app.surau.db.prepare('SELECT COUNT(*) AS n FROM live_notice').get()!.n).toBe(0);
    // no credentials at all
    expect((await put(r, view(), {})).statusCode).not.toBe(200);
  });

  it('PUT with oversized or malformed fields is cleaned or refused', async () => {
    const r = await rig();
    const admin = await loginAs(r.cloud.app, 'admin');
    // refused: the shapes that cannot be cleaned
    for (const bad of [
      view({ videoId: 'short' }),
      view({ videoId: 'abc def ghij' }),
      view({ startedAt: 'yesterday' }),
      view({ active: 'yes' }),
      view({ editedText: 123 }),
      view({ kuliah: 'x' }),
      [],
    ]) {
      expect((await put(r, bad)).statusCode, JSON.stringify(bad)).toBe(400);
    }
    expect(r.cloud.app.surau.db.prepare('SELECT COUNT(*) AS n FROM live_notice').get()!.n).toBe(0);
    // cleaned: long lines cut, a foreign link replaced by the one built from the id, unknown fields dropped, frame false
    const long = 'x'.repeat(5000);
    const res = await put(
      r,
      view({
        watchUrl: 'https://evil.example/phish',
        kuliah: { title: long, speaker: `${'y'.repeat(300)}\u0007`, time: '9:5', extra: 'drop' },
        editedText: `${WATCH} ${long}`,
        editedBy: long,
        frame: true,
        streamKey: 'SECRET-KEY',
        camera: 'rtsp://10.0.0.5/live',
        deviceId: 'dev-1',
      }),
    );
    expect(res.statusCode).toBe(200);
    const n = (await get(r, admin.headers)).json() as Record<string, unknown> & { kuliah: Record<string, unknown> };
    expect(n.watchUrl).toBe(WATCH);
    expect(n.frame).toBe(false);
    expect((n.kuliah.title as string).length).toBeLessThanOrEqual(100);
    expect((n.kuliah.speaker as string).length).toBeLessThanOrEqual(100);
    expect(n.kuliah.speaker).not.toMatch(/\u0007/);
    expect(n.kuliah.time).toBeNull();
    expect(Object.keys(n.kuliah).sort()).toEqual(['speaker', 'time', 'title']);
    expect((n.editedText as string).length).toBeLessThanOrEqual(1000);
    expect((n.editedBy as string).length).toBeLessThanOrEqual(80);
    expect(Object.keys(n).sort()).toEqual(['active', 'editedAt', 'editedBy', 'editedText', 'frame', 'kuliah', 'startedAt', 'videoId', 'watchUrl']);
    const stored = JSON.stringify(r.cloud.app.surau.db.prepare('SELECT * FROM live_notice').all());
    expect(stored).not.toMatch(/SECRET-KEY|rtsp|dev-1|evil\.example/);
  });

  it('PATCH on the cloud is refused', async () => {
    const r = await rig();
    const admin = await loginAs(r.cloud.app, 'admin');
    await put(r, view());
    const res = await r.cloud.app.inject({ method: 'PATCH', url: '/api/live/notice', headers: admin.headers, payload: { editedText: `Hai ${WATCH}` } });
    expect(res.statusCode).toBe(409);
    expect(res.json()).toMatchObject({ code: 'at_surau_only' });
    expect(((await get(r, admin.headers)).json() as { editedText: unknown }).editedText).toBeNull();
  });

  it('active false push clears the banner', async () => {
    const r = await rig();
    const admin = await loginAs(r.cloud.app, 'admin');
    await put(r, view());
    expect(((await get(r, admin.headers)).json() as { active: boolean }).active).toBe(true);
    expect((await put(r, { active: false })).statusCode).toBe(200);
    expect((await get(r, admin.headers)).json()).toEqual({ active: false });
  });
});
