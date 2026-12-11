import { useMemo, useState, type JSX, type ReactNode } from 'react';
import type { CourseWord, Exercise } from '../../content/course';
import { buildQuestion } from '../../engines/lesson/questions';
import {
  advance,
  answer,
  current,
  finished,
  progress,
  startRun,
  type Outcome,
  type Run,
} from '../../engines/lesson/run';
import { useShapes, valueOf } from '../words/useContent';
import { WORDS } from './courseData';
import { ExerciseView } from './ExerciseView';
import { useLearnMessages } from './messages';
import type { LessonText } from './useLearn';

/**
 * Exercises one at a time, with a progress bar. Missed ones come back once at
 * the end (unless `retryMissed` is off, as in tests); `onFinish` gets the
 * first outcome of each.
 */
export function Practice({
  exercises,
  lesson,
  pool,
  seed,
  retryMissed = true,
  onFinish,
  footer,
}: {
  exercises: readonly Exercise[];
  lesson: LessonText;
  pool: readonly CourseWord[];
  seed: string;
  retryMissed?: boolean;
  onFinish: (first: readonly (Outcome | null)[]) => void;
  footer?: ReactNode;
}): JSX.Element | null {
  const t = useLearnMessages().lesson;
  const [run, setRun] = useState<Run>(() => startRun(exercises.length));
  // Look-alikes make better wrong answers; they are taken up only until the
  // first answer, so the choices never change under the learner's eyes.
  const loadedShapes = valueOf(useShapes());
  const [shapeIndex, setShapeIndex] = useState(loadedShapes);
  if (loadedShapes !== shapeIndex && run.at === 0 && run.first.every((first) => first === null)) {
    setShapeIndex(loadedShapes);
  }
  const questions = useMemo(() => {
    const shapes = shapeIndex
      ? (char: string) => shapeIndex.lookAlikes(char).map((near) => near.char)
      : undefined;
    return exercises.map((exercise, i) =>
      buildQuestion(exercise, {
        index: WORDS,
        lang: lesson.lang,
        pool,
        seed: `${seed}#${String(i)}`,
        shapes,
      }),
    );
  }, [exercises, lesson.lang, pool, seed, shapeIndex]);
  const index = current(run);
  const exercise = index === null ? undefined : exercises[index];
  const question = index === null ? undefined : questions[index];
  if (index === null || !exercise || !question) {
    return null;
  }
  const shown = Math.min(run.at + 1, run.order.length);
  return (
    <div className="stack practice">
      <div className="stack tight">
        <div
          className="lesson-progress"
          role="progressbar"
          aria-label={t.progress(shown, run.order.length)}
          aria-valuemin={0}
          aria-valuemax={run.order.length}
          aria-valuenow={run.at}
        >
          <span style={{ width: `${String(Math.round(progress(run) * 100))}%` }} />
        </div>
        <span className="mono-label">{t.progress(shown, run.order.length)}</span>
      </div>
      <ExerciseView
        key={run.at}
        exercise={exercise}
        question={question}
        lesson={lesson}
        words={WORDS}
        retry={run.at >= exercises.length}
        footer={footer}
        onAnswer={(outcome) => {
          setRun((now) => answer(now, outcome, retryMissed));
        }}
        onContinue={() => {
          const next = advance(run);
          setRun(next);
          if (finished(next)) {
            onFinish(next.first);
          }
        }}
      />
    </div>
  );
}
