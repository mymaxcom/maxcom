import { describe, expect, it } from 'vitest';
import { STRINGS, daysLeftLabel, timesLabel } from '../src/i18n.ts';

// Kiosk language plumbing (operator decision 2026-11-03: plumbing now, more languages later).
// Every language table must carry exactly the same keys, with real text, in plain characters.

const ms = STRINGS.ms;
const en = STRINGS.en;
const FORBIDDEN = /[—–≈→←↔⇒⇐⟶⟵]/u;

/** Placeholders like {prayer}, sorted, so both languages must use the same variables. */
const vars = (s: string): string[] => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!).sort();

describe('kiosk i18n tables', () => {
  it('every ms key exists in en', () => {
    const missing = Object.keys(ms).filter((k) => !(k in en));
    expect(missing).toEqual([]);
  });

  it('every en key exists in ms', () => {
    const missing = Object.keys(en).filter((k) => !(k in ms));
    expect(missing).toEqual([]);
  });

  it('has no empty values', () => {
    for (const [lang, table] of Object.entries(STRINGS)) {
      const empty = Object.entries(table)
        .filter(([, v]) => typeof v !== 'string' || v.trim() === '')
        .map(([k]) => `${lang}.${k}`);
      expect(empty).toEqual([]);
    }
  });

  it('has no em dash, en dash, approximately sign or arrow characters', () => {
    for (const [lang, table] of Object.entries(STRINGS)) {
      const bad = Object.entries(table)
        .filter(([k, v]) => FORBIDDEN.test(k) || FORBIDDEN.test(v))
        .map(([k]) => `${lang}.${k}`);
      expect(bad).toEqual([]);
    }
  });

  it('uses the same {placeholders} in both languages', () => {
    const differ = Object.keys(ms)
      .filter((k) => k in en && vars(ms[k]!).join(',') !== vars(en[k]!).join(','))
      .map((k) => `${k}: ms ${vars(ms[k]!)} vs en ${vars(en[k]!)}`);
    expect(differ).toEqual([]);
  });
});

// W14: Arabic is a full third TV language. Every key of every language is in every other language.
describe('kiosk i18n tables: every language has every key', () => {
  const langs = Object.keys(STRINGS) as (keyof typeof STRINGS)[];

  it('the TV languages are ms, en and ar', () => {
    expect([...langs].sort()).toEqual(['ar', 'en', 'ms']);
  });

  it('no key is missing in any language', () => {
    const all = new Set(langs.flatMap((l) => Object.keys(STRINGS[l])));
    const missing = langs.flatMap((l) => [...all].filter((k) => !(k in STRINGS[l])).map((k) => `${l}.${k}`));
    expect(missing).toEqual([]);
  });

  it('Arabic uses the same {placeholders} (the pairing line names the menu path as a value)', () => {
    const ar = STRINGS.ar;
    const differ = Object.keys(ms)
      .filter((k) => k !== 'pairInstruction' && vars(ms[k]!).join(',') !== vars(ar[k]!).join(','))
      .map((k) => `${k}: ms ${vars(ms[k]!)} vs ar ${vars(ar[k]!)}`);
    expect(differ).toEqual([]);
    expect(vars(ar.pairInstruction!)).toEqual(['path']);
  });

  it('Arabic text is Arabic: every string has Arabic letters except product names and codes', () => {
    // liveNow: the live badge reads LIVE in every language, on the phone and the TV.
    const LATIN_OK = new Set(['tabungQrName', 'netEthernet', 'netWifi', 'liveNow']);
    const notArabic = Object.entries(STRINGS.ar)
      .filter(([k, v]) => !LATIN_OK.has(k) && !/[\u0600-\u06FF]/.test(v))
      .map(([k]) => k);
    expect(notArabic).toEqual([]);
  });
});

describe('daysLeftLabel: the word after the day count fits the number', () => {
  it('English has a singular', () => {
    expect(daysLeftLabel(1, 'en')).toBe('day to go');
    expect(daysLeftLabel(2, 'en')).toBe('days to go');
    expect(daysLeftLabel(30, 'en')).toBe('days to go');
  });
  it('Malay has one form', () => {
    for (const n of [1, 2, 7, 40]) expect(daysLeftLabel(n, 'ms')).toBe('hari lagi');
  });
  it('Arabic picks singular, dual, plural (3 to 10) and accusative singular (11 and up)', () => {
    expect(daysLeftLabel(1, 'ar')).toBe('يوم متبقٍّ');
    expect(daysLeftLabel(2, 'ar')).toBe('يومان متبقيان');
    for (const n of [3, 7, 10, 103]) expect(daysLeftLabel(n, 'ar'), String(n)).toBe('أيام متبقية');
    for (const n of [11, 12, 25, 99, 111]) expect(daysLeftLabel(n, 'ar'), String(n)).toBe('يومًا متبقيًا');
  });
  it('Arabic 100, 101 and 102 follow the last part of the number: singular, singular, dual', () => {
    for (const n of [100, 101, 201]) expect(daysLeftLabel(n, 'ar'), String(n)).toBe('يوم متبقٍّ');
    for (const n of [102, 202]) expect(daysLeftLabel(n, 'ar'), String(n)).toBe('يومان متبقيان');
    expect(daysLeftLabel(0, 'ar')).toBe('أيام متبقية');
  });
});

describe('timesLabel: the word after a repeat count fits the number', () => {
  it('Malay and English have one form', () => {
    for (const n of [2, 3, 33]) {
      expect(timesLabel(n, 'ms')).toBe('kali');
      expect(timesLabel(n, 'en')).toBe('times');
    }
  });
  it('Arabic picks dual (2), plural (3 to 10) and singular (11 and up)', () => {
    expect(timesLabel(2, 'ar')).toBe('مرتان');
    for (const n of [3, 7, 10, 103]) expect(timesLabel(n, 'ar'), String(n)).toBe('مرات');
    for (const n of [11, 33, 99, 100, 101]) expect(timesLabel(n, 'ar'), String(n)).toBe('مرة');
    expect(timesLabel(102, 'ar')).toBe('مرتان');
  });
});
