import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CAMERA_PASSWORD_MASK } from '@surau/core';
import { openSecret, sealSecret } from '../src/auth/crypto.ts';
import { loadBoxKey } from '../src/auth/secrets.ts';
import { CameraError, CameraStore, deriveCameraKey } from '../src/live/camera.ts';
import { SourceStore } from '../src/live/sourceStore.ts';
import type { SourceRecord } from '../src/live/sourceStore.ts';
import { STORE_ITEMS } from '../src/link/setAside.ts';

const CAM = 'rtsp://admin:s3cretPass@10.168.1.20:554/stream1';
const CAM2 = 'rtsp://10.168.1.21:554/live';
const BOX = ['10.168.1.5'];
const T0 = new Date('2026-12-08T10:00:00.000Z');

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'sourcestore-'));
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

const listPath = (): string => join(dir, 'secret', 'live-sources.json');
const mirrorPath = (): string => join(dir, 'secret', 'live-camera.json');
const mk = (o: ConstructorParameters<typeof SourceStore>[1] = {}): SourceStore => new SourceStore(dir, { boxIps: BOX, now: () => T0, ...o });
const legacy = (): CameraStore => new CameraStore(dir, { boxIps: BOX, now: () => T0 });
const aKey = (): Buffer => deriveCameraKey(loadBoxKey(dir));
const readList = (): { v: number; sources: SourceRecord[]; legacyStamp: string | null } => JSON.parse(openSecret(aKey(), readFileSync(listPath(), 'utf8').trim()));
const asides = (): string[] => readdirSync(join(dir, 'secret')).filter((n) => n.startsWith('live-sources.damaged'));

function seedOld(url = CAM): void {
  legacy().save({ url });
}
const ok = { result: { code: 'ok' as const, ok: true, at: T0.toISOString(), hasAudio: true, codecs: ['H264', 'G711'], transport: 'tcp' as const } };

function fails(fn: () => unknown): CameraError {
  try {
    fn();
  } catch (e) {
    expect(e).toBeInstanceOf(CameraError);
    return e as CameraError;
  }
  throw new Error('expected a CameraError');
}

describe('upgrade from the single camera', () => {
  it('imports the old single camera as source external and leaves the old file', () => {
    seedOld();
    legacy().setLastTest(ok.result);
    legacy().setControl({ enabled: true, protocol: 'onvif', profile: { zoom: true, preset: false } } as never);
    const before = readFileSync(mirrorPath());
    const s = mk();
    const all = s.list();
    expect(all).toHaveLength(1);
    const e = all[0]!;
    expect(e).toMatchObject({ id: 'external', name: 'Kamera', kind: 'ipCamera', type: 'rtsp', mode: 'pull', enabled: true });
    expect(e.camera?.url).toBe(CAM);
    expect(e.lastTest?.code).toBe('ok');
    expect(e.camera?.control?.enabled).toBe(true);
    expect(readFileSync(mirrorPath()).equals(before)).toBe(true);
    // reading never writes the new file
    expect(existsSync(listPath())).toBe(false);
  });

  it('takes the enabled flag of the old feature setting', () => {
    seedOld();
    expect(mk({ legacyEnabled: () => false }).get('external')?.enabled).toBe(false);
  });

  it('carries "password needed" of the old record', () => {
    legacy().save({ url: 'rtsp://admin@10.168.1.20:554/stream1' }, { passwordNeeded: true });
    expect(mk().get('external')?.secretNeeded).toBe(true);
  });

  it('a new box with no file has an empty list', () => {
    const s = mk();
    expect(s.list()).toEqual([]);
    expect(s.get('external')).toBeNull();
    expect(existsSync(listPath())).toBe(false);
    expect(existsSync(mirrorPath())).toBe(false);
  });

  it('the old camera keeps its name and enabled flag after a later import of the same file', () => {
    seedOld();
    const s = mk();
    s.update('external', { name: 'Kamera Utama', enabled: false });
    const again = mk();
    expect(again.get('external')).toMatchObject({ name: 'Kamera Utama', enabled: false });
  });
});

