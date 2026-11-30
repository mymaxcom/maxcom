import { describe, expect, it } from 'vitest';
import { FEATURES, fieldMeta, resolveSettings, validateFeatureSettings } from '../../src/index.ts';

describe('kuliahCard import settings', () => {
  it('registry defaults: gap 15 minutes, rounding 5 minutes', () => {
    expect(FEATURES.find((f) => f.key === 'kuliahCard')!.defaults).toMatchObject({ importGapMinutes: 15, importRoundMinutes: 5 });
    const s = resolveSettings({});
    expect(s.kuliahCard).toMatchObject({ importGapMinutes: 15, importRoundMinutes: 5, daysAhead: 7, durationSeconds: 15, order: 1 });
  });

  it('keeps a stored value and fills a missing one from the default', () => {
    const s = resolveSettings({ kuliahCard: { importGapMinutes: 30 } });
    expect(s.kuliahCard).toMatchObject({ importGapMinutes: 30, importRoundMinutes: 5 });
  });

  it('importGapMinutes accepts 5 to 45 whole minutes only', () => {
    for (const ok of [5, 15, 45]) expect(validateFeatureSettings('kuliahCard', { importGapMinutes: ok }).ok).toBe(true);
    for (const bad of [4, 46, 0, 120, 7.5, '15', null]) {
      expect(validateFeatureSettings('kuliahCard', { importGapMinutes: bad }).ok).toBe(false);
    }
  });

  it('importRoundMinutes accepts 0, 5 and 10 only', () => {
    for (const ok of [0, 5, 10]) expect(validateFeatureSettings('kuliahCard', { importRoundMinutes: ok }).ok).toBe(true);
    for (const bad of [1, 15, -5, '5', 5.5, null]) {
      expect(validateFeatureSettings('kuliahCard', { importRoundMinutes: bad }).ok).toBe(false);
    }
  });

  it('field metadata offers a slider for the gap and chips for the rounding, both visible', () => {
    expect(fieldMeta('kuliahCard', 'importGapMinutes')).toMatchObject({ ui: 'slider', min: 5, max: 45, step: 5, unit: 'minit' });
    expect(fieldMeta('kuliahCard', 'importRoundMinutes')).toMatchObject({ ui: 'chips', choices: [0, 5, 10] });
    expect(fieldMeta('kuliahCard', 'importGapMinutes')?.hidden).not.toBe(true);
    expect(fieldMeta('kuliahCard', 'importRoundMinutes')?.hidden).not.toBe(true);
    expect(fieldMeta('kuliahCard', 'durationSeconds')).toBeDefined();
  });
});
