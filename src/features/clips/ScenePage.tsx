import takes from '../../../content/clips/takes.json';
import { useMessages } from '../../i18n/context';
import { deliveryFor, englishSpeaker, speakerId } from './cast';
import { useCallback, useMemo, useState, type JSX } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { useReducedMotion } from '../../app/motion';
import { useSettings } from '../../app/settings';
import type { Clip, ClipLine, Speaker } from '../../content/clips';
import { PageHeader } from '../../design/controls';
import { speechChars } from '../../engines/align/align';
import { useLessonText, type LessonText } from '../learn/useLearn';
import { lineSounds } from '../speak/shadowLines';
import { readingOf, waveLine, type WaveLine, type WaveSyllable } from '../talk/waveLine';
import { useVoice, type SpeechTiming } from '../words/voiceContext';
import { ClipPlayer, type Continuation } from './ClipPlayer';
import { chipReading } from './player';
import { findSceneClip, nextSceneClip, seriesOf } from './clipData';
import { useClipMessages } from './messages';
import type { LinePlayer } from './player';
import { SceneArt, type SceneLive } from './scene/SceneArt';
import { SceneCaption } from './scene/SceneCaption';
import { beatSyllable } from './scene/timing';
import { useSceneLine } from './scene/useSceneLine';

/** The numbered readings of a line's syllables, null where unknown. */
function sounds(text: string, lesson: LessonText): (string | null)[] {
  return lesson.dictionary
    ? lineSounds(text, lesson.dictionary, lesson.kind)
    : speechChars(text).map(() => null);
}

/** A line as the voice started to say it: which line, and when each syllable falls. */
interface Spoken {
  index: number;
  wave: WaveLine;
}

// Match the exact script so editing a line can never play stale speech.
const recordings: Record<string, Record<string, string>> = takes;

function useScenePlayer(
  lesson: LessonText,
  english: boolean,
  onStart: (index: number, text: string, timing: SpeechTiming) => void,
): LinePlayer {
  const voice = useVoice();
  const ready = voice.canSpeak(english ? 'en' : lesson.voice);
  const { speak, stop } = voice;
  const play = useCallback<LinePlayer['play']>(
    (line, index, rate, onEnd) => {
      if (english) {
        const [pace, pitch] = deliveryFor(line.speaker);
        speak(
          line.en,
          'en',
          rate * pace,
          onEnd,
          (timing) => {
            onStart(index, lesson.display(line.zh), timing);
          },
          undefined,
          pitch,
          englishSpeaker(line.speaker),
        );
        return;
      }
      const text =
        lesson.voice === 'mandarin' && voice.castReady ? line.zh : lesson.display(line.zh);
      const file =
        lesson.voice === 'mandarin' && line.speaker
          ? recordings[line.speaker]?.[line.zh]
          : undefined;
      const [pace, pitch] = deliveryFor(line.speaker);
      speak(
        text,
        lesson.voice,
        file ? rate : rate * pace,
        onEnd,
        (timing) => {
          onStart(index, text, timing);
        },
        undefined,
        pitch,
        speakerId(line.speaker),
        file ? import.meta.env.BASE_URL + 'scenes/audio/' + file + '.mp3' : undefined,
      );
    },
    [voice.castReady, speak, lesson, onStart, english],
  );
  return useMemo(() => ({ ready, play, stop }), [ready, play, stop]);
}

/** The picture and the caption of a scene, following the line being said. */
function SceneStage({
  clip,
  speakers,
  scene,
  index,
  line,
  playing,
  touched,
  english,
  spoken,
  lesson,
  label,
}: {
  clip: Clip;
  speakers: readonly Speaker[];
  scene: Extract<Clip['source'], { kind: 'scene' }>['scene'];
  index: number;
  line: ClipLine | undefined;
  playing: boolean;
  touched: boolean;
  english: boolean;
  spoken: Spoken | null;
  lesson: LessonText;
  label: string;
}): JSX.Element {
  const settings = useSettings();
  const still = useReducedMotion();
  const started = spoken?.index === index;
  const wave = playing && started ? spoken.wave : null;
  const moment = useSceneLine(wave, still);
  const text = line ? lesson.display(line.zh) : '';
  const syllables = useMemo<WaveSyllable[]>(
    () =>
      wave?.syllables ??
      sounds(text, lesson).map((sound) => ({ ...readingOf(sound, lesson.kind), start: 0, end: 0 })),
    [wave, text, lesson],
  );
  const beat = line?.beat;
  const beatAt = line ? beatSyllable(line.zh, beat) : -1;
  const landed = !english && wave !== null && beatAt >= 0 && moment.reached > beatAt;
  const live: SceneLive = {
    playing,
    mouth: moment.mouth,
    wide: started ? line?.wide : undefined,
    cutaway: wave && !moment.done ? line?.cutaway : undefined,
    reading: english ? '' : (syllables[moment.syllable]?.reading ?? ''),
    face: line?.face ?? 'neutral',
    gesture: landed && !moment.done ? (beat?.gesture ?? null) : null,
    closeUp:
      landed && beat?.prop
        ? {
            prop: beat.prop,
            word: lesson.display(beat.word),
            reading: chipReading(lesson.dictionary, beat.word, lesson.kind),
            lang: lesson.markup,
          }
        : null,
  };
  return (
    <div className="scene-stage">
      <SceneArt
        scene={scene}
        speakers={speakers}
        speaking={line?.speaker ?? null}
        label={label}
        live={live}
        still={still}
      />
      {line && touched && (
        <SceneCaption
          key={`${clip.id}:${String(index)}`}
          text={text}
          syllables={syllables}
          reached={playing && !english ? moment.reached : syllables.length}
          current={wave && !english ? moment.syllable : -1}
          toneColours={settings.toneColours}
          readings={settings.romanisation === 'always'}
          lang={lesson.markup}
        />
      )}
    </div>
  );
}

