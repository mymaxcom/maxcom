import type { CropRect, FramingFrame, FramingMode, PersonBox } from './framingTypes.ts';

/**
 * The framing controller (design-preacher-framing.md, "Crop and smoothing that hold 75%"). Pure: it knows nothing of
 * processes, sockets or ffmpeg. The caller gives it
 *   observe(tMs, people)   every check of the detector (twice a second), the people of that check, possibly none;
 *   detectorLost(tMs)      the detector stopped answering;
 *   crop(tMs)              every frame: the window to cut from the camera picture.
 * Times are milliseconds on any clock that only goes forward.
 *
 * Target: the preacher's box is 0.82 of the window height, its top 6% of the window below the window's top, the window
 * centred on him; the window is 16:9 like the camera picture, inside it, at most 2.5 times in. The window only changes
 * when he leaves the middle of it or his size leaves 0.77 to 0.88, and then at a limited speed; the head is never cut:
 * not cutting it comes before smoothness.
 */

export interface FramingTunables {
  /** The height of the person in the window that the zoom aims at. */
  targetFill: number;
  /** The space above his box, as a part of the window height. */
  topMargin: number;
  /** The zoom does not change while his height stays between these two. */
  bandLow: number;
  bandHigh: number;
  /** The window does not pan while his centre stays inside this part of the window's width and height. */
  deadX: number;
  deadY: number;
  /** Largest zoom (1 is the whole picture). */
  maxZoom: number;
  /** Pan speed, as a part of the picture size a second. */
  panRate: number;
  /** Zoom speed a second, in and out. */
  zoomRate: number;
  /** Zoom out speed a second when his head reaches the top of the window. */
  fastZoomRate: number;
  /** Head guard: the top part of the window, as a part of its height, in which his head triggers the fast moves. */
  headGuard: number;
  /** Checks, of the last five, in which the same person must be seen before the crop starts. */
  startHits: number;
  easeInMs: number;
  easeOutMs: number;
  /** Nobody seen: the window holds this long, then eases out. */
  holdNobodyMs: number;
  /** The detector failed: the window holds this long, then eases out. */
  detectorHoldMs: number;
  /** A person is chosen in place of the chosen one only after being the better choice for this long. */
  switchMs: number;
  /** A second person must have stayed this long in the same place to be kept in the picture too. */
  pairStableMs: number;
}

export const FRAMING_DEFAULTS: Readonly<FramingTunables> = {
  targetFill: 0.82,
  topMargin: 0.06,
  bandLow: 0.77,
  bandHigh: 0.88,
  deadX: 0.4,
  deadY: 0.3,
  maxZoom: 2.5,
  panRate: 0.06,
  zoomRate: 0.05,
  fastZoomRate: 0.2,
  headGuard: 0.03,
  startHits: 4,
  easeInMs: 3000,
  easeOutMs: 4000,
  holdNobodyMs: 10_000,
  detectorHoldMs: 5000,
  switchMs: 10_000,
  pairStableMs: 5000,
};

export interface FramingConfig extends Partial<FramingTunables> {
  srcW: number;
  srcH: number;
}

/** Below these a detection is not a person worth following. */
const MIN_SCORE = 0.35;
const MIN_HEIGHT = 0.06;
/** A box that reaches the bottom edge of the camera picture belongs to someone in front of the camera. */
const BOTTOM_CUT = 0.99;
/** A person seen again within this distance (of the picture height) of where a track was is the same person. */
const MATCH_DIST = 0.15;
/** Moving more than this (of the picture height) from the place he was standing in starts his stay again. */
const STAY_DIST = 0.08;
const TRACK_TTL_MS = 12_000;
const PRESENT_MS = 1200;
/** A data gap longer than this holds the window even if nobody told the controller. */
const STALE_MS = 2500;
const STABLE_CAP_MS = 30_000;
const CHOSEN_BONUS_MS = 8000;
const PAIR_MIN_FILL = 0.75;
const PAIR_WIDTH_SHARE = 0.9;
/** How far ahead (s) the rising head is predicted, so the window is up before he is. */
const HEAD_LEAD_S = 0.6;
const MAX_STEP_S = 1;

interface Track {
  id: number;
  lastAt: number;
  anchorX: number;
  anchorY: number;
  stableSince: number;
  hist: PersonBox[];
  ring: boolean[];
  /** Top of his raw box (pixels) in the last two checks, for the speed of his head. */
  topPrev: number | null;
  topPrevAt: number;
  topNow: number;
  topNowAt: number;
}

