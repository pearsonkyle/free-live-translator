// Lists what the word sounds pack records: every HSK 1–3 word in its HSK
// reading, the Mandarin course words, and every toned syllable those words and
// their characters use (a character's other readings, and the sound-by-sound
// breakdown, play a syllable on its own).
//
// usage: node scripts/sounds/list.mjs OUT.json
// Reads .cache/content/hsk30.csv, the built dictionary in public/content
// (run `npm run content` first) and content/course.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { cleanHeadword, parseCsv, pinyinSyllables, soundKey, spokenTones } from './keys.mjs';

const root = new URL('../../', import.meta.url).pathname;
const out = process.argv[2];
if (!out) {
  throw new Error('usage: node scripts/sounds/list.mjs OUT.json');
}

/** Minor senses a learner does not need a sound for. */
const MINOR =
  /^(?:surname |(?:old |archaic |ancient |unofficial |Japanese )?variant of |used in |see |\(archaic\)|\(old\))/i;

/**
 * Each character's readings (`readings` leaves out minor senses, `all` keeps
 * them), and the traditional forms of each word in each reading.
 */
function dictionaryReadings() {
  const readings = new Map();
  const all = new Map();
  const traditional = new Map();
  const dirs = ['public/content/core', 'public/content/dictionary'];
  for (const dir of dirs) {
    for (const name of readdirSync(join(root, dir))) {
      if (!/^words-\d+\.[0-9a-f]+\.tsv$/.test(name)) {
        continue;
      }
      for (const line of readFileSync(join(root, dir, name), 'utf8').split('\n')) {
        if (line.startsWith('#') || line === '') {
          continue;
        }
        const [simplified, traditionalForm, pinyin = '', , , , definitions = ''] = line.split('\t');
        const syllables = pinyinSyllables(pinyin);
        if (syllables && traditionalForm && traditionalForm !== simplified) {
          const key = soundKey(simplified, syllables.join(' '));
          traditional.set(key, [...new Set([...(traditional.get(key) ?? []), traditionalForm])]);
        }
        if (Array.from(simplified).length !== 1 || !/^[a-z:]+[1-5]$/.test(pinyin)) {
          continue;
        }
        const every = all.get(simplified) ?? new Set();
        all.set(simplified, every.add(pinyin));
        const useful = definitions.split('/').some((d) => d !== '' && !MINOR.test(d));
        if (!useful) {
          continue;
        }
        const list = readings.get(simplified) ?? [];
        if (!list.includes(pinyin)) {
          list.push(pinyin);
        }
        readings.set(simplified, list);
      }
    }
  }
  return { readings, all, traditional };
}

const { readings, all, traditional } = dictionaryReadings();
const words = new Map();
function addWord(word, pinyin, source) {
  const syllables = pinyinSyllables(pinyin);
  if (syllables === null || word === '') {
    return;
  }
  const key = soundKey(word, syllables.join(' '));
  if (!words.has(key)) {
    const id = `w${String(words.size).padStart(4, '0')}`;
    const item = { id, word, pinyin: syllables.join(' '), source };
    const forms = traditional.get(key);
    words.set(key, forms ? { ...item, traditional: forms } : item);
  }
}

const rows = parseCsv(readFileSync(join(root, '.cache/content/hsk30.csv'), 'utf8'));
for (const row of rows) {
  if (!['1', '2', '3'].includes(row.Level)) {
    continue;
  }
  const cedict = /\[([^\]]+)\]/.exec(row.CEDICT)?.[1];
  if (cedict) {
    addWord(cleanHeadword(row.Simplified), cedict, `hsk${row.Level}`);
  }
}
for (const name of readdirSync(join(root, 'content/course'))) {
  const unit = JSON.parse(readFileSync(join(root, 'content/course', name), 'utf8'));
  for (const lesson of unit.lessons ?? []) {
    if (lesson.lang !== 'zh-Hans') {
      continue;
    }
    for (const word of lesson.words ?? []) {
      if (word.pinyin) {
        addWord(word.word, word.pinyin, 'course');
      }
    }
  }
}

// Syllables: every reading of every character in those words.
const syllables = new Set();
for (const { word, pinyin } of words.values()) {
  const parts = pinyin.split(' ').filter((syllable) => syllable !== 'r5');
  const said = spokenTones(
    word.replace(/儿$/, (end) => (pinyin.endsWith('r5') ? '' : end)),
    parts.map((syllable) => Number(syllable.slice(-1))),
  );
  parts.forEach((syllable, i) => {
    syllables.add(syllable);
    syllables.add(`${syllable.slice(0, -1)}${String(said[i])}`);
  });
  for (const char of word) {
    for (const reading of readings.get(char) ?? []) {
      syllables.add(reading);
    }
  }
}
const syllableItems = [...syllables]
  .filter((syllable) => syllable !== 'r5')
  .sort()
  .map((syllable, i) => ({
    id: `s${String(i).padStart(4, '0')}`,
    word: '',
    pinyin: syllable,
    source: 'syllable',
  }));

// The characters that say each toneless syllable: a syllable clip is heard
// right when the recogniser writes any of them.
const heardAs = {};
for (const [char, list] of all) {
  for (const reading of list) {
    const syllable = reading.slice(0, -1).replace('u:', 'v');
    if (!(heardAs[syllable] ?? '').includes(char)) {
      heardAs[syllable] = (heardAs[syllable] ?? '') + char;
    }
  }
}

const items = [...words.values(), ...syllableItems];
writeFileSync(out, JSON.stringify({ items, heardAs }));
console.log(`${String(words.size)} words and ${String(syllableItems.length)} syllables`);
