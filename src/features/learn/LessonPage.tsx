import { useMemo, useRef, useState, type JSX } from 'react';
import { Link, useParams } from 'react-router';
import { useSettings } from '../../app/settings';
import { db } from '../../data/db';
import { outcomeTally } from '../../data/activity';
import { activitySeconds, finishActivity } from '../../data/lessons';
import {
  cardKey,
  exerciseWords,
  findLesson,
  lessonPlaces,
  progressId,
  unitsFor,
  wordPool,
  type LessonPlace,
} from '../../engines/lesson/course';
import {
  lessonXp,
  playable,
  score as scoreOf,
  wordRatings,
  type Outcome,
} from '../../engines/lesson/run';
import { clock } from '../../lib/clock';
import { PageHeader } from '../../design/controls';
import { useActivity } from '../activity/useActivity';
import { useVoice } from '../words/voiceContext';
import { COURSE } from './courseData';
import { useLearnMessages } from './messages';
import { GrammarCard, NoteCard, WordCard, WordTable } from './parts';
import { Practice } from './Practice';
import { learnTrack, useLessonText, type LessonText } from './useLearn';
import '../../design/learn.css';

type Stage =
  | { kind: 'intro' }
  | { kind: 'word'; at: number }
  | { kind: 'note'; at: number }
  | { kind: 'practice'; round: number }
  | { kind: 'recap'; score: number; xp: number; cards: number };

/** The notes and the grammar card, in the order they are taught. */
function teachingCards(place: LessonPlace): number {
  return place.lesson.notes.length + (place.lesson.grammar ? 1 : 0);
}

function Teaching({
  place,
  at,
  lesson,
}: {
  place: LessonPlace;
  at: number;
  lesson: LessonText;
}): JSX.Element | null {
  const source = `lesson:${place.lesson.id}`;
  const note = place.lesson.notes[at];
  if (note) {
    return <NoteCard note={note} lesson={lesson} source={source} />;
  }
  return place.lesson.grammar ? (
    <GrammarCard grammar={place.lesson.grammar} lesson={lesson} source={source} />
  ) : null;
}

function Recap({
  place,
  stage,
  playful,
  onAgain,
}: {
  place: LessonPlace;
  stage: Extract<Stage, { kind: 'recap' }>;
  playful: boolean;
  onAgain: () => void;
}): JSX.Element {
  const t = useLearnMessages().lesson;
  const track = learnTrack(useSettings((settings) => settings.track));
  const places = lessonPlaces(unitsFor(COURSE, track));
  const at = places.findIndex((other) => other.lesson.id === place.lesson.id);
  const next = at >= 0 ? places[at + 1] : undefined;
  return (
    <section className="panel stack recap" aria-labelledby="recap-title">
      <h2 className="display" id="recap-title" tabIndex={-1}>
        {t.recapTitle}
      </h2>
      <div className="row wrap">
        <span className="chip mastered">{t.score(stage.score)}</span>
        {playful && <span className="chip accent">{t.xp(stage.xp)}</span>}
        {stage.cards > 0 && <span className="chip learning">{t.cards(stage.cards)}</span>}
      </div>
      <div className="row wrap">
        {next && (
          <Link className="btn primary" to={`/learn/${next.lesson.id}`}>
            {t.nextLesson}
          </Link>
        )}
        {place.lesson.story && (
          <Link className="btn" to={`/learn/story/${place.lesson.story}`}>
            {t.readStory}
          </Link>
        )}
        <button type="button" className="btn" onClick={onAgain}>
          {t.again}
        </button>
        <Link className="btn ghost" to="/learn">
          {t.backToLearn}
        </Link>
      </div>
    </section>
  );
}

