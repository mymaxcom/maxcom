import { useContext, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { FLIP_MS, FlipContext } from './flip.ts';

/** Which text the cells show: the clock's hours and minutes, its seconds, or the next-prayer countdown. */
export type FlapKind = 'hm' | 's' | 'cd';

export interface FlapTextProps {
  text: string;
  /** Each digit cell is a `data-must` part (health check) where the text it replaces was one. */
  must?: boolean;
  kind: FlapKind;
}

interface Flip {
  /** The digit the cell showed before the change. */
  from: string;
  /** Which flip of the cell this is (a new one restarts the leaves). */
  n: number;
}

const isDigit = (c: string | undefined): c is string => c !== undefined && /^[0-9]$/.test(c);

/** The hours and minutes with two hour digits ("3:52" is "03:52"), so the cells never change in number. */
export function padHm(hm: string): string {
  return /^\d:/.test(hm) ? `0${hm}` : hm;
}

/**
 * A string as flap cells: a digit is `.fd` (one tile, the digit in `.fd__v`, a hinge line), any other character is a
 * plain `.fd-sep`. When a digit changes (and the stage's flip level allows it) the cell shows the new digit at once and,
 * for FLIP_MS, carries three aria-hidden leaves that the stylesheet animates (transform only). A timer removes them; a
 * change during a flip starts it again from the digit now shown. The first render and a changed length add no leaves.
 */
export function FlapText({ text, must = false, kind }: FlapTextProps) {
  const { level, onFlip } = useContext(FlipContext);
  const chars = Array.from(text);
  const prev = useRef<string[] | null>(null);
  const seq = useRef(0);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());
  const [flips, setFlips] = useState<Record<number, Flip>>({});

  useLayoutEffect(() => {
    const before = prev.current;
    prev.current = chars;
    if (level === 'off') {
      if (timers.current.size > 0) {
        for (const id of timers.current.values()) clearTimeout(id);
        timers.current.clear();
        setFlips({});
      }
      return;
    }
    if (before === null || before.length !== chars.length) return;
    // A hidden page throttles timers: no leaves are added there.
    if (typeof document === 'object' && document.hidden) return;
    if (kind === 's' && level === 'no-seconds') return;
    const digits = chars.filter(isDigit).length;
    const added: Record<number, Flip> = {};
    let ordinal = -1;
    chars.forEach((ch, i) => {
      if (!isDigit(ch)) return;
      ordinal += 1;
      const was = before[i];
      if (was === ch || !isDigit(was)) return;
      // At level no-seconds the last two digits of the countdown are its seconds.
      if (kind === 'cd' && level === 'no-seconds' && ordinal >= digits - 2) return;
      added[i] = { from: was, n: (seq.current += 1) };
    });
    const idx = Object.keys(added).map(Number);
    if (idx.length === 0) return;
    setFlips((f) => ({ ...f, ...added }));
    for (const i of idx) {
      const old = timers.current.get(i);
      if (old !== undefined) clearTimeout(old);
      const n = added[i]!.n;
      timers.current.set(
        i,
        setTimeout(() => {
          timers.current.delete(i);
          setFlips((f) => {
            if (f[i]?.n !== n) return f;
            const rest = { ...f };
            delete rest[i];
            return rest;
          });
        }, FLIP_MS + 30),
      );
    }
    onFlip();
  }, [text, level]);

  useLayoutEffect(
    () => () => {
      for (const id of timers.current.values()) clearTimeout(id);
      timers.current.clear();
    },
    [],
  );

  return (
    <>
      {chars.map((ch, i) => {
        if (!isDigit(ch)) {
          return (
            <span key={i} class="fd-sep">
              {ch}
            </span>
          );
        }
        const f = level === 'off' ? undefined : flips[i];
        return (
          <span key={i} class={f ? 'fd is-flipping' : 'fd'} data-must={must ? '' : undefined}>
            <span class="fd__v">{ch}</span>
            <i class="fd__hinge" aria-hidden="true" />
            {f ? (
              <>
                <span key={`k${f.n}`} class="fd__leaf fd__leaf--keep" aria-hidden="true">
                  <b>{f.from}</b>
                </span>
                <span key={`t${f.n}`} class="fd__leaf fd__leaf--top" aria-hidden="true">
                  <b>{f.from}</b>
                </span>
                <span key={`b${f.n}`} class="fd__leaf fd__leaf--bot" aria-hidden="true">
                  <b>{ch}</b>
                </span>
              </>
            ) : null}
          </span>
        );
      })}
    </>
  );
}