interface Target {
  /** Pixels of the camera picture. */
  cx: number;
  top: number;
  boxH: number;
  /** The wanted window height, already inside its limits. */
  wh: number;
  /** The highest his head is now or is about to be (pixels). */
  headTop: number;
  underfilled: boolean;
}

interface Win {
  cx: number;
  wy: number;
  wh: number;
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
const smoothstep = (p: number): number => p * p * (3 - 2 * p);
const lerp = (a: number, b: number, p: number): number => a + (b - a) * p;
const even = (v: number): number => 2 * Math.round(v / 2);

function median(v: number[]): number {
  const s = [...v].sort((a, b) => a - b);
  const n = s.length;
  return n % 2 === 1 ? s[(n - 1) / 2]! : (s[n / 2 - 1]! + s[n / 2]!) / 2;
}

export class FramingController {
  private readonly c: FramingTunables;
  private readonly srcW: number;
  private readonly srcH: number;
  private readonly aspect: number;
  private readonly minWh: number;

  private tracks: Track[] = [];
  private nextId = 1;
  private chosenId: number | null = null;
  private challenger: { id: number; since: number } | null = null;
  private target: Target | null = null;
  private lastEligibleAt: number | null = null;
  private lastObserveAt: number | null = null;
  private lostAt: number | null = null;

  private mode: FramingMode = 'wide';
  private win: Win;
  private lastCropAt: number | null = null;
  private ease: { from: Win; start: number } | null = null;
  private zooming = false;
  private panning = false;

  constructor(cfg: FramingConfig) {
    if (!Number.isFinite(cfg.srcW) || !Number.isFinite(cfg.srcH) || cfg.srcW < 2 || cfg.srcH < 2) throw new RangeError('framing: bad picture size');
    this.c = { ...FRAMING_DEFAULTS, ...stripUndefined(cfg) };
    this.srcW = cfg.srcW;
    this.srcH = cfg.srcH;
    this.aspect = cfg.srcW / cfg.srcH;
    // rounded UP to an even number: a window of even pixels never goes past the zoom limit (1296 / 2.5 = 518.4 gives 520, never 518)
    this.minWh = 2 * Math.ceil(this.srcH / this.c.maxZoom / 2 - 1e-9);
    this.win = this.whole();
  }

  /* ------------------------------------------------------------------ input */

  /** One check of the detector. Calls must come in time order. */
  observe(t: number, people: readonly PersonBox[]): void {
    this.lostAt = null;
    this.lastObserveAt = t;
    const usable = people.filter((p) => isBox(p) && p.score >= MIN_SCORE && p.h >= MIN_HEIGHT);
    this.match(t, usable);
    this.tracks = this.tracks.filter((tr) => t - tr.lastAt <= TRACK_TTL_MS);
    this.choose(t);
  }

  /** The detector does not answer: the window holds, then eases out, and a steady person is needed again afterwards. */
  detectorLost(t: number): void {
    if (this.lostAt === null) this.lostAt = t;
    for (const tr of this.tracks) tr.ring = [];
  }

  /** The window for the frame at time `t`. */
  crop(t: number): FramingFrame {
    const dt = this.lastCropAt === null ? 0 : clamp((t - this.lastCropAt) / 1000, 0, MAX_STEP_S);
    this.lastCropAt = t;
    this.advance(t, dt);
    const rect = this.toRect(this.win);
    const holding = this.mode === 'tracking' && this.isHolding(t);
    const chosen = this.chosen();
    const t0 = this.target;
    return {
      rect,
      mode: holding ? 'holding' : this.mode,
      zoom: this.srcH / this.win.wh,
      fill: t0 !== null && chosen !== null ? t0.boxH / this.win.wh : null,
      underfilled: t0 !== null && chosen !== null && t0.underfilled,
    };
  }

  /* ------------------------------------------------------------------ the people */

