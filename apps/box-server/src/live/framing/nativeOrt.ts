import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import type { OrtLike, OrtSession } from './personDetector.ts';

/**
 * The ONNX Runtime of the Box: the native binding of the `onnxruntime-node` package (1.31.1, MIT), used directly. The
 * package's own JavaScript wrapper needs three more packages that only its install script and its types use; the binding
 * needs none of them, so the Box ships only the binding and the runtime library of the package (Windows x64, CPU provider).
 * Everything here is looked for on disk, never fetched.
 */

export const ORT_PACKAGE_VERSION = '1.31.1';

const LOG_LEVEL_ERROR = 3;

/** What the binding builds its answers from, and what it reads in an input: type, data, dims, location. */
class TensorLike {
  readonly type: string;
  readonly data: Float32Array;
  readonly dims: number[];
  readonly location = 'cpu';
  constructor(type: 'float32', data: Float32Array, dims: number[]) {
    this.type = type;
    this.data = data;
    this.dims = dims;
  }
}

interface NativeMeta {
  name: string;
  isTensor: boolean;
}

interface NativeSession {
  inputMetadata: NativeMeta[];
  outputMetadata: NativeMeta[];
  loadModel(path: string, options: Record<string, unknown>): Promise<void>;
  loadModel(buffer: ArrayBufferLike, byteOffset: number, byteLength: number, options: Record<string, unknown>): Promise<void>;
  run(feeds: Record<string, unknown>, fetches: Record<string, null>, options: Record<string, unknown>): Record<string, { data: ArrayLike<number>; dims?: readonly number[] }>;
  dispose(): void;
}

interface NativeBinding {
  initOrtOnce(logLevel: number, tensor: unknown, isMainThread: boolean): void;
  InferenceSession: new () => NativeSession;
}

export interface NativeOrtOptions {
  /** The folder of the package (default: where `onnxruntime-node` resolves from this file). */
  packageDir?: string;
  platform?: string;
  arch?: string;
  /** Loads the `.node` file (tests). */
  load?: (file: string) => unknown;
}

let initialised = false;

/** The binding's file inside the package folder. */
export function bindingFile(packageDir: string, platform: string, arch: string): string {
  return join(packageDir, 'bin', 'napi-v6', platform, arch, 'onnxruntime_binding.node');
}

export function loadNativeOrt(o: NativeOrtOptions = {}): OrtLike {
  const req = createRequire(import.meta.url);
  const dir = o.packageDir ?? dirname(req.resolve('onnxruntime-node/package.json'));
  const file = bindingFile(dir, o.platform ?? process.platform, o.arch ?? process.arch);
  const binding = (o.load ?? ((f: string) => req(f) as unknown))(file) as NativeBinding;
  if (!initialised) {
    binding.initOrtOnce(LOG_LEVEL_ERROR, TensorLike, true);
    initialised = true;
  }
  return {
    Tensor: TensorLike as unknown as OrtLike['Tensor'],
    InferenceSession: {
      async create(model: string | Uint8Array, options: Record<string, unknown> = {}): Promise<OrtSession> {
        // the package's own wrapper waits one turn of the loop before it loads; the load itself is asynchronous
        await new Promise<void>((r) => setImmediate(r));
        const native = new binding.InferenceSession();
        if (typeof model === 'string') await native.loadModel(model, options);
        else await native.loadModel(model.buffer, model.byteOffset, model.byteLength, options);
        const inputNames = native.inputMetadata.map((m) => m.name);
        const outputNames = native.outputMetadata.map((m) => m.name);
        return {
          inputNames,
          outputNames,
          async run(feeds) {
            await new Promise<void>((r) => setImmediate(r));
            const fetches: Record<string, null> = {};
            for (const n of outputNames) fetches[n] = null;
            return native.run(feeds, fetches, {});
          },
          release() {
            native.dispose();
            return Promise.resolve();
          },
        };
      },
    },
  };
}
