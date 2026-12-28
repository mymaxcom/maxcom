import { CAPABILITY_LIMITS } from '@surau/core';
import { YT_PIP_PATH } from './pipCompositor.ts';
import type { PipCompositor, YtShown } from './pipCompositor.ts';
import type { X264Preset } from './pipPump.ts';
import { PIP_OUT } from './pipSession.ts';

/**
 * The two pictures on YouTube (2026.12.2). The TVs put the two pictures together themselves, so YouTube has the main picture
 * alone. With the admin's switch on, a second chain (the frame clock and compositor of `pipCompositor.ts`, with the sound of
 * the live) makes the two in one, laid out as on the TVs, and ONLY the YouTube relay reads it. This file decides, once per
 * monitor round, whether that chain runs and whether the relay reads it. Nothing here touches the path a TV reads.
 */

/** Main frames that wait for the encoder: one second of picture is behind. */
const MAX_OWED = 25;
/** A chain that has not delivered for this long while the main picture is there is given up. */
const NOT_READY_MS = 30_000;
/** Drops of the chain (with the main picture there) in this long before it is given up. */
const MAX_LOSSES = 3;
const LOSS_WINDOW_MS = 600_000;
/** After the main picture itself started again (another sound source, a camera back), the chain may need this long to follow. */
const MAIN_RESTART_MS = 10_000;
/**
 * The relay starts again when it changes to the finished picture (2 to 6 s on a real Box), and that start loads it. The chain's
 * speed is measured over 6 s, so for 10 s after the change a slow reading may be of that restart: it is not counted as
 * behind. A Box that is really too slow is given up 5 s after that. The loop and processor guards count as always.
 */
const SWITCH_SETTLE_MS = 10_000;
/**
 * A layout change that needs a new main feeder (a laptop or phone as the main picture) starts the encoder again: the finished
 * picture is away for a moment and the relay reads it again by itself. For this long that is no loss and nothing is behind.
 */
const NEW_MAIN_MS = 15_000;
/** The processor signal looks back over this long, so it says nothing of the chain before that. */
const CPU_SPAN_MS = 28_000;

export type YoutubePipEnd = 'behind' | 'box_slow' | 'cpu' | 'lost' | 'not_ready' | 'failed';
export type YoutubeChain = Pick<PipCompositor, 'start' | 'setView' | 'setColumn' | 'status' | 'stop'>;

export interface YoutubePipFacts {
  nowMs: number;
  /** What YouTube should show beside the main picture; null: the main picture alone. */
  want: YtShown | null;
  /** The path the relay reads without this chain, and what the media server says of it. */
  mainPath: string;
  mainReady: boolean;
  mainBytes: number;
  smallReady: boolean;
  /** The finished picture is there. */
  outReady: boolean;
  /** The relay reads the finished picture now. */
  onAir: boolean;
  relayRunning: boolean;
  /** Event-loop delay of the Box (p90 of the last second), and a processor busy for the whole window. */
  loopMs: number | null;
  cpuBusy: boolean;
  /** The relay encodes the picture again ("Kod semula") and runs slower than the clock. */
  relaySlow: boolean;
  /** The relay's recent speed, for the log of a give up. */
  relaySpeed: number | null;
}

/** What `behind` was made of when the chain was given up: numbers only, for the log. */
export interface YoutubePipDetail {
  cause: string;
  owed: number | null;
  chainSpeed: number | null;
  relaySpeed: number | null;
}

export interface YoutubePipOptions {
  make: () => YoutubeChain;
  /** How fast x264 must be on this Box; asked at each start of the chain. */
  preset: () => X264Preset;
  /** true: the relay reads the finished picture; false: the main picture again. */
  setRelay: (both: boolean) => void;
  onGiveUp: (why: YoutubePipEnd, detail?: YoutubePipDetail) => void;
}

/** One per live. After it gave up it does nothing more: the live keeps the main picture on YouTube. */
export class YoutubePip {
  private readonly o: YoutubePipOptions;
  private chain: YoutubeChain | null = null;
  /** What the chain was last told, as text, and the picture of the column. */
  private told = '';
  private column: string | null = null;
  private newMains = 0;
  private newMainMs: number | null = null;
  private startedMs = 0;
  private waitingSinceMs: number | null = null;
  private troubleSinceMs: number | null = null;
  private switchedMs: number | null = null;
  private losses: number[] = [];
  private lastMainBytes: number | null = null;
  private mainBrokeMs: number | null = null;
  private stopping: Promise<void> | null = null;
  private over = false;

  constructor(o: YoutubePipOptions) {
    this.o = o;
  }

  running(): boolean {
    return this.chain !== null;
  }

  /** The picture of the column is ready: for the chain that runs and for one that starts later. */
  setColumn(file: string): void {
    this.column = file;
    this.chain?.setColumn(file);
  }

