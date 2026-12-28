import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render } from '@testing-library/preact';
import { instantOf } from '@surau/core';
import { makeView } from './helpers.tsx';
import type { KioskView } from '../src/data/kiosk.ts';
import type { LiveView } from '../src/data/live.ts';
import { kindFor } from '../src/ui/Beep.ts';

const holder = vi.hoisted(() => ({
  view: null as unknown as KioskView,
  live: null as unknown as LiveView,
  locked: false,
}));
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyFn = (...a: any[]) => any;
const whep = vi.hoisted(() => ({
  open: null as unknown as import('vitest').Mock<AnyFn>,
  close: null as unknown as import('vitest').Mock<AnyFn>,
}));
vi.mock('../src/data/kiosk.ts', () => ({ useKiosk: () => holder.view }));
vi.mock('../src/data/live.ts', () => ({ useLive: () => holder.live }));
vi.mock('../src/data/whep.ts', () => ({ openWhep: (...a: unknown[]) => whep.open(...a) }));

import { App } from '../src/app.tsx';

const D = '2026-11-03'; // syuruk 06:55, zohor 13:00 on the fixture day
const ON_AIR: LiveView = {
  live: true,
  since: '2026-11-03T07:40:00.000Z',
  kuliah: { label: 'Kuliah Subuh', penceramah: 'Ustaz Ahmad Fauzi', topic: 'Bab Ikhlas dan Niat' },
  audio: false,
  volume: 50,
  playable: true,
};
const OFF_AIR: LiveView = { live: false, since: null, kuliah: null, audio: false, volume: 50, playable: true };
const ALARMS_ON = {
  syurukWarning: { beep: true },
  isyraq: { beep: true },
  dhuha: { enabled: true, beep: true },
  liveOnKiosk: { enabled: true },
};
// One moment inside each phase, three seconds in at most so the alarm window is open.
const MOMENT = { syuruk: '06:50', isyraq: '07:10', dhuha: '07:23' } as const;
const PHASE_OF = { syuruk: 'syuruk', isyraq: 'isyraq', dhuha: 'dhuha' } as const;

const view = (hhmm: string, settings: object = ALARMS_ON, sec = 0): KioskView =>
  makeView(D, hhmm, { settings, at: new Date(instantOf(D, hhmm, 'Asia/Kuala_Lumpur').getTime() + sec * 1000) });

let play: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  localStorage.clear();
  whep.close = vi.fn(async () => {});
  whep.open = vi.fn(() => ({ close: whep.close, location: () => null }));
  holder.live = OFF_AIR;
  play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(() => Promise.resolve());
});
afterEach(() => {
  cleanup();
  play.mockRestore();
  window.history.replaceState(null, '', '/');
});

/** The <audio> elements that were told to play (the live video, when there is one, is a <video>). */
const played = (): HTMLAudioElement[] => (play.mock.instances as HTMLMediaElement[]).filter((e): e is HTMLAudioElement => e.tagName === 'AUDIO');
const alarms = () => played().filter((e) => /alarm/.test(e.src));

function renderWith(v: KioskView, live: LiveView = OFF_AIR) {
  holder.view = v;
  holder.live = live;
  const r = render(<App />);
  const video = r.container.querySelector('video');
  if (video && live.live) act(() => { fireEvent(video, new Event('playing')); });
  return r;
}
/** Re-render across the ticks of the one second the alarm window stays open. */
function tick(r: ReturnType<typeof render>, hhmm: string, settings: object = ALARMS_ON) {
  for (const sec of [1, 2]) {
    holder.view = view(hhmm, settings, sec);
    r.rerender(<App />);
  }
}

describe('the tone of each event', () => {
  it('syuruk, isyraq and dhuha use the alarm tone; the other events keep theirs', () => {
    expect(kindFor('syuruk')).toBe('alarm');
    expect(kindFor('isyraq')).toBe('alarm');
    expect(kindFor('dhuha')).toBe('alarm');
    expect(kindFor('masukWaktu')).toBe('long');
    expect(kindFor('azanCountdown')).toBe('short');
    expect(kindFor('iqamahEnd')).toBe('short');
    expect(kindFor('imsak')).toBe('short');
  });
});