describe('the legacy mirror', () => {
  it('saving source external rewrites live-camera.json in the old format', () => {
    seedOld();
    const s = mk();
    s.setControl('external', { enabled: true, protocol: 'onvif', profile: { zoom: true, preset: false } } as never);
    s.update('external', { url: 'rtsp://admin:newPass@10.168.1.20:554/other' });
    const plain = legacy();
    expect(plain.get()).toMatchObject({ url: 'rtsp://admin:newPass@10.168.1.20:554/other' });
    // same host: the opt-in is kept; the address changed: the old test result is gone
    expect(plain.getMasked().control.enabled).toBe(true);
    expect(plain.lastTest).toBeNull();
    s.setLastTest('external', ok.result);
    expect(plain.lastTest?.code).toBe('ok');
    expect(plain.getMasked().url).toContain(CAMERA_PASSWORD_MASK);
  });

  it('the first write of source external also writes the list with the mirror stamp', () => {
    seedOld();
    const s = mk();
    s.create({ name: 'Laptop', kind: 'laptop', type: 'rtmp' });
    const f = readList();
    expect(f.v).toBe(1);
    expect(f.legacyStamp).toMatch(/^[0-9a-f]{64}$/);
    expect(f.sources.map((x) => x.id)[0]).toBe('external');
  });

  it('removing source external deletes live-camera.json and keeps the others', () => {
    seedOld();
    const s = mk();
    const lap = s.create({ name: 'Laptop', kind: 'laptop', type: 'rtmp' });
    expect(s.remove('external')).toBe(true);
    expect(existsSync(mirrorPath())).toBe(false);
    expect(s.list().map((x) => x.id)).toEqual([lap.id]);
    expect(mk().list().map((x) => x.id)).toEqual([lap.id]);
    expect(s.remove('external')).toBe(false);
  });

  it('an old build\'s edit of live-camera.json wins on the next load', () => {
    seedOld();
    const s = mk();
    s.update('external', { name: 'Kamera Utama' });
    const lap = s.create({ name: 'Laptop', kind: 'laptop', type: 'rtmp' });
    // the old build edits the camera
    legacy().save({ url: 'rtsp://admin:oldBuild@10.168.1.30:554/x' });
    const n = mk();
    expect(n.get('external')?.camera?.url).toBe('rtsp://admin:oldBuild@10.168.1.30:554/x');
    expect(n.get('external')?.name).toBe('Kamera Utama');
    expect(n.get(lap.id)).not.toBeNull();
    // the same instance sees it at once, with no restart
    legacy().save({ url: 'rtsp://admin:again@10.168.1.31:554/x' });
    expect(s.get('external')?.camera?.url).toBe('rtsp://admin:again@10.168.1.31:554/x');
  });

  it('an old build\'s delete removes source external only', () => {
    seedOld();
    const s = mk();
    const lap = s.create({ name: 'Laptop', kind: 'laptop', type: 'rtmp' });
    legacy().clear();
    const n = mk();
    expect(n.get('external')).toBeNull();
    expect(n.list().map((x) => x.id)).toEqual([lap.id]);
  });

  it('downgrade, edit, upgrade again: the camera comes back and nothing else is lost', () => {
    seedOld();
    const s = mk();
    const lap = s.create({ name: 'Laptop', kind: 'laptop', type: 'rtmp' });
    const key = s.get(lap.id)!.key;
    legacy().clear();
    mk(); // upgrade with the camera gone
    legacy().save({ url: CAM2 });
    const n = mk();
    expect(n.get('external')?.camera?.url).toBe(CAM2);
    expect(n.get(lap.id)?.key).toBe(key);
    // a write after that keeps the same state
    n.create({ name: 'Satu Lagi', kind: 'pushCamera', type: 'srt' });
    expect(mk().list()).toHaveLength(3);
    expect(legacy().get()?.url).toBe(CAM2);
  });

  it('a camera saved by the old build when the list has none appears as external', () => {
    const s = mk();
    s.create({ name: 'Laptop', kind: 'laptop', type: 'rtmp' });
    legacy().save({ url: CAM2 });
    expect(mk().list().map((x) => x.id)).toEqual(['external', expect.stringMatching(/^s[a-z0-9]{8}$/)]);
  });

  it('a name already taken does not stop the import of the old camera', () => {
    const s = mk();
    s.create({ name: 'kamera', kind: 'laptop', type: 'rtmp' });
    legacy().save({ url: CAM2 });
    const names = mk().list().map((x) => x.name.toLowerCase());
    expect(new Set(names).size).toBe(2);
  });
});

