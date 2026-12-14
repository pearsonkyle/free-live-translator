import { useMemo, useRef, useState, type CSSProperties, type JSX } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useSettings } from '../../app/settings';
import { saveDrill } from '../../data/drills';
import { db } from '../../data/db';
import { activitySeconds } from '../../data/lessons';
import { useActivity } from '../activity/useActivity';
import { PageHeader } from '../../design/controls';
import { XP } from '../../engines/progress/streak';
import { CONFUSABLES } from '../../engines/shapes/confusables';
import { clock } from '../../lib/clock';
import { WORDS } from '../learn/courseData';
import { useLearnMessages } from '../learn/messages';
import { useWordsMessages } from '../words/messages';
import { chineseLang } from '../words/reading';
import { useChars, useShapes, valueOf } from '../words/useContent';
import { useWriteMessages } from '../write/messages';
import { drillQuestions, firstMeaning } from './drill';
import { usePeek } from './usePeek';
import '../../design/learn.css';
import './lookalikes.css';

const DRILL_ID = 'lookalikes';

/** Characters of nearly the same shape side by side: pick the one with the meaning. */
export default function DrillPage(): JSX.Element {
  const write = useWriteMessages();
  const t = write.lookAlikes;
  const words = useWordsMessages();
  const lesson = useLearnMessages().lesson;
  const settings = useSettings();
  const lang = chineseLang(settings);
  const [params] = useSearchParams();
  const focus = params.get('char') ?? undefined;
  const shapesLoaded = useShapes();
  const shapes = valueOf(shapesLoaded);
  const table = valueOf(useChars());
  const [round, setRound] = useState(0);
  const [at, setAt] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [right, setRight] = useState(0);
  // A held character shows its meaning; a right answer after that is not scored.
  const [peeked, setPeeked] = useState(false);
  const [notice, setNotice] = useState('');
  const [visit] = useState(() => String(clock.now()));
  const startedAt = useRef(clock.now());
  const activity = useActivity('drill', 'lookalikes');
  const playful = settings.experience === 'playful';

  const course = useMemo(() => {
    const lessonLang = settings.track === 'cantonese' ? 'zh-HK' : 'zh-Hans';
    const glosses = new Map<string, string>();
    const known = new Set<string>();
    for (const ref of WORDS.values()) {
      if (ref.lang !== lessonLang) {
        continue;
      }
      const chars = Array.from(ref.word.word);
      for (const char of chars) {
        known.add(char);
      }
      if (chars.length === 1) {
        glosses.set(ref.word.word, ref.word.gloss);
      }
    }
    return { glosses, known: [...known] };
  }, [settings.track]);

  const gloss = useMemo(
    () =>
      (char: string): string | null =>
        course.glosses.get(char) ?? firstMeaning(table?.get(char)?.definition ?? ''),
    [course, table],
  );

  const peek = usePeek({
    table,
    lang,
    gloss,
    onPeek: () => {
      setPeeked(true);
    },
  });

  const questions = useMemo(() => {
    if (!shapes || !table) {
      return [];
    }
    return drillQuestions({
      focus,
      groups: CONFUSABLES,
      known: course.known.filter((char) => shapes.has(char)),
      shapes: (char) => shapes.lookAlikes(char).map((near) => near.char),
      gloss,
      seed: `${visit}:${String(round)}`,
    });
  }, [shapes, table, focus, course, gloss, round, visit]);

  const question = questions[at];
  const done = questions.length > 0 && at >= questions.length;

  const choose = (char: string): void => {
    if (!question || picked !== null) {
      return;
    }
    setPicked(char);
    if (char === question.answer && !peeked) {
      setRight((count) => count + 1);
    }
  };

  const next = (): void => {
    const nextAt = at + 1;
    setPicked(null);
    setPeeked(false);
    setAt(nextAt);
    if (nextAt >= questions.length) {
      const now = clock.now();
      const xp = right * XP.exercise;
      activity.finish({ answers: questions.length, mistakes: questions.length - right });
      void saveDrill(db(), {
        id: DRILL_ID,
        score: Math.round((100 * right) / questions.length),
        xp,
        seconds: activitySeconds(startedAt.current, now),
        goal: playful ? settings.dailyGoal : 0,
        now,
      }).then(
        () => {
          setNotice(playful && xp > 0 ? write.saved(xp) : '');
        },
        () => {
          setNotice('');
        },
      );
    }
  };

  const again = (): void => {
    setRound((n) => n + 1);
    setAt(0);
    setPicked(null);
    setPeeked(false);
    setRight(0);
    setNotice('');
    startedAt.current = clock.now();
  };

  const reading = (char: string): string => {
    const info = table?.get(char);
    return (settings.track === 'cantonese' ? info?.jyutping[0] : info?.pinyin[0]) ?? '';
  };

  let body: JSX.Element;
  if (shapesLoaded.status === 'loading' || (shapes && !table)) {
    body = <p className="muted">{words.loading}</p>;
  } else if (!shapes || questions.length === 0) {
    body = <p className="muted">{t.drillEmpty}</p>;
  } else if (done) {
    body = (
      <div className="panel stack" role="status">
        <p className="lead">{t.drillDone(right, questions.length)}</p>
        {notice !== '' && <p className="muted">{notice}</p>}
        <div className="row wrap">
          <button type="button" className="btn" onClick={again}>
            {t.drillAgain}
          </button>
          <Link className="btn ghost" to="/learn">
            {lesson.backToLearn}
          </Link>
        </div>
      </div>
    );
  } else if (question) {
    const meaning = gloss(question.answer) ?? '';
    body = (
      <div className="stack">
        <div className="row tight wrap">
          <span className="mono-label">
            {String(at + 1)} / {String(questions.length)}
          </span>
          {question.curated && <span className="chip">{t.pairs}</span>}
        </div>
        <h2 className="lead">{t.drillPrompt(meaning)}</h2>
        <ul
          className="drill-choices answers"
          key={`${String(round)}:${String(at)}`}
          style={{ '--n': String(question.options.length) } as CSSProperties}
        >
          {question.options.map((char) => {
            const state =
              picked === null
                ? ''
                : char === question.answer
                  ? ' answer-right'
                  : char === picked
                    ? ' answer-wrong'
                    : '';
            return (
              <li key={char}>
                <button
                  type="button"
                  {...peek.hold(char, () => {
                    choose(char);
                  })}
                  className={`answer hz holdable${state}`}
                  lang={lang}
                  aria-pressed={picked === char}
                  disabled={picked !== null}
                >
                  <span>{char}</span>
                </button>
              </li>
            );
          })}
        </ul>
        {picked !== null && (
          <div
            className={`feedback stack tight feedback-${picked === question.answer ? 'right' : 'wrong'}`}
            role="status"
            aria-live="polite"
          >
            {picked === question.answer && peeked && <p className="small">{t.peeked}</p>}
            <ul className="drill-key">
              {question.options.map((char) => (
                <li key={char}>
                  <Link to={`/char/${encodeURIComponent(char)}`}>
                    <span className="hz" lang={lang}>
                      {char}
                    </span>
                  </Link>{' '}
                  <span className="mono-label">{reading(char)}</span> {gloss(char) ?? ''}
                </li>
              ))}
            </ul>
            <button type="button" className="btn" onClick={next}>
              {lesson.continue}
            </button>
          </div>
        )}
        {picked === null && <p className="muted small">{t.drillHold}</p>}
        {peek.tip}
      </div>
    );
  } else {
    body = <p className="muted">{t.drillEmpty}</p>;
  }

  return (
    <main className="page narrow">
      <PageHeader title={t.drillTitle} lead={t.drillLead} />
      {body}
    </main>
  );
}
