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
