import { readFileSync } from 'node:fs';
import { parentPort, workerData } from 'node:worker_threads';
import type { AdjustedImage, ImageSlotKey } from '@surau/core';
import { publicPicture } from './picture.ts';

/** The thread of `makePicture.ts`: one file in, its public version (or null) out. */
const { path, adjust, slot } = workerData as { path: string; adjust: AdjustedImage | null; slot: ImageSlotKey };
parentPort!.postMessage(publicPicture(readFileSync(path), adjust, slot));
