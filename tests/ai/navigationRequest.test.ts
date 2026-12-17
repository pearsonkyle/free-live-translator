import { expect, it } from 'vitest';
import { navigationRequest } from '../../src/features/assistant/navigationRequest';

it.each([
  ['Please open the dictionary page.', 'dictionary'],
  ['帶我去看動畫短片。', 'clips'],
  ['Go to review', 'review'],
  ['帮我打开声调练习页', 'tones'],
])('resolves explicit navigation for %s', (text, page) => {
  expect(navigationRequest(text, [])).toEqual({ name: 'navigate', args: { page } });
  expect(navigationRequest(text, ['navigate'])).toBeUndefined();
});
it('requires one character or an unambiguous next lesson', () => {
  expect(navigationRequest('Practice writing 飞.', [])?.args).toEqual({
    page: 'write',
    word: '飞',
  });
  expect(navigationRequest('請打開下一課。', [])?.args).toEqual({});
  expect(navigationRequest('Start the next lesson', ['open_lesson'])).toBeUndefined();
});
it.each([
  'Do not open clips',
  'Show me clips about food',
  'Translate into Chinese: Open settings',
  'Please open clips and save notes',
  '请不要打开短片',
  '练习写花园',
  'Can you explain the review page?',
])('defers %s to normal chat', (text) => {
  expect(navigationRequest(text, [])).toBeUndefined();
});
