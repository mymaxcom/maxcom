import { PIP_CORNER_DEFAULT, SMALL_LAYOUT_DEFAULT } from '@surau/core';
import type { LivePictureRequest, LivePictureStatus, PictureRef, PipCorner, SmallLayout } from '@surau/core';
import { PIP_PATHS } from './pipCompositor.ts';
import type { PipLayout, PipStatus } from './pipCompositor.ts';
import type { PipCapability } from './pipProbe.ts';
import type { SourceLookup } from './sourceSelect.ts';

/**
 * The session's side of two pictures: which picture is in the small slot, where, shown or hidden, and the swap. 2026.12.1 b9:
 * the Box never composes the small picture; the TV lays it on top itself (it reads the small picture's own path, see
 * `smallPlayerPath`). The frame clock (`pipCompositor.ts`) runs only while preacher framing crops the main camera, and then
 * with no small picture: the join reads its `surau-pip`. Without framing the join reads the main picture's own path.
 * Corner, hide, show and swap are plain state here: none of them touches the join or a process.
 */

/** The size of the finished picture. 720p is accepted for two-picture lives (decision 3); the box bench may raise it. */
/** The Box's own input path: the phone's picture when the phone is one of the two pictures (the same name as `IN_PATH` in the sessions). */
export const PHONE_PICTURE_PATH = 'surau-in';

export const PIP_OUT = { w: 1280, h: 720 } as const;
/**
 * Extra delay (ms) the join adds because the finished picture comes later than the camera's own. The box bench sets this
 * value; until it has, no extra delay is added.
 */
export const PIP_EXTRA_DELAY_MS = 0;

/** The slice of `PipCompositor` this file uses (a fake satisfies it too). */
export interface PipCompositorLike {
  start(layout: PipLayout): void;
  setCorner(corner: PipCorner): void;
  hideSmall(): void;
  showSmall(): void;
  swap(): void;
  setSmall(path: string | null): void;
  /** The main camera changed: a chain that crops reads the new picture size (absent on a stand-in). */
  reframe?(): void;
  status(): PipStatus;
  stop(): Promise<void>;
}

/** The refusals of this file; the sessions turn them into `LiveError`s. */
export type PipRefusalCode = 'picture_same' | 'source_not_found' | 'camera_off' | 'pip_unavailable' | 'bad_request' | 'mediamtx_down';

export class PipRefusal extends Error {
  readonly code: PipRefusalCode;
  constructor(code: PipRefusalCode) {
    super(code);
    this.code = code;
  }
}

export interface PipSessionOptions {
  compositor: PipCompositorLike;
  /** The media server's path patch (the small picture is pulled to `surau-cam2`). */
  api: () => { pathsPatch(name: string, patch: Record<string, unknown>): Promise<void> } | null;
  lookup: () => SourceLookup | null;
  /** What the capability probe said; null while it has not answered. */
  capability: () => PipCapability | null;
  now: () => number;
  /** Told the values the log must never show (a pull address with a login). */
  secrets?: (values: string[]) => void;
  sleep?: (ms: number) => Promise<void>;
  extraDelayMs?: number;
  out?: { w: number; h: number };
  log?: (line: string) => void;
}

export class PipSession {
  private readonly o: PipSessionOptions;
  private on = false;
  /** What shows large and what shows small now (a swap exchanges them). */
  private main: PictureRef | null = null;
  private smallRef: PictureRef | null = null;
  /** What `surau-cam2` is pulling now (the small picture, or after a swap the main one). */
  private cam2: PictureRef | null = null;
  private swapped = false;
  private hidden = false;
  private corner: PipCorner = PIP_CORNER_DEFAULT;
  private layout: SmallLayout = SMALL_LAYOUT_DEFAULT;
  /** The frame clock runs (preacher framing on the main camera); it never takes a small picture. */
  private clock = false;
  /** The path the TV's small player reads: `surau-cam2` or `surau-in`. A swap does not change it (the TV exchanges the two boxes). */
  private playerPath: string | null = null;
  /** Counts the times the small player's source was pointed somewhere (part of the TV's `small.key`). */
  private gen = 0;
  /** The small picture has no frames now (told by the session's own look at the path); the picture goes on. */
  private lostNow = false;

  constructor(o: PipSessionOptions) {
    this.o = o;
  }

  canPip(): { ok: boolean; reason?: 'android' | 'encoder' } {
    const c = this.o.capability();
    if (c === null) return { ok: false, reason: 'encoder' };
    return c.ok ? { ok: true } : { ok: false, reason: c.reason };
  }

  /** Two-picture mode is on (the chain runs and the join reads from it). */
  active(): boolean {
    return this.on;
  }

