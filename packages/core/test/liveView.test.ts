import { describe, expect, it } from 'vitest';
import {
  HEADLINE_ORDER,
  LIVE_ERROR_CODES,
  composeLiveView,
  headlineOf,
  isLiveErrorCode,
  parseNextLivePatch,
  type LiveParts,
} from '../src/live/liveView.ts';
import { LIVE_WARNINGS } from '../src/live/types.ts';

const PARTS: LiveParts = {
  picture: { state: 'received', name: 'Kamera' },
  sound: { state: 'onAir', name: 'Mikrofon' },
  tv: { state: 'showing', count: 1 },
  youtube: { state: 'live' },
  recording: { state: 'off' },
};

describe('headlineOf: one problem chosen by a fixed order', () => {
  it('is null with no warning', () => {
    expect(headlineOf([])).toBeNull();
  });

  it('puts a lost picture before a silent sound before YouTube before the rest', () => {
    expect(headlineOf(['server_busy', 'box_mic_silent', 'no_video_from_camera'])).toBe('no_video_from_camera');
    expect(headlineOf(['server_busy', 'upload_behind', 'box_mic_silent'])).toBe('box_mic_silent');
    expect(headlineOf(['server_busy', 'upload_behind'])).toBe('upload_behind');
    expect(headlineOf(['quality_lowered', 'server_busy'])).toBe('server_busy');
  });

  it('a YouTube code (not in LIVE_WARNINGS) ranks between sound and the lag warnings', () => {
    expect(headlineOf(['upload_behind', 'no_internet'])).toBe('no_internet');
    expect(headlineOf(['no_internet', 'audio_source_lost'])).toBe('audio_source_lost');
  });

  it('does not depend on the order the warnings come in', () => {
    const a = ['small_lost', 'server_busy', 'audio_mix_failed'];
    expect(headlineOf(a)).toBe(headlineOf([...a].reverse()));
  });

  it('every warning code of the contract has a place in the order', () => {
    for (const w of LIVE_WARNINGS) expect(HEADLINE_ORDER).toContain(w);
    expect(new Set(HEADLINE_ORDER).size).toBe(HEADLINE_ORDER.length);
  });
});

describe('composeLiveView: the phase', () => {
  const base = { parts: PARTS, warnings: [] as string[], sessionOpen: true, ending: false, endedRecently: false, everReceived: true };

  it('no session: ready, ended for a while after a stop, ending while the stop cleans up', () => {
    expect(composeLiveView({ ...base, sessionOpen: false }).phase).toBe('ready');
    expect(composeLiveView({ ...base, sessionOpen: false, endedRecently: true }).phase).toBe('ended');
    expect(composeLiveView({ ...base, sessionOpen: false, ending: true, endedRecently: true }).phase).toBe('ending');
  });

  it('a session whose picture never came is starting', () => {
    expect(composeLiveView({ ...base, everReceived: false, parts: { ...PARTS, picture: { state: 'ready', name: 'Kamera' } } }).phase).toBe('starting');
  });

  it('a running live is live, or attention with a problem that needs a look', () => {
    expect(composeLiveView(base).phase).toBe('live');
    const v = composeLiveView({ ...base, warnings: ['box_mic_silent'] });
    expect(v.phase).toBe('attention');
    expect(v.headline).toBe('box_mic_silent');
  });

  it('a lost picture is attention even before the warning is raised', () => {
    expect(composeLiveView({ ...base, parts: { ...PARTS, picture: { state: 'lost', name: 'Kamera' } } }).phase).toBe('attention');
  });

  it('advisory warnings stay a headline but do not change the phase', () => {
    const v = composeLiveView({ ...base, warnings: ['quality_lowered'] });
    expect(v.phase).toBe('live');
    expect(v.headline).toBe('quality_lowered');
  });
});

describe('parseNextLivePatch', () => {
  it('accepts any subset of the five choices', () => {
    expect(parseNextLivePatch({ picture: 'phone' })).toEqual({ picture: 'phone' });
    expect(parseNextLivePatch({ sound: 'boxInput', tv: false, youtube: true, recording: true })).toEqual({
      sound: 'boxInput',
      tv: false,
      youtube: true,
      recording: true,
    });
    expect(parseNextLivePatch({ sound: null })).toEqual({ sound: null });
  });

  it('refuses unknown keys, wrong types, bad pictures and an empty patch', () => {
    for (const bad of [null, [], 'x', {}, { x: 1 }, { picture: 'nope' }, { picture: 3 }, { sound: 'mic' }, { tv: 'yes' }, { youtube: 1 }, { recording: null }, { picture: 'phone', extra: true }]) {
      expect(parseNextLivePatch(bad), JSON.stringify(bad)).toBeNull();
    }
  });
});

describe('LIVE_ERROR_CODES', () => {
  it('every code has an HTTP status and is recognised', () => {
    for (const [code, status] of Object.entries(LIVE_ERROR_CODES)) {
      expect(status).toBeGreaterThanOrEqual(400);
      expect(isLiveErrorCode(code)).toBe(true);
    }
    expect(isLiveErrorCode('anything_else')).toBe(false);
    expect(LIVE_ERROR_CODES.no_session).toBe(409);
    expect(LIVE_ERROR_CODES.pip_unavailable).toBe(409);
  });
});
