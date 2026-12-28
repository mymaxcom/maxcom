// Build 4 Task 8: what an old Android TV box WebView got wrong (AM in Malay, an ayah number beside its mark).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/preact';
import { klInstant } from '@surau/core';
import { AyatCard } from '../src/content/cards/AyatCard.tsx';
import { forgetAyahMark } from '../src/content/cards/ayahMark.ts';
import { cityTime } from '../src/content/cards/WorldTimesCard.tsx';
import type { CardProps } from '../src/content/ContentLayer.tsx';
import { makeView } from './helpers.tsx';

afterEach(() => {
  cleanup();
  forgetAyahMark();
  vi.restoreAllMocks();
  delete (document as { fonts?: unknown }).fonts;
});

describe('world times 12h mark', () => {
  /** A WebView whose Malay data answers AM / PM. */
  function oldIntl(): void {
    const Real = Intl.DateTimeFormat;
    vi.spyOn(Intl, 'DateTimeFormat').mockImplementation(function (locale?: unknown, opts?: Intl.DateTimeFormatOptions) {
      const real = new Real(locale as string, opts);
      return {
        format: (d: Date) => real.format(d),
        resolvedOptions: () => real.resolvedOptions(),
        formatToParts: (d: Date) => real.formatToParts(d).map((p) => (p.type === 'dayPeriod' && String(locale).startsWith('ms')
          ? { ...p, value: /PTG|PM/i.test(p.value) ? 'PM' : 'AM' }
          : p)),
      } as Intl.DateTimeFormat;
    } as never);
  }

  it('says PG and PTG in Malay even when Intl answers AM and PM', () => {
    oldIntl();
    const now = klInstant('2026-11-03', '15:00');
    expect(cityTime('Asia/Riyadh', now, '12h', 'ms')).toEqual(expect.objectContaining({ time: '10:00', period: 'PG' }));
    expect(cityTime('Asia/Tokyo', now, '12h', 'ms')).toEqual(expect.objectContaining({ time: '4:00', period: 'PTG' }));
  });

  it('takes the English and Arabic marks from the same place', () => {
    const now = klInstant('2026-11-03', '15:00');
    expect(cityTime('Asia/Riyadh', now, '12h', 'en')?.period).toBe('AM');
    expect(cityTime('Asia/Tokyo', now, '12h', 'ar')?.period).toBe('م');
  });
});

describe('ayah mark', () => {
  const ayat = {
    surah: 2, surahNameAr: 'البقرة', surahNameMs: 'Al-Baqarah', ayatFrom: 2, ayatTo: 2,
    arabic: ['ذَٰلِكَ ٱلْكِتَٰبُ'], malay: ['Kitab'], translationVersion: 'unlisted',
  };
  const props = (): CardProps => ({
    view: makeView('2026-11-03', '15:00'),
    lang: 'ms',
    content: { ayat: { today: ayat, tomorrow: null }, credits: { translation: '', font: '', audio: '' } },
    startedAt: klInstant('2026-11-03', '15:00'),
    durationSeconds: 30,
  }) as unknown as CardProps;

  /** jsdom lays nothing out: the mark alone is 100 wide, the mark with its number `joined` wide. */
  function widths(numbered: number): () => number {
    let reads = 0;
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (this: HTMLElement) {
      if (!this.hasAttribute('data-ayah-probe')) return 0;
      reads++;
      return this.textContent === '۝' ? 100 : numbered;
    });
    return () => reads;
  }
  const fontsReady = (): void => {
    Object.defineProperty(document, 'fonts', {
      configurable: true,
      value: Object.assign(new EventTarget(), { status: 'loaded', ready: Promise.resolve() }),
    });
  };
  const settle = () => act(async () => { await Promise.resolve(); });

  it('draws a ring with the number in it when the font did not join them', async () => {
    fontsReady();
    widths(180);
    const r = render(<AyatCard {...props()} />);
    await settle();
    const no = r.container.querySelector('.ayat__no')!;
    expect(no.querySelector('.ayat__ring')!.textContent).toBe('٢');
    expect(no.textContent).not.toContain('۝');
  });

  it('keeps the font\'s own mark when the width is that of the mark', async () => {
    fontsReady();
    widths(130);
    const r = render(<AyatCard {...props()} />);
    await settle();
    expect(r.container.querySelector('.ayat__no')!.textContent).toBe(' ۝٢');
    expect(r.container.querySelector('.ayat__ring')).toBeNull();
  });

  it('measures once per font load, not on every frame, and again when a face arrives', async () => {
    fontsReady();
    const reads = widths(100);
    const r = render(<AyatCard {...props()} />);
    await settle();
    r.rerender(<AyatCard {...props()} />);
    await settle();
    expect(reads()).toBe(2);
    await act(async () => { document.fonts.dispatchEvent(new Event('loadingdone')); await Promise.resolve(); });
    await settle();
    expect(reads()).toBe(4);
  });
});
