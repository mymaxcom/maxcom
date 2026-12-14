import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  LEGACY_SOURCE_ID,
  PIP_CORNERS,
  PIP_CORNER_DEFAULT,
  PIP_WIDTH_FRACTION,
  VIDEO_SOURCES_MAX,
  VIDEO_SOURCE_KINDS,
  isPictureRef,
  maskSrtUrl,
  parseLivePictureRequest,
  pipRect,
  srtUrlError,
  srtUrlSecrets,
  videoSourceInputError,
} from '../src/live/videoSources.ts';
import { CAMERA_PASSWORD_MASK } from '../src/live/cameraUrl.ts';
import { LIVE_REFUSALS, LIVE_REFUSAL_STATUS, LIVE_WARNINGS } from '../src/live/types.ts';

interface Vector {
  name: string;
  url: string;
  boxIps?: string[];
  repeat?: { char: string; times: number };
  ok: boolean;
}
const file = new URL('../../../apps/surau-app/test/fixtures/vectors/source-url-vectors.json', import.meta.url);
const vectors = JSON.parse(readFileSync(file, 'utf8')) as Vector[];

describe('srtUrlError: vectors shared with the app', () => {
  it('has the vectors', () => {
    expect(vectors.length).toBeGreaterThan(50);
  });
  for (const v of vectors) {
    it(`${v.ok ? 'accepts' : 'refuses'}: ${v.name}`, () => {
      const url = v.repeat === undefined ? v.url : v.url + v.repeat.char.repeat(v.repeat.times);
      const e = srtUrlError(url, v.boxIps ?? []);
      if (v.ok) expect(e).toBeNull();
      else expect(e).not.toBeNull();
    });
  }
  it('is exactly 400 characters in the accepted long vector', () => {
    const v = vectors.find((x) => x.name === 'exactly 400 characters');
    expect((v?.url.length ?? 0) + (v?.repeat?.times ?? 0)).toBe(400);
  });
});

describe('srtUrlError: never echoes the address', () => {
  it('names the rule, not the address or the secret', () => {
    for (const u of ['srt://8.8.8.8:9000?passphrase=topsecret123', 'srt://10.168.1.60:9000?passphrase=topsecret123&mode=listener', 'srt://u:topsecret123@10.168.1.60:9000']) {
      const e = srtUrlError(u);
      expect(e).not.toBeNull();
      expect(e).not.toContain('topsecret123');
      expect(e).not.toContain('8.8.8.8');
    }
  });
  it('refuses a value that is not text', () => {
    expect(srtUrlError(undefined as unknown as string)).not.toBeNull();
    expect(srtUrlError(42 as unknown as string)).not.toBeNull();
    expect(srtUrlError(null as unknown as string)).not.toBeNull();
  });
});

describe('maskSrtUrl and srtUrlSecrets', () => {
  const u = 'srt://10.168.1.60:9000?streamid=cam1&passphrase=abcdefgh12345678&latency=120';
  it('hides the passphrase and keeps the rest', () => {
    const m = maskSrtUrl(u);
    expect(m).not.toContain('abcdefgh12345678');
    expect(m).toContain(`passphrase=${CAMERA_PASSWORD_MASK}`);
    expect(m).not.toContain('cam1');
    expect(m).toContain(`streamid=${CAMERA_PASSWORD_MASK}`);
    expect(m).toContain('latency=120');
  });
  it('leaves an address with no passphrase as it is, and never throws', () => {
    expect(maskSrtUrl('srt://10.168.1.60:9000')).toBe('srt://10.168.1.60:9000');
    expect(maskSrtUrl(undefined as unknown as string)).toBe('');
    expect(maskSrtUrl('srt://x?passphrase')).toBe('srt://x?passphrase');
  });
  it('hides a passphrase written in another case or percent-encoded', () => {
    expect(maskSrtUrl('srt://10.168.1.60:9000?PassPhrase=abcdefghij')).not.toContain('abcdefghij');
    expect(maskSrtUrl('srt://10.168.1.60:9000?passphras%65=abcdefghij')).not.toContain('abcdefghij');
  });
  it('hides a stream id, which may carry a login, in any spelling', () => {
    const m = maskSrtUrl('srt://10.168.1.60:9000?streamid=read:cam:user:hunter2pw&latency=120');
    expect(m).not.toContain('hunter2pw');
    expect(m).toContain(`streamid=${CAMERA_PASSWORD_MASK}`);
    expect(m).toContain('latency=120');
    expect(maskSrtUrl('srt://10.168.1.60:9000?StreamId=hunter2pw')).not.toContain('hunter2pw');
    expect(maskSrtUrl('srt://10.168.1.60:9000?stream%69d=hunter2pw')).not.toContain('hunter2pw');
  });
  it('lists the stream id, as written, decoded and in its parts', () => {
    expect(srtUrlSecrets('srt://10.168.1.60:9000?streamid=read:cam:user:hunter2pw')).toEqual(['read:cam:user:hunter2pw', 'hunter2pw']);
    expect(srtUrlSecrets('srt://10.168.1.60:9000?streamid=%23%21%3A%3Au%3Dbob%2Cp%3Dhunter2pw')).toEqual([
      '%23%21%3A%3Au%3Dbob%2Cp%3Dhunter2pw', '#!::u=bob,p=hunter2pw', 'p=hunter2pw',
    ]);
    expect(srtUrlSecrets('srt://10.168.1.60:9000?streamid=a:bb:ccc')).toEqual(['a:bb:ccc']);
  });
  it('lists the passphrase for the log redactor, decoded and as written', () => {
    expect(srtUrlSecrets(u)).toEqual(['cam1', 'abcdefgh12345678']);
    expect(srtUrlSecrets('srt://10.168.1.60:9000?passphrase=ab%20cdefghijk')).toEqual(['ab%20cdefghijk', 'ab cdefghijk']);
    expect(srtUrlSecrets('srt://10.168.1.60:9000')).toEqual([]);
  });
});

