import { describe, expect, it } from 'vitest';
import { AUDIO_MEASURE_CODES, LIVE_ERROR_CODES, LIVE_WARNINGS, LIVE_WARNING_CODES, headlineOf, isLiveWarningCode } from '../src/index.ts';

describe('the table of every code the live screen may see', () => {
  it('holds every standing warning of LIVE_WARNINGS, and the ones the app asked for by name', () => {
    for (const w of LIVE_WARNINGS) expect(LIVE_WARNING_CODES, w).toHaveProperty(w);
    for (const w of ['pip_stepped_down', 'small_lost', 'ingest_wrong_key', 'rtmp_after_live', 'rtmp_port_blocked', 'youtube_quota', 'cloud_unreachable', 'no_internet']) {
      expect(isLiveWarningCode(w), w).toBe(true);
    }
    expect(isLiveWarningCode('colour')).toBe(false);
  });
  it('the two pictures on YouTube that were given up: a notice only, the live is fine', () => {
    expect(LIVE_WARNINGS).toContain('youtube_pip_stepped_down');
    expect(LIVE_WARNING_CODES).toHaveProperty('youtube_pip_stepped_down', { where: 'status', kind: 'advisory' });
    expect(headlineOf(['youtube_pip_stepped_down', 'camera_slow'])).toBe('camera_slow');
    expect(headlineOf(['youtube_pip_stepped_down'])).toBe('youtube_pip_stepped_down');
    expect(LIVE_ERROR_CODES).toHaveProperty('youtube_pip_unavailable', 409);
  });
  it('says where each code appears and what kind it is', () => {
    for (const [code, row] of Object.entries(LIVE_WARNING_CODES)) {
      expect(['status', 'start', 'sources'], code).toContain(row.where);
      expect(['picture', 'sound', 'youtube', 'box', 'advisory'], code).toContain(row.kind);
    }
  });
  it('the refusal tables the contract lists are there', () => {
    expect(LIVE_ERROR_CODES.auto_frame_unavailable).toBe(409);
    expect(LIVE_ERROR_CODES.pip_unavailable).toBe(409);
    expect(AUDIO_MEASURE_CODES.measure_no_camera_sound).toBe(409);
  });
});
