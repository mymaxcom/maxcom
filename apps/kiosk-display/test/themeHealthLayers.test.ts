import { afterEach, describe, expect, it } from 'vitest';
import { LAYER_MIN_OPACITY, backdropOf, layerAlpha } from '../src/themes/health.ts';

// A layer the page draws at no opacity (a theme's dim layer outside the dimmed screens) is not a backdrop; any other layer counts by its opacity.
describe('layerAlpha', () => {
  it('multiplies and clamps', () => {
    expect(layerAlpha(1, 0.5)).toBe(0.5);
    expect(layerAlpha(0.64, 0.5)).toBeCloseTo(0.32, 5);
    expect(layerAlpha(1, 0)).toBe(0);
    expect(layerAlpha(1, 3)).toBe(1);
    expect(layerAlpha(0.5, -1)).toBe(0);
    expect(layerAlpha(Number.NaN, 1)).toBe(0);
  });
  it('keeps a floor of two percent for a layer that is drawn at all', () => {
    expect(LAYER_MIN_OPACITY).toBe(0.02);
  });
});

describe('backdropOf', () => {
  // jsdom has no layout, so the stack under the text is its ancestors: the layers are the chain of parents.
  const original = document.elementsFromPoint;
  afterEach(() => { document.elementsFromPoint = original; });
  const setup = (dimStyle: string): HTMLElement => {
    document.body.innerHTML = `<div class="stage" style="background-color: rgb(244, 241, 232)"><div class="bg__dim" style="background-color: rgb(15, 23, 21); ${dimStyle}"><span id="t">10:15</span></div></div>`;
    const t = document.getElementById('t')!;
    document.elementsFromPoint = () => [t, t.parentElement!, t.parentElement!.parentElement!];
    return t;
  };
  it('reads the light ground over an opacity 0 dark layer', () => {
    const r = backdropOf(setup('opacity: 0'));
    expect(r.candidates).toEqual([[244, 241, 232, 1]]);
  });
  it('takes the dark layer when it is drawn (opacity 1)', () => {
    const r = backdropOf(setup('opacity: 1'));
    expect(r.candidates).toEqual([[15, 23, 21, 1]]);
  });
  it('mixes a half transparent layer in by its opacity', () => {
    const c = backdropOf(setup('opacity: 0.5')).candidates![0]!;
    expect(c[0]).toBeCloseTo((244 + 15) / 2, 0);
    expect(c[3]).toBeCloseTo(1, 5);
  });
  it('skips a layer that is not visible', () => {
    const r = backdropOf(setup('visibility: hidden'));
    expect(r.candidates).toEqual([[244, 241, 232, 1]]);
  });
});
