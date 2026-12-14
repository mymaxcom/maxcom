/**
 * Shared shapes of the automatic framing of the preacher (design-preacher-framing.md). Pure types: no process, no timer.
 */

/** A person box as the detector gives it: 0 to 1 of the camera picture (x, y the top left corner; w, h the size). */
export interface PersonBox {
  x: number;
  y: number;
  w: number;
  h: number;
  /** How sure the detector is, 0 to 1. */
  score: number;
}

/** The crop window in pixels of the camera picture. All four numbers are whole, and x, y, w, h are even. */
export interface CropRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PictureSize {
  w: number;
  h: number;
}

/**
 * wide        the whole camera picture
 * easingIn    moving from the whole picture (or from where it was) to the preacher, 3 s
 * tracking    following him
 * holding     he is not seen now (or the detector is silent): the window stays where it is
 * easingOut   moving back to the whole picture, 4 s
 */
export type FramingMode = 'wide' | 'easingIn' | 'tracking' | 'holding' | 'easingOut';

export interface FramingFrame {
  rect: CropRect;
  mode: FramingMode;
  /** Zoom of the window: 1 is the whole picture. */
  zoom: number;
  /** His height in the window (0 to 1) from the last smoothed box; null when nobody is chosen. */
  fill: number | null;
  /** Even the largest zoom cannot give 0.75: the Box status says so. */
  underfilled: boolean;
}
