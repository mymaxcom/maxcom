import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, waitFor } from '@testing-library/preact';
import type { KioskContent, KioskVideo } from '@surau/core';
import { instantOf } from '@surau/core';
import { days } from './helpers.tsx';
import { resetSharedStream } from '../src/data/bundle.ts';
import { useContent } from '../src/data/content.ts';
import { useKiosk } from '../src/data/kiosk.ts';
import type { KioskView } from '../src/data/kiosk.ts';

/**
 * M16: after Maghrib the Hijri day is tomorrow's, so the content layer needs the same month as the prayer layer. Isyak of
 * 18 Feb 2026 (the first night of Ramadan) ends at 21:04 and tarawih starts 10 minutes later.
 */
const DATE = '2026-02-18';
const off = { enabled: false };
const video: KioskVideo = {
  id: 'v', updatedAt: 'x', updatedBy: 't', title: 'v', source: 'youtube', youtubeId: 'lEN-CpMv4GI', durationSec: 900, days: ['umum'], order: 1,
};
const content = (v: Partial<KioskVideo>) => ({
  date: DATE, kuliah: [], pengumuman: [], ticker: [], posters: [], programKhas: [], takwim: [], hadisToday: [], worldTimes: [], tugasan: [],
  ayat: { today: null, tomorrow: null }, zikir: [], tilawah: { slots: [], available: {} }, credits: { translation: '', font: '', audio: '' },
  videos: [{ ...video, ...v }],
}) as unknown as KioskContent;

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  resetSharedStream();
  localStorage.clear();
  window.history.replaceState(null, '', '/');
});

/** The whole TV data layer, box off, at an instant of the night. */
async function night(date: string, hhmm: string, hijriDate: object, v: Partial<KioskVideo> = {}) {
  vi.stubGlobal('fetch', async () => { throw new TypeError('box off'); });
  const settings = {
    kuliahCard: off, pengumuman: off, posters: off, programKhas: off, takwim: off, hadis: off, worldTimes: off, tugasan: off, ayatCard: off,
    videos: { enabled: true, order: 11 }, tilawah: off, hijriDate, tarawih: { enabled: true },
  };
  localStorage.setItem('surau.bundle', JSON.stringify({ bundle: { version: 1, zone: 'SGR01', days, settings, serverTime: 'x', logo: null }, fetchedAt: Date.now() }));
  localStorage.setItem('surau.content', JSON.stringify({ content: { ...content(v), date }, fetchedAt: Date.now() }));
  window.history.replaceState(null, '', `/?now=${encodeURIComponent(instantOf(date, hhmm, 'Asia/Kuala_Lumpur').toISOString())}`);
  let seen: { phase: string; shown: string | null } | null = null;
  // As on the TV: the content layer is mounted only once there is prayer data.
  const Content = ({ view }: { view: KioskView }) => {
    const c = useContent(view);
    seen = { phase: view.state.phase, shown: c.current?.slot.itemId ?? null };
    return null;
  };
  const Tv = () => {
    const view = useKiosk();
    return view.state.phase === 'noData' ? null : <Content view={view} />;
  };
  render(<Tv />);
  await waitFor(() => expect(seen).not.toBeNull());
  // the video that has no room gives itself up in an effect
  await new Promise((res) => setTimeout(res, 50));
  return seen!;
}

describe('no video is started that tarawih would cut', () => {
  const HIJRI: [string, object][] = [
    ['the Hijri date is not shown', { enabled: false }],
    ['the Hijri date changes at midnight', { enabled: true, switchAt: 'midnight' }],
    ['the Hijri date changes at Maghrib', { enabled: true, switchAt: 'maghrib' }],
  ];
  it.each(HIJRI)('%s: the 10 minutes between Isyak and tarawih', async (_n, hijriDate) => {
    expect((await night(DATE, '21:20', hijriDate)).phase).toBe('tarawih');
    cleanup();
    const gap = await night(DATE, '21:06', hijriDate);
    expect(gap).toEqual({ phase: 'normal', shown: null });
  });

  it('a short video still plays there', async () => {
    expect(await night(DATE, '21:06', { enabled: false }, { durationSec: 60 })).toEqual({ phase: 'normal', shown: 'v' });
  });

  it('the eve of 1 Syawal has no tarawih: nothing holds the video back', async () => {
    expect(await night('2026-03-20', '21:06', { enabled: true, switchAt: 'midnight' })).toEqual({ phase: 'normal', shown: 'v' });
  });
});
