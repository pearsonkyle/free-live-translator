// Makes content/course/word-sets.json: every HSK 3.0 level 1–3 word that the
// hand-written units do not teach, in sets of about ten, most common first,
// each set attached to a unit of its level. Readings come from the HSK list's
// own CC-CEDICT match; short glosses from the dictionary the content build made.
//
// Run after the content build (it reads .cache/content/hsk30.csv and
// public/content/*/words-*.tsv): npm run content && node scripts/build-word-sets.mjs
// Run it again whenever a unit's words change; check-course fails while the file
// is out of date.
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const courseDir = join(root, 'content', 'course');
const contentDir = join(root, 'public', 'content');
const hskFile = join(root, '.cache', 'content', 'hsk30.csv');
const OUT = join(courseDir, 'word-sets.json');

/** Words in a set, about; the last sets of a level take the remainder. */
const SET_SIZE = 10;
/** Longest gloss, in characters, cut at a sense boundary. */
const MAX_GLOSS = 42;

/** Minimal CSV reader for the HSK list (quoted fields may hold commas and quotes). */
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (char === '"') {
        quoted = false;
      } else {
        field += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ',') {
      row.push(field);
      field = '';
    } else if (char === '\n') {
      row.push(field.replace(/\r$/, ''));
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += char;
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  const [header, ...body] = rows;
  return body
    .filter((cells) => cells.length === header.length)
    .map((cells) => Object.fromEntries(header.map((name, i) => [name, cells[i]])));
}

/** Senses a learner does not need as a gloss. */
const SKIP_SENSE =
  /^(surname|variant of|old variant|erhua variant|see |also written|also pr\.|CL:|abbr\. for|used in |Taiwan pr\.|\(Tw\)|\(old\))/i;
/** Senses not for a learner's word list. */
const RUDE = /^\((slang|vulgar|derog\.|offensive|Internet slang|euphemism)\b/i;
/** Labels in front of a sense: "(bound form) to walk" is "to walk". */
const LABEL =
  /^\((bound form|literary|coll\.|colloquial|formal|dialect|archaic|honorific|polite|humble|loanword)[^)]*\)\s*/i;
/** "一點|一点[yi1 dian3]" in a sense: the Simplified word alone. */
const REFERENCE = /(?:[^\s|"(]+\|)?([^\s|"([]+)\[[a-zA-Z]+[1-5][^\]]*\]/g;

/**
 * A short gloss from CC-CEDICT senses ("a/b; c/d"): the first useful senses,
 * joined with "; ", cut at a sense boundary.
 */
export function shortGloss(definitions, pos = '') {
  const parts = pos.split('/');
  const senses = definitions
    .split('/')
    .flatMap((sense) => sense.split(/;\s*/))
    .map((sense) =>
      sense
        .trim()
        .replace(LABEL, '')
        .replace(/\s*\((abbr\.|also pr\.|Tw)[^)]*\)?$/, '')
        .replace(REFERENCE, '$1')
        .replace(/\[[a-zA-Z]+[1-5][^\]]*\]/g, '')
        // "fish (条,尾)", "hill (CL:座)": the measure words, which the lesson does not teach.
        .replace(/\s*\((?:CL:)?[\p{Script=Han},、]+\)/gu, '')
        .trim(),
    )
    .filter((sense) => sense !== '' && !SKIP_SENSE.test(sense) && !RUDE.test(sense))
    .map((sense) => sense.replace(/^classifier for/, 'measure word for'));
  // The HSK list says how the word is used at this level: a measure word's
  // "measure word for letters" before "to seal"; a verb's "to …" senses first.
  const fits = (sense) =>
    parts.includes('M') && sense.startsWith('measure word')
      ? 2
      : (pos === 'V' && sense.startsWith('to ')) ||
          ((pos === 'N' || pos === 'Adj') && !sense.startsWith('to '))
        ? 1
        : 0;
  senses.sort((a, b) => fits(b) - fits(a));
  const out = [];
  for (const sense of senses) {
    if (out.includes(sense)) {
      continue;
    }
    const next = [...out, sense].join('; ');
    if (out.length > 0 && next.length > MAX_GLOSS) {
      break;
    }
    out.push(sense);
    if (out.length >= 3) {
      break;
    }
  }
  const gloss = out.join('; ');
  return gloss.length > MAX_GLOSS + 20 ? `${gloss.slice(0, MAX_GLOSS + 19)}…` : gloss;
}

