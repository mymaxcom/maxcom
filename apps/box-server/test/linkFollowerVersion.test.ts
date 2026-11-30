import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createWorld, linkNewBox, until } from './support/twoBoxes.ts';
import type { TestBox, World } from './support/twoBoxes.ts';
import { DatabaseSync } from 'node:sqlite';
import { noteFollowerVersion, parseBoxVersion } from '../src/link/versionNote.ts';

let w: World;
beforeEach(() => {
  w = createWorld();
});
afterEach(async () => {
  await w.close();
});

const outcomeOf = (b: TestBox): string | null =>
  (b.app.surau.db.prepare("SELECT outcome FROM link_sessions WHERE kind = 'link' ORDER BY started_at DESC LIMIT 1").get()?.outcome as string | null | undefined) ?? null;
const storedVersion = (main: TestBox, deviceId: string): string =>
  String(main.app.surau.db.prepare('SELECT version FROM linked_boxes WHERE device_id = ?').get(deviceId)?.version);

/** One regular call of a follower to its main box: the TV token, and the version header when given. */
const followerCall = (main: TestBox, follower: TestBox, token: string, version?: string): Promise<{ status: number }> =>
  main.call('GET', '/api/kiosk/bundle', undefined, {
    as: null, from: follower.addr, headers: { cookie: `surau_kiosk=${token}`, ...(version === undefined ? {} : { 'x-box-version': version }) },
  });

async function linked(): Promise<{ a: TestBox; b: TestBox; token: string; deviceId: string }> {
  const a = await w.make(1);
  const b = await w.make(2, { setUp: false });
  await linkNewBox(a, b);
  await until(() => expect(outcomeOf(a)).toBe('linked'));
  const rec = b.app.link!.follow.read()!;
  return { a, b, token: rec.token, deviceId: rec.deviceId };
}

describe('the version of a linked box stays current', () => {
  it('a follower on a newer version is listed with it after its next regular call', async () => {
    const { a, b, token, deviceId } = await linked();
    storedVersionSet(a, deviceId, '2026.11.15');
    expect((await a.call('GET', '/api/boxes')).body.boxes[0].version).toBe('2026.11.15');
    expect((await followerCall(a, b, token, '2026.11.16')).status).toBe(200);
    expect(storedVersion(a, deviceId)).toBe('2026.11.16');
    expect((await a.call('GET', '/api/boxes')).body.boxes[0].version).toBe('2026.11.16');
  });

  it('an older follower that sends no version keeps the stored one', async () => {
    const { a, b, token, deviceId } = await linked();
    storedVersionSet(a, deviceId, '2026.11.15');
    expect((await followerCall(a, b, token)).status).toBe(200);
    expect(storedVersion(a, deviceId)).toBe('2026.11.15');
  });

  it('a bad version string is ignored', async () => {
    const { a, b, token, deviceId } = await linked();
    storedVersionSet(a, deviceId, '2026.11.15');
    for (const bad of ['', 'x', '2026.11', '2026.11.16; DROP TABLE linked_boxes', '2026.11.16 '.repeat(5), '1'.repeat(40), '20261.1.1']) {
      await followerCall(a, b, token, bad);
      expect(storedVersion(a, deviceId)).toBe('2026.11.15');
    }
    expect(parseBoxVersion(['2026.11.16'])).toBeNull();
  });

  it('a person or a box without the linked box token cannot change its row', async () => {
    const { a, b, token, deviceId } = await linked();
    storedVersionSet(a, deviceId, '2026.11.15');
    // a signed-in person (admin token) names a version
    await a.call('GET', '/api/boxes', undefined, { headers: { 'x-box-version': '2030.1.1' } });
    // no credentials at all, and a wrong cookie
    await a.call('GET', '/api/kiosk/bundle', undefined, { as: null, from: b.addr, headers: { 'x-box-version': '2030.1.1' } });
    await followerCall(a, b, 'A'.repeat(43), '2030.1.1');
    expect(storedVersion(a, deviceId)).toBe('2026.11.15');
    // the real token still works
    await followerCall(a, b, token, '2026.11.16');
    expect(storedVersion(a, deviceId)).toBe('2026.11.16');
  });

  it('another linked box changes only its own row', async () => {
    const { a, b, token, deviceId } = await linked();
    const c = await w.make(3, { setUp: false });
    await linkNewBox(a, c);
    await until(() => expect(c.app.link!.follow.read()).not.toBeNull());
    const rc = c.app.link!.follow.read()!;
    storedVersionSet(a, deviceId, '2026.11.15');
    storedVersionSet(a, rc.deviceId, '2026.11.15');
    await followerCall(a, c, rc.token, '2026.11.16');
    expect(storedVersion(a, rc.deviceId)).toBe('2026.11.16');
    expect(storedVersion(a, deviceId)).toBe('2026.11.15');
    void b;
    void token;
  });
});

