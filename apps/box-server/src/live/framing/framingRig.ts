import { FrameReader } from '../pipFrame.ts';
import { CropCommandWriter, fullRect } from './cropFeeder.ts';
import type { CommandSink } from './cropFeeder.ts';
import { DETECT_SIZE, frameBytes } from './detectorProtocol.ts';
import { FramingController } from './framingController.ts';
import type { CropRect, FramingMode, PersonBox, PictureSize } from './framingTypes.ts';

/**
 * What the frame clock needs for the crop of the main picture, in one place: the controller (which window), the writer of
 * crop commands for the feeder that is the main picture now, and the way to the person detector. The clock calls
 * `attach` / `detach` as its main feeder changes, `onDetectFrames` with what the feeder sends for the detector, and `tick`
 * every output frame. A detector that fails, or a main picture that is not a camera, never fails the chain: the window
 * goes to the whole picture.
 */

/** The part of the detector link the rig uses. */
export interface DetectorLink {
  sendFrame(frame: Buffer): boolean;
  stop(): void;
}

export interface FramingRigOptions {
  src: PictureSize;
  link: DetectorLink;
  now: () => number;
  controller?: FramingController;
  /** The detector has been given up on for this live (its restart budget is spent). */
  emit?: (ev: string, extra?: Record<string, unknown>) => void;
}

export interface FramingStatus {
  mode: FramingMode;
  zoom: number;
  fill: number | null;
  underfilled: boolean;
  /** Checks answered by the detector in this live. */
  checks: number;
  detector: 'up' | 'lost' | 'gone';
  crop: boolean;
}

export class FramingRig {
  readonly src: PictureSize;
  private readonly o: FramingRigOptions;
  private readonly controller: FramingController;
  private readonly reader = new FrameReader(frameBytes(DETECT_SIZE.w, DETECT_SIZE.h), 2);
  private writer: CropCommandWriter | null = null;
  private sink: CommandSink | null = null;
  private last: CropRect;
  private checks = 0;
  private detector: 'up' | 'lost' | 'gone' = 'up';
  private cropping = false;
  private lastStatus: FramingStatus;

  constructor(o: FramingRigOptions) {
    this.o = o;
    this.src = o.src;
    this.controller = o.controller ?? new FramingController({ srcW: o.src.w, srcH: o.src.h });
    this.last = fullRect(o.src);
    this.lastStatus = { mode: 'wide', zoom: 1, fill: null, underfilled: false, checks: 0, detector: 'up', crop: false };
  }

  /** The window a feeder started now should start with: where the window is. */
  startRect(): CropRect {
    return { ...this.last };
  }

  /**
   * `sink` is the standard input of the feeder that is the main picture now, which was started with the window `started`.
   * The same sink again changes nothing; another one (a feeder started again, a swap) takes over.
   */
  attach(sink: CommandSink, started: CropRect): void {
    if (this.sink === sink) return;
    this.sink = sink;
    this.writer = new CropCommandWriter(sink, this.src);
    this.writer.reset(started);
    this.cropping = true;
  }

  /** The main picture is not cropped now (no feeder, or not a camera): the detector gets no pictures. */
  detach(): void {
    this.sink = null;
    this.writer = null;
    this.cropping = false;
  }

  /** The bytes the main feeder sends for the detector (416 by 234, BGR). */
  onDetectFrames(chunk: Buffer): void {
    if (!this.cropping || this.detector !== 'up') return;
    this.reader.push(chunk, (f) => {
      this.o.link.sendFrame(f);
    });
  }

  /** One answer of the detector. */
  onPeople(people: readonly PersonBox[]): void {
    this.checks++;
    this.detector = 'up';
    this.controller.observe(this.o.now(), people);
  }

  /** The link to the detector ended: the window holds, then eases out. */
  onLost(): void {
    if (this.detector === 'up') this.detector = 'lost';
    this.controller.detectorLost(this.o.now());
  }

  /** The restart budget is spent: the rest of the live stays on the whole picture. */
  onGiveUp(): void {
    this.detector = 'gone';
    this.controller.detectorLost(this.o.now());
    this.o.emit?.('framing_detector_gone');
  }

  /** The detector is back (a new link is ready). */
  onBack(): void {
    if (this.detector === 'lost') this.detector = 'up';
  }

  /** One output frame: the window for now goes to the feeder as the numbers that changed. Never throws. */
  tick(): void {
    const t = this.o.now();
    const f = this.controller.crop(t);
    this.lastStatus = { mode: f.mode, zoom: f.zoom, fill: f.fill, underfilled: f.underfilled, checks: this.checks, detector: this.detector, crop: this.cropping };
    this.last = f.rect;
    if (this.writer === null) return;
    try {
      this.writer.set(f.rect);
    } catch {
      // a window that is not valid is never sent: the feeder keeps the one it has
      this.o.emit?.('framing_bad_window');
    }
  }

  status(): FramingStatus {
    return { ...this.lastStatus };
  }

  stop(): void {
    this.detach();
    this.o.link.stop();
  }
}