  /** `surau-pip` while the frame clock runs (preacher framing), else null: the join then reads the main picture's own path. */
  picturePath(): string | null {
    return this.on && this.clock ? PIP_PATHS.out : null;
  }

  extraDelayMs(): number {
    return this.on && this.clock ? (this.o.extraDelayMs ?? PIP_EXTRA_DELAY_MS) : 0;
  }

  /** The frame clock runs (it crops the main camera). */
  clockOn(): boolean {
    return this.on && this.clock;
  }

  /** The path the TV's small player reads (readiness of the small picture is asked of it); null while off or with no small picture. */
  smallSlotPath(): string | null {
    return this.on && this.smallRef !== null ? this.playerPath : null;
  }

  /** Changes whenever the small player's source does. */
  smallKey(): string {
    return `${this.playerPath}#${this.gen}`;
  }

  /** The path of the picture the TV lays on top; null when no small picture is on. */
  smallPlayerPath(): string | null {
    return this.smallSlotPath();
  }

  /**
   * What the TV is told of the small picture: while it is on and shown, and while it is swapped AND hidden. Then the
   * picture to show is the second player's, large and `alone` (an older TV ignores the flag and shows the other one
   * small beside it, which is accepted). `key` changes when its source changes.
   */
  tvSmall(): { key: string; corner: PipCorner; swapped: boolean; layout: SmallLayout; alone?: true } | null {
    if (!this.on || this.smallRef === null || (this.hidden && !this.swapped) || this.playerPath === null) return null;
    // the source behind the TV's second player: the small one, or after a swap the one that was main when it was swapped
    const second = this.swapped ? this.main : this.smallRef;
    return { key: `${second ?? ''}#${this.gen}`, corner: this.corner, swapped: this.swapped, layout: this.layout, ...(this.hidden ? { alone: true as const } : {}) };
  }

  /** The sources behind the TV's main and second player: a swap exchanges their places, not what each plays. */
  playerRefs(): { main: PictureRef | null; small: PictureRef | null } {
    return this.swapped ? { main: this.smallRef, small: this.main } : { main: this.main, small: this.smallRef };
  }

  smallSourceId(): string | null {
    return this.on ? this.smallRef : null;
  }

  /** The picture that shows large now (after a swap it is the former small one); null while off. */
  mainRef(): PictureRef | null {
    return this.on ? this.main : null;
  }

  /** True when main and small have changed places (the TV shows the small player large). */
  isSwapped(): boolean {
    return this.on && this.swapped;
  }

  /** The small picture is chosen and not hidden: two pictures are on air (a loss does not end this). */
  twoOnAir(): boolean {
    return this.on && this.smallRef !== null && !this.hidden;
  }

  smallLost(): boolean {
    return this.on && this.smallRef !== null && !this.hidden && this.lostNow;
  }

  /** The second player's path has no frames, shown or hidden (after a swap it is the picture shown large). */
  playerLost(): boolean {
    return this.on && this.smallRef !== null && this.lostNow;
  }

  /** The session saw the small path with or without frames. */
  setSmallLost(lost: boolean): void {
    this.lostNow = lost;
  }

  compositorStatus(): PipStatus {
    return this.o.compositor.status();
  }

  /**
   * Pulls `small` to `surau-cam2` and starts the chain over `main`'s path (`surau-cam`). Throws `PipRefusal` before anything
   * is started when a refusal applies. The caller relaunches the join once (it now reads `picturePath()`).
   */
  async begin(main: { path: string; ref: PictureRef }, small: PictureRef | null, corner: PipCorner, framing?: { framingModel: string }, layout: SmallLayout = SMALL_LAYOUT_DEFAULT): Promise<void> {
    if (this.on) throw new PipRefusal('bad_request');
    if (!this.canPip().ok) throw new PipRefusal('pip_unavailable');
    if (small !== null) {
      if (small === main.ref) throw new PipRefusal('picture_same');
      await this.fill(small);
    }
    this.main = main.ref;
    this.playerPath = small === null ? null : this.slotPathOf(small);
    this.smallRef = small;
    this.corner = corner;
    this.layout = layout;
    this.hidden = false;
    this.swapped = false;
    this.lostNow = false;
    this.clock = false;
    // the frame clock only crops the main camera; the small picture is never in it
    if (framing !== undefined) {
      try {
        this.o.compositor.start({ mainPath: main.path, smallPath: null, corner, out: { ...(this.o.out ?? PIP_OUT) }, framingModel: framing.framingModel });
        this.clock = true;
      } catch {
        // two pictures do not need the clock: they run without framing
        if (small === null) {
          this.main = null;
          this.playerPath = null;
          throw new PipRefusal('pip_unavailable');
        }
      }
    }
    this.on = true;
  }

