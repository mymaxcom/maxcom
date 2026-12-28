// Does the face of the verse join U+06DD with the digits after it into one ornament? Some Android TV box WebViews do
// not, and the number is then drawn beside an empty circle. AyatCard draws its own ring for those.
import { useEffect, useState } from 'preact/hooks';
import type { RefObject } from 'preact';

const MARK = '\u06DD';
/** Three digits: joined they add no width, apart they add more than the mark's own. */
const SAMPLE = `${MARK}\u0662\u0668\u0666`;

/** font-family -> the number is apart from the mark. Kept until another face loads. */
const measured = new Map<string, boolean>();
let last = false;

export function forgetAyahMark(): void {
  measured.clear();
  last = false;
}

/** null when nothing is laid out (no width to read). */
function apart(family: string): boolean | null {
  const width = (text: string): number => {
    const probe = document.createElement('span');
    probe.setAttribute('data-ayah-probe', '');
    probe.setAttribute('aria-hidden', 'true');
    probe.dir = 'rtl';
    probe.lang = 'ar';
    probe.style.cssText = 'position:absolute;top:-9999px;left:0;visibility:hidden;white-space:nowrap;font-size:100px';
    probe.style.fontFamily = family;
    probe.textContent = text;
    document.body.appendChild(probe);
    const w = probe.offsetWidth;
    probe.remove();
    return w;
  };
  const alone = width(MARK);
  return alone > 0 ? width(SAMPLE) > alone * 1.3 : null;
}

/** True when the verse under `page` must have the CSS ring; `key` changes when another page or size is drawn. */
export function useAyahRing(page: RefObject<HTMLElement | null>, key: string): boolean {
  const [ring, setRing] = useState(last);
  const [epoch, setEpoch] = useState(0);
  useEffect(() => {
    const fonts = document.fonts;
    if (!fonts || typeof fonts.addEventListener !== 'function') return undefined;
    const again = (): void => {
      measured.clear();
      setEpoch((n) => n + 1);
    };
    fonts.addEventListener('loadingdone', again);
    return () => fonts.removeEventListener('loadingdone', again);
  }, []);
  useEffect(() => {
    let alive = true;
    const ready: Promise<unknown> = document.fonts?.ready ?? Promise.resolve();
    void ready.then(() => {
      const verse = page.current?.querySelector('.ayat__ar');
      if (!alive || !verse) return;
      const family = getComputedStyle(verse).fontFamily;
      const found = measured.get(family) ?? apart(family);
      if (found === null) return;
      measured.set(family, found);
      last = found;
      setRing(found);
    });
    return () => { alive = false; };
  }, [key, epoch]);
  return ring;
}
