import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { entryOf, installPageVersionCheck, PAGE_BUSY_RECHECK_MS, PAGE_CHECK_MS } from '../src/data/pageVersion.ts';

const html = (entry: string) => `<!doctype html><script type="module" crossorigin src="${entry}"></script>`;
const OLD = '/assets/index-old1.js';
const NEW = '/assets/index-new2.js';

function setup(served: () => string | Error, extra: { busy?: () => boolean } = {}) {
  const reload = vi.fn();
  const store = new Map<string, string>();
  let streamOpen: () => void = () => undefined;
  const fetch = vi.fn(async (_url: string, _init?: RequestInit) => {
    const s = served();
    if (s instanceof Error) throw s;
    return new Response(s);
  });
  const deps = {
    own: OLD, url: '/', reload, fetch: fetch as unknown as typeof globalThis.fetch,
    isBusy: extra.busy ?? (() => false),
    onStreamOpen: (fn: () => void) => { streamOpen = fn; return () => undefined; },
    storage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) },
  };
  const stop = installPageVersionCheck(deps);
  return { reload, fetch, deps, stop, open: () => streamOpen() };
}

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe('page version check', () => {
  it('reads the entry file of a built page only', () => {
    expect(entryOf(html(NEW))).toBe(NEW);
    expect(entryOf('<html>MAXCOM</html>')).toBeNull();
  });

  it('reloads within ten minutes when the Box serves another page, asking the network', async () => {
    const t = setup(() => html(NEW));
    await vi.advanceTimersByTimeAsync(PAGE_CHECK_MS);
    expect(t.reload).toHaveBeenCalledTimes(1);
    expect(t.fetch.mock.calls[0]![1]).toMatchObject({ cache: 'no-store' });
    expect(t.fetch.mock.calls.some((c) => c[1]?.cache === 'reload')).toBe(true);
    t.stop();
  });

  it('checks at every reconnect of the event stream', async () => {
    const t = setup(() => html(NEW));
    t.open();
    await vi.advanceTimersByTimeAsync(0);
    expect(t.reload).toHaveBeenCalledTimes(1);
    t.stop();
  });

  it.each([
    ['the same page', () => html(OLD)],
    ['no answer', () => new Error('refused')],
    ['a page without an entry file', () => '<html></html>'],
  ])('%s: no reload', async (_n, served) => {
    const t = setup(served);
    await vi.advanceTimersByTimeAsync(PAGE_CHECK_MS * 3);
    expect(t.reload).not.toHaveBeenCalled();
    t.stop();
  });

  it('waits while the TV is busy, then reloads', async () => {
    let busy = true;
    const t = setup(() => html(NEW), { busy: () => busy });
    t.open();
    await vi.advanceTimersByTimeAsync(PAGE_BUSY_RECHECK_MS * 4);
    expect(t.reload).not.toHaveBeenCalled();
    busy = false;
    await vi.advanceTimersByTimeAsync(PAGE_BUSY_RECHECK_MS);
    expect(t.reload).toHaveBeenCalledTimes(1);
    t.stop();
  });

  it('tries one new version at most once in ten minutes, also after the reload', async () => {
    const t = setup(() => html(NEW));
    t.open();
    await vi.advanceTimersByTimeAsync(0);
    t.stop();
    installPageVersionCheck(t.deps); // the page that came back is still the old one
    t.open();
    await vi.advanceTimersByTimeAsync(0);
    expect(t.reload).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(PAGE_CHECK_MS);
    expect(t.reload).toHaveBeenCalledTimes(2);
  });
});
