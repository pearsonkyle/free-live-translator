// Checks the readings written in the course (content/course/*.json) against
// the dictionary the content build made: every Mandarin word's pinyin and
// Traditional form against CC-CEDICT, every Cantonese word's Jyutping against
// to-jyutping, and the Simplified form of Cantonese words character by
// character. Also checks that every character in the Talk scenarios
// (content/talk/*.json) has a reading, that no Mandarin word is taught twice,
// that each sentence brings at most one word the learner has not met (i+1),
// and that every HSK 1–3 word is taught, in a unit or a word set.
// Run after the content build: npm run content
//
// While units are being written: --partial skips units listed in order.json
// that have no file yet and the coverage check, and --only hsk2-u3,hsk2-u4
// shows only the problems that mention those ids.
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { cedictMatch, parseCsv, readingKey } from './build-word-sets.mjs';
import {
  contentDir,
  courseDir,
  hidden,
  loadClips,
  loadCourse,
  loadTalk,
  newWords,
  root,
} from './course-files.mjs';

const require = createRequire(import.meta.url);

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

const args = process.argv.slice(2);
const partial = args.includes('--partial');
const only = args.includes('--only') ? (args[args.indexOf('--only') + 1] ?? '').split(',') : null;

/**
 * Names the course may use without teaching them: each counts as known in
 * the one-new-word check. Use these for people in sentences and stories.
 */
const NAMES = [
  '小林',
  '小明',
  '小红',
  '小王',
  '小李',
  '小张',
  '大卫',
  '安娜',
  '玛丽',
  '马克',
  '王',
  '李',
  '张',
  '林',
  '陈',
];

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

function* courseWords(course, sets) {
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
  for (const set of sets) {
    for (const word of set.words) {
      yield { word, lang: 'zh-Hans', where: set.id };
    }
  }
}

/** The Chinese sentences an exercise shows, with the gap filled. */
function exerciseSentence(exercise) {
  switch (exercise.type) {
    case 'order':
      return exercise.tiles.join('');
    case 'fill':
      return exercise.sentence.replace('__', exercise.answer);
    case 'choice':
      return exercise.zh ?? null;
    default:
      return null;
  }
}

/** Chinese sentences a lesson shows, with where each one is. */
function lessonSentences(lesson) {
  const out = [];
  const add = (where, zh) => {
    if (zh && HAN.test(zh)) {
      out.push({ where: `${lesson.id} ${where}`, zh });
    }
  };
  (lesson.notes ?? []).forEach((note, i) => {
    for (const example of note.examples ?? []) {
      add(`note ${String(i + 1)}`, example.zh);
    }
  });
  for (const example of lesson.grammar?.examples ?? []) {
    add('grammar', example.zh);
  }
  lesson.exercises.forEach((exercise, i) => {
    add(`#${String(i + 1)} ${exercise.type}`, exerciseSentence(exercise));
  });
  return out;
}

/** What the other person says in a scenario, and the model answers, slots left out. */
function scenarioSentences(scenario) {
  const out = [];
  const add = (where, zh) => {
    const text = zh.replace(/\{[a-z]+\}/g, '，');
    if (HAN.test(text)) {
      out.push({ where: `talk/${scenario.id} ${where}`, zh: text });
    }
  };
  for (const [slot, values] of Object.entries(scenario.slots ?? {})) {
    for (const value of values) {
      add(`slot ${slot}`, value);
    }
  }
  for (const [id, node] of Object.entries(scenario.nodes)) {
    add(id, node.buddy.text);
    for (const intent of node.intents ?? []) {
      add(`${id}/${intent.id}`, intent.model);
    }
  }
  return out;
}

/**
 * i+1: going through the Mandarin units in order, every sentence may bring at
 * most one word the learner has not met. Known are the words taught before,
 * the lesson's own words, a unit's word sets once its lessons are done (they
 * come after them), a story's own words in the story, and NAMES.
 */
