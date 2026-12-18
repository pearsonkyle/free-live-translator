import { CaptionEditor } from './CaptionEditor';
import { clock } from '../../../lib/clock';
import { StudyPlan } from './StudyPlan';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useState, type JSX } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import type { Clip } from '../../../content/clips';
import type { LessonLang } from '../../../content/course';
import { db, type MediaRow } from '../../../data/db';
import { PageHeader, Pills } from '../../../design/controls';
import { studyParts } from './importMedia';
import { fingerprint } from '../../../engines/media/fingerprint';
import { ClipPlayer } from '../ClipPlayer';
import { useClipMessages } from '../messages';
import type { LinePlayer } from '../player';
import { elementLinePlayer } from './elementPlayer';
import { openedFile, rememberFile } from './fileStore';
import { useMediaDeps } from './mediaDeps';
import '../clips.css';

type Loaded<T> = T | 'loading';

/** The file itself: opened again just now, opened during this visit, or kept on this device. */
function useMediaFile(row: MediaRow): [Loaded<Blob | null>, (file: Blob) => void] {
  const deps = useMediaDeps();
  const [reopened, setReopened] = useState<Blob | null>(null);
  const [kept, setKept] = useState<{ id: string; file: Blob | null } | null>(null);
  const opened = openedFile(row.id);
  const needsStore = row.stored && !opened;
  useEffect(() => {
    if (!needsStore) {
      return undefined;
    }
    let cancelled = false;
    const done = (file: Blob | null): void => {
      if (!cancelled) {
        setKept({ id: row.id, file });
      }
    };
    deps.files.load(row.id).then(done, () => {
      done(null);
    });
    return () => {
      cancelled = true;
    };
  }, [row.id, needsStore, deps]);
  const fromStore = needsStore ? (kept?.id === row.id ? kept.file : 'loading') : null;
  return [reopened ?? opened ?? fromStore, setReopened];
}

function Reopen({ id, onFile }: { id: string; onFile: (file: Blob) => void }): JSX.Element {
  const t = useClipMessages().file;
  const [wrong, setWrong] = useState(false);
  return (
    <div className="clip-reopen stack tight">
      <label className="field-label" htmlFor="clip-reopen">
        {t.reopen}
      </label>
      <span className="muted small">{t.reopenDetail}</span>
      <input
        id="clip-reopen"
        className="file-input"
        type="file"
        accept="video/*,audio/*"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (!file) {
            return;
          }
          void fingerprint(file).then((found) => {
            if (found === id) {
              rememberFile(id, file);
              setWrong(false);
              onFile(file);
            } else {
              setWrong(true);
            }
          });
        }}
      />
      {wrong && <p className="clip-error">{t.differentFile}</p>}
    </div>
  );
}

function FileClip({ row }: { row: MediaRow }): JSX.Element {
  const messages = useClipMessages();
  const t = messages.file;
  const [params, setParams] = useSearchParams();
  const parts = useMemo(() => studyParts(row.lines), [row.lines]);
  const requested = Number(params.get('part') ?? '1');
  const part =
    Number.isInteger(requested) && requested >= 1 && requested <= parts.length ? requested : 1;
  const [file, setFile] = useMediaFile(row);
  const [failed, setFailed] = useState(false);
  const [video, setVideo] = useState<HTMLVideoElement | null>(null);
  const [canPlay, setCanPlay] = useState(false);
  // Create and revoke in the same effect so a development remount or
  // part change never hands the player an already revoked URL.
  useEffect(() => {
    if (!video || !file || file === 'loading') return;
    const url = URL.createObjectURL(file);
    video.setAttribute('src', url);
    return () => {
      video.removeAttribute('src');
      URL.revokeObjectURL(url);
    };
  }, [video, file]);
  const [audioOnly, setAudioOnly] = useState(false);
  const lang: LessonLang = row.lang === 'zh-HK' ? 'zh-HK' : 'zh-Hans';

  const clip = useMemo<Clip>(
    () => ({
      id: `file:${row.id}:${String(part)}`,
      title: row.name,
      zh: '',
      lang,
      source: { kind: 'file', mediaId: row.id, part },
      lines: (parts[part - 1] ?? []).map((line) => ({
        zh: line.text,
        en: line.translation,
        start: line.start,
        end: line.end,
      })),
    }),
    [row, parts, part, lang],
  );

  const controls = useMemo(() => elementLinePlayer(() => video), [video]);
  const player = useMemo<LinePlayer>(
    () => ({ ready: canPlay, play: controls.play, stop: controls.stop }),
    [canPlay, controls],
  );

  return (
    <main className="page clip-page">
      <PageHeader title={row.name}>
        <Link className="btn ghost small-btn" to="/clips">
          {messages.player.allClips}
        </Link>
      </PageHeader>
      {parts.length > 1 && (
        <div className="row tight">
          <span className="mono-label">{t.parts}</span>
          <Pills
            label={t.parts}
            value={part}
            options={parts.map((_lines, i) => ({ value: i + 1, label: String(i + 1) }))}
            onChange={(value) => {
              setParams({ part: String(value) });
            }}
          />
        </div>
      )}
      {clip.lines.length > 0 && (
        <ClipPlayer
          key={clip.id}
          clip={clip}
          player={player}
          stage={() =>
            file && file !== 'loading' ? (
              <video
                ref={setVideo}
                className={audioOnly ? 'audio-only' : undefined}
                onError={() => {
                  setCanPlay(false);
                  setFailed(true);
                }}
                onLoadStart={() => {
                  setCanPlay(false);
                }}
                playsInline
                preload="auto"
                aria-label={row.name}
                onLoadedMetadata={(event) => {
                  setFailed(false);
                  setAudioOnly(event.currentTarget.videoWidth === 0);
                  setCanPlay(true);
                }}
              />
            ) : file === 'loading' ? null : (
              <Reopen id={row.id} onFile={setFile} />
            )
          }
          note={
            failed ? (
              <p role="alert">{t.failed}</p>
            ) : clip.lines.some((line) => line.en === '') ? (
              <p className="muted small">{t.translationMissing}</p>
            ) : null
          }
          next={
            part < parts.length
              ? {
                  to: `/clips/file/${row.id}?part=${String(part + 1)}`,
                  title: t.part(part + 1, parts.length),
                }
              : null
          }
        />
      )}
      <StudyPlan lines={parts[part - 1] ?? []} />
      <CaptionEditor
        key={`edit-${clip.id}`}
        lines={parts[part - 1] ?? []}
        lang={lang}
        save={async (line, change, language) => {
          const index = row.lines.indexOf(line);
          if (index < 0) throw new Error('Line changed');
          const changed = await db().media.update(row.id, (current) => {
            const cue = current.lines[index];
            if (
              !cue ||
              cue.start !== line.start ||
              cue.end !== line.end ||
              cue.text !== line.text ||
              cue.translation !== line.translation
            )
              throw new Error('Line changed');
            current.lines[index] = change;
            current.lang = language;
            current.updatedAt = clock.now();
          });
          if (!changed) throw new Error('Transcript removed');
        }}
      />
    </main>
  );
}

export default function FilePage(): JSX.Element {
  const { id = '' } = useParams();
  const t = useClipMessages().player;
  const row = useLiveQuery(async () => (await db().media.get(id)) ?? null, [id], 'loading');
  if (row === 'loading') {
    return <main className="page" aria-busy="true" />;
  }
  if (!row) {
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
  return <FileClip key={row.id} row={row} />;
}