function speakerOf(speakers: readonly Speaker[], line: ClipLine): Speaker | null {
  return speakers.find((one) => one.id === line.speaker) ?? null;
}

function SceneClip({
  clip,
  continuation,
  onAdvance,
}: {
  clip: Clip;
  continuation: Continuation | undefined;
  onAdvance: (id: string, settings: Continuation, english: boolean) => void;
}): JSX.Element {
  const [autoplay, setAutoplay] = useState(Boolean(continuation));
  const messages = useClipMessages();
  const t = messages.player;
  const lesson = useLessonText(clip.lang);
  const [spoken, setSpoken] = useState<Spoken | null>(null);
  const onStart = useCallback(
    (index: number, text: string, timing: SpeechTiming) => {
      setSpoken({ index, wave: waveLine(sounds(text, lesson), lesson.kind, timing) });
    },
    [lesson],
  );
  const [params, setParams] = useSearchParams();
  const languages = useMessages().voiceLanguages;
  const hasEnglish = useVoice().canSpeak('en');
  const english = hasEnglish && params.get('audio') === 'en';
  const player = useScenePlayer(lesson, english, onStart);
  const source = clip.source;
  const speakers = source.kind === 'scene' ? source.speakers : [];
  const following = nextSceneClip(clip.id);
  const collection = seriesOf(clip.id);
  const name = (line: ClipLine): string | null => {
    const speaker = speakerOf(speakers, line);
    return speaker ? `${lesson.display(speaker.zh)} · ${speaker.name}` : null;
  };

  return (
    <main className="page clip-page">
      <PageHeader
        title={
          <>
            {clip.title}{' '}
            <span className="hz" lang={lesson.markup}>
              {lesson.display(clip.zh)}
            </span>
          </>
        }
        tabTitle={clip.title}
      >
        <Link className="btn ghost small-btn" to="/clips">
          {t.allClips}
        </Link>
      </PageHeader>
      <div className="row wrap">
        {hasEnglish && (
          <label className="row tight small">
            {t.audio}
            <select
              className="btn small-btn"
              value={english ? 'en' : lesson.voice}
              onChange={(event) => {
                const next = new URLSearchParams(params);
                if (event.target.value === 'en') next.set('audio', 'en');
                else next.delete('audio');
                setSpoken(null);
                setParams(next, { replace: true });
              }}
            >
              <option value={lesson.voice}>{languages[lesson.voice]}</option>
              <option value="en">{languages.en}</option>
            </select>
          </label>
        )}
        {collection && following && (
          <label className="episode-toggle small">
            <input
              type="checkbox"
              checked={autoplay}
              onChange={(e) => {
                setAutoplay(e.target.checked);
              }}
            />
            {t.autoplay}
          </label>
        )}
        {collection && (
          <Link
            className="series-number"
            to={
              '/clips?series=' +
              collection.id +
              '&language=' +
              (clip.lang === 'zh-HK' ? 'cantonese' : 'mandarin')
            }
          >
            {collection.name} · {collection.zh} / {clip.id.split('-')[1]} →
          </Link>
        )}
      </div>
      <ClipPlayer
        clip={clip}
        player={player}
        continuation={continuation}
        advance={
          autoplay && collection && following
            ? (settings) => {
                onAdvance(following.id, settings, english);
              }
            : undefined
        }
        speakerName={name}
        stage={({ index, line, playing, touched }) =>
          source.kind === 'scene' ? (
            <SceneStage
              clip={clip}
              speakers={source.speakers}
              scene={source.scene}
              index={index}
              line={line}
              playing={playing}
              touched={touched}
              english={english}
              spoken={spoken}
              lesson={lesson}
              label={t.scene(clip.title, line ? (speakerOf(speakers, line)?.name ?? null) : null)}
            />
          ) : null
        }
        note={player.ready ? null : <p className="muted small">{t.noVoice}</p>}
        next={
          following
            ? { to: `/clips/${following.id}${english ? '?audio=en' : ''}`, title: following.title }
            : null
        }
      />
      <section className="stack tight">
        <h2 className="section-title">{messages.list.cast}</h2>
        <div className="row cast-links">
          {speakers.map((person) => (
            <Link
              key={person.id}
              className="btn"
              to={'/clips?language=both&cast=' + encodeURIComponent(person.id)}
            >
              {lesson.display(person.zh)} · {person.name}
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}

export default function ScenePage(): JSX.Element {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  // A deliberate opt-in lasts only for this run, never on a fresh visit.
  const [queued, setQueued] = useState<{ id: string; settings: Continuation } | null>(null);
  const t = useClipMessages().player;
  const clip = findSceneClip(id);
  if (!clip) {
    return (
      <main className="page narrow">
        <PageHeader title={t.notFound} />
        <p>
          <Link className="btn" to="/clips">
            {t.allClips}
          </Link>
        </p>
      </main>
    );
  }
  // Keyed so that moving to the next clip starts it afresh.
  return (
    <SceneClip
      key={clip.id}
      clip={clip}
      continuation={queued?.id === id ? queued.settings : undefined}
      onAdvance={(target, settings, english) => {
        setQueued({ id: target, settings });
        void navigate('/clips/' + target + (english ? '?audio=en' : ''), { replace: true });
      }}
    />
  );
}
