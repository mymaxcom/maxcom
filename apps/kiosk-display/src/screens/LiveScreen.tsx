import type { KioskView } from '../data/kiosk.ts';
import type { LiveView } from '../data/live.ts';
import { fmtGregorian, fmtHijri } from '../format.ts';
import { surauNameOf, t } from '../i18n.ts';
import type { Lang } from '../i18n.ts';
import { LiveStrip } from '../live/LiveLayer.tsx';
import { LiveNotice, noticePhaseOf } from '../live/LiveNotice.tsx';
import { Clock } from '../ui/Clock.tsx';
import { nameShownOf, SurauLogo } from '../ui/Logo.tsx';
import { nameStepClass } from '../ui/nameStep.ts';
import { NextChip } from '../ui/NextChip.tsx';
import { QuietBoundary } from '../ui/QuietBoundary.tsx';

export interface LiveScreenProps {
  view: KioskView;
  live: LiveView;
  lang: Lang;
  /** The video (owned by the app, under this screen) is playing real pictures inside the frame. */
  onAir: boolean;
}

/**
 * The live screen (data-screen="live", operator decision 2026-11-14): while a live is on and no prayer window is
 * open, the live takes priority over every other screen. The video owns the main area (`.live-screen__frame`; the
 * app's .live element is placed on exactly the same box from the same custom properties, live.css); the surau brand
 * (with its logo), the compact clock and the next-prayer chip sit over the video along its top edge, the kuliah strip
 * along its foot. No prayer table, no cards, no ticker. Every built-in theme gives the video the whole stage; an
 * installed theme pack may still wear the framed layout it was drawn on, with the side column beside the video
 * (`data-live-layout` on the stage, themes/index.ts).
 */
export function LiveScreen({ view, live, lang, onAir }: LiveScreenProps) {
  const { settings, now, hijri, logo, tz } = view;
  const timeFormat = settings.prayerBar.timeFormat === '24h' ? '24h' : '12h';
  const showSeconds = settings.clock.showSeconds === true;
  const showStrip = settings.liveOnKiosk?.showStrip !== false || !onAir;
  const name = nameShownOf(settings, logo) ? surauNameOf(settings, lang) : '';
  // Syuruk, isyraq and dhuha have no screen of their own over a live: their notice takes the strip's place while they run.
  const notice = noticePhaseOf(view.state.phase);
  return (
    <div class={`screen screen--live${live.pip === true ? ' live--pip' : ''}`} data-screen="live" data-playing={onAir ? 'true' : 'false'}>
      <div class="live-screen__frame region-main" data-testid="live-frame">
        {live.waiting === true ? (
          <div class="live-screen__lost" data-testid="live-lost" role="status">
            {t('liveResuming', lang)}
          </div>
        ) : null}
        {onAir ? null : (
          <div class="live-screen__waiting" data-testid="live-waiting">
            <span class="live-screen__waiting-tag">
              <i class="live-strip__dot" aria-hidden="true" />
              {t('liveNow', lang)}
            </span>
            <span class="live-screen__waiting-text">{t('liveRunning', lang)}</span>
          </div>
        )}
      </div>

      <aside class="live-screen__side">
        <div class={`live-screen__ident region-brand brand has-logo${nameStepClass(name)}`}>
          <SurauLogo src={logo} class="ident__logo" />
          {name !== '' ? <span class="brand-name free-text">{name}</span> : null}
        </div>
        <div class="live-screen__time">
          <Clock now={now} timeFormat={timeFormat} showSeconds={showSeconds} lang={lang} variant="shell" tz={tz} />
          <div class="live-screen__dates">
            <span class="live-screen__greg free-text">{fmtGregorian(now, lang, tz)}</span>
            {hijri ? <span class="live-screen__hijri free-text">{fmtHijri(hijri, lang)}</span> : null}
          </div>
        </div>
        {/* The chip names the next prayer the TV shows (a hidden Imsak or Syuruk is skipped), as the bar and the main screen do. */}
        <NextChip view={view} lang={lang} testId="live-next" />
      </aside>

      <div class="live-screen__strip">
        {notice ? (
          <QuietBoundary>
            <LiveNotice view={view} lang={lang} phase={notice} />
          </QuietBoundary>
        ) : showStrip ? (
          <QuietBoundary>
            <LiveStrip live={live} lang={lang} onAir={onAir} />
          </QuietBoundary>
        ) : null}
      </div>
    </div>
  );
}
