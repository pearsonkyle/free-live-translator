import { useEffect, useEffectEvent, useMemo, useRef, useState, type JSX } from 'react';
import { Link, useNavigate } from 'react-router';
import { useSettings } from '../../app/settings';
import { db } from '../../data/db';
import { activitySeconds, finishActivity, START_KEY } from '../../data/lessons';
import { PageHeader } from '../../design/controls';
import type { Dictionary } from '../../engines/dictionary/dictionary';
import { progressId, type LearnTrack } from '../../engines/lesson/course';
import {
  answerPlacement,
  currentQuestion,
  placementLevel,
  placementQuestions,
  placementStart,
  plainGloss,
  startPlacement,
  type PlacementState,
  type PlacementWord,
} from '../../engines/lesson/placement';
import { clock } from '../../lib/clock';
import { hskWords, SURVIVAL } from '../review/decks';
import { useDictionary, valueOf } from '../words/useContent';
import { useLearnMessages } from './messages';
import { learnTrack, useLessonText } from './useLearn';
import '../../design/learn.css';

const FIRST_BAND = 80;

function mandarinBands(
  dictionary: Dictionary,
  display: (text: string) => string,
): PlacementWord[][] {
  const words = (level: number): PlacementWord[] =>
    hskWords(dictionary, level).flatMap((key) => {
      const gloss = plainGloss(dictionary.first(key)?.definitions ?? []);
      return gloss ? [{ key, written: display(key), gloss }] : [];
    });
  const hsk1 = words(1);
  return [hsk1.slice(0, FIRST_BAND), hsk1.slice(FIRST_BAND), words(2)];
}

function cantoneseBands(): PlacementWord[][] {
  return [
    SURVIVAL.map((word) => ({
      key: word.key,
      written: word.traditional,
      gloss: word.gloss.split('; ')[0] ?? word.gloss,
    })),
  ];
}

type Stage =
  | { kind: 'intro' }
  | { kind: 'asking'; state: PlacementState }
  | { kind: 'done'; state: PlacementState };