function checkNewWords({ course, sets, scenarios, clips, bySimplified, problems }) {
  const known = new Set(NAMES);
  const isWord = (word) => bySimplified.has(word);
  const later = new Set(
    [
      ...course.units.flatMap((unit) =>
        unit.lessons.flatMap((lesson) =>
          lesson.lang === 'zh-Hans' ? (lesson.words ?? []).map((word) => word.word) : [],
        ),
      ),
      ...sets.flatMap((set) => set.words.map((word) => word.word)),
    ].filter((word) => [...word].length > 1),
  );
  const stories = new Map(course.stories.map((story) => [story.id, story]));
  let sentences = 0;
  const check = (where, zh, own = null) => {
    sentences += 1;
    const isKnown = (word) => known.has(word) || (own?.has(word) ?? false);
    // A new word said twice (蓝蓝的, 看看) is still one new word.
    const unknown = [...new Set(newWords(zh, isKnown, isWord))];
    for (const word of hidden(zh, isKnown, later)) {
      if (!unknown.includes(word)) {
        unknown.push(word);
      }
    }
    if (unknown.length > 1) {
      problems.push(`${where}: ${zh}: new words ${unknown.join(' ')} (one at most)`);
    }
    return unknown;
  };
  for (const unit of course.units) {
    const lessons = unit.lessons.filter((lesson) => lesson.lang === 'zh-Hans');
    if (lessons.length === 0) {
      continue;
    }
    // The foundations show whole sentences to explain how Chinese works, before any are taught.
    const shown = unit.level === 'foundations' ? [] : lessons;
    for (const lesson of lessons) {
      for (const word of lesson.words ?? []) {
        known.add(word.word);
      }
      if (shown.length === 0) {
        continue;
      }
      for (const { where, zh } of lessonSentences(lesson)) {
        check(where, zh);
      }
      const story = lesson.story ? stories.get(lesson.story) : null;
      if (story && story.lang === 'zh-Hans') {
        const own = new Set((story.words ?? []).map((word) => word.word));
        story.lines.forEach((line, i) => {
          check(`${story.id} line ${String(i + 1)}`, line.zh, own);
        });
        story.questions.forEach((question, i) => {
          if (question.zh) {
            check(`${story.id} question ${String(i + 1)}`, question.zh, own);
          }
        });
      }
    }
    for (const set of sets.filter((each) => each.unit === unit.id)) {
      for (const word of set.words) {
        known.add(word.word);
      }
    }
    for (const scenario of scenarios) {
      if (scenario.unit === unit.id && scenario.lang === 'zh-Hans') {
        for (const { where, zh } of scenarioSentences(scenario)) {
          check(where, zh);
        }
      }
    }
    // A clip comes after its unit's lessons and word sets, like its Talk scenario. A word
    // it has already said, with the translation on screen, is known for the rest of it.
    for (const clip of clips) {
      if (clip.unit === unit.id && clip.lang === 'zh-Hans') {
        const own = new Set();
        clip.lines.forEach((line, i) => {
          for (const word of check(`clip/${clip.id} line ${String(i + 1)}`, line.zh, own)) {
            own.add(word);
          }
        });
      }
    }
    for (const test of course.tests) {
      if (test.after === unit.id && test.lang === 'zh-Hans') {
        for (const section of test.sections) {
          section.items.forEach((item, i) => {
            const zh = exerciseSentence(item);
            if (zh) {
              check(`${test.id} ${section.id} #${String(i + 1)}`, zh);
            }
          });
        }
      }
    }
  }
  return sentences;
}

/** Each word of the HSK list, levels 1–3, with the levels it is listed at (了 at 1 and 3). */
async function hskLevels() {
  const file = join(root, '.cache', 'content', 'hsk30.csv');
  if (!existsSync(file)) {
    return null;
  }
  // Keyed by word and reading (只|zhi3 is "only", 只|zhi1 the measure word), or by
  // the word alone for the few entries CC-CEDICT does not have.
  const levels = new Map();
  for (const row of parseCsv(await readFile(file, 'utf8'))) {
    if (['1', '2', '3'].includes(row.Level)) {
      const match = cedictMatch(row.CEDICT);
      const key = match ? readingKey(match[1], match[2]) : row.Simplified.split('|')[0];
      levels.set(key, new Set([...(levels.get(key) ?? []), row.Level]));
    }
  }
  return levels;
}

/**
 * A Mandarin word taught in two lessons: the second should drop it from its
 * words. The foundations' sound examples (你好, 是, 家) are taught again in
 * HSK 1, and a word the HSK list has at two levels may be taught again at the
 * second with its new sense (了 le, then liǎo). Returns word → unit levels.
 */
function checkTaughtOnce(course, levels, problems) {
  const first = new Map();
  const taught = new Map();
  for (const unit of course.units) {
    for (const lesson of unit.lessons) {
      if (lesson.lang !== 'zh-Hans') {
        continue;
      }
      for (const word of lesson.words ?? []) {
        // Another reading is another word: 只 zhī, then 只 zhǐ.
        const key = readingKey(word.word, word.pinyin);
        const earlier = first.get(key);
        const newSense =
          earlier !== undefined &&
          earlier.level !== unit.level &&
          (levels?.get(key)?.size ?? 0) > 1 &&
          earlier.gloss !== word.gloss;
        if (earlier && earlier.level !== 'foundations' && !newSense) {
          problems.push(`${lesson.id}: ${word.word} is already taught in ${earlier.lesson}`);
        }
        first.set(key, { lesson: lesson.id, level: unit.level, gloss: word.gloss });
        taught.set(key, new Set([...(taught.get(key) ?? []), unit.level]));
      }
    }
  }
  return taught;
}

/**
 * Every HSK 3.0 level 1–3 word is taught in a unit or a word set, and every
 * set has its unit. A word listed at two levels is taught at each: by a unit
 * of that level, or in a set of that level.
 */
