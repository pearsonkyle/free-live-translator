import { memo, type JSX } from 'react';
import { useShellMessages } from '../../app/shellMessages';
import { Link, useSearchParams } from 'react-router';
import { useSettings } from '../../app/settings';
import type { SceneClip } from '../../content/clips';
import { PageHeader, Pills } from '../../design/controls';
import { useLearnProgress, useLessonText } from '../learn/useLearn';
import { scenesFor, seriesOf, SERIES } from './clipData';
import { FileImport, MyMedia } from './media/FileImport';
import { useClipMessages } from './messages';
import { clipProgressId } from './player';
import { SeriesCover } from './SeriesCover';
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
        <SceneArt episode={clip.id} scene={clip.scene} speakers={clip.speakers} speaking={null} />
        <span className="scene-card-text">
          {seriesOf(clip.id) && (
            <span className="series-number">
              {seriesOf(clip.id)?.name} · {clip.id.split('-')[1]}
            </span>
          )}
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

function searchable(text: string): string {
  return text.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
}
export default function ClipsPage(): JSX.Element {
  const t = useClipMessages().list;
  const track = useSettings((settings) => settings.track);
  const progress = useLearnProgress();
  const [params, setParams] = useSearchParams();
  const me = useShellMessages().me;
  const person = params.get('cast');
  const query = params.get('q') ?? person ?? '';
  const term = searchable(query);
  const language = params.get('language');
  const selected =
    language === 'both' || language === 'cantonese' || language === 'mandarin' ? language : track;
  const collection = SERIES.find(
    (s) => s.id === params.get('series') && (s.id !== 'count' || selected !== 'cantonese'),
  );
  const scenes = scenesFor(selected)
    .filter((c) => !collection || collection === seriesOf(c.id))
    .filter((clip) =>
      person
        ? clip.speakers.some((s) => s.id === person)
        : [
            clip.title,
            clip.zh,
            seriesOf(clip.id)?.name ?? '',
            seriesOf(clip.id)?.zh ?? '',
            ...clip.speakers.flatMap((s) => [s.id, s.name, s.zh]),
          ].some((name) => searchable(name).includes(term)),
    );
  const change = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (key === 'q') next.delete('cast');
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };
  const group = (clip: SceneClip) => seriesOf(clip.id)?.name ?? t.level(clip.level);
  const levels = [...new Set(scenes.map(group))];

  return (
    <main className="page clips-page">
      <PageHeader title={t.title} lead={t.lead} />
      <div className="row wrap">
        <a className="btn" href="#clips-files">
          {t.yourFiles}
        </a>
        <a className="btn" href="#clips-online">
          {t.online}
        </a>
      </div>
      <section className="stack tight" aria-labelledby="clips-scenes">
        <h2 className="section-title" id="clips-scenes">
          {t.scenes}
        </h2>
        <Pills
          label={me.track}
          value={selected}
          onChange={(value) => {
            change('language', value);
          }}
          options={[
            { value: 'mandarin', label: me.mandarin },
            { value: 'cantonese', label: me.cantonese },
            { value: 'both', label: me.both },
          ]}
        />
        {/* Keep keystrokes and IME composition in the browser while route updates settle. */}
        <input
          className="tool-search"
          type="search"
          placeholder={t.find}
          aria-label={t.find}
          defaultValue={query}
          onChange={(event) => {
            change('q', event.target.value);
          }}
        />
        <div className="story-shelf">
          {SERIES.filter((s) => s.id !== 'count' || selected !== 'cantonese').map((s) => (
            <button
              key={s.id}
              type="button"
              className="series-pick"
              aria-pressed={collection === s}
              onClick={() => {
                change('series', collection === s ? '' : s.id);
              }}
            >
              <SeriesCover series={s} />
            </button>
          ))}
        </div>
        {collection && (
          <div className="row wrap">
            <strong>
              {collection.theme} · {scenes.length}
            </strong>
            <button
              type="button"
              className="btn"
              onClick={() => {
                change('series', '');
              }}
            >
              {t.scenes} ×
            </button>
          </div>
        )}
        {scenes.length === 0 && <p role="status">{t.empty}</p>}
        {levels.map((level) => (
          <section key={level} className="stack tight" aria-label={level}>
            {levels.length > 1 && <h3 className="scene-level">{level}</h3>}
            <ul className="scene-grid">
              {scenes
                .filter((clip) => group(clip) === level)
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