  step(f: YoutubePipFacts): void {
    const moving = this.lastMainBytes === null || f.mainBytes > this.lastMainBytes;
    // a count that went back is a main picture that started again: what the chain loses with it is no fault of the chain
    if (!f.mainReady || (this.lastMainBytes !== null && f.mainBytes < this.lastMainBytes)) this.mainBrokeMs = f.nowMs;
    this.lastMainBytes = f.mainBytes;
    if (this.over) return;
    if (f.want === null) return this.leave(f.onAir);
    if (this.chain === null) {
      if (this.stopping === null && f.relayRunning && f.mainReady && f.smallReady) this.begin(f, f.want);
      return;
    }
    this.follow(this.chain, f.want);
    const st = this.chain.status();
    if (st.state === 'failed') return this.giveUp('failed', f.onAir);
    if ((st.newMains ?? 0) !== this.newMains) {
      this.newMains = st.newMains ?? 0;
      this.newMainMs = f.nowMs;
    }
    const newMain = this.newMainMs !== null && f.nowMs - this.newMainMs < NEW_MAIN_MS;
    if (!f.outReady) {
      this.troubleSinceMs = null;
      // the relay stays where it is: sent to the main picture and back it would start twice instead of once
      if (newMain) return;
      if (f.onAir) {
        this.o.setRelay(false);
        const mainBroke = this.mainBrokeMs !== null && f.nowMs - this.mainBrokeMs <= MAIN_RESTART_MS;
        if (!mainBroke) this.losses = [...this.losses.filter((t) => f.nowMs - t <= LOSS_WINDOW_MS), f.nowMs];
        if (this.losses.length >= MAX_LOSSES) return this.giveUp('lost', false);
      }
      if (!f.mainReady) this.waitingSinceMs = null;
      else {
        this.waitingSinceMs ??= f.nowMs;
        if (f.nowMs - this.waitingSinceMs >= NOT_READY_MS) this.giveUp('not_ready', false);
      }
      return;
    }
    this.waitingSinceMs = null;
    if (!f.onAir) {
      this.o.setRelay(true);
      this.switchedMs = f.nowMs;
    }
    if (f.cpuBusy && f.nowMs - this.startedMs >= CPU_SPAN_MS) return this.giveUp('cpu', true);
    const causes = [
      f.relaySlow ? 'relay_slow' : null,
      (st.owed ?? 0) > MAX_OWED ? 'owed' : null,
      moving && typeof st.speed === 'number' && st.speed < CAPABILITY_LIMITS.guardMinSpeed ? 'chain_speed' : null,
    ].filter((c) => c !== null);
    const settling = newMain || (this.switchedMs !== null && f.nowMs - this.switchedMs < SWITCH_SETTLE_MS);
    const behind = !settling && causes.length > 0;
    const slow = f.loopMs !== null && f.loopMs >= CAPABILITY_LIMITS.maxLoopDelayP99Ms;
    if (!behind && !slow) {
      this.troubleSinceMs = null;
      return;
    }
    this.troubleSinceMs ??= f.nowMs;
    if (f.nowMs - this.troubleSinceMs >= CAPABILITY_LIMITS.guardSustainMs) {
      const detail = { cause: causes.join('+'), owed: st.owed ?? null, chainSpeed: st.speed ?? null, relaySpeed: f.relaySpeed };
      this.giveUp(behind ? 'behind' : 'box_slow', true, behind ? detail : undefined);
    }
  }

  /** The live ends: the chain stops, nothing is said. */
  async end(): Promise<void> {
    this.over = true;
    this.stop();
    await this.stopping;
  }

  private begin(f: YoutubePipFacts, w: YtShown): void {
    const chain = this.o.make();
    this.chain = chain;
    this.told = JSON.stringify(w);
    this.newMains = 0;
    this.newMainMs = null;
    this.startedMs = f.nowMs;
    this.waitingSinceMs = f.nowMs;
    this.troubleSinceMs = null;
    chain.start({ mainPath: f.mainPath, smallPath: w.smallPath, corner: w.view.corner, out: { ...PIP_OUT }, outPath: YT_PIP_PATH, yt: { shown: w, preset: this.o.preset() } });
    if (this.column !== null) chain.setColumn(this.column);
  }

  /** What the TV shows changed: a command to the running chain, never a new start. */
  private follow(chain: YoutubeChain, w: YtShown): void {
    const now = JSON.stringify(w);
    if (now === this.told) return;
    this.told = now;
    chain.setView(w);
  }

  /** The relay first, then the chain: YouTube never reads a picture that is being taken away. */
  private leave(onAir: boolean): void {
    if (onAir) this.o.setRelay(false);
    this.stop();
  }

  private giveUp(why: YoutubePipEnd, onAir: boolean, detail?: YoutubePipDetail): void {
    this.over = true;
    this.leave(onAir);
    this.o.onGiveUp(why, detail);
  }

  private stop(): void {
    const chain = this.chain;
    if (chain === null) return;
    this.chain = null;
    const job = chain.stop().catch(() => undefined).then(() => {
      if (this.stopping === job) this.stopping = null;
    });
    this.stopping = job;
  }
}
