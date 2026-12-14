import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/preact';
import { buildCycle, currentSlot } from '@surau/core';
import type { KioskContent, SlotFeature } from '@surau/core';
import { makeView } from './helpers.tsx';
import type { ViewOpts } from './helpers.tsx';
import type { KioskView } from '../src/data/kiosk.ts';
import type { ContentView } from '../src/data/content.ts';

/** Which Quran and hadis translation a TV shows by its language: Malay on BM, English on English, none on Arabic. */

const holder = vi.hoisted(() => ({
  view: null as unknown as KioskView,
  cv: null as unknown as ContentView,
}));
vi.mock('../src/data/kiosk.ts', () => ({ useKiosk: () => holder.view }));
vi.mock('../src/data/content.ts', async (importOriginal) => {
  const orig = await importOriginal<typeof import('../src/data/content.ts')>();
  return { ...orig, useContent: () => holder.cv };
});

import { Main } from '../src/screens/Main.tsx';
import { ayatTranslationCredit, ayatTranslationLines } from '../src/content/cards/AyatCard.tsx';
import { hadisAttributionFor } from '../src/content/cards/HadisCard.tsx';

type Lang = 'ms' | 'en' | 'ar';

function fixture(over: Partial<KioskContent> = {}): KioskContent {
  return {
    date: '2026-11-03', kuliah: [], pengumuman: [], ticker: [], posters: [], programKhas: [], takwim: [], hadisToday: [], worldTimes: [],
    tugasan: [], ayat: { today: null, tomorrow: null }, zikir: [], tilawah: { slots: [], available: {} },
    credits: { translation: 't', font: 'f', audio: 'a' },
    ...over,
  };
}

function show(content: KioskContent, card: SlotFeature, lang: Lang, opts: ViewOpts = {}) {
  const view = makeView('2026-11-03', '15:00', opts);
  const cycle = buildCycle(content, view.settings, view.now);
  holder.view = view;
  holder.cv = { content, rotation: cycle.slots, current: currentSlot(cycle.slots, view.now, cycle.cycleStartSec), zikir: null, override: card };
  return render(<Main view={view} lang={lang} />);
}

let play: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(() => Promise.resolve());
});
afterEach(() => {
  cleanup();
  play.mockRestore();
});

const section = (r: ReturnType<typeof render>) => r.container.querySelector('[data-layer="content"]')!;

const MS_CREDIT = 'Terjemahan: Abdullah Muhammad Basmeih (Tanzil.net, kemas kini 7 Sep 2012)';
const EN_CREDIT = 'Translation: Noor International Center (QuranEnc.com, version 1.1.2)';
const credits = { translation: MS_CREDIT, translationEn: EN_CREDIT, font: 'Tulisan Al-Quran: KFGQPC Uthmanic Hafs', audio: 'a' };
const AYAT = {
  surah: 1, surahNameAr: 'الفاتحة', surahNameMs: 'Al-Fatihah', ayatFrom: 1, ayatTo: 1,
  arabic: ['بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ'],
  malay: ['Dengan nama Allah, Yang Maha Pemurah, lagi Maha Mengasihani.'],
  english: ['In the name of Allāh, the Entirely Merciful, the Especially Merciful.'],
  translationVersion: '',
};

