import { describe, expect, it } from 'vitest';
import { sourceLookup, sourceRefusal } from '../src/live/sourceSelect.ts';
import type { SourceStore } from '../src/live/sourceStore.ts';

const LOGIN = { user: 'box', pass: 'Zz9Yy8Xx7Ww6Vv5Uu4Tt3Ss2Rr1Qq0Pp' };

const records: Record<string, unknown> = {
  external: { id: 'external', name: 'Kamera', mode: 'pull', type: 'rtsp', kind: 'ipCamera', enabled: true, camera: { url: 'rtsp://10.168.1.60:554/a', username: 'viewer', password: 'lihat123' }, lastTest: null },
  s1aaaaaaa: { id: 's1aaaaaaa', name: 'Kamera SRT', mode: 'pull', type: 'srt', kind: 'srtCamera', enabled: true, camera: { url: 'srt://10.168.1.61:9000?passphrase=pullphrase12345' }, lastTest: null },
  s2bbbbbbb: { id: 's2bbbbbbb', name: 'Laptop', mode: 'push', type: 'rtmp', kind: 'laptop', enabled: false, slot: 5, key: 'k'.repeat(24), lastTest: null },
};
const store = { get: (id: string) => records[id] ?? null } as unknown as SourceStore;
const lookup = sourceLookup(store, () => LOGIN);

describe('sourceLookup', () => {
  it('an rtsp source is pulled with its own login over the asked transport', () => {
    const pull = lookup.pull('external', 'udp')!;
    expect(pull.patch).toEqual({ source: 'rtsp://viewer:lihat123@10.168.1.60:554/a', sourceOnDemand: false, rtspTransport: 'udp' });
    expect(pull.secrets).toContain('lihat123');
  });

  it('an srt pull source keeps its address and hands its passphrase to the log redactor', () => {
    const pull = lookup.pull('s1aaaaaaa', 'tcp')!;
    expect(pull.patch).toEqual({ source: 'srt://10.168.1.61:9000?passphrase=pullphrase12345', sourceOnDemand: false });
    expect(pull.secrets).toContain('pullphrase12345');
  });

  it('a push source is read back over loopback from its slot with the box login, whatever the transport asked', () => {
    const pull = lookup.pull('s2bbbbbbb', 'udp')!;
    expect(pull.patch).toEqual({ source: `rtsp://box:${LOGIN.pass}@127.0.0.1:8554/surau-src-5`, sourceOnDemand: false, rtspTransport: 'tcp' });
    expect(pull.secrets).toContain(LOGIN.pass);
    // the stand-in address of the slot carries no password
    expect(JSON.stringify(lookup.camera('s2bbbbbbb')!.get())).not.toContain(LOGIN.pass);
  });

  it('a source that is not saved has no camera, no pull, no name and is not offered', () => {
    expect(lookup.camera('s9zzzzzzz')).toBeNull();
    expect(lookup.pull('s9zzzzzzz', 'tcp')).toBeNull();
    expect(lookup.name('s9zzzzzzz')).toBe('');
    expect(lookup.offered('s9zzzzzzz')).toBe(false);
    expect(lookup.offered('s2bbbbbbb')).toBe(false);
    expect(lookup.offered('external')).toBe(true);
  });
});

describe('sourceRefusal', () => {
  const cam = { get: () => ({ url: 'rtsp://10.168.1.60:554/a' }), lastTest: null };
  it('external follows the old setting and the saved camera; any other id is not found, not offered or not set', () => {
    expect(sourceRefusal('external', cam, true, false)).toBe('camera_off');
    expect(sourceRefusal('external', null, true, true)).toBe('camera_not_set');
    expect(sourceRefusal('external', cam, false, true)).toBeNull();
    expect(sourceRefusal('s1aaaaaaa', null, false, true)).toBe('source_not_found');
    expect(sourceRefusal('s1aaaaaaa', cam, false, true)).toBe('camera_off');
    expect(sourceRefusal('s1aaaaaaa', { get: () => null, lastTest: null }, true, true)).toBe('camera_not_set');
    expect(sourceRefusal('s1aaaaaaa', cam, true, false)).toBeNull();
  });
});