function PlacementRun({ track }: { track: LearnTrack }): JSX.Element {
  const messages = useLearnMessages();
  const t = messages.placement;
  const navigate = useNavigate();
  const goal = useSettings((settings) => settings.dailyGoal);
  const cantonese = track === 'cantonese';
  const lesson = useLessonText(cantonese ? 'zh-HK' : 'zh-Hans');
  const dictionary = valueOf(useDictionary());
  const [seed] = useState(() => String(clock.now()));
  const [stage, setStage] = useState<Stage>({ kind: 'intro' });
  const startedAt = useRef(0);
  const heading = useRef<HTMLHeadingElement>(null);

  const questions = useMemo(() => {
    const bands = cantonese
      ? cantoneseBands()
      : dictionary
        ? mandarinBands(dictionary, lesson.display)
        : null;
    return bands ? placementQuestions(bands, seed) : null;
  }, [cantonese, dictionary, lesson.display, seed]);

  const asking = stage.kind === 'asking' ? stage.state : null;
  const question = asking && questions ? currentQuestion(asking, questions) : null;

  useEffect(() => {
    heading.current?.focus();
  }, [asking?.asked, stage.kind]);

  const save = (state: PlacementState): void => {
    const level = placementLevel(state.passed);
    const now = clock.now();
    const lang = cantonese ? 'zh-HK' : 'zh-Hans';
    void (async () => {
      await finishActivity(db(), {
        id: progressId.test('placement'),
        kind: 'test',
        score: state.asked === 0 ? 0 : Math.round((100 * state.known.length) / state.asked),
        xp: 0,
        seconds: activitySeconds(startedAt.current, now),
        words: state.known.map((key) => ({ key, lang, rating: 4 })),
        deck: 'placement',
        source: 'placement',
        countsAsLesson: false,
        goal,
        now,
      });
      await db().meta.put({ key: START_KEY, value: placementStart(level, track), updatedAt: now });
    })().catch(() => undefined);
  };

  const pick = (answer: string | null): void => {
    if (!asking || !questions) {
      return;
    }
    const next = answerPlacement(asking, questions, answer);
    if (next.done) {
      save(next);
      setStage({ kind: 'done', state: next });
    } else {
      setStage({ kind: 'asking', state: next });
    }
  };

  // Number keys pick an answer; the one after the last is "I don't know".
  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (!question || event.altKey || event.ctrlKey || event.metaKey) {
      return;
    }
    const n = Number(event.key);
    if (Number.isInteger(n) && n >= 1 && n <= question.options.length + 1) {
      event.preventDefault();
      pick(question.options[n - 1] ?? null);
    }
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent): void => {
      onKey(event);
    };
    window.addEventListener('keydown', listener);
    return () => {
      window.removeEventListener('keydown', listener);
    };
  }, []);

  if (stage.kind === 'done') {
    const level = placementLevel(stage.state.passed);
    const result = t.results[level];
    return (
      <main className="page narrow placement-page">
        <PageHeader title={t.title} />
        <section className="panel stack recap" aria-labelledby="placement-result">
          <h2 className="display" id="placement-result" tabIndex={-1} ref={heading}>
            {result.title}
          </h2>
          <p>{result.detail}</p>
          {stage.state.known.length > 0 && (
            <p className="muted">{t.known(stage.state.known.length)}</p>
          )}
          <div className="row wrap">
            <button
              type="button"
              className="btn primary"
              onClick={() => {
                void navigate('/learn');
              }}
            >
              {t.startHere}
            </button>
            {level === 'most' && !cantonese && (
              <Link className="btn" to="/learn/test/hsk1">
                {messages.page.testTitle}
              </Link>
            )}
          </div>
        </section>
      </main>
    );
  }

  if (asking && question) {
    return (
      <main className="page narrow placement-page">
        <PageHeader title={t.title}>
          <Link className="btn ghost small-btn" to="/learn">
            {messages.lesson.backToLearn}
          </Link>
        </PageHeader>
        <section className="panel stack exercise" aria-labelledby="placement-word">
          <span className="mono-label">{t.question(asking.asked + 1)}</span>
          <h2
            className="prompt-word hz"
            id="placement-word"
            lang={lesson.markup}
            tabIndex={-1}
            ref={heading}
          >
            {question.word.written}
          </h2>
          <ul className="answers">
            {question.options.map((option, i) => (
              <li key={option}>
                <button
                  type="button"
                  className="answer"
                  onClick={() => {
                    pick(option);
                  }}
                >
                  <kbd aria-hidden="true">{i + 1}</kbd>
                  <span>{option}</span>
                </button>
              </li>
            ))}
            <li>
              <button
                type="button"
                className="answer dont-know"
                onClick={() => {
                  pick(null);
                }}
              >
                <kbd aria-hidden="true">{question.options.length + 1}</kbd>
                <span>{t.dontKnow}</span>
              </button>
            </li>
          </ul>
        </section>
      </main>
    );
  }

  return (
    <main className="page narrow placement-page">
      <PageHeader title={t.title} lead={t.lead} />
      {questions ? (
        <button
          type="button"
          className="btn primary big block"
          onClick={() => {
            startedAt.current = clock.now();
            const state = startPlacement(questions);
            if (state.done) {
              save(state);
              setStage({ kind: 'done', state });
            } else {
              setStage({ kind: 'asking', state });
            }
          }}
        >
          {t.begin}
        </button>
      ) : (
        <p className="muted">{t.noWords}</p>
      )}
      <p>
        <Link className="btn ghost" to="/learn">
          {messages.lesson.backToLearn}
        </Link>
      </p>
    </main>
  );
}

export default function PlacementPage(): JSX.Element {
  const track = learnTrack(useSettings((settings) => settings.track));
  return <PlacementRun key={track} track={track} />;
}
