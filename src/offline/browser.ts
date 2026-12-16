import { useSettings } from '../app/settings';
import type { ConnectionInfo } from './plan';
import { SYNC_SOURCES } from './sources';
import { createSyncEngine, type SyncDeps, type SyncEngine } from './sync';
import { useSyncState } from './syncState';

/** navigator.connection, where the browser has it (Chromium). */
type NetworkInformation = ConnectionInfo & EventTarget;

function networkInformation(): NetworkInformation | null {
  return (navigator as Navigator & { connection?: NetworkInformation }).connection ?? null;
}

let allLanguages = false;
try {
  allLanguages = localStorage.getItem('offline-all-languages') === 'yes';
} catch {
  /* storage unavailable */
}
export function installLanguages() {
  allLanguages = true;
  try {
    localStorage.setItem('offline-all-languages', 'yes');
  } catch {
    /* session only */
  }
  return offlineSync().run();
}
export const browserSyncDeps: SyncDeps = {
  sources: SYNC_SOURCES,
  allLanguages: () => allLanguages,
  track: () => useSettings.getState().track,
  online: () => navigator.onLine,
  connection: () => {
    const info = networkInformation();
    if (!info) {
      return null;
    }
    const out: ConnectionInfo = {};
    if (info.saveData !== undefined) {
      out.saveData = info.saveData;
    }
    if (info.type !== undefined) {
      out.type = info.type;
    }
    if (info.effectiveType !== undefined) {
      out.effectiveType = info.effectiveType;
    }
    return out;
  },
  free: async () => {
    const estimate = await navigator.storage.estimate();
    return estimate.quota === undefined || estimate.usage === undefined
      ? null
      : Math.max(0, estimate.quota - estimate.usage);
  },
  persist: async () => {
    // Asked once saving starts, never on a visit that saves nothing.
    if (!(await navigator.storage.persisted())) {
      await navigator.storage.persist();
    }
  },
  listen: (onChange) => {
    const info = networkInformation();
    window.addEventListener('online', onChange);
    window.addEventListener('offline', onChange);
    info?.addEventListener('change', onChange);
    return () => {
      window.removeEventListener('online', onChange);
      window.removeEventListener('offline', onChange);
      info?.removeEventListener('change', onChange);
    };
  },
};

let engine: SyncEngine | null = null;

export function offlineSync(): SyncEngine {
  engine ??= createSyncEngine(browserSyncDeps, useSyncState);
  return engine;
}

/** The service worker, if there is one, has the app itself before models start. */
function appCached(timeoutMs: number): Promise<void> {
  const ready = 'serviceWorker' in navigator ? navigator.serviceWorker.ready : Promise.resolve();
  return Promise.race([
    ready.then(() => undefined),
    new Promise<void>((resolve) => setTimeout(resolve, timeoutMs)),
  ]);
}

let started = false;

/**
 * Called after the page has loaded. Saves everything when automatic saving
 * is on, follows the setting and the track (the Cantonese voice) afterwards.
 */
export async function startOfflineSync(): Promise<void> {
  if (started) {
    return;
  }
  started = true;
  await appCached(10_000);
  const sync = offlineSync();
  if (useSettings.getState().offlineAuto) {
    sync.start();
  }
  useSettings.subscribe((now, before) => {
    if (now.offlineAuto !== before.offlineAuto) {
      if (now.offlineAuto) {
        sync.start();
      } else {
        sync.stop();
      }
    } else if (now.track !== before.track && now.offlineAuto) {
      void sync.run();
    }
  });
}