/** "erhua variant of 一點|一点[yi1 dian3]" or "see …": the word and reading it points to. */
export function variantOf(definitions) {
  // "好玩[hao3 wan2]" when both scripts agree, "一點|一点[yi1 dian3]" when not.
  const match =
    /(?:^|\/)(?:(?:erhua |old )?variant of |see )(?:[^\s|[]+\|)?([^\s|[]+)\[([^\]]+)\]/.exec(
      definitions,
    );
  return match ? { word: match[1], pinyin: match[2] } : null;
}

/**
 * HSK phrases that CC-CEDICT does not list, glossed by hand. Their readings
 * are checked like any course word (check-course builds them from the words
 * they are made of).
 */
const BY_HAND = {
  车上: { pinyin: 'che1 shang5', gloss: 'on the bus; in the car' },
  不太: { pinyin: 'bu4 tai4', gloss: 'not very; not too' },
  不一会儿: { pinyin: 'bu4 yi1 hui4 r5', gloss: 'soon; in a moment' },
  见过: { pinyin: 'jian4 guo5', gloss: 'to have seen; to have met' },
  送到: { pinyin: 'song4 dao4', gloss: 'to deliver to; to take to' },
  这时候: { pinyin: 'zhe4 shi2 hou5', gloss: 'at this moment; just then' },
  放到: { pinyin: 'fang4 dao4', gloss: 'to put (in or on)' },
  能不能: { pinyin: 'neng2 bu5 neng2', gloss: 'can or cannot; could you…?' },
};

/** The HSK list's CC-CEDICT match, "愛|爱[ai4]": [traditional, simplified, pinyin]. */
export function cedictMatch(value) {
  const match = /^([^|[]+)\|([^[]+)\[([^\]]+)\]/.exec(value ?? '');
  return match ? [match[1], match[2], match[3].replace(/u:/g, 'v')] : null;
}

async function dictionary() {
  const byWord = new Map();
  for (const pack of ['core', 'dictionary']) {
    const dir = join(contentDir, pack);
    if (!existsSync(dir)) {
      continue;
    }
    for (const name of (await readdir(dir)).sort()) {
      if (!/^words-\d+\.[0-9a-f]+\.tsv$/.test(name)) {
        continue;
      }
      for (const line of (await readFile(join(dir, name), 'utf8')).split('\n')) {
        if (line === '' || line.startsWith('#')) {
          continue;
        }
        const [simplified, traditional, pinyin, , frequency, , definitions] = line.split('\t');
        const list = byWord.get(simplified) ?? [];
        list.push({
          traditional: traditional || simplified,
          pinyin,
          frequency: Number(frequency) || 0,
          definitions,
        });
        byWord.set(simplified, list);
      }
    }
  }
  return byWord;
}

/** Hand-written units in course order (as courseData lists them), with the words they teach. */
async function units() {
  const source = await readFile(join(root, 'src', 'features', 'learn', 'courseData.ts'), 'utf8');
  const order = [...source.matchAll(/content\/course\/([\w-]+)\.json/g)].map((match) => match[1]);
  const out = [];
  for (const name of order) {
    const data = JSON.parse(await readFile(join(courseDir, `${name}.json`), 'utf8'));
    if (!Array.isArray(data.lessons)) {
      continue;
    }
    const words = new Set();
    for (const lesson of data.lessons) {
      if (lesson.lang === 'zh-Hans') {
        for (const word of lesson.words ?? []) {
          words.add(word.word);
        }
      }
    }
    out.push({ id: data.id, level: data.level, words });
  }
  return out;
}

const pinyinKey = (text) => text.replace(/u:|ü/g, 'v').trim();

/** The entry with this reading: exactly (yu2 "fish", not Yu2 the surname), then in any case. */
function findEntry(byWord, word, pinyin) {
  const entries = byWord.get(word) ?? [];
  if (!pinyin) {
    return entries[0] ?? null;
  }
  return (
    entries.find((each) => pinyinKey(each.pinyin) === pinyinKey(pinyin)) ??
    entries.find(
      (each) => pinyinKey(each.pinyin).toLowerCase() === pinyinKey(pinyin).toLowerCase(),
    ) ??
    entries[0] ??
    null
  );
}

async function main() {
  if (!existsSync(hskFile)) {
    throw new Error('No .cache/content/hsk30.csv: run npm run content first.');
  }
  const [rows, byWord, course] = await Promise.all([
    readFile(hskFile, 'utf8').then(parseCsv),
    dictionary(),
    units(),
  ]);
  const taught = new Set(course.flatMap((unit) => [...unit.words]));
  const byHand = JSON.parse(
    await readFile(join(courseDir, 'word-set-glosses.json'), 'utf8'),
  ).glosses;
  const usedHand = new Set();
  const sets = [];
  const missing = [];
  for (const level of [1, 2, 3]) {
    const seen = new Set();
    const words = [];
    for (const row of rows.filter((each) => each.Level === String(level))) {
      const match = cedictMatch(row.CEDICT);
      const word = match?.[1] ?? row.Simplified.split('|')[0];
      if (taught.has(word) || seen.has(word)) {
        continue;
      }
      seen.add(word);
      const hand = BY_HAND[word];
      if (hand) {
        words.push({ word, ...hand, frequency: 0 });
        continue;
      }
      // 好玩儿 is 好玩 with the northern 儿: the base word's entry when it has none.
      const entry =
        findEntry(byWord, word, match?.[2]) ??
        (word.endsWith('儿')
          ? findEntry(byWord, word.slice(0, -1), match?.[2].replace(/ r5$/, ''))
          : null);
      if (!entry) {
        missing.push(word);
        continue;
      }
      let gloss = shortGloss(entry.definitions, row.POS);
      // "erhua variant of 一点": the gloss of the word it points to.
      const target = gloss === '' ? variantOf(entry.definitions) : null;
      if (target) {
        const main = findEntry(byWord, target.word, target.pinyin);
        gloss = main ? shortGloss(main.definitions, row.POS) : '';
      }
      if (gloss === '') {
        missing.push(word);
        continue;
      }
      // A hand gloss wins: for this level, or for the word at any level.
      const handKey = [`${word}@${String(level)}`, word].find((key) => key in byHand);
      if (handKey) {
        usedHand.add(handKey);
        gloss = byHand[handKey];
      }
      const traditional =
        match?.[0] ?? (word.endsWith('儿') ? `${entry.traditional}兒` : entry.traditional);
      words.push({
        word,
        ...(traditional !== word ? { traditional } : {}),
        pinyin: match?.[2] ?? entry.pinyin,
        gloss,
        frequency: entry.frequency,
      });
    }
    words.sort((a, b) => b.frequency - a.frequency || a.pinyin.localeCompare(b.pinyin));
    const count = Math.max(1, Math.round(words.length / SET_SIZE));
    const levelUnits = course.filter((unit) => unit.level === `hsk${String(level)}`);
    for (let index = 0; index < count; index++) {
      const start = Math.round((index * words.length) / count);
      const end = Math.round(((index + 1) * words.length) / count);
      const unit =
        levelUnits.length > 0
          ? levelUnits[
              Math.min(levelUnits.length - 1, Math.floor((index * levelUnits.length) / count))
            ]
          : null;
      sets.push({
        id: `hsk${String(level)}-w${String(index + 1).padStart(2, '0')}`,
        level,
        unit: unit?.id ?? null,
        words: words.slice(start, end).map(({ frequency: _frequency, ...rest }) => rest),
      });
    }
  }
  const unused = Object.keys(byHand).filter((key) => !usedHand.has(key));
  if (unused.length > 0) {
    throw new Error(`Hand glosses for words not in any set: ${unused.join(' ')}`);
  }
  if (missing.length > 0) {
    throw new Error(`No dictionary entry or gloss for: ${missing.join(' ')}`);
  }
  const out = {
    source:
      'HSK 3.0 levels 1–3 (ivankra/hsk30, MIT) not taught in the units, with CC-CEDICT glosses. Made by scripts/build-word-sets.mjs.',
    sets,
  };
  await writeFile(OUT, `${JSON.stringify(out, null, 1)}\n`);
  const total = sets.reduce((sum, set) => sum + set.words.length, 0);
  console.log(
    `${String(sets.length)} word sets, ${String(total)} words → content/course/word-sets.json`,
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await main();
}
