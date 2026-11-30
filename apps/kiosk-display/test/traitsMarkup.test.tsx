import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { act, cleanup, fireEvent, render } from '@testing-library/preact';
import { buildCycle, currentSlot, instantOf } from '@surau/core';
import type { KioskContent, SlotFeature } from '@surau/core';
import { makeView } from './helpers.tsx';
import type { ViewOpts } from './helpers.tsx';
import type { KioskView } from '../src/data/kiosk.ts';
import type { ContentView } from '../src/data/content.ts';
import type { LiveView } from '../src/data/live.ts';

const holder = vi.hoisted(() => ({ view: null as unknown as KioskView, cv: null as unknown as ContentView, live: null as unknown as LiveView }));
vi.mock('../src/data/kiosk.ts', () => ({ useKiosk: () => holder.view }));
vi.mock('../src/data/live.ts', () => ({ useLive: () => holder.live }));
vi.mock('../src/data/whep.ts', () => ({ openWhep: () => ({ close: async () => {}, location: () => null }) }));
vi.mock('../src/data/content.ts', async (importOriginal) => {
  const orig = await importOriginal<typeof import('../src/data/content.ts')>();
  return { ...orig, useContent: () => holder.cv };
});

import { App } from '../src/app.tsx';

const PHOTO = 'a'.repeat(64);
const POSTER = 'c'.repeat(64);
const base = { updatedAt: '2026-11-01T00:00:00Z', updatedBy: 'test' };
const NOT_LIVE: LiveView = { live: false, since: null, kuliah: null, audio: false, volume: 50, playable: false };
const ON_AIR: LiveView = {
  live: true,
  since: '2026-11-05T07:40:00.000Z',
  kuliah: { label: 'Kuliah Maghrib', penceramah: 'Ustaz Ahmad Fauzi', topic: 'Bab Ikhlas dan Niat' },
  audio: false,
  volume: 50,
  playable: true,
};

function content(): KioskContent {
  return {
    date: '2026-11-03',
    kuliah: [{
      ...base, id: 'k1', date: '2026-11-03', slot: 'maghrib', time: '19:15', label: 'Kuliah Maghrib', penceramahId: 'p1',
      topic: 'Tafsir Surah Al-Kahfi (siri 4)', status: 'aktif', penceramah: { name: 'Ustaz Abu Bakar Ahmad', title: 'Ustaz', photoAssetId: PHOTO },
    }],
    pengumuman: [], ticker: [],
    posters: [{ ...base, id: 'po1', title: 'Poster 1', assetId: POSTER, days: ['umum'], order: 1 }],
    programKhas: [], takwim: [], hadisToday: [],
    worldTimes: [], tugasan: [],
    ayat: { today: null, tomorrow: null }, zikir: [], tilawah: { slots: [], available: {} },
    credits: { translation: 't', font: 'f', audio: 'a' },
  } as KioskContent;
}

/** The whole display at a moment, optionally with a content card on screen (the rotation names it). */
export function showWith(card: SlotFeature | null, opts: ViewOpts = {}, date = '2026-11-03', hhmm = '15:52', live: LiveView = NOT_LIVE) {
  const c = content();
  const view = makeView(date, hhmm, opts);
  const cycle = buildCycle(c, view.settings, view.now);
  holder.view = view;
  holder.live = live;
  holder.cv = card === null
    ? { content: c, rotation: [], current: null, zikir: null, override: null }
    : { content: c, rotation: cycle.slots, current: currentSlot(cycle.slots, view.now, cycle.cycleStartSec), zikir: null, override: card };
  return render(<App />);
}
export const flush = async () => { for (let i = 0; i < 8; i++) await new Promise((res) => setTimeout(res, 10)); };
export const stageOf = (r: ReturnType<typeof render>) => r.container.querySelector('.stage') as HTMLElement;

let play: ReturnType<typeof vi.spyOn>;
beforeEach(() => { play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(() => Promise.resolve()); });
afterEach(() => { cleanup(); play.mockRestore(); });

const FIXTURE_DIR = resolve(__dirname, 'fixtures/markup-r15');
const WRITE = process.env.WRITE_MARKUP_FIXTURES === '1';