describe('the alarm without a live', () => {
  for (const name of ['syuruk', 'isyraq', 'dhuha'] as const) {
    it(`${name}: exactly one alarm at the configured volume, over the ticks of that second`, () => {
      const r = renderWith(view(MOMENT[name], { ...ALARMS_ON, beeps: { enabled: true, volume: 40 } }));
      tick(r, MOMENT[name], { ...ALARMS_ON, beeps: { enabled: true, volume: 40 } });
      expect(r.container.querySelector('.stage')!.getAttribute('data-phase')).toBe(PHASE_OF[name]);
      expect(alarms()).toHaveLength(1);
      expect(alarms()[0]!.volume).toBeCloseTo(0.4, 5);
      expect(played()).toHaveLength(1);
    });

    it(`${name}: silent with the beep setting off (the default), the global beeps off, or volume 0`, () => {
      const off = { ...ALARMS_ON, syurukWarning: { beep: false }, isyraq: { beep: false }, dhuha: { enabled: true, beep: false } };
      renderWith(view(MOMENT[name], off));
      expect(played()).toHaveLength(0);
      cleanup();
      renderWith(view(MOMENT[name], { ...ALARMS_ON, beeps: { enabled: false, volume: 70 } }));
      expect(played()).toHaveLength(0);
      cleanup();
      renderWith(view(MOMENT[name], { ...ALARMS_ON, beeps: { enabled: true, volume: 0 } }));
      expect(played()).toHaveLength(0);
    });

    it(`${name}: silent in the admin preview`, () => {
      window.history.replaceState(null, '', '/?preview=1');
      renderWith(view(MOMENT[name]));
      expect(played()).toHaveLength(0);
    });
  }
});

describe('the Dhuha screen', () => {
  it('shows the title and the computed time in each language, and nothing at all when Dhuha is off', () => {
    const r = renderWith(view('07:24', { dhuha: { enabled: true } }));
    const stage = r.container.querySelector('.stage')!;
    expect(stage.getAttribute('data-phase')).toBe('dhuha');
    expect(stage.getAttribute('data-screen')).toBe('dhuha');
    expect(stage.getAttribute('data-kind')).toBe('hero');
    expect(r.container.querySelector('.phase__title')!.textContent).toBe('Waktu Dhuha');
    expect(r.container.querySelector('[data-role="dhuha-time"]')!.textContent).toMatch(/7:23/);
    expect(r.container.querySelector('.pbar')).toBeTruthy();
    expect(r.container.querySelector('[data-role="clock"]')).toBeTruthy();
    cleanup();
    const en = renderWith(view('07:24', { dhuha: { enabled: true }, language: { lang: 'en' } }));
    expect(en.container.querySelector('.phase__title')!.textContent).toBe('Dhuha time');
    cleanup();
    const ar = renderWith(view('07:24', { dhuha: { enabled: true }, language: { lang: 'ar' } }));
    expect(ar.container.querySelector('.phase__title')!.textContent).toBe('وقت الضحى');
    cleanup();
    const off = renderWith(view('07:24', {}));
    expect(off.container.querySelector('.stage')!.getAttribute('data-phase')).toBe('normal');
  });

  it('uses the day own Dhuha time when the data has one', () => {
    const v = view('07:42', { dhuha: { enabled: true } });
    const day = { ...v.state.today!, dhuha: '07:41' };
    const r = renderWith(makeView(D, '07:42', { settings: { dhuha: { enabled: true } }, days: [day] }));
    expect(r.container.querySelector('[data-role="dhuha-time"]')!.textContent).toMatch(/7:41/);
  });
});

