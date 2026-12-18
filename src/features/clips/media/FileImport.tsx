import { fromLibrary } from './captionMatch';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useId, useRef, useState, type JSX } from 'react';
import { Link, useNavigate } from 'react-router';
import { useSettings } from '../../../app/settings';
import { db, type MediaRow } from '../../../data/db';
import { Toggle } from '../../../design/controls';
import { fingerprint } from '../../../engines/media/fingerprint';
import { clock } from '../../../lib/clock';
import { useSpeakDeps } from '../../speak/speakDeps';
import { useClipMessages } from '../messages';
import { forgetFile, rememberFile } from './fileStore';
import {
  studyParts,
  MAX_BYTES,
  MAX_SUBTITLE_BYTES,
  bilingual,
  LIMIT_MINUTES,
  linesFromHeard,
  linesFromSubtitles,
  mediaLang,
  mediaName,
  type MediaLine,
} from './importMedia';
import { useMediaDeps } from './mediaDeps';
import { recogniseFile } from './recogniseFile';
import { translateLines } from './translateLines';

type Stage =
  | { kind: 'idle' }
  | { kind: 'needsModels' }
  | { kind: 'decoding' }
  | { kind: 'models'; percent: number }
  | { kind: 'listening'; percent: number }
  | { kind: 'translator'; percent: number }
  | { kind: 'translating'; done: number; total: number }
  | { kind: 'error'; message: string };

const RATE = 16_000;

function FileField({
  label,
  detail,
  accept,
  file,
  onFile,
}: {
  label: string;
  detail: string;
  accept: string;
  file: File | null;
  onFile: (file: File | null) => void;
}): JSX.Element {
  const id = useId();
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      <span className="muted small">{detail}</span>
      <input
        id={id}
        className="file-input"
        type="file"
        accept={accept}
        onChange={(event) => {
          onFile(event.target.files?.[0] ?? null);
        }}
      />
      {file && <span className="small">{file.name}</span>}
    </div>
  );
}

/**
 * Opening the learner's own video or recording: transcribed by the speech
 * recogniser (or read from subtitles), translated, cut into study parts, and
 * kept as a transcript on this device.
 */
