import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render } from '@testing-library/preact';
import { instantOf } from '@surau/core';
import type { KioskState } from '@surau/core';
import { makeView } from './helpers.tsx';
import type { KioskView } from '../src/data/kiosk.ts';
import type { LiveView } from '../src/data/live.ts';
import { parseKioskLive as realParse } from '../src/data/live.ts';

// b9: the TV lays the small picture on top itself, in a second player.
const holder = vi.hoisted(() => ({ view: null as unknown as KioskView, live: null as unknown as LiveView }));
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyFn = (...a: any[]) => any;
const whep = vi.hoisted(() => ({ open: null as unknown as import('vitest').Mock<AnyFn>, closes: [] as Array<import('vitest').Mock<AnyFn>> }));
vi.mock('../src/data/kiosk.ts', () => ({ useKiosk: () => holder.view }));
vi.mock('../src/data/live.ts', async (orig) => ({ ...(await orig<typeof import('../src/data/live.ts')>()), useLive: () => holder.live }));
vi.mock('../src/data/whep.ts', () => ({ openWhep: (...a: unknown[]) => whep.open(...a) }));
vi.mock('../src/ui/Beep.ts', () => ({ useBeep: (_s: KioskState) => undefined }));

import { App } from '../src/app.tsx';

const BASE: LiveView = {
  live: true,
  since: '2026-11-05T07:40:00.000Z',
  kuliah: { label: 'Kuliah Maghrib', penceramah: 'Ustaz Ahmad Fauzi', topic: 'Bab Ikhlas dan Niat' },
  audio: true,
  volume: 50,
  playable: true,
  pip: true,
};
const withSmall = (o: Partial<NonNullable<LiveView['small']>> = {}): LiveView => ({ ...BASE, small: { key: 'cam2-a', corner: 'br', swapped: false, ...o } });
const NORMAL = () => makeView('2026-11-05', '15:50', { settings: { liveOnKiosk: { enabled: true } } });

const css = (() => {
  const f = 'src/live/live.css';
  const hit = [f, `apps/kiosk-display/${f}`].map((p) => resolve(process.cwd(), p)).find(existsSync)!;
  return readFileSync(hit, 'utf8');
})();

const smallCalls = () => whep.open.mock.calls.filter((c) => (c[1] as { picture?: string }).picture === 'small');
const mainCalls = () => whep.open.mock.calls.filter((c) => (c[1] as { picture?: string }).picture !== 'small');