interface MarkupState {
  name: string;
  run: () => Promise<ReturnType<typeof render>>;
}
const logo = { logo: '/assets/logo.png' };
const STATES: MarkupState[] = [
  { name: 'main-biasa-logo-seconds', run: async () => showWith(null, { ...logo, settings: { clock: { showSeconds: true } } }) },
  { name: 'main-biasa-24h', run: async () => showWith(null, { settings: { prayerBar: { timeFormat: '24h' } } }) },
  { name: 'shell-kuliah', run: async () => { const r = showWith('kuliahCard', logo); await flush(); return r; } },
  { name: 'shell-poster', run: async () => { const r = showWith('posters', logo); await flush(); return r; } },
  { name: 'phase-azan', run: async () => showWith(null, logo, '2026-11-03', '16:12') },
  { name: 'phase-masuk-waktu', run: async () => showWith(null, logo, '2026-11-03', '16:20:10') },
  { name: 'phase-iqamah', run: async () => showWith(null, { ...logo, settings: { clock: { showSeconds: true } } }, '2026-11-03', '16:25') },
  { name: 'phase-solat', run: async () => showWith(null, logo, '2026-11-03', '16:35') },
  { name: 'phase-syuruk', run: async () => showWith(null, {}, '2026-11-03', '06:52') },
  { name: 'phase-nodata', run: async () => showWith(null, {}, '2027-01-01', '09:00') },
  {
    name: 'live-framed',
    run: async () => {
      const r = showWith(null, { settings: { liveOnKiosk: { enabled: true }, kioskTemplate: { templateId: 'minimal' } }, at: instantOf('2026-11-05', '15:50', 'Asia/Kuala_Lumpur') }, '2026-11-05', '15:50', ON_AIR);
      const video = r.container.querySelector('video');
      if (video) act(() => { fireEvent(video, new Event('playing')); });
      return r;
    },
  },
];

describe('classic traits render the same markup as before', () => {
  for (const s of STATES) {
    it(s.name, async () => {
      const r = await s.run();
      const html = stageOf(r).outerHTML + '\n';
      const file = resolve(FIXTURE_DIR, `${s.name}.html`);
      if (WRITE) {
        mkdirSync(FIXTURE_DIR, { recursive: true });
        writeFileSync(file, html);
        return;
      }
      expect(existsSync(file), `fixture ${s.name} exists`).toBe(true);
      expect(html).toBe(readFileSync(file, 'utf8').split('\r\n').join('\n'));
    });
  }
});

const themed = (templateId: string, extra: Record<string, unknown> = {}): ViewOpts => ({
  logo: '/assets/logo.png',
  settings: { kioskTemplate: { templateId }, ...extra } as ViewOpts['settings'],
});
const q = (r: ReturnType<typeof render>, sel: string) => [...r.container.querySelectorAll(sel)];
const texts = (els: Element[]) => els.map((e) => e.textContent);

