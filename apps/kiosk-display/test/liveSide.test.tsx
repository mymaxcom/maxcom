import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render } from '@testing-library/preact';
import type { KioskState } from '@surau/core';
import { makeView } from './helpers.tsx';
import type { KioskView } from '../src/data/kiosk.ts';
import type { LiveView } from '../src/data/live.ts';
import { parseKioskLive } from '../src/data/live.ts';

// Two pictures side by side: the large one covers its whole side, everything else sits under the small one.
const holder = vi.hoisted(() => ({ view: null as unknown as KioskView, live: null as unknown as LiveView }));
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyFn = (...a: any[]) => any;
const whep = vi.hoisted(() => ({ open: null as unknown as import('vitest').Mock<AnyFn> }));
vi.mock('../src/data/kiosk.ts', () => ({ useKiosk: () => holder.view }));
vi.mock('../src/data/live.ts', async (orig) => ({ ...(await orig<typeof import('../src/data/live.ts')>()), useLive: () => holder.live }));
vi.mock('../src/data/whep.ts', () => ({ openWhep: (...a: unknown[]) => whep.open(...a) }));
vi.mock('../src/ui/Beep.ts', () => ({ useBeep: (_s: KioskState) => undefined }));

import { App } from '../src/app.tsx';

type Small = NonNullable<LiveView['small']>;
const BASE: LiveView = {
  live: true,
  since: '2026-11-05T07:40:00.000Z',
  kuliah: { label: 'Kuliah Maghrib', penceramah: 'Ustaz Ahmad Fauzi', topic: 'Bab Ikhlas dan Niat' },
  audio: true,
  volume: 50,
  playable: true,
  pip: true,
};
const side = (o: Partial<Small> = {}, live: Partial<LiveView> = {}): LiveView => ({
  ...BASE,
  ...live,
  small: { key: 'cam2-a', corner: 'br', swapped: false, layout: 'side', mainKind: 'camera', smallKind: 'camera', ...o },
});
const view = (liveOnKiosk: Record<string, unknown> = {}) => makeView('2026-11-05', '15:50', { settings: { liveOnKiosk: { enabled: true, ...liveOnKiosk } } });

