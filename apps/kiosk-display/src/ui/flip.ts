// The flip of the digit cells (theme trait `flip`): which level a screen runs at, how a slow device steps itself down,
// and the context FlapText reads. Nothing here animates: the motion is the keyframes of contract.css, and a flip is
// over (leaves removed) by the timer FlapText sets, never by an animation event.
import { createContext } from 'preact';
import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';

/** 'all': every changed digit flips; 'no-seconds': the seconds cells change without motion; 'off': no flips at all. */
export type FlipLevel = 'all' | 'no-seconds' | 'off';

/** The length of a flip, both halves, in milliseconds (the keyframes in contract.css add up to this). */
export const FLIP_MS = 450;
/** Where the automatic step-down is kept (localStorage, guarded). */
export const FLIP_STORE_KEY = 'mx.flip';
/** Consecutive slow flips that step the level down once. */
export const SLOW_FLIPS_TO_STEP_DOWN = 3;

export interface FlipInputs {
  /** The theme has the flip trait. */
  traitFlip: boolean;
  /** An uploaded theme is on the stage (or on its way). */
  pack: boolean;
  /** The viewer asks for reduced motion. */
  reducedMotion: boolean;
  /** The TV box WebView (it offers `window.MaxcomHost`). */
  boxHost: boolean;
  /** A level kept from an earlier step-down (or set by hand). */
  stored: FlipLevel | null;
}

/** The level a screen runs at. No flip trait, a pack or reduced motion: off. Else what is stored, else by the host. */
export function flipLevelOf(i: FlipInputs): FlipLevel {
  if (!i.traitFlip || i.pack || i.reducedMotion) return 'off';
  if (i.stored !== null) return i.stored;
  return i.boxHost ? 'no-seconds' : 'all';
}

/** One step down the ladder: all, no-seconds, off, and off stays off. It never steps up. */
export function stepDown(l: FlipLevel): FlipLevel {
  return l === 'all' ? 'no-seconds' : 'off';
}

/** A flip was slow when more than half of its frame gaps were above 50 ms. No frames, not slow. */
export function slowFlip(frameGapsMs: readonly number[]): boolean {
  if (frameGapsMs.length === 0) return false;
  let slow = 0;
  for (const g of frameGapsMs) if (g > 50) slow++;
  return slow * 2 > frameGapsMs.length;
}

function isLevel(v: unknown): v is FlipLevel {
  return v === 'all' || v === 'no-seconds' || v === 'off';
}

export function readStoredFlip(): FlipLevel | null {
  try {
    const v = window.localStorage.getItem(FLIP_STORE_KEY);
    return isLevel(v) ? v : null;
  } catch {
    return null;
  }
}

function storeFlip(l: FlipLevel): void {
  try {
    window.localStorage.setItem(FLIP_STORE_KEY, l);
  } catch {
    /* storage may be blocked: the step-down then lasts until the page is reloaded */
  }
}

/** The TV box WebView offers the host object (data/hostExit.ts); any other browser does not. */
export function isBoxHost(): boolean {
  return typeof window !== 'undefined' && typeof (window as { MaxcomHost?: unknown }).MaxcomHost === 'object';
}

/** What the digit cells read: the level, and the call that reports a flip so the app can time it. */
export interface FlipControl {
  level: FlipLevel;
  onFlip: () => void;
}

export const FlipContext = createContext<FlipControl>({ level: 'off', onFlip: () => {} });

function reducedMotionNow(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * The flip control of the stage. The level follows `flipLevelOf`; `reducedMotion` follows the media query live. Each flip
 * the cells report is timed over its 450 ms by the frame gaps (one measurement at a time); three slow ones in a row step
 * the level down once, keep it under FLIP_STORE_KEY and the stage's `data-flip` follows. It never steps up by itself.
 * Storage is read only once a theme with the flip trait is on the stage, and never at all with `persist` off (the
 * preview page touches no storage).
 */
export function useFlipControl(traitFlip: boolean, pack: boolean, persist = true): FlipControl {
  const [reduced, setReduced] = useState(reducedMotionNow);
  const storedRef = useRef<FlipLevel | null>(null);
  const readRef = useRef(false);
  const [, setTick] = useState(0);
  if (!readRef.current && traitFlip && persist) {
    readRef.current = true;
    storedRef.current = readStoredFlip();
  }
  const stored = storedRef.current;
  useEffect(() => {
    if (typeof matchMedia !== 'function') return undefined;
    const mq = matchMedia('(prefers-reduced-motion: reduce)');
    const on = () => setReduced(mq.matches);
    on();
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', on);
      return () => mq.removeEventListener('change', on);
    }
    return undefined;
  }, []);
  const level = flipLevelOf({ traitFlip, pack, reducedMotion: reduced, boxHost: isBoxHost(), stored });
  const levelRef = useRef(level);
  levelRef.current = level;
  const run = useRef({ token: 0, busy: false, slow: 0 });
  const onFlip = useCallback(() => {
    const r = run.current;
    if (r.busy || levelRef.current === 'off' || typeof requestAnimationFrame !== 'function') return;
    r.busy = true;
    const token = ++r.token;
    const t0 = typeof performance === 'object' ? performance.now() : 0;
    let last = t0;
    let hidden = false;
    const gaps: number[] = [];
    const finish = () => {
      if (r.token !== token || !r.busy) return;
      r.busy = false;
      // A hidden page throttles frames: a measurement across it says nothing about the device.
      if (hidden || (typeof document === 'object' && document.hidden)) return;
      if (!slowFlip(gaps)) {
        r.slow = 0;
        return;
      }
      r.slow += 1;
      if (r.slow >= SLOW_FLIPS_TO_STEP_DOWN) {
        r.slow = 0;
        const next = stepDown(levelRef.current);
        if (persist) storeFlip(next);
        storedRef.current = next;
        setTick((n) => n + 1);
      }
    };
    const frame = (ts: number) => {
      if (r.token !== token) return;
      if (typeof document === 'object' && document.hidden) hidden = true;
      gaps.push(ts - last);
      last = ts;
      if (ts - t0 < FLIP_MS) requestAnimationFrame(frame);
      else finish();
    };
    requestAnimationFrame(frame);
    // A page whose frames never come (hidden, throttled) must not hold the measurement shut.
    setTimeout(() => {
      if (r.token === token && r.busy) {
        hidden = true;
        finish();
      }
    }, FLIP_MS * 4);
  }, [persist]);
  return useMemo(() => ({ level, onFlip }), [level, onFlip]);
}
