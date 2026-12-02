/** Choices remembered between visits, in this browser only. */

import { isChineseTarget, type ChineseTarget } from '../mt/target';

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

const MY_ENGLISH_KEY = 'my-english';

/** What the user's own spoken English is translated into, if anything. */
export type MyEnglish = 'off' | ChineseTarget;

/** The saved "Translate my English" choice; off unless the user picked a target. */
export function readMyEnglish(storage: Storage | null): MyEnglish {
  try {
    const saved = storage?.getItem(MY_ENGLISH_KEY);
    return isChineseTarget(saved) ? saved : 'off';
  } catch {
    return 'off';
  }
}

export function saveMyEnglish(storage: Storage | null, choice: MyEnglish): void {
  try {
    storage?.setItem(MY_ENGLISH_KEY, choice);
  } catch {
    // Not saved (private mode or full storage); the choice holds for this visit.
  }
}
