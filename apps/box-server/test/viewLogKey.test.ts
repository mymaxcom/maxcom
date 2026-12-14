import { afterEach, describe, expect, it } from 'vitest';
import { mkdtempSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { openDb } from '../src/db.ts';
import { noteFinanceView } from '../src/finance/viewLog.ts';
import { isEntryModule } from '../src/cli/users.ts';

const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

describe('M15: finance view log de-duplication is per surau', () => {
  it('one session reading two surau within the window writes a row for each', () => {
    const dir = mkdtempSync(join(tmpdir(), 'vlog-'));
    dirs.push(dir);
    const db = openDb(join(dir, 'a.db'));
    const auth = { kind: 'user', userId: 'u1', deviceId: 'd1', roles: ['superadmin'], sessionId: 's1', ops: false } as never;
    const now = new Date('2026-12-11T08:00:00Z');
    noteFinanceView(db, auth, '/api/finance/report', now, 'u1', 'd1', 'surau-a');
    noteFinanceView(db, auth, '/api/finance/report', now, 'u1', 'd1', 'surau-b');
    noteFinanceView(db, auth, '/api/finance/report', now, 'u1', 'd1', 'surau-b');
    const n = Number(db.prepare("SELECT COUNT(*) AS n FROM change_log WHERE entity = 'finance:view'").get()!.n);
    db.close();
    expect(n).toBe(2);
  });
});

describe('O5: the command line runs when started through a junction', () => {
  it('isEntryModule is true for the real path and for a link to it', () => {
    const dir = mkdtempSync(join(tmpdir(), 'entry-'));
    dirs.push(dir);
    mkdirSync(join(dir, 'real'));
    const file = join(dir, 'real', 'users.ts');
    writeFileSync(file, '');
    symlinkSync(join(dir, 'real'), join(dir, 'current'), 'junction');
    const selfUrl = pathToFileURL(file).href;
    expect(isEntryModule(file, selfUrl)).toBe(true);
    expect(isEntryModule(join(dir, 'current', 'users.ts'), selfUrl)).toBe(true);
    expect(isEntryModule(join(dir, 'other.ts'), selfUrl)).toBe(false);
    expect(isEntryModule(undefined, selfUrl)).toBe(false);
  });
});
