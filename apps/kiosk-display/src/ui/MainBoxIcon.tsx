import { t } from '../i18n.ts';
import type { Lang } from '../i18n.ts';
import './cloudIcon.css';

export interface MainBoxIconProps {
  /** The main box is out of reach (the follower's own "away" definition). */
  lost: boolean;
  lang: Lang;
  /** Quieter in a prayer phase, as the cloud icon is. */
  dim: boolean;
}

/**
 * The link of a FOLLOWER box to its main box, drawn where the cloud icon is (a follower talks to its main box, not to
 * the cloud): a small box outline (teal when the main box answers) and, when it is lost, the same box with a red X.
 * No visible text; the words live in aria-label and title. No pointer events, as the cloud icon.
 */
export function MainBoxIcon({ lost, lang, dim }: MainBoxIconProps) {
  const label = t(lost ? 'mainBoxLost' : 'mainBoxOk', lang);
  return (
    <div
      class="cloud-icon main-box-icon"
      data-testid="main-box-icon"
      data-state={lost ? 'lost' : 'ok'}
      data-dim={dim ? 'true' : 'false'}
      role="img"
      aria-label={label}
      title={label}
    >
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <rect x="2.5" y="6.5" width="19" height="11" rx="2.4" />
          <path d="M11 12h7M11 15h4" />
        </g>
        <circle cx="6.8" cy="12" r="1.3" fill="currentColor" />
        {lost ? (
          <g data-testid="main-box-x">
            <circle cx="18" cy="17.5" r="5.6" fill="var(--mark-plate, #082824)" />
            <path d="M15.4 14.9l5.2 5.2M20.6 14.9l-5.2 5.2" stroke="var(--cloud-bad, #ff6b6b)" stroke-width="2.2" stroke-linecap="round" />
          </g>
        ) : null}
      </svg>
    </div>
  );
}