beforeEach(() => {
  whep.closes = [];
  whep.open = vi.fn(() => {
    const close = vi.fn(async () => {});
    whep.closes.push(close);
    return { close, location: () => null };
  });
  holder.view = NORMAL();
  holder.live = withSmall();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const play = (el: Element) =>
  act(() => {
    fireEvent(el, new Event('playing'));
    // the small player turns on by frames only; jsdom has no requestVideoFrameCallback, so time moves instead
    if (el.getAttribute('data-testid') === 'live-small') {
      Object.defineProperty(el, 'currentTime', { value: 1, configurable: true });
      fireEvent(el, new Event('timeupdate'));
    }
  });

describe('parseKioskLive: small', () => {
  const base = { live: true, since: null, kuliah: null, audio: false, volume: 50 };
  it('keeps a well formed small', () => {
    expect(realParse({ ...base, small: { key: 'k1', corner: 'tl', swapped: true } })).toMatchObject({ small: { key: 'k1', corner: 'tl', swapped: true } });
    expect(realParse({ ...base, small: { key: 'k1', corner: 'br' } })).toMatchObject({ small: { key: 'k1', corner: 'br', swapped: false } });
  });
  it('ignores a malformed or absent small', () => {
    for (const bad of [null, 'x', 5, [], {}, { key: '', corner: 'tl', swapped: false }, { key: 'k', corner: 'middle', swapped: false }, { key: 'k', corner: 'tl', swapped: 'yes' }, { key: 7, corner: 'tl', swapped: false }]) {
      expect(realParse({ ...base, small: bad })).not.toHaveProperty('small');
    }
    expect(realParse(base)).not.toHaveProperty('small');
  });
});

describe('the small player', () => {
  it('opens ?picture=small, muted, beside the main player when small is present', () => {
    const r = render(<App />);
    expect(mainCalls()).toHaveLength(1);
    expect(smallCalls()).toHaveLength(1);
    const small = r.getByTestId('live-small') as HTMLVideoElement;
    expect(smallCalls()[0]![0]).toBe(small);
    expect(smallCalls()[0]![1]).toMatchObject({ picture: 'small', audio: false });
    expect(small.muted).toBe(true);
    expect(r.getByTestId('live-video')).not.toBe(small);
  });

  it('under a prayer screen (blurred live) no small stream is opened: only the clear live shows it', () => {
    holder.view = makeView('2026-11-05', '16:19', {
      settings: { liveOnKiosk: { enabled: true } },
      at: new Date(instantOf('2026-11-05', '16:19', 'Asia/Kuala_Lumpur').getTime() + 30_000),
    });
    const r = render(<App />);
    expect(r.container.querySelector('[data-mode]')?.getAttribute('data-mode')).toBe('blurred');
    expect(mainCalls()).toHaveLength(1);
    expect(smallCalls()).toHaveLength(0);
  });

  it('does not open for a live without small, and closes it when small goes (main untouched)', () => {
    holder.live = BASE;
    const r = render(<App />);
    expect(smallCalls()).toHaveLength(0);
    expect(r.queryByTestId('live-small')).toBeNull();
    holder.live = withSmall();
    r.rerender(<App />);
    expect(smallCalls()).toHaveLength(1);
    const smallClose = whep.closes[whep.open.mock.results.findIndex((_, i) => (whep.open.mock.calls[i]![1] as { picture?: string }).picture === 'small')]!;
    holder.live = BASE;
    r.rerender(<App />);
    expect(smallClose).toHaveBeenCalledTimes(1);
    expect(mainCalls()).toHaveLength(1);
    expect(whep.closes[0]).not.toHaveBeenCalled();
    expect(r.queryByTestId('live-small')).toBeNull();
  });

  it('reopens only when the key changes, not on corner or swapped changes', () => {
    const r = render(<App />);
    expect(smallCalls()).toHaveLength(1);
    holder.live = withSmall({ corner: 'tl' });
    r.rerender(<App />);
    holder.live = withSmall({ corner: 'tl', swapped: true });
    r.rerender(<App />);
    expect(smallCalls()).toHaveLength(1);
    expect(mainCalls()).toHaveLength(1);
    holder.live = withSmall({ key: 'cam2-b' });
    r.rerender(<App />);
    expect(smallCalls()).toHaveLength(2);
    expect(mainCalls()).toHaveLength(1);
  });
});

describe('small picture layout and swap', () => {
  it('carries the corner and shows the box only once frames flow', () => {
    for (const corner of ['tl', 'tr', 'bl', 'br'] as const) {
      holder.live = withSmall({ corner });
      const r = render(<App />);
      const layer = r.container.querySelector('.live')!;
      expect(layer.getAttribute('data-small')).toBe(corner);
      expect(r.getByTestId('live-small').getAttribute('data-on')).toBe('false');
      play(r.getByTestId('live-small'));
      expect(r.getByTestId('live-small').getAttribute('data-on')).toBe('true');
      cleanup();
    }
  });

  it('swapped toggles attributes only: no new session, no close', () => {
    const r = render(<App />);
    play(r.getByTestId('live-small'));
    const layer = r.container.querySelector('.live')!;
    expect(layer.hasAttribute('data-swapped')).toBe(false);
    holder.live = withSmall({ swapped: true });
    r.rerender(<App />);
    expect(r.container.querySelector('.live')!.getAttribute('data-swapped')).toBe('true');
    expect(whep.open).toHaveBeenCalledTimes(2);
    expect(whep.closes.every((c) => c.mock.calls.length === 0)).toBe(true);
    holder.live = withSmall({ swapped: false });
    r.rerender(<App />);
    expect(r.container.querySelector('.live')!.hasAttribute('data-swapped')).toBe(false);
    expect(whep.open).toHaveBeenCalledTimes(2);
  });

  it('a swap while the small picture is lost keeps the main picture large', () => {
    holder.live = withSmall({ swapped: true });
    const r = render(<App />);
    expect(r.container.querySelector('.live')!.hasAttribute('data-swapped')).toBe(false);
  });

  it('no frame for 3 s hides the small box only; frames bring it back', () => {
    vi.useFakeTimers();
    const r = render(<App />);
    const main = r.getByTestId('live-video');
    const small = r.getByTestId('live-small');
    play(main);
    play(small);
    expect(small.getAttribute('data-on')).toBe('true');
    act(() => {
      vi.advanceTimersByTime(3600);
    });
    expect(r.getByTestId('live-small').getAttribute('data-on')).toBe('false');
    expect(r.container.querySelector('.live')!.getAttribute('data-playing')).toBe('true');
    expect(whep.open).toHaveBeenCalledTimes(2);
    play(small);
    expect(r.getByTestId('live-small').getAttribute('data-on')).toBe('true');
  });

  it('css: 26% wide, contain on black, margins of the Box composite, swap by css, own stacking context', () => {
    expect(css).toMatch(/\.live--clear\[data-small\] \.live__small \{[^}]*width: 26%;[^}]*object-fit: contain;[^}]*background: #000/);
    expect(css).toContain('top: 28.7037%');
    expect(css).toContain('bottom: 15.7407%');
    expect(css).toContain('left: 1.6667%');
    expect(css).toContain('right: 1.6667%');
    expect(css).toMatch(/\.live--clear\[data-swapped='true'\] \.live__video \{/);
    expect(css).toMatch(/\.live--clear\[data-small\] \{ isolation: isolate; \}/);
  });
});

describe('the small box waits for a real frame', () => {
  const on = (r: ReturnType<typeof render>) => r.getByTestId('live-small').getAttribute('data-on');
  const proto = HTMLVideoElement.prototype as unknown as { requestVideoFrameCallback?: unknown; cancelVideoFrameCallback?: unknown };
  afterEach(() => {
    delete proto.requestVideoFrameCallback;
    delete proto.cancelVideoFrameCallback;
  });

  it('with requestVideoFrameCallback: playing alone does not turn it on, the first frame does', () => {
    const frames = new Map<Element, () => void>();
    proto.requestVideoFrameCallback = function (this: Element, cb: () => void): number {
      frames.set(this, cb);
      return 1;
    };
    proto.cancelVideoFrameCallback = () => undefined;
    const r = render(<App />);
    const small = r.getByTestId('live-small');
    act(() => void fireEvent(small, new Event('playing')));
    expect(on(r)).toBe('false');
    act(() => frames.get(small)!());
    expect(on(r)).toBe('true');
  });

  it('without it: playing alone does not, the first timeupdate past 0 does', () => {
    const r = render(<App />);
    const small = r.getByTestId('live-small');
    act(() => void fireEvent(small, new Event('playing')));
    act(() => void fireEvent(small, new Event('timeupdate')));
    expect(on(r)).toBe('false');
    Object.defineProperty(small, 'currentTime', { value: 0.04, configurable: true });
    act(() => void fireEvent(small, new Event('timeupdate')));
    expect(on(r)).toBe('true');
  });
});