describe('over a live', () => {
  for (const name of ['syuruk', 'isyraq', 'dhuha'] as const) {
    it(`${name}: the alarm plays exactly once, at the configured volume, with the notice beside the live and no phase screen`, () => {
      const settings = { ...ALARMS_ON, beeps: { enabled: true, volume: 60 } };
      const r = renderWith(view(MOMENT[name], settings), ON_AIR);
      tick(r, MOMENT[name], settings);
      const stage = r.container.querySelector('.stage')!;
      expect(stage.getAttribute('data-live')).toBe('clear');
      expect(stage.getAttribute('data-screen')).toBe('live');
      expect(r.container.querySelector('.screen--phase')).toBeNull();
      const notice = r.getByTestId('live-notice');
      expect(notice.getAttribute('data-notice')).toBe(name);
      expect(r.queryByTestId('live-strip')).toBeNull();
      expect(r.getByTestId('live-video')).toBeTruthy();
      expect(alarms()).toHaveLength(1);
      expect(alarms()[0]!.volume).toBeCloseTo(0.6, 5);
      // the alarm is its own element: the live video was never asked to play, pause or reload by it
      expect(played().filter((e) => !/alarm/.test(e.src))).toHaveLength(0);
      expect((play.mock.instances as HTMLMediaElement[]).filter((e) => e.tagName === 'VIDEO')).toHaveLength(0);
      expect(whep.open).toHaveBeenCalledTimes(1);
      expect(whep.close).not.toHaveBeenCalled();
    });

    it(`${name}: no alarm over a live when its own beep setting, the global beeps or the volume say no`, () => {
      const off = { ...ALARMS_ON, syurukWarning: { beep: false }, isyraq: { beep: false }, dhuha: { enabled: true, beep: false } };
      renderWith(view(MOMENT[name], off), ON_AIR);
      expect(played()).toHaveLength(0);
      cleanup();
      renderWith(view(MOMENT[name], { ...ALARMS_ON, beeps: { enabled: false, volume: 70 } }), ON_AIR);
      expect(played()).toHaveLength(0);
    });

    it(`${name}: silent in the preview even with a live`, () => {
      window.history.replaceState(null, '', '/?preview=1');
      renderWith(view(MOMENT[name]), ON_AIR);
      expect(played()).toHaveLength(0);
    });
  }

  it('the notice shows what a viewer needs: the syuruk countdown, the Dhuha time, the Isyraq title', () => {
    const s = renderWith(view(MOMENT.syuruk), ON_AIR);
    expect(s.getByTestId('live-notice').textContent).toContain('Syuruk dalam');
    expect(s.getByTestId('live-notice').querySelector('[role="timer"]')!.textContent).toMatch(/^\d\d:\d\d:\d\d$/);
    cleanup();
    const i = renderWith(view(MOMENT.isyraq), ON_AIR);
    expect(i.getByTestId('live-notice').textContent).toBe('Waktu Isyraq');
    cleanup();
    const d = renderWith(view(MOMENT.dhuha), ON_AIR);
    expect(d.getByTestId('live-notice').textContent).toContain('Waktu Dhuha');
    expect(d.getByTestId('live-notice').textContent).toMatch(/7:23/);
    // the clock, the next prayer chip and the video frame are still there
    expect(d.container.querySelector('[data-role="clock"]')).toBeTruthy();
    expect(d.getByTestId('live-next')).toBeTruthy();
    expect(d.getByTestId('live-frame')).toBeTruthy();
  });

  it('the notice goes when the phase ends and the kuliah strip returns', () => {
    const r = renderWith(view('07:24', ALARMS_ON, 30), ON_AIR);
    expect(r.queryByTestId('live-notice')).toBeTruthy();
    holder.view = view('07:25', ALARMS_ON);
    r.rerender(<App />);
    expect(r.queryByTestId('live-notice')).toBeNull();
    expect(r.getByTestId('live-strip')).toBeTruthy();
  });

  it('with no live (or a live without pictures) the full phase screen shows and the alarm still plays once', () => {
    const r = renderWith(view(MOMENT.syuruk), OFF_AIR);
    expect(r.queryByTestId('live-notice')).toBeNull();
    expect(r.container.querySelector('.screen--phase')).toBeTruthy();
    expect(alarms()).toHaveLength(1);
  });

  it('a live without pictures yet (video not playing) keeps the full phase screen', () => {
    holder.view = view(MOMENT.isyraq);
    holder.live = ON_AIR;
    const r = render(<App />);
    expect(r.container.querySelector('.stage')!.getAttribute('data-live')).toBe('none');
    expect(r.container.querySelector('.screen--phase')).toBeTruthy();
    expect(r.queryByTestId('live-notice')).toBeNull();
  });

  it('with the information switch off the stage is bare and nothing is drawn over the live', () => {
    const bare = { ...ALARMS_ON, liveOnKiosk: { enabled: true, showStrip: false } };
    const r = renderWith(view('07:24', bare), ON_AIR);
    const stage = r.container.querySelector('.stage')!;
    expect(stage.getAttribute('data-live')).toBe('clear');
    expect(stage.getAttribute('data-live-bare')).toBe('true');
    expect(r.container.querySelector('.live-screen__side')).toBeNull();
    expect(r.container.querySelector('.live-screen__strip')).toBeNull();
    expect(r.queryByTestId('live-notice')).toBeNull();
    expect(r.getByTestId('live-frame')).toBeTruthy();
    cleanup();
    const on = renderWith(view('07:24', ALARMS_ON), ON_AIR);
    expect(on.container.querySelector('.stage')!.getAttribute('data-live-bare')).toBeNull();
    expect(on.container.querySelector('.live-screen__side')).toBeTruthy();
    expect(on.container.querySelector('.live-screen__strip')).toBeTruthy();
  });

  it('other beeps stay silent over a live (the rule is unchanged for them)', () => {
    // Asar azan countdown starts 16:10 with its beep on by default
    const settings = { liveOnKiosk: { enabled: true } };
    const r = renderWith(view('16:09', settings), ON_AIR);
    holder.view = view('16:10', settings);
    r.rerender(<App />);
    tick(r, '16:10', settings);
    expect(r.container.querySelector('.stage')!.getAttribute('data-live')).toBe('clear');
    expect(played().map((e) => e.src)).toEqual([]);
  });
});
