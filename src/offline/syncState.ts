import { create, type StoreApi } from 'zustand';
import type { SyncBlocker, SyncItemId } from './plan';

/**
 * What the offline saver is doing, for the shell chip and the Offline page.
 * Kept apart from the saver itself, which loads after the page.
 */

export type ItemState = 'checking' | 'waiting' | 'saving' | 'ready' | 'failed' | 'unavailable';

export interface SyncItem {
  id: SyncItemId;
  state: ItemState;
  total: number;
  stored: number;
  error: string | null;
}

export type SyncPhase =
  /** Not started: automatic saving is off, or the page has only just loaded. */
  | 'idle'
  | 'checking'
  | 'saving'
  | 'paused'
  /** Waiting for a connection, or for the learner to agree (see blocker). */
  | 'blocked'
  /** Everything this version offers is stored. */
  | 'done'
  /** Some items could not be saved; the rest are. */
  | 'failed';

export interface SyncSnapshot {
  phase: SyncPhase;
  blocker: SyncBlocker | null;
  items: SyncItem[];
  /** Bytes still to download when last checked. */
  need: number;
  /** Free bytes when last checked, if the browser says. */
  free: number | null;
}

export const INITIAL_SYNC: SyncSnapshot = {
  phase: 'idle',
  blocker: null,
  items: [],
  need: 0,
  free: null,
};

export type SyncStore = StoreApi<SyncSnapshot>;

export const useSyncState = create<SyncSnapshot>()(() => INITIAL_SYNC);