function LessonRun({ place }: { place: LessonPlace }): JSX.Element {
  const messages = useLearnMessages();
  const t = messages.lesson;
  const settings = useSettings();
  const playful = settings.experience === 'playful';
  const lesson = useLessonText(place.lesson.lang);
  const voice = useVoice();
  const { unit } = place;
  const words = place.lesson.words;
  const [stage, setStage] = useState<Stage>({ kind: 'intro' });
  const [exercises, setExercises] = useState(place.lesson.exercises);
  const startedAt = useRef(clock.now());
  const saving = useRef(false);
  const activity = useActivity('lesson', place.lesson.id);
  const pool = useMemo(
    () => wordPool(COURSE, place.lesson.lang, words, unit),
    [place.lesson.lang, words, unit],
  );
  const canListen = voice.canSpeak(lesson.voice);
  const hasListening = place.lesson.exercises.some((exercise) => exercise.type === 'listen');
  const currentWord = stage.kind === 'word' ? words[stage.at] : undefined;

  const startPractice = (): void => {
    setExercises(playable(place.lesson.exercises, canListen));
    setStage((now) => ({ kind: 'practice', round: now.kind === 'practice' ? now.round + 1 : 0 }));
  };

  const afterWords = (): void => {
    if (teachingCards(place) > 0) {
      setStage({ kind: 'note', at: 0 });
    } else {
      startPractice();
    }
  };

  const finish = (first: readonly (Outcome | null)[]): void => {
    if (saving.current) {
      return;
    }
    saving.current = true;
    const forms = new Set(words.map((word) => word.word));
    const ratings = wordRatings(
      exercises.map((exercise) => exerciseWords(exercise).filter((form) => forms.has(form))),
      first,
      words.map((word) => word.word),
    );
    const now = clock.now();
    const score = scoreOf(first);
    const xp = lessonXp(first);
    activity.finish(outcomeTally(first));
    void finishActivity(db(), {
      id: progressId.lesson(place.lesson.id),
      kind: 'lesson',
      score,
      xp,
      seconds: activitySeconds(startedAt.current, now),
      words: words.map((word) => ({
        key: cardKey(word),
        lang: place.lesson.lang,
        rating: ratings.get(word.word) ?? 3,
      })),
      deck: 'lessons',
      source: `lesson:${place.lesson.id}`,
      countsAsLesson: true,
      goal: settings.dailyGoal,
      now,
    }).then(
      (done) => {
        saving.current = false;
        setStage({ kind: 'recap', score, xp, cards: done.cards });
      },
      () => {
        saving.current = false;
        setStage({ kind: 'recap', score, xp, cards: 0 });
      },
    );
  };

  const again = (): void => {
    startedAt.current = clock.now();
    setStage({ kind: 'intro' });
  };

  const header = (
    <PageHeader
      title={lesson.display(place.lesson.title)}
      lead={`${unit.label} · ${lesson.display(unit.title)}`}
    >
      <Link className="btn ghost small-btn" to="/learn">
        {t.leave}
      </Link>
    </PageHeader>
  );

  if (stage.kind === 'recap') {
    return (
      <main className="page narrow lesson-page">
        {header}
        <Recap place={place} stage={stage} playful={playful} onAgain={again} />
      </main>
    );
  }

  if (stage.kind === 'practice') {
    return (
      <main className="page narrow lesson-page">
        {header}
        {hasListening && !canListen && <p className="muted small">{t.noVoice}</p>}
        <Practice
          key={stage.round}
          exercises={exercises}
          lesson={lesson}
          pool={pool}
          seed={place.lesson.id}
          onFinish={finish}
        />
      </main>
    );
  }

  // Classic: the whole lesson as one page, like a textbook, then the practice.
  if (!playful) {
    return (
      <main className="page narrow lesson-page">
        {header}
        <section className="stack tight">
          <h2 className="section-title">{t.why}</h2>
          <p>{lesson.display(place.lesson.why)}</p>
        </section>
        {words.length > 0 && (
          <section className="stack tight">
            <h2 className="section-title">{t.words}</h2>
            <WordTable words={words} lesson={lesson} />
          </section>
        )}
        {Array.from({ length: teachingCards(place) }, (_, at) => (
          <Teaching key={at} place={place} at={at} lesson={lesson} />
        ))}
        <section className="stack tight">
          <h2 className="section-title">{t.practice}</h2>
          <button type="button" className="btn primary" onClick={startPractice}>
            {t.startPractice}
          </button>
        </section>
      </main>
    );
  }

  // Playful: one step at a time.
  const steps = 1 + words.length + teachingCards(place);
  const stepAt =
    stage.kind === 'intro' ? 0 : stage.kind === 'word' ? 1 + stage.at : 1 + words.length + stage.at;
  return (
    <main className="page narrow lesson-page">
      {header}
      <div className="step-dots" aria-hidden="true">
        {Array.from({ length: steps }, (_, i) => (
          <span key={i} className={i <= stepAt ? 'on' : ''} />
        ))}
      </div>
      {stage.kind === 'intro' && (
        <section className="panel stack lesson-intro">
          <span className="mono-label">{t.why}</span>
          <p className="lead">{lesson.display(place.lesson.why)}</p>
          {words.length > 0 && (
            <ul className="row wrap word-chips">
              {words.map((word) => (
                <li key={word.word} className="chip">
                  <span className="hz" lang={lesson.markup}>
                    {lesson.written(word)}
                  </span>{' '}
                  {word.gloss}
                </li>
              ))}
            </ul>
          )}
          <button
            type="button"
            className="btn primary block"
            onClick={() => {
              if (words.length > 0) {
                setStage({ kind: 'word', at: 0 });
              } else {
                afterWords();
              }
            }}
          >
            {t.start}
          </button>
        </section>
      )}
      {stage.kind === 'word' && currentWord && (
        <>
          <WordCard word={currentWord} lesson={lesson} />
          <div className="row">
            <button
              type="button"
              className="btn"
              onClick={() => {
                setStage(stage.at === 0 ? { kind: 'intro' } : { kind: 'word', at: stage.at - 1 });
              }}
            >
              {messages.onboarding.back}
            </button>
            <button
              type="button"
              className="btn primary grow"
              onClick={() => {
                if (stage.at + 1 < words.length) {
                  setStage({ kind: 'word', at: stage.at + 1 });
                } else {
                  afterWords();
                }
              }}
            >
              {t.next}
            </button>
          </div>
        </>
      )}
      {stage.kind === 'note' && (
        <>
          <Teaching place={place} at={stage.at} lesson={lesson} />
          <button
            type="button"
            className="btn primary block"
            onClick={() => {
              if (stage.at + 1 < teachingCards(place)) {
                setStage({ kind: 'note', at: stage.at + 1 });
              } else {
                startPractice();
              }
            }}
          >
            {stage.at + 1 < teachingCards(place) ? t.next : t.startPractice}
          </button>
        </>
      )}
    </main>
  );
}

export default function LessonPage(): JSX.Element {
  const t = useLearnMessages().lesson;
  const { lesson: id = '' } = useParams();
  const place = findLesson(COURSE, id);
  if (!place) {
    return (
      <main className="page narrow">
        <PageHeader title={t.notFound} />
        <Link className="btn" to="/learn">
          {t.backToLearn}
        </Link>
      </main>
    );
  }
  return <LessonRun key={place.lesson.id} place={place} />;
}
