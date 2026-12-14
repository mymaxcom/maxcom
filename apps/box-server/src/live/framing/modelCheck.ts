import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

/**
 * The person model the Box ships (YOLOX-Nano, Apache-2.0, input 416 square, output [1, 3549, 85]). Its SHA-256 is pinned
 * here: the start check and every detector process refuse a file that is not exactly this one.
 */

export const MODEL_FILE = 'yolox_nano.onnx';
export const MODEL_SHA256 = 'c789161ed43c8269fcd4e67c67eeeb4e80c622da2eb296a20bc6007bd18a0b7d';

/** Where the Box keeps the model: `models/` of the Box server folder (it ships there in the release). */
export function modelPath(): string {
  return fileURLToPath(new URL(`../../../models/${MODEL_FILE}`, import.meta.url));
}

export type ModelState = 'ok' | 'missing' | 'mismatch';

export function sha256Of(bytes: Buffer): string {
  return createHash('sha256').update(bytes).digest('hex');
}

/** Reads the file and compares its hash with `expected` (default the pinned one). */
export async function verifyModel(path: string, expected: string = MODEL_SHA256): Promise<ModelState> {
  let bytes: Buffer;
  try {
    bytes = await readFile(path);
  } catch {
    return 'missing';
  }
  return sha256Of(bytes) === expected.toLowerCase() ? 'ok' : 'mismatch';
}
