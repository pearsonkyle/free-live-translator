import { needsTranslation } from '../../asr/language';
import type { UtteranceMessage } from '../../asr/types';
import type { MyEnglish } from '../../lib/preferences';
import type { ChineseTarget } from '../../mt/target';

/** What the app owner speaks and the choices that decide how a line is translated. */
export interface RowContext {
  /** English interface: an English speaker. Chinese interface: a Chinese speaker. */
  owner: 'en' | 'zh';
  myEnglish: MyEnglish;
  myChinese: boolean;
  /** The Chinese the owner reads: follows the interface's characters. */
  readsIn: ChineseTarget;
}

/**
 * How a line is translated. The owner's own words (typed, or spoken when
 * "Translate my English" or "Show my Chinese in English" is on) are shown
 * large in the other language, to show someone. Other people's words are
 * translated into the owner's language, in a smaller line, to read.
 */
export function planRow(
  utterance: UtteranceMessage | null,
  typedLanguage: 'en' | 'zh',
  context: RowContext,
): { translate: boolean; toChinese: ChineseTarget | null; large: boolean } {
  const { owner, myEnglish, myChinese, readsIn } = context;
  const englishTarget = myEnglish === 'off' ? 'mandarin' : myEnglish;
  if (utterance === null) {
    return typedLanguage === 'zh'
      ? { translate: true, toChinese: null, large: true }
      : { translate: true, toChinese: englishTarget, large: true };
  }
  if (utterance.lang === 'en') {
    if (owner === 'zh') {
      return { translate: true, toChinese: readsIn, large: false };
    }
    return myEnglish === 'off'
      ? { translate: false, toChinese: null, large: false }
      : { translate: true, toChinese: myEnglish, large: true };
  }
  if (needsTranslation(utterance.lang)) {
    return { translate: true, toChinese: null, large: owner === 'zh' && myChinese };
  }
  return { translate: false, toChinese: null, large: false };
}