  private match(t: number, people: PersonBox[]): void {
    const pairs: { d: number; pi: number; ti: number }[] = [];
    people.forEach((p, pi) => {
      const cx = (p.x + p.w / 2) * this.srcW;
      const cy = (p.y + p.h / 2) * this.srcH;
      this.tracks.forEach((tr, ti) => {
        const d = Math.hypot(cx - tr.anchorX, cy - tr.anchorY) / this.srcH;
        // the track's last place, not only its anchor: a person who walks slowly is still the same person
        const last = tr.hist[tr.hist.length - 1]!;
        const d2 = Math.hypot(cx - (last.x + last.w / 2) * this.srcW, cy - (last.y + last.h / 2) * this.srcH) / this.srcH;
        const best = Math.min(d, d2);
        if (best < MATCH_DIST) pairs.push({ d: best, pi, ti });
      });
    });
    pairs.sort((a, b) => a.d - b.d);
    const usedP = new Set<number>();
    const usedT = new Set<number>();
    for (const m of pairs) {
      if (usedP.has(m.pi) || usedT.has(m.ti)) continue;
      usedP.add(m.pi);
      usedT.add(m.ti);
      this.update(this.tracks[m.ti]!, people[m.pi]!, t);
    }
    this.tracks.forEach((tr, ti) => {
      if (!usedT.has(ti)) pushRing(tr, false);
    });
    people.forEach((p, pi) => {
      if (usedP.has(pi)) return;
      const top = p.y * this.srcH;
      this.tracks.push({
        id: this.nextId++,
        lastAt: t,
        anchorX: (p.x + p.w / 2) * this.srcW,
        anchorY: (p.y + p.h / 2) * this.srcH,
        stableSince: t,
        hist: [p],
        ring: [true],
        topPrev: null,
        topPrevAt: t,
        topNow: top,
        topNowAt: t,
      });
    });
  }

  private update(tr: Track, p: PersonBox, t: number): void {
    const cx = (p.x + p.w / 2) * this.srcW;
    const cy = (p.y + p.h / 2) * this.srcH;
    if (Math.hypot(cx - tr.anchorX, cy - tr.anchorY) / this.srcH > STAY_DIST) {
      tr.anchorX = cx;
      tr.anchorY = cy;
      tr.stableSince = t;
    }
    tr.hist.push(p);
    if (tr.hist.length > 3) tr.hist.shift();
    tr.lastAt = t;
    pushRing(tr, true);
    tr.topPrev = tr.topNow;
    tr.topPrevAt = tr.topNowAt;
    tr.topNow = p.y * this.srcH;
    tr.topNowAt = t;
  }

  /** Each edge of his box is the median of the last three checks. */
  private smoothed(tr: Track): { top: number; bottom: number; left: number; right: number } {
    const H = tr.hist;
    return {
      top: median(H.map((b) => b.y)) * this.srcH,
      bottom: median(H.map((b) => b.y + b.h)) * this.srcH,
      left: median(H.map((b) => b.x)) * this.srcW,
      right: median(H.map((b) => b.x + b.w)) * this.srcW,
    };
  }

  private isPresent(tr: Track, t: number): boolean {
    return t - tr.lastAt <= PRESENT_MS;
  }

  private isEligible(tr: Track, t: number): boolean {
    return this.isPresent(tr, t) && this.smoothed(tr).bottom < BOTTOM_CUT * this.srcH;
  }

  private score(tr: Track, t: number): number {
    return Math.min(t - tr.stableSince, STABLE_CAP_MS) + (tr.id === this.chosenId ? CHOSEN_BONUS_MS : 0) + 1000 * tr.hist[tr.hist.length - 1]!.h;
  }

  private chosen(): Track | null {
    return this.chosenId === null ? null : (this.tracks.find((tr) => tr.id === this.chosenId) ?? null);
  }

  /** The preacher: the person who has stayed longest in about the same place, near the one chosen before. */
  private choose(t: number): void {
    let chosen = this.chosen();
    if (chosen === null) this.chosenId = null;
    let best: Track | null = null;
    for (const tr of this.tracks) {
      if (!this.isEligible(tr, t)) continue;
      if (best === null || this.score(tr, t) > this.score(best, t)) best = tr;
    }
    if (best !== null) {
      this.lastEligibleAt = t;
      if (chosen === null || !this.isEligible(chosen, t)) {
        this.chosenId = best.id;
        this.challenger = null;
      } else if (best.id !== chosen.id) {
        if (this.challenger === null || this.challenger.id !== best.id) this.challenger = { id: best.id, since: t };
        else if (t - this.challenger.since >= this.c.switchMs) {
          this.chosenId = best.id;
          this.challenger = null;
        }
      } else {
        this.challenger = null;
      }
    }
    chosen = this.chosen();
    if (chosen !== null && this.isEligible(chosen, t)) this.target = this.makeTarget(chosen, t);
  }

  private headTopOf(tr: Track): number {
    const v = tr.topPrev === null || tr.topNowAt <= tr.topPrevAt ? 0 : ((tr.topNow - tr.topPrev) / (tr.topNowAt - tr.topPrevAt)) * 1000;
    return tr.topNow + Math.min(0, v) * HEAD_LEAD_S;
  }

