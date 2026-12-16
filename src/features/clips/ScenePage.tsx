import { deliveryFor } from './cast';
import { useCallback, useMemo, useState, type JSX } from 'react';
import { Link, useParams } from 'react-router';
import { useReducedMotion } from '../../app/motion';
import { useSettings } from '../../app/settings';
import type { Clip, ClipLine, Speaker } from '../../content/clips';
import { PageHeader } from '../../design/controls';
import { speechChars } from '../../engines/align/align';
import { useLessonText, type LessonText } from '../learn/useLearn';
import { lineSounds } from '../speak/shadowLines';
import { readingOf, waveLine, type WaveLine, type WaveSyllable } from '../talk/waveLine';
import { useVoice, type SpeechTiming } from '../words/voiceContext';
import { ClipPlayer } from './ClipPlayer';
import { chipReading } from './player';
import { findSceneClip, nextSceneClip } from './clipData';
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

/** Scene lines are read by the device's voice, one at a time. */
function useScenePlayer(
  lesson: LessonText,
  onStart: (index: number, text: string, timing: SpeechTiming) => void,
): LinePlayer {
  const voice = useVoice();
  const ready = voice.canSpeak(lesson.voice);
  const { speak, stop } = voice;
  const play = useCallback<LinePlayer['play']>(
    (line, index, rate, onEnd) => {
      const text = lesson.display(line.zh);
      const [pace, pitch] = deliveryFor(line.speaker);
      speak(
        text,
        lesson.voice,
        rate * pace,
        onEnd,
        (timing) => {
          onStart(index, text, timing);
        },
        undefined,
        pitch,
      );
    },
    [speak, lesson, onStart],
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
  spoken: Spoken | null;
  lesson: LessonText;
  label: string;
}): JSX.Element {
  const settings = useSettings();
  const still = useReducedMotion();
  const wave = spoken?.index === index ? spoken.wave : null;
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
  const landed = wave !== null && beatAt >= 0 && moment.reached > beatAt;
  const live: SceneLive = {
    playing,
    mouth: moment.mouth,
    reading: syllables[moment.syllable]?.reading ?? '',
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
    <div className={playing ? 'scene-stage is-speaking' : 'scene-stage'}>
      <SceneArt
        scene={scene}
        speakers={speakers}
        speaking={line?.speaker ?? null}
        label={label}
        live={live}
        still={still}
      />
      {line && (
        <SceneCaption
          key={`${clip.id}:${String(index)}`}
          text={text}
          syllables={syllables}
          reached={wave ? moment.reached : 0}
          current={wave ? moment.syllable : -1}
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

function SceneClip({ clip }: { clip: Clip }): JSX.Element {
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
  const player = useScenePlayer(lesson, onStart);
  const source = clip.source;
  const speakers = source.kind === 'scene' ? source.speakers : [];
  const following = nextSceneClip(clip.id);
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
      <ClipPlayer
        clip={clip}
        player={player}
        speakerName={name}
        stage={({ index, line, playing }) =>
          source.kind === 'scene' ? (
            <SceneStage
              clip={clip}
              speakers={source.speakers}
              scene={source.scene}
              index={index}
              line={line}
              playing={playing}
              spoken={spoken}
              lesson={lesson}
              label={t.scene(clip.title, line ? (speakerOf(speakers, line)?.name ?? null) : null)}
            />
          ) : null
        }
        note={player.ready ? null : <p className="muted small">{t.noVoice}</p>}
        next={following ? { to: `/clips/${following.id}`, title: following.title } : null}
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
  return <SceneClip key={clip.id} clip={clip} />;
}