describe('a crash between the two files', () => {
  it('after the mirror, before the list: the new address is the result', () => {
    seedOld();
    const s = mk();
    s.create({ name: 'Laptop', kind: 'laptop', type: 'rtmp' });
    const crashing = mk({
      afterMirror: () => {
        throw new Error('power cut');
      },
    });
    expect(() => crashing.update('external', { url: CAM2 })).toThrow('power cut');
    // the list still holds the old address, the mirror holds the new one
    expect(readList().sources.find((x) => x.id === 'external')?.camera?.url).toBe(CAM);
    const n = mk();
    expect(n.get('external')?.camera?.url).toBe(CAM2);
    expect(n.list()).toHaveLength(2);
    expect(legacy().get()?.url).toBe(CAM2);
    // and the next write puts the list right
    n.update('external', { name: 'Kamera 2' });
    expect(readList().sources.find((x) => x.id === 'external')?.camera?.url).toBe(CAM2);
  });

  it('a removal after the mirror is gone, before the list: external stays removed, others kept', () => {
    seedOld();
    const s = mk();
    const lap = s.create({ name: 'Laptop', kind: 'laptop', type: 'rtmp' });
    const crashing = mk({
      afterMirror: () => {
        throw new Error('power cut');
      },
    });
    expect(() => crashing.remove('external')).toThrow('power cut');
    expect(existsSync(mirrorPath())).toBe(false);
    const n = mk();
    expect(n.get('external')).toBeNull();
    expect(n.list().map((x) => x.id)).toEqual([lap.id]);
  });

  it('a crash before anything is written leaves the old state', () => {
    seedOld();
    const s = mk();
    s.create({ name: 'Laptop', kind: 'laptop', type: 'rtmp' });
    const listBefore = readFileSync(listPath());
    const mirrorBefore = readFileSync(mirrorPath());
    // a refused edit writes nothing
    fails(() => s.update('external', { url: 'rtsp://8.8.8.8:554/x' }));
    expect(readFileSync(listPath()).equals(listBefore)).toBe(true);
    expect(readFileSync(mirrorPath()).equals(mirrorBefore)).toBe(true);
  });

  it('half-written temporary files are ignored and replaced', () => {
    seedOld();
    writeFileSync(`${listPath()}.tmp`, 'garbage');
    writeFileSync(`${mirrorPath()}.tmp`, 'garbage');
    const s = mk();
    expect(s.get('external')?.camera?.url).toBe(CAM);
    s.create({ name: 'Laptop', kind: 'laptop', type: 'rtmp' });
    s.update('external', { url: CAM2 });
    expect(mk().get('external')?.camera?.url).toBe(CAM2);
    expect(legacy().get()?.url).toBe(CAM2);
  });

  it('the list written alone (a source added) never touches the mirror', () => {
    seedOld();
    const before = readFileSync(mirrorPath());
    mk().create({ name: 'Laptop', kind: 'laptop', type: 'rtmp' });
    expect(readFileSync(mirrorPath()).equals(before)).toBe(true);
  });
});

