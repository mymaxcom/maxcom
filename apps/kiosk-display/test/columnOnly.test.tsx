// The page the box photographs for the column of the YouTube picture (`?view=yt-column`).
import { cleanup, render, waitFor } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/app.tsx';
import { ColumnOnly, isColumnView } from '../src/screens/ColumnOnly.tsx';

const data = (over: Record<string, unknown> = {}, kuliah: unknown = { label: 'Kuliah Maghrib', penceramah: 'Ustaz Ahmad', topic: 'Adab' }) => ({
  settings: { surauInfo: { name: 'Surau D\'Waqaf' }, language: { enabled: false }, location: { country: 'MY' }, ...over },
  logo: '/surau-logo?v=abc',
  kuliah,
});
const answer = (body: unknown, ok = true) => vi.fn(async () => ({ ok, json: async () => body }) as unknown as Response);

async function column(body: unknown) {
  const fetchImpl = answer(body);
  const r = render(<ColumnOnly fetchImpl={fetchImpl} hash="#code=abc123" />);
  await waitFor(() => expect(r.container.querySelector('[data-testid="live-column"]')).not.toBeNull());
  return { r, fetchImpl, q: (s: string) => r.container.querySelector(s) as HTMLElement | null };
}

afterEach(() => {
  cleanup();
  history.replaceState(null, '', '/');
  document.documentElement.style.fontSize = '';
});

describe('the yt-column view', () => {
  it('is chosen by ?view=yt-column only', () => {
    expect(isColumnView('?view=yt-column')).toBe(true);
    expect(isColumnView('?view=other')).toBe(false);
    expect(isColumnView('')).toBe(false);
  });

  it('App shows only the column view for that address, and asks for nothing else', async () => {
    const fetchImpl = vi.fn(async () => ({ ok: false }) as Response);
    vi.stubGlobal('fetch', fetchImpl);
    history.replaceState(null, '', '/?view=yt-column#code=abc');
    const r = render(<App />);
    await waitFor(() => expect(fetchImpl).toHaveBeenCalledTimes(1));
    expect(r.container.querySelector('[data-yt-column]')).not.toBeNull();
    expect(r.container.querySelector('.screen--live')).toBeNull();
    expect(fetchImpl.mock.calls[0]).toEqual(['/api/live/yt-column', expect.objectContaining({ headers: { 'x-yt-code': 'abc' } })]);
    vi.unstubAllGlobals();
  });

  it('the logo, name, LIVE mark, penceramah and title; no clock, no next prayer, no countdown', async () => {
    const { q, r } = await column(data());
    expect(q('.brand-name')!.textContent).toBe('Surau D\'Waqaf');
    expect(q('.ident__logo')!.getAttribute('src')).toBe('/surau-logo?v=abc');
    expect(q('.live-strip__tag')!.textContent).toBe('LIVE');
    expect(q('.live-strip__who')!.textContent).toBe('Ustaz Ahmad');
    expect(q('.live-strip__topic')!.textContent).toBe('Adab');
    for (const s of ['.clock', '.region-clock', '.live-screen__time', '.next--chip', '.chip-cd', '[data-testid="live-next"]']) expect(q(s)).toBeNull();
    expect(r.container.textContent).not.toMatch(/\d\d?:\d\d/);
    expect(document.documentElement.style.fontSize).toBe('19.2px');
  });

  it('wears the theme, and LIVE is not translated', async () => {
    const { q } = await column(data({ kioskTemplate: { enabled: true, templateId: 'bar' }, language: { enabled: true, lang: 'ar' } }));
    const stage = q('.stage')!;
    expect(stage.getAttribute('data-template')).toBe('bar');
    expect(stage.getAttribute('dir')).toBe('rtl');
    expect(stage.getAttribute('data-live-side')).toBe('right');
    expect(q('.live-strip__tag')!.textContent).toBe('LIVE');
  });

  it('a long penceramah and an Arabic name stay whole, under the column fit rule', async () => {
    const long = 'Al-Fadhil Ustaz Dr Haji Muhammad Abdul Rahman bin Abdullah Al-Hafiz Al-Azhari MA';
    const name = 'مصلى دار المحبة';
    const { q } = await column(data({ surauInfo: { name } }, { label: 'Kuliah', penceramah: long, topic: null }));
    expect(long.length).toBeGreaterThanOrEqual(80);
    expect(q('.live-strip__who')!.textContent).toBe(long);
    expect(q('.live-strip__who')!.classList.contains('is-long')).toBe(true);
    expect(q('.live-screen__ident')!.classList.contains('name-ar')).toBe(true);
    // the same measured rule as on the TV: the column carries --fit and shrinks until all of it stands inside
    expect(q('[data-testid="live-column"]')!.style.getPropertyValue('--fit')).not.toBe('');
  });

  it('no code or a refused code draws an empty page', async () => {
    const none = answer(data());
    render(<ColumnOnly fetchImpl={none} hash="" />);
    const refused = answer({}, false);
    const r = render(<ColumnOnly fetchImpl={refused} hash="#code=x" />);
    await waitFor(() => expect(refused).toHaveBeenCalled());
    expect(none).not.toHaveBeenCalled();
    expect(r.container.querySelector('[data-testid="live-column"]')).toBeNull();
  });
});
