import { useEffect, useMemo, useState } from 'preact/hooks';
import { LIVE_PHASES } from '@surau/core';
import type { KioskLive, LivePhase, Settings } from '@surau/core';
import { subscribeLive } from './bundle.ts';
import { PREVIEW_POLL_MS, isPreview, kioskFetch } from './preview.ts';

/**
 * What the kiosk knows about the live (Plan 5 Task 6). `playable` says whether this page may open the WHEP
 * player at all: never in preview (the admin app's pratonton shows the strip only).
 */
export type LiveView = KioskLive & {
  /** Which box path the kiosk should receive: 'surau' or 'surau-kiosk'. A change reconnects the player. */
  path?: string;
  /** 2026.12.1 b9: the small picture this TV lays on top itself, in a second player. Absent = none. */
  small?: SmallPicture;
  playable: boolean;
};

/** The small picture the Box announces (b9 contract); `key` changes whenever its source changes. */
export interface SmallPicture {
  key: string;
  corner: 'tl' | 'tr' | 'bl' | 'br';
  swapped: boolean;
  /** Swapped and hidden: only the second player's picture is shown. */
  alone?: boolean;
  /** Over the large picture, or beside it (`corner` then names the side). An older box sends none: `corner`. */
  layout?: 'corner' | 'side';
  /** What the main and the small player show (before any swap). Unknown = camera. */
  mainKind?: 'camera' | 'screen';
  smallKind?: 'camera' | 'screen';
}

const SMALL_CORNERS = ['tl', 'tr', 'bl', 'br'] as const;
const MAX_SMALL_KEY = 200;

/** The `small` object when it has its shape; undefined for absent or anything malformed (the TV then shows one picture). */
function parseSmall(v: unknown): SmallPicture | undefined {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return undefined;
  const o = v as Record<string, unknown>;
  if (typeof o.key !== 'string' || o.key === '' || o.key.length > MAX_SMALL_KEY) return undefined;
  if (typeof o.corner !== 'string' || !(SMALL_CORNERS as readonly string[]).includes(o.corner)) return undefined;
  if (o.swapped !== undefined && typeof o.swapped !== 'boolean') return undefined;
  return {
    key: o.key,
    corner: o.corner as SmallPicture['corner'],
    swapped: o.swapped === true,
    // swapped and hidden: the second player's picture is the only one shown
    ...(o.alone === true ? { alone: true } : {}),
    // a newer box's unknown word reads as today's picture; the small picture is never thrown away for it
    layout: o.layout === 'side' ? 'side' : 'corner',
    mainKind: o.mainKind === 'screen' ? 'screen' : 'camera',
    smallKind: o.smallKind === 'screen' ? 'screen' : 'camera',
  };
}

const NOT_LIVE: KioskLive = { live: false, since: null, kuliah: null, audio: false, volume: 50 };
const FETCH_TIMEOUT_MS = 8000;
const MAX_TEXT = 200;

function text(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  // eslint-disable-next-line no-control-regex
  return v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, MAX_TEXT);
}

