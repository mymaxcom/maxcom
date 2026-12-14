import { mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { autoFramePath, createAutoFramePref } from '../src/live/framing/autoFramePref.ts';

const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});
const dir = (): string => {
  const d = mkdtempSync(join(tmpdir(), 'maxcom-autoframe-'));
  dirs.push(d);
  return d;
};

describe('the stored choice of the automatic framing', () => {
  it('is null until chosen, then kept across a restart, in a file of its own with no secret in it', () => {
    const d = dir();
    const a = createAutoFramePref(d);
    expect(a.get()).toBeNull();
    a.set(false);
    expect(a.get()).toBe(false);
    expect(createAutoFramePref(d).get()).toBe(false);
    a.set(true);
    expect(createAutoFramePref(d).get()).toBe(true);
    expect(JSON.parse(readFileSync(autoFramePath(d), 'utf8'))).toEqual({ version: 1, on: true });
  });
  it('a damaged or foreign file is never trusted', () => {
    const d = dir();
    mkdirSync(dirname(autoFramePath(d)), { recursive: true });
    for (const text of ['', '{', '[]', '{"version":2,"on":true}', '{"version":1,"on":"yes"}']) {
      writeFileSync(autoFramePath(d), text);
      expect(createAutoFramePref(d).get()).toBeNull();
    }
  });
  it('lives in memory with no data folder', () => {
    const a = createAutoFramePref(null);
    a.set(false);
    expect(a.get()).toBe(false);
  });
});
