import { describe, expect, it } from 'vitest';
import { lessonSchema, type CourseWord, type Unit, type WordSet } from '../../src/content/course';
import { exerciseWords } from '../../src/engines/lesson/course';
import { setExercises, setLesson, withWordSets } from '../../src/engines/lesson/wordSets';

const word = (w: string, pinyin: string, gloss: string): CourseWord => ({ word: w, pinyin, gloss });

const TEN: CourseWord[] = [
  word('了', 'le5', '(marks a change)'),
  word('也', 'ye3', 'also'),
  word('就', 'jiu4', 'then'),
  word('上', 'shang4', 'up; on'),
  word('年', 'nian2', 'year'),
  word('说', 'shuo1', 'to say'),
  word('时候', 'shi2 hou5', 'time; moment'),
  word('知道', 'zhi1 dao4', 'to know'),
  word('岁', 'sui4', 'year'),
  word('觉得', 'jue2 de5', 'to feel; to think'),
];

const set = (id: string, unit: string, words = TEN): WordSet => ({ id, level: 1, unit, words });

describe('word set lessons', () => {
  it('practises every word, by meaning or by characters, and ends with reading, typing and speaking', () => {
    const exercises = setExercises(TEN);
    const practised = new Set(exercises.flatMap(exerciseWords));
    for (const each of TEN) {
      expect(practised.has(each.word), each.word).toBe(true);
    }
    const recognised = exercises.filter((e) => e.type === 'meaning' || e.type === 'hanzi');
    expect(recognised.map((e) => ('word' in e ? e.word : ''))).toEqual(TEN.map((w) => w.word));
    expect(exercises.filter((e) => e.type === 'match')).toHaveLength(2);
    expect(exercises.filter((e) => e.type === 'listen')).toHaveLength(2);
    expect(exercises.slice(-3).map((e) => e.type)).toEqual(['reading', 'type', 'speak']);
  });

  it('never puts two words with the same meaning in one match', () => {
    for (const exercise of setExercises(TEN)) {
      if (exercise.type === 'match') {
        const glosses = exercise.words.map((w) => TEN.find((each) => each.word === w)?.gloss);
        expect(new Set(glosses).size).toBe(glosses.length);
      }
    }
  });

  it('makes a valid lesson from a small set too', () => {
    const lesson = setLesson(set('hsk1-u1-w3', 'hsk1-u1', TEN.slice(0, 3)), 3);
    expect(lessonSchema.parse(lesson)).toEqual(lesson);
    expect(lesson.title).toBe('HSK 1 words 3');
    expect(lesson.why).toContain('HSK 1');
  });

  it('adds the sets after the unit’s own lessons, numbered through the level, and leaves out sets of other units', () => {
    const unit = {
      id: 'u1',
      label: 'U1',
      title: 'Hello',
      zh: '你好',
      level: 'hsk1',
      tracks: ['mandarin'],
      summary: 'Greetings.',
      lessons: [setLesson(set('own', 'u1'), 1)],
    } satisfies Unit;
    const [withSets] = withWordSets(
      [unit],
      [set('u1-w1', 'u1'), set('u9-w1', 'u9'), set('u1-w2', 'u1')],
    );
    expect(withSets?.lessons.map((lesson) => lesson.id)).toEqual(['own', 'u1-w1', 'u1-w2']);
    expect(withSets?.lessons[2]?.title).toBe('HSK 1 words 2');
  });
});
