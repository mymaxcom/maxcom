import { srtUrlSecrets } from '@surau/core';
import type { CameraTestCode, CameraTestResult, MediamtxLogTail } from './camera.ts';
import { TEST_PATH, VIDEO_TRACK } from './camera.ts';
import type { LiveSecrets, MediamtxApi } from './mediamtx.ts';
import { SLOT_PATH } from './sourceIngest.ts';
import type { SourceRecord } from './sourceStore.ts';

/**
 * The box test of the saved sources that `CameraTester` does not cover (plan 2026.12.1, Task 7): an srt pull source and
 * a push source. An rtsp source stays with `CameraTester`.
 *
 * An srt pull drives the spare path `surau-uji` to the address and reads what arrived, as the camera test does, and puts
 * the path back to `publisher` on every outcome. A push source is only read: its own slot path is looked at once and
 * nothing is pulled or changed in MediaMTX. Nothing returned or logged here holds an address, a key or a passphrase.
 */

/** A test answer; `detail: 'waiting'` marks a push source with nothing arriving (the answer is not a failure of the box). */
export type SourceTestResult = CameraTestResult & { detail?: 'waiting' };

export type SrtFailure = 'login' | 'no_answer' | 'unknown';

const SRT_SOURCE_LINE = /\[path surau-uji\] \[SRT source\] (.*)$/;

/**
 * The reason an srt pull failed, from the MediaMTX lines of that attempt. The text is matched against fixed patterns and
 * never returned. The newest recognised line decides.
 */
export function srtFailureReason(lines: readonly string[]): SrtFailure {
  let found: SrtFailure = 'unknown';
  for (const line of lines) {
    const m = SRT_SOURCE_LINE.exec(line);
    if (m === null) continue;
    const text = m[1] ?? '';
    if (/badsecret|bad secret|passphrase|unauthor|not authorized|wrong key|decrypt|rejected/i.test(text)) found = 'login';
    else if (/connectex|actively refused|connection refused|i\/o timeout|timed out|timeout|no route to host|network is unreachable|connection setup/i.test(text)) found = 'no_answer';
  }
  return found;
}

export interface SourceTesterOptions {
  /** The loopback MediaMTX client; null while MediaMTX is not running. Read at every test. */
  api: () => Pick<MediamtxApi, 'pathGet' | 'pathsPatch'> | null;
  log: MediamtxLogTail;
  /** The live session redactor: the passphrase is added before the address leaves this module. */
  secrets?: LiveSecrets | null;
  now?: () => Date;
  sleep?: (ms: number) => Promise<void>;
  /** How long one srt pull test waits for a picture (default 15 s). */
  readyTimeoutMs?: number;
  pollMs?: number;
}

export class SourceTester {
  private readonly o: SourceTesterOptions;
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly now: () => Date;
  private running = false;

  constructor(o: SourceTesterOptions) {
    this.o = o;
    this.sleep = o.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
    this.now = o.now ?? (() => new Date());
  }

  /** True while a pull test holds the spare path (one at a time; the camera tester uses the same path). */
  get busy(): boolean {
    return this.running;
  }

  private done(code: CameraTestCode, extra: Partial<SourceTestResult> = {}): SourceTestResult {
    return { code, ok: code === 'ok', at: this.now().toISOString(), hasAudio: null, codecs: [], transport: null, ...extra };
  }

  /** Never throws; the answer holds fixed codes only. */
  async test(r: SourceRecord): Promise<SourceTestResult> {
    if (r.mode === 'push') return this.testPush(r);
    if (r.type === 'srt' && r.camera !== undefined) return this.testSrtPull(r.camera.url);
    return this.done('unavailable');
  }

  private verdict(tracks: string[]): SourceTestResult {
    const video = tracks.filter((t) => VIDEO_TRACK.test(t));
    const hasAudio = tracks.some((t) => !VIDEO_TRACK.test(t));
    const extra = { hasAudio, codecs: tracks.slice(0, 8) };
    // the box path can only decode H.264 (plan 3.3)
    return video.some((t) => /^(H264|H\.264)$/i.test(t)) ? this.done('ok', extra) : this.done('codec', extra);
  }

  private async testPush(r: SourceRecord): Promise<SourceTestResult> {
    const api = this.o.api();
    if (api === null || r.slot === undefined) return this.done('unavailable');
    try {
      const p = await api.pathGet(SLOT_PATH(r.slot));
      if (!p.ready) return this.done('unreachable', { detail: 'waiting' });
      return this.verdict(p.tracks);
    } catch {
      return this.done('unavailable');
    }
  }

  private async testSrtPull(url: string): Promise<SourceTestResult> {
    if (this.o.api() === null) return this.done('unavailable');
    if (this.running) return this.done('busy');
    this.running = true;
    try {
      // the passphrase must be scrubbed from the MediaMTX log before MediaMTX ever sees it
      this.o.secrets?.add(...srtUrlSecrets(url));
      const api = this.o.api();
      if (api === null) return this.done('unavailable');
      const mark = this.o.log.mark();
      await api.pathsPatch(TEST_PATH, { source: url, sourceOnDemand: false });
      const pollMs = this.o.pollMs ?? 250;
      const end = Date.now() + (this.o.readyTimeoutMs ?? 15_000);
      for (;;) {
        const p = await api.pathGet(TEST_PATH);
        if (p.ready && p.source?.type === 'srtSource') return this.verdict(p.tracks);
        const reason = srtFailureReason(this.o.log.since(mark));
        if (reason === 'login') return this.done('login');
        if (Date.now() >= end) return this.done('unreachable');
        await this.sleep(pollMs);
      }
    } catch {
      return this.done('unavailable');
    } finally {
      try {
        await this.o.api()?.pathsPatch(TEST_PATH, { source: 'publisher' });
      } catch {
        console.warn('live sources: the test path could not be put back (reason: restore_failed)');
      }
      this.running = false;
    }
  }
}
