// Checks the readings written in the course (content/course/*.json) against
// the dictionary the content build made: every Mandarin word's pinyin and
// Traditional form against CC-CEDICT, every Cantonese word's Jyutping against
// to-jyutping, and the Simplified form of Cantonese words character by
// character. Also checks that every character in the Talk scenarios
// (content/talk/*.json) has a reading. Run after the content build: npm run content
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const courseDir = join(root, 'content', 'course');
const contentDir = join(root, 'public', 'content');

/**
 * Readings that differ from to-jyutping on purpose: the everyday Hong Kong
 * pronunciation, checked by hand.
 */
const JYUTPING_OK = {
  拜拜: 'baai1 baai3: the English "bye-bye", said with a falling second syllable',
  媽媽: 'maa4 maa1: the usual way to say "mum"',
  爸爸: 'baa4 baa1: the usual way to say "dad"',
};

const HAN = /\p{Script=Han}/u;

async function dictionaryFiles() {
  const files = [];
  for (const pack of ['core', 'dictionary']) {
    const dir = join(contentDir, pack);
    if (!existsSync(dir)) {
      continue;
    }
    for (const name of await readdir(dir)) {
      if (/^words-\d+\.[0-9a-f]+\.tsv$/.test(name)) {
        files.push(join(dir, name));
      }
    }
  }
  return files;
}

/** simplified → [{ traditional, pinyin }], and Traditional character → Simplified. */
async function loadDictionary() {
  const bySimplified = new Map();
  const toSimplified = new Map();
  for (const file of await dictionaryFiles()) {
    for (const line of (await readFile(file, 'utf8')).split('\n')) {
      if (line === '' || line.startsWith('#')) {
        continue;
      }
      const [simplified, traditionalOrEmpty, pinyin] = line.split('\t');
      const traditional = traditionalOrEmpty || simplified;
      const list = bySimplified.get(simplified) ?? [];
      list.push({ traditional, pinyin });
      bySimplified.set(simplified, list);
      if ([...traditional].length === 1 && traditional !== simplified) {
        toSimplified.set(traditional, simplified);
      }
    }
  }
  return { bySimplified, toSimplified };
}

const pinyinKey = (text) =>
  text.toLowerCase().replace(/u:|ü/g, 'v').split(/\s+/).filter(Boolean).join(' ');

/**
 * Readings of a phrase or name made of dictionary words: 多少钱 = 多少 + 钱,
 * 小明 = 小 + 明. Each is { pinyin, traditional }; at most a few dozen.
 */
function phraseReadings(bySimplified, word) {
  const chars = [...word];
  const memo = new Map();
  const from = (start) => {
    if (start === chars.length) {
      return [{ pinyin: '', traditional: '' }];
    }
    if (memo.has(start)) {
      return memo.get(start);
    }
    const out = [];
    for (let end = start + 1; end <= chars.length && out.length < 50; end += 1) {
      const part = chars.slice(start, end).join('');
      for (const entry of bySimplified.get(part) ?? []) {
        for (const rest of from(end)) {
          out.push({
            pinyin: `${entry.pinyin} ${rest.pinyin}`.trim(),
            traditional: entry.traditional + rest.traditional,
          });
        }
      }
    }
    memo.set(start, out);
    return out;
  };
  return from(0);
}

function jyutpingOf(ToJyutping, word) {
  const syllables = [];
  for (const [char, reading] of ToJyutping.getJyutpingList(word)) {
    if (HAN.test(char)) {
      syllables.push(reading ?? '?');
    }
  }
  return syllables.join(' ');
}

async function loadCourse() {
  const units = [];
  let stories = [];
  let tests = [];
  for (const name of (await readdir(courseDir)).sort()) {
    const data = JSON.parse(await readFile(join(courseDir, name), 'utf8'));
    if (name === 'stories.json') {
      stories = data.stories;
    } else if (name === 'tests.json') {
      tests = data.tests;
    } else {
      units.push(data);
    }
  }
  return { units, stories, tests };
}

async function loadTalk() {
  const dir = join(root, 'content', 'talk');
  const scenarios = [];
  for (const name of (await readdir(dir)).sort()) {
    if (name.endsWith('.json')) {
      scenarios.push(JSON.parse(await readFile(join(dir, name), 'utf8')));
    }
  }
  return scenarios;
}

function* courseWords(course) {
  for (const unit of course.units) {
    for (const lesson of unit.lessons) {
      for (const word of lesson.words ?? []) {
        yield { word, lang: lesson.lang, where: lesson.id };
      }
    }
  }
  for (const story of course.stories) {
    for (const word of story.words ?? []) {
      yield { word, lang: story.lang, where: story.id };
    }
  }
}

