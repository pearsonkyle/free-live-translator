import { useEffect, useMemo, useRef, useState, type JSX, type SyntheticEvent } from 'react';
import { Link, useParams } from 'react-router';
import { useReducedMotion } from '../../app/motion';
import { useSettings } from '../../app/settings';
import type { Intent, Scenario } from '../../content/talk';
import { db } from '../../data/db';
import { activitySeconds, finishActivity } from '../../data/lessons';
import { PageHeader } from '../../design/controls';
import { compareSpeech, speechChars, type ShadowResult } from '../../engines/align/align';
import {
  acceptSuggestion,
  fillLine,
  respond,
  startDialogue,
  suggestions,
  type DialogueState,
  type Turn,
} from '../../engines/dialogue/run';
import type { MatchContext } from '../../engines/dialogue/match';
import { XP } from '../../engines/progress/streak';
import { useLocale } from '../../i18n/context';
import { clock } from '../../lib/clock';
import { useAchievements } from '../achievements/achievementsData';
import { NewAchievements } from '../achievements/NewAchievements';
import { ChineseLine } from '../learn/parts';
import { useLessonText, type LessonText } from '../learn/useLearn';
import { LevelMeter, MicNote, RecogniserNote } from '../speak/parts';
import { useSpeakMessages } from '../speak/messages';
import { lineSounds, markLine, soundOf } from '../speak/shadowLines';
import { useRecogniser } from '../speak/useRecogniser';
import { useRecorder } from '../speak/useRecorder';
import { saveWord } from '../words/saved';
import { useHongKong } from '../words/useHongKong';
import { useActivity } from '../activity/useActivity';
import { useVoice } from '../words/voiceContext';
import { useTalkMessages } from './messages';
import { findScenario, nextScenario, talkProgressId } from './scenarios';
import { VoiceWave } from './VoiceWave';
import { waveLine, type WaveLine } from './waveLine';
import '../../design/learn.css';
import '../speak/speak.css';
import './talk.css';

type Pending = { kind: 'unsure'; suggestion: Intent } | { kind: 'silent' } | null;

interface Finished {
  xp: number;
  saved: number;
}

/** The English for a model answer the learner needed help with. */
function phraseTranslation(scenario: Scenario, state: DialogueState, text: string): string {
  for (const node of Object.values(scenario.nodes)) {
    for (const intent of node.intents) {
      if (fillLine(scenario, intent.model, state.slots) === text) {
        return fillLine(scenario, intent.modelTranslation, state.slots);
      }
    }
  }
  return '';
}

function sounds(text: string, lesson: LessonText): (string | null)[] {
  return lesson.dictionary
    ? lineSounds(text, lesson.dictionary, lesson.kind)
    : speechChars(text).map(() => null);
}

function LearnerBubble({
  turn,
  lesson,
  spoken,
}: {
  turn: Turn;
  lesson: LessonText;
  spoken: boolean;
}): JSX.Element {
  const t = useTalkMessages().talk;
  const legend = useSpeakMessages().shadow;
  const check: ShadowResult | null = useMemo(() => {
    if (!spoken || turn.model === undefined) {
      return null;
    }
    const dictionary = lesson.dictionary;
    return compareSpeech(turn.model, turn.text, {
      targetSounds: sounds(turn.model, lesson),
      soundOf: dictionary ? soundOf(dictionary, lesson.kind) : () => null,
      system: lesson.kind,
    });
  }, [spoken, turn.model, turn.text, lesson]);
  return (
    <li className={`talk-turn from-learner${turn.unsure ? ' unsure' : ''}`}>
      <span className="mono-label">{t.you}</span>
      <div className="talk-bubble">
        {check && turn.model !== undefined ? (
          <p className="shadow-line" lang={lesson.markup}>
            {markLine(turn.model, lesson.display(turn.model), check.chars).map((mark, i) =>
              mark.result ? (
                <span key={i} className={`shadow-char ${mark.result.status}`}>
                  {mark.shown}
                </span>
              ) : (
                <span key={i}>{mark.shown}</span>
              ),
            )}
          </p>
        ) : (
          <p lang={lesson.markup}>{lesson.display(turn.text)}</p>
        )}
        {check && (
          <p className="muted small">
            {t.heard(lesson.display(turn.text))}
            {check.chars.some((char) => char.status !== 'right') &&
              ` · ${legend.legendDifferent} / ${legend.legendMissing}`}
          </p>
        )}
        {turn.translation !== null && <p className="muted small">{turn.translation}</p>}
        <p className="row tight talk-meta">
          {turn.score !== undefined && !turn.unsure && (
            <span className="chip">{t.matched(Math.round(turn.score * 100))}</span>
          )}
          {turn.helped && <span className="chip">{t.helped}</span>}
        </p>
      </div>
    </li>
  );
}