describe('ayat card: the translation follows the TV language', () => {
  it('BM shows the Malay translation and the Tanzil credit', () => {
    const r = show(fixture({ ayat: { today: AYAT, tomorrow: null }, credits }), 'ayatCard', 'ms');
    const card = section(r).querySelector('[data-card="ayatCard"]')!;
    expect(card.textContent).toContain('Dengan nama Allah');
    expect(card.textContent).not.toContain('In the name of');
    expect(card.textContent).toContain(MS_CREDIT);
  });

  it('English shows the English translation and its own credit with the version', () => {
    const r = show(fixture({ ayat: { today: AYAT, tomorrow: null }, credits }), 'ayatCard', 'en');
    const card = section(r).querySelector('[data-card="ayatCard"]')!;
    expect(card.textContent).toContain('In the name of Allāh');
    expect(card.textContent).not.toContain('Dengan nama Allah');
    expect(card.textContent).toContain(EN_CREDIT);
    expect(card.textContent).not.toContain('Basmeih');
    expect(card.textContent).toContain('Quran script: KFGQPC Uthmanic Hafs');
  });

  it('English with no English text shows no translation line and no translation credit, never the Malay one', () => {
    const { english: _en, ...noEn } = AYAT;
    const { translationEn: _c, ...noEnCredit } = credits;
    const r = show(fixture({ ayat: { today: noEn, tomorrow: null }, credits: noEnCredit }), 'ayatCard', 'en');
    const card = section(r).querySelector('[data-card="ayatCard"]')!;
    expect(card.querySelector('[dir="rtl"]')!.textContent).toContain('بِسۡمِ');
    expect(card.textContent).not.toContain('Dengan nama Allah');
    expect(card.textContent).not.toContain('Basmeih');
    expect(card.querySelector('.ayat__ms')).toBeNull();
  });

  it('Arabic shows the Arabic text only: no translation line, no translation credit', () => {
    const r = show(fixture({ ayat: { today: AYAT, tomorrow: null }, credits }), 'ayatCard', 'ar');
    const card = section(r).querySelector('[data-card="ayatCard"]')!;
    expect(card.querySelector('[dir="rtl"]')!.textContent).toContain('بِسۡمِ');
    expect(card.querySelector('.ayat__ms')).toBeNull();
    expect(card.textContent).not.toContain('Dengan nama Allah');
    expect(card.textContent).not.toContain('In the name of');
    expect(card.textContent).not.toContain('Basmeih');
    expect(card.textContent).toContain('خط المصحف: KFGQPC Uthmanic Hafs');
  });

  it('the helpers pick the lines and the credit by language', () => {
    expect(ayatTranslationLines(AYAT, 'ms')).toEqual(AYAT.malay);
    expect(ayatTranslationLines(AYAT, 'en')).toEqual(AYAT.english);
    expect(ayatTranslationLines(AYAT, 'ar')).toEqual([]);
    expect(ayatTranslationLines({ ...AYAT, english: undefined }, 'en')).toEqual([]);
    expect(ayatTranslationCredit(credits, 'ms')).toBe(MS_CREDIT);
    expect(ayatTranslationCredit(credits, 'en')).toBe(EN_CREDIT);
    expect(ayatTranslationCredit(credits, 'ar')).toBe('');
    expect(ayatTranslationCredit({ translation: MS_CREDIT }, 'en')).toBe('');
  });
});

const PROVIDER = {
  id: 'hadeethenc-66512', grade: 'sahih' as const,
  intro: 'Daripada Ibnu Umar, beliau berkata:',
  textMs: 'Daripada Ibnu Umar, beliau berkata: Islam itu dibina atas lima perkara.',
  textEn: 'Ibn Umar reported: Islam is built upon five.',
  introEn: 'Ibn Umar reported:',
  textAr: 'بني الإسلام على خمس',
  attribution: 'Muttafaq alaih', attributionLong: 'Riwayat al-Bukhari dan Muslim', credit: 'HadeethEnc.com' as const,
};
const OWN = { id: 'own-1', attribution: 'Riwayat Muslim', textAr: 'الدين النصيحة', textMs: 'Agama itu nasihat.' };
const hadisCard = (r: ReturnType<typeof render>) => section(r).querySelector('[data-card="hadis"]')!;

