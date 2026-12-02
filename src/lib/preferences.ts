/** Choices remembered between visits, in this browser only. */

const CHINESE_ONLY_KEY = 'chinese-only';

/** The saved "Chinese only" choice; off unless the user turned it on. */
export function readChineseOnly(storage: Storage | null): boolean {
  try {
    return storage?.getItem(CHINESE_ONLY_KEY) === 'on';
  } catch {
    return false;
  }
}

export function saveChineseOnly(storage: Storage | null, on: boolean): void {
  try {
    storage?.setItem(CHINESE_ONLY_KEY, on ? 'on' : 'off');
  } catch {
    // Not saved (private mode or full storage); the choice holds for this visit.
  }
}
