/**
 * An open TV page notices that the Box now serves another build and loads it, with nobody touching the TV. The build is
 * named by its entry file (/assets/index-<hash>.js). Asked of the network at every (re)connect of the event stream (a
 * Box restart always causes one) and every ten minutes. No answer, or a page without an entry file: nothing happens.
 */
export const PAGE_CHECK_MS = 10 * 60_000;
export const PAGE_BUSY_RECHECK_MS = 15_000;
const TRIED_KEY = 'surau.pageTried';
const ENTRY = /<script\b[^>]*\btype="module"[^>]*\bsrc="(\/assets\/[^"]+\.js)"/;

export function entryOf(html: string): string | null {
  return ENTRY.exec(html)?.[1] ?? null;
}

export interface PageVersionDeps {
  /** The entry file of the page that is running. */
  own: string;
  /** The address of the page itself. */
  url: string;
  reload: () => void;
  isBusy: () => boolean;
  onStreamOpen: (fn: () => void) => () => void;
  fetch?: typeof globalThis.fetch;
  storage?: Pick<Storage, 'getItem' | 'setItem'>;
  /** Asks the service worker to update itself; never waited for. */
  updateWorker?: () => void;
}

export function installPageVersionCheck(deps: PageVersionDeps): () => void {
  const get = deps.fetch ?? ((...a: Parameters<typeof fetch>) => fetch(...a));
  const storage = deps.storage ?? sessionStorage;
  let stopped = false;
  let checking = false;
  let again: ReturnType<typeof setTimeout> | null = null;

  const triedLately = (entry: string): boolean => {
    try {
      const t = JSON.parse(storage.getItem(TRIED_KEY) ?? 'null') as { entry?: unknown; at?: unknown } | null;
      return t?.entry === entry && typeof t.at === 'number' && Date.now() - t.at < PAGE_CHECK_MS;
    } catch {
      return false;
    }
  };

  const check = async (): Promise<void> => {
    if (checking || stopped) return;
    checking = true;
    try {
      const res = await get(deps.url, { cache: 'no-store' });
      if (!res.ok) return;
      const entry = entryOf(await res.text());
      if (entry === null || entry === deps.own || stopped) return;
      if (deps.isBusy()) {
        if (again === null) again = setTimeout(() => { again = null; void check(); }, PAGE_BUSY_RECHECK_MS);
        return;
      }
      if (triedLately(entry)) return;
      deps.updateWorker?.();
      // Replace the browser's own stored copy of the page, so the reload cannot be answered with the old one.
      const fresh = await get(deps.url, { cache: 'reload' });
      if (!fresh.ok || stopped || deps.isBusy()) return;
      // Without a record of the try there is no guard against a loop: no reload then.
      storage.setItem(TRIED_KEY, JSON.stringify({ entry, at: Date.now() }));
      deps.reload();
    } catch {
      /* the Box does not answer: ask again later */
    } finally {
      checking = false;
    }
  };

  const timer = setInterval(() => void check(), PAGE_CHECK_MS);
  const off = deps.onStreamOpen(() => void check());
  return () => {
    stopped = true;
    clearInterval(timer);
    if (again !== null) clearTimeout(again);
    off();
  };
}
