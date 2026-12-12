import { memo, type JSX } from 'react';
import { Link } from 'react-router';
import { useSettings } from '../../app/settings';
import type { SceneClip } from '../../content/clips';
import { PageHeader } from '../../design/controls';
import { useLearnProgress, useLessonText } from '../learn/useLearn';
import { scenesFor } from './clipData';
import { FileImport, MyMedia } from './media/FileImport';
import { useClipMessages } from './messages';
import { clipProgressId } from './player';
import { SceneArt } from './scene/SceneArt';
import './clips.css';

/** Memoised: the page re-renders as progress and imports change, and each card is a whole drawing. */
const SceneCard = memo(function SceneCard({
  clip,
  done,
}: {
  clip: SceneClip;
  done: boolean;
}): JSX.Element {
  const t = useClipMessages().list;
  const lesson = useLessonText(clip.lang);
  return (
    <li>
      <Link className="scene-card" to={`/clips/${clip.id}`}>
        <SceneArt scene={clip.scene} speakers={clip.speakers} speaking={null} />
        <span className="scene-card-text">
          <span className="field-label">
            {clip.title}{' '}
            <span className="hz" lang={lesson.markup}>
              {lesson.display(clip.zh)}
            </span>
          </span>
          <span className="row tight">
            <span className="muted small">{t.lines(clip.lines.length)}</span>
            {done && <span className="chip mastered">{t.done}</span>}
          </span>
        </span>
      </Link>
    </li>
  );
});

export default function ClipsPage(): JSX.Element {
  const t = useClipMessages().list;
  const track = useSettings((settings) => settings.track);
  const progress = useLearnProgress();
  const scenes = scenesFor(track);
  const levels = [...new Set(scenes.map((clip) => clip.level))];

  return (
    <main className="page clips-page">
      <PageHeader title={t.title} lead={t.lead} />
      <section className="stack tight" aria-labelledby="clips-scenes">
        <h2 className="section-title" id="clips-scenes">
          {t.scenes}
        </h2>
        {levels.map((level) => (
          <section key={level} className="stack tight" aria-label={t.level(level)}>
            {levels.length > 1 && <h3 className="scene-level">{t.level(level)}</h3>}
            <ul className="scene-grid">
              {scenes
                .filter((clip) => clip.level === level)
                .map((clip) => (
                  <SceneCard
                    key={clip.id}
                    clip={clip}
                    done={progress.rows.get(clipProgressId(clip.id))?.status === 'done'}
                  />
                ))}
            </ul>
          </section>
        ))}
      </section>
      <section className="stack tight" aria-labelledby="clips-files">
        <h2 className="section-title" id="clips-files">
          {t.yourFiles}
        </h2>
        <p className="muted">{t.yourFilesDetail}</p>
        <MyMedia />
        <FileImport />
      </section>
      <section className="stack tight" aria-labelledby="clips-online">
        <h2 className="section-title" id="clips-online">
          {t.online}
        </h2>
        <ul className="link-list panel flush">
          <li>
            <Link className="link-row" to="/clips/online">
              <span className="stack tight">
                <span className="field-label">{t.online}</span>
                <span className="muted small">{t.onlineDetail}</span>
              </span>
              <span className="chip online-badge">{t.onlineBadge}</span>
            </Link>
          </li>
        </ul>
      </section>
    </main>
  );
}
