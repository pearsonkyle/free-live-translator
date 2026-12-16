import { assembleParts, fetchVerified, type DownloadOptions } from '../models/downloader';
import type { TtsManifest } from './manifest';
import { loadTtsVoice, type TtsVoice } from './sherpaTts';
import { asCacheLike, loadTtsManifest, openTtsCache } from './store';
import { parseTtsRequest, type TtsResponse } from './types';
import { findVoice } from './voices';

/**
 * Speech output worker. Holds at most one voice: the page starts a new worker
 * to change voice, which also guarantees the old one's memory is released.
 */

const PROGRESS_INTERVAL_MS = 100;

const scope = self as unknown as {
  postMessage: (message: TtsResponse, transfer?: Transferable[]) => void;
  onmessage: ((event: MessageEvent<unknown>) => void) | null;
};

function post(message: TtsResponse, transfer: Transferable[] = []): void {
  scope.postMessage(message, transfer);
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

let warnedCacheFull = false;

interface Fetched {
  manifest: TtsManifest;
  glue: ArrayBuffer;
  api: ArrayBuffer;
  wasm: ArrayBuffer;
  bundle: ArrayBuffer;
}

/** Gets the runtime and one voice, from the cache or the network, verified. */
async function fetchVoice(baseUrl: string, voiceId: string): Promise<Fetched> {
  const cache = await openTtsCache(globalThis.caches);
  const manifest = await loadTtsManifest(baseUrl, cache);
  const voice = manifest.voices.find((v) => v.id === voiceId);
  if (!voice) {
    throw new Error(`Voice ${voiceId} is not offered by this version`);
  }
  const { glue, api, wasm } = manifest.runtime;
  const total = glue.size + api.size + wasm.size + voice.bundle.size;
  let loaded = 0;
  let lastPost = 0;
  const options: DownloadOptions = {
    baseUrl,
    cache: asCacheLike(cache),
    onCacheError: (error) => {
      if (!warnedCacheFull) {
        warnedCacheFull = true;
        console.warn('Voice could not be stored offline; it will download again.', error);
      }
    },
    onProgress: (delta) => {
      loaded += delta;
      const now = performance.now();
      if (now - lastPost >= PROGRESS_INTERVAL_MS || loaded === total) {
        lastPost = now;
        post({ type: 'progress', voiceId, loaded, total });
      }
    },
  };
  const glueFile = await fetchVerified(glue, options);
  const apiFile = await fetchVerified(api, options);
  const wasmFile = await fetchVerified(wasm, options);
  const bundle = await assembleParts(voice.bundle, options);
  return {
    manifest,
    glue: glueFile.buffer,
    api: apiFile.buffer,
    wasm: wasmFile.buffer,
    bundle: bundle.buffer,
  };
}

let voice: TtsVoice | null = null;
let loading: Promise<void> | null = null;

async function load(baseUrl: string, voiceId: string): Promise<void> {
  const t0 = performance.now();
  const config = findVoice(voiceId);
  if (!config) {
    throw new Error(`Unknown voice ${voiceId}`);
  }
  const fetched = await fetchVoice(baseUrl, voiceId);
  const files = fetched.manifest.voices.find((v) => v.id === voiceId)?.files ?? [];
  const decoder = new TextDecoder();
  voice = await loadTtsVoice(
    { glue: decoder.decode(fetched.glue), api: decoder.decode(fetched.api), wasm: fetched.wasm },
    voiceId,
    files,
    fetched.bundle,
    config.vits,
  );
  post({
    type: 'ready',
    voiceId,
    loadMs: performance.now() - t0,
    heapBytes: voice.heapBytes(),
  });
}

scope.onmessage = (event: MessageEvent<unknown>): void => {
  const request = parseTtsRequest(event.data);
  if (!request) {
    post({ type: 'error', message: 'Ignored a malformed message' });
    return;
  }
  switch (request.type) {
    case 'download':
      fetchVoice(request.baseUrl, request.voiceId)
        .then(() => {
          post({ type: 'downloaded', voiceId: request.voiceId });
        })
        .catch((error: unknown) => {
          post({ type: 'error', message: errorText(error) });
        });
      break;
    case 'load':
      if (loading === null && voice === null) {
        loading = load(request.baseUrl, request.voiceId).catch((error: unknown) => {
          loading = null;
          post({ type: 'error', message: errorText(error) });
        });
      }
      break;
    case 'speak': {
      const { id, text, speed } = request;
      const run = (): void => {
        if (!voice) {
          post({ type: 'error', id, message: 'No voice is loaded' });
          return;
        }
        try {
          const t = performance.now();
          const speech = voice.generate(text, speed, request.sid);
          post(
            {
              type: 'audio',
              id,
              samples: speech.samples,
              sampleRate: speech.sampleRate,
              ms: performance.now() - t,
            },
            [speech.samples.buffer],
          );
        } catch (error) {
          // A WebAssembly trap can leave the engine broken; the page starts a new worker.
          voice = null;
          post({ type: 'error', id, message: errorText(error) });
        }
      };
      // Requests that arrive while the voice loads wait for it.
      if (voice === null && loading !== null) {
        void loading.then(run);
      } else {
        run();
      }
      break;
    }
  }
};
