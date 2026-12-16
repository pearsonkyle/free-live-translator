import { existsSync } from 'node:fs';
import pictures from '../../../content/pictures.json';
import { COURSE } from '../../../src/features/learn/courseData';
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

it('ships a local illustration for each story, reading line and pictured word', () => {
  const words = new Set(Object.keys(pictures.pictures));
  for (const story of COURSE.stories) {
    expect(existsSync('public/scenes/story-' + story.id + '.webp'), story.id).toBe(true);
    for (const line of story.lines) words.add(line.picture);
  }
  for (const word of words) {
    const url = wordIllustration(word);
    expect(url, word).toBeDefined();
    expect(existsSync('public/scenes/' + ((url ?? '').split('/').pop() ?? '')), word).toBe(true);
  }
});

it('includes narration for each character story in both languages', () => {
  const cast = new Set<string>();
  for (const story of COURSE.stories) {
    if (!story.character) continue;
    expect(story.id).toBe('lore-' + story.character.id);
    cast.add(story.character.id);
    for (const [index] of story.lines.entries()) {
      for (const prefix of ['', 'hk-']) {
        const file = 'public/scenes/audio/' + prefix + story.id + '-' + String(index) + '.mp3';
        expect(existsSync(file), file).toBe(true);
      }
    }
  }
  expect(cast.size).toBeGreaterThanOrEqual(33);
});
