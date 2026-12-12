import { z } from 'zod';
import order from '../../../content/course/order.json';
import wordSets from '../../../content/course/word-sets.json';
import {
  courseSchema,
  wordSetSchema,
  type Course,
  type Story,
  type LevelTest,
} from '../../content/course';
import { indexWords, type WordRef } from '../../engines/lesson/course';
import { withWordSets } from '../../engines/lesson/wordSets';

/**
 * The course, bundled with the learning pages so that it works offline from
 * the first visit: the units in the order content/course/order.json gives,
 * each followed by its word sets, the stories (stories*.json) and the level
 * tests (tests*.json). Checked once when this module loads.
 */

const files = import.meta.glob<unknown>(
  ['../../../content/course/*.json', '!**/order.json', '!**/word-set*.json'],
  { eager: true, import: 'default' },
);

const named = (pattern: RegExp): unknown[] =>
  Object.entries(files)
    .filter(([path]) => pattern.test(path))
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, file]) => file);

/** Units listed in order.json that have no file yet are left out; a test checks that none are. */
export const MISSING_UNITS: readonly string[] = order.units.filter(
  (id) => !(`../../../content/course/${id}.json` in files),
);

const base = courseSchema.parse({
  gloss: 'en',
  units: order.units.flatMap((id) => files[`../../../content/course/${id}.json`] ?? []),
  stories: named(/\/stories(-[\w-]+)?\.json$/).flatMap(
    (file) => (file as { stories: Story[] }).stories,
  ),
  tests: named(/\/tests(-[\w-]+)?\.json$/).flatMap(
    (file) => (file as { tests: LevelTest[] }).tests,
  ),
});

export const WORD_SETS = z.array(wordSetSchema).parse(wordSets.sets);

export const COURSE: Course = { ...base, units: withWordSets(base.units, WORD_SETS) };

export const WORDS: ReadonlyMap<string, WordRef> = indexWords(COURSE);
