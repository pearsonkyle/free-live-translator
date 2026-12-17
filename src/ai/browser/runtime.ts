import type {
  ChatCompletionChunk,
  ChatCompletionParams,
  ModelManager,
  Wllama,
} from '@wllama/wllama';
import compatWasmAsset from '@wllama/wllama-compat/wasm/wllama.wasm?url';
import wasmAsset from '@wllama/wllama/esm/wasm/wllama.wasm?url';
import { type BrowserModel, modelSource } from './catalog';
import type { ModelStore } from './library';

/**
 * The in-browser engine: llama.cpp compiled to WebAssembly (wllama, MIT).
 * Only imported once the learner picks "In this browser", so the 10 MB runtime
 * never loads for anyone else. Both WebAssembly builds are served from this
 * site (never a CDN) and kept in their own cache, so it works offline.
 */

export const RUNTIME_CACHE_NAME = 'ai-runtime-v1';

/** The relaxed-SIMD probe wllama uses to pick its build. */
const RELAXED_SIMD_PROBE = new Uint8Array([
  0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 15, 1, 13, 0, 65, 0, 253, 15,
  65, 0, 253, 15, 253, 128, 2, 11,
]);

/**
 * Safari (and other browsers without JSPI or relaxed SIMD) need the slower
 * "compat" build; Firefox runs the main build unless relaxed SIMD is missing.
 */
export function needsCompatBuild(): boolean {
  const relaxed = WebAssembly.validate(RELAXED_SIMD_PROBE);
  const jspi = 'Suspending' in WebAssembly;
  const firefox = /Firefox\/[0-9.]+(?:\s|$)/.test(navigator.userAgent);
  return firefox ? !relaxed : !jspi || !relaxed;
}

/** Only cache the browser's selected build. The optional runtime is outside the app precache. */
async function runtimeAsset(asset: string, signal?: AbortSignal): Promise<Response> {
  const absolute = new URL(asset, document.baseURI).href;
  const storage = typeof caches === 'undefined' ? null : await caches.open(RUNTIME_CACHE_NAME);
  let response = (await storage?.match(absolute)) ?? null;
  if (!response) {
    const fetched = await fetch(absolute, signal ? { signal } : {});
    if (!fetched.ok) {
      throw new Error(`Could not load ${absolute}`);
    }
    await storage?.put(absolute, fetched.clone());
    response = fetched;
  }
  return response;
}

async function cachedAssetUrl(asset: string): Promise<string> {
  return URL.createObjectURL(await (await runtimeAsset(asset)).blob());
}

let manager: Promise<ModelManager> | null = null;

/** The saved models, shared by downloads and the engine; needs no WebAssembly. */
function modelManager(): Promise<ModelManager> {
  manager ??= import('@wllama/wllama').then(
    ({ ModelManager: Manager }) => new Manager({ allowOffline: true, parallelDownloads: 2 }),
  );
  return manager;
}

let wllama: Promise<Wllama> | null = null;

async function createWllama(): Promise<Wllama> {
  const { Wllama: WllamaClass, LoggerWithoutDebug } = await import('@wllama/wllama');
  const models = await modelManager();
  const compat = needsCompatBuild();
  const instance = new WllamaClass(
    // wllama needs a main build address even in compat mode; it is only fetched when used.
    { default: compat ? wasmAsset : await cachedAssetUrl(wasmAsset) },
    {
      allowOffline: true,
      logger: LoggerWithoutDebug,
      modelManager: models,
      cacheManager: models.cacheManager,
    },
  );
  // Only its second parameter is deprecated; the method itself is current.
  // eslint-disable-next-line @typescript-eslint/no-deprecated
  instance.setCompat(compat ? { wasm: await cachedAssetUrl(compatWasmAsset) } : null);
  return instance;
}

function engine(): Promise<Wllama> {
  wllama ??= createWllama().catch((error: unknown) => {
    wllama = null;
    throw error;
  });
  return wllama;
}

/** The model store over wllama's private file storage (OPFS). */
export function wllamaStore(): ModelStore {
  return {
    async prepareRuntime(signal) {
      await runtimeAsset(needsCompatBuild() ? compatWasmAsset : wasmAsset, signal);
    },
    async download(source, { onProgress, signal }) {
      const models = await modelManager();
      await models.downloadModel(source, {
        progressCallback: ({ loaded, total }) => {
          onProgress(loaded, total);
        },
        ...(signal ? { signal } : {}),
      });
    },
    async open(url) {
      return await (await modelManager()).cacheManager.open(url);
    },
    async remove(source) {
      const { cacheManager } = await modelManager();
      for (const url of [source.url, source.mmprojUrl]) {
        if (url) {
          await cacheManager.delete(url);
        }
      }
    },
  };
}

/** What the browser provider needs from an engine; tests pass a fake one. */
export interface BrowserEngine {
  load(model: BrowserModel, context: number): Promise<void>;
  stream(params: Record<string, unknown>, signal?: AbortSignal): Promise<AsyncIterable<unknown>>;
  unload(): Promise<void>;
}

const IDLE_MS = 5 * 60_000;

/**
 * One model at a time, freed after five idle minutes to give the memory back.
 * Never while an answer is being written: on a slow phone, reading a long
 * prompt alone can take longer than that.
 */
export class WllamaEngine implements BrowserEngine {
  private loaded: { id: string; context: number } | null = null;
  private idle: ReturnType<typeof setTimeout> | null = null;
  private active = 0;

  async load(model: BrowserModel, context: number): Promise<void> {
    this.touch();
    if (this.loaded?.id === model.id && this.loaded.context === context) {
      return;
    }
    const instance = await engine();
    if (instance.isModelLoaded()) {
      await instance.exit();
      wllama = null;
    }
    const fresh = await engine();
    const saved = await (await modelManager()).getModelOrDownload(modelSource(model));
    await fresh.loadModel(saved, { n_ctx: context, jinja: true, cache_type_k: 'q8_0' });
    this.loaded = { id: model.id, context };
  }

  async stream(
    params: Record<string, unknown>,
    signal?: AbortSignal,
  ): Promise<AsyncIterable<unknown>> {
    this.touch();
    const instance = await engine();
    this.active += 1;
    try {
      const chunks: AsyncIterable<ChatCompletionChunk> = await instance.createChatCompletion({
        ...(params as unknown as ChatCompletionParams),
        stream: true,
        ...(signal ? { abortSignal: signal } : {}),
      });
      return this.watch(chunks);
    } catch (error) {
      this.done();
      throw error;
    }
  }

  /** Passes the chunks on, keeping the model loaded until the last one. */
  private async *watch(chunks: AsyncIterable<ChatCompletionChunk>): AsyncIterable<unknown> {
    try {
      for await (const chunk of chunks) {
        yield chunk;
      }
    } finally {
      this.done();
    }
  }

  private done(): void {
    this.active = Math.max(0, this.active - 1);
    this.touch();
  }

  async unload(): Promise<void> {
    if (this.idle) {
      clearTimeout(this.idle);
      this.idle = null;
    }
    this.loaded = null;
    const current = wllama;
    wllama = null;
    if (current) {
      await (await current).exit();
    }
  }

  private touch(): void {
    if (this.idle) {
      clearTimeout(this.idle);
    }
    this.idle = setTimeout(() => {
      if (this.active > 0) {
        this.touch();
      } else {
        void this.unload();
      }
    }, IDLE_MS);
  }
}
