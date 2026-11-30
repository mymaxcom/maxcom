const pad = (n: number, w = 2): string => String(n).padStart(w, '0');
const daysIn = (month: number, year: number): number => new Date(Date.UTC(year, month, 0)).getUTCDate();
const iso = (y: number, m: number, d: number): string => `${pad(y, 4)}-${pad(m)}-${pad(d)}`;

/**
 * K9, in reader order. A row's date is `day` in the heading month (the number in the cell plus the heading, never the
 * cell's position), unless it is read as the FOLLOWING month: day <= 7, and a day within the last 3 days of the heading
 * month was already seen, and either the reader set `otherMonth` or the same day number was already seen on an earlier
 * row that is not the row just before it. `outsideMonth` is true for every following month row AND for every row the
 * reader marked `otherMonth` (a "30" placed in the first row of a month's grid is marked; its date stays in the heading
 * month and the member checks it). A day past the end of its month gives date null.
 */
export function rowDates(
  rows: readonly { day: number; otherMonth: boolean }[],
  month: number,
  year: number,
): Array<{ date: string | null; outsideMonth: boolean }> {
  const dim = daysIn(month, year);
  const nextMonth = month === 12 ? 1 : month + 1;
  const nextYear = month === 12 ? year + 1 : year;
  const seenAt = new Map<number, number[]>();
  let seenLate = false;
  const out: Array<{ date: string | null; outsideMonth: boolean }> = [];
  rows.forEach((r, i) => {
    const day = r.day;
    const earlier = (seenAt.get(day) ?? []).some((j) => j !== i - 1);
    const following = Number.isInteger(day) && day >= 1 && day <= 7 && seenLate && (r.otherMonth === true || earlier);
    if (following) {
      out.push({ date: iso(nextYear, nextMonth, day), outsideMonth: true });
      return;
    }
    const valid = Number.isInteger(day) && day >= 1 && day <= dim;
    out.push({ date: valid ? iso(year, month, day) : null, outsideMonth: r.otherMonth === true });
    // A row the reader marked as another month's day is not evidence that this month has ended or that its day was used.
    if (r.otherMonth !== true && valid) {
      const list = seenAt.get(day);
      if (list) list.push(i);
      else seenAt.set(day, [i]);
      if (day >= dim - 2) seenLate = true;
    }
  });
  return out;
}
