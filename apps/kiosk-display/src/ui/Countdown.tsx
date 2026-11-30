import { fmtCountdown } from '../format.ts';
import { FlapText } from './FlapText.tsx';

export interface CountdownProps {
  /** Target instant; the countdown shows target - now, floored at zero. */
  to: Date | null;
  now: Date;
  class?: string;
  /** Optional `data-role` hook (the theme contract finds the azan, iqamah and syuruk countdown by it). */
  dataRole?: string;
  /** A part of a protected element that must show (health check): always so when it carries a `data-role`. */
  must?: boolean;
  /** Draw the digits as flap cells (a theme with cell digits; the next-prayer countdown only). The cells carry `data-must`. */
  flaps?: boolean;
}

export function Countdown({ to, now, class: cls, dataRole, must, flaps = false }: CountdownProps) {
  const ms = to ? to.getTime() - now.getTime() : 0;
  const isMust = must === true || dataRole !== undefined;
  return (
    <span
      class={`num${cls ? ` ${cls}` : ''}`}
      role="timer"
      data-role={dataRole}
      data-must={isMust && !flaps ? '' : undefined}
      data-flaps={flaps ? 'cd' : undefined}
    >
      {flaps ? <FlapText text={fmtCountdown(ms)} must={isMust} kind="cd" /> : fmtCountdown(ms)}
    </span>
  );
}
