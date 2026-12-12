// Reading the course from content/: the units in the order content/course/order.json
// gives, the stories from stories*.json and the level tests from tests*.json. Used by
// scripts/check-course.mjs and scripts/build-word-sets.mjs; the app reads the same files
// (src/features/learn/courseData.ts).
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const courseDir = join(root, 'content', 'course');
export const contentDir = join(root, 'public', 'content');

const HAN = /\p{Script=Han}/u;

/** Unit ids in course order. */
export async function courseOrder() {
  return JSON.parse(await readFile(join(courseDir, 'order.json'), 'utf8')).units;
}

async function readJson(file, problems) {
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch (error) {
    problems.push(`${file.slice(root.length + 1)}: ${error.message}`);
    return null;
  }
}

/**
 * The course as written. Units listed in order.json but not written yet are
 * returned in `missing`; files that do not parse are reported in `problems`.
 */
export async function loadCourse() {
  const problems = [];
  const missing = [];
  const units = [];
  for (const id of await courseOrder()) {
    const file = join(courseDir, `${id}.json`);
    if (!existsSync(file)) {
      missing.push(id);
      continue;
    }
    const unit = await readJson(file, problems);
    if (unit) {
      units.push(unit);
    }
  }
  const stories = [];
  const tests = [];
  for (const name of (await readdir(courseDir)).sort()) {
    if (/^stories(-[\w-]+)?\.json$/.test(name)) {
      stories.push(...((await readJson(join(courseDir, name), problems))?.stories ?? []));
    } else if (/^tests(-[\w-]+)?\.json$/.test(name)) {
      tests.push(...((await readJson(join(courseDir, name), problems))?.tests ?? []));
    }
  }
  return { units, missing, stories, tests, problems };
}

/** The Talk scenarios in content/talk/. */
export async function loadTalk() {
  const dir = join(root, 'content', 'talk');
  const scenarios = [];
  for (const name of (await readdir(dir)).sort()) {
    if (name.endsWith('.json')) {
      scenarios.push(JSON.parse(await readFile(join(dir, name), 'utf8')));
    }
  }
  return scenarios;
}

/**
 * The words in a sentence the learner has not met, as few as possible: known
 * words cost nothing, and any other dictionary word or single character costs
 * one. 一个人 with 一, 个 and 人 known is all known, though CC-CEDICT also has
 * 一个人 as one word.
 */
export function newWords(sentence, isKnown, isWord, longest = 8) {
  const out = [];
  for (const run of sentence.split(/[^\p{Script=Han}]+/u)) {
    const chars = [...run].filter((char) => HAN.test(char));
    const best = [{ cost: 0, pieces: 0, from: -1, known: true }];
    for (let start = 0; start < chars.length; start++) {
      const here = best[start];
      if (!here) {
        continue;
      }
      for (let end = start + 1; end <= Math.min(chars.length, start + longest); end++) {
        const piece = chars.slice(start, end).join('');
        const known = isKnown(piece);
        if (!known && end - start > 1 && !isWord(piece)) {
          continue;
        }
        const cost = here.cost + (known ? 0 : 1);
        const pieces = here.pieces + 1;
        const there = best[end];
        if (!there || cost < there.cost || (cost === there.cost && pieces < there.pieces)) {
          best[end] = { cost, pieces, from: start, known };
        }
      }
    }
    const found = [];
    for (let end = chars.length; end > 0;) {
      const step = best[end];
      if (!step.known) {
        found.push(chars.slice(step.from, end).join(''));
      }
      end = step.from;
    }
    out.push(...found.reverse());
  }
  return out;
}
