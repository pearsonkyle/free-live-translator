import { describe, expect, it, vi } from 'vitest';
import { createStore } from 'zustand/vanilla';
import type { ConnectionInfo, SyncItemId } from '../../src/offline/plan';
import type { SyncProgress, SyncSource } from '../../src/offline/prefetch';
import { createSyncEngine, type SyncDeps } from '../../src/offline/sync';
import { INITIAL_SYNC, type SyncSnapshot } from '../../src/offline/syncState';

/** A source of `total` bytes that saves in steps, and can be held part way. */
function fakeSource(total: number, options: { offered?: boolean; fail?: boolean } = {}) {
  let stored = 0;
  let hold: (() => void) | null = null;
  const source: SyncSource & { saves: number; holdNext: () => void; release: () => void } = {
    saves: 0,
    measure: () => Promise.resolve(options.offered === false ? null : { total, stored }),
    save: async ({ signal, onStored }: SyncProgress) => {
      source.saves += 1;
      if (options.fail) {
        throw new Error('Download failed (500)');
      }
      stored = Math.max(stored, total / 2);
      onStored(stored);
      if (hold) {
        await new Promise<void>((resolve, reject) => {
          hold = resolve;
          signal.addEventListener('abort', () => {
            hold = null; // held once: the next try goes through
            reject(signal.reason as Error);
          });
        });
      }
      stored = total;
      onStored(stored);
    },
    holdNext: () => {
      hold = () => undefined;
    },
    release: () => {
      const go = hold;
      hold = null;
      go?.();
    },
  };
  return source;
}

function setup(
  sources: Partial<Record<SyncItemId, ReturnType<typeof fakeSource>>> = {},
  overrides: Partial<SyncDeps> = {},
) {
  const all = {
    packs: fakeSource(40),
    speech: fakeSource(240),
    'voice-zh': fakeSource(60),
    translation: fakeSource(300),
    'voice-en': fakeSource(18),
    'voice-yue': fakeSource(70),
    ...sources,
  };
  const net = { online: true, connection: { type: 'wifi' } as ConnectionInfo | null };
  let changed: (() => void) | null = null;
  const persist = vi.fn(() => Promise.resolve());
  const deps: SyncDeps = {
    sources: all,
    track: () => 'mandarin',
    online: () => net.online,
    connection: () => net.connection,
    free: () => Promise.resolve(10e9),
    persist,
    listen: (onChange) => {
      changed = onChange;
      return () => {
        changed = null;
      };
    },
    ...overrides,
  };
  const store = createStore<SyncSnapshot>(() => INITIAL_SYNC);
  const engine = createSyncEngine(deps, store);
  const item = (id: SyncItemId) => store.getState().items.find((one) => one.id === id);
  const change = (patch: Partial<typeof net>): void => {
    Object.assign(net, patch);
    changed?.();
  };
  return { all, store, engine, item, change, persist };
}

const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

