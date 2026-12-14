import { describe, expect, it } from 'vitest';
import { LIVE_NEXT_KEYS, parseNextLivePatch } from '../src/index.ts';

describe('next live: the small picture and its corner', () => {
  it('lists small and corner among the keys', () => {
    expect(LIVE_NEXT_KEYS).toContain('small');
    expect(LIVE_NEXT_KEYS).toContain('corner');
  });

  it('accepts a small picture (phone or a saved source id), null, and the four corners', () => {
    expect(parseNextLivePatch({ small: 'phone' })).toEqual({ small: 'phone' });
    expect(parseNextLivePatch({ small: 'sabcd1234', corner: 'tl' })).toEqual({ small: 'sabcd1234', corner: 'tl' });
    expect(parseNextLivePatch({ small: null })).toEqual({ small: null });
    for (const c of ['tl', 'tr', 'bl', 'br']) expect(parseNextLivePatch({ corner: c })).toEqual({ corner: c });
  });

  it('refuses a wrong shape the way the start body does', () => {
    expect(parseNextLivePatch({ small: 'not a ref' })).toBeNull();
    expect(parseNextLivePatch({ small: 5 })).toBeNull();
    expect(parseNextLivePatch({ corner: 'middle' })).toBeNull();
    expect(parseNextLivePatch({ corner: null })).toBeNull();
    expect(parseNextLivePatch({ small: 'phone', extra: 1 })).toBeNull();
  });
});
