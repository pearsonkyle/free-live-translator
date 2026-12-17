// @vitest-environment node
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { expect, it, vi } from 'vitest';

function installing(statuses: number[]) {
  const scope = 'https://example.org/app/';
  const listeners = new Map<string, () => void>();
  const fetch = vi.fn(async () => {
    const status = statuses.shift() ?? 503;
    if (status === 0) throw new TypeError('offline');
    return Promise.resolve(new Response(null, { status }));
  });
  const worker = {
    fetch,
    registration: { scope },
    Request,
    TypeError,
    addEventListener: (event: string, handler: () => void) => listeners.set(event, handler),
    setTimeout: (done: () => void) => {
      done();
    },
  };
  runInNewContext(readFileSync('public/install-retry.js', 'utf8'), worker);
  listeners.get('install')?.();
  return {
    fetch,
    request: (url = scope + 'scenes/line.mp3', method = 'GET') =>
      (worker.fetch as typeof globalThis.fetch)(new Request(url, { method })),
    activate: () => listeners.get('activate')?.(),
  };
}
it('recovers from temporary download failures only during installation', async () => {
  const w = installing([503, 0, 200, 502, 200]);
  expect((await w.request()).status).toBe(200);
  expect(w.fetch).toHaveBeenCalledTimes(3);
  w.activate();
  expect((await w.request()).status).toBe(502);
  expect(w.fetch).toHaveBeenCalledTimes(4);
});
it('stops retrying and propagates the final failure', async () => {
  const w = installing([]);
  expect((await w.request()).status).toBe(503);
  expect(w.fetch).toHaveBeenCalledTimes(4);
});
it('leaves missing resources, outside requests and writes alone', async () => {
  const w = installing([404, 503, 503]);
  expect((await w.request()).status).toBe(404);
  await w.request('https://example.org/other/a');
  await w.request('https://example.org/app/write', 'POST');
  expect(w.fetch).toHaveBeenCalledTimes(3);
});
