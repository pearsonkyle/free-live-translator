import { syncShare } from './plan';
import type { SyncEngine } from './sync';
import type { SyncSnapshot } from './syncState';

/**
 * The offline saver, loaded on first use: the shell shows its state from the
 * small store and only loads the saver when a button is pressed.
 */
export function syncEngine(): Promise<SyncEngine> {
  return import('./browser').then((module) => module.offlineSync());
}

/** A share 0–1 as a whole percentage in the reader's language. */
export function formatShare(share: number, locale: string): string {
  return new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }).format(
    Math.min(1, Math.max(0, share)),
  );
}

/** Overall share stored, over the items this version offers. */
export function snapshotShare(snapshot: Pick<SyncSnapshot, 'items'>): number {
  return syncShare(snapshot.items.filter((item) => item.state !== 'unavailable'));
}