  /** The window the preacher (alone, or with a second person who stays beside him) needs. */
  private makeTarget(chosen: Track, t: number): Target {
    const a = this.smoothed(chosen);
    let top = a.top;
    let bottom = a.bottom;
    let left = a.left;
    let right = a.right;
    let headTop = this.headTopOf(chosen);
    const aH = a.bottom - a.top;
    let wh = aH / this.c.targetFill;

    let second: Track | null = null;
    for (const tr of this.tracks) {
      if (tr.id === chosen.id || !this.isEligible(tr, t) || t - tr.stableSince < this.c.pairStableMs) continue;
      if (second === null || tr.stableSince < second.stableSince) second = tr;
    }
    if (second !== null) {
      const b = this.smoothed(second);
      const uTop = Math.min(a.top, b.top);
      const uBottom = Math.max(a.bottom, b.bottom);
      const uLeft = Math.min(a.left, b.left);
      const uRight = Math.max(a.right, b.right);
      const pairWh = Math.max((uBottom - uTop) / this.c.targetFill, (uRight - uLeft) / (PAIR_WIDTH_SHARE * this.aspect), this.minWh);
      if (pairWh <= this.srcH && aH / pairWh >= PAIR_MIN_FILL && (b.bottom - b.top) / pairWh >= PAIR_MIN_FILL) {
        top = uTop;
        bottom = uBottom;
        left = uLeft;
        right = uRight;
        wh = pairWh;
        headTop = Math.min(headTop, this.headTopOf(second));
      }
    }
    const want = clamp(wh, this.minWh, this.srcH);
    return {
      cx: (left + right) / 2,
      top,
      boxH: aH,
      wh: want,
      headTop: Math.min(headTop, top),
      underfilled: aH / clamp(aH / this.c.targetFill, this.minWh, this.srcH) < PAIR_MIN_FILL,
    };
  }

  /* ------------------------------------------------------------------ the window */

  private whole(): Win {
    return { cx: this.srcW / 2, wy: 0, wh: this.srcH };
  }

  private isHolding(t: number): boolean {
    if (this.lostAt !== null) return true;
    if (this.lastObserveAt === null || t - this.lastObserveAt > STALE_MS) return true;
    const ch = this.chosen();
    return ch === null || !this.isEligible(ch, this.lastObserveAt);
  }

  private ready(t: number): boolean {
    if (this.lostAt !== null || this.target === null) return false;
    const ch = this.chosen();
    if (ch === null || this.lastObserveAt === null || t - this.lastObserveAt > STALE_MS) return false;
    if (!this.isEligible(ch, this.lastObserveAt)) return false;
    return ch.ring.filter(Boolean).length >= this.c.startHits;
  }

  private shouldEaseOut(t: number): boolean {
    if (this.lostAt !== null) return t - this.lostAt > this.c.detectorHoldMs;
    const gone = this.lastEligibleAt === null ? Infinity : t - this.lastEligibleAt;
    return gone > this.c.holdNobodyMs;
  }

  private advance(t: number, dt: number): void {
    switch (this.mode) {
      case 'wide':
        if (this.ready(t)) this.startEaseIn(t);
        break;
      case 'easingIn': {
        if (this.shouldEaseOut(t)) {
          this.startEaseOut(t);
          break;
        }
        const e = this.ease!;
        const p = smoothstep(clamp((t - e.start) / this.c.easeInMs, 0, 1));
        const d = this.desired(null);
        if (d !== null) this.win = { cx: lerp(e.from.cx, d.cx, p), wy: lerp(e.from.wy, d.wy, p), wh: lerp(e.from.wh, d.wh, p) };
        this.clampWin();
        this.headGuardHard();
        if (t - e.start >= this.c.easeInMs) {
          this.mode = 'tracking';
          this.ease = null;
          this.zooming = false;
          this.panning = false;
        }
        break;
      }
      case 'tracking':
        if (this.shouldEaseOut(t)) this.startEaseOut(t);
        else if (!this.isHolding(t)) this.track(dt);
        break;
      case 'easingOut': {
        if (this.ready(t)) {
          this.startEaseIn(t);
          break;
        }
        const e = this.ease!;
        const p = smoothstep(clamp((t - e.start) / this.c.easeOutMs, 0, 1));
        const w = this.whole();
        this.win = { cx: lerp(e.from.cx, w.cx, p), wy: lerp(e.from.wy, w.wy, p), wh: lerp(e.from.wh, w.wh, p) };
        if (t - e.start >= this.c.easeOutMs) {
          this.win = w;
          this.mode = 'wide';
          this.ease = null;
        }
        break;
      }
    }
  }

