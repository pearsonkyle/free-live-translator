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

/**
 * The saved "Translate my English" choice. `track`, the default, follows the
 * Chinese the learner studies (Settings → Learning), so a learner's English
 * is shown in Chinese without looking for a switch first.
 */
export type MyEnglishChoice = 'track' | MyEnglish;

/** The saved "Translate my English" choice; follows the learning track until the user picks. */
export function readMyEnglish(storage: Storage | null): MyEnglishChoice {
  try {
    const saved = storage?.getItem(MY_ENGLISH_KEY);
    return saved === 'off' || isChineseTarget(saved) ? saved : 'track';
  } catch {
    return 'track';
  }
}

export function saveMyEnglish(storage: Storage | null, choice: MyEnglishChoice): void {
  try {
    if (choice === 'track') {
      storage?.removeItem(MY_ENGLISH_KEY);
    } else {
      storage?.setItem(MY_ENGLISH_KEY, choice);
    }
  } catch {
    // Not saved (private mode or full storage); the choice holds for this visit.
  }
}

/** The Chinese the learner's English goes into: Cantonese on the Cantonese track, else Mandarin. */
export function resolveMyEnglish(
  choice: MyEnglishChoice,
  track: 'mandarin' | 'cantonese' | 'both',
): MyEnglish {
  if (choice !== 'track') {
    return choice;
  }
  return track === 'cantonese' ? 'cantonese' : 'mandarin';
}

const MY_CHINESE_KEY = 'my-chinese';

/**
 * The saved "Show my Chinese in English" choice, the Chinese interface's
 * mirror of "Translate my English"; off unless the user turned it on.
 */
export function readMyChinese(storage: Storage | null): boolean {
  try {
    return storage?.getItem(MY_CHINESE_KEY) === 'on';
  } catch {
    return false;
  }
}

export function saveMyChinese(storage: Storage | null, on: boolean): void {
  try {
    storage?.setItem(MY_CHINESE_KEY, on ? 'on' : 'off');
  } catch {
    // Not saved (private mode or full storage); the choice holds for this visit.
  }
}

const ENGLISH_VOICE_KEY = 'english-voice';

/** The saved English voice id, or null if none was picked (or it is no longer offered). */
export function readEnglishVoice(
  storage: Storage | null,
  isValid: (id: string) => boolean,
): string | null {
  try {
    const saved = storage?.getItem(ENGLISH_VOICE_KEY);
    return typeof saved === 'string' && isValid(saved) ? saved : null;
  } catch {
    return null;
  }
}

export function saveEnglishVoice(storage: Storage | null, id: string): void {
  try {
    storage?.setItem(ENGLISH_VOICE_KEY, id);
  } catch {
    // Not saved (private mode or full storage); the choice holds for this visit.
  }
}

const READ_ALOUD_KEY = 'read-aloud';

/** The saved "Read my Chinese aloud" choice; off unless the user turned it on. */
export function readReadAloud(storage: Storage | null): boolean {
  try {
    return storage?.getItem(READ_ALOUD_KEY) === 'on';
  } catch {
    return false;
  }
}

export function saveReadAloud(storage: Storage | null, on: boolean): void {
  try {
    storage?.setItem(READ_ALOUD_KEY, on ? 'on' : 'off');
  } catch {
    // Not saved (private mode or full storage); the choice holds for this visit.
  }
}
