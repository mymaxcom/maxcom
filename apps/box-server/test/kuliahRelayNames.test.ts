import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { safeFileName } from '@surau/core';
import { png, SURAU_A } from './support/kuliahImportRig.ts';
import { buildRelayWorld } from './support/kuliahRelayRig.ts';
import type { RelayWorld } from './support/kuliahRelayRig.ts';

/*
 * A file name with characters that the app's encoder leaves as they are but a URL parser re-encodes (apostrophe,
 * brackets, exclamation mark, star) must still upload through the box: the box signs exactly the path and query it
 * sends, and the cloud stores the name as it stores any upload (gate b2 quality finding 1).
 */
let w: RelayWorld;
beforeAll(async () => { w = await buildRelayWorld(); }, 120_000);
afterAll(async () => { await w?.close(); });

describe('upload names through the relay', () => {
  it("a name with an apostrophe, brackets, ! and * uploads and keeps its (tidied) name", async () => {
    const name = "Jadual Ustaz Ali's (Dis)!*.png";
    const up = await w.uploadBox(w.admin, png(), name);
    expect(up.status, JSON.stringify(up.json)).toBe(202);
    // the cloud tidies every file name the same way, relayed or not
    expect(up.json.job.fileName).toBe(safeFileName(name));
    const row = w.cloudDb.prepare('SELECT surau_id, file_name FROM kuliah_import_jobs WHERE id = ?').get(String(up.json.job.id))!;
    expect(row).toMatchObject({ surau_id: SURAU_A, file_name: safeFileName(name) });
  });
});
