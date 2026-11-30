import { describe, expect, it } from 'vitest';
import { cleanText, safeFileName } from '../../src/kuliahImport/index.ts';

describe('cleanText', () => {
  it('cleanText strips bidi overrides and zero width characters', () => {
    expect(cleanText('Ustaz\u202E Ahmad\u200B bin\u00AD Ali\u2066', 100)).toBe('Ustaz Ahmad bin Ali');
  });
  it('cleanText cuts by code points not by bytes', () => {
    expect(cleanText('\u{1F600}\u{1F600}\u{1F600}abc', 4)).toBe('\u{1F600}\u{1F600}\u{1F600}a');
    expect(Array.from(cleanText('x'.repeat(500), 60))).toHaveLength(60);
  });
  it('folds white space, removes line breaks and trims', () => {
    expect(cleanText('  Kuliah \n\n  Maghrib\t\r\n ', 50)).toBe('Kuliah Maghrib');
  });
  it('normalises to NFC', () => {
    expect(cleanText('e\u0301', 5)).toBe('\u00E9');
  });
  it('gives an empty string for a non string and never throws', () => {
    for (const v of [null, undefined, 5, {}, [], true]) expect(cleanText(v, 10)).toBe('');
  });
});

describe('safeFileName', () => {
  it('safeFileName keeps only the last path segment', () => {
    expect(safeFileName('C:\\Users\\x\\jadual (1).pdf')).toBe('jadual (1).pdf');
    expect(safeFileName('../../etc/passwd')).toBe('passwd');
  });
  it('safeFileName never returns a slash, a backslash or dots only', () => {
    for (const v of ['..', '.', '...', '/', '\\', '', '../..', null, 7]) {
      const n = safeFileName(v);
      expect(n).toBe('jadual');
      expect(n).not.toMatch(/[\\/]/);
    }
    expect(safeFileName('a<b>|c:*?.png')).toBe('a_b__c___.png');
  });
  it('cuts to the file name limit', () => {
    expect(Array.from(safeFileName('a'.repeat(300) + '.png')).length).toBeLessThanOrEqual(120);
  });
});