describe('constants and kinds', () => {
  it('matches the contract', () => {
    expect(VIDEO_SOURCES_MAX).toBe(8);
    expect(LEGACY_SOURCE_ID).toBe('external');
    expect(PIP_CORNER_DEFAULT).toBe('br');
    expect(PIP_WIDTH_FRACTION).toBe(0.26);
    expect([...PIP_CORNERS]).toEqual(['tl', 'tr', 'bl', 'br']);
    expect(VIDEO_SOURCE_KINDS).toEqual({
      ipCamera: { type: ['rtsp'], mode: 'pull' },
      laptop: { type: ['rtmp'], mode: 'push' },
      pushCamera: { type: ['srt', 'rtmp'], mode: 'push' },
      srtCamera: { type: ['srt'], mode: 'pull' },
    });
  });
});

describe('videoSourceInputError', () => {
  const ok = (v: unknown, ips: string[] = []): void => expect(videoSourceInputError(v, ips)).toBeNull();
  const bad = (v: unknown, ips: string[] = []): void => expect(videoSourceInputError(v, ips)).not.toBeNull();

  it('accepts one source of each kind', () => {
    ok({ name: 'Kamera pintu', kind: 'ipCamera', type: 'rtsp', url: 'rtsp://10.168.1.20:554/stream1' });
    ok({ name: 'Kamera pintu', kind: 'ipCamera', type: 'rtsp', url: 'rtsp://viewer:pw@10.168.1.20/s', username: undefined });
    ok({ name: 'Laptop', kind: 'laptop', type: 'rtmp' });
    ok({ name: 'Laptop', kind: 'laptop', type: 'rtmp', url: '' });
    ok({ name: 'Kamera tolak', kind: 'pushCamera', type: 'rtmp' });
    ok({ name: 'Kamera tolak', kind: 'pushCamera', type: 'srt', enabled: false });
    ok({ name: 'Kamera SRT', kind: 'srtCamera', type: 'srt', url: 'srt://10.168.1.60:9000' });
  });
  it('trims the name and holds it to 1..40 characters', () => {
    ok({ name: '  Kamera  ', kind: 'laptop', type: 'rtmp' });
    ok({ name: 'a'.repeat(40), kind: 'laptop', type: 'rtmp' });
    bad({ name: 'a'.repeat(41), kind: 'laptop', type: 'rtmp' });
    bad({ name: '   ', kind: 'laptop', type: 'rtmp' });
    bad({ name: '', kind: 'laptop', type: 'rtmp' });
    bad({ name: 'a\nb', kind: 'laptop', type: 'rtmp' });
    bad({ name: 'a\u0000b', kind: 'laptop', type: 'rtmp' });
    bad({ name: 42, kind: 'laptop', type: 'rtmp' });
    bad({ kind: 'laptop', type: 'rtmp' });
  });
  it('checks the pairing of kind and type', () => {
    bad({ name: 'X', kind: 'laptop', type: 'srt' });
    bad({ name: 'X', kind: 'laptop', type: 'rtsp' });
    bad({ name: 'X', kind: 'ipCamera', type: 'srt', url: 'srt://10.168.1.60:9000' });
    bad({ name: 'X', kind: 'ipCamera', type: 'rtmp', url: 'rtsp://10.168.1.20/x' });
    bad({ name: 'X', kind: 'srtCamera', type: 'rtsp', url: 'rtsp://10.168.1.20/x' });
    bad({ name: 'X', kind: 'pushCamera', type: 'rtsp' });
    bad({ name: 'X', kind: 'ndi', type: 'ndi' });
    bad({ name: 'X', kind: 'pushCamera', type: 'ndi' });
    bad({ name: 'X', kind: 'nope', type: 'rtmp' });
    bad({ name: 'X', kind: 'toString', type: 'rtmp' });
    bad({ name: 'X', kind: '__proto__', type: 'rtmp' });
    bad({ name: 'X', type: 'rtmp' });
    bad({ name: 'X', kind: 'laptop' });
  });
  it('needs an address for a pull source and checks it by type', () => {
    bad({ name: 'X', kind: 'ipCamera', type: 'rtsp' });
    bad({ name: 'X', kind: 'ipCamera', type: 'rtsp', url: '' });
    bad({ name: 'X', kind: 'ipCamera', type: 'rtsp', url: 'rtsp://8.8.8.8/x' });
    bad({ name: 'X', kind: 'ipCamera', type: 'rtsp', url: 'srt://10.168.1.60:9000' });
    bad({ name: 'X', kind: 'ipCamera', type: 'rtsp', url: 'rtsp://10.168.1.20/x', }, ['10.168.1.20']);
    bad({ name: 'X', kind: 'srtCamera', type: 'srt' });
    bad({ name: 'X', kind: 'srtCamera', type: 'srt', url: 'srt://8.8.8.8:9000' });
    bad({ name: 'X', kind: 'srtCamera', type: 'srt', url: 'srt://10.168.1.60' });
    bad({ name: 'X', kind: 'srtCamera', type: 'srt', url: 'srt://10.168.1.60:9000?mode=listener' });
    bad({ name: 'X', kind: 'srtCamera', type: 'srt', url: 'srt://10.168.1.60:9000' }, ['10.168.1.60']);
    bad({ name: 'X', kind: 'srtCamera', type: 'srt', url: 'rtsp://10.168.1.20/x' });
    bad({ name: 'X', kind: 'srtCamera', type: 'srt', url: 42 });
  });
  it('allows no address on a push source', () => {
    bad({ name: 'X', kind: 'laptop', type: 'rtmp', url: 'rtmp://10.168.1.5:1935/live' });
    bad({ name: 'X', kind: 'pushCamera', type: 'srt', url: 'srt://10.168.1.60:9000' });
    bad({ name: 'X', kind: 'pushCamera', type: 'rtmp', url: 'rtmp://8.8.8.8/x' });
    bad({ name: 'X', kind: 'pushCamera', type: 'rtmp', url: ' ' });
  });
  it('allows a login only where the address takes one', () => {
    ok({ name: 'X', kind: 'ipCamera', type: 'rtsp', url: 'rtsp://10.168.1.20/x', username: 'viewer', password: 'pw' });
    bad({ name: 'X', kind: 'srtCamera', type: 'srt', url: 'srt://10.168.1.60:9000', username: 'viewer' });
    bad({ name: 'X', kind: 'srtCamera', type: 'srt', url: 'srt://10.168.1.60:9000', password: 'pw' });
    bad({ name: 'X', kind: 'laptop', type: 'rtmp', username: 'u' });
    bad({ name: 'X', kind: 'pushCamera', type: 'srt', password: 'p' });
    bad({ name: 'X', kind: 'ipCamera', type: 'rtsp', url: 'rtsp://10.168.1.20/x', username: 5 });
    bad({ name: 'X', kind: 'ipCamera', type: 'rtsp', url: 'rtsp://10.168.1.20/x', password: 'a\nb' });
    bad({ name: 'X', kind: 'ipCamera', type: 'rtsp', url: 'rtsp://10.168.1.20/x', username: 'a'.repeat(200) });
  });
  it('checks the enabled flag and refuses unknown keys and non-objects', () => {
    bad({ name: 'X', kind: 'laptop', type: 'rtmp', enabled: 'yes' });
    bad({ name: 'X', kind: 'laptop', type: 'rtmp', slot: 3 });
    bad({ name: 'X', kind: 'laptop', type: 'rtmp', id: 'external' });
    bad({ name: 'X', kind: 'laptop', type: 'rtmp', mode: 'pull' });
    bad(null);
    bad(undefined);
    bad('text');
    bad(7);
    bad([]);
    bad([{ name: 'X', kind: 'laptop', type: 'rtmp' }]);
  });
  it('never echoes the address or the password', () => {
    const e = videoSourceInputError({ name: 'X', kind: 'ipCamera', type: 'rtsp', url: 'rtsp://u:topsecret123@8.8.8.8/x', password: 'topsecret123' }, []);
    expect(e).not.toBeNull();
    expect(e).not.toContain('topsecret123');
    expect(e).not.toContain('8.8.8.8');
  });
});

