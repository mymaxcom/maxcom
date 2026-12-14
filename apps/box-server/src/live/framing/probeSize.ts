import { spawn as realSpawn } from 'node:child_process';
import type { PictureSize } from './framingTypes.ts';

/**
 * The size of the camera picture, asked of the camera's own stream before the cropping feeder starts (the crop window is in
 * pixels of that picture). One short ffmpeg run on the Box's loopback address; the size is read from its stream line.
 */

const PROBE_WAIT_MS = 10_000;

/** `Video: h264 (High), yuv420p(tv), 1920x1080 [SAR 1:1 DAR 16:9], 25 fps` gives 1920 by 1080; null when there is none. */
export function parseVideoSize(text: string): PictureSize | null {
  const m = /Stream #\d+:\d+[^\n]*?Video:[^\n]*?[ ,](\d{3,5})x(\d{3,5})(?=[ ,\[\n]|$)/.exec(text);
  if (m === null) return null;
  const w = Number(m[1]);
  const h = Number(m[2]);
  // the feeder and the crop work in whole even numbers: a picture with an odd edge loses one pixel
  const size = { w: w - (w % 2), h: h - (h % 2) };
  return size.w >= 160 && size.h >= 90 && size.w <= 7680 && size.h <= 4320 ? size : null;
}

export interface ProbeChild {
  stderr: { on(ev: 'data', fn: (d: Buffer) => void): unknown } | null;
  kill(sig?: NodeJS.Signals): boolean;
  once(ev: 'exit' | 'error', fn: (...a: unknown[]) => void): unknown;
}
export type ProbeSpawn = (cmd: string, args: string[], opts: { stdio: Array<'ignore' | 'pipe'>; windowsHide: boolean; env: NodeJS.ProcessEnv }) => ProbeChild;

export function probeArgs(url: string): string[] {
  return ['-hide_banner', '-loglevel', 'info', '-nostdin', '-rtsp_transport', 'tcp', '-timeout', '5000000', '-i', url, '-an', '-frames:v', '1', '-f', 'null', '-'];
}

/** The camera picture's size, or null when it cannot be read within the wait. */
export function probeVideoSize(ffmpeg: string, url: string, env: NodeJS.ProcessEnv, spawn: ProbeSpawn = realSpawn as unknown as ProbeSpawn, waitMs = PROBE_WAIT_MS): Promise<PictureSize | null> {
  return new Promise((resolve) => {
    let text = '';
    let done = false;
    let child: ProbeChild;
    const finish = (r: PictureSize | null): void => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      try {
        child?.kill('SIGKILL');
      } catch {
        /* already gone */
      }
      resolve(r);
    };
    const timer = setTimeout(() => finish(parseVideoSize(text)), waitMs);
    try {
      child = spawn(ffmpeg, probeArgs(url), { stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true, env });
    } catch {
      return finish(null);
    }
    child.stderr?.on('data', (d) => {
      if (text.length < 16_384) text += d.toString('utf8');
      const s = parseVideoSize(text);
      if (s !== null) finish(s);
    });
    child.once('exit', () => finish(parseVideoSize(text)));
    child.once('error', () => finish(null));
  });
}
