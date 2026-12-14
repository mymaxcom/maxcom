import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, renderHook, waitFor } from '@testing-library/preact';
import type { KioskContent } from '@surau/core';
import { makeView } from './helpers.tsx';
import { buildFileList, renderSw } from '../build/sw-plugin.ts';
import { resetSharedStream } from '../src/data/bundle.ts';
import { useContent } from '../src/data/content.ts';
import { packHash } from '../src/themes/index.ts';

/** The real worker source over an in-memory Cache API, wired to the page: what the TV can still show with the box off. */
const ORIGIN = 'https://box.local';
const id = (c: string): string => c.repeat(64);
const BG_TODAY = id('1');
const BG_OTHER = id('2');
const MENU = id('3');
const MENU_SOLAT = id('4');
const AZAN = id('5');
const QR = id('6');
const POSTER = id('7');
const OLD = id('8');
const VIDEO = id('9');
const LOGO = '/surau-logo?v=aaaa1111';
const OLD_LOGO = '/surau-logo?v=bbbb2222';
const PACK = { assetId: id('e'), version: 1, title: 'T', base: 'creative', contract: 1, bytes: 1, fonts: [], screens: [], images: { solat: 'jpg' }, defaults: {} };
const PACK_DIR = `/themes/hijau-contoh/${packHash(PACK)}`;

const CONTENT = {
  date: '2026-11-03', kuliah: [], pengumuman: [], ticker: [], programKhas: [], takwim: [], hadisToday: [], worldTimes: [], tugasan: [],
  posters: [{ id: 'p1', assetId: POSTER, title: 'P', days: ['umum'], order: 0 }],
  videos: [{ id: 'v1', assetId: VIDEO, source: 'upload', title: 'V', days: ['umum'], order: 0, durationSec: 30 }],
  tabung: { rows: [], qrAssetId: QR },
  ayat: { today: null, tomorrow: null }, zikir: [], tilawah: { slots: [], available: {} }, credits: { translation: '', font: '', audio: '' },
} as unknown as KioskContent;

const SETTINGS = {
  backgrounds: { enabled: true, images: ['default-1', BG_TODAY, BG_OTHER], rotate: 'daily' },
  firstAzanSubuh: { enabled: true, minutesBefore: 10, audioFile: AZAN },
  kioskTemplate: { enabled: true, templateId: 'hijau-contoh' },
  themeStyle: {
    styles: { 'hijau-contoh': { semua: { bgImage: MENU }, skrin: { solat: { bgImage: MENU_SOLAT } } } },
    packs: { 'hijau-contoh': PACK },
  },
} as never;

function worker() {
  let up = true;
  const asked: string[] = [];
  const stores = new Map<string, Map<string, Response>>();
  const open = async (name: string) => {
    const m = stores.get(name) ?? new Map<string, Response>();
    stores.set(name, m);
    return {
      match: async (u: string) => m.get(new URL(u, ORIGIN).href)?.clone(),
      put: async (u: string, r: Response) => { m.set(new URL(u, ORIGIN).href, r); },
      keys: async () => [...m.keys()].map((url) => ({ url })),
      delete: async (r: { url: string }) => m.delete(r.url),
    };
  };
  const on: Record<string, (e: unknown) => void> = {};
  const self = { location: { origin: ORIGIN }, addEventListener: (t: string, fn: (e: unknown) => void) => { on[t] = fn; } };
  const net = async (r: { url: string }): Promise<Response> => {
    if (!up) throw new TypeError('box off');
    asked.push(new URL(r.url).pathname);
    return new Response('bytes');
  };
  new Function('self', 'caches', 'fetch', renderSw(buildFileList(['index.html'])))(self, { open, keys: async () => [...stores.keys()], delete: async (n: string) => stores.delete(n) }, net);
  const request = async (path: string, init: { range?: string; destination?: string } = {}): Promise<boolean> => {
    let answer: Promise<Response> | null = null;
    const req = { method: 'GET', url: ORIGIN + path, mode: 'no-cors', destination: init.destination ?? '', headers: new Headers(init.range ? { range: init.range } : {}) };
    on.fetch!({ request: req, respondWith: (p: Promise<Response>) => { answer = p; } });
    return (answer ?? net(req)).then((r) => r.ok, () => false);
  };
  const waits: Promise<unknown>[] = [];
  return {
    request, asked, waits,
    seed: async (path: string) => { await request(path); },
    off: () => { up = false; },
    postMessage: (data: unknown) => on.message!({ data, waitUntil: (p: Promise<unknown>) => waits.push(p) }),
    size: () => [...(stores.get('surau-media-v1') ?? new Map()).keys()].length,
  };
}

