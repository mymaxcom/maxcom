import { cornerRect } from './pipFrame.ts';
import { PipPump, encoderArgs } from './pipPump.ts';
import type { PumpSpawn } from './pipPump.ts';

/**
 * Can this box carry two pictures? The trial runs the real chain for a few seconds: two generated pictures through two
 * feeders (plain frames on a pipe), the frame clock and the real encoder to the null output. It uses no address and no
 * source. Android has no H.264 encoder in its ffmpeg, so it answers without starting anything.
 */

export type PipCapability = { ok: true } | { ok: false; reason: 'android' | 'encoder' };

export type ChainRun = (ffmpegPath: string, signal?: AbortSignal) => Promise<boolean>;

const PROBE_FPS = 25;
const PROBE_MS = 3000;
const POLL_MS = 50;

/** The three argument lists of the trial at a frame size (default 1280x720: it proves the chain, a live decides the size). */
export function pipProbeArgs(size: { w: number; h: number } = { w: 1280, h: 720 }): { main: string[]; small: string[]; encoder: string[] } {
  const r = cornerRect('br', size.w, size.h);
  const generated = (w: number, h: number): string[] => [
    '-hide_banner', '-loglevel', 'error', '-nostdin', '-re',
    '-f', 'lavfi', '-i', `testsrc2=size=${w}x${h}:rate=${PROBE_FPS}`,
    '-vf', 'format=nv12', '-f', 'rawvideo', '-pix_fmt', 'nv12', 'pipe:1',
  ];
  return {
    main: generated(size.w, size.h),
    small: generated(r.w, r.h),
    encoder: encoderArgs({ out: 'probe', size, fps: PROBE_FPS, sink: 'null' }),
  };
}

export interface ChainOptions {
  spawn?: PumpSpawn;
  durationMs?: number;
  size?: { w: number; h: number };
  /** Aborted when a live starts: the trial ends at once and says false. */
  signal?: AbortSignal;
}

/**
 * Runs the real chain for `durationMs`. True when both feeders delivered, the encoder never ended and about the wanted
 * number of finished frames reached it. Everything it started is ended before it returns.
 */
export async function runPipChain(ffmpegPath: string, o: ChainOptions = {}): Promise<boolean> {
  const size = o.size ?? { w: 1280, h: 720 };
  const duration = o.durationMs ?? PROBE_MS;
  const a = pipProbeArgs(size);
  let encoderEnded = false;
  let mainEnded = false;
  let smallEnded = false;
  let pump: PipPump;
  try {
    pump = new PipPump({
      ffmpeg: ffmpegPath,
      paths: { main: 'probe-main', small: 'probe-small', out: 'probe' },
      width: size.w,
      height: size.h,
      fps: PROBE_FPS,
      corner: 'br',
      feeders: 'qsv',
      spawn: o.spawn,
      args: { feeder: (i) => (i.role === 'main' ? a.main : a.small), encoder: () => a.encoder },
      emit: (e) => {
        if (e.ev === 'encoder_ended' || e.ev === 'failed') encoderEnded = true;
        if (e.ev === 'main_feeder_ended') mainEnded = true;
        if (e.ev === 'small_feeder_ended') smallEnded = true;
      },
    });
  } catch {
    return false;
  }
  try {
    pump.start();
    const t0 = Date.now();
    while (Date.now() - t0 < duration && !encoderEnded && !(mainEnded && smallEnded) && o.signal?.aborted !== true) await new Promise<void>((r) => setTimeout(r, POLL_MS));
    if (o.signal?.aborted === true) return false;
    const s = pump.status();
    return !encoderEnded && !s.failed && s.encoderLaunches === 1 && s.mainFrames > 0 && s.smallFrames > 0 && s.written >= (PROBE_FPS * duration) / 1000 * 0.6;
  } catch {
    return false;
  } finally {
    await pump.stop();
  }
}

/** Android answers at once; elsewhere the real chain runs. A trial that throws or fails is `encoder`. */
export async function probePip(ffmpegPath: string, platform: string = process.platform, run: ChainRun = (p, signal) => runPipChain(p, signal === undefined ? {} : { signal }), signal?: AbortSignal): Promise<PipCapability> {
  if (platform === 'android') return { ok: false, reason: 'android' };
  try {
    return (await (signal === undefined ? run(ffmpegPath) : run(ffmpegPath, signal))) ? { ok: true } : { ok: false, reason: 'encoder' };
  } catch {
    return { ok: false, reason: 'encoder' };
  }
}
