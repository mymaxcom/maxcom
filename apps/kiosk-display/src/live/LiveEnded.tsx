import { useEffect, useRef, useState } from 'preact/hooks';
import { LIVE_ENDED_MS } from '@surau/core';
import type { LiveView } from '../data/live.ts';
import { t } from '../i18n.ts';
import type { Lang } from '../i18n.ts';

/**
 * Whether the card "Siaran telah tamat" is up (2026.12.1 redesign, c9). The Box says `phase: 'ended'` for a few seconds
 * after a stop; the card shows for that long, but only on a TV that was showing the live (a TV with the live switched
 * off, or one that joined after it ended, has nothing to explain), and never on a Box that sends no phase. A new live
 * takes it away at once.
 */
export function useLiveEnded(live: LiveView, shown: boolean): boolean {
  const [up, setUp] = useState(false);
  const sawLive = useRef(false);
  if (shown) sawLive.current = true;
  useEffect(() => {
    if (live.live === true) {
      setUp(false);
    } else if (live.phase === 'ended') {
      if (sawLive.current) {
        sawLive.current = false;
        setUp(true);
      }
    } else if (live.phase !== 'ending') {
      // no live and no stop in progress (or a Box that says no phase): whatever was seen is over, with no card
      sawLive.current = false;
    }
  }, [live.live, live.phase, live.since]);
  useEffect(() => {
    if (!up) return undefined;
    const timer = setTimeout(() => setUp(false), LIVE_ENDED_MS);
    return () => clearTimeout(timer);
  }, [up]);
  return up && live.live !== true;
}

/** The card itself: one line over whatever screen the TV falls back to. */
export function LiveEnded({ lang }: { lang: Lang }) {
  return (
    <div class="live-ended" data-testid="live-ended" role="status">
      {t('liveEnded', lang)}
    </div>
  );
}
