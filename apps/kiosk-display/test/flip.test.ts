import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { act, cleanup, renderHook } from '@testing-library/preact';
import { FLIP_MS, FLIP_STORE_KEY, flipLevelOf, slowFlip, stepDown, useFlipControl } from '../src/ui/flip.ts';
import type { FlipLevel } from '../src/ui/flip.ts';

const base = { traitFlip: true, pack: false, reducedMotion: false, boxHost: false, stored: null as FlipLevel | null };

describe('flipLevelOf', () => {
  it('table', () => {
    const rows: Array<[Partial<typeof base>, FlipLevel]> = [
      [{}, 'all'],
      [{ boxHost: true }, 'no-seconds'],
      [{ traitFlip: false }, 'off'],
      [{ traitFlip: false, stored: 'all' }, 'off'],
      [{ pack: true }, 'off'],
      [{ pack: true, stored: 'all' }, 'off'],
      [{ reducedMotion: true }, 'off'],
      [{ reducedMotion: true, boxHost: true, stored: 'all' }, 'off'],
      [{ stored: 'no-seconds' }, 'no-seconds'],
      [{ stored: 'off' }, 'off'],
      [{ stored: 'all', boxHost: true }, 'all'],
      [{ stored: 'no-seconds', boxHost: false }, 'no-seconds'],
    ];
    for (const [over, want] of rows) expect(flipLevelOf({ ...base, ...over }), JSON.stringify(over)).toBe(want);
  });
});

describe('stepDown and slowFlip', () => {
  it('stepDown walks all, no-seconds, off and stays off', () => {
    expect(stepDown('all')).toBe('no-seconds');
    expect(stepDown('no-seconds')).toBe('off');
    expect(stepDown('off')).toBe('off');
  });
  it('slowFlip: more than half of the gaps above 50 ms', () => {
    expect(slowFlip([])).toBe(false);
    expect(slowFlip([16, 17, 16, 17, 16])).toBe(false);
    expect(slowFlip([60, 70, 80, 16])).toBe(true);
    expect(slowFlip([60, 70, 16, 16])).toBe(false); // exactly half is not more than half
    expect(slowFlip([50, 50, 50])).toBe(false);
    expect(slowFlip([51, 51, 51])).toBe(true);
    expect(slowFlip([300])).toBe(true);
  });
});

/** A frame clock the test drives: requestAnimationFrame callbacks run when `frames` says so. */
function frameClock() {
  let now = 1000;
  let queue: Array<(ts: number) => void> = [];
  vi.stubGlobal('performance', { now: () => now });
  vi.stubGlobal('requestAnimationFrame', (cb: (ts: number) => void) => {
    queue.push(cb);
    return queue.length;
  });
  return {
    /** Run frames `gap` ms apart until the flip's 450 ms are over. */
    run(gap: number) {
      const end = now + FLIP_MS + gap;
      while (queue.length > 0 && now < end) {
        now += gap;
        const q = queue;
        queue = [];
        for (const cb of q) cb(now);
      }
    },
  };
}

