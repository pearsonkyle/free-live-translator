import { useId, useState, type CSSProperties, type JSX } from 'react';
import { Link } from 'react-router';
import type { LevelTest, Unit } from '../../content/course';
import type { ProgressRow } from '../../data/db';
import { progressId, unitProgress } from '../../engines/lesson/course';
import { useLearnMessages } from './messages';
import { useTalkMessages } from '../talk/messages';
import { SCENARIOS, talkProgressId } from '../talk/scenarios';
import { SCENE_CLIPS } from '../clips/clipData';
import { useClipMessages } from '../clips/messages';
import { clipProgressId } from '../clips/player';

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

function UnitHeadContent({ unit, done }: { unit: Unit; done: ReadonlySet<string> }): JSX.Element {
  const t = useLearnMessages().page;
  return (
    <>
      <span className="mono-label">
        {unit.label} · {t.levels[unit.level] ?? unit.level}
      </span>
      <h3 className="unit-title">
        {unit.title}{' '}
        <span className="hz" lang={unit.lessons[0]?.lang ?? 'zh-Hans'}>
          {unit.zh}
        </span>
      </h3>
      <p className="muted small unit-summary">{unit.summary}</p>
      <UnitMeter unit={unit} done={done} />
    </>
  );
}

function UnitHead({ unit, done }: { unit: Unit; done: ReadonlySet<string> }): JSX.Element {
  return (
    <div className="unit-head">
      <UnitHeadContent unit={unit} done={done} />
    </div>
  );
}

function statusOf(row: ProgressRow | undefined): 'done' | 'tried' | 'new' {
  if (row?.status === 'done') {
    return 'done';
  }
  return row ? 'tried' : 'new';
}

/** Talk scenarios that go with a unit. */
function TalkLinks({
  unitId,
  rows,
}: {
  unitId: string;
  rows: ReadonlyMap<string, ProgressRow>;
}): JSX.Element | null {
  const t = useTalkMessages().talk;
  const scenarios = SCENARIOS.filter((scenario) => scenario.unit === unitId);
  if (scenarios.length === 0) {
    return null;
  }
  return (
    <>
      {scenarios.map((scenario) => {
        const done = rows.get(talkProgressId(scenario.id))?.status === 'done';
        return (
          <Link key={scenario.id} className="test-link talk-link" to={`/talk/${scenario.id}`}>
            <span className="test-badge" aria-hidden="true">
              {done ? '✓' : '💬'}
            </span>
            <span className="stack tight">
              <span className="field-label">
                {t.unitLink}: <span lang={scenario.lang}>{scenario.title.zh}</span>
              </span>
              <span className="muted small">{done ? t.done : scenario.title.en}</span>
            </span>
          </Link>
        );
      })}
    </>
  );
}

/** Scene clips that go with a unit. */
function ClipLinks({
  unitId,
  rows,
}: {
  unitId: string;
  rows: ReadonlyMap<string, ProgressRow>;
}): JSX.Element | null {
  const t = useClipMessages().list;
  const clips = SCENE_CLIPS.filter((clip) => clip.unit === unitId);
  if (clips.length === 0) {
    return null;
  }
  return (
    <>
      {clips.map((clip) => {
        const done = rows.get(clipProgressId(clip.id))?.status === 'done';
        return (
          <Link key={clip.id} className="test-link clip-link" to={`/clips/${clip.id}`}>
            <span className="test-badge" aria-hidden="true">
              {done ? '✓' : '▶'}
            </span>
            <span className="stack tight">
              <span className="field-label">
                {t.unitLink}: <span lang={clip.lang}>{clip.zh}</span>
              </span>
              <span className="muted small">{done ? t.done : clip.title}</span>
            </span>
          </Link>
        );
      })}
    </>
  );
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

/** One unit on the path: its head, and its lessons when unfolded. */
function PathUnit({
  unit,
  rows,
  done,
  next,
  testsAfter,
  folded,
}: Omit<CourseMapProps, 'units'> & { unit: Unit; folded: boolean }): JSX.Element {
  const t = useLearnMessages().page;
  const bodyId = useId();
  // Follows the course (the unit with the next lesson is open) until the learner toggles it.
  const [toggled, setToggled] = useState<boolean | null>(null);
  const open = toggled ?? !folded;
  const progress = unitProgress(unit, done);
  const finished = progress.total > 0 && progress.done === progress.total;
  return (
    <li className={`path-unit${open ? '' : ' folded'}${finished ? ' finished' : ''}`}>
      <div className="unit-head">
        <UnitHeadContent unit={unit} done={done} />
        <button
          type="button"
          className="unit-toggle"
          aria-expanded={open}
          aria-controls={bodyId}
          aria-label={`${open ? t.hideLessons : t.showLessons}: ${unit.title}`}
          onClick={() => {
            setToggled(!open);
          }}
        >
          <span aria-hidden="true">{open ? '−' : '+'}</span>
          <span className="unit-toggle-text">{open ? t.hideLessons : t.showLessons}</span>
        </button>
      </div>
      <div className="path-unit-body" id={bodyId} hidden={!open}>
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
        <ClipLinks unitId={unit.id} rows={rows} />
        <TalkLinks unitId={unit.id} rows={rows} />
        {testsAfter(unit.id).map((test) => (
          <TestLink key={test.id} test={test} row={rows.get(progressId.test(test.id))} />
        ))}
      </div>
    </li>
  );
}

/**
 * Playful: units as stops along a winding path. Every lesson can be opened;
 * the next one is marked, nothing is locked. Only the unit with the next
 * lesson starts unfolded, so the page stays short as the course grows.
 */
export function PathMap({ units, rows, done, next, testsAfter }: CourseMapProps): JSX.Element {
  return (
    <ol className="path-map">
      {units.map((unit) => (
        <PathUnit
          key={unit.id}
          unit={unit}
          rows={rows}
          done={done}
          next={next}
          testsAfter={testsAfter}
          folded={!unit.lessons.some((lesson) => lesson.id === next)}
        />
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
          <ClipLinks unitId={unit.id} rows={rows} />
          <TalkLinks unitId={unit.id} rows={rows} />
          {testsAfter(unit.id).map((test) => (
            <TestLink key={test.id} test={test} row={rows.get(progressId.test(test.id))} />
          ))}
        </section>
      ))}
    </div>
  );
}
