import { assembleParts, type DownloadOptions } from '../models/downloader';
import type { MtManifest } from '../models/mtManifest';

export interface ManifestFetchOptions extends DownloadOptions {
  /** Origin the app is served from, e.g. "https://example.org". */
  origin: string;
  /**
   * Called when a listed file cannot be downloaded. transformers.js swallows
   * the rejection and reports "file was not found locally", so this is the
   * only way to learn the real cause.
   */
  onError?: (error: Error) => void;
}

const CONTENT_TYPES: Record<string, string> = {
  json: 'application/json',
  wasm: 'application/wasm',
  mjs: 'text/javascript',
};

function requestUrl(input: RequestInfo | URL): string {
  if (typeof input === 'string') {
    return input;
  }
  return input instanceof URL ? input.href : input.url;
}

function isRangeProbe(input: RequestInfo | URL, init?: RequestInit): boolean {
  const headers = new Headers(
    init?.headers ?? (input instanceof Request ? input.headers : undefined),
  );
  return headers.get('range') === 'bytes=0-0';
}

/**
 * A `fetch` replacement for transformers.js that only ever serves files listed
 * in our manifest: parts are downloaded from our own origin, hash-verified,
 * cached and joined. Everything else gets a 404 without any network request,
 * so the library cannot reach Hugging Face or a CDN at runtime.
 */
export function createManifestFetch(
  manifest: MtManifest,
  options: ManifestFetchOptions,
): (input: RequestInfo | URL, init?: RequestInit) => Promise<Response> {
  const byPath = new Map(manifest.files.map((file) => [file.path, file]));
  const notFound = (): Response => new Response(null, { status: 404, statusText: 'Not Found' });

  return async (input, init) => {
    let url: URL;
    try {
      url = new URL(requestUrl(input), options.origin);
    } catch {
      return notFound();
    }
    if (url.origin !== options.origin || !url.pathname.startsWith(options.baseUrl)) {
      return notFound();
    }
    const file = byPath.get(decodeURIComponent(url.pathname.slice(options.baseUrl.length)));
    if (!file) {
      return notFound();
    }
    const extension = file.path.slice(file.path.lastIndexOf('.') + 1);
    const contentType = CONTENT_TYPES[extension] ?? 'application/octet-stream';
    if (isRangeProbe(input, init)) {
      // The library only wants the file size; answer without downloading.
      return new Response(new Uint8Array(1), {
        status: 206,
        headers: {
          'Content-Type': contentType,
          'Content-Length': '1',
          'Content-Range': `bytes 0-0/${String(file.size)}`,
        },
      });
    }
    let buffer: ArrayBuffer;
    try {
      ({ buffer } = await assembleParts({ size: file.size, parts: file.parts }, options));
    } catch (error) {
      const failure = error instanceof Error ? error : new Error(String(error));
      options.onError?.(failure);
      throw failure;
    }
    return new Response(buffer, {
      status: 200,
      headers: { 'Content-Type': contentType, 'Content-Length': String(file.size) },
    });
  };
}