async function main() {
  const { bySimplified, toSimplified } = await loadDictionary();
  if (bySimplified.size === 0) {
    console.error('No dictionary found: run the content build first (npm run content).');
    process.exit(1);
  }
  const ToJyutping = require('to-jyutping').default ?? require('to-jyutping');
  const course = await loadCourse();
  const problems = [];
  let checked = 0;

  for (const { word, lang, where } of courseWords(course)) {
    const chars = [...word.word].filter((char) => HAN.test(char));
    checked += 1;
    if (lang === 'zh-Hans') {
      if (!word.pinyin) {
        problems.push(`${where}: ${word.word} has no pinyin`);
        continue;
      }
      if (word.pinyin.split(/\s+/).length !== chars.length) {
        problems.push(`${where}: ${word.word} ${word.pinyin}: one syllable per character`);
      }
      const whole = bySimplified.get(word.word) ?? [];
      const entries = whole.length > 0 ? whole : phraseReadings(bySimplified, word.word);
      const reading = entries.filter((e) => pinyinKey(e.pinyin) === pinyinKey(word.pinyin));
      if (reading.length === 0) {
        const known = [...new Set(entries.map((e) => e.pinyin))].join(', ') || 'none';
        problems.push(`${where}: ${word.word} ${word.pinyin}: CC-CEDICT has ${known}`);
        continue;
      }
      const traditional = word.traditional ?? word.word;
      if (!reading.some((e) => e.traditional === traditional)) {
        const known = [...new Set(reading.map((e) => e.traditional))].join(', ');
        problems.push(`${where}: ${word.word}: Traditional ${traditional}, CC-CEDICT has ${known}`);
      }
    } else {
      if (!word.jyutping) {
        problems.push(`${where}: ${word.word} has no Jyutping`);
        continue;
      }
      if (word.jyutping.split(/\s+/).length !== chars.length) {
        problems.push(`${where}: ${word.word} ${word.jyutping}: one syllable per character`);
      }
      const expected = jyutpingOf(ToJyutping, word.word);
      if (expected !== word.jyutping && !(word.word in JYUTPING_OK)) {
        problems.push(`${where}: ${word.word} ${word.jyutping}: to-jyutping has ${expected}`);
      }
      const simplified = chars.map((char) => toSimplified.get(char) ?? char).join('');
      if ((word.simplified ?? word.word) !== simplified) {
        problems.push(
          `${where}: ${word.word}: Simplified ${word.simplified ?? '(same)'}, expected ${simplified}`,
        );
      }
    }
  }

  // A tone exercise's character must have that sound.
  for (const unit of course.units) {
    for (const lesson of unit.lessons) {
      for (const exercise of lesson.exercises) {
        if (exercise.type !== 'tone' || !exercise.char) {
          continue;
        }
        if (lesson.lang === 'zh-Hans') {
          const readings = (bySimplified.get(exercise.char) ?? []).map((e) => pinyinKey(e.pinyin));
          if (!readings.includes(pinyinKey(exercise.syllable))) {
            problems.push(
              `${lesson.id}: tone ${exercise.syllable} ${exercise.char}: has ${readings}`,
            );
          }
        } else if (jyutpingOf(ToJyutping, exercise.char) !== exercise.syllable) {
          problems.push(
            `${lesson.id}: tone ${exercise.syllable} ${exercise.char}: to-jyutping has ${jyutpingOf(ToJyutping, exercise.char)}`,
          );
        }
      }
    }
  }

  // Every character the other person says in Talk, or the learner is taught to say, needs a
  // reading: the waveform's syllables and the answer matching both go by it.
  let talkChars = 0;
  for (const scenario of await loadTalk()) {
    const slotValues = Object.values(scenario.slots ?? {}).flat();
    const lines = [...slotValues];
    for (const node of Object.values(scenario.nodes)) {
      if (node.buddy) {
        lines.push(node.buddy.text);
      }
      for (const intent of node.intents ?? []) {
        lines.push(intent.model, ...intent.accept);
      }
    }
    const seen = new Set();
    for (const line of lines) {
      for (const char of line.replace(/\{[a-z]+\}/g, '')) {
        if (!HAN.test(char) || seen.has(char)) {
          continue;
        }
        seen.add(char);
        talkChars += 1;
        const simplified = toSimplified.get(char) ?? char;
        if (!bySimplified.has(simplified) && !bySimplified.has(char)) {
          problems.push(`talk/${scenario.id}: ${char} is not in the dictionary`);
        } else if (scenario.lang === 'zh-HK' && jyutpingOf(ToJyutping, char).includes('?')) {
          problems.push(`talk/${scenario.id}: ${char} has no Jyutping`);
        }
      }
    }
  }

  if (problems.length > 0) {
    console.error(`Course readings: ${problems.length} problem(s):`);
    for (const problem of problems) {
      console.error(`  ${problem}`);
    }
    process.exit(1);
  }
  console.log(
    `Course readings: ${checked} words checked, all match; ${talkChars} Talk characters read.`,
  );
}

await main();
