import { isPreview } from './preview.ts';

/**
 * The box's time on this TV. A TV with a wrong clock would count down and beep wrongly, so the time on screen is the TV's
 * own clock plus a correction measured from the box's answers. The box's clock wins because its own TV, the content of the
 * day and the live follow it, and two TVs in one hall must agree. One exception: a box far BEHIND the TV has most likely
 * lost time (no clock battery, no Internet time yet), so it never takes a TV back by more than MAX_BACK_MS.
 */

/** Up to here the TV's clock counts as right and is left alone. */
const TOLERANCE_MS = 2_000;
/** A slower answer says too little about the time: not used. */
const MAX_ROUND_TRIP_MS = 2_000;
/** This many answers in a row, this close to each other, before the time on screen changes. */
const AGREEING = 3;
const AGREE_MS = 1_500;
const MAX_BACK_MS = 10 * 60_000;
/** The TV's own clock moved against the page's steady timer by more than this: somebody (or network time) set it. */
const STEP_MS = 1_500;
/** Kept for this browser session: a page reload with the box off stays right, a restarted TV starts from its own clock. */
const KEY = 'maxcom.boxTime.offsetMs';

const steadyBase = (): number => Date.now() - performance.now();

let offset: number | null = null;
let seen: number[] = [];
let base = steadyBase();

function current(): number {
  if (offset === null) {
    offset = 0;
    try {
      const kept = isPreview() ? 0 : Number(sessionStorage.getItem(KEY) ?? 0);
      if (Number.isFinite(kept)) offset = kept;
    } catch {
      /* storage blocked: start from the TV's own clock */
    }
  }
  return offset;
}

function set(ms: number): void {
  offset = ms;
  seen = [];
  try {
    if (ms === 0) sessionStorage.removeItem(KEY);
    else sessionStorage.setItem(KEY, String(ms));
  } catch {
    /* storage blocked: the correction holds for this page */
  }
}

/** What to add to the TV's own clock, in ms: 0 while that clock is right or nothing better is known. */
export function boxOffsetMs(): number {
  const off = current();
  // Measured since the last call (the clock asks every second): a slow drift never adds up to a step.
  const step = steadyBase() - base;
  base += step;
  if (Math.abs(step) > STEP_MS) {
    seen = [];
    // The clock moved by about the correction itself: it has been set right, so the correction is over.
    if (off !== 0 && Math.abs(step - off) <= TOLERANCE_MS + STEP_MS) {
      set(0);
      return 0;
    }
  }
  return off;
}

/** The time this TV works with (ms epoch): its own clock, corrected. */
export const kioskNowMs = (): number => Date.now() + boxOffsetMs();

/** Taken just before the box is asked; the returned function is called when its answer arrives, with the time in it. */
export function timeQuestion(): (arrived: { at: number; steady: number }, serverTime: unknown) => void {
  const at = Date.now();
  const steady = performance.now();
  return (arrived, serverTime) => {
    const t = typeof serverTime === 'string' ? Date.parse(serverTime) : NaN;
    const roundTrip = arrived.steady - steady;
    if (Number.isNaN(t) || roundTrip > MAX_ROUND_TRIP_MS) return;
    // The TV's clock was set while the question was on its way.
    if (Math.abs(arrived.at - at - roundTrip) > 500) return;
    const off = boxOffsetMs();
    const diff = t - (at + arrived.at) / 2;
    if (Math.abs(diff - off) <= TOLERANCE_MS || diff < -MAX_BACK_MS) {
      seen = [];
      return;
    }
    if (seen.length > 0 && Math.abs(diff - seen[0]!) > AGREE_MS) seen = [];
    seen.push(diff);
    if (seen.length < AGREEING) return;
    const middle = Math.round([...seen].sort((a, b) => a - b)[Math.floor(AGREEING / 2)]!);
    set(Math.abs(middle) <= TOLERANCE_MS ? 0 : middle);
  };
}

/** An answer disagreed with the time on screen: the next ones are asked for soon, to confirm it or drop it. */
export const confirmingBoxTime = (): boolean => seen.length > 0;

/** Test aid: what a page load does. */
export function resetBoxTimeForTest(): void {
  offset = null;
  seen = [];
  base = steadyBase();
}
