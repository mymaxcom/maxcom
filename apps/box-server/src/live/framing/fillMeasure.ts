import type { CropRect, PersonBox, PictureSize } from './framingTypes.ts';

/**
 * How "more than 75%" is measured (design-preacher-framing.md): the fill is the height of the preacher's person box
 * inside the finished picture divided by the height of the finished picture; parts of the box cut off by the picture edge
 * do not count. A kuliah passes when the fill is above 0.75 in at least 90% of the seconds he is seen and his head is cut
 * by the top edge in under 1% of those seconds. Used by the tests and, later, by the evaluator over recorded kuliah.
 */

export const FILL_PASS = 0.75;
export const SHARE_PASS = 0.9;
export const HEAD_CUT_LIMIT = 0.01;

/** The part of his height (0 to 1) that is inside the window, over the window height. `box` is 0 to 1 of the camera picture. */
export function boxFill(box: PersonBox, rect: CropRect, src: PictureSize): number {
  const top = box.y * src.h;
  const bottom = (box.y + box.h) * src.h;
  const left = box.x * src.w;
  const right = (box.x + box.w) * src.w;
  // outside across: he is not in the picture at all
  if (right <= rect.x || left >= rect.x + rect.w) return 0;
  const visible = Math.min(bottom, rect.y + rect.h) - Math.max(top, rect.y);
  return visible <= 0 ? 0 : visible / rect.h;
}

/**
 * The top edge of the window is below the top of his head. The camera's own top edge is not the window's doing: a box
 * that already starts at the top of the camera picture is not counted as cut.
 */
export function headIsCut(box: PersonBox, rect: CropRect, src: PictureSize): boolean {
  const top = box.y * src.h;
  if (top <= 1) return false;
  return top - rect.y < -1;
}

export interface FillResult {
  seconds: number;
  /** The share of seconds with the fill above 0.75. */
  aboveShare: number;
  headCutShare: number;
  pass: boolean;
}

/** One entry a second in which the preacher is seen. */
export class FillTally {
  private seconds = 0;
  private above = 0;
  private cut = 0;

  addSecond(fill: number, headCut: boolean): void {
    this.seconds++;
    if (fill > FILL_PASS) this.above++;
    if (headCut) this.cut++;
  }

  result(): FillResult {
    const n = this.seconds;
    const aboveShare = n === 0 ? 0 : this.above / n;
    const headCutShare = n === 0 ? 0 : this.cut / n;
    return { seconds: n, aboveShare, headCutShare, pass: n > 0 && aboveShare >= SHARE_PASS && headCutShare < HEAD_CUT_LIMIT };
  }
}
