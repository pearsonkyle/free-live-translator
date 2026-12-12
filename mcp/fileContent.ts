import { readFile } from 'node:fs/promises';
import { join, normalize, sep } from 'node:path';
import { ContentStore, type ContentSource } from '../src/content/store';

/**
 * The app's learning content read from a folder (public/content after
 * `npm run content`, or dist/content after a build), for Node: the MCP server
 * and the model benchmark. Only the core is read; packs need the browser's
 * cache and are left out.
 */

const BASE = 'file:///content/';

const TYPES: Record<string, string> = {
  json: 'application/json',
  tsv: 'text/tab-separated-values',
  bin: 'application/octet-stream',
};

export function fileSource(folder: string): ContentSource {
  const root = normalize(folder);
  return {
    baseUrl: BASE,
    caches: undefined,
    fetchFn: async (input) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      if (!url.startsWith(BASE)) {
        return new Response('Not found', { status: 404 });
      }
      const path = normalize(join(root, decodeURIComponent(url.slice(BASE.length))));
      if (path !== root && !path.startsWith(root + sep)) {
        return new Response('Not found', { status: 404 });
      }
      try {
        const bytes = await readFile(path);
        const type = TYPES[path.split('.').pop() ?? ''] ?? 'text/plain';
        return new Response(new Uint8Array(bytes), { headers: { 'content-type': type } });
      } catch {
        return new Response('Not found', { status: 404 });
      }
    },
  };
}

export function fileContentStore(folder: string): ContentStore {
  return new ContentStore(fileSource(folder));
}