describe('the same version again costs no write', () => {
  it('two calls with the same version make one write: the second never touches the row', async () => {
    const { a, b, token, deviceId } = await linked();
    storedVersionSet(a, deviceId, '2026.11.15');
    await followerCall(a, b, token, '2026.11.16');
    expect(storedVersion(a, deviceId)).toBe('2026.11.16');
    // changed behind the process's back: a second call with the same version leaves it alone (no write), a new version writes
    storedVersionSet(a, deviceId, '2026.11.14');
    await followerCall(a, b, token, '2026.11.16');
    expect(storedVersion(a, deviceId)).toBe('2026.11.14');
    await followerCall(a, b, token, '2026.11.17');
    expect(storedVersion(a, deviceId)).toBe('2026.11.17');
  });

  it('a version the row already holds is remembered too, and a missing row is not', () => {
    const db = new DatabaseSync(':memory:');
    db.exec('CREATE TABLE linked_boxes (device_id TEXT PRIMARY KEY, version TEXT, removed_at TEXT)');
    const auth = { kind: 'kiosk', via: 'cookie', deviceId: 'd1' };
    noteFollowerVersion(db, auth, '2026.11.16'); // no row yet: nothing remembered
    db.prepare("INSERT INTO linked_boxes (device_id, version) VALUES ('d1', '2026.11.15')").run();
    noteFollowerVersion(db, auth, '2026.11.16');
    expect(db.prepare("SELECT version FROM linked_boxes WHERE device_id = 'd1'").get()).toEqual({ version: '2026.11.16' });
    db.prepare("UPDATE linked_boxes SET version = '2026.11.1' WHERE device_id = 'd1'").run();
    noteFollowerVersion(db, auth, '2026.11.16');
    expect(db.prepare("SELECT version FROM linked_boxes WHERE device_id = 'd1'").get()).toEqual({ version: '2026.11.1' });
    db.close();
  });

  it('the memory is bounded: after 500 other boxes the first one is written again', () => {
    const db = new DatabaseSync(':memory:');
    db.exec('CREATE TABLE linked_boxes (device_id TEXT PRIMARY KEY, version TEXT, removed_at TEXT)');
    const ins = db.prepare("INSERT INTO linked_boxes (device_id, version) VALUES (?, '2026.11.1')");
    for (let i = 0; i < 600; i += 1) ins.run(`d${i}`);
    const note = (i: number): void => noteFollowerVersion(db, { kind: 'kiosk', via: 'cookie', deviceId: `d${i}` }, '2026.11.16');
    for (let i = 0; i < 600; i += 1) note(i);
    const v = (i: number): unknown => (db.prepare('SELECT version FROM linked_boxes WHERE device_id = ?').get(`d${i}`) as { version: string }).version;
    db.prepare("UPDATE linked_boxes SET version = '2026.11.2'").run();
    note(0); // forgotten: written again
    note(599); // still remembered: left alone
    expect(v(0)).toBe('2026.11.16');
    expect(v(599)).toBe('2026.11.2');
    db.close();
  });
});

function storedVersionSet(main: TestBox, deviceId: string, v: string): void {
  main.app.surau.db.prepare('UPDATE linked_boxes SET version = ? WHERE device_id = ?').run(v, deviceId);
}