/** Who the learner is talking to, in the interface language. */
function PartnerName({ scenario }: { scenario: Scenario }): JSX.Element {
  const t = useTalkMessages().talk;
  const locale = useLocale();
  const partner = scenario.partner;
  if (!partner) {
    return <>{t.them}</>;
  }
  return locale === 'en' ? <>{partner.en}</> : <span lang={scenario.lang}>{partner.zh}</span>;
}

function PartnerBubble({
  turn,
  scenario,
  lesson,
  source,
  onReplay,
  canSpeak,
}: {
  turn: Turn;
  scenario: Scenario;
  lesson: LessonText;
  source: string;
  onReplay: () => void;
  canSpeak: boolean;
}): JSX.Element {
  const t = useTalkMessages().talk;
  return (
    <li className="talk-turn from-buddy">
      <span className="mono-label">
        <PartnerName scenario={scenario} />
      </span>
      <div className="talk-bubble">
        <p className="talk-zh">
          <ChineseLine
            text={turn.text}
            lesson={lesson}
            source={source}
            {...(turn.translation === null ? {} : { translation: turn.translation })}
          />
        </p>
        <div className="row tight wrap">
          {canSpeak && (
            <button type="button" className="btn ghost small-btn" onClick={onReplay}>
              {t.replay}
            </button>
          )}
          {turn.translation !== null && (
            <details className="talk-translation">
              <summary>{t.showTranslation}</summary>
              <p>{turn.translation}</p>
            </details>
          )}
        </div>
      </div>
    </li>
  );
}

