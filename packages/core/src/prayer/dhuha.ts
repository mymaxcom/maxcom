import type { PrayerDay } from './types.ts';

/** Minutes after syuruk used when the surau has no usable value (the Dhuha setting's default). */
export const DHUHA_DEFAULT_MINUTES_AFTER_SYURUK = 28;

const HHMM = /^([01]\d|2[0-3]):([0-5]\d)$/;

const toMin = (t: string): number => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const toHhmm = (m: number): string => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

export interface DhuhaTime {
  /** HH:mm, 24 hour. */
  time: string;
  /** True when the time was worked out from syuruk because the day had no valid Dhuha time of its own. */
  computed: boolean;
}

/**
 * The Dhuha time of one day. The day's own Dhuha time (from the e-Solat source or an imported file) is used when it
 * is a real HH:mm strictly between syuruk and zohor; otherwise it is syuruk plus `minutesAfterSyuruk`. Null when the
 * day's syuruk or zohor is unreadable, or the computed time would not fall before zohor. The result is derived at
 * use: nothing is written back to the day.
 */
export function dhuhaTimeOf(
  day: Pick<PrayerDay, 'dhuha'> & { times: Pick<PrayerDay['times'], 'syuruk' | 'zohor'> },
  minutesAfterSyuruk: number = DHUHA_DEFAULT_MINUTES_AFTER_SYURUK,
): DhuhaTime | null {
  const { syuruk, zohor } = day.times;
  if (typeof syuruk !== 'string' || typeof zohor !== 'string' || !HHMM.test(syuruk) || !HHMM.test(zohor)) return null;
  const sy = toMin(syuruk);
  const zo = toMin(zohor);
  if (typeof day.dhuha === 'string' && HHMM.test(day.dhuha)) {
    const d = toMin(day.dhuha);
    if (sy < d && d < zo) return { time: day.dhuha, computed: false };
  }
  const m = typeof minutesAfterSyuruk === 'number' && Number.isFinite(minutesAfterSyuruk) && minutesAfterSyuruk > 0
    ? Math.round(minutesAfterSyuruk)
    : DHUHA_DEFAULT_MINUTES_AFTER_SYURUK;
  const c = sy + m;
  if (c >= zo) return null;
  return { time: toHhmm(c), computed: true };
}
