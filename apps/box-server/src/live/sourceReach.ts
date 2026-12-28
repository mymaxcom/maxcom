import { connect } from 'node:net';
import type { VideoSourceState } from '@surau/core';
import { cameraAddressReason, cameraAuthorityOf } from './camera.ts';

/**
 * Whether a saved camera the Box pulls answers on the network now, for the Live screen's source picker: one TCP
 * connection to its port, closed at once. No byte is sent, so no RTSP session is opened and no login is used. The
 * answer is kept for some seconds. Only the picker asks, so a camera is left alone while nobody is on that screen.
 * Addresses the camera rules refuse (not a private IPv4, the Box itself) are never connected to.
 */

export type TcpProbe = (host: string, port: number, timeoutMs: number) => Promise<boolean>;

const TTL_MS = 8_000;
const TIMEOUT_MS = 1_500;
const RTSP_DEFAULT_PORT = 554;

export const tcpProbe: TcpProbe = (host, port, timeoutMs) =>
  new Promise((resolve) => {
    const socket = connect({ host, port });
    const done = (ok: boolean): void => {
      socket.destroy();
      resolve(ok);
    };
    socket.setTimeout(timeoutMs, () => done(false));
    socket.once('connect', () => done(true));
    socket.once('error', () => done(false));
  });

/**
 * What the picker says of a pulled source: its last test, corrected by whether it answers now (null = not asked). No
 * answer is unreachable. A test that could not reach it says nothing once it answers again (`unknown`, never `ready`);
 * a wrong login, path or codec stays.
 */
export function pickerState(lastTest: { ok: boolean; code: string } | null, answers: boolean | null): VideoSourceState {
  if (answers === false) return 'unreachable';
  if (lastTest === null) return 'unknown';
  if (lastTest.ok) return 'ready';
  return answers === true && lastTest.code === 'unreachable' ? 'unknown' : 'unreachable';
}

export class SourceReach {
  private readonly probe: TcpProbe;
  private readonly now: () => number;
  private readonly boxIps: readonly string[];
  private readonly seen = new Map<string, { url: string; at: number; ok: Promise<boolean>; known: boolean | null }>();

  constructor(o: { probe?: TcpProbe; now: () => number; boxIps: readonly string[] }) {
    this.probe = o.probe ?? tcpProbe;
    this.now = o.now;
    this.boxIps = o.boxIps;
  }

  /** False only when the camera did not answer; an address that may not be probed answers true (nothing is said of it). */
  answers(id: string, url: string): Promise<boolean> {
    const old = this.seen.get(id);
    if (old !== undefined && old.url === url && this.now() - old.at < TTL_MS) return old.ok;
    const authority = cameraAddressReason(url, this.boxIps) === null ? cameraAuthorityOf(url) : null;
    if (authority === null) return Promise.resolve(true);
    const [host = '', port] = authority.slice(authority.indexOf('//') + 2).split(':');
    const entry = { url, at: this.now(), known: null as boolean | null, ok: Promise.resolve(true) };
    entry.ok = this.probe(host, port === undefined ? RTSP_DEFAULT_PORT : Number(port), TIMEOUT_MS)
      .catch(() => true)
      .then((ok) => (entry.known = ok));
    this.seen.set(id, entry);
    return entry.ok;
  }

  /** The last recent answer was "no answer". Never starts a probe. */
  silent(id: string): boolean {
    const e = this.seen.get(id);
    return e !== undefined && e.known === false && this.now() - e.at < TTL_MS;
  }
}