function Conversation({ scenario }: { scenario: Scenario }): JSX.Element {
  const t = useTalkMessages().talk;
  const speakText = useSpeakMessages();
  const settings = useSettings();
  const voice = useVoice();
  const achievements = useAchievements(settings.track);
  const reduceMotion = useReducedMotion();
  const lesson = useLessonText(scenario.lang);
  const toHongKong = useHongKong(scenario.lang === 'zh-HK');
  const recogniser = useRecogniser();
  const voiceKind = lesson.voice;
  const canSpeak = voice.canSpeak(voiceKind);
  const source = talkProgressId(scenario.id);
  const activity = useActivity('scenario', scenario.id);

  const [dialogue, setDialogue] = useState<DialogueState>(() => startDialogue(scenario));
  const [started, setStarted] = useState(false);
  const [pending, setPending] = useState<Pending>(null);
  const [helping, setHelping] = useState(false);
  const [typing, setTyping] = useState(false);
  const [typed, setTyped] = useState('');
  const [spokenTurns, setSpokenTurns] = useState<ReadonlySet<number>>(new Set());
  const [recognising, setRecognising] = useState(false);
  const [wave, setWave] = useState<WaveLine | null>(null);
  const [finished, setFinished] = useState<Finished | null>(null);
  const startedAt = useRef(clock.now());
  const attempt = useRef(0);
  const endRef = useRef<HTMLDivElement | null>(null);

  const context: MatchContext = useMemo(
    () => ({
      soundOf: lesson.dictionary ? soundOf(lesson.dictionary, lesson.kind) : () => null,
      slots: scenario.slots,
    }),
    [lesson.dictionary, lesson.kind, scenario.slots],
  );

  // Keep the newest turn in view.
  useEffect(() => {
    const end = endRef.current;
    if (end && 'scrollIntoView' in end && typeof end.scrollIntoView === 'function') {
      end.scrollIntoView({ block: 'nearest' });
    }
  }, [dialogue.turns.length, pending]);

  // Stop talking when the page closes.
  useEffect(
    () => () => {
      voice.stop();
    },
    [voice],
  );

  const say = (text: string): void => {
    if (!canSpeak) {
      return;
    }
    voice.speak(text, voiceKind, 1, undefined, (timing) => {
      setWave(waveLine(sounds(text, lesson), lesson.kind, timing));
    });
  };

  const lastPartnerLine = (state: DialogueState): string | undefined =>
    [...state.turns].reverse().find((turn) => turn.who === 'buddy')?.text;

  const finish = (state: DialogueState): void => {
    const now = clock.now();
    const playful = settings.experience === 'playful';
    const learner = state.turns.filter((turn) => turn.who === 'learner' && !turn.unsure);
    const total = learner.reduce((sum, turn) => sum + (turn.helped ? 0.6 : (turn.score ?? 0)), 0);
    const score = learner.length > 0 ? Math.round((100 * total) / learner.length) : 0;
    activity.finish({
      answers: learner.length,
      mistakes: learner.filter((turn) => !turn.helped && (turn.score ?? 0) < 0.5).length,
    });
    const lang = scenario.lang;
    void (async () => {
      await finishActivity(db(), {
        id: source,
        kind: 'scenario',
        score,
        xp: XP.talk,
        seconds: activitySeconds(startedAt.current, now),
        words: [],
        deck: source,
        source,
        countsAsLesson: true,
        goal: playful ? settings.dailyGoal : 0,
        now,
      });
      for (const phrase of state.helped) {
        await saveWord(
          {
            word: phrase,
            romanisation: sounds(phrase, lesson)
              .filter((sound): sound is string => sound !== null)
              .join(' '),
            gloss: phraseTranslation(scenario, state, phrase),
            lang,
            sentence: phrase,
            translation: phraseTranslation(scenario, state, phrase),
            source,
          },
          now,
        );
      }
      setFinished({ xp: XP.talk, saved: state.helped.length });
    })().catch(() => {
      setFinished({ xp: 0, saved: 0 });
    });
  };

  /** After a turn: the other person answers, and the conversation may be over. */
  const moveTo = (state: DialogueState): void => {
    setDialogue(state);
    setPending(null);
    setHelping(false);
    const line = lastPartnerLine(state);
    if (line !== undefined) {
      say(line);
    }
    if (state.done) {
      finish(state);
    }
  };

  const answer = (heard: string, spoken: boolean): void => {
    const said = toHongKong ? toHongKong(heard) : heard;
    const result = respond(scenario, dialogue, said, context, { helped: helping });
    switch (result.outcome.kind) {
      case 'matched': {
        const turn = result.state.turns.find(
          (candidate) =>
            candidate.who === 'learner' && candidate.id > (dialogue.turns.at(-1)?.id ?? 0),
        );
        if (spoken && turn) {
          setSpokenTurns((before) => new Set([...before, turn.id]));
        }
        moveTo(result.state);
        break;
      }
      case 'unsure':
        setDialogue(result.state);
        setPending({ kind: 'unsure', suggestion: result.outcome.suggestion });
        break;
      case 'silent':
        setPending({ kind: 'silent' });
        break;
    }
  };

  const recorder = useRecorder({
    maxSeconds: 8,
    stopAfterSilence: 1.2,
    onDone: (samples) => {
      const ticket = (attempt.current += 1);
      setRecognising(true);
      recogniser.transcribe(samples).then(
        (heard) => {
          if (ticket !== attempt.current) {
            return;
          }
          setRecognising(false);
          if (speechChars(heard).length === 0) {
            setPending({ kind: 'silent' });
            return;
          }
          answer(heard, true);
        },
        () => {
          if (ticket === attempt.current) {
            setRecognising(false);
            setPending({ kind: 'silent' });
          }
        },
      );
    },
  });
  const recording = recorder.state === 'starting' || recorder.state === 'recording';
  const options = suggestions(scenario, dialogue);
  const node = scenario.nodes[dialogue.node];
  const busy = recording || recognising;

  const submitTyped = (event: SyntheticEvent): void => {
    event.preventDefault();
    if (typed.trim() === '') {
      return;
    }
    answer(typed, false);
    setTyped('');
  };

  const next = nextScenario(scenario.id);

  return (
    <main className="page narrow talk-page">
      <p className="back-link">
        <Link to="/talk">← {t.back}</Link>
      </p>
      <PageHeader
        title={
          <>
            <span lang={scenario.lang}>{scenario.title.zh}</span> · {scenario.title.en}
          </>
        }
        tabTitle={`${scenario.title.zh} · ${scenario.title.en}`}
      />
      <p>
        <span className="mono-label">{t.goal}</span> {scenario.goal}
      </p>

      {settings.voiceVisual === 'wave' && (
        <div className="talk-stage">
          <VoiceWave
            line={wave}
            live={recording ? recorder.live.map((frame) => frame.rms) : null}
            toneColours={settings.toneColours}
            reduceMotion={reduceMotion}
            label={t.waveLabel}
          />
        </div>
      )}

      <RecogniserNote recogniser={recogniser} />
      {!canSpeak && <p className="muted small">{t.noVoice}</p>}

      {!started ? (
        <section className="panel stack tight">
          <p>{t.startLead}</p>
          <p className="muted small">{t.disclosure}</p>
          <div className="row">
            <button
              type="button"
              className="btn primary big"
              onClick={() => {
                setStarted(true);
                startedAt.current = clock.now();
                const first = lastPartnerLine(dialogue);
                if (first !== undefined) {
                  say(first);
                }
              }}
            >
              {t.start}
            </button>
          </div>
        </section>
      ) : (
        <>
          <ol className="talk-log" aria-label={t.chat} aria-live="polite">
            {dialogue.turns.map((turn) =>
              turn.who === 'buddy' ? (
                <PartnerBubble
                  key={turn.id}
                  turn={turn}
                  scenario={scenario}
                  lesson={lesson}
                  source={source}
                  canSpeak={canSpeak}
                  onReplay={() => {
                    say(turn.text);
                  }}
                />
              ) : (
                <LearnerBubble
                  key={turn.id}
                  turn={turn}
                  lesson={lesson}
                  spoken={spokenTurns.has(turn.id)}
                />
              ),
            )}
          </ol>
          <div ref={endRef} />

          {pending?.kind === 'unsure' && (
            <section className="panel stack tight talk-didyoumean" aria-labelledby="talk-dym">
              <h2 className="mono-label" id="talk-dym">
                {t.didYouMean}
              </h2>
              <p className="talk-zh">
                <ChineseLine
                  text={fillLine(scenario, pending.suggestion.model, dialogue.slots)}
                  lesson={lesson}
                  source={source}
                />
              </p>
              <p className="muted small">
                {fillLine(scenario, pending.suggestion.modelTranslation, dialogue.slots)}
              </p>
              <div className="row wrap">
                {canSpeak && (
                  <button
                    type="button"
                    className="btn ghost"
                    onClick={() => {
                      say(fillLine(scenario, pending.suggestion.model, dialogue.slots));
                    }}
                  >
                    {t.play}
                  </button>
                )}
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    moveTo(acceptSuggestion(scenario, dialogue, pending.suggestion));
                  }}
                >
                  {t.yesThat}
                </button>
                <button
                  type="button"
                  className="btn ghost"
                  onClick={() => {
                    setPending(null);
                    setHelping(true);
                  }}
                >
                  {t.tryAgain}
                </button>
              </div>
            </section>
          )}
          {pending?.kind === 'silent' && <p className="notice">{t.heardNothing}</p>}

          {!dialogue.done && (
            <section className="panel stack tight talk-controls" aria-label={t.typeLabel}>
              {node?.hint !== undefined && (
                <p className="muted small">
                  <span className="mono-label">{t.hint}</span> {node.hint}
                </p>
              )}
              {helping && (
                <div className="stack tight talk-help">
                  <p className="muted small">{t.helpLead}</p>
                  <ul className="talk-suggestions">
                    {options.map((option) => (
                      <li key={option.intent.id} className="row wrap">
                        <span className="talk-zh">
                          <ChineseLine text={option.text} lesson={lesson} source={source} />
                        </span>
                        <span className="muted small">{option.translation}</span>
                        {canSpeak && (
                          <button
                            type="button"
                            className="btn ghost small-btn"
                            onClick={() => {
                              say(option.text);
                            }}
                          >
                            {t.play}
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="row wrap">
                {recording ? (
                  <button type="button" className="btn primary big" onClick={recorder.stop}>
                    {t.stop}
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn primary big"
                    disabled={recogniser.status !== 'ready' || recognising}
                    onClick={() => {
                      voice.stop();
                      setWave(null);
                      setPending(null);
                      recorder.start();
                    }}
                  >
                    {t.speak}
                  </button>
                )}
                {!helping && (
                  <button
                    type="button"
                    className="btn ghost"
                    disabled={busy}
                    onClick={() => {
                      setHelping(true);
                      const first = options[0];
                      if (first) {
                        say(first.text);
                      }
                    }}
                  >
                    {t.help}
                  </button>
                )}
                <button
                  type="button"
                  className="btn ghost"
                  aria-expanded={typing}
                  onClick={() => {
                    setTyping((open) => !open);
                  }}
                >
                  {t.type}
                </button>
              </div>
              {recording && (
                <p className="row tight" role="status">
                  {recorder.state === 'starting' ? t.starting : t.listening}
                  <LevelMeter level={recorder.level} />
                </p>
              )}
              {recognising && (
                <p className="muted" role="status">
                  {t.recognising}
                </p>
              )}
              <MicNote recorder={recorder} t={speakText} />
              {typing && (
                <form className="row wrap talk-type" onSubmit={submitTyped}>
                  <label className="stack tight talk-type-field">
                    <span className="field-label">{t.typeLabel}</span>
                    <input
                      className="input"
                      lang={lesson.markup}
                      value={typed}
                      placeholder={t.typeHint}
                      autoComplete="off"
                      onChange={(event) => {
                        setTyped(event.target.value);
                      }}
                      onKeyDown={(event) => {
                        // An input method's Enter picks characters; it should not send.
                        if (event.key === 'Enter' && event.nativeEvent.isComposing) {
                          event.preventDefault();
                        }
                      }}
                    />
                  </label>
                  <button type="submit" className="btn" disabled={typed.trim() === ''}>
                    {t.send}
                  </button>
                </form>
              )}
            </section>
          )}

          {dialogue.done && (
            <section className="panel highlight stack tight" role="status">
              <h2 className="section-title">{t.finished}</h2>
              {finished && settings.experience === 'playful' && finished.xp > 0 && (
                <p className="talk-xp">{t.xp(finished.xp)}</p>
              )}
              {finished && finished.saved > 0 && <p>{t.savedPhrases(finished.saved)}</p>}
              {finished && <NewAchievements fresh={achievements?.fresh ?? []} />}
              <div className="row wrap">
                {next && (
                  <Link className="btn primary" to={`/talk/${next.id}`}>
                    {t.next}
                  </Link>
                )}
                <Link className="btn ghost" to="/talk">
                  {t.all}
                </Link>
                <Link className="btn ghost" to="/me/achievements">
                  {t.achievements}
                </Link>
              </div>
            </section>
          )}
        </>
      )}
      <p className="muted small">{t.honest}</p>
    </main>
  );
}

export default function TalkPage(): JSX.Element {
  const { id = '' } = useParams();
  const t = useTalkMessages().talk;
  const scenario = findScenario(id);
  if (!scenario) {
    return (
      <main className="page narrow">
        <PageHeader title={t.notFound} />
        <p>
          <Link to="/talk">{t.all}</Link>
        </p>
      </main>
    );
  }
  // A fresh conversation for each scenario.
  return <Conversation key={scenario.id} scenario={scenario} />;
}
