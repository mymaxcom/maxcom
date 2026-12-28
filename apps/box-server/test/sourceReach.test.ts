import { createServer } from 'node:net';
import type { AddressInfo } from 'node:net';
import { describe, expect, it } from 'vitest';
import { pickerState, SourceReach, tcpProbe } from '../src/live/sourceReach.ts';

const URL_A = 'rtsp://viewer:rahsia@10.168.1.20:8554/main';

describe('SourceReach', () => {
  it('asks the camera port once, remembers the answer 8 s, then asks again', async () => {
    let t = 0;
    let up = false;
    const asked: string[] = [];
    const r = new SourceReach({ probe: async (h, p) => (asked.push(`${h}:${p}`), up), now: () => t, boxIps: [] });
    expect(r.silent('a')).toBe(false);
    expect(asked).toEqual([]);
    expect(await r.answers('a', URL_A)).toBe(false);
    expect(r.silent('a')).toBe(true);
    t = 7_999;
    up = true;
    expect(await r.answers('a', URL_A)).toBe(false);
    expect(asked).toEqual(['10.168.1.20:8554']);
    t = 8_000;
    expect(r.silent('a')).toBe(false);
    expect(await r.answers('a', URL_A)).toBe(true);
    expect(asked).toHaveLength(2);
  });

  it('never connects to an address the camera rules refuse (public, the Box itself)', async () => {
    const asked: string[] = [];
    const r = new SourceReach({ probe: async (h) => (asked.push(h), false), now: () => 0, boxIps: ['10.168.1.40'] });
    for (const url of ['rtsp://203.0.113.9/x', 'rtsp://10.168.1.40/x', 'rtsp://camera.example/x', 'http://10.168.1.20/x']) expect(await r.answers(url, url)).toBe(true);
    expect(asked).toEqual([]);
  });

  it('the real probe says yes to a listening port and no to a closed one, and sends no byte', async () => {
    let got = 0;
    const server = createServer((s) => s.on('data', (d) => (got += d.length)));
    await new Promise<void>((res) => server.listen(0, '127.0.0.1', res));
    const port = (server.address() as AddressInfo).port;
    expect(await tcpProbe('127.0.0.1', port, 1_000)).toBe(true);
    await new Promise<void>((res) => server.close(() => res()));
    expect(await tcpProbe('127.0.0.1', port, 1_000)).toBe(false);
    expect(got).toBe(0);
  });
});

describe('pickerState', () => {
  const t = (code: 'ok' | 'unreachable' | 'login' | 'path' | 'codec') => ({ ok: code === 'ok', code });
  it('the probe says unreachable when nothing answers; an old "unreachable" that answers again is unknown, never ready', () => {
    expect(pickerState(t('ok'), false)).toBe('unreachable');
    expect(pickerState(null, false)).toBe('unreachable');
    expect(pickerState(t('ok'), true)).toBe('ready');
    expect(pickerState(null, true)).toBe('unknown');
    expect(pickerState(t('unreachable'), true)).toBe('unknown');
    for (const code of ['login', 'path', 'codec'] as const) expect(pickerState(t(code), true), code).toBe('unreachable');
    // not asked (push, SRT, switched off, busy): the last test alone
    expect(pickerState(t('unreachable'), null)).toBe('unreachable');
  });
});
