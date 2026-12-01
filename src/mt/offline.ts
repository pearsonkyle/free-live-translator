import type { MtManifest } from '../models/mtManifest';

export type Translate = (text: string) => Promise<string>;

/** Upper bound on generated tokens, so a bad input cannot stall the queue. */
const MAX_NEW_TOKENS = 256;

/**
 * Loads opus-mt-zh-en (8-bit ONNX) with transformers.js on single-threaded
 * WebAssembly. All files come through `modelFetch`, i.e. from our own origin.
 */
export async function createOfflineTranslator(
  manifest: MtManifest,
  baseUrl: string,
  modelFetch: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>,
): Promise<Translate> {
  const { env, pipeline } = await import('@huggingface/transformers');
  env.allowRemoteModels = false;
  env.allowLocalModels = true;
  env.localModelPath = `${baseUrl}models/`;
  // Our downloader already caches verified parts; avoid a second copy.
  env.useBrowserCache = false;
  env.fetch = modelFetch;
  const wasm = env.backends.onnx.wasm;
  if (wasm) {
    wasm.numThreads = 1;
    wasm.wasmPaths = {
      mjs: `${baseUrl}ort/ort-wasm-simd-threaded.mjs`,
      wasm: `${baseUrl}ort/ort-wasm-simd-threaded.wasm`,
    };
  }

  const translator = await pipeline('translation', manifest.model, {
    dtype: 'q8',
    device: 'wasm',
  });

  return async (text: string): Promise<string> => {
    const output: unknown = await translator(text, { max_new_tokens: MAX_NEW_TOKENS });
    const first: unknown = Array.isArray(output) ? output[0] : output;
    const translated =
      typeof first === 'object' && first !== null
        ? (first as Record<string, unknown>)['translation_text']
        : undefined;
    if (typeof translated !== 'string') {
      throw new Error('Translator returned an unexpected result');
    }
    return translated.trim();
  };
}
