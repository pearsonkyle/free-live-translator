import { expect, it } from 'vitest';
import { repeatsPhrase } from '../../../src/features/assistant/repetition';

it('keeps short pronunciation drills, numbers and source quotations', () => {
  expect(repeatsPhrase('好 '.repeat(10), 'Teach me 好')).toBe(false);
  expect(repeatsPhrase('1' + '0'.repeat(15), 'What is a quadrillion?')).toBe(false);
  const quote = '哈'.repeat(14);
  expect(repeatsPhrase(quote, 'Copy this ' + quote)).toBe(false);
  expect(repeatsPhrase(quote + '。' + '喎'.repeat(12), quote)).toBe(true);
});