  /** The small picture, a swap, show or hide, or a corner. `small` while the chain runs is a command, never a relaunch. */
  async apply(req: LivePictureRequest, cur: { mainRef: PictureRef }): Promise<void> {
    if (!this.on) throw new PipRefusal('pip_unavailable');
    const main = this.main ?? cur.mainRef;
    if (req.small !== undefined) {
      if (req.small === null) {
        if (this.smallRef !== null) {
          // the small picture goes; the session stays to the end of the live
          if (this.swapped) this.doSwap();
          this.smallRef = null;
          this.playerPath = null;
          this.lostNow = false;
          this.gen++;
          await this.releaseCam2();
        }
      } else {
        if (req.small === main) throw new PipRefusal('picture_same');
        if (req.small !== this.smallRef) {
          if (this.swapped) this.doSwap();
          await this.fill(req.small);
          this.smallRef = req.small;
          this.playerPath = this.slotPathOf(req.small);
          this.lostNow = false;
          this.gen++;
        }
      }
    }
    if (req.corner !== undefined) {
      this.corner = req.corner;
    }
    if (req.layout !== undefined) this.layout = req.layout;
    if (req.show !== undefined) this.hidden = !req.show;
    if (req.swap === true) this.doSwap();
  }

  /** The chain is off and the join reads the camera's own path again. Safe to call twice. */
  async end(): Promise<void> {
    const ran = this.on && this.clock;
    this.on = false;
    this.clock = false;
    this.smallRef = null;
    this.main = null;
    this.playerPath = null;
    this.swapped = false;
    this.hidden = false;
    this.lostNow = false;
    if (ran) await this.o.compositor.stop().catch(() => undefined);
  }

  /**
   * The frame clock failed for good: the join goes back to the main picture's own path (no framing). A small picture does not
   * depend on the clock and stays on; with none, two-picture mode ends here.
   */
  stepDown(): void {
    const ran = this.clock;
    this.clock = false;
    if (ran) void this.o.compositor.stop().catch(() => undefined);
    if (this.smallRef === null) {
      this.on = false;
      // the small camera is not wanted any more: `surau-cam2` stops pulling it
      if (this.cam2 !== null) void this.releaseCam2();
    }
  }

  /** What the status says of the small picture (the name of a ref comes from the caller). */
  status(smallName: (ref: PictureRef) => string): Pick<LivePictureStatus, 'small' | 'corner' | 'layout' | 'show'> {
    if (!this.on || this.smallRef === null) return { small: null, corner: this.corner, layout: this.layout, show: false };
    const lost = this.lostNow;
    return {
      small: { ref: this.smallRef, name: smallName(this.smallRef), state: this.hidden ? 'hidden' : lost ? 'lost' : 'received' },
      corner: this.corner,
      layout: this.layout,
      show: !this.hidden,
    };
  }

  /* ------------------------------------------------------------------ internals */

  /** `surau-in` for the phone's own picture, else the path the Box pulls a saved source to. */
  private slotPathOf(ref: PictureRef): string {
    return ref === 'phone' ? PHONE_PICTURE_PATH : PIP_PATHS.small;
  }

  /** Gets a picture ready for the small slot: a saved source is pulled to `surau-cam2`; the phone's own is already on its input path (and `surau-cam2` is let go). */
  private async fill(ref: PictureRef): Promise<void> {
    if (ref !== 'phone') return this.pullSmall(ref);
    if (this.cam2 !== null) await this.releaseCam2();
    this.gen++;
  }

  private async pullSmall(ref: PictureRef): Promise<void> {
    const lookup = this.o.lookup();
    if (lookup === null) throw new PipRefusal('source_not_found');
    if (lookup.camera(ref) === null) throw new PipRefusal('source_not_found');
    if (!lookup.offered(ref)) throw new PipRefusal('camera_off');
    const pull = lookup.pull(ref, 'tcp');
    if (pull === null) throw new PipRefusal('source_not_found');
    const api = this.o.api();
    if (api === null) throw new PipRefusal('mediamtx_down');
    this.o.secrets?.(pull.secrets);
    try {
      await api.pathsPatch(PIP_PATHS.small, pull.patch);
    } catch {
      throw new PipRefusal('mediamtx_down');
    }
    this.cam2 = ref;
    this.gen++;
  }

  /** MediaMTX forgot its paths (it was started again): `surau-cam2` is pointed at its source again. Never throws. */
  async repull(): Promise<void> {
    if (!this.on || this.cam2 === null) return;
    await this.pullSmall(this.cam2).catch(() => undefined);
  }