const css = (() => {
  const f = 'src/live/live.css';
  const hit = [f, `apps/kiosk-display/${f}`].map((p) => resolve(process.cwd(), p)).find(existsSync)!;
  return readFileSync(hit, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
})();

beforeEach(() => {
  whep.open = vi.fn(() => ({ close: vi.fn(async () => {}), location: () => null }));
  holder.view = view();
  holder.live = side();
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

function app() {
  const r = render(<App />);
  const q = (s: string) => r.container.querySelector(s) as HTMLElement | null;
  const els = {
    stage: () => q('.stage')!,
    live: () => q('.live')!,
    main: () => q('[data-testid="live-video"]')!,
    small: () => q('[data-testid="live-small"]')!,
    screen: () => q('.screen--live')!,
    column: () => q('[data-testid="live-column"]'),
    q,
  };
  return { r, ...els };
}
/** The app with both pictures really flowing. */
function both() {
  const a = app();
  play(a.main());
  play(a.small());
  return a;
}

describe('parseKioskLive: layout and kinds', () => {
  const base = { live: true, since: null, kuliah: null, audio: false, volume: 50 };
  const small = { key: 'k', corner: 'tl', swapped: false };
  it('keeps side, screen and camera', () => {
    expect(parseKioskLive({ ...base, small: { ...small, layout: 'side', mainKind: 'screen', smallKind: 'camera' } })).toMatchObject({
      small: { layout: 'side', mainKind: 'screen', smallKind: 'camera' },
    });
  });
  it('an older box (no fields) and unknown words read as corner and camera, the small picture stays', () => {
    for (const extra of [{}, { layout: 'wide', mainKind: 'poster', smallKind: 7 }]) {
      expect(parseKioskLive({ ...base, small: { ...small, ...extra } })).toMatchObject({ small: { key: 'k', layout: 'corner', mainKind: 'camera', smallKind: 'camera' } });
    }
  });
});

describe('side by side on the TV', () => {
  it('both pictures flowing: the corner names the side, the large one and the small one are marked, the information is in the small column', () => {
    for (const [corner, want] of [['br', 'right'], ['tr', 'right'], ['bl', 'left'], ['tl', 'left']] as const) {
      holder.live = side({ corner });
      const a = both();
      expect(a.live().getAttribute('data-side')).toBe(want);
      expect(a.stage().getAttribute('data-live-side')).toBe(want);
      expect(a.stage().getAttribute('data-live-layout')).toBe('full');
      expect(a.main().getAttribute('data-role')).toBe('large');
      expect(a.small().getAttribute('data-role')).toBe('small');
      expect(a.screen().classList.contains('live--side')).toBe(true);
      expect(a.screen().classList.contains('live--pip')).toBe(false);
      const col = a.column()!;
      for (const s of ['.live-screen__ident', '[data-testid="live-strip"]', '.live-screen__time', '[data-testid="live-next"]']) expect(col.querySelector(s)).not.toBeNull();
      expect(col.textContent).toContain('Ustaz Ahmad Fauzi');
      expect(col.textContent).toContain('Bab Ikhlas dan Niat');
      cleanup();
    }
  });

  it('nothing flashes at the start: no column until both pictures flow', () => {
    const a = app();
    expect(a.live().hasAttribute('data-side')).toBe(false);
    play(a.main());
    expect(a.live().hasAttribute('data-side')).toBe(false);
    expect(a.column()).toBeNull();
    // side layout: a picture alone is a single picture, not the corner layout's one-line strip
    expect(a.screen().classList.contains('live--pip')).toBe(false);
    expect(a.live().getAttribute('data-alone')).toBe('true');
    play(a.small());
    expect(a.live().getAttribute('data-side')).toBe('right');
  });

  it('the small picture lost: the main one is alone and whole-screen, and side by side returns by itself', () => {
    vi.useFakeTimers();
    const a = both();
    expect(a.live().getAttribute('data-side')).toBe('right');
    act(() => void vi.advanceTimersByTime(4000));
    expect(a.live().hasAttribute('data-side')).toBe(false);
    expect(a.live().hasAttribute('data-solo')).toBe(false);
    expect(a.stage().hasAttribute('data-live-side')).toBe(false);
    expect(a.column()).toBeNull();
    play(a.small());
    expect(a.live().getAttribute('data-side')).toBe('right');
  });

  it('the main picture lost while the small one plays: the small one fills the TV and the waiting words stay; both return after', () => {
    const a = both();
    holder.live = side({}, { waiting: true });
    a.r.rerender(<App />);
    expect(a.live().hasAttribute('data-side')).toBe(false);
    expect(a.live().getAttribute('data-solo')).toBe('true');
    expect(a.column()).toBeNull();
    expect(a.q('[data-testid="live-lost"]')).not.toBeNull();
    holder.live = side();
    a.r.rerender(<App />);
    expect(a.live().getAttribute('data-side')).toBe('right');
    expect(a.live().hasAttribute('data-solo')).toBe(false);
  });

  it('the main player drops with no word from the box: the same grace as today, then the small one fills the TV with the usual information, and both return', () => {
    vi.useFakeTimers();
    const a = both();
    const onState = (whep.open.mock.calls.find((c) => (c[1] as { picture?: string }).picture !== 'small')![1] as { onState: (s: string) => void }).onState;
    const smallKeeps = (ms: number) => {
      for (let t = 0; t < ms; t += 1000) {
        play(a.small());
        act(() => void vi.advanceTimersByTime(1000));
      }
    };
    act(() => onState('retrying'));
    smallKeeps(3000);
    // still within the grace: nothing moves
    expect(a.live().getAttribute('data-side')).toBe('right');
    smallKeeps(5000);
    expect(a.live().hasAttribute('data-side')).toBe(false);
    expect(a.live().getAttribute('data-solo')).toBe('true');
    expect(a.live().getAttribute('data-playing')).toBe('true');
    expect(a.stage().getAttribute('data-live')).toBe('clear');
    expect(a.screen()).not.toBeNull();
    expect(a.column()).toBeNull();
    expect(a.screen().classList.contains('live--pip')).toBe(false);
    expect(a.q('[data-testid="live-next"]')).not.toBeNull();
    play(a.main());
    expect(a.live().getAttribute('data-side')).toBe('right');
    expect(a.live().hasAttribute('data-solo')).toBe(false);
  });

  it('a hidden small picture (the box leaves it out) and the corner layout never get a side or a solo', () => {
    holder.live = BASE;
    let a = app();
    play(a.main());
    expect(a.live().hasAttribute('data-side')).toBe(false);
    cleanup();
    holder.live = side({ layout: 'corner' }, { waiting: true });
    a = both();
    expect(a.live().hasAttribute('data-side')).toBe(false);
    expect(a.live().hasAttribute('data-solo')).toBe(false);
    expect(a.live().getAttribute('data-small')).toBe('br');
    expect(a.main().hasAttribute('data-role')).toBe(false);
    expect(a.screen().classList.contains('live--pip')).toBe(true);
  });

  it('a swap moves the places, the kinds stay with the players, and nothing reconnects or is replaced', () => {
    holder.live = side({ mainKind: 'screen', smallKind: 'camera' });
    const a = both();
    const [main, small] = [a.main(), a.small()];
    expect(main.getAttribute('data-kind')).toBe('screen');
    expect(small.getAttribute('data-kind')).toBe('camera');
    const opened = whep.open.mock.calls.length;
    for (const o of [{ swapped: true }, { corner: 'tl' as const }, { layout: 'corner' as const }, {}]) {
      holder.live = side({ mainKind: 'screen', smallKind: 'camera', ...o });
      a.r.rerender(<App />);
      expect(a.main()).toBe(main);
      expect(a.small()).toBe(small);
      if ('swapped' in o) {
        expect(main.getAttribute('data-role')).toBe('small');
        expect(small.getAttribute('data-role')).toBe('large');
        expect(main.getAttribute('data-kind')).toBe('screen');
      }
    }
    expect(whep.open.mock.calls.length).toBe(opened);
  });

  it('information off: the pictures keep their sides, nothing is drawn, and the same elements stay', () => {
    const a = both();
    const [main, small] = [a.main(), a.small()];
    holder.view = view({ showStrip: false });
    a.r.rerender(<App />);
    expect(a.stage().getAttribute('data-live-bare')).toBe('true');
    expect(a.live().getAttribute('data-side')).toBe('right');
    expect(a.column()).toBeNull();
    expect(a.q('.live-screen__side')).toBeNull();
    expect(a.main()).toBe(main);
    expect(a.small()).toBe(small);
  });
});

/** The declarations of the last rule whose selector list has exactly this selector. */
function rule(selector: string): string {
  const hits = css.split('}').filter((b) => (b.split('{').slice(-2)[0] ?? '').split(',').map((s) => s.trim()).includes(selector));
  if (hits.length === 0) throw new Error(`no rule ${selector}`);
  return hits.map((b) => b.split('{').pop()).join(';');
}

describe('side by side in live.css', () => {
  const V = ".live.live--clear[data-side] video[data-role";
  it('the large side is three quarters and full height, a camera covers and a screen is stretched', () => {
    expect(rule(`${V}='large']`)).toMatch(/width:\s*75%/);
    expect(rule(`${V}='large']`)).toMatch(/height:\s*100%/);
    expect(rule(`${V}='large']`)).toMatch(/object-fit:\s*cover/);
    expect(rule(`${V}='large'][data-kind='screen']`)).toMatch(/object-fit:\s*fill/);
  });
  it('the small picture is a quarter wide and a quarter high (480x270) at the top; a screen there stays whole', () => {
    expect(rule(`${V}='small']`)).toMatch(/width:\s*25%/);
    expect(rule(`${V}='small']`)).toMatch(/height:\s*25%/);
    expect(rule(`${V}='small'][data-kind='screen']`)).toMatch(/object-fit:\s*contain/);
  });
  it('the side decides which edge each one takes', () => {
    expect(rule(".live.live--clear[data-side='right'] video[data-role='large']")).toMatch(/left:\s*0/);
    expect(rule(".live.live--clear[data-side='right'] video[data-role='small']")).toMatch(/right:\s*0/);
    expect(rule(".live.live--clear[data-side='left'] video[data-role='large']")).toMatch(/right:\s*0/);
    expect(rule(".live.live--clear[data-side='left'] video[data-role='small']")).toMatch(/left:\s*0/);
  });
  it('information off: only a camera in the small side grows to the whole column', () => {
    expect(rule(".stage[data-live-bare='true'] .live.live--clear[data-side] video[data-role='small'][data-kind='camera']")).toMatch(/height:\s*100%/);
    expect(css).not.toMatch(/data-live-bare='true'\][^{]*data-kind='screen'/);
  });
  it('one picture left: the small player fills and the lost main one is not seen', () => {
    expect(rule('.live.live--clear[data-solo] video.live__small')).toMatch(/width:\s*100%/);
    expect(rule('.live.live--clear[data-solo] video.live__video')).toMatch(/opacity:\s*0/);
  });
  it('no blur and nothing new for the old engines', () => {
    const mine = css.split('}').filter((b) => /data-side|data-solo|live--side|data-live-side/.test(b)).join('}');
    expect(mine).not.toMatch(/filter|:has\(|aspect-ratio:\s*16|container/);
  });
});

describe('every theme styles its live screen under the column rules', () => {
  it('no theme shape cuts the words in the column', () => {
    // the selector holds a comma inside :is(), so it is read from the text
    expect(css).toMatch(/live--side :is\(\.live-strip, \.live-notice\) \{[^}]*[^-]clip-path:\s*none/);
  });
  it('the column overrides are stronger than any theme rule on the same pieces', () => {
    // stage[live-side][kind][layout] .screen--live.live--side: six classes before the piece itself
    for (const piece of ['.live-screen__ident', '.live-screen__time', '.next--chip', '.live-screen__column']) {
      expect(css).toContain(`.stage[data-live-side][data-kind][data-live-layout] .screen--live.live--side ${piece}`);
    }
  });
});

describe('side by side: the column fills its height, and pictures alone are whole', () => {
  it('the four boxes grow to fill the column and are never shrunk or cut', () => {
    const all = css.split('}').filter((b) => b.includes('live--side')).join('}');
    expect(all).not.toMatch(/line-clamp|text-overflow|overflow-wrap:\s*anywhere/);
    const boxes = '.stage[data-live-side][data-kind][data-live-layout] .screen--live.live--side .live-screen__column > *';
    expect(rule(boxes)).toMatch(/flex:\s*1 0 auto/);
    // a theme that narrows the next-prayer box on the full screen leaves no gap beside it here
    const chip = '.stage[data-live-side][data-kind][data-live-layout] .screen--live.live--side .next--chip';
    expect(rule(chip)).toMatch(/align-self:\s*stretch/);
  });
  it('the column carries the measured size factor', () => {
    const a = both();
    expect(a.column()!.getAttribute('style')).toMatch(/--fit:\s*[0-9.]+/);
  });
  it('a slide left alone in the side layout is shown whole', () => {
    expect(rule(".live.live--clear[data-alone] video.live__video[data-kind='screen']")).toMatch(/object-fit:\s*contain/);
  });
  it('the corner marks never stand on the large picture', () => {
    expect(rule(".stage[data-live-side='left'] .host-exit")).toMatch(/left:\s*0\.7rem/);
  });
});

describe('swapped: the picture that shows small is lost (the Box says no waiting)', () => {
  for (const layout of ['corner', 'side'] as const) {
    it(`${layout}: the large picture goes on full screen, no waiting card, and the small one returns by itself`, async () => {
      vi.useFakeTimers();
      holder.live = side({ swapped: true, layout });
      const a = both();
      act(() => {
        fireEvent(a.main(), new Event('emptied'));
      });
      for (let i = 0; i < 24; i++) {
        play(a.small());
        await act(async () => {
          await vi.advanceTimersByTimeAsync(500);
        });
      }
      expect(a.live().getAttribute('data-solo')).toBe('true');
      expect(a.live().getAttribute('data-playing')).toBe('true');
      expect(a.q('[data-testid="live-lost"]')).toBeNull();
      expect(a.q('[data-testid="live-waiting"]')).toBeNull();
      play(a.main());
      expect(a.live().getAttribute('data-solo')).toBeNull();
    });
  }
});

describe('swapped and hidden (`alone`): the small player is the only picture drawn', () => {
  for (const layout of ['corner', 'side'] as const) {
    it(`${layout}: the hidden main picture is never drawn: before the small one plays, after it drops and when it is back`, async () => {
      vi.useFakeTimers();
      holder.live = side({ swapped: true, alone: true, layout }, { pip: false });
      const a = app();
      const off = () => a.live().getAttribute('data-main-off');
      const card = () => a.q('[data-testid="live-waiting"]');
      play(a.main());
      // before the second player connects
      expect(off()).toBe('true');
      expect(card()).not.toBeNull();
      expect(a.live().getAttribute('data-playing')).toBe('true');
      play(a.small());
      expect(off()).toBe('true');
      expect(card()).toBeNull();
      expect(a.live().getAttribute('data-solo')).toBe('true');
      expect(a.live().getAttribute('data-side')).toBeNull();
      // it drops: the main player still plays, and is still not drawn
      for (let i = 0; i < 10; i++) {
        play(a.main());
        await act(async () => {
          await vi.advanceTimersByTimeAsync(500);
        });
      }
      expect(off()).toBe('true');
      expect(card()).not.toBeNull();
      expect(a.live().getAttribute('data-playing')).toBe('true');
      play(a.small());
      expect(card()).toBeNull();
      expect(a.live().getAttribute('data-solo')).toBe('true');
    });
  }
  it('the main video is invisible by the style sheet in every mode', () => {
    expect(css).toMatch(/\.live\[data-main-off\] video\.live__video\s*\{\s*opacity:\s*0;/);
  });
  it('the flag is read from the Box', () => {
    const k = parseKioskLive({ live: true, since: null, kuliah: null, audio: true, volume: 1, small: { key: 'k', corner: 'br', swapped: true, alone: true } });
    expect(k?.small?.alone).toBe(true);
  });
});
