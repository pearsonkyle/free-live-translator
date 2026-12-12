import { deviceOffline } from '../lib/online';
import { parseWorkerRequest } from '../lib/validate';
import { assembleParts, fetchVerified, type CacheLike } from '../models/downloader';
import { MANIFEST_NAME, parseManifest, type ModelManifest } from '../models/manifest';
import { SPEECH_CACHE_NAME } from './cache';
import { Segmenter } from './segmenter';
import { DEFAULT_VAD_SETTINGS, loadSherpa } from './sherpa';
import type { WorkerResponse } from './types';

const PROGRESS_INTERVAL_MS = 100;

const scope = self as unknown as {
  postMessage: (message: WorkerResponse) => void;
  onmessage: ((event: MessageEvent<unknown>) => void) | null;
};

function post(message: WorkerResponse): void {
  scope.postMessage(message);
}

let warnedCacheFull = false;
function warnCacheFull(error: unknown): void {
  if (!warnedCacheFull) {
    warnedCacheFull = true;
    console.warn('Speech model could not be stored offline; it will download again.', error);
  }
}

let segmenter: Segmenter | null = null;
let previews = true;
let initStarted = false;

async function openCache(): Promise<Cache | null> {
  try {
    return await caches.open(SPEECH_CACHE_NAME);
  } catch {
    return null; // e.g. private browsing; fall back to network every time
  }
}

/** Network first so new deployments are picked up; cached copy when offline. */
async function loadManifest(baseUrl: string, cache: Cache | null): Promise<ModelManifest> {
  const url = baseUrl + MANIFEST_NAME;
  if (deviceOffline()) {
    const cached = await cache?.match(url);
    if (cached) {
      return parseManifest(await cached.json());
    }
  }
  try {
    const response = await fetch(url, { cache: 'no-cache' });
    if (!response.ok) {
      throw new Error(`Manifest request failed (${String(response.status)})`);
    }
    const manifest = parseManifest(await response.clone().json());
    await cache?.put(url, response);
    return manifest;
  } catch (error) {
    const cached = await cache?.match(url);
    if (cached) {
      return parseManifest(await cached.json());
    }
    throw error;
  }
}

async function init(baseUrl: string, chineseOnly: boolean): Promise<void> {
  const t0 = performance.now();
  const cache = await openCache();
  const manifest = await loadManifest(baseUrl, cache);
  const { glue, asr, vad, wasm } = manifest.files;
  const total = glue.size + asr.size + vad.size + wasm.size + manifest.data.size;

  let loaded = 0;
  let lastPost = 0;
  const cacheLike: CacheLike | null = cache
    ? {
        match: (url) => cache.match(url),
        put: (url, response) => cache.put(url, response),
        delete: (url) => cache.delete(url),
      }
    : null;
  const options = {
    baseUrl,
    cache: cacheLike,
    onCacheError: warnCacheFull,
    onProgress: (delta: number): void => {
      loaded += delta;
      const now = performance.now();
      if (now - lastPost >= PROGRESS_INTERVAL_MS || loaded === total) {
        lastPost = now;
        post({ type: 'progress', stage: 'download', loaded, total });
      }
    },
  };

  const decoder = new TextDecoder();
  const glueFile = await fetchVerified(glue, options);
  const asrFile = await fetchVerified(asr, options);
  const vadFile = await fetchVerified(vad, options);
  const wasmFile = await fetchVerified(wasm, options);
  const data = await assembleParts(manifest.data, options);
  const downloadMs = performance.now() - t0;

  post({ type: 'progress', stage: 'init', loaded: total, total });
  const t1 = performance.now();
  const runtime = await loadSherpa(
    {
      glue: decoder.decode(glueFile.buffer),
      asr: decoder.decode(asrFile.buffer),
      vad: decoder.decode(vadFile.buffer),
      wasm: wasmFile.buffer,
      data: data.buffer,
    },
    DEFAULT_VAD_SETTINGS,
    { chineseOnly },
  );
  segmenter = new Segmenter(
    runtime.vad,
    runtime.recognizer,
    {
      onUtterance: post,
      onPartial: post,
      onSpeech: (active) => {
        post({ type: 'speech', active });
      },
    },
    { chineseOnly },
  );
  segmenter.setPreviews(previews); // may have been set while loading
  const now = performance.now();
  post({
    type: 'ready',
    loadMs: now - t0,
    downloadMs,
    initMs: now - t1,
    heapBytes: runtime.heapBytes(),
    modelBytes: total,
    fromCache: data.fromCache && wasmFile.fromCache,
    version: manifest.version,
  });
}

function fail(error: unknown): void {
  post({ type: 'error', message: error instanceof Error ? error.message : String(error) });
}

scope.onmessage = (event: MessageEvent<unknown>): void => {
  const request = parseWorkerRequest(event.data);
  if (!request) {
    post({ type: 'error', message: 'Ignored a malformed message' });
    return;
  }
  try {
    switch (request.type) {
      case 'init':
        if (!initStarted) {
          initStarted = true;
          init(request.baseUrl, request.chineseOnly ?? false).catch((error: unknown) => {
            initStarted = false;
            fail(error);
          });
        }
        break;
      case 'previews':
        previews = request.enabled;
        segmenter?.setPreviews(previews);
        break;
      case 'audio':
        segmenter?.push(
          request.samples,
          request.sentAt === undefined ? 0 : Date.now() - request.sentAt,
        );
        break;
      case 'flush':
        segmenter?.flush();
        post({ type: 'flushed' });
        break;
      case 'reset':
        segmenter?.reset();
        break;
    }
  } catch (error) {
    fail(error);
  }
};
