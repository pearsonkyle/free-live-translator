import { describe, expect, it, vi } from 'vitest';
import { TranslationQueue } from '../../src/mt/queue';

function deferred(): {
  promise: Promise<string>;
  resolve: (v: string) => void;
  reject: (e: Error) => void;
} {
  let resolve!: (v: string) => void;
  let reject!: (e: Error) => void;
  const promise = new Promise<string>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

describe('TranslationQueue', () => {
  it('translates one at a time, in order', async () => {
    const calls: string[] = [];
    const gates = [deferred(), deferred()];
    const onResult = vi.fn<(id: number, text: string, ms: number) => void>();
    const queue = new TranslationQueue(
      (text) => {
        calls.push(text);
        return gates[calls.length - 1]?.promise ?? Promise.resolve('');
      },
      { onResult, onSkipped: vi.fn(), onError: vi.fn() },
    );
    queue.enqueue(1, '一');
    queue.enqueue(2, '二');
    await flush();
    expect(calls).toEqual(['一']);
    gates[0]?.resolve('one');
    await flush();
    expect(calls).toEqual(['一', '二']);
    gates[1]?.resolve('two');
    await flush();
    expect(onResult.mock.calls.map((c) => [c[0], c[1]])).toEqual([
      [1, 'one'],
      [2, 'two'],
    ]);
  });

  it('reports how long each translation took', async () => {
    let clock = 0;
    const onResult = vi.fn<(id: number, text: string, ms: number) => void>();
    const queue = new TranslationQueue(
      () => {
        clock += 250;
        return Promise.resolve('x');
      },
      { onResult, onSkipped: vi.fn(), onError: vi.fn() },
      { now: () => clock },
    );
    queue.enqueue(7, 'a');
    await flush();
    expect(onResult).toHaveBeenCalledWith(7, 'x', 250);
  });

  it('skips the oldest waiting items when it falls behind', async () => {
    const gate = deferred();
    const onSkipped = vi.fn<(id: number) => void>();
    const onResult = vi.fn<(id: number, text: string, ms: number) => void>();
    let first = true;
    const queue = new TranslationQueue(
      (text) => {
        if (first) {
          first = false;
          return gate.promise;
        }
        return Promise.resolve(`en:${text}`);
      },
      { onResult, onSkipped, onError: vi.fn() },
      { maxPending: 2 },
    );
    for (let id = 1; id <= 5; id++) {
      queue.enqueue(id, String(id));
    }
    await flush();
    // 1 is in flight; 2..5 waiting; only 2 may wait, so 2 and 3 are dropped.
    expect(onSkipped.mock.calls.map((c) => c[0])).toEqual([2, 3]);
    gate.resolve('en:1');
    await flush();
    await flush();
    expect(onResult.mock.calls.map((c) => c[0])).toEqual([1, 4, 5]);
  });

  it('reports a failure and carries on with the next item', async () => {
    const onError = vi.fn();
    const onResult = vi.fn<(id: number, text: string, ms: number) => void>();
    let n = 0;
    const queue = new TranslationQueue(
      () => (n++ === 0 ? Promise.reject(new Error('boom')) : Promise.resolve('ok')),
      { onResult, onSkipped: vi.fn(), onError },
    );
    queue.enqueue(1, 'a');
    queue.enqueue(2, 'b');
    await flush();
    await flush();
    expect(onError).toHaveBeenCalledWith(1, 'boom');
    expect(onResult.mock.calls[0]?.[0]).toBe(2);
  });

  it('rejects an invalid backlog limit', () => {
    const events = { onResult: vi.fn(), onSkipped: vi.fn(), onError: vi.fn() };
    expect(
      () => new TranslationQueue(() => Promise.resolve(''), events, { maxPending: 0 }),
    ).toThrow();
  });

  it('passes the item id to the translator', async () => {
    const translate = vi.fn<(text: string, id: number) => Promise<string>>(() =>
      Promise.resolve('x'),
    );
    const queue = new TranslationQueue(translate, {
      onResult: vi.fn(),
      onSkipped: vi.fn(),
      onError: vi.fn(),
    });
    queue.enqueue(42, 'hello');
    await flush();
    expect(translate).toHaveBeenCalledWith('hello', 42);
  });
});
