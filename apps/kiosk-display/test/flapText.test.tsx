import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/preact';
import { FlapText } from '../src/ui/FlapText.tsx';
import { FLIP_MS, FlipContext } from '../src/ui/flip.ts';
import type { FlipLevel } from '../src/ui/flip.ts';
import type { FlapKind } from '../src/ui/FlapText.tsx';

const onFlip = vi.fn();
function Cells({ text, level = 'all', kind = 'hm', must = true }: { text: string; level?: FlipLevel; kind?: FlapKind; must?: boolean }) {
  return (
    <FlipContext.Provider value={{ level, onFlip }}>
      <div id="host">
        <FlapText text={text} kind={kind} must={must} />
      </div>
    </FlipContext.Provider>
  );
}
const leaves = (r: { container: Element }) => [...r.container.querySelectorAll('.fd__leaf')];
const flipping = (r: { container: Element }) => [...r.container.querySelectorAll('.fd.is-flipping')];
const tick = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });

beforeEach(() => {
  vi.useFakeTimers();
  onFlip.mockClear();
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  delete (document as unknown as { hidden?: boolean }).hidden;
});

describe('FlapText', () => {
  it('the first render adds no leaves', () => {
    const r = render(<Cells text="03:52" />);
    expect(leaves(r).length).toBe(0);
    expect(flipping(r).length).toBe(0);
    expect(onFlip).not.toHaveBeenCalled();
  });

  it('a changed digit adds three leaves and the timer removes them', () => {
    const r = render(<Cells text="03:52" />);
    act(() => r.rerender(<Cells text="03:53" />));
    const cells = flipping(r);
    expect(cells.length).toBe(1);
    // the cell already shows the new digit
    expect(cells[0]!.querySelector('.fd__v')!.textContent).toBe('3');
    const ls = leaves(r);
    expect(ls.map((l) => l.className)).toEqual(['fd__leaf fd__leaf--keep', 'fd__leaf fd__leaf--top', 'fd__leaf fd__leaf--bot']);
    expect(ls.map((l) => l.querySelector('b')!.textContent)).toEqual(['2', '2', '3']);
    for (const l of ls) expect(l.getAttribute('aria-hidden')).toBe('true');
    expect(onFlip).toHaveBeenCalledTimes(1);
    tick(FLIP_MS + 29);
    expect(leaves(r).length).toBe(3);
    tick(2);
    expect(leaves(r).length).toBe(0);
    expect(flipping(r).length).toBe(0);
    expect(r.container.querySelector('.fd.is-flipping')).toBeNull();
    expect(r.container.querySelector('#host')!.querySelectorAll('.fd').length).toBe(4);
  });

  it('only the changed cells flip; the separator never does', () => {
    const r = render(<Cells text="03:59" />);
    act(() => r.rerender(<Cells text="04:00" />));
    // 3 to 4, 5 to 0 and 9 to 0 change; the first 0 stays
    expect(flipping(r).length).toBe(3);
    expect(leaves(r).length).toBe(9);
    expect(r.container.querySelectorAll('.fd-sep .fd__leaf').length).toBe(0);
    tick(FLIP_MS + 30);
    expect(leaves(r).length).toBe(0);
  });

  it('a second change inside 450 ms leaves exactly three leaves, from the digit now shown', () => {
    const r = render(<Cells text="03:52" />);
    act(() => r.rerender(<Cells text="03:53" />));
    tick(200);
    act(() => r.rerender(<Cells text="03:54" />));
    const ls = leaves(r);
    expect(ls.length).toBe(3);
    expect(ls.map((l) => l.querySelector('b')!.textContent)).toEqual(['3', '3', '4']);
    // the timer of the first change is gone: it would have fired at 480 ms
    tick(400);
    expect(leaves(r).length).toBe(3);
    tick(100);
    expect(leaves(r).length).toBe(0);
  });

  it('every cell changing at once (a time jump) flips all and leaves nothing behind', () => {
    const r = render(<Cells text="03:52" />);
    const before = r.container.querySelectorAll('*').length;
    act(() => r.rerender(<Cells text="11:07" />));
    expect(flipping(r).length).toBe(4);
    tick(FLIP_MS + 30);
    expect(leaves(r).length).toBe(0);
    expect(r.container.querySelectorAll('*').length).toBe(before);
  });

  it('no leaves at level off', () => {
    const r = render(<Cells text="03:52" level="off" />);
    act(() => r.rerender(<Cells text="03:53" level="off" />));
    expect(leaves(r).length).toBe(0);
    expect(r.container.querySelector('.fd__v')).toBeTruthy();
    expect(onFlip).not.toHaveBeenCalled();
  });

  it('a level that drops to off clears the leaves on the spot', () => {
    const r = render(<Cells text="03:52" />);
    act(() => r.rerender(<Cells text="03:53" />));
    expect(leaves(r).length).toBe(3);
    act(() => r.rerender(<Cells text="03:53" level="off" />));
    expect(leaves(r).length).toBe(0);
  });

  it('no-seconds: the seconds cells never get leaves', () => {
    const r = render(<Cells text="07" kind="s" level="no-seconds" />);
    act(() => r.rerender(<Cells text="08" kind="s" level="no-seconds" />));
    expect(leaves(r).length).toBe(0);
    cleanup();
    const a = render(<Cells text="07" kind="s" level="all" />);
    act(() => a.rerender(<Cells text="08" kind="s" level="all" />));
    expect(leaves(a).length).toBe(3);
  });

  it("no-seconds: the countdown's last two cells never get leaves, the others do", () => {
    const r = render(<Cells text="00:28:00" kind="cd" level="no-seconds" />);
    act(() => r.rerender(<Cells text="00:27:59" kind="cd" level="no-seconds" />));
    // minutes changed (8 to 7), the seconds (0 to 5, 0 to 9) did not flip
    const cells = flipping(r);
    expect(cells.length).toBe(1);
    expect(cells[0]!.querySelector('.fd__v')!.textContent).toBe('7');
    cleanup();
    const all = render(<Cells text="00:28:00" kind="cd" level="all" />);
    act(() => all.rerender(<Cells text="00:27:59" kind="cd" level="all" />));
    expect(flipping(all).length).toBe(3);
  });

  it('a hidden page adds no leaves (its timers are throttled)', () => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    const r = render(<Cells text="03:52" />);
    act(() => r.rerender(<Cells text="03:53" />));
    expect(leaves(r).length).toBe(0);
    expect(r.container.querySelector('.fd__v')).toBeTruthy();
  });

  it('a change in the number of characters is a new text, not a flip', () => {
    const r = render(<Cells text="9:59" />);
    act(() => r.rerender(<Cells text="10:00" />));
    expect(leaves(r).length).toBe(0);
  });

  it('digits and separators; data-must only on the digit cells and only when asked', () => {
    const r = render(<Cells text="12:34" must />);
    expect([...r.container.querySelector('#host')!.children].map((c) => c.className)).toEqual(['fd', 'fd', 'fd-sep', 'fd', 'fd']);
    expect(r.container.querySelectorAll('[data-must]').length).toBe(4);
    cleanup();
    const n = render(<Cells text="12:34" must={false} />);
    expect(n.container.querySelectorAll('[data-must]').length).toBe(0);
  });

  it('unmounting during a flip leaves no timer to fire', () => {
    const set = vi.spyOn(globalThis, 'setTimeout');
    const clear = vi.spyOn(globalThis, 'clearTimeout');
    const r = render(<Cells text="03:52" />);
    act(() => r.rerender(<Cells text="03:53" />));
    const at = set.mock.calls.findIndex((c) => c[1] === FLIP_MS + 30);
    expect(at).toBeGreaterThanOrEqual(0);
    const id = set.mock.results[at]!.value;
    r.unmount();
    expect(clear).toHaveBeenCalledWith(id);
    set.mockRestore();
    clear.mockRestore();
  });
});
