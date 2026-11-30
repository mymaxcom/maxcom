import { dhuhaTimeOf } from '@surau/core';
import type { KioskView } from '../data/kiosk.ts';
import { fmtPrayerTime } from '../format.ts';
import { t } from '../i18n.ts';
import type { Lang } from '../i18n.ts';
import { dhuhaMinutesOf } from '../screens/Phase.tsx';
import { Countdown } from '../ui/Countdown.tsx';

/** The informational phases that show beside a live instead of taking the screen: syuruk, isyraq and dhuha. */
export type NoticePhase = 'syuruk' | 'isyraq' | 'dhuha';

export function noticePhaseOf(phase: KioskView['state']['phase']): NoticePhase | null {
  return phase === 'syuruk' || phase === 'isyraq' || phase === 'dhuha' ? phase : null;
}

export interface LiveNoticeProps {
  view: KioskView;
  lang: Lang;
  phase: NoticePhase;
}

/**
 * The compact notice of a phase that has no screen of its own while a live has the screen (owner decision
 * 2026-11-28): it takes the place of the kuliah strip under the video (framed layouts) or the strip pill at the
 * bottom of the video (full-screen layouts), so it covers no more of the picture than the strip does. Syuruk shows
 * its countdown, Dhuha its time, Isyraq the title alone. It exists only while the phase runs.
 */
export function LiveNotice({ view, lang, phase }: LiveNoticeProps) {
  const { state, settings, now } = view;
  const timeFormat = settings.prayerBar.timeFormat === '24h' ? '24h' : '12h';
  const key = phase === 'syuruk' ? 'syurukIn' : phase;
  let value = null;
  if (phase === 'syuruk') {
    value = <Countdown to={state.phaseEndsAt} now={now} class="live-notice__value" dataRole="countdown" />;
  } else if (phase === 'dhuha') {
    const at = state.today ? dhuhaTimeOf(state.today, dhuhaMinutesOf(settings)) : null;
    if (at) value = <span class="live-notice__value num" data-role="dhuha-time">{fmtPrayerTime(at.time, timeFormat)}</span>;
  }
  return (
    <div class="live-notice region-live-strip glass" data-testid="live-notice" data-notice={phase} role="status">
      <span class="live-notice__title">{t(key, lang)}</span>
      {value}
    </div>
  );
}
