import { Worker } from 'node:worker_threads';
import type { AdjustedImage, ImageSlotKey } from '@surau/core';

/**
 * Makes one public picture in a thread of its own: decoding a large photo takes up to about two seconds, which would
 * stop every request. A picture that cannot be made, or that breaks the thread, gives null; one that takes too long gives
 * `timeout` (the server may only have been busy).
 */

export type PublicPicture = { type: string; bytes: Buffer };
/** `adjust`: the crop, turn or background removal to apply first; null when there is none. `slot`: what the picture is of. `cancel` ends the work. */
export type MakePicture = (path: string, adjust: AdjustedImage | null, slot: ImageSlotKey) => { done: Promise<PublicPicture | null | 'timeout'>; cancel: () => void };

const TIME_LIMIT_MS = 20_000;

export const makeWithin = (limitMs: number): MakePicture => (path, adjust, slot) => {
  const worker = new Worker(new URL('./pictureWorker.ts', import.meta.url), { workerData: { path, adjust, slot }, execArgv: [], resourceLimits: { maxOldGenerationSizeMb: 512 } });
  const cancel = (): void => void worker.terminate();
  const done = new Promise<PublicPicture | null | 'timeout'>((resolve) => {
    const timer = setTimeout(() => {
      resolve('timeout');
      cancel();
    }, limitMs);
    const end = (v: PublicPicture | null): void => {
      clearTimeout(timer);
      resolve(v);
    };
    worker.once('message', (m: { type: string; bytes: Uint8Array } | null) => end(m === null ? null : { type: m.type, bytes: Buffer.from(m.bytes) }));
    worker.once('error', () => end(null));
    worker.once('exit', () => end(null));
  });
  return { done, cancel };
};

export const makeInThread = makeWithin(TIME_LIMIT_MS);