  private startEaseIn(t: number): void {
    this.mode = 'easingIn';
    this.ease = { from: { ...this.win }, start: t };
  }

  private startEaseOut(t: number): void {
    this.mode = 'easingOut';
    this.ease = { from: { ...this.win }, start: t };
  }

  /** The window the target asks for; `wh` null means the wanted height. */
  private desired(wh: number | null): Win | null {
    const tg = this.target;
    if (tg === null) return null;
    const h = wh ?? tg.wh;
    return { cx: tg.cx, wy: tg.top - this.c.topMargin * h, wh: h };
  }

  /** Follows him with the limits of the design: dead band and dead zone, speed limits, head first. */
  private track(dt: number): void {
    const tg = this.target;
    if (tg === null) return;
    const w = this.win;
    const c = this.c;
    const danger = tg.headTop - w.wy < c.headGuard * w.wh;

    // zoom
    const fill = tg.boxH / w.wh;
    if (!this.zooming && (fill < c.bandLow || fill > c.bandHigh || danger)) this.zooming = true;
    if (this.zooming) {
      const goal = tg.wh;
      if (Math.abs(w.wh - goal) / goal < 0.02 && !danger) this.zooming = false;
      else if (w.wh < goal) w.wh = Math.min(goal, w.wh * (1 + (danger ? c.fastZoomRate : c.zoomRate) * dt));
      else w.wh = Math.max(goal, w.wh * (1 - c.zoomRate * dt));
    }

    // pan: only when his centre leaves the middle of the window (or the head is in danger)
    const ww = w.wh * this.aspect;
    const relX = (tg.cx - (w.cx - ww / 2)) / ww;
    const relY = (tg.top + tg.boxH / 2 - w.wy) / w.wh;
    const outside = Math.abs(relX - 0.5) > c.deadX / 2 || Math.abs(relY - 0.5) > c.deadY / 2;
    const cxGoal = tg.cx;
    const wyGoal = tg.top - c.topMargin * w.wh;
    if (outside || danger) this.panning = true;
    if (this.panning) {
      if (Math.abs(cxGoal - w.cx) < 0.02 * ww && Math.abs(wyGoal - w.wy) < 0.02 * w.wh && !danger) this.panning = false;
      else {
        const k = danger ? 3 : 1;
        w.cx += clamp(cxGoal - w.cx, -c.panRate * this.srcW * dt * k, c.panRate * this.srcW * dt * k);
        w.wy += clamp(wyGoal - w.wy, -c.panRate * this.srcH * dt * k, c.panRate * this.srcH * dt * k);
      }
    }
    this.clampWin();
    this.headGuardHard();
  }

  /** The head is never cut: if the newest check puts it above the window, the window goes up at once. */
  private headGuardHard(): void {
    const tg = this.target;
    if (tg === null || this.chosen() === null) return;
    const w = this.win;
    if (tg.headTop < w.wy + 0.01 * w.wh) {
      w.wy = Math.max(0, tg.headTop - this.c.topMargin * w.wh);
      this.clampWin();
    }
  }

  private clampWin(): void {
    const w = this.win;
    w.wh = clamp(w.wh, this.minWh, this.srcH);
    const ww = w.wh * this.aspect;
    w.cx = clamp(w.cx, ww / 2, this.srcW - ww / 2);
    w.wy = clamp(w.wy, 0, this.srcH - w.wh);
  }

  /** Whole, even pixels inside the camera picture. */
  private toRect(w: Win): CropRect {
    if (w.wh >= this.srcH - 1e-9) return { x: 0, y: 0, w: even(this.srcW), h: even(this.srcH) };
    const h = Math.min(even(this.srcH), even(w.wh));
    const cw = Math.min(even(this.srcW), even(w.wh * this.aspect));
    const x = clamp(even(w.cx - cw / 2), 0, even(this.srcW) - cw);
    const y = clamp(even(w.wy), 0, even(this.srcH) - h);
    return { x, y, w: cw, h };
  }
}

function pushRing(tr: Track, v: boolean): void {
  tr.ring.push(v);
  if (tr.ring.length > 5) tr.ring.shift();
}

function isBox(p: PersonBox): boolean {
  return [p.x, p.y, p.w, p.h, p.score].every(Number.isFinite) && p.w > 0 && p.h > 0;
}

function stripUndefined<T extends object>(o: T): Partial<T> {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as Partial<T>;
}