describe('hadis card: the translation follows the TV language', () => {
  it('BM shows the Malay text', () => {
    const card = hadisCard(show(fixture({ hadisToday: [PROVIDER] }), 'hadis', 'ms'));
    expect(card.textContent).toContain('Islam itu dibina');
    expect(card.textContent).not.toContain('built upon five');
  });

  it('English shows the English text with its opening sentence, never the Malay', () => {
    const card = hadisCard(show(fixture({ hadisToday: [PROVIDER] }), 'hadis', 'en'));
    expect(card.textContent).toContain('Islam is built upon five.');
    expect(card.querySelector('.hadis-intro')!.textContent).toContain('Ibn Umar reported:');
    expect(card.textContent).not.toContain('Islam itu dibina');
    expect(card.querySelector('.hadis-credit')!.textContent).toBe('Source: HadeethEnc.com');
  });

  it('English with no English text shows the Arabic alone, even when Tetapan hides the Arabic, and never the Malay', () => {
    const { textEn: _t, introEn: _i, ...noEn } = PROVIDER;
    const on = hadisCard(show(fixture({ hadisToday: [noEn] }), 'hadis', 'en'));
    expect(on.querySelector('[dir="rtl"]')!.textContent).toContain('بني الإسلام');
    expect(on.textContent).not.toContain('Islam itu dibina');
    expect(on.querySelector('.hadis-ms')).toBeNull();
    cleanup();
    const off = hadisCard(show(fixture({ hadisToday: [noEn] }), 'hadis', 'en', { settings: { hadis: { showArabic: false } } }));
    expect(off.querySelector('[dir="rtl"]')!.textContent).toContain('بني الإسلام');
    expect(off.textContent).not.toContain('Islam itu dibina');
  });

  it('Arabic shows the Arabic text only, for a HadeethEnc hadis and for an own one that has Arabic', () => {
    const p = hadisCard(show(fixture({ hadisToday: [PROVIDER] }), 'hadis', 'ar'));
    expect(p.querySelector('[dir="rtl"]')!.textContent).toContain('بني الإسلام');
    expect(p.textContent).not.toContain('Islam itu dibina');
    expect(p.textContent).not.toContain('built upon five');
    cleanup();
    const o = hadisCard(show(fixture({ hadisToday: [OWN] }), 'hadis', 'ar'));
    expect(o.querySelector('[dir="rtl"]')!.textContent).toContain('الدين النصيحة');
    expect(o.textContent).not.toContain('Agama itu nasihat');
  });

  it('the attribution is all Arabic on an Arabic TV: HadeethEnc own Arabic line, collectors of an own hadis mapped', () => {
    const p = hadisCard(show(fixture({ hadisToday: [{ ...PROVIDER, attributionAr: 'متفق عليه' }] }), 'hadis', 'ar'));
    expect(p.querySelector('.hadis-attr')!.textContent).toBe('متفق عليه');
    cleanup();
    const o = hadisCard(show(fixture({ hadisToday: [{ ...OWN, attribution: 'Riwayat al-Bukhari dan Muslim' }] }), 'hadis', 'ar'));
    expect(o.querySelector('.hadis-attr')!.textContent).toBe('رواه البخاري و مسلم');
    cleanup();
    const x = hadisCard(show(fixture({ hadisToday: [{ ...OWN, attribution: 'Riwayat Syeikh Fulan' }] }), 'hadis', 'ar'));
    expect(x.querySelector('.hadis-attr')!.textContent).toBe('رواه Syeikh Fulan');
  });

  it('BM and English attributions are unchanged, whatever attributionAr says', () => {
    const h = { ...PROVIDER, attributionAr: 'متفق عليه' };
    expect(hadisCard(show(fixture({ hadisToday: [h] }), 'hadis', 'ms')).querySelector('.hadis-attr')!.textContent).toBe('Muttafaq alaih (al-Bukhari dan Muslim)');
    cleanup();
    expect(hadisCard(show(fixture({ hadisToday: [h] }), 'hadis', 'en')).querySelector('.hadis-attr')!.textContent).toBe('Agreed upon (al-Bukhari and Muslim)');
  });

  it('hadisAttributionFor guards both spellings of Abu Dawood, never inside a longer word', () => {
    expect(hadisAttributionFor('Riwayat Abu Dawood', 'ar')).toBe('رواه أبو داود');
    expect(hadisAttributionFor('Riwayat Abu Daud', 'ar')).toBe('رواه أبو داود');
    expect(hadisAttributionFor('Riwayat XAbu Dawood', 'ar')).toBe('رواه XAbu Dawood');
    expect(hadisAttributionFor('Riwayat Abu Dawoodx', 'ar')).toBe('رواه Abu Dawoodx');
    expect(hadisAttributionFor('Riwayat Abu Daudx', 'ar')).toBe('رواه Abu Daudx');
    expect(hadisAttributionFor('Riwayat XAbu Daud', 'ar')).toBe('رواه XAbu Daud');
  });

  it('hadisAttributionFor maps the collectors on Arabic only', () => {
    expect(hadisAttributionFor('Riwayat Ahmad, Abu Daud dan al-Nasai', 'ar')).toBe('رواه أحمد, أبو داود و النسائي');
    expect(hadisAttributionFor('Riwayat al-Tirmizi dan Ibnu Majah', 'ar')).toBe('رواه الترمذي و ابن ماجه');
    expect(hadisAttributionFor('Riwayat Malik', 'ar')).toBe('رواه مالك');
    expect(hadisAttributionFor('Riwayat Ahmad', 'en')).toBe('Narrated by Ahmad');
    expect(hadisAttributionFor('Riwayat Ahmad', 'ms')).toBe('Riwayat Ahmad');
  });

  it('an own hadis keeps its own text where there is no other: English TV, and an Arabic TV when it has no Arabic', () => {
    const en = hadisCard(show(fixture({ hadisToday: [OWN] }), 'hadis', 'en'));
    expect(en.textContent).toContain('Agama itu nasihat.');
    cleanup();
    const { textAr: _a, ...noAr } = OWN;
    const ar = hadisCard(show(fixture({ hadisToday: [noAr] }), 'hadis', 'ar'));
    expect(ar.textContent).toContain('Agama itu nasihat.');
  });
});
