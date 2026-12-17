import { expect, it } from 'vitest';
import { cardInfo } from '../../../src/features/review/cardInfo';
import { reviewQuiz } from '../../../src/features/review/quiz';
import { fixtureDictionary } from '../../engines/fixtures';

const dictionary = fixtureDictionary();
function question(key: string, romanisation: string, ...meanings: string[]) {
  const info = cardInfo(key, 'zh-Hans', dictionary, undefined, 'simplified');
  return reviewQuiz(
    { ...info, romanisation, meanings },
    'recognise',
    dictionary,
    undefined,
    'simplified',
    'review',
  );
}
it('grades the reading and sense that the card reveals', () => {
  expect(question('过', 'guò', 'to cross', 'to go over')?.correct).toBe('to cross');
  expect(question('过', 'guo', '(experienced action marker)')?.correct).toBe(
    'marks a past experience',
  );
  expect(question('过', 'guo', 'to pass')?.correct).toBe('to pass');
  expect(question('子', 'zǐ', 'child')?.correct).toBe('child');
});
it('skips answer-revealing or verbose prompts unless a usable gloss exists', () => {
  const reference = 'erhua variant of 一點|一点[yi1 dian3]';
  expect(question('一点儿', 'yì diǎnr', reference)).toBeNull();
  expect(question('一点儿', 'yì diǎnr', 'word '.repeat(18))).toBeNull();
  expect(question('一点儿', 'yì diǎnr', 'a bit of 一点')).toBeNull();
  expect(question('一点儿', 'yì diǎnr', reference, 'a little')?.correct).toBe('a little');
});
