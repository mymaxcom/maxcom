import { useEffect, useRef, useState } from 'preact/hooks';
import { tvLanguage } from '@surau/core';
import type { Settings } from '@surau/core';
import type { LiveView } from '../data/live.ts';
import { reportVideoStuck } from '../data/hostExit.ts';
import { openWhep } from '../data/whep.ts';
import { liveMaxHeight } from '../video/decoder.ts';
import type { WhepState } from '../data/whep.ts';
import { t } from '../i18n.ts';
import type { Lang } from '../i18n.ts';
import { tl } from '../i18n-box.ts';
import { speakerStepClass } from '../ui/nameStep.ts';
import type { LiveDisplayMode } from './liveMode.ts';
import { useSmallPlayer } from './smallPicture.ts';
import './live.css';

/** No new video frame for this long: the picture counts as gone and the kiosk falls back to its normal screens. */
export const FRAME_STALE_MS = 10_000;
/**
 * D3/D4: the player lost its connection while the picture was on air. The last picture stays this long, so the box's
 * `waiting` (sent on its next monitor round, 2 s) finds it still on screen and the TV never flashes back to the slides.
 */
export const HOLD_GRACE_MS = 5_000;
/**
 * The most the last picture is held after its last frame. The box ends a wait at 10 minutes, but a TV that has lost the
 * box never hears that: the cap is the TV's own, one minute past the box's limit.
 */
export const HOLD_MAX_MS = 11 * 60_000;

export interface LiveVideoProps {
  live: LiveView;
  settings: Settings;
  /** 'clear': the video fills the live screen's frame; 'blurred': full stage, blurred, under the prayer screen. */
  mode: Exclude<LiveDisplayMode, 'none'>;
  /**
   * Told whether real pictures are on screen: playing AND a frame arrived in the last [FRAME_STALE_MS]. The app
   * shows the live screen only then; with no frames (ingest stalled, WHEP failed) the normal screens stay.
   */
  onAir?: (playing: boolean) => void;
  /** The Box says the live is only starting (phase `starting`): the player runs but makes no sound yet. Changing it never reconnects. */
  silent?: boolean;
  /** Told which side the small picture stands on while two pictures really run side by side; null otherwise. */
  onSide?: (side: LiveSide | null) => void;
  /** Told while the main picture is hidden and the other one has nothing to show: the waiting card stands. */
  onBlank?: (blank: boolean) => void;
}

export type LiveSide = 'left' | 'right';

/**
 * The live's video (Plan 5 Task 6, reworked 2026-11-14). Owned by the app ABOVE the phase switch, so one WHEP
 * session runs for the whole live: switching between the clear live screen and a blurred live under a prayer
 * screen moves and blurs the same element, it never unmounts it and never reconnects.
 * It stays invisible until it really plays, and when the player gives up it is removed: never a black or broken
 * box. Preview (not playable) renders nothing here: the live screen shows its strip and a waiting card instead.
 */
