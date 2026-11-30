import { cleanText } from './text.ts';
import { KI_LIMITS } from './types.ts';
import type { PageSize, ReaderResult, ReaderRow, Rect } from './types.ts';

export type ResultFailure = 'result_invalid' | 'no_timetable';

const isPlain = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isInt = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** What the reader measured on, when it said so: both sides 16..8000. */
function measured(raw: Record<string, unknown>): PageSize | null {
  const w = raw.imageWidth;
  const h = raw.imageHeight;
  if (!isNum(w) || !isNum(h)) return null;
  if (w < 16 || w > 8000 || h < 16 || h > 8000) return null;
  return { width: w, height: h };
}

function readFace(v: unknown, scale: number | null, page: PageSize): Rect | null {
  if (scale === null || !isPlain(v)) return null;
  const { x, y, w, h } = v;
  if (!isNum(x) || !isNum(y) || !isNum(w) || !isNum(h)) return null;
  const r = { x: Math.round(x * scale), y: Math.round(y * scale), w: Math.round(w * scale), h: Math.round(h * scale) };
  if (r.w < 24 || r.h < 24 || r.x < 0 || r.y < 0) return null;
  if (r.x + r.w > page.width || r.y + r.h > page.height) return null;
  return r;
}

/**
 * Field by field. Unknown keys are ignored and never copied. Strings go through cleanText with their limit. A row whose
 * `day` is not an integer 1..31, whose `isLecture` is not a boolean or whose `page` is not 1..pages.length is dropped.
 * `otherMonth` is true only for the boolean true. `imageWidth` and `imageHeight` (optional, 16..8000) say what size the
 * reader measured on: when they differ from the stored page 1 size, every face is scaled by the width ratio, and when
 * the two aspect ratios differ by more than 2 percent every face becomes null. `face` is kept only when four finite
 * numbers, rounded, w and h at least 24, fully inside the page; else null. `confidence` outside 0..1 or not a number
 * becomes 0. More than KI_LIMITS.rows rows, month not 1..12, year not within currentYear-1..currentYear+1:
 * 'result_invalid'. No row left with isLecture true and a non empty lecturer: 'no_timetable'.
 */
export function parseReaderResult(
  raw: unknown,
  pages: readonly PageSize[],
  currentYear: number,
): { ok: true; value: ReaderResult; dropped: number } | { ok: false; code: ResultFailure; errors: string[] } {
  const bad = (...errors: string[]) => ({ ok: false as const, code: 'result_invalid' as const, errors });
  if (!isPlain(raw)) return bad('result is not an object');
  const month = raw.month;
  const year = raw.year;
  if (!isInt(month) || month < 1 || month > 12) return bad('month is not 1 to 12');
  if (!isInt(year) || year < currentYear - 1 || year > currentYear + 1) return bad('year is out of range');
  if (!Array.isArray(raw.rows)) return bad('rows is not a list');
  if (raw.rows.length > KI_LIMITS.rows) return bad('too many rows');

  const first = pages[0];
  const seen = measured(raw);
  // Face scale: null means every face is dropped.
  let scale: number | null = 1;
  if (seen && first) {
    if (seen.width !== first.width || seen.height !== first.height) {
      const ratio = seen.width / seen.height / (first.width / first.height);
      scale = Math.abs(ratio - 1) > 0.02 ? null : first.width / seen.width;
    }
  }

  const rows: ReaderRow[] = [];
  let dropped = 0;
  for (const r of raw.rows) {
    if (!isPlain(r) || !isInt(r.day) || r.day < 1 || r.day > 31 || typeof r.isLecture !== 'boolean') {
      dropped++;
      continue;
    }
    let page = 1;
    if (r.page !== undefined && r.page !== null) {
      if (!isInt(r.page) || r.page < 1 || r.page > pages.length) {
        dropped++;
        continue;
      }
      page = r.page;
    }
    const size = pages[page - 1];
    if (!size) {
      dropped++;
      continue;
    }
    const other = cleanText(r.otherText, KI_LIMITS.other);
    const time = cleanText(r.timeText, KI_LIMITS.label);
    rows.push({
      day: r.day,
      otherMonth: r.otherMonth === true,
      isLecture: r.isLecture,
      label: cleanText(r.label, KI_LIMITS.label),
      topic: cleanText(r.topic, KI_LIMITS.topic),
      lecturer: cleanText(r.lecturer, KI_LIMITS.lecturer),
      otherText: other === '' ? null : other,
      timeText: time === '' ? null : time,
      page,
      face: readFace(r.face, scale, size),
      confidence: isNum(r.confidence) && r.confidence >= 0 && r.confidence <= 1 ? r.confidence : 0,
    });
  }
  if (!rows.some((r) => r.isLecture && r.lecturer !== '')) {
    return { ok: false, code: 'no_timetable', errors: [] };
  }
  return {
    ok: true,
    value: { month, year, heading: cleanText(raw.heading, KI_LIMITS.heading), rows },
    dropped,
  };
}
