import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CORNERS, cornerRect } from '../src/live/pipFrame.ts';
import { ytAlone, ytLayout } from '../src/live/ytLayout.ts';
import type { Rect, YtLayout, YtWant } from '../src/live/ytLayout.ts';

const want = (o: Partial<YtWant> = {}): YtWant => ({ layout: 'side', corner: 'tr', bare: false, mainKind: 'camera', smallKind: 'camera', ...o });

const KINDS = ['camera', 'screen'] as const;
const every = (): YtWant[] =>
  (['side', 'corner'] as const).flatMap((layout) =>
    CORNERS.flatMap((corner) =>
      [false, true].flatMap((bare) =>
        KINDS.flatMap((mainKind) => KINDS.map((smallKind) => ({ layout, corner, bare, mainKind, smallKind }))),
      ),
    ),
  );

const rects = (l: YtLayout): Rect[] => [l.large, l.small, ...(l.column ? [l.column] : [])];
const overlap = (a: Rect, b: Rect): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe('side by side', () => {
  it.each(['tr', 'br'] as const)('corner %s: the small picture and the column stand on the right', (corner) => {
    expect(ytLayout(want({ corner }))).toEqual({
      large: { x: 0, y: 0, w: 960, h: 720 },
      largeFit: 'cover',
      small: { x: 960, y: 0, w: 320, h: 180 },
      smallFit: 'cover',
      column: { x: 960, y: 180, w: 320, h: 540 },
    });
  });

  it.each(['tl', 'bl'] as const)('corner %s: the small picture and the column stand on the left', (corner) => {
    const l = ytLayout(want({ corner }));
    expect(l.large).toEqual({ x: 320, y: 0, w: 960, h: 720 });
    expect(l.small).toEqual({ x: 0, y: 0, w: 320, h: 180 });
    expect(l.column).toEqual({ x: 0, y: 180, w: 320, h: 540 });
  });

  it('stretches a large screen and shows a small screen whole', () => {
    expect(ytLayout(want({ mainKind: 'screen' })).largeFit).toBe('fill');
    expect(ytLayout(want({ smallKind: 'screen' })).smallFit).toBe('contain');
  });

  it('information off: a small camera takes the whole side', () => {
    const l = ytLayout(want({ bare: true }));
    expect(l.small).toEqual({ x: 960, y: 0, w: 320, h: 720 });
    expect(l.smallFit).toBe('cover');
    expect(l.column).toBeNull();
    expect(ytLayout(want({ bare: true, corner: 'bl' })).small).toEqual({ x: 0, y: 0, w: 320, h: 720 });
  });

  it('information off: a small screen stays whole at the top', () => {
    const l = ytLayout(want({ bare: true, smallKind: 'screen' }));
    expect(l.small).toEqual({ x: 960, y: 0, w: 320, h: 180 });
    expect(l.smallFit).toBe('contain');
    expect(l.column).toBeNull();
  });
});

describe('corner', () => {
  it.each(CORNERS)('%s: the large picture is the whole frame, the small one where the TV puts it', (corner) => {
    expect(ytLayout(want({ layout: 'corner', corner }))).toEqual({
      large: { x: 0, y: 0, w: 1280, h: 720 },
      largeFit: 'cover',
      small: cornerRect(corner, 1280, 720),
      smallFit: 'contain',
      column: null,
    });
  });

  it('shows a screen whole, large or small', () => {
    const l = ytLayout(want({ layout: 'corner', mainKind: 'screen', smallKind: 'screen' }));
    expect(l.largeFit).toBe('contain');
    expect(l.smallFit).toBe('contain');
  });
});

describe('one picture', () => {
  it('fills the frame: a camera is cut, a screen is whole', () => {
    expect(ytAlone('camera')).toEqual({ rect: { x: 0, y: 0, w: 1280, h: 720 }, fit: 'cover' });
    expect(ytAlone('screen')).toEqual({ rect: { x: 0, y: 0, w: 1280, h: 720 }, fit: 'contain' });
  });
});

describe('every layout', () => {
  it('has even numbers only and stays inside the frame', () => {
    for (const w of every()) {
      for (const r of rects(ytLayout(w))) {
        for (const v of [r.x, r.y, r.w, r.h]) expect(v % 2).toBe(0);
        expect(r.x + r.w).toBeLessThanOrEqual(1280);
        expect(r.y + r.h).toBeLessThanOrEqual(720);
      }
    }
  });

  it('has no overlap in a side layout', () => {
    for (const w of every().filter((v) => v.layout === 'side')) {
      const all = rects(ytLayout(w));
      all.forEach((a, i) => all.slice(i + 1).forEach((b) => expect(overlap(a, b)).toBe(false)));
    }
  });
});

describe('the TV rules these numbers copy (live.css)', () => {
  const css = readFileSync(new URL('../../kiosk-display/src/live/live.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const rule = (selector: string): string => {
    const found = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].find((m) => m[1]!.trim() === selector);
    expect(found, selector).toBeDefined();
    return found![2]!;
  };

  it('keeps the large side at 75%', () => {
    expect(rule(".live.live--clear[data-side] video[data-role='large']")).toMatch(/width: 75%; height: 100%/);
  });

  it('keeps the small picture at a quarter by a quarter', () => {
    expect(rule(".live.live--clear[data-side] video[data-role='small']")).toMatch(/width: 25%; height: 25%/);
  });

  it('keeps the column under the small picture', () => {
    const column = rule('.stage[data-live-side][data-kind][data-live-layout] .screen--live.live--side .live-screen__column');
    expect(column).toMatch(/top: 25%/);
    expect(column).toMatch(/width: 25%/);
  });
});
