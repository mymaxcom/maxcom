import type { PipCorner } from '@surau/core';
import { cornerRect } from './pipFrame.ts';

/**
 * What goes where in the 1280x720 picture for YouTube, the same as the TV page shows it (the side and corner rules of
 * the kiosk's live.css; a test keeps the side numbers equal). Nothing here starts a process, and no value is taken from
 * the core package (see the head of pipFrame.ts).
 */

export type Rect = { x: number; y: number; w: number; h: number };
export type Fit = 'cover' | 'contain' | 'fill';
export type PicKind = 'camera' | 'screen';

/** `mainKind` is the kind of the picture shown large now, `smallKind` of the one shown small. */
export interface YtWant {
  layout: 'side' | 'corner';
  corner: PipCorner;
  bare: boolean;
  mainKind: PicKind;
  smallKind: PicKind;
}

export interface YtLayout {
  large: Rect;
  largeFit: Fit;
  small: Rect;
  smallFit: Fit;
  column: Rect | null;
}

const W = 1280;
const H = 720;
/** Side by side: the large side is three quarters wide, the small picture a quarter by a quarter. */
const LARGE_W = W * 0.75;
const SIDE_W = W - LARGE_W;
const SMALL_H = H * 0.25;

const full = (): Rect => ({ x: 0, y: 0, w: W, h: H });
/** A picture that fills the whole frame: a camera may be cut (an upright one is made whole by the feeder), a screen keeps all its text. */
const wholeFit = (kind: PicKind): Fit => (kind === 'screen' ? 'contain' : 'cover');

/** Both pictures there. An upright camera shown small is made whole by the feeder, which knows its shape. */
export function ytLayout(w: YtWant): YtLayout {
  if (w.layout === 'corner') {
    return { large: full(), largeFit: wholeFit(w.mainKind), small: cornerRect(w.corner, W, H), smallFit: 'contain', column: null };
  }
  const left = w.corner === 'tl' || w.corner === 'bl';
  const x = left ? 0 : LARGE_W;
  const screen = w.smallKind === 'screen';
  return {
    large: { x: left ? SIDE_W : 0, y: 0, w: LARGE_W, h: H },
    largeFit: w.mainKind === 'screen' ? 'fill' : 'cover',
    small: { x, y: 0, w: SIDE_W, h: w.bare && !screen ? H : SMALL_H },
    smallFit: screen ? 'contain' : 'cover',
    column: w.bare ? null : { x, y: SMALL_H, w: SIDE_W, h: H - SMALL_H },
  };
}

/** One picture there: the whole frame. */
export function ytAlone(kind: PicKind): { rect: Rect; fit: Fit } {
  return { rect: full(), fit: wholeFit(kind) };
}
