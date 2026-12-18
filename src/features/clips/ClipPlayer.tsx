import { useWordReplay, type WordPlayback } from './scene/WordReplay';
import { useEffect, useEffectEvent, useRef, useState, type JSX, type ReactNode } from 'react';
import { Link } from 'react-router';
import { useSettings } from '../../app/settings';
import type { Clip, ClipLine } from '../../content/clips';
import { db } from '../../data/db';
import { activitySeconds, finishActivity } from '../../data/lessons';
import { useActivity } from '../activity/useActivity';
import { XP } from '../../engines/progress/streak';
import { clock } from '../../lib/clock';
import { glosses } from '../words/gloss';
import { NumberStrip } from './scene/NumberStrip';
import { NumberCheck } from './scene/Manga';
import { ChineseLine } from '../learn/parts';
import { useLessonText } from '../learn/useLearn';
import { isSaved, saveWord, unsaveWord, useSavedWords } from '../words/saved';
import {
  CheckIcon,
  LinesIcon,
  LoopIcon,
  NextIcon,
  PauseIcon,
  PlayIcon,
  PlusIcon,
  PreviousIcon,
  ReplayIcon,
  SlowIcon,
  TranslationIcon,
} from './icons';
import { useClipMessages } from './messages';
import {
  chipGloss,
  clipKey,
  clipProgressId,
  focusSave,
  nextRate,
  type LinePlayer,
  type Rate,
} from './player';
import './clips.css';

/** Playing on until the end, or one line only (Replay). */
type Playing = false | 'run' | 'once';

export interface Continuation {
  rate: Rate;
  hideTranslation: boolean;
}
export interface StageProps {
  replayWord: WordPlayback | null;
  index: number;
  /** None while a clip has no lines yet (online video before its subtitles). */
  line: ClipLine | undefined;
  playing: boolean;
  touched: boolean;
}

function RailButton({
  label,
  onClick,
  pressed,
  expanded,
  disabled = false,
  children,
  caption,
}: {
  label: string;
  onClick: () => void;
  pressed?: boolean;
  expanded?: boolean;
  disabled?: boolean;
  children: ReactNode;
  /** Short text under the icon, e.g. the speed. */
  caption?: string;
}): JSX.Element {
  return (
    <button
      type="button"
      className="rail-btn"
      aria-label={label}
      aria-pressed={pressed}
      aria-expanded={expanded}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
      {caption !== undefined && (
        <span className="rail-caption" aria-hidden="true">
          {caption}
        </span>
      )}
    </button>
  );
}

/**
 * The clip player: the picture or video on top with the lines played as
 * segments and an action rail beside it, then the current line with its
 * reading, a word worth saving and the translation. It always starts paused.
 */
