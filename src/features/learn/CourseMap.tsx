import type { CSSProperties, JSX } from 'react';
import { Link } from 'react-router';
import type { LevelTest, Unit } from '../../content/course';
import type { ProgressRow } from '../../data/db';
import { progressId, unitProgress } from '../../engines/lesson/course';
import { useLearnMessages } from './messages';

export interface CourseMapProps {
  units: readonly Unit[];
  rows: ReadonlyMap<string, ProgressRow>;
  done: ReadonlySet<string>;
  /** The lesson to do next, highlighted. */
  next: string | null;
  testsAfter: (unitId: string) => readonly LevelTest[];
}

function UnitMeter({ unit, done }: { unit: Unit; done: ReadonlySet<string> }): JSX.Element {
  const t = useLearnMessages().page;
  const progress = unitProgress(unit, done);
  const share = progress.total === 0 ? 0 : progress.done / progress.total;
  const text = t.unitLessons(progress.done, progress.total);
  return (
    <span className="unit-meter">
      <span
        className="meter"
        role="meter"
        aria-label={unit.title}
        aria-valuemin={0}
        aria-valuemax={progress.total}
        aria-valuenow={progress.done}
        aria-valuetext={text}
      >
        <span style={{ width: `${String(share * 100)}%` }} />
      </span>
      <span className="muted small">{text}</span>
    </span>
  );
}

function UnitHead({ unit, done }: { unit: Unit; done: ReadonlySet<string> }): JSX.Element {
  const t = useLearnMessages().page;
  return (
    <div className="unit-head">
      <span className="mono-label">
        {unit.label} · {t.levels[unit.level] ?? unit.level}
      </span>
      <h3 className="unit-title">
        {unit.title}{' '}
        <span className="hz" lang={unit.lessons[0]?.lang ?? 'zh-Hans'}>
          {unit.zh}
        </span>
      </h3>
      <p className="muted small">{unit.summary}</p>
      <UnitMeter unit={unit} done={done} />
    </div>
  );
}

function statusOf(row: ProgressRow | undefined): 'done' | 'tried' | 'new' {
  if (row?.status === 'done') {
    return 'done';
  }
  return row ? 'tried' : 'new';
}

function TestLink({ test, row }: { test: LevelTest; row: ProgressRow | undefined }): JSX.Element {
  const t = useLearnMessages().page;
  return (
    <Link className="test-link" to={`/learn/test/${test.id}`}>
      <span className="test-badge" aria-hidden="true">
        ✓
      </span>
      <span className="stack tight">
        <span className="field-label">{test.title}</span>
        <span className="muted small">{row ? t.best(row.best ?? 0) : t.readinessDetail}</span>
      </span>
    </Link>
  );
}

/**
 * Playful: units as stops along a winding path. Every lesson can be opened;
 * the next one is marked, nothing is locked.
 */
export function PathMap({ units, rows, done, next, testsAfter }: CourseMapProps): JSX.Element {
  const t = useLearnMessages().page;
  return (
    <ol className="path-map">
      {units.map((unit) => (
        <li key={unit.id} className="path-unit">
          <UnitHead unit={unit} done={done} />
          <ol className="path-lessons">
            {unit.lessons.map((lesson, index) => {
              const row = rows.get(progressId.lesson(lesson.id));
              const status = statusOf(row);
              const isNext = lesson.id === next;
              // Lessons zig-zag across the column: 0, 1, 2, 1, 0, -1, -2, -1 …
              const wave = [0, 1, 2, 1, 0, -1, -2, -1][index % 8] ?? 0;
              return (
                <li key={lesson.id} style={{ '--x': String(wave) } as CSSProperties}>
                  <Link
                    className={`path-node ${status}${isNext ? ' next' : ''}`}
                    to={`/learn/${lesson.id}`}
                    aria-current={isNext ? 'step' : undefined}
                  >
                    <span className="path-dot" aria-hidden="true">
                      {status === 'done' ? '✓' : String(index + 1)}
                    </span>
                    <span className="path-text">
                      <span className="path-title">{lesson.title}</span>
                      <span className="muted small">
                        {isNext
                          ? t.continueTitle
                          : status === 'done'
                            ? t.best(row?.best ?? 0)
                            : t.lessonNumber(index + 1)}
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
          {testsAfter(unit.id).map((test) => (
            <TestLink key={test.id} test={test} row={rows.get(progressId.test(test.id))} />
          ))}
        </li>
      ))}
    </ol>
  );
}

/** Classic: a textbook's table of contents with a status column. */
export function Contents({ units, rows, done, next, testsAfter }: CourseMapProps): JSX.Element {
  const t = useLearnMessages().page;
  return (
    <div className="contents">
      {units.map((unit) => (
        <section key={unit.id} className="panel stack contents-unit" aria-label={unit.title}>
          <UnitHead unit={unit} done={done} />
          <ol className="contents-list">
            {unit.lessons.map((lesson, index) => {
              const row = rows.get(progressId.lesson(lesson.id));
              const status = statusOf(row);
              return (
                <li key={lesson.id}>
                  <Link
                    className="contents-row"
                    to={`/learn/${lesson.id}`}
                    aria-current={lesson.id === next ? 'step' : undefined}
                  >
                    <span className="contents-number">
                      {unit.label}.{index + 1}
                    </span>
                    <span className="contents-title">{lesson.title}</span>
                    <span className={`contents-status ${status}`}>
                      {status === 'done'
                        ? t.best(row?.best ?? 0)
                        : lesson.id === next
                          ? t.continueTitle
                          : status === 'tried'
                            ? t.best(row?.best ?? 0)
                            : t.notStarted}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
          {testsAfter(unit.id).map((test) => (
            <TestLink key={test.id} test={test} row={rows.get(progressId.test(test.id))} />
          ))}
        </section>
      ))}
    </div>
  );
}
