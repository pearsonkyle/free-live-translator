import { useCallback, useMemo, type JSX } from 'react';
import { Link, useParams } from 'react-router';
import type { Clip, ClipLine, Speaker } from '../../content/clips';
import { PageHeader } from '../../design/controls';
import { useLessonText, type LessonText } from '../learn/useLearn';
import { useVoice } from '../words/voiceContext';
import { ClipPlayer } from './ClipPlayer';
import { findSceneClip, nextSceneClip } from './clipData';
import { useClipMessages } from './messages';
import type { LinePlayer } from './player';
import { SceneArt } from './SceneArt';

/** Scene lines are read by the device's voice, one at a time. */
function useScenePlayer(lesson: LessonText): LinePlayer {
  const voice = useVoice();
  const ready = voice.canSpeak(lesson.voice);
  const { speak, stop } = voice;
  const play = useCallback<LinePlayer['play']>(
    (line, _index, rate, onEnd) => {
      speak(lesson.display(line.zh), lesson.voice, rate, onEnd);
    },
    [speak, lesson],
  );
  return useMemo(() => ({ ready, play, stop }), [ready, play, stop]);
}

function speakerOf(speakers: readonly Speaker[], line: ClipLine): Speaker | null {
  return speakers.find((one) => one.id === line.speaker) ?? null;
}

function SceneClip({ clip }: { clip: Clip }): JSX.Element {
  const messages = useClipMessages();
  const t = messages.player;
  const lesson = useLessonText(clip.lang);
  const player = useScenePlayer(lesson);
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
        stage={({ line }) =>
          source.kind === 'scene' ? (
            <SceneArt
              scene={source.scene}
              speakers={source.speakers}
              speaking={line?.speaker ?? null}
              label={t.scene(clip.title, line ? (speakerOf(speakers, line)?.name ?? null) : null)}
            />
          ) : null
        }
        note={player.ready ? null : <p className="muted small">{t.noVoice}</p>}
        next={following ? { to: `/clips/${following.id}`, title: following.title } : null}
      />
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
