import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { realMeasure } from '../src/themes/health.ts';

// jsdom lays nothing out: give every element one visible box so `realMeasure` reaches its text checks.
const box = { left: 0, top: 0, right: 100, bottom: 40, width: 100, height: 40, x: 0, y: 0, toJSON: () => ({}) } as DOMRect;
const inner = { left: 10, top: 5, right: 90, bottom: 35, width: 80, height: 30, x: 10, y: 5, toJSON: () => ({}) } as DOMRect;

beforeEach(() => {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(box);
  vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue([box] as unknown as DOMRectList);
  if (!Range.prototype.getBoundingClientRect) Range.prototype.getBoundingClientRect = () => inner;
  vi.spyOn(Range.prototype, 'getBoundingClientRect').mockReturnValue(inner);
  const d = document as unknown as Record<string, unknown>;
  d.elementFromPoint = () => null;
  d.elementsFromPoint = () => [];
});
afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

function measured(html: string): boolean {
  const el = document.createElement('div');
  el.style.fontSize = '24px';
  el.innerHTML = html;
  document.body.appendChild(el);
  return realMeasure(el).textHidden;
}

describe('the health measure does not count text under aria-hidden', () => {
  it('a tiny leaf under aria-hidden does not make the element unreadable', () => {
    expect(measured('<b>12</b><span aria-hidden="true"><b style="font-size:1px">9</b></span>')).toBe(false);
  });

  it('the same tiny text without aria-hidden still does', () => {
    expect(measured('<b>12</b><span><b style="font-size:1px">9</b></span>')).toBe(true);
  });

  it('an aria-hidden ancestor several levels up is honoured', () => {
    expect(measured('<b>12</b><div aria-hidden="true"><i><b style="font-size:1px">9</b></i></div>')).toBe(false);
  });
});