describe('a damaged or unreadable list', () => {
  function withTwo(): { lapId: string; good: Buffer } {
    seedOld();
    const s = mk();
    const lap = s.create({ name: 'Laptop', kind: 'laptop', type: 'rtmp' });
    return { lapId: lap.id, good: readFileSync(listPath()) };
  }

  it('garbage in the list: the old camera still shows, the old file is untouched, nothing is written by reading', () => {
    withTwo();
    const mirrorBefore = readFileSync(mirrorPath());
    writeFileSync(listPath(), 'not a sealed file');
    const s = mk();
    expect(s.list().map((x) => x.id)).toEqual(['external']);
    expect(readFileSync(listPath(), 'utf8')).toBe('not a sealed file');
    expect(readFileSync(mirrorPath()).equals(mirrorBefore)).toBe(true);
    expect(asides()).toEqual([]);
  });

  it('the first write after damage keeps a copy of the damaged file and the old camera file', () => {
    const { good } = withTwo();
    const mirrorBefore = readFileSync(mirrorPath());
    const bad = Buffer.from(good.subarray(0, Math.floor(good.length / 2)));
    writeFileSync(listPath(), bad);
    const s = mk();
    s.create({ name: 'Tengah', kind: 'pushCamera', type: 'srt' });
    const kept = asides();
    expect(kept).toHaveLength(1);
    expect(readFileSync(join(dir, 'secret', kept[0]!)).equals(bad)).toBe(true);
    expect(readFileSync(mirrorPath()).equals(mirrorBefore)).toBe(true);
    expect(mk().list().map((x) => x.name)).toEqual(['Kamera', 'Tengah']);
  });

  it('a list sealed with another key is damaged, not deleted', () => {
    withTwo();
    const other = Buffer.alloc(32, 7);
    const foreign = sealSecret(other, JSON.stringify({ v: 1, sources: [], legacyStamp: null }));
    writeFileSync(listPath(), foreign);
    const s = mk();
    expect(s.get('external')).not.toBeNull();
    s.create({ name: 'Tengah', kind: 'pushCamera', type: 'srt' });
    expect(asides().map((n) => readFileSync(join(dir, 'secret', n), 'utf8'))).toContain(foreign);
  });

  it('one bad record does not hide the others, and the file is copied before it is rewritten', () => {
    const { lapId } = withTwo();
    const f = readList();
    const damaged = { ...f, sources: [...f.sources, { id: 'sbadbad01', name: 'x', kind: 'laptop', type: 'srt', mode: 'push' }] };
    const text = sealSecret(aKey(), JSON.stringify(damaged));
    writeFileSync(listPath(), text);
    const s = mk();
    expect(s.list().map((x) => x.id)).toEqual(['external', lapId]);
    s.setLastTest(lapId, ok.result);
    expect(asides().map((n) => readFileSync(join(dir, 'secret', n), 'utf8'))).toContain(text);
  });

  it('a list written by a newer build is read as the legacy file only and never overwritten', () => {
    withTwo();
    const newer = sealSecret(aKey(), JSON.stringify({ v: 2, sources: [], legacyStamp: null }));
    writeFileSync(listPath(), newer);
    const s = mk();
    expect(s.list().map((x) => x.id)).toEqual(['external']);
    const e = fails(() => s.create({ name: 'Tengah', kind: 'pushCamera', type: 'srt' }));
    expect(e.status).toBe(503);
    expect(readFileSync(listPath(), 'utf8')).toBe(newer);
  });

  it('an unreadable old camera file never removes the camera the list holds', () => {
    const { lapId } = withTwo();
    writeFileSync(mirrorPath(), 'broken');
    const s = mk();
    expect(s.get('external')?.camera?.url).toBe(CAM);
    s.setLastTest(lapId, ok.result);
    expect(mk().get('external')?.camera?.url).toBe(CAM);
  });

  it('a damaged list is copied once per damage, not once per write', () => {
    withTwo();
    writeFileSync(listPath(), 'junk');
    const s = mk();
    s.create({ name: 'A', kind: 'laptop', type: 'rtmp' });
    s.create({ name: 'B', kind: 'laptop', type: 'rtmp' });
    expect(asides()).toHaveLength(1);
  });
});