describe('parseLivePictureRequest', () => {
  it('accepts each field alone and together', () => {
    expect(parseLivePictureRequest({ main: 'phone' })).toEqual({ main: 'phone' });
    expect(parseLivePictureRequest({ main: 'external' })).toEqual({ main: 'external' });
    expect(parseLivePictureRequest({ main: 's1a2b3c4d', small: 'phone' })).toEqual({ main: 's1a2b3c4d', small: 'phone' });
    expect(parseLivePictureRequest({ small: null })).toEqual({ small: null });
    expect(parseLivePictureRequest({ swap: true })).toEqual({ swap: true });
    expect(parseLivePictureRequest({ swap: true, corner: 'tl' })).toEqual({ swap: true, corner: 'tl' });
    expect(parseLivePictureRequest({ show: false })).toEqual({ show: false });
    expect(parseLivePictureRequest({ corner: 'bl', show: true })).toEqual({ corner: 'bl', show: true });
    expect(parseLivePictureRequest({ main: 'external', small: 's1a2b3c4d', corner: 'tr' })).toEqual({ main: 'external', small: 's1a2b3c4d', corner: 'tr' });
  });
  it('refuses swap together with main or small', () => {
    expect(parseLivePictureRequest({ swap: true, main: 'x' })).toBeNull();
    expect(parseLivePictureRequest({ swap: true, main: 'phone' })).toBeNull();
    expect(parseLivePictureRequest({ swap: true, small: 'phone' })).toBeNull();
    expect(parseLivePictureRequest({ swap: true, small: null })).toBeNull();
  });
  it('refuses a small picture equal to the main one', () => {
    expect(parseLivePictureRequest({ main: 'phone', small: 'phone' })).toBeNull();
    expect(parseLivePictureRequest({ main: 'external', small: 'external' })).toBeNull();
    expect(parseLivePictureRequest({ main: 's1a2b3c4d', small: 's1a2b3c4d' })).toBeNull();
  });
  it('refuses unknown keys, wrong types and wrong values', () => {
    expect(parseLivePictureRequest({ main: 'phone', extra: 1 })).toBeNull();
    expect(parseLivePictureRequest({ main: 'phone', __proto__x: 1 })).toBeNull();
    expect(parseLivePictureRequest({ swap: false })).toBeNull();
    expect(parseLivePictureRequest({ swap: 'true' })).toBeNull();
    expect(parseLivePictureRequest({ show: 'yes' })).toBeNull();
    expect(parseLivePictureRequest({ corner: 'center' })).toBeNull();
    expect(parseLivePictureRequest({ corner: 'BR' })).toBeNull();
    expect(parseLivePictureRequest({ main: 5 })).toBeNull();
    expect(parseLivePictureRequest({ main: '' })).toBeNull();
    expect(parseLivePictureRequest({ main: 'Phone' })).toBeNull();
    expect(parseLivePictureRequest({ main: 'x' })).toBeNull();
    expect(parseLivePictureRequest({ main: 's1a2b3c4' })).toBeNull();
    expect(parseLivePictureRequest({ main: 's1a2b3c4de' })).toBeNull();
    expect(parseLivePictureRequest({ main: 'S1A2B3C4D' })).toBeNull();
    expect(parseLivePictureRequest({ main: 'phone\n' })).toBeNull();
    expect(parseLivePictureRequest({ small: undefined, main: null })).toBeNull();
    expect(parseLivePictureRequest(null)).toBeNull();
    expect(parseLivePictureRequest(undefined)).toBeNull();
    expect(parseLivePictureRequest('phone')).toBeNull();
    expect(parseLivePictureRequest([])).toBeNull();
    expect(parseLivePictureRequest([{ main: 'phone' }])).toBeNull();
  });
  it('returns a new object holding only the checked fields', () => {
    const body = { main: 'phone' };
    const out = parseLivePictureRequest(body);
    expect(out).not.toBe(body);
    expect(parseLivePictureRequest(JSON.parse('{"main":"phone","__proto__":{"swap":true}}'))).toBeNull();
  });
  it('knows a picture reference', () => {
    expect(isPictureRef('phone')).toBe(true);
    expect(isPictureRef('external')).toBe(true);
    expect(isPictureRef('s0a9z8y7x')).toBe(true);
    expect(isPictureRef('s0a9z8y7')).toBe(false);
    expect(isPictureRef('')).toBe(false);
    expect(isPictureRef(null)).toBe(false);
  });
});

