import { describe, expect, it } from 'vitest';
import { hasSpeechCache, SPEECH_CACHE_NAME } from '../../src/asr/cache';

function storage(has: (name: string) => Promise<boolean>): CacheStorage {
  return { has } as unknown as CacheStorage;
}

describe('hasSpeechCache', () => {
  it('is true when the speech model cache exists', async () => {
    const names: string[] = [];
    const result = await hasSpeechCache(
      storage((name) => {
        names.push(name);
        return Promise.resolve(true);
      }),
    );
    expect(result).toBe(true);
    expect(names).toEqual([SPEECH_CACHE_NAME]);
  });

  it('is false when nothing was downloaded yet', async () => {
    expect(await hasSpeechCache(storage(() => Promise.resolve(false)))).toBe(false);
  });

  it('is false without Cache Storage or when it refuses', async () => {
    expect(await hasSpeechCache(undefined)).toBe(false);
    expect(
      await hasSpeechCache(
        storage(() => Promise.reject(new DOMException('denied', 'SecurityError'))),
      ),
    ).toBe(false);
  });
});
