import f1 from '../../../content/course/f1.json';
import f2 from '../../../content/course/f2.json';
import f3 from '../../../content/course/f3.json';
import f4 from '../../../content/course/f4.json';
import f5 from '../../../content/course/f5.json';
import u1 from '../../../content/course/hsk1-u1.json';
import u2 from '../../../content/course/hsk1-u2.json';
import u3 from '../../../content/course/hsk1-u3.json';
import u4 from '../../../content/course/hsk1-u4.json';
import stories from '../../../content/course/stories.json';
import tests from '../../../content/course/tests.json';
import y1 from '../../../content/course/yue-u1.json';
import { courseSchema, type Course } from '../../content/course';
import { indexWords, type WordRef } from '../../engines/lesson/course';

/**
 * The course, bundled with the learning pages so that it works offline from
 * the first visit. Checked once when this module loads.
 */
export const COURSE: Course = courseSchema.parse({
  gloss: 'en',
  units: [f1, f2, f3, f4, f5, u1, u2, u3, u4, y1],
  stories: stories.stories,
  tests: tests.tests,
});

export const WORDS: ReadonlyMap<string, WordRef> = indexWords(COURSE);
