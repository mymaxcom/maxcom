import { describe, expect, it } from 'vitest';
import { LIVE_NEXT_KEYS, SMALL_LAYOUTS, SMALL_LAYOUT_DEFAULT, parseLivePictureRequest, parseNextLivePatch } from '../src/index.ts';

describe('side by side: the layout field beside the corner', () => {
  it('is corner or side, default corner', () => {
    expect(SMALL_LAYOUTS).toEqual(['corner', 'side']);
    expect(SMALL_LAYOUT_DEFAULT).toBe('corner');
    expect(LIVE_NEXT_KEYS).toContain('layout');
  });

  it('the next-live body takes it alone or with the corner and refuses anything else', () => {
    expect(parseNextLivePatch({ layout: 'side' })).toEqual({ layout: 'side' });
    expect(parseNextLivePatch({ layout: 'corner', corner: 'tl' })).toEqual({ layout: 'corner', corner: 'tl' });
    // an older app sends no layout: nothing is added
    expect(parseNextLivePatch({ corner: 'br' })).toEqual({ corner: 'br' });
    for (const bad of ['wide', '', null, 1]) expect(parseNextLivePatch({ layout: bad })).toBeNull();
    // no new corner value
    expect(parseNextLivePatch({ corner: 'side' })).toBeNull();
  });

  it('the running-live body takes it', () => {
    expect(parseLivePictureRequest({ layout: 'side' })).toEqual({ layout: 'side' });
    expect(parseLivePictureRequest({ layout: 'corner', corner: 'bl' })).toEqual({ layout: 'corner', corner: 'bl' });
    expect(parseLivePictureRequest({ corner: 'bl' })).toEqual({ corner: 'bl' });
    expect(parseLivePictureRequest({ layout: 'left' })).toBeNull();
    expect(parseLivePictureRequest({ corner: 'side' })).toBeNull();
  });
});