describe('limits and names', () => {
  it('the ninth source is refused with sources_full', () => {
    seedOld();
    const s = mk();
    for (let i = 0; i < 7; i++) s.create({ name: `Sumber ${i}`, kind: 'laptop', type: 'rtmp' });
    expect(s.list()).toHaveLength(8);
    const e = fails(() => s.create({ name: 'Kesembilan', kind: 'laptop', type: 'rtmp' }));
    expect(e).toMatchObject({ status: 409, code: 'sources_full' });
    expect(s.list()).toHaveLength(8);
  });

  it('an old app saving external on a box with eight other sources loses and damages nothing, now and on the next load', () => {
    const s = mk();
    for (let i = 0; i < 8; i++) s.create({ name: `Sumber ${i}`, kind: 'laptop', type: 'rtmp' });
    const keys = s.list().map((x) => x.key);
    expect(s.list()).toHaveLength(8);
    // the old build saves its camera again: nine entries, the old camera works
    seedOld();
    expect(mk().list()).toHaveLength(9);
    expect(mk().get('external')?.camera?.url).toBe(CAM);
    // a write, then a fresh load: still nine, nothing set aside, nothing lost
    const w = mk();
    const first = w.list().find((x) => x.id !== 'external')!;
    w.update(first.id, { name: 'Dinamakan semula' });
    const again = mk();
    expect(again.list()).toHaveLength(9);
    expect(again.list().filter((x) => x.id !== 'external').map((x) => x.key)).toEqual(keys);
    expect(asides()).toEqual([]);
    expect(readList().sources).toHaveLength(9);
    // a ninth cannot be added through the routes' store call
    expect(fails(() => again.create({ name: 'Lagi', kind: 'laptop', type: 'rtmp' }))).toMatchObject({ status: 409, code: 'sources_full' });
    // a later delete works, and then room is back only below eight
    expect(again.remove(first.id)).toBe(true);
    expect(mk().list()).toHaveLength(8);
    expect(fails(() => mk().create({ name: 'Lagi', kind: 'laptop', type: 'rtmp' }))).toMatchObject({ code: 'sources_full' });
    expect(mk().remove('external')).toBe(true);
    expect(mk().list()).toHaveLength(7);
    expect(asides()).toEqual([]);
    mk().create({ name: 'Lagi', kind: 'laptop', type: 'rtmp' });
    expect(mk().list()).toHaveLength(8);
  });

  it('two sources may not share a name ignoring case and spaces', () => {
    const s = mk();
    s.create({ name: 'Masjid Utama', kind: 'laptop', type: 'rtmp' });
    expect(fails(() => s.create({ name: '  masjid utama ', kind: 'laptop', type: 'rtmp' }))).toMatchObject({ status: 409, code: 'name_taken' });
    const other = s.create({ name: 'Dewan', kind: 'laptop', type: 'rtmp' });
    expect(fails(() => s.update(other.id, { name: 'MASJID UTAMA' })).code).toBe('name_taken');
    // its own name in another case is fine
    expect(s.update(other.id, { name: 'DEWAN' }).name).toBe('DEWAN');
  });

  it('a name is stored trimmed and refused when empty or too long', () => {
    const s = mk();
    expect(s.create({ name: '  Dewan  ', kind: 'laptop', type: 'rtmp' }).name).toBe('Dewan');
    expect(fails(() => s.create({ name: '   ', kind: 'laptop', type: 'rtmp' })).status).toBe(400);
    expect(fails(() => s.create({ name: 'x'.repeat(41), kind: 'laptop', type: 'rtmp' })).status).toBe(400);
  });

  it('refuses a kind that does not fit the type, an address on a push source, and a public address', () => {
    const s = mk();
    expect(fails(() => s.create({ name: 'A', kind: 'laptop', type: 'srt' })).status).toBe(400);
    expect(fails(() => s.create({ name: 'B', kind: 'laptop', type: 'rtmp', url: 'rtmp://10.168.1.9' })).status).toBe(400);
    const e = fails(() => s.create({ name: 'C', kind: 'ipCamera', type: 'rtsp', url: 'rtsp://8.8.8.8:554/x' }));
    expect(e).toMatchObject({ status: 400, code: 'bad_address' });
    expect(e.detail).toMatchObject({ reason: 'not_private' });
    expect(fails(() => s.create({ name: 'D', kind: 'ipCamera', type: 'rtsp' })).code).toBe('bad_address');
    expect(s.list()).toEqual([]);
  });

  it('the kind and the type of a saved source do not change', () => {
    const s = mk();
    const lap = s.create({ name: 'Laptop', kind: 'laptop', type: 'rtmp' });
    expect(fails(() => s.update(lap.id, { kind: 'pushCamera' })).status).toBe(400);
    expect(fails(() => s.update(lap.id, { type: 'srt' })).status).toBe(400);
    expect(fails(() => s.update('sabcdefgh', { name: 'X' })).status).toBe(404);
  });

  it('creates pull sources and keeps them in creation order after external', () => {
    const s = mk();
    const a = s.create({ name: 'Cam A', kind: 'ipCamera', type: 'rtsp', url: CAM2 });
    const b = s.create({ name: 'Cam B', kind: 'srtCamera', type: 'srt', url: 'srt://10.168.1.60:9000?passphrase=abcdefghij1234&streamid=live' });
    seedOld();
    expect(mk().list().map((x) => x.id)).toEqual(['external', a.id, b.id]);
    expect(b.mode).toBe('pull');
    expect(b.slot).toBeUndefined();
  });
});