export function LiveVideo({ live, settings, mode, onAir, silent, onSide, onBlank }: LiveVideoProps) {
  const cfg = settings.liveOnKiosk;
  const fit = cfg?.fit === 'contain' ? 'contain' : 'cover';
  const lang: Lang = tvLanguage(settings);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [videoOk, setVideoOk] = useState(live.playable);
  const [playing, setPlaying] = useState(false);
  // True from a frame (or the `playing` event) until FRAME_STALE_MS pass without the next one. The same <video>
  // stays mounted across a stall and a resume: nothing here reconnects.
  const [fresh, setFresh] = useState(false);
  // K4: the box has no viewer slot left for this TV (it keeps asking)
  const [tooMany, setTooMany] = useState(false);
  // D3/D4: until when the last picture is held after the player dropped (0 = not holding)
  const [graceUntil, setGraceUntil] = useState(0);
  // true once the held picture has been held HOLD_MAX_MS past its last frame
  const [holdOver, setHoldOver] = useState(false);
  const flowingRef = useRef(false);
  const lastFrameRef = useRef(0);
  const markFrame = (): void => {
    lastFrameRef.current = Date.now();
    setFresh(true);
  };
  // Orientation of the incoming picture, from the decoder's own size: read when the metadata arrives and on
  // every `resize` (a new stream with other dimensions mid-live). A portrait picture is always shown whole.
  const [orientation, setOrientation] = useState<'portrait' | 'landscape' | null>(null);
  const [smallOrientation, setSmallOrientation] = useState<'portrait' | 'landscape' | null>(null);
  const orientationOf = (video: HTMLVideoElement | null): 'portrait' | 'landscape' | null => {
    const w = video?.videoWidth;
    const h = video?.videoHeight;
    if (!w || !h) return null;
    return h > w ? 'portrait' : 'landscape';
  };
  const readOrientation = (): void => {
    const next = orientationOf(videoRef.current);
    if (next !== null) setOrientation(next);
  };
  const { audio, volume } = live;
  const path = live.path ?? '';
  const volumeRef = useRef(volume);
  volumeRef.current = volume;

  // A new run of the player (path or audio change, live back on) starts with the video box mounted again.
  useEffect(() => {
    setVideoOk(live.playable);
  }, [live.playable, audio, path]);

  // Volume changes apply in place; they never tear the connection down.
  useEffect(() => {
    const video = videoRef.current;
    if (video && Number.isFinite(volume)) video.volume = Math.min(1, Math.max(0, volume / 100));
  }, [volume]);

  useEffect(() => {
    if (!live.playable) return undefined;
    const video = videoRef.current;
    if (!video) return undefined;
    let session: { close(): Promise<void> } | null = null;
    const onState = (s: WhepState): void => {
      if (s === 'toomany') setTooMany(true);
      else if (s === 'playing' || s === 'nostream' || s === 'unsupported' || s === 'closed') setTooMany(false);
      if (s === 'unsupported') {
        setPlaying(false);
        setVideoOk(false);
      } else if (s === 'nostream' || s === 'retrying' || s === 'connecting' || s === 'toomany') {
        // a picture that was on air is held for a moment: the box says `waiting` on its next round
        if (flowingRef.current) setGraceUntil(Date.now() + HOLD_GRACE_MS);
        setPlaying(false);
      }
    };
    const onDecodeStuck = (): void => {
      console.warn('kiosk live: video arrives but no frame decodes; asking the host to recover');
      reportVideoStuck();
    };
    try {
      // O31: a display with little memory asks the box for a 720-line picture (the box may ignore it).
      session = openWhep(video, { audio, volume: volumeRef.current, onState, onDecodeStuck, maxHeight: liveMaxHeight() });
    } catch (e) {
      console.error('kiosk live player failed to start; showing the strip only', e);
      setVideoOk(false);
    }
    return () => {
      void session?.close().catch(() => undefined);
    };
  }, [live.playable, audio, path, videoOk]);

  // The sound follows the Box's phase without a reconnect: silent while the live is starting, the live's own setting
  // after. It touches the element only to silence it and to undo that, never otherwise (the player decides the rest,
  // including its muted fallback when autoplay with sound is refused). Declared after the player's effect, so on a
  // first mount this one has the last word.
  const silencedRef = useRef(false);
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (silent === true) {
      video.muted = true;
      silencedRef.current = true;
    } else if (silencedRef.current) {
      silencedRef.current = false;
      video.muted = !audio;
    }
  }, [silent, audio, videoOk]);

  const showVideo = live.playable && videoOk;

  // b9: the small picture is laid on top by this TV, in a second player of its own (never disturbs the main one).
  const smallRef = useRef<HTMLVideoElement>(null);
  const small = showVideo ? live.small : undefined;
  // only the clear live shows it (live.css), so no other mode opens a second stream for nothing
  const smallOn = useSmallPlayer(live, showVideo && mode === 'clear', smallRef);

  // Frame watch: requestVideoFrameCallback (Chrome 83+) where it exists, else `timeupdate` (about 4 per second).
  useEffect(() => {
    if (!showVideo) return undefined;
    const video = videoRef.current;
    if (!video) return undefined;
    let stopped = false;
    let handle: number | null = null;
    const rvfc = (video as HTMLVideoElement & {
      requestVideoFrameCallback?: (cb: () => void) => number;
      cancelVideoFrameCallback?: (h: number) => void;
    });
    const onTimeUpdate = (): void => markFrame();
    if (typeof rvfc.requestVideoFrameCallback === 'function') {
      const tick = (): void => {
        if (stopped) return;
        markFrame();
        handle = rvfc.requestVideoFrameCallback!(tick);
      };
      handle = rvfc.requestVideoFrameCallback(tick);
    } else {
      video.addEventListener('timeupdate', onTimeUpdate);
    }
    const timer = setInterval(() => {
      if (lastFrameRef.current !== 0 && Date.now() - lastFrameRef.current > FRAME_STALE_MS) setFresh(false);
    }, 1000);
    return () => {
      stopped = true;
      clearInterval(timer);
      video.removeEventListener('timeupdate', onTimeUpdate);
      if (handle !== null) rvfc.cancelVideoFrameCallback?.(handle);
    };
  }, [showVideo]);

  // While the camera is lost (live.waiting) the last picture stays: the video element is not removed and the live
  // screen keeps the stage. Only a picture that was really on air is held; when waiting clears the normal
  // freshness rules apply again. (The box ends a wait longer than 10 minutes by stopping the live itself.)
  const waiting = live.waiting === true;
  const flowing = showVideo && playing && fresh;
  flowingRef.current = flowing;
  const inGrace = graceUntil !== 0 && Date.now() < graceUntil;
  const heldRef = useRef(false);
  if (flowing) heldRef.current = true;
  else if ((!waiting && !inGrace) || !showVideo || holdOver) heldRef.current = false;
  const shown = flowing || ((waiting || inGrace) && heldRef.current);
  // the cap counts from the last frame; one re-render when it runs out, and a new frame starts it afresh
  useEffect(() => {
    if (flowing) {
      setHoldOver(false);
      return undefined;
    }
    if (!shown) return undefined;
    const timer = setTimeout(() => setHoldOver(true), Math.max(0, lastFrameRef.current + HOLD_MAX_MS - Date.now()) + 20);
    return () => clearTimeout(timer);
  }, [flowing, shown]);
  // the hold ends by itself: one re-render when the grace runs out (or at once when the picture flows again)
  useEffect(() => {
    if (graceUntil === 0) return undefined;
    if (flowing) {
      setGraceUntil(0);
      return undefined;
    }
    const timer = setTimeout(() => setGraceUntil(0), Math.max(0, graceUntil - Date.now()) + 20);
    return () => clearTimeout(timer);
  }, [graceUntil, flowing]);
  // Side by side only while BOTH pictures really run: at the start, or with one lost, the other keeps the whole screen.
  // The main picture counts as lost by the same rule as ever (`shown`: its grace and hold included) or by the box's word.
  const wasOnAirRef = useRef(false);
  if (flowing) wasOnAirRef.current = true;
  else if (!showVideo) wasOnAirRef.current = false;
  const sideLayout = small?.layout === 'side';
  // swapped and hidden on the Box: the main player's picture is the one the operator HID, so it is never drawn (its sound
  // goes on). The small player is the picture; while it has nothing to show, the waiting card stands.
  const mainOff = small?.alone === true;
  const alone = mode === 'clear' && small?.alone === true && smallOn;
  const beside = mode === 'clear' && sideLayout && smallOn && !alone;
  const mainOk = shown && !waiting;
  const side: LiveSide | null = beside && mainOk ? (small.corner === 'tl' || small.corner === 'bl' ? 'left' : 'right') : null;
  // the main picture is lost while the small one still plays: the small player fills the screen and the live stays on air
  // After a swap the main player is the small picture: when it is gone (the Box then says no `waiting`), the small player,
  // shown large, carries the live alone, in either layout.
  const swappedAlone = mode === 'clear' && small?.swapped === true && smallOn && !shown;
  const solo = alone || (beside && !mainOk && wasOnAirRef.current) || swappedAlone;
  // (the live screen stays up for that card: with `mainOff` the live is on the TV whether or not a picture is)
  const onScreen = mainOff || shown || solo;
  const blank = mainOff && !alone;
  const onAirRef = useRef(onAir);
  onAirRef.current = onAir;
  useEffect(() => {
    onAirRef.current?.(onScreen);
  }, [onScreen]);
  useEffect(() => () => onAirRef.current?.(false), []);

  const onSideRef = useRef(onSide);
  onSideRef.current = onSide;
  useEffect(() => {
    onSideRef.current?.(side);
  }, [side]);
  useEffect(() => () => onSideRef.current?.(null), []);

  const onBlankRef = useRef(onBlank);
  onBlankRef.current = onBlank;
  useEffect(() => {
    onBlankRef.current?.(blank);
  }, [blank]);
  useEffect(() => () => onBlankRef.current?.(false), []);
  const swappedNow = small !== undefined && smallOn && small.swapped;

  if (!showVideo) return null;
  return (
    <>
    {tooMany && !shown ? (
      // K4: a small note over the normal screen; styled here because the box page's sheet has no rule for it
      <div
        data-testid="live-toomany"
        role="status"
        dir={lang === 'ar' ? 'rtl' : 'ltr'}
        style={{
          position: 'absolute',
          // physical left: with insetInlineStart the translate moves the note off centre on a right-to-left TV.
          // 14rem clears the prayer bar (5.4rem tall, 2.1rem up) and the ticker above it.
          left: '50%',
          bottom: '14rem',
          transform: 'translateX(-50%)',
          maxWidth: '80%',
          padding: '0.5em 1.1em',
          borderRadius: '999px',
          background: 'rgba(0, 0, 0, 0.72)',
          color: '#fff',
          fontSize: '1.4vw',
          textAlign: 'center',
          zIndex: 50,
          pointerEvents: 'none',
        }}
      >
        {tl('liveTooManyViewers', lang)}
      </div>
    ) : null}
    <div
      class={`live live--${mode}`}
      data-mode={mode}
      data-playing={onScreen ? 'true' : 'false'}
      data-small={small ? small.corner : undefined}
      data-small-on={small && smallOn ? 'true' : undefined}
      data-swapped={swappedNow ? 'true' : undefined}
      data-side={side ?? undefined}
      data-solo={solo ? 'true' : undefined}
      data-main-off={mainOff ? 'true' : undefined}
      data-alone={sideLayout && !side && !solo ? 'true' : undefined}
      aria-hidden="true"
    >
      <video
        ref={videoRef}
        class="live__video"
        data-testid="live-video"
        data-fit={orientation === 'portrait' ? 'contain' : fit}
        data-orientation={orientation ?? undefined}
        data-role={side ? (swappedNow ? 'small' : 'large') : undefined}
        data-kind={small ? (small.mainKind ?? 'camera') : undefined}
        muted
        autoplay
        playsInline
        disablePictureInPicture
        onPlaying={() => {
          markFrame();
          setPlaying(true);
        }}
        onEmptied={() => setPlaying(false)}
        onLoadedMetadata={readOrientation}
        onResize={readOrientation}
      />
      {small ? (
        <video
          ref={smallRef}
          class="live__small"
          data-testid="live-small"
          data-on={smallOn ? 'true' : 'false'}
          data-role={side ? (swappedNow ? 'large' : 'small') : undefined}
          data-kind={small.smallKind ?? 'camera'}
          data-fit={solo ? fit : undefined}
          data-orientation={smallOrientation ?? undefined}
          onLoadedMetadata={() => setSmallOrientation(orientationOf(smallRef.current))}
          onResize={() => setSmallOrientation(orientationOf(smallRef.current))}
          onEmptied={() => setSmallOrientation(null)}
          muted
          autoplay
          playsInline
          disablePictureInPicture
        />
      ) : null}
      {/* Only in the blurred mode: the template's own field over the blurred picture, so the prayer screen on top
          reads exactly as it does on its normal background. */}
      <div class="live__veil" />
    </div>
    </>
  );
}

