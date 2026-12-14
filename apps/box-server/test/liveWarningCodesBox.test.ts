import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { LIVE_WARNING_CODES } from '@surau/core';

const dir = join(import.meta.dirname, '..', 'src', 'live');

describe('every warning code the Box can answer is in the core table', () => {
  it('sessions.ts: the literals pushed to a warnings list, and the exported constants', () => {
    const text = readFileSync(join(dir, 'sessions.ts'), 'utf8');
    const literals = [...text.matchAll(/(?:out|warnings)\.push\('([a-z_0-9]+)'\)/g)].map((m) => m[1]!);
    expect(literals.length).toBeGreaterThan(10);
    for (const c of literals) expect(Object.prototype.hasOwnProperty.call(LIVE_WARNING_CODES, c), `${c} is not in LIVE_WARNING_CODES`).toBe(true);
    const consts = [...text.matchAll(/const [A-Z_]+ = '([a-z_0-9]+)';\s*(?:\/\/.*)?$/gm)].map((m) => m[1]!).filter((c) => /^(media_ports|no_video|kiosk_restored|reencode|camera_|controller|box_mic|server_busy|upload_behind|quality_lowered|tv_sound)/.test(c));
    expect(consts.length).toBeGreaterThan(5);
    for (const c of consts) expect(Object.prototype.hasOwnProperty.call(LIVE_WARNING_CODES, c), `${c} is not in LIVE_WARNING_CODES`).toBe(true);
  });
  it('sourceRoutes.ts: the warnings of the sources list', () => {
    const text = readFileSync(join(dir, 'sourceRoutes.ts'), 'utf8');
    const literals = [...text.matchAll(/warnings\.push\('([a-z_0-9]+)'\)/g)].map((m) => m[1]!);
    expect(literals).toEqual(expect.arrayContaining(['ingest_wrong_key', 'rtmp_after_live', 'rtmp_port_blocked']));
    for (const c of literals) expect(Object.prototype.hasOwnProperty.call(LIVE_WARNING_CODES, c), `${c} is not in LIVE_WARNING_CODES`).toBe(true);
  });
});
