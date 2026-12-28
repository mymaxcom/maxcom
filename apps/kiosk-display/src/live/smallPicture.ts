import { useEffect, useRef, useState } from 'preact/hooks';
import type { RefObject } from 'preact';
import type { LiveView } from '../data/live.ts';
import { openWhep } from '../data/whep.ts';
import { liveMaxHeight } from '../video/decoder.ts';

/** b9: no frame of the small picture for this long and its box hides; it returns by itself when frames flow. */
export const SMALL_STALE_MS = 3000;
const WATCH_EVERY_MS = 500;

/**
 * b9: the small picture's own player. One WHEP session (`?picture=small`, always muted) runs while the Box announces a
 * `small` picture, closes when it goes, and reconnects only when `small.key` changes: the corner and the swap are CSS
 * only. It never touches the main player. `on` says real frames of the small picture are flowing (the box shows then).
 */
export function useSmallPlayer(live: LiveView, enabled: boolean, videoRef: RefObject<HTMLVideoElement | null>): boolean {
  const key = enabled && live.playable ? (live.small?.key ?? null) : null;
  const [on, setOn] = useState(false);
  const lastFrameRef = useRef(0);

  useEffect(() => {
    if (key === null) return undefined;
    const video = videoRef.current;
    if (!video) return undefined;
    lastFrameRef.current = 0;
    let stopped = false;
    let handle: number | null = null;
    const mark = (): void => {
      lastFrameRef.current = Date.now();
      setOn(true);
    };
    // `playing` is no proof of a picture (a reconnected player fires it over an empty box): only a frame turns it on
    const onTime = (): void => {
      if (video.currentTime > 0) mark();
    };
    const rvfc = video as HTMLVideoElement & {
      requestVideoFrameCallback?: (cb: () => void) => number;
      cancelVideoFrameCallback?: (h: number) => void;
    };
    if (typeof rvfc.requestVideoFrameCallback === 'function') {
      const tick = (): void => {
        if (stopped) return;
        mark();
        handle = rvfc.requestVideoFrameCallback!(tick);
      };
      handle = rvfc.requestVideoFrameCallback(tick);
    } else {
      video.addEventListener('timeupdate', onTime);
    }
    const onEmptied = (): void => setOn(false);
    video.addEventListener('emptied', onEmptied);
    const timer = setInterval(() => {
      if (lastFrameRef.current === 0 || Date.now() - lastFrameRef.current > SMALL_STALE_MS) setOn(false);
    }, WATCH_EVERY_MS);
    let session: { close(): Promise<void> } | null = null;
    try {
      session = openWhep(video, { audio: false, volume: 0, picture: 'small', maxHeight: liveMaxHeight() });
    } catch (e) {
      console.error('kiosk small picture player failed to start; the main picture carries on', e);
    }
    return () => {
      stopped = true;
      clearInterval(timer);
      video.removeEventListener('timeupdate', onTime);
      video.removeEventListener('emptied', onEmptied);
      if (handle !== null) rvfc.cancelVideoFrameCallback?.(handle);
      void session?.close().catch(() => undefined);
      setOn(false);
    };
  }, [key, videoRef]);

  return key !== null && on;
}
