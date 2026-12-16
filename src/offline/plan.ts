/**
 * What to save for offline use, in what order, and when not to. Pure, so the
 * rules can be tested without a network or a browser.
 */

export type SyncItemId = 'packs' | 'speech' | 'voice-zh' | 'translation' | 'voice-en' | 'voice-yue';

/** Learning content first, then what speaking needs, then translation. */
const ORDER: readonly SyncItemId[] = ['packs', 'speech', 'voice-zh', 'translation', 'voice-yue'];

/** The items for a track: the Cantonese voice only for Cantonese learners. */
export function syncItems(track: 'mandarin' | 'cantonese' | 'both'): SyncItemId[] {
  return ORDER.filter((id) => id !== 'voice-yue' || track !== 'mandarin');
}

/** Why saving is waiting, when it is. */
export type SyncBlocker =
  /** No connection: it carries on when one comes back. */
  | 'offline'
  /** The browser asked to save data: the learner decides. */
  | 'save-data'
  /** A mobile or slow connection: the learner decides. */
  | 'mobile-data'
  /** Not enough free space, with a margin: the learner decides. */
  | 'storage';

/** The parts of navigator.connection that matter here (Chromium only). */
export interface ConnectionInfo {
  saveData?: boolean;
  type?: string;
  effectiveType?: string;
}

export interface BlockerInput {
  online: boolean;
  connection: ConnectionInfo | null;
  /** Free bytes for this site, or null when the browser does not say. */
  free: number | null;
  /** Bytes still to download. */
  need: number;
  /** The learner said yes to mobile data, this session. */
  allowMobileData: boolean;
  /** The learner said to try even though space looks short. */
  allowLowStorage: boolean;
}

/** Room asked for beyond the download itself. */
export const STORAGE_MARGIN = 1.2;

const SLOW = new Set(['slow-2g', '2g', '3g']);

export function syncBlocker(input: BlockerInput): SyncBlocker | null {
  if (!input.online) {
    return 'offline';
  }
  const connection = input.connection;
  if (!input.allowMobileData && connection) {
    if (connection.saveData === true) {
      return 'save-data';
    }
    if (connection.type === 'cellular' || SLOW.has(connection.effectiveType ?? '')) {
      return 'mobile-data';
    }
  }
  if (!input.allowLowStorage && input.free !== null && input.free < input.need * STORAGE_MARGIN) {
    return 'storage';
  }
  return null;
}

export interface ItemProgress {
  total: number;
  stored: number;
}

/** Overall share stored, 0–1, over the items this version offers. */
export function syncShare(items: readonly ItemProgress[]): number {
  const total = items.reduce((sum, item) => sum + item.total, 0);
  const stored = items.reduce((sum, item) => sum + Math.min(item.stored, item.total), 0);
  return total === 0 ? 1 : stored / total;
}
