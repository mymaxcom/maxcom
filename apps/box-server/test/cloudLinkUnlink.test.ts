import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { runCloudLink } from '../src/cli/cloudLink.ts';
import { openDb } from '../src/db.ts';

const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

describe('cloud-link unlink', () => {
  it('forgets the owed pictures of the old link too, and keeps unrelated state', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'unlink-'));
    dirs.push(dir);
    const dbPath = join(dir, 'box.db');
    const db = openDb(dbPath);
    const put = db.prepare('INSERT OR REPLACE INTO sync_state (key, value) VALUES (?, ?)');
    for (const k of ['linked', 'owe_up/abc', 'owe_down/def', 'photo_up/keep', 'other']) put.run(k, '1');
    db.close();
    const code = await runCloudLink(['--data', dir, '--db', dbPath, 'unlink'], { out: () => undefined, err: () => undefined });
    expect(code).toBe(0);
    const after = openDb(dbPath);
    const keys = (after.prepare('SELECT key FROM sync_state ORDER BY key').all() as Array<{ key: string }>).map((r) => r.key);
    after.close();
    expect(keys.filter((k) => k.startsWith('owe_') || k === 'linked')).toEqual([]);
    expect(keys).toEqual(expect.arrayContaining(['other', 'photo_up/keep']));
  });
});