describe('push sources', () => {
  it('a push source gets the lowest free slot and a 24 character key', () => {
    const s = mk();
    const a = s.create({ name: 'A', kind: 'laptop', type: 'rtmp' });
    const b = s.create({ name: 'B', kind: 'pushCamera', type: 'srt' });
    const c = s.create({ name: 'C', kind: 'laptop', type: 'rtmp' });
    expect([a.slot, b.slot, c.slot]).toEqual([1, 2, 3]);
    for (const r of [a, b, c]) expect(r.key).toMatch(/^[A-Za-z0-9]{24}$/);
    expect(a.passphrase).toBeUndefined();
    expect(b.passphrase).toMatch(/^[A-Za-z0-9]{16}$/);
    expect(a.mode).toBe('push');
    s.remove(a.id);
    const d = s.create({ name: 'D', kind: 'laptop', type: 'rtmp' });
    expect(d.slot).toBe(1);
    expect(d.key).not.toBe(a.key);
  });

  it('eight push sources use slots 1 to 8 once each', () => {
    const s = mk();
    const slots = Array.from({ length: 8 }, (_, i) => s.create({ name: `P${i}`, kind: 'laptop', type: 'rtmp' }).slot);
    expect([...slots].sort()).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it('rotateKey changes key and passphrase and nothing else', () => {
    const s = mk();
    const b = s.create({ name: 'B', kind: 'pushCamera', type: 'srt' });
    const r = s.rotateKey(b.id);
    expect(r.key).not.toBe(b.key);
    expect(r.passphrase).not.toBe(b.passphrase);
    expect(r.key).toMatch(/^[A-Za-z0-9]{24}$/);
    expect(r.passphrase).toMatch(/^[A-Za-z0-9]{16}$/);
    expect({ ...r, key: b.key, passphrase: b.passphrase }).toEqual(b);
    expect(mk().get(b.id)?.key).toBe(r.key);
    const lap = s.create({ name: 'L', kind: 'laptop', type: 'rtmp' });
    expect(s.rotateKey(lap.id).passphrase).toBeUndefined();
    expect(fails(() => s.rotateKey('external')).status).toBeGreaterThanOrEqual(400);
  });

  it('every new key is different and made with crypto randomness', () => {
    const s = mk();
    const keys = new Set<string>();
    const b = s.create({ name: 'B', kind: 'pushCamera', type: 'srt' });
    for (let i = 0; i < 50; i++) keys.add(s.rotateKey(b.id).key!);
    expect(keys.size).toBe(50);
    const src = readFileSync(fileURLToPath(new URL('../src/live/sourceStore.ts', import.meta.url)), 'utf8');
    expect(src).not.toContain('Math.random');
    expect(src).toContain('randomInt');
  });
});

describe('edits of a pull source', () => {
  it('an address with the dots keeps the stored password when host, port and path are unchanged', () => {
    seedOld();
    const s = mk();
    const masked = s.listMasked(() => 'unknown')[0]!.url;
    expect(masked).toContain(CAMERA_PASSWORD_MASK);
    s.update('external', { url: masked });
    expect(s.get('external')?.camera?.url).toBe(CAM);
  });

  it('an address with the dots and a changed host, port or path asks for the password again', () => {
    seedOld();
    const s = mk();
    for (const url of [`rtsp://admin:${CAMERA_PASSWORD_MASK}@10.168.1.99:554/stream1`, `rtsp://admin:${CAMERA_PASSWORD_MASK}@10.168.1.20:555/stream1`, `rtsp://admin:${CAMERA_PASSWORD_MASK}@10.168.1.20:554/other`]) {
      expect(fails(() => s.update('external', { url })).code).toBe('password_again');
    }
    expect(s.get('external')?.camera?.url).toBe(CAM);
  });

  it('the separate password box with the dots follows the same rule', () => {
    legacy().save({ url: 'rtsp://10.168.1.20:554/s1', username: 'admin', password: 'hunter2hunter' });
    const s = mk();
    s.update('external', { url: 'rtsp://10.168.1.20:554/s1', username: 'admin', password: CAMERA_PASSWORD_MASK });
    expect(s.get('external')?.camera?.password).toBe('hunter2hunter');
    expect(fails(() => s.update('external', { url: 'rtsp://10.168.1.77:554/s1', username: 'admin', password: CAMERA_PASSWORD_MASK })).code).toBe('password_again');
    // a rename alone keeps everything
    s.update('external', { name: 'Utama' });
    expect(s.get('external')?.camera?.password).toBe('hunter2hunter');
  });

  it('an edit matches what the present camera save does for the same input', () => {
    const seed = { url: 'rtsp://10.168.1.20:554/s0', username: 'admin', password: 'seedpass1' };
    const inputs = [
      { url: 'rtsp://10.168.1.20:554/s1', username: 'admin', password: 'p1p1p1p1' },
      { url: 'rtsp://10.168.1.20:554/s1', username: 'admin', password: CAMERA_PASSWORD_MASK },
      { url: 'rtsp://10.168.1.99:554/s1', username: 'admin', password: CAMERA_PASSWORD_MASK },
      { url: 'rtsp://10.168.1.20:554/s1', username: 'admin' },
      { url: 'rtsp://10.168.1.20:554/s2?password=abc12345', username: 'admin' },
      { url: 'rtsp://10.168.1.20:554/s2?password=' + CAMERA_PASSWORD_MASK },
      { url: 'rtsp://bob:inline@10.168.1.20:554/s2' },
      { url: `rtsp://bob:${CAMERA_PASSWORD_MASK}@10.168.1.20:554/s2` },
      { url: `rtsp://bob:${CAMERA_PASSWORD_MASK}@10.168.1.20:554/s3` },
      { url: 'rtsp://10.168.1.20:554/s4', username: 'ann', password: '' },
      { url: 'rtsp://8.8.8.8:554/s4' },
      { url: 'rtsp://10.168.1.20:554/s5', username: 'a\u0001b' },
    ];
    // the present camera save, in a folder of its own
    const dir2 = mkdtempSync(join(tmpdir(), 'sourcestore-ref-'));
    try {
      const plain = new CameraStore(dir2, { boxIps: BOX, now: () => T0 });
      plain.save(seed);
      legacy().save(seed);
      const s = mk();
      for (const input of inputs) {
        let want: unknown;
        let got: unknown;
        try {
          plain.save(input);
          want = plain.get();
        } catch (e) {
          want = (e as CameraError).code;
        }
        try {
          s.update('external', input);
          got = s.get('external')?.camera;
        } catch (e) {
          got = (e as CameraError).code;
        }
        expect(got, JSON.stringify(Object.keys(input))).toEqual(want);
        // and the mirror an old build reads is the same record
        expect(legacy().get()).toEqual(plain.get());
      }
    } finally {
      rmSync(dir2, { recursive: true, force: true });
    }
  });

  it('an srt address with a masked passphrase keeps the stored one only for the same address', () => {
    const s = mk();
    const a = s.create({ name: 'S', kind: 'srtCamera', type: 'srt', url: 'srt://10.168.1.60:9000?passphrase=abcdefghij1234&streamid=live1' });
    const masked = s.listMasked(() => 'unknown').find((x) => x.id === a.id)!.url;
    expect(masked).toContain(CAMERA_PASSWORD_MASK);
    expect(masked).not.toContain('abcdefghij1234');
    s.update(a.id, { url: masked });
    expect(s.get(a.id)?.camera?.url).toBe('srt://10.168.1.60:9000?passphrase=abcdefghij1234&streamid=live1');
    expect(fails(() => s.update(a.id, { url: masked.replace('10.168.1.60', '10.168.1.61') })).code).toBe('password_again');
  });

  it('a test result is dropped when the address changes and kept when only the name changes', () => {
    seedOld();
    const s = mk();
    s.setLastTest('external', ok.result);
    s.update('external', { name: 'Utama' });
    expect(s.get('external')?.lastTest?.code).toBe('ok');
    s.update('external', { url: CAM2 });
    expect(s.get('external')?.lastTest).toBeNull();
  });

  it('setLastTest is ignored for a stale address and for a missing source', () => {
    seedOld();
    const s = mk();
    s.setLastTest('external', ok.result, 'rtsp://other');
    expect(s.get('external')?.lastTest).toBeNull();
    s.setLastTest('snothere1', ok.result);
    expect(s.setControl('snothere1', { enabled: true } as never)).toBe(false);
  });

  it('control belongs to rtsp sources only', () => {
    const s = mk();
    const a = s.create({ name: 'S', kind: 'srtCamera', type: 'srt', url: 'srt://10.168.1.60:9000' });
    const lap = s.create({ name: 'L', kind: 'laptop', type: 'rtmp' });
    const cfg = { enabled: true, protocol: 'onvif', profile: { zoom: true, preset: false } } as never;
    expect(s.setControl(a.id, cfg)).toBe(false);
    expect(s.setControl(lap.id, cfg)).toBe(false);
    const c = s.create({ name: 'R', kind: 'ipCamera', type: 'rtsp', url: CAM2 });
    expect(s.setControl(c.id, cfg)).toBe(true);
  });
});

describe('what leaves the store', () => {
  function full(): SourceStore {
    seedOld();
    const s = mk();
    s.create({ name: 'Laptop', kind: 'laptop', type: 'rtmp' });
    s.create({ name: 'Kam SRT', kind: 'pushCamera', type: 'srt' });
    s.create({ name: 'Kam S2', kind: 'srtCamera', type: 'srt', url: 'srt://10.168.1.60:9000?passphrase=abcdefghij1234&streamid=user:Zk9xPass' });
    return s;
  }

  it('the masked list never holds a password, key or passphrase', () => {
    const s = full();
    const json = JSON.stringify(s.listMasked(() => 'ready'));
    // the user name is shown on purpose; every other secret is not
    for (const secret of s.secrets().filter((x) => x !== 'admin')) expect(json).not.toContain(secret);
    expect(json).not.toContain('s3cretPass');
    const m = s.listMasked(() => 'ready');
    expect(m[0]).toMatchObject({ id: 'external', type: 'rtsp', hasPassword: true, username: 'admin', slot: null, state: 'ready' });
    expect(m[1]).toMatchObject({ kind: 'laptop', url: '', username: null, hasPassword: false, slot: 1, control: null });
    expect(m[0]!.control).not.toBeNull();
  });

  it('secrets() lists every secret and nothing masked', () => {
    const s = full();
    const all = s.secrets();
    const lap = s.list().find((x) => x.name === 'Laptop')!;
    const srt = s.list().find((x) => x.name === 'Kam SRT')!;
    for (const want of ['s3cretPass', lap.key, srt.key, srt.passphrase, 'abcdefghij1234', 'Zk9xPass']) expect(all).toContain(want);
    expect(all.some((x) => x.includes(CAMERA_PASSWORD_MASK))).toBe(false);
    expect(all.every((x) => x !== '')).toBe(true);
  });

  it('the sealed file holds no plain key, passphrase or password', () => {
    const s = full();
    const raw = readFileSync(listPath(), 'utf8');
    for (const secret of s.secrets()) expect(raw).not.toContain(secret);
    expect(raw).not.toContain('rtsp://');
    // and it opens with the camera key, with the keys inside
    const f = readList();
    expect(f.sources.some((x) => x.key !== undefined)).toBe(true);
  });

  it('errors never carry an address, a name or a secret', () => {
    seedOld();
    const s = mk();
    const typed = 'rtsp://admin:Typed-Secret-9@8.8.8.8:554/x';
    const errors = [
      fails(() => s.create({ name: 'A', kind: 'ipCamera', type: 'rtsp', url: typed })),
      fails(() => s.update('external', { url: typed })),
      fails(() => s.update('external', { url: CAM2, username: 'u', password: 'x'.repeat(200) })),
    ];
    for (const e of errors) {
      expect(`${e.message} ${JSON.stringify(e.detail ?? {})}`).not.toMatch(/Typed-Secret|s3cretPass|8\.8\.8\.8|10\.168\.1\.21/);
    }
  });

  it('the store logs no secret when it reads damaged files', () => {
    seedOld();
    const spy: string[] = [];
    const orig = console.warn;
    console.warn = (...a: unknown[]) => spy.push(a.join(' '));
    try {
      const s = mk();
      s.create({ name: 'Laptop', kind: 'laptop', type: 'rtmp' });
      writeFileSync(listPath(), 'junk');
      writeFileSync(mirrorPath(), 'junk');
      mk().list();
      mk().create({ name: 'Tengah', kind: 'laptop', type: 'rtmp' });
    } finally {
      console.warn = orig;
    }
    expect(spy.join('\n')).not.toMatch(/s3cretPass|[A-Za-z0-9]{24}/);
  });
});

describe('set-aside and backup removal', () => {
  it('set-aside and backup removal include live-sources.json', () => {
    const item = STORE_ITEMS.find((i) => i.rel === 'secret/live-sources.json');
    expect(item).toMatchObject({ kind: 'file', group: 'secret', secret: 'camera' });
    // the camera sign-out removes both camera files from every backup
    const cam = STORE_ITEMS.filter((i) => i.secret === 'camera').map((i) => i.rel);
    expect(cam).toEqual(expect.arrayContaining(['secret/live-camera.json', 'secret/live-sources.json', 'secret/live-sources.damaged.json']));
  });
});

describe('the state of the sealed list file', () => {
  it('is none, ok, io (a read that fails other than not found) and damaged', () => {
    const s = mk();
    expect(s.fileState()).toBe('none');
    s.create({ name: 'Laptop', kind: 'laptop', type: 'rtmp' });
    expect(s.fileState()).toBe('ok');
    // a read error that is not "not found" (a locked file) is io, and the list is then empty, not the truth
    renameSync(listPath(), `${listPath()}.bak`);
    mkdirSync(listPath());
    expect(s.fileState()).toBe('io');
    expect(s.list()).toEqual([]);
    rmSync(listPath(), { recursive: true });
    renameSync(`${listPath()}.bak`, listPath());
    expect(s.fileState()).toBe('ok');
    writeFileSync(listPath(), 'junk');
    expect(s.fileState()).toBe('damaged');
  });

  it('a list write that fails puts the external setting back', () => {
    const on = { v: false };
    const writes: boolean[] = [];
    seedOld();
    const s = mk({
      legacyEnabled: () => on.v,
      setLegacyEnabled: (v) => {
        writes.push(v);
        on.v = v;
      },
    });
    s.create({ name: 'Laptop', kind: 'laptop', type: 'rtmp' });
    // the list cannot be written: its temporary name is a folder
    mkdirSync(`${listPath()}.tmp`);
    expect(() => s.update('external', { enabled: true })).toThrow();
    expect(on.v).toBe(false);
    expect(writes).toEqual([true, false]);
  });
});
