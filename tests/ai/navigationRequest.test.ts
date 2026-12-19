import { expect, it } from 'vitest';
import { navigationRequest } from '../../src/features/assistant/navigationRequest';

it.each([
  ['Please open the dictionary page.', 'dictionary'],
  ['帶我去看動畫短片。', 'clips'],
  ['Go to review', 'review'],
  ['帮我打开声调练习页', 'tones'],
  ['我想练习声调，请带我去声调练习页面。', 'tones'],
  ['我想練聲調，打開聲調練習。', 'tones'],
  ['我想練習發音，幫我打開發音練習頁。', 'speak'],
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

it.each([
  'List practice conversations.',
  'Please show me the list of speaking practice conversations!',
  'Open the conversation exercises',
  'Take me to the speaking practice scenarios',
  '我想练对话，请列出对话练习。',
  '請顯示對話練習清單',
  '我想練習口語，幫我打開口語練習列表。',
])('lists practice scenarios for %s without choosing one', (text) => {
  expect(navigationRequest(text, [])).toEqual({ name: 'start_talk', args: {} });
  expect(navigationRequest(text, ['start_talk'])).toBeUndefined();
});

it.each([
  'Open my conversations',
  'List practice conversations about travel',
  'Open the conversation exercises and start one',
  'Translate this: List practice conversations',
  'Start the conversation at the train station',
  '我想練習對話',
  '我想练发音，打开声调练习',
  '我想练对话，请打开下一课',
  '我想练习声调，不要打开声调练习',
  '我想練習對話，請列出對話練習，然後打開第一個',
  '打开口语练习',
  '请不要列出对话练习',
  '请打开对话练习并添加到复习',
  '列出关于购物的对话练习',
  '请翻译“列出对话练习”',
])('keeps ambiguous or qualified requests in chat for %s', (text) => {
  expect(navigationRequest(text, [])).toBeUndefined();
});