export function FileImport(): JSX.Element {
  const t = useClipMessages().file;
  const deps = useMediaDeps();
  const speak = useSpeakDeps();
  const track = useSettings((settings) => settings.track);
  const navigate = useNavigate();
  const [media, setMedia] = useState<File | null>(null);
  const [subtitles, setSubtitles] = useState<File | null>(null);
  const [keep, setKeep] = useState(false);
  const [translate, setTranslate] = useState(true);
  const [stage, setStage] = useState<Stage>({ kind: 'idle' });
  const consent = useRef<(() => void) | null>(null);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const show = (next: Stage): void => {
    if (alive.current) {
      setStage(next);
    }
  };

  const run = async (file: File): Promise<void> => {
    if (file.size > MAX_BYTES || (subtitles && subtitles.size > MAX_SUBTITLE_BYTES)) {
      show({ kind: 'error', message: t.detail });
      return;
    }
    const limit = LIMIT_MINUTES;
    let duration = await deps.probeDuration(file);
    if (duration !== null && (!Number.isFinite(duration) || duration > limit * 60)) {
      show({ kind: 'error', message: t.tooLong(limit) });
      return;
    }
    const id = await fingerprint(file);

    const existing = await db().media.get(id);
    if (existing && !subtitles && (!translate || existing.lines.every((l) => l.translation))) {
      rememberFile(id, file);
      if (keep && !existing.stored && (await deps.files.save(id, file))) {
        await db().media.put({ ...existing, stored: true, updatedAt: clock.now() });
      }
      void navigate(`/clips/file/${id}`);
      return;
    }

    let lines: MediaLine[];

    if (existing && !subtitles) {
      lines = existing.lines;
      duration ??= existing.durationSec;
    } else if (subtitles) {
      lines = linesFromSubtitles(await subtitles.text());
      if (lines.some((l) => l.end > limit * 60)) {
        show({ kind: 'error', message: t.tooLong(limit) });
        return;
      }
      if (duration === null) {
        duration = (await deps.decodeAudio(file)).length / RATE;
        if (duration > limit * 60) {
          show({ kind: 'error', message: t.tooLong(limit) });
          return;
        }
      }
      if (lines.length === 0) {
        show({ kind: 'error', message: t.noLines });
        return;
      }
    } else {
      if (!(await speak.hasSpeechModels())) {
        show({ kind: 'needsModels' });
        await new Promise<void>((resolve) => {
          consent.current = resolve;
        });
      }
      show({ kind: 'decoding' });
      const samples = await deps.decodeAudio(file);
      const seconds = samples.length / RATE;
      duration ??= seconds;
      if (seconds > limit * 60) {
        show({ kind: 'error', message: t.tooLong(limit) });
        return;
      }
      show({ kind: 'models', percent: 0 });
      const heard = await recogniseFile(speak.createRecogniser(), speak.speechBaseUrl, samples, {
        onLoading: (percent) => {
          show(percent >= 100 ? { kind: 'listening', percent: 0 } : { kind: 'models', percent });
        },
        onHeard: (one) => {
          show({
            kind: 'listening',
            percent: Math.min(99, Math.round((100 * one.end) / Math.max(1, seconds))),
          });
        },
      });
      lines = linesFromHeard(heard);
      if (lines.length === 0) {
        show({ kind: 'error', message: t.noSpeech });
        return;
      }
    }

    const lang = mediaLang(
      track,
      lines.map((l) => l.text),
    );
    if (translate) lines = lines.map((line) => fromLibrary(line, lang));
    if (translate && lines.some((line) => line.translation === '')) {
      show({ kind: 'translator', percent: 0 });
      const worker = deps.createTranslator();
      try {
        const total = lines.length;
        const texts = await translateLines(
          worker,
          deps.translationBaseUrl,
          lines.map((line) => (line.translation ? '' : line.text)),
          {
            target: track === 'cantonese' ? 'cantonese' : 'mandarin',
            onLoading: (percent) => {
              show({ kind: 'translator', percent });
            },
            onDone: (done) => {
              show({ kind: 'translating', done: Math.min(total, done), total });
            },
          },
        );
        lines = lines.map((line, i) => bilingual(line, texts[i] ?? ''));
      } catch {
        // The lines stay untranslated; the player says so.
      } finally {
        worker.terminate();
      }
    }

    rememberFile(id, file);
    const stored = existing?.stored || (keep && (await deps.files.save(id, file)));
    const now = clock.now();
    await db().media.put({
      id,
      name: mediaName(file.name),
      durationSec: duration,
      lang,
      lines,
      stored,
      createdAt: now,
      updatedAt: now,
    });
    void navigate(`/clips/file/${id}`);
  };

  const busy = stage.kind !== 'idle' && stage.kind !== 'error';

  const status = ((): string => {
    switch (stage.kind) {
      case 'decoding':
        return t.decoding;
      case 'models':
        return t.loadingModels(stage.percent);
      case 'listening':
        return t.listening(stage.percent);
      case 'translator':
        return t.loadingTranslator(stage.percent);
      case 'translating':
        return t.translating(stage.done, stage.total);
      case 'error':
        return stage.message;
      case 'idle':
      case 'needsModels':
        return '';
    }
  })();

  const percent =
    stage.kind === 'models' || stage.kind === 'listening' || stage.kind === 'translator'
      ? stage.percent
      : stage.kind === 'translating'
        ? Math.round((100 * stage.done) / Math.max(1, stage.total))
        : null;

  return (
    <div className="panel stack file-import">
      <FileField
        label={t.open}
        detail={t.detail}
        accept="video/*,audio/*"
        file={media}
        onFile={(file) => {
          setMedia(file);
          setStage({ kind: 'idle' });
        }}
      />
      <FileField
        label={t.subtitles}
        detail={t.subtitlesDetail}
        accept=".srt,.vtt,text/vtt"
        file={subtitles}
        onFile={setSubtitles}
      />
      <Toggle label={t.keep} detail={t.keepDetail} checked={keep} onChange={setKeep} />
      <Toggle
        label={t.translate}
        detail={t.translateDetail}
        checked={translate}
        onChange={setTranslate}
      />
      {stage.kind === 'needsModels' ? (
        <div className="stack tight">
          <p className="muted small">{t.needsModels}</p>
          <button
            type="button"
            className="btn primary"
            onClick={() => {
              consent.current?.();
              consent.current = null;
            }}
          >
            {t.download}
          </button>
        </div>
      ) : (
        <button
          type="button"
          className="btn primary"
          disabled={!media || busy}
          onClick={() => {
            if (!media) {
              return;
            }
            setStage({ kind: 'decoding' });
            run(media).catch(() => {
              show({ kind: 'error', message: t.failed });
            });
          }}
        >
          {t.start}
        </button>
      )}
      <div role="status" className="stack tight">
        {status !== '' && (
          <p className={stage.kind === 'error' ? 'clip-error' : 'muted small'}>{status}</p>
        )}
        {percent !== null && (
          <span className="meter" aria-hidden="true">
            <span style={{ width: `${String(percent)}%` }} />
          </span>
        )}
      </div>
    </div>
  );
}

/** The transcripts kept on this device, newest first. */
export function MyMedia(): JSX.Element | null {
  const t = useClipMessages().file;
  const deps = useMediaDeps();
  const rows = useLiveQuery(() => db().media.orderBy('createdAt').reverse().toArray());
  if (!rows || rows.length === 0) {
    return null;
  }
  const remove = async (row: MediaRow): Promise<void> => {
    forgetFile(row.id);
    await deps.files.remove(row.id);
    await db().media.delete(row.id);
  };
  return (
    <ul className="link-list panel flush">
      {rows.map((row) => (
        <li key={row.id} className="media-row">
          <Link className="link-row" to={`/clips/file/${row.id}`}>
            <span className="stack tight">
              <span className="field-label">{row.name}</span>
              <span className="row tight">
                <span className="muted small">
                  {t.length(
                    Math.max(1, Math.round(row.durationSec / 60)),
                    studyParts(row.lines).length,
                  )}
                </span>
                {row.stored && <span className="chip">{t.kept}</span>}
              </span>
            </span>
          </Link>
          <button
            type="button"
            className="btn ghost small-btn"
            aria-label={`${t.remove}: ${row.name}`}
            onClick={() => {
              void remove(row);
            }}
          >
            {t.remove}
          </button>
        </li>
      ))}
    </ul>
  );
}
