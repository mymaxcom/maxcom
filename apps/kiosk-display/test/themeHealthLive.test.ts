import { describe, expect, it } from 'vitest';
import { checkScreenHealth, minSizeOf, realMeasure, SIDE_LOGO_MIN_REM } from '../src/themes/health.ts';
import type { ElMetrics } from '../src/themes/health.ts';

// An uploaded theme during a live: what the box itself leaves out or makes smaller is not a fault of the theme.
const viewport = { width: 1920, height: 1080 };
const metrics = (over: Partial<ElMetrics> = {}): ElMetrics => ({
  displayed: true, visible: true, opacity: 1, rect: { left: 10, top: 10, right: 300, bottom: 200 }, fontRem: 10, heightRem: 10, covered: false, textHidden: false, contrast: 7, cells: null, ...over,
});
function stage(attrs: Record<string, string>, roles: string[]): HTMLElement {
  const s = document.createElement('div');
  for (const [k, v] of Object.entries(attrs)) s.setAttribute(k, v);
  for (const r of roles) s.appendChild(document.createElement('div')).setAttribute('data-role', r);
  return s;
}
const check = (s: HTMLElement, screen: 'live' | 'biasa' = 'live', logo: Partial<ElMetrics> = {}) =>
  checkScreenHealth(s, screen, {
    logoSet: true, base: 'oldschool', viewport,
    measure: (e) => metrics(e.getAttribute('data-role') === 'logo' ? logo : {}),
  });

describe('theme health during a live', () => {
  it('information off: nothing is drawn over the live, the theme stays', () => {
    expect(check(stage({ 'data-live-bare': 'true' }, []))).toEqual({ ok: true, failed: [] });
  });
  it('information on: a missing clock is still a fault', () => {
    expect(check(stage({}, ['next', 'logo'])).failed).toEqual(['clock']);
  });
  it('the mark counts on the live screen only', () => {
    expect(check(stage({ 'data-live-bare': 'true' }, []), 'biasa').ok).toBe(false);
  });
  it('side by side: the smaller logo of the column passes, a hidden or vanishing one does not', () => {
    const all = ['clock', 'next', 'logo'];
    const side = () => stage({ 'data-live-side': 'right' }, all);
    const small = { heightRem: 2 };
    expect(small.heightRem).toBeLessThan(minSizeOf('oldschool', 'live', 'logo') * 0.9);
    expect(check(side(), 'live', small).ok).toBe(true);
    expect(check(stage({}, all), 'live', small).failed).toEqual(['logo']);
    expect(check(side(), 'live', { ...small, displayed: false }).failed).toEqual(['logo']);
    expect(check(side(), 'live', { heightRem: SIDE_LOGO_MIN_REM / 2 }).failed).toEqual(['logo']);
  });
});

describe('the dim layer of the box', () => {
  /** What the test's own style says about the layer at the moment the point is probed. */
  function probed(opacity: string): string {
    document.body.innerHTML = `<div class="stage" data-pack="ready" data-dim="false"><div data-role="logo"></div><div class="bg__dim" style="opacity:${opacity}"></div></div>`;
    const el = document.querySelector('[data-role=logo]')!;
    el.getClientRects = () => [{}] as unknown as DOMRectList;
    el.getBoundingClientRect = () => ({ left: 0, top: 0, right: 50, bottom: 50, width: 50, height: 50, x: 0, y: 0 }) as DOMRect;
    let seen = '';
    const d = document as unknown as { elementFromPoint: unknown; elementsFromPoint: unknown };
    d.elementsFromPoint = () => [];
    d.elementFromPoint = () => {
      seen = getComputedStyle(document.querySelector('.bg__dim')!).pointerEvents;
      return el;
    };
    realMeasure(el);
    document.body.innerHTML = '';
    return seen;
  }
  it('covers nothing while it is transparent, and still counts when it can be seen, whatever made it so', () => {
    expect(probed('0')).toBe('none');
    expect(probed('0.55')).toBe('auto');
    expect(probed('1')).toBe('auto');
  });
});
