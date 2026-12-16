import { it, expect } from 'vitest';
import { glosses } from '../../../src/features/words/gloss';
import { wordIllustration } from '../../../src/features/words/art';

it('shows the meaning of coffee and the role of its final syllable', () => {
  expect(glosses(['(loanword) coffee', 'coffee', '(loanword)'])).toEqual(['coffee']);
  expect(glosses(['(used in loanwords for its phonetic value)'])).toEqual(['sound only']);
  expect(wordIllustration('咖啡')).toMatch(/word-1\.webp$/);
  expect(wordIllustration('咖啡因')).toBeUndefined();
  expect(wordIllustration('手機')).toEqual(wordIllustration('手机'));
});