describe('useFlipControl', () => {
  beforeEach(() => {
    window.localStorage.removeItem(FLIP_STORE_KEY);
    delete (window as unknown as { MaxcomHost?: unknown }).MaxcomHost;
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} }));
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    window.localStorage.removeItem(FLIP_STORE_KEY);
    delete (window as unknown as { MaxcomHost?: unknown }).MaxcomHost;
  });

  it('a browser starts at all, the box host at no-seconds', () => {
    expect(renderHook(() => useFlipControl(true, false)).result.current.level).toBe('all');
    cleanup();
    (window as unknown as { MaxcomHost: unknown }).MaxcomHost = { exit() {} };
    expect(renderHook(() => useFlipControl(true, false)).result.current.level).toBe('no-seconds');
  });

  it('no flip trait, or a pack on the stage: off', () => {
    expect(renderHook(() => useFlipControl(false, false)).result.current.level).toBe('off');
    cleanup();
    expect(renderHook(() => useFlipControl(true, true)).result.current.level).toBe('off');
  });

  it('reduced motion: off, and it follows the media query', () => {
    let on: (() => void) | null = null;
    const mq = { matches: true, media: '', addEventListener: (_: string, f: () => void) => { on = f; }, removeEventListener() {} };
    vi.stubGlobal('matchMedia', () => mq);
    const { result } = renderHook(() => useFlipControl(true, false));
    expect(result.current.level).toBe('off');
    mq.matches = false;
    act(() => on?.());
    expect(result.current.level).toBe('all');
  });

  it('a stored level is read', () => {
    window.localStorage.setItem(FLIP_STORE_KEY, 'no-seconds');
    expect(renderHook(() => useFlipControl(true, false)).result.current.level).toBe('no-seconds');
    cleanup();
    window.localStorage.setItem(FLIP_STORE_KEY, 'nonsense');
    expect(renderHook(() => useFlipControl(true, false)).result.current.level).toBe('all');
  });

  it('three slow flips in a row step the level down once and keep it; a fast one starts the count again', () => {
    const clock = frameClock();
    const { result } = renderHook(() => useFlipControl(true, false));
    const flip = (gap: number) => act(() => { result.current.onFlip(); clock.run(gap); });
    flip(100);
    flip(100);
    expect(result.current.level).toBe('all');
    flip(16); // a fast one resets
    flip(100);
    flip(100);
    expect(result.current.level).toBe('all');
    flip(100);
    expect(result.current.level).toBe('no-seconds');
    expect(window.localStorage.getItem(FLIP_STORE_KEY)).toBe('no-seconds');
    // three more: off
    flip(100);
    flip(100);
    flip(100);
    expect(result.current.level).toBe('off');
    expect(window.localStorage.getItem(FLIP_STORE_KEY)).toBe('off');
    // it never steps up by itself
    for (let i = 0; i < 5; i++) flip(16);
    expect(result.current.level).toBe('off');
  });

  it('a flip reported while one is measured does not start a second measurement', () => {
    const raf = vi.fn();
    vi.stubGlobal('performance', { now: () => 0 });
    vi.stubGlobal('requestAnimationFrame', raf);
    const { result } = renderHook(() => useFlipControl(true, false));
    act(() => { result.current.onFlip(); result.current.onFlip(); result.current.onFlip(); });
    expect(raf).toHaveBeenCalledTimes(1);
  });

  it('a page that stays hidden is not read as a slow device', () => {
    const clock = frameClock();
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    try {
      const { result } = renderHook(() => useFlipControl(true, false));
      for (let i = 0; i < 6; i++) act(() => { result.current.onFlip(); clock.run(200); });
      expect(result.current.level).toBe('all');
    } finally {
      delete (document as unknown as { hidden?: boolean }).hidden;
    }
  });
});

describe('the flap block of contract.css', () => {
  const css = readFileSync(resolve(__dirname, '../src/themes/contract.css'), 'utf8');
  const block = css.slice(css.indexOf('/* ---- Flap cells'));
  it('has the block at the end', () => {
    expect(block.length).toBeGreaterThan(200);
    expect(block).toContain('.fd__leaf--top');
    expect(block).toContain('@keyframes fd-top');
    expect(block).toContain('@keyframes fd-bot');
  });
  it('animates only transform: the keyframes hold nothing else, nothing animates opacity or a shadow', () => {
    const frames = block.match(/@keyframes[^{]+\{(?:[^{}]*\{[^}]*\})+[^}]*\}/g) ?? [];
    expect(frames.length).toBe(2);
    for (const f of frames) {
      const props = [...f.matchAll(/([a-z-]+)\s*:/g)].map((m) => m[1]);
      expect(new Set(props), f).toEqual(new Set(['transform']));
    }
    for (const bad of ['perspective', 'rotate', 'filter', 'backdrop-filter', 'will-change', 'mix-blend-mode', 'box-shadow', 'infinite', 'translate3d']) {
      expect(block.includes(bad), bad).toBe(false);
    }
    expect(block).not.toMatch(/transition\s*:/);
  });
  it('lasts 450 ms in all: 220 ms, then 220 ms after a 220 ms delay (30 ms of margin is the timer)', () => {
    expect(block).toMatch(/animation: fd-top 220ms ease-in both/);
    expect(block).toMatch(/animation: fd-bot 220ms ease-out 220ms both/);
    expect(220 + 220).toBeLessThanOrEqual(FLIP_MS);
  });
  it('sets no colour of its own (colours come through the flap variables)', () => {
    expect(block).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(block).not.toMatch(/\b(rgb|rgba|hsl)\(/);
  });
  it('switches the leaves off under reduced motion and runs the cells left to right', () => {
    expect(block).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\s*\.fd__leaf \{\s*display: none;\s*animation: none;/);
    expect(block).toMatch(/\[data-flaps\] \{\s*display: inline-flex;\s*direction: ltr;/);
    expect(block).not.toMatch(/inset-inline\s*:/);
  });
});

describe('storage', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });
  it('is not read for a theme without the flip trait, nor when told not to persist', () => {
    const get = vi.spyOn(Storage.prototype, 'getItem');
    const set = vi.spyOn(Storage.prototype, 'setItem');
    renderHook(() => useFlipControl(false, false));
    renderHook(() => useFlipControl(true, false, false));
    expect(get).not.toHaveBeenCalled();
    expect(set).not.toHaveBeenCalled();
  });
});
