import { describe, expect, it } from 'vitest';
import { CAMERA_CONTROL_ACTIONS, CAMERA_CONTROL_DEFAULT, CAMERA_CONTROL_PROTOCOLS, parseCameraCapability, sanitiseCameraModel } from '../src/index.ts';

const GOOD = { protocol: 'visca', found: ['visca', 'onvif'], actions: ['preset', 'reset', 'power'], presets: 3, power: 'standby', model: 'VISCA 0001-0412', checkedAt: '2026-12-10T08:00:00.000Z', reachable: true, loginFailed: false };

describe('camera control capability (2026.12.1 build 2)', () => {
  it('names the four protocols and the six actions of the contract', () => {
    expect([...CAMERA_CONTROL_PROTOCOLS]).toEqual(['http', 'osc', 'visca', 'onvif']);
    expect([...CAMERA_CONTROL_ACTIONS]).toEqual(['preset', 'reset', 'tracking', 'focus', 'exposure', 'power']);
  });

  it('a new setting is off, never scanned and does not wake the camera', () => {
    expect(CAMERA_CONTROL_DEFAULT.capability).toBeNull();
    expect(CAMERA_CONTROL_DEFAULT.wakeOnLive).toBe(false);
    expect(CAMERA_CONTROL_DEFAULT.enabled).toBe(false);
  });

  it('keeps a well-formed capability and a nothing-answered one', () => {
    expect(parseCameraCapability(GOOD)).toEqual(GOOD);
    const none = { protocol: null, found: [], actions: [], presets: 0, power: null, model: null, checkedAt: GOOD.checkedAt, reachable: true, loginFailed: false };
    expect(parseCameraCapability(none)).toEqual(none);
  });

  it('reads an older record without reachable as reachable and without loginFailed as false; keeps both flags when present', () => {
    const { reachable: _r, loginFailed: _l, ...old } = GOOD;
    expect(parseCameraCapability(old)).toEqual({ ...old, reachable: true, loginFailed: false });
    expect(parseCameraCapability({ ...GOOD, reachable: false, loginFailed: true })).toMatchObject({ reachable: false, loginFailed: true });
    expect(parseCameraCapability({ ...GOOD, reachable: 'no', loginFailed: 'yes' })).toMatchObject({ reachable: true, loginFailed: false });
  });

  it('refuses anything that is not the contract shape', () => {
    for (const bad of [null, 'x', [], { ...GOOD, protocol: 'telnet' }, { ...GOOD, found: ['http', 'ftp'] }, { ...GOOD, actions: ['fly'] }, { ...GOOD, presets: 4 }, { ...GOOD, presets: 1.5 }, { ...GOOD, power: 'off' }, { ...GOOD, checkedAt: 'yesterday' }, { ...GOOD, checkedAt: '' }, { ...GOOD, found: 'visca' }]) {
      expect(parseCameraCapability(bad)).toBeNull();
    }
  });

  it('cleans the model text: printable only, one line, at most 40 characters', () => {
    expect(sanitiseCameraModel('  Cam\u0000 \n 2 ‮é  ')).toBe('Cam 2');
    expect(sanitiseCameraModel('x'.repeat(100))).toHaveLength(40);
    expect(sanitiseCameraModel('\u0001\u0002')).toBeNull();
    expect(sanitiseCameraModel(7)).toBeNull();
    expect(parseCameraCapability({ ...GOOD, model: 'A\u0007B' })?.model).toBe('A B');
  });
});
