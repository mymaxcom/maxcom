import type { KiSlot } from './types.ts';

const hhmm = (mins: number): string => `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;

function minutesOf(t: string): number | null {
  const m = /^(\d{2}):(\d{2})$/.exec(t);
  if (!m) return null;
  const h = Number(m[1]);
  const mi = Number(m[2]);
  return h <= 23 && mi <= 59 ? h * 60 + mi : null;
}

/**
 * Minutes after the prayer time plus the gap, rounded UP to the next multiple of `round` (0 = no rounding), as HH:mm.
 * lectureTime('05:56', 15, 5) is '06:15'; lectureTime('19:07', 15, 5) is '19:25'; past 23:59 gives null.
 */
export function lectureTime(prayerTime: string, gapMinutes: number, round: 0 | 5 | 10): string | null {
  const base = minutesOf(prayerTime);
  if (base === null || !Number.isFinite(gapMinutes)) return null;
  let total = base + Math.round(gapMinutes);
  if (round > 0) total = Math.ceil(total / round) * round;
  if (total < 0 || total > 23 * 60 + 59) return null;
  return hhmm(total);
}

const NOON = /\b(tengah\s*hari|tgh\s*hari|tengahari|tghari)\b/;
const MORNING = /\b(pagi|pg)\b/;
const EVENING = /\b(petang|ptg)\b/;
const NIGHT = /\b(malam|mlm)\b/;

/** A clock time printed on the poster: "8.30 malam", "20:30", "9 pagi", "9.00 mlm", "5:45 ptg", "12 tengah hari"; null when none or not a real time. */
export function parseClock(timeText: string | null): string | null {
  if (typeof timeText !== 'string') return null;
  const t = timeText.toLowerCase();
  const m = /(\d{1,2})(?:([.:])(\d{2}))?(?!\d)/.exec(t);
  if (!m) return null;
  let h = Number(m[1]);
  const sep = m[2];
  const mi = m[3] === undefined ? 0 : Number(m[3]);
  if (mi > 59) return null;
  const noon = NOON.test(t);
  const word = noon ? 'noon' : MORNING.test(t) ? 'am' : EVENING.test(t) ? 'pm' : NIGHT.test(t) ? 'night' : null;
  if (h >= 13) {
    if (h > 23) return null;
  } else if (word === null) {
    // "8.30" alone could be morning or evening: only a colon or a 24 hour value is taken as printed.
    if (sep !== ':') return null;
  } else if (word === 'am') {
    if (h === 12) h = 0;
  } else if (word === 'noon') {
    if (h >= 1 && h <= 6) h += 12;
  } else if (word === 'pm') {
    if (h >= 1 && h <= 11) h += 12;
  } else {
    // night: 6 to 11 is the evening, 12 is midnight, 1 to 5 is after midnight
    if (h >= 6 && h <= 11) h += 12;
    else if (h === 12) h = 0;
  }
  if (h > 23) return null;
  return `${String(h).padStart(2, '0')}:${String(mi).padStart(2, '0')}`;
}

const SLOT_WORDS: ReadonlyArray<readonly [Exclude<KiSlot, 'lain'>, RegExp]> = [
  ['subuh', /\b(subuh|subh|fajr|fajar)\b/],
  ['zohor', /\b(zohor|zuhur|zuhr|zohr|dhuhr|zhuhr)\b/],
  ['asar', /\b(asar|asr)\b/],
  ['maghrib', /\b(maghrib|magrib|maghreb)\b/],
  ['isyak', /\b(isyak|isya|isha)\b/],
];

/** From the label words (subuh, zohor or zuhur, asar, maghrib, isyak or isya); else null. When two are named the first one printed wins. */
export function slotFromLabel(label: string): KiSlot | null {
  if (typeof label !== 'string') return null;
  const t = label.toLowerCase().replace(/[’'`]/g, '');
  let best: { slot: KiSlot; at: number } | null = null;
  for (const [slot, re] of SLOT_WORDS) {
    const m = re.exec(t);
    if (m && (best === null || m.index < best.at)) best = { slot, at: m.index };
  }
  return best ? best.slot : null;
}

/** The slot whose prayer time is the latest one at or before `time`, no more than 120 minutes before it, else 'lain'. */
export function nearestSlot(time: string, dayTimes: Readonly<Record<'subuh' | 'zohor' | 'asar' | 'maghrib' | 'isyak', string>> | null): KiSlot {
  const at = minutesOf(time);
  if (at === null || dayTimes === null) return 'lain';
  let best: KiSlot = 'lain';
  let bestMin = -1;
  for (const [slot] of SLOT_WORDS) {
    const p = minutesOf(dayTimes[slot]);
    if (p === null) continue;
    if (p <= at && at - p <= 120 && p > bestMin) {
      best = slot;
      bestMin = p;
    }
  }
  return best;
}
