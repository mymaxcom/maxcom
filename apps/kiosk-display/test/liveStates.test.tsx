import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render } from '@testing-library/preact';
import { instantOf } from '@surau/core';
import { makeView } from './helpers.tsx';
import type { KioskView } from '../src/data/kiosk.ts';
import type { LiveView } from '../src/data/live.ts';
import { parseKioskLive } from '../src/data/live.ts';
import { t } from '../src/i18n.ts';

// N7 (2026.12.1 redesign, c9): what the TV shows for each live state the Box names in `phase`, and the ended card.
const holder = vi.hoisted(() => ({ view: null as unknown as KioskView, live: null as unknown as LiveView }));
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyFn = (...a: any[]) => any;
const whep = vi.hoisted(() => ({ open: null as unknown as import('vitest').Mock<AnyFn>, close: null as unknown as import('vitest').Mock<AnyFn> }));
vi.mock('../src/data/kiosk.ts', () => ({ useKiosk: () => holder.view }));
vi.mock('../src/data/live.ts', async (orig) => ({ ...(await orig<typeof import('../src/data/live.ts')>()), useLive: () => holder.live }));
vi.mock('../src/data/whep.ts', () => ({ openWhep: (...a: unknown[]) => whep.open(...a) }));

import { App } from '../src/app.tsx';

const D = '2026-11-03';
const SETTINGS = { liveOnKiosk: { enabled: true } };
const mk = (hhmm = '10:00'): KioskView => makeView(D, hhmm, { settings: SETTINGS, at: instantOf(D, hhmm, 'Asia/Kuala_Lumpur') });
const BASE: LiveView = {
  live: true,
  since: '2026-11-03T01:40:00.000Z',
  kuliah: { label: 'Kuliah Dhuha', penceramah: 'Ustaz Ahmad Fauzi', topic: 'Bab Ikhlas' },
  audio: true,
  volume: 50,
  playable: true,
};
const OFF: LiveView = { live: false, since: null, kuliah: null, audio: false, volume: 50, playable: true };

beforeEach(() => {
  localStorage.clear();
  whep.close = vi.fn(async () => {});
  whep.open = vi.fn(() => ({ close: whep.close, location: () => null }));
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(() => Promise.resolve());
  holder.live = OFF;
  holder.view = mk();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  window.history.replaceState(null, '', '/');
});

function show(live: LiveView) {
  holder.view = mk();
  holder.live = live;
  const r = render(<App />);
  const video = r.container.querySelector('video');
  if (video && live.live) act(() => { fireEvent(video, new Event('playing')); });
  return r;
}
const stage = (r: ReturnType<typeof render>) => r.container.querySelector('.stage')!;

describe('KioskLive.phase and parts.picture on the TV', () => {
  it('the TV keeps a known phase and drops an unknown one; a box without phase is as before', () => {
    const o = { live: true, since: null, kuliah: null, audio: false, volume: 50 };
    expect(parseKioskLive({ ...o, phase: 'starting' })).toMatchObject({ phase: 'starting' });
    expect(parseKioskLive({ ...o, phase: 'ended' })).toMatchObject({ phase: 'ended' });
    expect(parseKioskLive({ ...o, phase: 'soon' })).not.toHaveProperty('phase');
    expect(parseKioskLive(o)).not.toHaveProperty('phase');
  });
  it('a lost picture in a live is the same as waiting: the last picture and the resume card', () => {
    const o = { live: true, since: null, kuliah: null, audio: false, volume: 50, phase: 'attention', parts: { picture: { state: 'lost', name: 'Kamera' } } };
    expect(parseKioskLive(o)).toMatchObject({ waiting: true });
    expect(parseKioskLive({ ...o, parts: { picture: { state: 'received', name: 'Kamera' } } })).not.toHaveProperty('waiting');
    expect(parseKioskLive({ ...o, live: false })).not.toHaveProperty('waiting');
  });
});

describe('a live that is starting', () => {
  it('phase starting: the normal screens stay and the player is silent; the live screen comes when the phase is live', () => {
    const r = show({ ...BASE, phase: 'starting' });
    expect(stage(r).getAttribute('data-live')).toBe('none');
    expect(stage(r).getAttribute('data-screen')).not.toBe('live');
    expect((r.container.querySelector('video') as HTMLVideoElement).muted).toBe(true);
    holder.live = { ...BASE, phase: 'live' };
    r.rerender(<App />);
    expect(stage(r).getAttribute('data-live')).toBe('clear');
    expect(stage(r).getAttribute('data-screen')).toBe('live');
    // the player was never reconnected by the change of phase
    expect(whep.open).toHaveBeenCalledTimes(1);
    expect((r.container.querySelector('video') as HTMLVideoElement).muted).toBe(false);
  });
  it('a box without phase behaves as today', () => {
    const r = show(BASE);
    expect(stage(r).getAttribute('data-live')).toBe('clear');
  });
});

describe('Siaran telah tamat', () => {
  it('shows for 8 seconds when a live this TV was showing ends, then the normal screens', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const r = show({ ...BASE, phase: 'live' });
    expect(stage(r).getAttribute('data-screen')).toBe('live');
    holder.live = { ...OFF, phase: 'ended' };
    r.rerender(<App />);
    const card = r.getByTestId('live-ended');
    expect(card.textContent).toBe('Siaran telah tamat');
    expect(card.getAttribute('role')).toBe('status');
    act(() => { vi.advanceTimersByTime(7900); });
    expect(r.queryByTestId('live-ended')).not.toBeNull();
    act(() => { vi.advanceTimersByTime(200); });
    expect(r.queryByTestId('live-ended')).toBeNull();
    // a later render of the same `ended` phase does not bring it back
    r.rerender(<App />);
    expect(r.queryByTestId('live-ended')).toBeNull();
  });
  it('is not shown to a TV that never showed the live (it has the live switched off) or on a box without phase', () => {
    const r = show({ ...OFF, phase: 'ended' });
    expect(r.queryByTestId('live-ended')).toBeNull();
    cleanup();
    const r2 = show({ ...BASE });
    holder.live = OFF;
    r2.rerender(<App />);
    expect(r2.queryByTestId('live-ended')).toBeNull();
  });
  it('goes at once when a new live starts, and the words are in the three languages', () => {
    const r = show({ ...BASE, phase: 'live' });
    holder.live = { ...OFF, phase: 'ended' };
    r.rerender(<App />);
    expect(r.queryByTestId('live-ended')).not.toBeNull();
    holder.live = { ...BASE, since: '2026-11-03T02:10:00.000Z', phase: 'starting' };
    r.rerender(<App />);
    expect(r.queryByTestId('live-ended')).toBeNull();
    expect(t('liveEnded', 'ms')).toBe('Siaran telah tamat');
    expect(t('liveEnded', 'en')).toBe('The broadcast has ended');
    expect(t('liveEnded', 'ar')).toBe('انتهى البث');
  });
});
