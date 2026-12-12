import { useMemo, useRef, useState, type JSX } from 'react';
import { Link, useParams } from 'react-router';
import { useSettings } from '../../app/settings';
import type { LevelTest } from '../../content/course';
import { db } from '../../data/db';
import { outcomeTally } from '../../data/activity';
import { activitySeconds, finishActivity } from '../../data/lessons';
import { PageHeader } from '../../design/controls';
import { findTest, progressId, wordPool } from '../../engines/lesson/course';
import type { Outcome } from '../../engines/lesson/run';
import { testItems, testResult, type TestResult } from '../../engines/lesson/test';
import { XP } from '../../engines/progress/streak';
import { clock } from '../../lib/clock';
import { useActivity } from '../activity/useActivity';
import { useVoice } from '../words/voiceContext';
import { COURSE } from './courseData';
import { useLearnMessages } from './messages';
import { Practice } from './Practice';
import { useLessonText } from './useLearn';
import '../../design/learn.css';

type Stage =
  { kind: 'intro' } | { kind: 'running'; round: number } | { kind: 'done'; result: TestResult };

function TestRun({ test }: { test: LevelTest }): JSX.Element {
  const messages = useLearnMessages();
  const t = messages.test;
  const lesson = useLessonText(test.lang);
  const voice = useVoice();
  const goal = useSettings((settings) => settings.dailyGoal);
  const canListen = voice.canSpeak(lesson.voice);
  const [stage, setStage] = useState<Stage>({ kind: 'intro' });
  const startedAt = useRef(clock.now());
  const activity = useActivity('test', test.id);
  const { exercises, sectionOf } = useMemo(() => testItems(test, canListen), [test, canListen]);
  const pool = useMemo(() => wordPool(COURSE, test.lang, [], null), [test.lang]);
  const hasListening = test.sections.some((section) => section.id === 'listening');
  const percent = Math.round(test.pass * 100);

  const finish = (first: readonly (Outcome | null)[]): void => {
    const result = testResult(test, sectionOf, first);
    const now = clock.now();
    setStage({ kind: 'done', result });
    activity.finish(outcomeTally(first));
    void finishActivity(db(), {
      id: progressId.test(test.id),
      kind: 'test',
      score: result.score,
      xp: XP.test,
      seconds: activitySeconds(startedAt.current, now),
      words: [],
      deck: 'lessons',
      source: `test:${test.id}`,
      countsAsLesson: false,
      goal,
      now,
    }).catch(() => undefined);
  };

  const begin = (): void => {
    startedAt.current = clock.now();
    setStage((now) => ({ kind: 'running', round: now.kind === 'running' ? now.round + 1 : 0 }));
  };

  return (
    <main className="page narrow test-page">
      <PageHeader title={test.title} lead={t.lead}>
        <Link className="btn ghost small-btn" to="/learn">
          {messages.lesson.backToLearn}
        </Link>
      </PageHeader>
      {hasListening && !canListen && <p className="muted small">{t.noListening}</p>}

      {stage.kind === 'intro' && (
        <section className="panel stack">
          <ul className="steps">
            {test.sections
              .filter((section) => section.id !== 'listening' || canListen)
              .map((section) => (
                <li key={section.id}>
                  {t.sections[section.id]} · {section.items.length}
                </li>
              ))}
          </ul>
          <p className="muted">{t.passLine(percent)}</p>
          <button type="button" className="btn primary block" onClick={begin}>
            {t.begin}
          </button>
        </section>
      )}

      {stage.kind === 'running' && (
        <Practice
          key={stage.round}
          exercises={exercises}
          lesson={lesson}
          pool={pool}
          seed={`${test.id}:${String(stage.round)}`}
          retryMissed={false}
          onFinish={finish}
        />
      )}

      {stage.kind === 'done' && (
        <section className="panel stack recap" aria-labelledby="test-verdict">
          <h2 className="display" id="test-verdict" tabIndex={-1}>
            {stage.result.passed ? t.readyTitle : t.notYetTitle}
          </h2>
          <p>{stage.result.passed ? t.readyDetail : t.notYetDetail}</p>
          <ul className="test-parts">
            {stage.result.sections.map((section) => (
              <li key={section.id}>
                <span className="field-label">{t.sections[section.id]}</span>
                <span
                  className="meter"
                  role="meter"
                  aria-label={t.sections[section.id]}
                  aria-valuemin={0}
                  aria-valuemax={section.total}
                  aria-valuenow={section.right}
                  aria-valuetext={t.part(section.right, section.total)}
                >
                  <span style={{ width: `${String((100 * section.right) / section.total)}%` }} />
                </span>
                <span className="muted small">{t.part(section.right, section.total)}</span>
              </li>
            ))}
          </ul>
          <p className="muted small">
            {messages.lesson.score(stage.result.score)} · {t.passLine(percent)}
          </p>
          <div className="row wrap">
            <button type="button" className="btn" onClick={begin}>
              {t.retake}
            </button>
            <Link className="btn primary" to="/learn">
              {messages.lesson.backToLearn}
            </Link>
          </div>
        </section>
      )}
    </main>
  );
}

export default function TestPage(): JSX.Element {
  const messages = useLearnMessages();
  const { id = '' } = useParams();
  const test = findTest(COURSE, id);
  if (!test) {
    return (
      <main className="page narrow">
        <PageHeader title={messages.test.notFound} />
        <Link className="btn" to="/learn">
          {messages.lesson.backToLearn}
        </Link>
      </main>
    );
  }
  return <TestRun key={test.id} test={test} />;
}
