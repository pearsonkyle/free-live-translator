import { syncBlocker, syncItems, type ConnectionInfo, type SyncItemId } from './plan';
import type { SyncSource } from './prefetch';
import type { SyncItem, SyncStore } from './syncState';

/**
 * Saves everything for offline use, one item at a time, after the page has
 * loaded. It stops when the connection drops or turns into mobile data, and
 * carries on from where it was; every file already verified is kept.
 */

export interface SyncDeps {
  sources: Record<SyncItemId, SyncSource>;
  allLanguages?: () => boolean;
  track: () => 'mandarin' | 'cantonese' | 'both';
  online: () => boolean;
  connection: () => ConnectionInfo | null;
  /** Free bytes for this site, or null when the browser does not say. */
  free: () => Promise<number | null>;
  /** Asks the browser to keep the files when space runs low. */
  persist: () => Promise<void>;
  /** Calls back when the connection changes; returns a function that stops listening. */
  listen: (onChange: () => void) => () => void;
}

export interface SyncEngine {
  /** Starts listening for connection changes and saves what is missing. */
  start: () => void;
  /** Stops saving and listening; what is stored stays. */
  stop: () => void;
  /** Checks again and saves what is missing (also after a failure). */
  run: () => Promise<void>;
  /** Checks what is stored without downloading anything. */
  check: () => Promise<void>;
  pause: () => void;
  resume: () => Promise<void>;
  /** The learner agreed to use mobile data, for this session. */
  allowMobileData: () => Promise<void>;
  /** The learner wants to try although space looks short. */
  allowLowStorage: () => Promise<void>;
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function createSyncEngine(deps: SyncDeps, store: SyncStore): SyncEngine {
  let controller: AbortController | null = null;
  let running: Promise<void> | null = null;
  let again = false;
  /** Why the current loop must stop, set from outside it. */
  let halt: 'paused' | 'blocked' | 'stopped' | null = null;
  let mobileData = false;
  let lowStorage = false;
  let persisted = false;
  let unlisten: (() => void) | null = null;
  // Read through functions: other callbacks change these while the loop awaits.
  const halted = (): typeof halt => halt;
  const wanted = (): boolean => again;

  const setItem = (id: SyncItemId, patch: Partial<SyncItem>): void => {
    store.setState((state) => ({
      items: state.items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));
  };
  const items = (): SyncItem[] => store.getState().items;
  /** The rules about the connection alone, between files. */
  const connectionBlocker = (): ReturnType<typeof syncBlocker> =>
    syncBlocker({
      online: deps.online(),
      connection: deps.connection(),
      free: null,
      need: 0,
      allowMobileData: mobileData,
      allowLowStorage: true,
    });

  const finish = (): void => {
    const failed = items().some((item) => item.state === 'failed');
    store.setState({ phase: failed ? 'failed' : 'done', blocker: null });
  };

  const loop = async (save: boolean): Promise<void> => {
    halt = null;
    const ids = deps.allLanguages?.()
      ? [...syncItems('both'), 'voice-en' as const]
      : syncItems(deps.track());
    const known = new Map(items().map((item) => [item.id, item]));
    store.setState({
      phase: 'checking',
      blocker: null,
      items: ids.map(
        (id): SyncItem =>
          known.get(id) ?? { id, state: 'checking', total: 0, stored: 0, error: null },
      ),
    });
    await Promise.all(
      ids.map(async (id) => {
        try {
          const size = await deps.sources[id].measure();
          if (size === null) {
            setItem(id, { state: 'unavailable', total: 0, stored: 0, error: null });
          } else {
            const ready = size.stored >= size.total;
            setItem(id, { state: ready ? 'ready' : 'waiting', ...size, error: null });
          }
        } catch (error) {
          setItem(id, { state: 'failed', error: message(error) });
        }
      }),
    );
    // A check that failed is tried again with the downloads.
    const pending = items().filter((item) => item.state === 'waiting' || item.state === 'failed');
    if (pending.length === 0) {
      finish();
      return;
    }
    const need = pending.reduce((sum, item) => sum + Math.max(0, item.total - item.stored), 0);
    const free = await deps.free().catch(() => null);
    if (!save) {
      store.setState({ phase: 'idle', blocker: null, need, free });
      return;
    }
    if (!deps.online()) {
      store.setState({ phase: 'blocked', blocker: 'offline', need, free });
      return;
    }
    const blocker = syncBlocker({
      online: deps.online(),
      connection: deps.connection(),
      free,
      need,
      allowMobileData: mobileData,
      allowLowStorage: lowStorage,
    });
    store.setState({ need, free });
    if (blocker) {
      store.setState({ phase: 'blocked', blocker });
      return;
    }
    if (!persisted) {
      persisted = true;
      await deps.persist().catch(() => undefined);
    }
    store.setState({ phase: 'saving', blocker: null });
    for (const { id } of pending) {
      const between = connectionBlocker();
      if (halted() === null && between) {
        store.setState({ phase: 'blocked', blocker: between });
        return;
      }
      if (halted() !== null) {
        return;
      }
      const current = new AbortController();
      controller = current;
      setItem(id, { state: 'saving', error: null });
      try {
        await deps.sources[id].save({
          signal: current.signal,
          onStored: (bytes) => {
            setItem(id, { stored: bytes });
          },
        });
        const size = await deps.sources[id].measure();
        if (!size || size.stored < size.total) {
          setItem(id, { stored: size?.stored ?? 0 });
          throw new Error('Download incomplete. Check available storage and try again.');
        }
        setItem(id, { state: 'ready', ...size });
      } catch (error) {
        if (current.signal.aborted) {
          setItem(id, { state: 'waiting' });
          return; // whoever stopped it has set the phase
        }
        setItem(id, { state: 'failed', error: message(error) });
      } finally {
        controller = null;
      }
    }
    if (halted() === null) {
      finish();
    }
  };

  const run = (): Promise<void> => {
    if (running) {
      again = true;
      return running;
    }
    running = (async () => {
      do {
        again = false;
        await loop(true);
      } while (wanted() && halted() !== 'stopped' && halted() !== 'paused');
    })().finally(() => {
      running = null;
    });
    return running;
  };

  const stopCurrent = (why: 'paused' | 'blocked' | 'stopped'): void => {
    halt = why;
    again = false;
    controller?.abort(new Error(why));
  };

  const onChange = (): void => {
    const { phase } = store.getState();
    if (phase === 'paused' || phase === 'idle') {
      return;
    }
    const blocker = connectionBlocker();
    if (blocker && (phase === 'saving' || phase === 'checking')) {
      stopCurrent('blocked');
      store.setState({ phase: 'blocked', blocker });
    } else if (!blocker && (phase === 'blocked' || phase === 'failed')) {
      void run();
    }
  };

  return {
    start: () => {
      unlisten ??= deps.listen(onChange);
      void run();
    },
    stop: () => {
      unlisten?.();
      unlisten = null;
      stopCurrent('stopped');
      store.setState({ phase: 'idle', blocker: null });
    },
    run,
    check: () => running ?? loop(false),
    pause: () => {
      stopCurrent('paused');
      store.setState({ phase: 'paused', blocker: null });
    },
    resume: () => {
      halt = null;
      return run();
    },
    allowMobileData: () => {
      mobileData = true;
      halt = null;
      return run();
    },
    allowLowStorage: () => {
      lowStorage = true;
      halt = null;
      return run();
    },
  };
}
