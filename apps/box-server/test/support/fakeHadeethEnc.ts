import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** A fake HadeethEnc API over the recorded fixtures. Tests never touch the real service. */

const dir = new URL('../fixtures/hadeethenc/', import.meta.url);
export function fixture(name: string): Record<string, unknown> & unknown[] {
  return JSON.parse(readFileSync(fileURLToPath(new URL(`${name}.json`, dir)), 'utf8')) as never;
}

const GRADE_EN: Record<string, string> = { 'صحيح': 'Authentic', 'ضعيف': 'Weak' };
const ATTRIBUTION_EN: Record<string, string> = { 'رواه البخاري ومسلم': 'Agreed upon' };

/** The English answer of a recorded Malay one: an English text and title, the grade and attribution in English, the Arabic untouched. */
export function englishOf(h: Record<string, unknown>, text = `English ${String(h.id)}: the text of the hadis.`, intro = `English ${String(h.id)}:`): Record<string, unknown> {
  return {
    ...h, title: `English title ${String(h.id)}`, hadeeth: text, hadeeth_intro: intro,
    grade: GRADE_EN[String(h.grade_ar)] ?? h.grade, attribution: ATTRIBUTION_EN[String(h.attribution_ar)] ?? h.attribution,
  };
}

export interface FakeHadeethEnc {
  fetch: typeof fetch;
  /** Every URL requested, in order. */
  calls: string[];
  /** Hadis answered by `/hadeeths/one`, by id; a number answers that HTTP status instead. */
  one: Map<string, Record<string, unknown> | number>;
  /** The English answers of `/hadeeths/one?language=en`, by id; an id not here answers 404 (no English translation). */
  oneEn: Map<string, Record<string, unknown> | number>;
  /** `/hadeeths/list` by category id: hadis ids to list, or a number for an HTTP status. */
  lists: Map<string, string[] | number>;
  /** When set, every request fails like a dead network. */
  offline: boolean;
  /** Status of `/languages` (200 = fine). */
  languagesStatus: number;
  /** While set, every request waits for it before answering. */
  hold: Promise<void> | null;
}

export function fakeHadeethEnc(): FakeHadeethEnc {
  const one = new Map<string, Record<string, unknown> | number>([
    ['66512', fixture('one-66512')],
    ['66513', fixture('one-66513')],
    ['66599', fixture('one-dhaif')],
  ]);
  const lists = new Map<string, string[] | number>([['59', ['66512']], ['63', ['66513']]]);
  const oneEn = new Map<string, Record<string, unknown> | number>([['66512', englishOf(fixture('one-66512'))]]);
  const state: FakeHadeethEnc = {
    calls: [], one, oneEn, lists, offline: false, languagesStatus: 200, hold: null,
    fetch: (async (input: Parameters<typeof fetch>[0]) => {
      const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      state.calls.push(raw);
      if (state.hold) await state.hold;
      if (state.offline) throw new TypeError('fetch failed');
      const u = new URL(raw);
      const json = (body: unknown, status = 200): Response =>
        new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
      // the real service answers every language it lists; for the others it also translates grade and attribution
      const lang = u.searchParams.get('language') ?? 'ms';
      // the real 404 has an empty body, not JSON
      const refuse = (status: number): Response => (status === 404 ? new Response('', { status }) : json({}, status));
      if (u.pathname.endsWith('/languages')) return state.languagesStatus === 200 ? json(fixture('languages')) : refuse(state.languagesStatus);
      if (u.pathname.endsWith('/categories/list/')) return json(fixture('categories-list'));
      if (u.pathname.endsWith('/hadeeths/list/')) {
        const cat = u.searchParams.get('category_id') ?? '';
        const l = lists.get(cat);
        if (l === undefined) return json(fixture('list-500'), 500); // the real API answers 500 for an unknown category
        if (typeof l === 'number') return refuse(l);
        const data = l.map((id) => ({ id, title: `Hadis ${id}`, translations: ['ms'] }));
        return json({ data, meta: { current_page: '1', last_page: 1, total_items: data.length, per_page: '100' } });
      }
      if (u.pathname.endsWith('/hadeeths/one/')) {
        const id = u.searchParams.get('id') ?? '';
        if (lang === 'en') {
          const e = state.oneEn.get(id);
          if (e === undefined) return refuse(404);
          return typeof e === 'number' ? refuse(e) : json(e);
        }
        const h = one.get(id);
        if (h === undefined) return refuse(404);
        if (typeof h === 'number') return refuse(h);
        if (lang === 'ms') return json(h);
        return json({ ...h, grade: GRADE_EN[String(h.grade_ar)] ?? h.grade, attribution: ATTRIBUTION_EN[String(h.attribution_ar)] ?? h.attribution });
      }
      return refuse(404);
    }) as typeof fetch,
  };
  return state;
}