describe('pipRect', () => {
  it('gives the four positions of the 1920x1080 frame', () => {
    expect(pipRect('br', 1920, 1080)).toEqual({ x: 1390, y: 630, w: 498, h: 280 });
    expect(pipRect('bl', 1920, 1080)).toEqual({ x: 32, y: 630, w: 498, h: 280 });
    expect(pipRect('tr', 1920, 1080)).toEqual({ x: 1390, y: 310, w: 498, h: 280 });
    expect(pipRect('tl', 1920, 1080)).toEqual({ x: 32, y: 310, w: 498, h: 280 });
  });
  it('gives even numbers inside the frame for other sizes', () => {
    for (const [w, h] of [[1280, 720], [1920, 1080], [854, 480], [640, 360], [3840, 2160], [1280, 1000], [1000, 600]] as const) {
      for (const c of PIP_CORNERS) {
        const r = pipRect(c, w, h);
        for (const n of [r.x, r.y, r.w, r.h]) {
          expect(Number.isInteger(n)).toBe(true);
          expect(n % 2).toBe(0);
        }
        expect(r.x).toBeGreaterThanOrEqual(0);
        expect(r.y).toBeGreaterThanOrEqual(0);
        expect(r.x + r.w).toBeLessThanOrEqual(w);
        expect(r.y + r.h).toBeLessThanOrEqual(h);
        expect(r.w).toBeLessThanOrEqual(Math.ceil(w * PIP_WIDTH_FRACTION));
      }
    }
  });
  it('stays inside a 1280x720 frame for the top left corner', () => {
    const r = pipRect('tl', 1280, 720);
    expect(r.x % 2).toBe(0);
    expect(r.y % 2).toBe(0);
    expect(r.w % 2).toBe(0);
    expect(r.h % 2).toBe(0);
    expect(r.x + r.w).toBeLessThanOrEqual(1280);
    expect(r.y + r.h).toBeLessThanOrEqual(720);
  });
  it('keeps the shape of the frame', () => {
    const r = pipRect('br', 1280, 720);
    expect(Math.abs(r.w / r.h - 16 / 9)).toBeLessThan(0.02);
  });
  it('refuses a size that is not a positive number', () => {
    expect(() => pipRect('br', 0, 1080)).toThrow(RangeError);
    expect(() => pipRect('br', 1920, -1)).toThrow(RangeError);
    expect(() => pipRect('br', Number.NaN, 1080)).toThrow(RangeError);
    expect(() => pipRect('br', 1920, Number.POSITIVE_INFINITY)).toThrow(RangeError);
    expect(() => pipRect('zz' as never, 1920, 1080)).toThrow(RangeError);
  });
});

describe('the live contract additions', () => {
  it('lists the new refusals with their statuses', () => {
    for (const [code, status] of [['source_in_use', 409], ['source_not_found', 404], ['sources_full', 409], ['pip_unavailable', 409], ['picture_same', 409]] as const) {
      expect(LIVE_REFUSALS).toContain(code);
      expect(LIVE_REFUSAL_STATUS[code]).toBe(status);
    }
  });
  it('lists the new warnings', () => {
    expect(LIVE_WARNINGS).toContain('small_lost');
    expect(LIVE_WARNINGS).toContain('ingest_wrong_key');
    expect(LIVE_WARNINGS).toContain('tv_sound_failed');
    expect(LIVE_WARNINGS).toContain('pip_stepped_down');
    expect(new Set(LIVE_WARNINGS).size).toBe(LIVE_WARNINGS.length);
  });
});
