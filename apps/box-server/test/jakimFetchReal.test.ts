import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { EsolatError, fetchJakimYear } from '../src/jakimFetch.ts';

// Both answers were taken from the live e-Solat service on 2026-12-09 for zone SGR01 with the same POST
// the code sends (datestart/dateend), so the parser is proven against the real shape, not a made-up one.
const read = (name: string): string => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');
const answering = (body: string): { impl: typeof fetch; calls: Array<{ url: string; init: RequestInit }> } => {
  const calls: Array<{ url: string; init: RequestInit }> = [];
  const impl = (async (url: string, init: RequestInit) => {
    calls.push({ url: String(url), init });
    return new Response(body, { status: 200, headers: { 'content-type': 'application/json' } });
  }) as unknown as typeof fetch;
  return { impl, calls };
};

describe('e-Solat, real answers of the live service (SGR01)', () => {
  it('a published year (2026) parses to every day, in the form the code sends', async () => {
    const f = answering(read('esolat-sgr01-2026.json'));
    const days = await fetchJakimYear('SGR01', 2026, f.impl);
    expect(days).toHaveLength(365);
    expect(days[0]!.date).toBe('2026-01-01');
    expect(days[364]!.date).toBe('2026-12-31');
    expect(f.calls[0]!.init.method).toBe('POST');
    expect(f.calls[0]!.init.body).toBe('datestart=2026-01-01&dateend=2026-12-31');
    expect(f.calls[0]!.url).toContain('period=duration&zone=SGR01');
  });

  it('a year not published yet (2027) is the NO_RECORD error, with HTTP 200 and a text in the data list', async () => {
    const f = answering(read('esolat-sgr01-2027-no-record.json'));
    const err = await fetchJakimYear('SGR01', 2027, f.impl).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(EsolatError);
    expect((err as EsolatError).code).toBe('esolat_no_record');
    expect((err as EsolatError).detail).toEqual({ year: 2027, zone: 'SGR01' });
  });
});
