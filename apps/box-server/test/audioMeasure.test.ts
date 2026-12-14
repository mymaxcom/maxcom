// N6: the Box measures the sound delay against the picture when the camera has its own sound (2026.12.1).
import { afterEach, describe, expect, it } from 'vitest';
import { AUDIO_MEASURE_CODES } from '@surau/core';
import { AudioMeasurer, MEASURE_SECONDS, measureArgs, offsetFromLag, splitStereo } from '../src/live/audioMeasure.ts';
import type { AudioMeasurerOptions, CameraHost } from '../src/live/audioMeasure.ts';
import { CameraTester } from '../src/live/camera.ts';
import type { CameraRecord } from '../src/live/camera.ts';
import { loginAs } from './authHelpers.ts';
import { startLiveHarness } from './support/liveHarness.ts';
import type { LiveHarness } from './support/liveHarness.ts';

const RATE = 16000;

/** Speech-like test sound: random bursts with a changing level, from a fixed seed. */
function burstSound(seconds: number, seed: number): Int16Array {
  let x = seed >>> 0;
  const rnd = (): number => {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    return x / 4294967296;
  };
  const out = new Int16Array(seconds * RATE);
  let level = 0;
  for (let i = 0; i < out.length; i++) {
    if (i % 1600 === 0) level = rnd() < 0.4 ? 0.02 : 0.2 + rnd() * 0.6;
    out[i] = Math.round((rnd() * 2 - 1) * level * 12000);
  }
  return out;
}

/** The stereo raw the capture returns: left = camera, right = microphone that is `earlyMs` early (it leads the camera). */
function stereo(cam: Int16Array, earlyMs: number): Buffer {
  const n = cam.length;
  const shift = Math.round((earlyMs / 1000) * RATE);
  const b = Buffer.alloc(n * 4);
  for (let i = 0; i < n; i++) {
    b.writeInt16LE(cam[i]!, i * 4);
    b.writeInt16LE(i + shift < n ? cam[i + shift]! : 0, i * 4 + 2);
  }
  return b;
}

describe('measureArgs', () => {
  it('reads the camera path and the box microphone together, wall clock stamped, bounded in time, to raw stereo', () => {
    const a = measureArgs({ deviceName: 'Mikrofon (USB)', rtspUrl: 'rtsp://box:pw@127.0.0.1:8554/surau-uji' });
    expect(a).toContain('-nostdin');
    expect(a.filter((w) => w === '-use_wallclock_as_timestamps')).toHaveLength(2);
    expect(a).toContain('audio=Mikrofon (USB)');
    expect(a).toContain('rtsp://box:pw@127.0.0.1:8554/surau-uji');
    expect(a[a.indexOf('-t') + 1]).toBe(String(MEASURE_SECONDS));
    expect(a.slice(-3)).toEqual(['-f', 's16le', 'pipe:1']);
  });
  it('refuses a device name that could carry an option', () => {
    expect(() => measureArgs({ deviceName: 'x\u0000y', rtspUrl: 'rtsp://127.0.0.1:8554/surau-uji' })).toThrow(RangeError);
    expect(() => measureArgs({ deviceName: 'Mic', rtspUrl: 'http://evil/x' })).toThrow(RangeError);
  });
});

describe('offsetFromLag and splitStereo', () => {
  it('rounds to the 50 ms steps the setting allows, never 0, never over 2000, nothing for a microphone that is late', () => {
    expect(offsetFromLag(412)).toBe(400);
    expect(offsetFromLag(430)).toBe(450);
    expect(offsetFromLag(3)).toBe(50);
    expect(offsetFromLag(-10)).toBe(50);
    expect(offsetFromLag(2400)).toBe(2000);
    expect(offsetFromLag(-300)).toBeNull();
  });
  it('splits the interleaved stereo into camera and microphone', () => {
    const b = Buffer.alloc(8);
    b.writeInt16LE(1, 0); b.writeInt16LE(2, 2); b.writeInt16LE(3, 4); b.writeInt16LE(4, 6);
    const { ref, src } = splitStereo(b);
    expect([...ref]).toEqual([1, 3]);
    expect([...src]).toEqual([2, 4]);
  });
});

const okCamera = (hasAudio = true, calls: string[] = []): CameraHost => ({
  async withCamera(id, fn) {
    calls.push(id);
    return { ok: true, hasAudio, value: await fn('rtsp://box:pw@127.0.0.1:8554/surau-uji', hasAudio) };
  },
});