export interface LiveStripProps {
  live: LiveView;
  lang: Lang;
  /** Real pictures are on screen: the topic shows instead of "Siaran langsung sedang berjalan". */
  onAir: boolean;
}

/** The kuliah strip: the red tally, the penceramah, then the kuliah label and the topic. */
export function LiveStrip({ live, lang, onAir }: LiveStripProps) {
  const k = live.kuliah;
  return (
    <div class={`live-strip region-live-strip glass${onAir ? '' : ' is-waiting'}`} data-testid="live-strip" role="status">
      <span class="live-strip__tag">
        <i class="live-strip__dot" aria-hidden="true" />
        {t('liveNow', lang)}
      </span>
      <div class="live-strip__body">
        {k ? (
          <>
            <div class={`live-strip__who${speakerStepClass(k.penceramah)}`}>{k.penceramah}</div>
            <div class="live-strip__about">
              <span class="live-strip__label">{k.label}</span>
              {onAir ? (
                k.topic ? (
                  <>
                    <span class="sep" aria-hidden="true" />
                    <span class="live-strip__topic">{k.topic}</span>
                  </>
                ) : null
              ) : (
                <>
                  <span class="sep" aria-hidden="true" />
                  <span class="live-strip__topic">{t('liveRunning', lang)}</span>
                </>
              )}
            </div>
          </>
        ) : (
          <div class="live-strip__who">{t('liveRunning', lang)}</div>
        )}
      </div>
    </div>
  );
}
