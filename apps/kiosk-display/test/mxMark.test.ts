import { describe, expect, it } from 'vitest';
import { AR, tb, tl } from '../src/i18n-box.ts';
import type { BoxLang } from '../src/i18n-box.ts';
import { hasStandaloneMaxcom, splitMaxcom } from '../src/ui/mxMark.ts';
import type { MxPart } from '../src/ui/mxMark.ts';

/** Text with each mark written as "[M]" so a result reads as one line. */
const show = (s: string) => splitMaxcom(s).map((p: MxPart) => ('mark' in p ? '[M]' : p.text)).join('');

describe('splitMaxcom: the standalone name', () => {
  it('turns the name into a mark in the real strings of each language', () => {
    const want: Record<string, Partial<Record<BoxLang, string>>> = {
      pairUnreachable: { ms: 'Tidak dapat menghubungi [M]', en: 'Cannot reach [M]', ar: 'تعذّر الاتصال بجهاز [M]' },
      setupTitle: { ms: 'Sediakan [M] ini', en: 'Set up this [M]', ar: 'إعداد جهاز [M] هذا' },
      setupLead2: {
        ms: 'Internet tidak diperlukan. Telefon dan [M] ini mesti berada dalam rangkaian yang sama.',
        en: 'No internet needed. The phone and this [M] must be on the same network.',
        ar: 'لا حاجة إلى الإنترنت، لكن يجب أن يكون الهاتف وجهاز [M] هذا على الشبكة نفسها.',
      },
      recoveryHowLinked: { ms: '[M] ini dipautkan ke awan [M]', en: 'This [M] is linked to the [M] cloud', ar: 'جهاز [M] هذا مرتبط بسحابة [M]' },
      netServer: { ms: 'Pelayan [M]', en: '[M] server', ar: 'خادم [M]' },
      netCloud: { ms: 'Awan [M]', en: '[M] cloud', ar: 'سحابة [M]' },
    };
    for (const [key, byLang] of Object.entries(want)) {
      for (const [lang, expected] of Object.entries(byLang)) {
        expect(show(tb(key, lang as BoxLang)), `${key} ${lang}`).toBe(expected);
      }
    }
  });

  it('keeps the name as text inside a role name, in every language', () => {
    const text = [
      'Hubungi Pentadbir MAXCOM anda.',
      'Pentadbir MAXCOM memulihkan data daripada sandaran awan.',
      'Sila hubungi pemasang MAXCOM anda.',
      'Contact your MAXCOM Administrator.',
      'The MAXCOM Administrator restores the data from the cloud backup.',
      'Please contact your MAXCOM installer.',
      'تواصل مع مسؤول MAXCOM.',
      'يستعيد مسؤول MAXCOM البيانات من النسخة الاحتياطية السحابية.',
      'يُرجى التواصل مع مُركِّب MAXCOM.',
      'اطلب من المسؤول MAXCOM ذلك',
    ];
    for (const s of text) {
      expect(show(s), s).toBe(s);
      expect(hasStandaloneMaxcom(s)).toBe(false);
    }
  });

  it('keeps the name as text inside a product name', () => {
    for (const s of ['Pautkan MAXCOM Kiosk Box lain', 'Link another MAXCOM Kiosk Box', 'MAXCOM Kiosk Server is on', 'ربط MAXCOM Kiosk Box آخر']) {
      expect(show(s), s).toBe(s);
    }
    // the real product-name strings of the link screens stay text too
    for (const lang of ['ms', 'en', 'ar'] as const) {
      for (const k of ['linkQrTitle', 'linkDoneBody', 'linkMasterWord']) {
        const v = tl(k, lang);
        expect(v).toContain('MAXCOM Kiosk Box');
        expect(hasStandaloneMaxcom(v), `${k} ${lang}`).toBe(false);
      }
    }
  });

  it('shows the name that stands beside a Latin or Arabic word that is not a role', () => {
    expect(show('وجهاز MAXCOM هذا')).toBe('وجهاز [M] هذا');
    expect(show('تعذر الاتصال بـ MAXCOM الرئيسي منذ 12:00')).toBe('تعذر الاتصال بـ [M] الرئيسي منذ 12:00');
    expect(show('No contact with the main MAXCOM since 12:00 PM')).toBe('No contact with the main [M] since 12:00 PM');
    expect(show('Cannot reach MAXCOM.')).toBe('Cannot reach [M].');
    expect(show('MAXCOM')).toBe('[M]');
    expect(show('MAXCOM, MAXCOM')).toBe('[M], [M]');
  });

  it('keeps the name as text in an address, a file name, a code or a quoted menu name', () => {
    for (const s of ['https://maxcom.local', 'MAXCOM.exe', 'a-MAXCOM-box', 'MAXCOM2', 'xMAXCOM', 'id MAXCOM_01', 'Menu "MAXCOM"', 'قائمة «MAXCOM»', 'path/MAXCOM/x']) {
      expect(show(s), s).toBe(s);
    }
  });

  it('returns a string without the name unchanged, as one text part', () => {
    for (const s of ['', 'Network check', tb('setupSub', 'en'), tb('netEthernet', 'ms'), 'maxcom lowercase stays']) {
      expect(splitMaxcom(s)).toEqual([{ text: s }]);
    }
  });

  it('never loses or adds text: parts joined with the name give back the input, for every box string', () => {
    for (const lang of ['ms', 'en', 'ar'] as const) {
      const keys = Object.keys(AR);
      for (const k of keys) {
        const s = tb(k, lang);
        const joined = splitMaxcom(s).map((p) => ('mark' in p ? 'MAXCOM' : p.text)).join('');
        expect(joined, `${k} ${lang}`).toBe(s);
      }
    }
  });
});
