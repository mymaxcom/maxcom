import { describe, expect, it } from 'vitest';
import { liveInfoOff, resolveSettings } from '../src/index.ts';

describe('the live information switch', () => {
  it('is off only when the setting says so', () => {
    expect(liveInfoOff({ showStrip: false })).toBe(true);
    for (const s of [{ showStrip: true }, {}, null, undefined]) expect(liveInfoOff(s)).toBe(false);
    expect(liveInfoOff(resolveSettings({}).liveOnKiosk)).toBe(false);
  });
});