let w: ReturnType<typeof worker>;
beforeEach(() => {
  resetSharedStream();
  localStorage.clear();
  w = worker();
  Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: { controller: { postMessage: w.postMessage } } });
  vi.stubGlobal('fetch', async (input: string) => {
    if (input === '/api/kiosk/content') return new Response(JSON.stringify({ version: 1, content: CONTENT }));
    return new Response('x', { status: (await w.request(input)) ? 200 : 503 });
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  delete (navigator as unknown as { serviceWorker?: unknown }).serviceWorker;
  localStorage.clear();
});

async function loaded(view = makeView('2026-11-03', '10:00', { settings: SETTINGS, logo: LOGO })) {
  const r = renderHook((v: typeof view) => useContent(v), { initialProps: view });
  await waitFor(() => expect(r.result.current.content).not.toBeNull());
  await new Promise((res) => setTimeout(res, 80));
  await Promise.all(w.waits);
  return r;
}

describe('what a TV can still show with the box off, after a content load (H9)', () => {
  it.each([
    ['the poster', `/assets/${POSTER}`],
    ['the background of today', `/assets/${BG_TODAY}`],
    ['the background of another day', `/assets/${BG_OTHER}`],
    ['the menu picture of every screen', `/assets/${MENU}`],
    ['the menu picture of one screen', `/assets/${MENU_SOLAT}`],
    ['the donation QR', `/assets/${QR}`],
    ['the surau logo', LOGO],
    ['the theme pack stylesheet', `${PACK_DIR}/bundle.css`],
    ['the theme pack picture of a screen not shown yet', `${PACK_DIR}/images/solat.jpg`],
  ])('%s', async (_name, path) => {
    await w.seed(`/assets/${BG_TODAY}`);
    await loaded();
    w.off();
    expect(await w.request(path)).toBe(true);
  });

  it('the first Subuh azan, which the audio element asks for as a byte range', async () => {
    await loaded();
    w.off();
    expect(await w.request(`/assets/${AZAN}`, { range: 'bytes=0-', destination: 'audio' })).toBe(true);
  });

  it('pictures no longer used and the old logo are dropped, and an uploaded video is never fetched whole', async () => {
    await w.seed(`/assets/${OLD}`);
    await w.seed(OLD_LOGO);
    await loaded();
    expect(w.asked).not.toContain(`/assets/${VIDEO}`);
    w.off();
    expect(await w.request(`/assets/${OLD}`)).toBe(false);
    expect(await w.request(OLD_LOGO)).toBe(false);
  });

  it('nothing is dropped while the surau settings are not known yet', async () => {
    await w.seed(`/assets/${BG_TODAY}`);
    const early = { ...makeView('2026-11-03', '10:00'), ready: false };
    await loaded(early);
    w.off();
    expect(await w.request(`/assets/${BG_TODAY}`)).toBe(true);
  });

  it('a background added in the settings is kept without a new content load', async () => {
    const before = makeView('2026-11-03', '10:00');
    const r = await loaded(before);
    r.rerender(makeView('2026-11-03', '10:00', { settings: SETTINGS, logo: LOGO }));
    await new Promise((res) => setTimeout(res, 80));
    w.off();
    expect(await w.request(`/assets/${BG_OTHER}`)).toBe(true);
  });
});