function make(over: Partial<AudioMeasurerOptions> = {}): { m: AudioMeasurer; t: { now: number }; ran: string[][] } {
  const t = { now: 1_000_000 };
  const ran: string[][] = [];
  const cam = burstSound(MEASURE_SECONDS, 7);
  const m = new AudioMeasurer({
    platform: 'windows',
    ffmpegPath: () => 'ffmpeg.exe',
    boxInput: () => ({ deviceName: 'Mikrofon (USB)' }),
    isLive: () => false,
    camera: okCamera(),
    defaultSource: () => 'external',
    now: () => t.now,
    capture: async (_ff, args) => {
      ran.push([...args]);
      return stereo(cam, 400);
    },
    ...over,
  });
  return { m, t, ran };
}

describe('AudioMeasurer', () => {
  it('measures a microphone that leads the camera by 400 ms and answers 400, with the status done', async () => {
    const { m, ran } = make();
    expect(m.status()).toEqual({ state: 'idle' });
    const r = await m.measure({ mic: 'boxInput' });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.result.avOffsetMs).toBe(400);
      expect(Math.abs(r.result.lagMs - 400)).toBeLessThan(25);
    }
    expect(ran).toHaveLength(1);
    expect(m.status()).toMatchObject({ state: 'done', mic: 'boxInput', avOffsetMs: 400 });
  });

  it('keeps the work bounded: one capture, a kill time of a few seconds over the capture length', async () => {
    let timeout = 0;
    const { m } = make({ capture: async (_ff, _a, ms) => { timeout = ms; return stereo(burstSound(MEASURE_SECONDS, 7), 200); } });
    await m.measure({ mic: 'boxInput' });
    expect(timeout).toBeGreaterThan(MEASURE_SECONDS * 1000);
    expect(timeout).toBeLessThanOrEqual((MEASURE_SECONDS + 15) * 1000);
  });

  const refused = async (over: Partial<AudioMeasurerOptions>, req: { mic: unknown; source?: unknown } = { mic: 'boxInput' }) => {
    const { m } = make(over);
    const r = await m.measure(req);
    expect(r.ok).toBe(false);
    if (r.ok) throw new Error('unreachable');
    expect(AUDIO_MEASURE_CODES[r.code]).toBe(r.status);
    expect(m.status().state).toBe(r.code === 'live_busy' || r.code === 'bad_request' ? 'idle' : 'failed');
    return r;
  };

  it('refuses during a live, and never touches the camera or the microphone then', async () => {
    const calls: string[] = [];
    const r = await refused({ isLive: () => true, camera: okCamera(true, calls) });
    expect(r.code).toBe('live_busy');
    expect(calls).toEqual([]);
  });
  it('refuses a body that is not a known microphone, and the phone microphone, which the Box cannot hear outside a live', async () => {
    expect((await refused({}, { mic: 'cat' })).code).toBe('bad_request');
    expect((await refused({}, { mic: 'deviceMic' })).code).toBe('measure_unsupported');
    expect((await refused({}, { mic: 'boxInput', source: 5 })).code).toBe('bad_request');
  });
  it('refuses on the Android Box, with no microphone, with no ffmpeg', async () => {
    expect((await refused({ platform: 'android' })).code).toBe('measure_unsupported');
    expect((await refused({ boxInput: () => null })).code).toBe('measure_no_mic');
    expect((await refused({ ffmpegPath: () => null })).code).toBe('measure_unsupported');
  });
  it('refuses clearly when the camera has no sound, and when the camera cannot be reached or is not saved', async () => {
    expect((await refused({ camera: okCamera(false) })).code).toBe('measure_no_camera_sound');
    expect((await refused({ camera: { withCamera: async () => ({ ok: false, code: 'measure_camera_unreachable' }) } })).code).toBe('measure_camera_unreachable');
    expect((await refused({ camera: { withCamera: async () => ({ ok: false, code: 'source_not_found' }) } })).code).toBe('source_not_found');
  });
  it('says no sound when the room is silent or the two sounds do not match, and out of range for a late microphone', async () => {
    expect((await refused({ capture: async () => Buffer.alloc(MEASURE_SECONDS * RATE * 4) })).code).toBe('measure_no_sound');
    expect((await refused({ capture: async () => null })).code).toBe('measure_failed');
    const cam = burstSound(MEASURE_SECONDS, 7);
    expect((await refused({ capture: async () => stereo(cam, -600) })).code).toBe('measure_out_of_range');
  });
  it('allows one at a time and one per 15 seconds', async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((r) => (release = r));
    const cam = burstSound(MEASURE_SECONDS, 7);
    const { m, t } = make({ capture: async () => { await gate; return stereo(cam, 400); } });
    const first = m.measure({ mic: 'boxInput' });
    expect(m.status().state).toBe('running');
    const second = await m.measure({ mic: 'boxInput' });
    expect(second.ok === false && second.code).toBe('measure_busy');
    release();
    expect((await first).ok).toBe(true);
    const third = await m.measure({ mic: 'boxInput' });
    expect(third.ok === false && third.code).toBe('measure_rate');
    t.now += 16_000;
    expect((await m.measure({ mic: 'boxInput' })).ok).toBe(true);
  });
  it('uses the source asked for, else the default source', async () => {
    const calls: string[] = [];
    const { m, t } = make({ camera: okCamera(true, calls) });
    await m.measure({ mic: 'boxInput' });
    t.now += 16_000;
    await m.measure({ mic: 'boxInput', source: 'sabcd1234' });
    expect(calls).toEqual(['external', 'sabcd1234']);
  });
});