  /**
   * The main picture becomes `ref` while two pictures run. After a swap the main picture is on `surau-cam2`: it is pointed at
   * the new source here and true is answered. Not swapped: false, the caller points `surau-cam` (and then `noteMain`).
   */
  async changeMain(ref: PictureRef): Promise<boolean> {
    if (!this.on) return false;
    if (ref === this.smallRef) throw new PipRefusal('picture_same');
    if (!this.swapped) return false;
    // the large slot is the phone's own picture (on `surau-in`, not on `surau-cam2`): it cannot be pointed at a saved source
    if (this.main === 'phone' || ref === 'phone') throw new PipRefusal('pip_unavailable');
    await this.pullSmall(ref);
    this.main = ref;
    return true;
  }

  noteMain(ref: PictureRef): void {
    if (!this.on) return;
    const changed = this.main !== ref;
    this.main = ref;
    // the crop was made for the size of the first camera: a chain that crops reads the size of the new one
    if (changed) this.o.compositor.reframe?.();
  }

  /** Whether this is the small picture that `surau-cam2` holds (a source that may not be deleted meanwhile). */
  holds(ref: PictureRef): boolean {
    return this.on && (ref === this.main || ref === this.smallRef);
  }

  /** `surau-cam2` lets go of its source (the small picture was taken away). */
  private async releaseCam2(): Promise<void> {
    this.cam2 = null;
    try {
      await this.o.api()?.pathsPatch(PIP_PATHS.small, { source: 'publisher' });
    } catch {
      /* the next live starts it afresh */
    }
  }

  /** Main and small change places: state only, the TV exchanges its two boxes at once (no process, no wait). */
  private doSwap(): void {
    if (this.smallRef === null) throw new PipRefusal('bad_request');
    const m = this.main;
    this.main = this.smallRef;
    this.smallRef = m;
    this.swapped = !this.swapped;
  }
}

/**
 * The answer of the trial of the chain, kept per ffmpeg path. A definite answer stays (`ok`, or `android`); one that said
 * `encoder` is tried again soon (the short `steps`, 30 s, 60 s, 2 min: the first trial can run while the box is still busy
 * starting), then every `retryMs`. The trial runs the real chain for seconds, so it starts only when `canRun` says
 * no live is open, and never twice at once.
 */
export class PipCapabilityCache {
  private path: string | null = null;
  private known: PipCapability | null = null;
  private pending: Promise<void> | null = null;
  private retryAt = 0;
  private fails = 0;

  private ac: AbortController | null = null;

  private readonly probe: (ffmpegPath: string, signal?: AbortSignal) => Promise<PipCapability>;
  private readonly now: () => number;
  private readonly retryMs: number;
  private readonly steps: readonly number[];

  constructor(probe: (ffmpegPath: string, signal?: AbortSignal) => Promise<PipCapability>, now: () => number, retryMs: number = 10 * 60_000, steps: readonly number[] = [30_000, 60_000, 120_000]) {
    this.probe = probe;
    this.now = now;
    this.retryMs = retryMs;
    this.steps = steps;
  }

  /** The answer known now (null while there is none); a trial still needed is started in the background. */
  peek(ffmpegPath: string, canRun: () => boolean): PipCapability | null {
    if (this.path !== ffmpegPath) {
      this.path = ffmpegPath;
      this.known = null;
      this.retryAt = 0;
      this.fails = 0;
    }
    const k = this.known;
    const again = k !== null && !k.ok && k.reason === 'encoder' && this.now() >= this.retryAt;
    if ((k === null || again) && this.pending === null && canRun()) {
      const path = ffmpegPath;
      const ac = new AbortController();
      this.ac = ac;
      this.pending = Promise.resolve()
        .then(() => (ac.signal.aborted ? ({ ok: false, reason: 'encoder' } as PipCapability) : this.probe(path, ac.signal)))
        .catch((): PipCapability => ({ ok: false, reason: 'encoder' }))
        .then((r) => {
          // a trial that was stopped for a live says nothing: it is run again when no live is there
          if (this.path === path && !ac.signal.aborted) {
            this.known = r;
            this.fails = !r.ok && r.reason === 'encoder' ? this.fails + 1 : 0;
            const step = this.steps[this.fails - 1];
            this.retryAt = this.now() + (step === undefined ? this.retryMs : Math.min(step, this.retryMs));
          }
          if (this.ac === ac) this.ac = null;
          this.pending = null;
        });
    }
    return this.known;
  }

  /** A live is starting: a trial that runs stops now (its answer is dropped) and the chain it started is ended. Resolves when it has ended. */
  abort(): Promise<void> {
    this.ac?.abort();
    return this.pending ?? Promise.resolve();
  }
}
