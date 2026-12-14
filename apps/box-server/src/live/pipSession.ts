import { PIP_CORNER_DEFAULT } from '@surau/core';
import type { LivePictureRequest, LivePictureStatus, PictureRef, PipCorner } from '@surau/core';
import { PIP_PATHS } from './pipCompositor.ts';
import type { PipLayout, PipStatus } from './pipCompositor.ts';
import type { PipCapability } from './pipProbe.ts';
import type { SourceLookup } from './sourceSelect.ts';

/**
 * The session's side of two pictures: which picture is in the small slot, where, shown or hidden, and the swap. The frame
 * clock itself is `pipCompositor.ts`; the sessions keep the join and the sound as they are and read the finished picture
 * from `surau-pip` while this is on. Corner, hide, show and swap are commands: none of them touches the join.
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
/** How long a swap is waited for before the answer goes out (the app's busy state ends at 4 s). */
export const SWAP_WAIT_MS = 4000;
const SWAP_POLL_MS = 50;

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
  /** The media paths the two slots read now (a swap exchanges them); the small one is `surau-in` while the phone is the small picture. */
  private mainPath: string | null = null;
  private smallPath: string | null = null;
  private hidden = false;
  private corner: PipCorner = PIP_CORNER_DEFAULT;
  /** A swap asked for and not yet seen in the status: the `swapMs` it started from. */
  private swapWait: { from: number | null; at: number } | null = null;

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

  /** `surau-pip` while two-picture mode is on, else null. */
  picturePath(): string | null {
    return this.on ? PIP_PATHS.out : null;
  }

  extraDelayMs(): number {
    return this.on ? (this.o.extraDelayMs ?? PIP_EXTRA_DELAY_MS) : 0;
  }

  /** The path the small slot reads now (readiness of the small picture is asked of it); null while off or with no small picture. */
  smallSlotPath(): string | null {
    this.syncSwap();
    return this.on ? this.smallPath : null;
  }

  smallSourceId(): string | null {
    this.syncSwap();
    return this.on ? this.smallRef : null;
  }

  /** The picture that shows large now (after a swap it is the former small one); null while off. */
  mainRef(): PictureRef | null {
    this.syncSwap();
    return this.on ? this.main : null;
  }

  /** True when main and small have changed places (the camera's path then holds the small picture). */
  isSwapped(): boolean {
    this.syncSwap();
    return this.on && this.swapped;
  }

  /** The small picture is chosen and not hidden: two pictures are on air (a loss does not end this). */
  twoOnAir(): boolean {
    return this.on && this.smallRef !== null && !this.hidden;
  }

  smallLost(): boolean {
    return this.on && this.smallRef !== null && !this.hidden && this.o.compositor.status().smallLost;
  }

  compositorStatus(): PipStatus {
    return this.o.compositor.status();
  }

  /**
   * Pulls `small` to `surau-cam2` and starts the chain over `main`'s path (`surau-cam`). Throws `PipRefusal` before anything
   * is started when a refusal applies. The caller relaunches the join once (it now reads `picturePath()`).
   */
  async begin(main: { path: string; ref: PictureRef }, small: PictureRef | null, corner: PipCorner, framing?: { framingModel: string }): Promise<void> {
    if (this.on) throw new PipRefusal('bad_request');
    if (!this.canPip().ok) throw new PipRefusal('pip_unavailable');
    if (small !== null) {
      if (small === main.ref) throw new PipRefusal('picture_same');
      await this.fill(small);
    }
    this.main = main.ref;
    this.mainPath = main.path;
    this.smallPath = small === null ? null : this.slotPathOf(small);
    this.smallRef = small;
    this.corner = corner;
    this.hidden = false;
    this.swapped = false;
    this.swapWait = null;
    try {
      this.o.compositor.start({ mainPath: main.path, smallPath: this.smallPath, corner, out: { ...(this.o.out ?? PIP_OUT) }, ...(framing !== undefined ? { framingModel: framing.framingModel } : {}) });
    } catch {
      this.main = null;
      this.mainPath = null;
      this.smallPath = null;
      this.smallRef = null;
      throw new PipRefusal('pip_unavailable');
    }
    this.on = true;
  }

  /** The small picture, a swap, show or hide, or a corner. `small` while the chain runs is a command, never a relaunch. */
  async apply(req: LivePictureRequest, cur: { mainRef: PictureRef }): Promise<void> {
    if (!this.on) throw new PipRefusal('pip_unavailable');
    this.syncSwap();
    const main = this.main ?? cur.mainRef;
    if (req.small !== undefined) {
      if (req.small === null) {
        if (this.smallRef !== null) {
          // the small picture goes; the chain and the join stay to the end of the live
          if (this.swapped) await this.settleSwapAway();
          this.smallRef = null;
          this.smallPath = null;
          this.o.compositor.setSmall(null);
          await this.releaseCam2();
        }
      } else {
        if (req.small === main) throw new PipRefusal('picture_same');
        if (req.small !== this.smallRef) {
          if (this.swapped) await this.settleSwapAway();
          await this.fill(req.small);
          this.smallRef = req.small;
          this.smallPath = this.slotPathOf(req.small);
          this.o.compositor.setSmall(this.smallPath);
          // a small picture chosen again after "none" shows at once unless it was hidden on purpose
          if (this.hidden) this.o.compositor.hideSmall();
        }
      }
    }
    if (req.corner !== undefined) {
      this.corner = req.corner;
      this.o.compositor.setCorner(req.corner);
    }
    if (req.show !== undefined) {
      this.hidden = !req.show;
      if (req.show) this.o.compositor.showSmall();
      else this.o.compositor.hideSmall();
    }
    if (req.swap === true) await this.doSwap();
  }

  /** The chain is off and the join reads the camera's own path again. Safe to call twice. */
  async end(): Promise<void> {
    const wasOn = this.on;
    this.on = false;
    this.swapWait = null;
    this.smallRef = null;
    this.main = null;
    this.mainPath = null;
    this.smallPath = null;
    this.swapped = false;
    this.hidden = false;
    if (wasOn) await this.o.compositor.stop().catch(() => undefined);
  }

  /** The chain failed for good: the live goes on with one picture (the join goes back to the camera path). */
  stepDown(): void {
    this.on = false;
    this.swapWait = null;
    void this.o.compositor.stop().catch(() => undefined);
    // the small camera is not wanted any more: `surau-cam2` stops pulling it
    if (this.cam2 !== null) void this.releaseCam2();
  }

  /** What the status says of the small picture (the name of a ref comes from the caller). */
  status(smallName: (ref: PictureRef) => string): Pick<LivePictureStatus, 'small' | 'corner' | 'show'> {
    this.syncSwap();
    if (!this.on || this.smallRef === null) return { small: null, corner: this.corner, show: false };
    const lost = this.o.compositor.status().smallLost;
    return {
      small: { ref: this.smallRef, name: smallName(this.smallRef), state: this.hidden ? 'hidden' : lost ? 'lost' : 'received' },
      corner: this.corner,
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
    this.syncSwap();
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

  /** Main and small change places in the frame clock; answered once the status shows it, or after `SWAP_WAIT_MS`. */
  private async doSwap(): Promise<void> {
    if (this.smallRef === null) throw new PipRefusal('bad_request');
    // one swap at a time: a second tap while the first is still on its way changes nothing
    if (this.swapWait !== null) return;
    this.swapWait = { from: this.o.compositor.status().swapMs, at: this.o.now() };
    this.o.compositor.swap();
    const sleep = this.o.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
    const t0 = this.o.now();
    while (this.swapWait !== null && this.o.now() - t0 < SWAP_WAIT_MS) {
      await sleep(SWAP_POLL_MS);
      this.syncSwap();
    }
  }

  /**
   * The layout's own paths changed when the clock said `swapped` (its `swapMs` changes): the refs follow. Called on every
   * read, so a swap that landed after the wait is still seen. A swap that never lands is dropped after 8 s (the clock gives up).
   */
  private syncSwap(): void {
    const w = this.swapWait;
    if (w === null) return;
    const now = this.o.compositor.status().swapMs;
    if (now !== w.from && now !== null) {
      const m = this.main;
      this.main = this.smallRef;
      this.smallRef = m;
      const mp = this.mainPath;
      this.mainPath = this.smallPath;
      this.smallPath = mp;
      this.swapped = !this.swapped;
      this.swapWait = null;
    } else if (this.o.now() - w.at > 8000) {
      this.swapWait = null;
    }
  }

  /** Before the small picture is replaced or removed while swapped, put the layout back so the paths mean what they did. */
  private async settleSwapAway(): Promise<void> {
    await this.doSwap();
  }
}

/**
 * The answer of the trial of the chain, kept per ffmpeg path. A definite answer stays (`ok`, or `android`); one that said
 * `encoder` is tried again after `retryMs`. The trial runs the real chain for seconds, so it starts only when `canRun` says
 * no live is open, and never twice at once.
 */
export class PipCapabilityCache {
  private path: string | null = null;
  private known: PipCapability | null = null;
  private pending: Promise<void> | null = null;
  private retryAt = 0;

  private ac: AbortController | null = null;

  private readonly probe: (ffmpegPath: string, signal?: AbortSignal) => Promise<PipCapability>;
  private readonly now: () => number;
  private readonly retryMs: number;

  constructor(probe: (ffmpegPath: string, signal?: AbortSignal) => Promise<PipCapability>, now: () => number, retryMs: number = 10 * 60_000) {
    this.probe = probe;
    this.now = now;
    this.retryMs = retryMs;
  }

  /** The answer known now (null while there is none); a trial still needed is started in the background. */
  peek(ffmpegPath: string, canRun: () => boolean): PipCapability | null {
    if (this.path !== ffmpegPath) {
      this.path = ffmpegPath;
      this.known = null;
      this.retryAt = 0;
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
            this.retryAt = this.now() + this.retryMs;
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