function checkCoverage(course, sets, taught, levels, problems) {
  if (!levels) {
    problems.push('No .cache/content/hsk30.csv for the HSK coverage check: run npm run content');
    return 0;
  }
  const inSets = new Set(
    sets.flatMap((set) =>
      set.words.flatMap((word) => [
        `${readingKey(word.word, word.pinyin)}@${String(set.level)}`,
        `${word.word}@${String(set.level)}`,
      ]),
    ),
  );
  const units = new Set(course.units.map((unit) => unit.id));
  for (const set of sets) {
    if (!units.has(set.unit)) {
      problems.push(
        `word-sets.json: ${set.id} belongs to unit ${String(set.unit)}, not in the course`,
      );
    }
  }
  let count = 0;
  for (const [key, listed] of levels) {
    const [word, reading] = key.split('|');
    // An entry CC-CEDICT does not have is taught in any reading.
    const inUnits =
      reading === undefined
        ? new Set([...taught].flatMap(([each, at]) => (each.startsWith(`${word}|`) ? [...at] : [])))
        : taught.get(key);
    for (const level of listed) {
      count += 1;
      const done =
        inSets.has(`${key}@${level}`) ||
        (inUnits !== undefined &&
          inUnits.size > 0 &&
          (listed.size === 1 || inUnits.has(`hsk${level}`)));
      if (!done) {
        problems.push(
          `HSK ${level} word ${word}${reading ? ` (${reading})` : ''} is not taught: run node scripts/build-word-sets.mjs`,
        );
      }
    }
  }
  return count;
}

async function main() {
  const { bySimplified, toSimplified } = await loadDictionary();
  if (bySimplified.size === 0) {
    console.error('No dictionary found: run the content build first (npm run content).');
    process.exit(1);
  }
  const ToJyutping = require('to-jyutping').default ?? require('to-jyutping');
  const course = await loadCourse();
  const problems = [...course.problems];
  if (course.missing.length > 0 && !partial) {
    problems.push(`Units in order.json with no file: ${course.missing.join(' ')}`);
  }
  const setsFile = join(courseDir, 'word-sets.json');
  const sets = existsSync(setsFile) ? JSON.parse(await readFile(setsFile, 'utf8')).sets : [];
  const scenarios = await loadTalk();
  const courseClips = await loadClips();
  const episodes = await loadClips('series.json');
  const clips = [...courseClips, ...episodes];
  let checked = 0;

  for (const { word, lang, where } of courseWords(course, sets)) {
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
  for (const scenario of scenarios) {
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

  // Only course clips require a unit. Every character needs a reading (the
  // mouths and the caption go by it), and a word the picture cuts in to is in the dictionary.
  const unitLang = new Map(course.units.map((unit) => [unit.id, unit.lessons[0]?.lang ?? null]));
  let clipLines = 0;
  for (const clip of courseClips) {
    if (!clip.unit || !unitLang.has(clip.unit)) {
      problems.push(`clip/${clip.id}: unit ${clip.unit ?? '(none)'} is not in the course`);
    } else if (unitLang.get(clip.unit) !== clip.lang) {
      problems.push(
        `clip/${clip.id}: ${clip.lang} clip with ${clip.unit}, a ${unitLang.get(clip.unit)} unit`,
      );
    }
  }
  for (const clip of clips) {
    for (const [i, line] of clip.lines.entries()) {
      clipLines += 1;
      for (const char of line.zh) {
        if (!HAN.test(char)) {
          continue;
        }
        const simplified = toSimplified.get(char) ?? char;
        if (!bySimplified.has(simplified) && !bySimplified.has(char)) {
          problems.push(`clip/${clip.id} line ${String(i + 1)}: ${char} is not in the dictionary`);
        } else if (clip.lang === 'zh-HK' && jyutpingOf(ToJyutping, char).includes('?')) {
          problems.push(`clip/${clip.id} line ${String(i + 1)}: ${char} has no Jyutping`);
        }
      }
      const word = line.beat?.prop ? line.beat.word : null;
      if (word) {
        const simplified = [...word].map((char) => toSimplified.get(char) ?? char).join('');
        if (!bySimplified.has(simplified) && !bySimplified.has(word)) {
          problems.push(
            `clip/${clip.id} line ${String(i + 1)}: ${word} (shown up close) is not in the dictionary`,
          );
        }
      }
    }
  }

  const levels = await hskLevels();
  const taught = checkTaughtOnce(course, levels, problems);
  const sentences = checkNewWords({ course, sets, scenarios, clips, bySimplified, problems });
  const hskWords = partial ? 0 : checkCoverage(course, sets, taught, levels, problems);

  const shown = only
    ? problems.filter((problem) => only.some((id) => id !== '' && problem.includes(id)))
    : problems;
  if (partial && course.missing.length > 0) {
    console.log(`Not written yet: ${course.missing.join(' ')}`);
  }
  if (shown.length > 0) {
    console.error(`Course: ${String(shown.length)} problem(s):`);
    for (const problem of shown) {
      console.error(`  ${problem}`);
    }
    process.exit(1);
  }
  console.log(
    `Course: ${String(checked)} readings match; ${String(sentences)} sentences bring at most one new word; ` +
      `${partial ? 'coverage not checked' : `all ${String(hskWords)} HSK 1–3 words taught`}; ` +
      `${String(talkChars)} Talk characters read; ${String(clipLines)} clip lines read.`,
  );
}

await main();