describe('the stage carries the traits of its theme', () => {
  it('data-flip only where the theme flips', async () => {
    const bar = showWith(null, themed('bar'));
    expect(stageOf(bar).getAttribute('data-flip')).toBeNull();
    cleanup();
    const def = showWith(null, themed('default'));
    expect(stageOf(def).getAttribute('data-flip')).toBeNull();
    cleanup();
    const flipboard = showWith(null, themed('flipboard'));
    expect(stageOf(flipboard).getAttribute('data-flip')).toBe('all');
  });

  it('the TV box host starts without the seconds flips; reduced motion switches the flips off', async () => {
    (window as unknown as { MaxcomHost: unknown }).MaxcomHost = { exit() {} };
    try {
      const box = showWith(null, themed('flipboard'));
      expect(stageOf(box).getAttribute('data-flip')).toBe('no-seconds');
      cleanup();
    } finally {
      delete (window as unknown as { MaxcomHost?: unknown }).MaxcomHost;
    }
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('prefers-reduced-motion'), media: query, addEventListener() {}, removeEventListener() {} }));
    try {
      const reduced = showWith(null, themed('flipboard'));
      expect(stageOf(reduced).getAttribute('data-flip')).toBe('off');
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('flip on the real stage', () => {
  it('a minute change flips the changed cell and the leaves are gone 500 ms later', async () => {
    const r = showWith(null, themed('flipboard'));
    expect(r.container.querySelectorAll('.fd__leaf').length).toBe(0);
    const next = makeView('2026-11-03', '15:53', themed('flipboard'));
    holder.view = next;
    await act(async () => { r.rerender(<App />); });
    expect(r.container.querySelectorAll('.clock__hm .fd.is-flipping').length).toBe(1);
    expect(r.container.querySelectorAll('.clock__hm .fd__leaf').length).toBe(3);
    // the countdown to Asar moved by a minute too: its cells flip as well, never more than three leaves a cell
    for (const cell of r.container.querySelectorAll('.fd.is-flipping')) expect(cell.querySelectorAll('.fd__leaf').length).toBe(3);
    const nodes = r.container.querySelectorAll('*').length;
    await new Promise((res) => setTimeout(res, 600));
    expect(r.container.querySelectorAll('.fd__leaf').length).toBe(0);
    expect(r.container.querySelectorAll('.is-flipping').length).toBe(0);
    expect(r.container.querySelectorAll('*').length).toBeLessThan(nodes);
  });

  it('a theme without cells never flips', async () => {
    const r = showWith(null, themed('bar'));
    holder.view = makeView('2026-11-03', '15:53', themed('bar'));
    await act(async () => { r.rerender(<App />); });
    expect(r.container.querySelectorAll('.fd__leaf, .is-flipping').length).toBe(0);
  });
});

describe('bar tag', () => {
  it('the bar tag says Seterusnya on the next prayer and Sekarang during iqamah', async () => {
    const next = showWith(null, themed('bar'));
    const tags = q(next, '.pbar .pcell-tag');
    expect(tags.length).toBe(1);
    expect(tags[0]!.textContent).toBe('Seterusnya');
    expect(tags[0]!.parentElement!.getAttribute('data-prayer')).toBe('asar');
    expect(tags[0]!.parentElement!.classList.contains('is-current')).toBe(true);
    // after the time, not a data-must part
    expect(tags[0]!.previousElementSibling!.classList.contains('pcell__time')).toBe(true);
    expect(tags[0]!.hasAttribute('data-must')).toBe(false);
    cleanup();
    const iq = showWith(null, themed('bar'), '2026-11-03', '16:25');
    const t2 = q(iq, '.pbar .pcell-tag');
    expect(t2.length).toBe(1);
    expect(t2[0]!.textContent).toBe('Sekarang');
    expect(t2[0]!.parentElement!.getAttribute('data-prayer')).toBe('asar');
  });

  it('the compact strip of a content screen carries it too, in English and Arabic', async () => {
    const r = showWith('kuliahCard', themed('bar'));
    await flush();
    const tags = q(r, '.strip--compact .pcell-tag');
    expect(texts(tags)).toEqual(['Seterusnya']);
    expect(tags[0]!.previousElementSibling!.classList.contains('pcell-time')).toBe(true);
    cleanup();
    const en = showWith(null, themed('bar', { language: { lang: 'en' } }));
    expect(texts(q(en, '.pbar .pcell-tag'))).toEqual(['Next']);
    cleanup();
    const ar = showWith(null, themed('bar', { language: { lang: 'ar' } }), '2026-11-03', '16:25');
    expect(texts(q(ar, '.pbar .pcell-tag'))).toEqual(['الآن']);
  });

  it('no tag without the trait', async () => {
    for (const id of ['default', 'colourful', 'creative', 'oldschool', 'minimal', 'arabic', 'flipboard']) {
      const r = showWith(null, themed(id));
      expect(q(r, '.pcell-tag').length, id).toBe(0);
      cleanup();
    }
  });
});

describe('persistent side', () => {
  it('a persistent theme keeps the strip on the poster screen', async () => {
    const classic = showWith('posters', themed('default'));
    await flush();
    expect(stageOf(classic).getAttribute('data-screen')).toBe('poster');
    expect(q(classic, '.region-prayers').length).toBe(0);
    cleanup();
    for (const id of ['bar', 'flipboard']) {
      const r = showWith('posters', themed(id));
      await flush();
      expect(stageOf(r).getAttribute('data-screen'), id).toBe('poster');
      expect(q(r, '.region-prayers.strip--compact[data-role="prayers"]').length, id).toBe(1);
      cleanup();
    }
  });

  it('Phase shows the dates and the chip in iqamah, not in azan, never on noData', async () => {
    for (const id of ['bar', 'flipboard']) {
      const iq = showWith(null, themed(id), '2026-11-03', '16:25');
      const head = iq.container.querySelector('.phase__head')!;
      const dates = head.querySelector('.phase__dates.free-text')!;
      expect(dates, id).toBeTruthy();
      expect(dates.querySelector('.phase__greg')!.textContent).toBe('Selasa, 3 November 2026');
      expect(dates.querySelector('.sep[aria-hidden="true"]')).toBeTruthy();
      expect(dates.querySelector('.phase__hijri')!.textContent).toBe('23 Jamadilawal 1448H');
      const kids = [...head.children].map((c) => c.className.split(' ')[0]);
      expect(kids.indexOf('phase__dates')).toBeGreaterThan(kids.indexOf('phase__clock'));
      const chip = head.querySelector('.region-next.next--chip[data-role="next"]')!;
      expect(chip, id).toBeTruthy();
      expect(chip.querySelector('.chip-k[data-must]')).toBeTruthy();
      expect(chip.querySelector('.chip-t[data-must]')).toBeTruthy();
      cleanup();

      const azan = showWith(null, themed(id), '2026-11-03', '16:12');
      expect(azan.container.querySelector('.phase__dates'), id).toBeTruthy();
      expect(azan.container.querySelector('.next--chip'), id).toBeNull();
      cleanup();

      const syuruk = showWith(null, themed(id), '2026-11-03', '06:52');
      expect(syuruk.container.querySelector('.phase__dates'), id).toBeTruthy();
      expect(syuruk.container.querySelector('.next--chip'), id).toBeNull();
      cleanup();

      const masuk = showWith(null, themed(id), '2026-11-03', '16:20:10');
      expect(masuk.container.querySelector('.next--chip.is-now'), id).toBeTruthy();
      cleanup();

      const nd = showWith(null, themed(id), '2027-01-01', '09:00');
      expect(nd.container.querySelector('.phase__dates'), id).toBeNull();
      expect(nd.container.querySelector('.next--chip'), id).toBeNull();
      cleanup();
    }
  });

  it('classic themes get neither the dates nor the chip in a phase', async () => {
    const r = showWith(null, themed('minimal'), '2026-11-03', '16:25');
    expect(r.container.querySelector('.phase__dates')).toBeNull();
    expect(r.container.querySelector('.next--chip')).toBeNull();
  });

  it('the chip counts seconds in a persistent theme', async () => {
    const r = showWith('kuliahCard', themed('bar'));
    await flush();
    expect(r.container.querySelector('.chip-cd b.num')!.textContent).toBe('00:28:00');
    cleanup();
    const classic = showWith('kuliahCard', themed('default'));
    await flush();
    expect(classic.container.querySelector('.chip-cd b.num')!.textContent).toBe('00:28');
  });
});

describe('digit cells', () => {
  const cellsOf = (el: Element) =>
    [...el.children].map((c) => c.className.split(' ')[0] + (c.classList.contains('fd') ? `:${c.querySelector('.fd__v')!.textContent}` : `=${c.textContent}`));

  it('cells: one fd per digit, separators apart, the hour padded', async () => {
    const r = showWith(null, themed('flipboard', { clock: { showSeconds: true } }));
    const hm = r.container.querySelector('.clock__hm.num.free-text[data-flaps="hm"]')!;
    expect(cellsOf(hm)).toEqual(['fd:0', 'fd:3', 'fd-sep=:', 'fd:5', 'fd:2']);
    const cell = hm.querySelector('.fd')!;
    expect(cell.outerHTML).toBe('<span class="fd" data-must=""><span class="fd__v">0</span><i class="fd__hinge" aria-hidden="true"></i></span>');
    const s = r.container.querySelector('.clock__aside .num[data-flaps="s"]')!;
    expect(cellsOf(s)).toEqual(['fd:0', 'fd:0']);
    expect(r.container.querySelector('.clock__aside')!.textContent).toBe('00PTG');
    cleanup();
    const h24 = showWith(null, themed('flipboard', { prayerBar: { timeFormat: '24h' } }));
    expect(cellsOf(h24.container.querySelector('.clock__hm')!)).toEqual(['fd:1', 'fd:5', 'fd-sep=:', 'fd:5', 'fd:2']);
  });

  it('the compact clocks carry the cells too', async () => {
    const phase = showWith(null, themed('flipboard', { clock: { showSeconds: true } }), '2026-11-03', '16:25');
    expect(cellsOf(phase.container.querySelector('.phase__clock > .num[data-flaps="hm"]')!)).toEqual(['fd:0', 'fd:4', 'fd-sep=:', 'fd:2', 'fd:5']);
    expect(phase.container.querySelector('.phase__clock > small.num[data-flaps="s"]')).toBeTruthy();
    cleanup();
    const shell = showWith('kuliahCard', themed('flipboard', { clock: { showSeconds: true } }));
    await flush();
    expect(cellsOf(shell.container.querySelector('.clock--compact .hm.num[data-flaps="hm"]')!)).toEqual(['fd:0', 'fd:3', 'fd-sep=:', 'fd:5', 'fd:2']);
    expect(shell.container.querySelector('.clock--compact small.num[data-flaps="s"]')).toBeTruthy();
  });

  it('cells carry data-must where the text did', async () => {
    const r = showWith(null, themed('flipboard', { clock: { showSeconds: true } }));
    const hm = r.container.querySelector('[data-flaps="hm"]')!;
    expect(hm.hasAttribute('data-must')).toBe(false);
    expect(hm.querySelectorAll('.fd[data-must]').length).toBe(4);
    expect(hm.querySelector('.fd-sep')!.hasAttribute('data-must')).toBe(false);
    const sec = r.container.querySelector('[data-flaps="s"]')!;
    expect(sec.querySelectorAll('[data-must]').length).toBe(0);
    // the next-prayer countdown: cells are the must parts, the wrapper is not
    const cd = r.container.querySelector('.next > .num[role="timer"][data-flaps="cd"]')!;
    expect(cd.hasAttribute('data-must')).toBe(false);
    expect(cellsOf(cd)).toEqual(['fd:0', 'fd:0', 'fd-sep=:', 'fd:2', 'fd:8', 'fd-sep=:', 'fd:0', 'fd:0']);
    expect(cd.querySelectorAll('.fd[data-must]').length).toBe(6);
    cleanup();
    // the chip: the cells carry no must
    const shell = showWith('kuliahCard', themed('flipboard'));
    await flush();
    const chip = shell.container.querySelector('.chip-cd > b.num[data-flaps="cd"]')!;
    expect(chip.querySelectorAll('.fd').length).toBe(6);
    expect(chip.querySelectorAll('[data-must]').length).toBe(0);
    expect(shell.container.querySelector('.chip-k[data-must]')).toBeTruthy();
  });

  it('the phase countdown stays text', async () => {
    for (const hhmm of ['16:12', '16:25']) {
      const r = showWith(null, themed('flipboard'), '2026-11-03', hhmm);
      const big = r.container.querySelector('[data-role="countdown"].phase__big')!;
      expect(big.hasAttribute('data-flaps')).toBe(false);
      expect(big.querySelector('.fd')).toBeNull();
      expect(big.hasAttribute('data-must')).toBe(true);
      expect(big.textContent).toMatch(/^\d\d:\d\d:\d\d$/);
      cleanup();
    }
  });

  it('a text-digit theme gets no cells at all', async () => {
    for (const id of ['default', 'bar']) {
      const r = showWith(null, themed(id, { clock: { showSeconds: true } }));
      expect(q(r, '[data-flaps], .fd, .fd-sep').length, id).toBe(0);
      expect(r.container.querySelector('.clock__hm')!.textContent).toBe('3:52');
      cleanup();
    }
  });
});
