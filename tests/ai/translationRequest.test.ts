import { practicePrompt } from '../../src/features/assistant/practicePrompt';
import { describe, it, expect } from 'vitest';
import { translationRequest } from '../../src/ai/translationRequest';

describe('standalone translation', () => {
  it.each([
    ['Translate only into simplified Chinese: Open my notes.', 'Simplified', 'Open my notes.'],
    ['請翻譯成英文：我沒有遲到。', 'English', '我沒有遲到。'],
    ['翻譯做廣東話：Where are you?', 'Cantonese', 'Where are you?'],
    ['Translate to traditional Chinese: A\nB', 'Traditional', 'A\nB'],
  ])('separates text from instructions for %s', (question, target, text) => {
    const result = translationRequest(question);
    expect(result?.system).toContain(target);
    expect(result?.source).toBe(text);
  });
  it.each([
    'Translate it',
    'Translate to English: that',
    'Open my notes and translate to English: 猫',
    'Translate to English and save: 猫',
    '翻译成英文：',
    'Translate into Spanish: Hello',
  ])('preserves the conversation for %s', (q) => {
    expect(translationRequest(q)).toBeUndefined();
  });
});

describe('spoken practice', () => {
  const cfg = { track: 'mandarin', script: 'simplified', locale: 'en', place: 'app' } as const;
  it('uses course readings for Cantonese', () => {
    const text = practicePrompt('How would you say good morning in Cantonese?', cfg);
    expect(text).toContain('早晨 (zou2 san4)');
    expect(text).not.toContain('唔該');
    expect(practicePrompt('How do I say thanks for your help in Cantonese?', cfg)).toContain(
      '唔該 (m4 goi1)',
    );
  });
  it('keeps app actions and open-ended chat on their normal path', () => {
    expect(
      practicePrompt('Open the Cantonese exercise and ask me in Cantonese.', cfg),
    ).toBeUndefined();
    expect(practicePrompt('What is next?', cfg)).toBeUndefined();
    expect(practicePrompt('用中文问我今天的天气。', cfg)).toContain('question in Chinese');
  });
});