export function ClipPlayer({
  clip,
  player,
  stage,
  speakerName,
  note,
  empty,
  continuation,
  advance,
  next,
}: {
  clip: Clip;
  player: LinePlayer;
  stage: (props: StageProps) => ReactNode;
  /** Who says a line, for the line card. */
  speakerName?: ((line: ClipLine) => string | null) | undefined;
  /** Shown under the player, e.g. why lines cannot be played. */
  note?: ReactNode;
  /** Shown in place of the line while there are none. */
  empty?: string | undefined;
  continuation?: Continuation | undefined;
  advance?: ((settings: Continuation) => void) | undefined;
  next?: { to: string; title: string } | null;
}): JSX.Element {
  const t = useClipMessages().player;
  const lesson = useLessonText(clip.lang);
  const settings = useSettings();
  const saved = useSavedWords();
  const lines = clip.lines;
  const [previewWord, setPreviewWord] = useState<string | null>(null);
  const [current, setCurrent] = useState(0);
  const [visited, setVisited] = useState<ReadonlySet<number>>(() => new Set([0]));
  const [unavailable, setUnavailable] = useState(false);
  const [playing, setPlaying] = useState<Playing>(continuation ? 'run' : false);
  // Visiting the last line (or pausing it) isn't the same as reaching its end.
  const [ended, setEnded] = useState<false | 'run' | 'once'>(false);
  const teaching = !!lines[0]?.math;
  const [wordAudio, animateWord] = useState<WordPlayback | null>(null);
  const [selectedWord, selectWord] = useState<number | null>(null);
  const [rate, setRate] = useState<Rate>(continuation?.rate ?? (teaching ? 0.85 : 1));
  const [loop, setLoop] = useState(false);
  const [hideTranslation, setHideTranslation] = useState(continuation?.hideTranslation ?? false);
  const [showLines, setShowLines] = useState(false);
  /** Bumped to play the current line again. */
  const [cycle, setCycle] = useState(0);
  const [earned, setEarned] = useState<number | null>(null);
  const startedAt = useRef(clock.now());
  const savedProgress = useRef(false);
  const source = `clip:${clip.id}`;
  const activity = useActivity('clip', clip.id);
  const line: ClipLine | undefined = lines[current];
  /** Set by the first play or move, so a clip is not finished just by opening it. */
  const [touched, setTouched] = useState(Boolean(continuation));
  // Keep the embedded video mounted and connected when choosing a study part.
  const [partId, setPartId] = useState(clip.id);
  if (partId !== clip.id) {
    setPartId(clip.id);
    setCurrent(0);
    setVisited(new Set([0]));
    setPlaying(false);
    setEnded(false);
    setTouched(false);
    setEarned(null);
  }
  const finished = touched && lines.length > 0 && visited.size >= lines.length && playing === false;

  const go = (index: number): void => {
    setTouched(true);
    setEnded(false);
    const target = Math.max(0, Math.min(lines.length - 1, index));
    if (selectedWord !== null) player.stop();
    animateWord(null);
    selectWord(null);
    setPreviewWord(null);
    setUnavailable(false);
    setCurrent(target);
    setVisited((before) => (before.has(target) ? before : new Set([...before, target])));
  };

  const lineEnded = useEffectEvent((index: number) => {
    if (!playing || index !== current) return;
    if (loop) {
      setCycle((count) => count + 1);
      return;
    }
    if (playing === 'once' || index + 1 >= lines.length) {
      if (index + 1 >= lines.length) setEnded(playing);
      setPlaying(false);
      return;
    }
    go(index + 1);
  });

  const { play, stop } = player;
  useEffect(() => {
    if (playing === false) {
      return;
    }
    const playingLine = lines[current];
    if (!playingLine) {
      return;
    }
    let active = true;
    let timer: number | undefined;
    play(
      playingLine,
      current,
      rate,
      () => {
        if (!active) return;
        if (playingLine.math && playing === 'run' && current + 1 < lines.length) {
          const thinking = playingLine.zh.includes('？') || playingLine.math.label.includes('?');
          timer = window.setTimeout(
            () => {
              if (active) lineEnded(current);
            },
            thinking ? 2100 : 620,
          );
        } else lineEnded(current);
      },
      () => {
        if (active) {
          setPlaying(false);
          setUnavailable(true);
        }
      },
    );
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [playing, current, rate, cycle, lines, play]);

  useEffect(
    () => () => {
      stop();
    },
    [stop],
  );

  const advanceNow = useEffectEvent(() => {
    advance?.({ rate, hideTranslation });
  });
  const queued = ended === 'run' && !!advance;
  useEffect(() => {
    if (!queued) return;
    const timer = window.setTimeout(() => {
      advanceNow();
    }, 1800);
    return () => {
      window.clearTimeout(timer);
    };
  }, [queued]);

  const cancelAdvance = (): void => {
    if (queued) setEnded('once');
  };
  const pause = (): void => {
    animateWord(null);
    selectWord(null);
    cancelAdvance();
    setPlaying(false);
    stop();
  };

  const toggle = (): void => {
    if (playing === false) {
      if (player.ready && lines.length > 0) {
        if (ended) go(0);
        setTouched(true);
        setUnavailable(false);
        selectWord(null);
        setPlaying('run');
      }
    } else {
      pause();
    }
  };

  const replay = (): void => {
    if (!player.ready || !line) {
      return;
    }
    setTouched(true);
    setEnded(false);
    setUnavailable(false);
    selectWord(null);
    setPlaying('once');
    setCycle((count) => count + 1);
  };

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    const action = clipKey(event);
    if (!action) {
      return;
    }
    event.preventDefault();
    switch (action) {
      case 'toggle':
        toggle();
        break;
      case 'previous':
        go(current - 1);
        break;
      case 'next':
        go(current + 1);
        break;
      case 'loop':
        setLoop((value) => !value);
        break;
      case 'slow':
        setRate(nextRate(rate, teaching));
        break;
      case 'translation':
        selectWord(null);
        setPreviewWord(null);
        setHideTranslation((value) => !value);
        break;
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

  // A clip counts once per visit, when every line has been seen and playing has stopped.
  useEffect(() => {
    if (!finished || savedProgress.current) {
      return;
    }
    savedProgress.current = true;
    activity.finish();
    const now = clock.now();
    void finishActivity(db(), {
      id: clipProgressId(clip.id),
      kind: 'clip',
      score: 100,
      xp: XP.clip,
      seconds: activitySeconds(startedAt.current, now),
      words: [],
      deck: 'clips',
      source,
      countsAsLesson: false,
      goal: settings.dailyGoal,
      now,
    }).then(
      () => {
        setEarned(XP.clip);
      },
      () => undefined,
    );
  }, [finished, clip.id, source, settings.dailyGoal, activity]);

  const focus = line?.focus;
  const meaning = (word: string): string => {
    for (const [term, gloss] of Object.entries(line?.meanings ?? {})) {
      if (lesson.display(term) === word) return gloss;
    }
    if (focus && line.hint && lesson.display(focus) === word) return line.hint.meaning;
    const senses = glosses(lesson.dictionary?.first(word)?.definitions ?? []);
    return senses.find((s) => !/^surname |^variant of |^CL:/.test(s)) ?? senses[0] ?? '';
  };
  const preview =
    !hideTranslation && clip.source.kind === 'scene'
      ? { meaning, show: setPreviewWord }
      : undefined;
  const gloss = previewWord && preview?.meaning(previewWord);
  const focusRequest =
    line && focus
      ? focusSave(clip.id, line, focus, lesson.dictionary, lesson.kind, clip.lang)
      : null;
  const focusSaved = focusRequest ? isSaved(saved?.get(focusRequest.word)) : false;
  const replayControl = useWordReplay({
    line: clip.source.kind === 'scene' ? line : undefined,
    lesson,
    pause,
    rate,
    selected: selectedWord,
    select: (start) => {
      if (start !== null) setTouched(true);
      selectWord(start);
    },
    animate: animateWord,
  });
  const pronunciation = replayControl?.buttons;
  const speaker = line ? (speakerName?.(line) ?? null) : null;

  return (
    <div className="clip-player">
      <div className="clip-stage">
        <ol className="clip-segments" aria-label={t.progress}>
          {lines.map((one, i) => (
            <li
              key={`${String(i)}:${one.zh}`}
              className={
                i === current
                  ? 'clip-segment current'
                  : visited.has(i)
                    ? 'clip-segment seen'
                    : 'clip-segment'
              }
            >
              <button
                type="button"
                aria-label={t.line(i + 1, lines.length)}
                aria-current={i === current ? 'step' : undefined}
                title={t.line(i + 1, lines.length) + ' · ' + lesson.display(one.zh)}
                onClick={() => {
                  go(i);
                  if (i === current && playing) setCycle((count) => count + 1);
                }}
              >
                {i + 1}
              </button>
            </li>
          ))}
        </ol>
        <div className="clip-media">
          {unavailable && <p role="alert">{t.noVoice}</p>}
          {stage({
            index: current,
            line,
            playing: playing !== false,
            touched: touched || !!wordAudio,
            replayWord: selectedWord === null || playing ? null : wordAudio,
          })}
          {pronunciation}
        </div>
        <div className="clip-rail" role="toolbar" aria-label={t.controls}>
          <RailButton
            caption={playing === false ? t.play : t.pause}
            label={playing === false ? t.play : t.pause}
            onClick={toggle}
            disabled={(!player.ready || lines.length === 0) && playing === false}
          >
            {playing === false ? ended ? <ReplayIcon /> : <PlayIcon /> : <PauseIcon />}
          </RailButton>
          <RailButton
            label={t.lines}
            expanded={showLines}
            onClick={() => {
              setShowLines(!showLines);
            }}
          >
            <LinesIcon />
          </RailButton>
          <RailButton
            label={t.slow(rate)}
            caption={`${String(rate)}×`}
            onClick={() => {
              setRate(nextRate(rate, teaching));
            }}
          >
            <SlowIcon />
          </RailButton>
          <RailButton
            label={t.loop}
            pressed={loop}
            onClick={() => {
              setLoop(!loop);
            }}
          >
            <LoopIcon />
          </RailButton>
          <RailButton
            label={hideTranslation ? t.showTranslation : t.translation}
            pressed={hideTranslation}
            onClick={() => {
              selectWord(null);
              setPreviewWord(null);
              setHideTranslation(!hideTranslation);
            }}
          >
            <TranslationIcon />
          </RailButton>
        </div>
      </div>

      {line ? (
        <section className="clip-card panel" aria-label={t.line(current + 1, lines.length)}>
          <div className="clip-card-top">
            <span className="mono-label">{t.line(current + 1, lines.length)}</span>
            {speaker && <span className="muted small">{speaker}</span>}
          </div>
          <p className={pronunciation ? 'clip-line replay-line' : 'clip-line'}>
            <ChineseLine
              text={line.zh}
              lesson={lesson}
              source={source}
              translation={line.en}
              preview={preview}
              onOpenWord={pause}
              replayBeforeOpen={replayControl?.open}
            />
          </p>
          {pronunciation}
          {preview && line.en && (
            <p className="clip-summary scene-english" lang="en">
              {line.en}
            </p>
          )}
          {preview && gloss && (
            <p className="clip-definition" lang="en">
              <strong lang={lesson.markup}>{previewWord}</strong> · {gloss}
            </p>
          )}
          {focus && focusRequest && (
            <div className="clip-focus">
              <span className="hz" lang={lesson.markup}>
                {lesson.display(focus)}
              </span>
              <span className="mono-label">{focusRequest.romanisation}</span>
              <span className="muted small">
                {line.hint?.meaning ?? chipGloss(lesson.dictionary, focus)}
              </span>
              <button
                type="button"
                className="focus-save"
                aria-pressed={focusSaved}
                aria-label={focusSaved ? t.saved(focus) : t.save(focus)}
                onClick={() => {
                  if (focusSaved) {
                    void unsaveWord(focusRequest.word);
                  } else {
                    void saveWord(focusRequest);
                  }
                }}
              >
                {focusSaved ? <CheckIcon /> : <PlusIcon />}
              </button>
            </div>
          )}
          {clip.source.kind !== 'scene' && !hideTranslation && line.en !== '' && (
            <p className="clip-translation">{line.en}</p>
          )}
          {line.math?.quiz && <NumberCheck quiz={line.math.quiz} onAnswer={cancelAdvance} />}
          <div className="clip-steps">
            {current > 0 && (
              <button
                className="btn ghost restart-clip"
                type="button"
                disabled={!player.ready}
                onClick={() => {
                  go(0);
                  setLoop(false);
                  selectWord(null);
                  setPlaying('run');
                }}
              >
                {t.restart}
              </button>
            )}
            <button
              type="button"
              className="btn ghost"
              aria-label={t.previous}
              disabled={current === 0}
              onClick={() => {
                go(current - 1);
              }}
            >
              <PreviousIcon />
            </button>
            <button type="button" className="btn" disabled={!player.ready} onClick={replay}>
              <ReplayIcon />
              {t.replay}
            </button>
            <button
              type="button"
              className="btn ghost"
              aria-label={t.next}
              disabled={current === lines.length - 1}
              onClick={() => {
                go(current + 1);
              }}
            >
              <NextIcon />
            </button>
          </div>
          {line.math && (
            <NumberStrip actor={line.speaker === 'lu' ? 'lu' : 'mo'} onListen={pause} />
          )}
        </section>
      ) : (
        <section className="clip-card panel">
          <p className="muted">{empty ?? t.notFound}</p>
        </section>
      )}

      {showLines && (
        <ol className="clip-lines panel flush">
          {lines.map((one, i) => (
            <li key={`${String(i)}:${one.zh}`}>
              <button
                type="button"
                className="clip-line-row"
                aria-current={i === current ? 'true' : undefined}
                onClick={() => {
                  go(i);
                }}
              >
                <span className="mono-label">{String(i + 1)}</span>
                <span className="stack tight">
                  <span className="hz" lang={lesson.markup}>
                    {lesson.display(one.zh)}
                  </span>
                  {clip.source.kind === 'scene' && speakerName && (
                    <span className="muted small">{speakerName(one)}</span>
                  )}
                  {!hideTranslation && one.en !== '' && (
                    <span className="muted small">{one.en}</span>
                  )}
                </span>
              </button>
            </li>
          ))}
        </ol>
      )}

      {note}

      {finished && (
        <section className="clip-done panel" aria-live="polite">
          <p className="clip-done-title">
            {t.finished}
            {earned !== null && settings.experience === 'playful' && (
              <span className="chip accent">{t.xp(earned)}</span>
            )}
          </p>
          <div className="row">
            {next && (
              <Link className="btn primary" to={next.to}>
                {t.nextClip}: {next.title}
              </Link>
            )}
            <Link className="btn ghost" to="/clips">
              {t.allClips}
            </Link>
          </div>
        </section>
      )}

      <p className="muted small clip-keys">{t.keys}</p>
    </div>
  );
}