describe('offline saver', () => {
  it('never reports a partially written voice as ready and retries the missing bytes', async () => {
    const voice = fakeSource(100);
    const { engine, store, item } = setup({ 'voice-zh': voice });
    const measure = voice.measure;
    voice.measure = () => Promise.resolve({ total: 100, stored: 35 });
    await engine.run();
    expect(store.getState().phase).toBe('failed');
    expect(item('voice-zh')).toMatchObject({ state: 'failed', stored: 35 });
    voice.measure = measure;
    await engine.run();
    expect(store.getState().phase).toBe('done');
  });
  it('installs all voices without changing the Mandarin course', async () => {
    const { engine, item } = setup({}, { allLanguages: () => true });
    await engine.run();
    for (const id of ['voice-zh', 'voice-en', 'voice-yue'] as const)
      expect(item(id)?.state).toBe('ready');
  });
  it('saves every item for the track, in order, then says it is done', async () => {
    const { all, store, engine, item, persist } = setup();
    await engine.run();
    expect(store.getState().phase).toBe('done');
    expect(store.getState().items.map((one) => one.id)).toEqual([
      'packs',
      'speech',
      'voice-zh',
      'translation',
    ]);
    expect(item('speech')).toMatchObject({ state: 'ready', stored: 240, total: 240 });
    expect(all['voice-yue'].saves).toBe(0);
    expect(persist).toHaveBeenCalledOnce();
    // A second visit finds everything stored and downloads nothing.
    await engine.run();
    expect(all.speech.saves).toBe(1);
  });

  it('skips what this build does not offer, and keeps going past a failure', async () => {
    const { store, engine, item } = setup({
      speech: fakeSource(240, { offered: false }),
      'voice-zh': fakeSource(60, { fail: true }),
    });
    await engine.run();
    expect(item('speech')?.state).toBe('unavailable');
    expect(item('voice-zh')).toMatchObject({ state: 'failed', error: 'Download failed (500)' });
    expect(item('translation')?.state).toBe('ready');
    expect(store.getState().phase).toBe('failed');
  });

  it('asks before mobile data, and goes on once allowed', async () => {
    const { store, engine, change, all } = setup();
    change({ connection: { type: 'cellular' } });
    await engine.run();
    expect(store.getState()).toMatchObject({ phase: 'blocked', blocker: 'mobile-data' });
    expect(store.getState().need).toBe(640);
    expect(all.packs.saves).toBe(0);
    await engine.allowMobileData();
    expect(store.getState().phase).toBe('done');
  });

  it('asks when space is short', async () => {
    const { store, engine } = setup({}, { free: () => Promise.resolve(700) });
    await engine.run();
    expect(store.getState()).toMatchObject({ phase: 'blocked', blocker: 'storage', free: 700 });
    await engine.allowLowStorage();
    expect(store.getState().phase).toBe('done');
  });

  it('stops when the connection drops and carries on when it is back', async () => {
    const speech = fakeSource(240);
    const { store, engine, item, change } = setup({ speech });
    speech.holdNext();
    engine.start();
    await vi.waitFor(() => {
      expect(item('speech')).toMatchObject({ state: 'saving', stored: 120 });
    });
    change({ online: false });
    expect(store.getState()).toMatchObject({ phase: 'blocked', blocker: 'offline' });
    await settle();
    expect(item('speech')?.state).toBe('waiting');
    expect(item('packs')?.state).toBe('ready');

    change({ online: true });
    await vi.waitFor(() => {
      expect(store.getState().phase).toBe('done');
    });
    expect(item('speech')).toMatchObject({ state: 'ready', stored: 240 });
    engine.stop();
  });

  it('stops on a switch to mobile data mid-way', async () => {
    const translation = fakeSource(300);
    const { store, engine, item, change } = setup({ translation });
    translation.holdNext();
    engine.start();
    await vi.waitFor(() => {
      expect(item('translation')?.state).toBe('saving');
    });
    change({ connection: { type: 'cellular' } });
    expect(store.getState()).toMatchObject({ phase: 'blocked', blocker: 'mobile-data' });
    change({ connection: { type: 'wifi' } });
    await vi.waitFor(() => {
      expect(store.getState().phase).toBe('done');
    });
    engine.stop();
  });

  it('pauses and resumes', async () => {
    const speech = fakeSource(240);
    const { store, engine, item, change } = setup({ speech });
    speech.holdNext();
    engine.start();
    await vi.waitFor(() => {
      expect(item('speech')?.state).toBe('saving');
    });
    engine.pause();
    await settle();
    expect(store.getState().phase).toBe('paused');
    // Connection changes do not restart a paused saver.
    change({ online: true });
    expect(store.getState().phase).toBe('paused');
    await engine.resume();
    expect(store.getState().phase).toBe('done');
    engine.stop();
    expect(store.getState().phase).toBe('idle');
  });

  it('adds the Cantonese voice for Cantonese learners', async () => {
    const { engine, item, all } = setup({}, { track: () => 'both' });
    await engine.run();
    expect(item('voice-yue')?.state).toBe('ready');
    expect(all['voice-yue'].saves).toBe(1);
  });
});