describe('CameraTester.withPulled: the spare path holds the camera only while the capture runs', () => {
  const record: CameraRecord = { url: 'rtsp://10.168.1.20:554/main', username: 'u', password: 'p' } as CameraRecord;
  function scripted(tracks: string[]) {
    const patches: Array<Record<string, unknown>> = [];
    const api = {
      pathsPatch: async (_n: string, p: Record<string, unknown>) => void patches.push(p),
      pathGet: async () => ({ ready: true, source: { type: 'rtspSource' }, tracks }),
    };
    const tester = new CameraTester({ api: () => api as never, log: { mark: () => 0, since: () => [] }, sleep: async () => undefined });
    return { tester, patches };
  }
  it('runs the function with the sound answer, then puts the path back, also when it throws', async () => {
    const { tester, patches } = scripted(['H264', 'MPEG-4 Audio']);
    const out = await tester.withPulled(record, 'tcp', [], async () => 'x');
    expect(out).toEqual({ ok: true, hasAudio: true, value: 'x' });
    expect(patches.at(-1)).toEqual({ source: 'publisher' });
    expect(tester.busy).toBe(false);
    await expect(tester.withPulled(record, 'tcp', [], async () => { throw new Error('boom'); })).rejects.toThrow('boom');
    expect(patches.at(-1)).toEqual({ source: 'publisher' });
    expect(tester.busy).toBe(false);
  });
  it('says there is no sound when the camera has only a picture', async () => {
    const { tester } = scripted(['H264']);
    expect(await tester.withPulled(record, 'tcp', [], async () => 1)).toEqual({ ok: true, hasAudio: false, value: 1 });
  });
});

describe('POST /api/live/audio/measure', () => {
  let h: LiveHarness | null = null;
  afterEach(async () => {
    await h?.close();
    h = null;
  });
  const post = (headers: Record<string, string>, payload?: object) =>
    h!.app.inject({ method: 'POST', url: '/api/live/audio/measure', headers, remoteAddress: '10.168.1.40', ...(payload !== undefined ? { payload } : {}) });

  it('answers the delay for a live:settings caller, refuses the others, and shows the state in the status', async () => {
    const cam = burstSound(MEASURE_SECONDS, 9);
    h = await startLiveHarness({ app: { liveAudioMeasure: { camera: okCamera(), boxInput: () => ({ deviceName: 'Mikrofon' }), capture: async () => stereo(cam, 250) } } });
    const live = await loginAs(h.app, 'live');
    const none = await loginAs(h.app, 'ajk');
    expect((await post(none.headers, { mic: 'boxInput' })).statusCode).toBe(403);
    expect((await h.app.inject({ method: 'POST', url: '/api/live/audio/measure', payload: { mic: 'boxInput' } })).statusCode).toBe(403);
    const before = (await h.app.inject({ method: 'GET', url: '/api/live/status', headers: live.headers, remoteAddress: '10.168.1.40' })).json();
    expect(before.audioMeasure).toEqual({ state: 'idle' });
    const r = await post(live.headers, { mic: 'boxInput' });
    expect(r.statusCode).toBe(200);
    expect(r.headers['cache-control']).toBe('no-store');
    expect(r.json()).toMatchObject({ mic: 'boxInput', avOffsetMs: 250 });
    const after = (await h.app.inject({ method: 'GET', url: '/api/live/status', headers: live.headers, remoteAddress: '10.168.1.40' })).json();
    expect(after.audioMeasure).toMatchObject({ state: 'done', mic: 'boxInput', avOffsetMs: 250 });
    const again = await post(live.headers, { mic: 'boxInput' });
    expect(again.statusCode).toBe(429);
    expect(again.json().code).toBe('measure_rate');
    expect(typeof again.json().errors[0]).toBe('string');
  });

  it('refuses a bad body with a code, and a camera with no sound with its own code', async () => {
    h = await startLiveHarness({ app: { liveAudioMeasure: { camera: okCamera(false), boxInput: () => ({ deviceName: 'Mikrofon' }) } } });
    const live = await loginAs(h.app, 'live');
    const bad = await post(live.headers, { mic: 'x' });
    expect(bad.statusCode).toBe(400);
    expect(bad.json().code).toBe('bad_request');
    const quiet = await post(live.headers, { mic: 'boxInput' });
    expect(quiet.statusCode).toBe(409);
    expect(quiet.json().code).toBe('measure_no_camera_sound');
  });
});
