import { fromLibrary, nearbyLine } from '../../../src/features/clips/media/captionMatch';
import { toHongKong } from '../../../src/mt/hant';
import { expect, it } from 'vitest';
import { bilingual, studyParts } from '../../../src/features/clips/media/importMedia';

it('preserves bilingual subtitles and maps English prompts to the Chinese side of the player', () => {
  const cue = { start: 1, end: 2, text: 'Hello', translation: '' };
  const pair = { ...cue, text: '你好', translation: 'Hello' };
  expect(bilingual(cue, '你好')).toEqual(pair);
  expect(bilingual(pair, 'Goodbye')).toEqual(pair);
  expect(bilingual({ ...cue, text: '你好' }, 'Hello')).toEqual(pair);
});
it('keeps every timestamp exactly once across balanced study scenes', () => {
  for (const count of [0, 1, 2, 10, 20, 50, 120]) {
    const lines = Array.from({ length: count }, (_, i) => ({
      text: '再见',
      translation: 'Bye',
      start: i,
      end: i + 1,
    }));
    const parts = studyParts(lines);
    expect(parts.flat()).toEqual(lines);
    expect(parts.length).toBeLessThanOrEqual(10);
    if (count >= 10) expect(parts.length).toBeGreaterThanOrEqual(5);
  }
});

it('reuses exact bilingual lines and keeps uncertain Cantonese corrections opt-in', () => {
  const cue = { start: 0, end: 2, text: 'Where does it hurt?', translation: '' };
  expect(fromLibrary(cue, 'zh-Hans')).toMatchObject({
    text: '你哪儿不舒服？',
    translation: cue.text,
  });
  const heard = { ...cue, text: '你哋几点收购啊？' };
  expect(fromLibrary(heard, 'zh-HK')).toEqual(heard);
  expect(nearbyLine(toHongKong(heard.text), 'zh-HK')).toMatchObject({
    zh: '你哋幾點收舖呀？',
    en: 'What time do you close?',
  });
});