/** The box's KioskLive when the value has its shape; null for anything malformed (the caller ignores it). */
export function parseKioskLive(v: unknown): (KioskLive & { path?: string; small?: SmallPicture }) | null {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  if (typeof o.live !== 'boolean') return null;
  if (o.since !== null && o.since !== undefined && typeof o.since !== 'string') return null;
  let kuliah: KioskLive['kuliah'] = null;
  if (o.kuliah !== null && o.kuliah !== undefined) {
    if (typeof o.kuliah !== 'object' || Array.isArray(o.kuliah)) return null;
    const k = o.kuliah as Record<string, unknown>;
    const label = text(k.label);
    const penceramah = text(k.penceramah);
    if (label === null || penceramah === null) return null;
    const topic = text(k.topic);
    kuliah = { label, penceramah, topic: topic === '' ? null : topic };
  }
  const volume = typeof o.volume === 'number' && Number.isFinite(o.volume) ? Math.min(100, Math.max(0, o.volume)) : 50;
  // 2026.12.1 (N1): the Box's phase of the live. An unknown word is ignored (a newer Box), and a Box without it is as before.
  const phase = typeof o.phase === 'string' && (LIVE_PHASES as readonly string[]).includes(o.phase) ? (o.phase as LivePhase) : null;
  // A lost picture inside a live is what `waiting` always meant: the last picture stays with the resume card.
  const parts = typeof o.parts === 'object' && o.parts !== null ? (o.parts as Record<string, unknown>) : null;
  const picture = parts !== null && typeof parts.picture === 'object' && parts.picture !== null ? (parts.picture as Record<string, unknown>) : null;
  const pictureLost = o.live === true && picture !== null && picture.state === 'lost';
  const small = parseSmall(o.small);
  return {
    live: o.live,
    since: typeof o.since === 'string' ? o.since : null,
    kuliah,
    audio: o.audio === true,
    volume,
    ...(o.waiting === true || pictureLost ? { waiting: true } : {}),
    ...(phase !== null ? { phase } : {}),
    ...(o.path === 'surau' || o.path === 'surau-kiosk' ? { path: o.path } : {}),
    ...(o.pip === true ? { pip: true } : {}),
    ...(small !== undefined ? { small } : {}),
  };
}

/** GET /api/kiosk/live; null on any failure (network, 401, 503, bad JSON). Never throws. */
export async function fetchKioskLive(fetchImpl: typeof fetch = kioskFetch): Promise<KioskLive | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetchImpl('/api/kiosk/live', { signal: ctrl.signal, credentials: 'same-origin' });
    if (!res.ok) return null;
    return parseKioskLive(await res.json());
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export interface UseLiveOpts {
  fetchImpl?: typeof fetch;
  EventSourceImpl?: typeof EventSource;
  /** False while the kiosk has nothing to show a live on (no prayer data yet, a box screen): no GET, no stream. */
  active?: boolean;
}

/**
 * The live as the kiosk should show it. One GET at mount, then the `live` events of the shared stream (the
 * box sends one on every change and on connect). An event that arrived first wins over a late GET answer.
 * While `liveOnKiosk` is off everything is ignored. In preview: no stream, a GET every 30 s, never playable.
 */
export function useLive(settings: Settings, opts: UseLiveOpts = {}): LiveView {
  const enabled = settings.liveOnKiosk?.enabled === true && opts.active !== false;
  const preview = isPreview();
  const [live, setLive] = useState<KioskLive>(NOT_LIVE);
  const { fetchImpl, EventSourceImpl } = opts;

  useEffect(() => {
    if (!enabled) {
      setLive(NOT_LIVE);
      return undefined;
    }
    let alive = true;
    let heard = false;
    const fromGet = (): void => {
      void fetchKioskLive(fetchImpl ?? kioskFetch).then((k) => {
        if (!alive || k === null) return;
        // a `live` event is newer than a GET that was in flight when it arrived
        if (heard && !preview) return;
        setLive(k);
      });
    };
    let unsub: () => void = () => {};
    try {
      unsub = subscribeLive(
        (data) => {
          const k = parseKioskLive(data);
          if (!alive || k === null) return;
          heard = true;
          setLive(k);
        },
        EventSourceImpl ? { EventSourceImpl } : {},
      );
    } catch {
      // no stream: the GET (and the reload of the page) still keep the screen right
    }
    fromGet();
    const timer = preview ? setInterval(fromGet, PREVIEW_POLL_MS) : null;
    return () => {
      alive = false;
      unsub();
      if (timer !== null) clearInterval(timer);
    };
  }, [enabled, preview, fetchImpl, EventSourceImpl]);

  return useMemo<LiveView>(
    () => (enabled ? { ...live, playable: !preview } : { ...NOT_LIVE, playable: !preview }),
    [enabled, live, preview],
  );
}
