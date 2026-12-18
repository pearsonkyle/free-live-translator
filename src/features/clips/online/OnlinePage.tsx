import { CaptionEditor } from '../media/CaptionEditor';
import { fromLibrary } from '../media/captionMatch';
import type { LessonLang } from '../../../content/course';
import { StudyPlan } from '../media/StudyPlan';
import { translateLines } from '../media/translateLines';
import { studyParts, bilingual, MAX_SUBTITLE_BYTES } from '../media/importMedia';
import { useCallback, useEffect, useId, useMemo, useState, type JSX } from 'react';
import { Link } from 'react-router';
import { useSettings } from '../../../app/settings';
import type { Clip } from '../../../content/clips';
import { PageHeader, Toggle } from '../../../design/controls';
import { ClipPlayer } from '../ClipPlayer';
import { elementLinePlayer } from '../media/elementPlayer';
import { linesFromSubtitles, mediaLang, type MediaLine } from '../media/importMedia';
import { useMediaDeps } from '../media/mediaDeps';
import { useClipMessages } from '../messages';
import type { LinePlayer } from '../player';
import { useListenAlong } from './useListenAlong';
import {
  embedHost,
  embedUrl,
  parseVideoLink,
  siteName,
  watchUrl,
  type VideoLink,
} from './videoLink';
import { YouTubeControl } from './youtube';
import '../clips.css';

/**
 * Where the site is cross-origin isolated, an embedded page from another
 * site shows only in an iframe without credentials, which only some
 * browsers have.
 */
function canEmbed(): boolean {
  return (
    !globalThis.crossOriginIsolated ||
    (typeof HTMLIFrameElement !== 'undefined' && 'credentialless' in HTMLIFrameElement.prototype)
  );
}

function LinkForm({ onLink }: { onLink: (link: VideoLink) => void }): JSX.Element {
  const t = useClipMessages().online;
  const id = useId();
  const [text, setText] = useState('');
  const [bad, setBad] = useState(false);
  return (
    <form
      className="panel stack tight"
      onSubmit={(event) => {
        event.preventDefault();
        const link = parseVideoLink(text);
        setBad(link === null);
        if (link) {
          onLink(link);
        }
      }}
    >
      <label className="field-label" htmlFor={id}>
        {t.link}
      </label>
      <div className="row tight">
        <input
          id={id}
          className="input grow"
          type="url"
          inputMode="url"
          placeholder={t.linkLabel}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setBad(false);
          }}
        />
        <button type="submit" className="btn" disabled={text.trim() === ''}>
          {t.show}
        </button>
      </div>
      {bad && <p className="clip-error">{t.badLink}</p>}
    </form>
  );
}

function OnlineVideo({ link }: { link: VideoLink }): JSX.Element {
  const messages = useClipMessages();
  const t = messages.online;
  const media = useMediaDeps();
  const track = useSettings((settings) => settings.track);
  const site = siteName(link);
  const [consented, setConsented] = useState(false);
  const [frame, setFrame] = useState<HTMLIFrameElement | null>(null);
  const [connected, setConnected] = useState(false);
  const [subtitleLines, setSubtitleLines] = useState<readonly MediaLine[]>([]);
  const embeddable = canEmbed();
  const subtitlesId = useId();

  const control = useMemo(
    () =>
      link.provider === 'youtube' && frame ? new YouTubeControl(() => frame.contentWindow) : null,
    [link.provider, frame],
  );

  // Ask the player to report until it answers; then follow its messages.
  useEffect(() => {
    if (!control) {
      return undefined;
    }
    const onMessage = (event: MessageEvent): void => {
      if (event.source === frame?.contentWindow && control.receive(event.origin, event.data)) {
        setConnected(control.connected);
      }
    };
    window.addEventListener('message', onMessage);
    control.listen();
    let tries = 0;
    const timer = window.setInterval(() => {
      tries += 1;
      if (control.connected || tries > 40) {
        window.clearInterval(timer);
      } else {
        control.listen();
      }
    }, 300);
    return () => {
      window.removeEventListener('message', onMessage);
      window.clearInterval(timer);
    };
  }, [control, frame]);

  const videoTime = useCallback(() => control?.currentTime ?? 0, [control]);
  const listener = useListenAlong(videoTime);

  const [part, setPart] = useState(0);
  const [version, bump] = useState(0);
  const [completed, setCompleted] = useState(0);
  const [working, setWorking] = useState(false);
  const [problem, setProblem] = useState('');
  const source = subtitleLines.length > 0 ? subtitleLines : listener.lines;
  const [translated, setTranslated] = useState<{
    source: readonly MediaLine[];
    lines: readonly MediaLine[];
    lang: LessonLang;
  } | null>(null);
  const transcript = translated?.source === source ? translated.lines : source;
  const listening = listener.status === 'listening' || listener.status === 'loading';
  const parts = useMemo(() => studyParts(transcript), [transcript]);
  const lines = listening ? transcript : (parts[part] ?? transcript);
  const lang =
    translated?.source === source
      ? translated.lang
      : mediaLang(
          track,
          transcript.map((l) => l.text),
        );
  const translate = async () => {
    setCompleted(0);
    setWorking(true);
    setProblem('');
    try {
      const prepared = transcript.map((l) => fromLibrary(l, lang));
      if (prepared.every((l) => l.translation)) {
        setTranslated({ source, lines: prepared, lang });
        return;
      }
      const worker = media.createTranslator();
      try {
        const results = await translateLines(
          worker,
          media.translationBaseUrl,
          prepared.map((line) => (line.translation ? '' : line.text)),
          { target: track === 'cantonese' ? 'cantonese' : 'mandarin', onDone: setCompleted },
        );
        const next = prepared.map((line, i) => bilingual(line, results[i] ?? ''));
        setTranslated({ source, lines: next, lang });
        if (next.some((line) => !line.translation)) setProblem(messages.file.translationMissing);
      } finally {
        worker.terminate();
      }
    } catch {
      setProblem(messages.file.translationMissing);
    } finally {
      setWorking(false);
    }
  };
  const clip = useMemo<Clip>(
    () => ({
      id: `online:${link.provider}:${link.video}:${String(version)}:${String(part)}`,
      title: site,
      zh: '',
      lang,
      source: { kind: 'embed', provider: link.provider, video: link.video },
      lines: lines.map((line) => ({
        zh: line.text,
        en: line.translation,
        start: line.start,
        end: line.end,
      })),
    }),
    [link, site, lang, lines, part, version],
  );

  const controls = useMemo(() => elementLinePlayer(() => control), [control]);
  const player = useMemo<LinePlayer>(
    () => ({ ready: connected, play: controls.play, stop: controls.stop }),
    [connected, controls],
  );

  const outside = (
    <a
      className="btn ghost small-btn"
      href={watchUrl(link)}
      target="_blank"
      rel="noopener noreferrer"
    >
      {t.openOutside(site)}
    </a>
  );

  if (!consented) {
    return (
      <section className="panel stack tight online-consent">
        <span className="chip online-badge">{t.badge(site)}</span>
        <p>{embeddable ? t.consent(embedHost(link)) : t.isolated(site)}</p>
        <div className="row tight">
          {embeddable && (
            <button
              type="button"
              className="btn primary"
              onClick={() => {
                setConsented(true);
              }}
            >
              {t.agree}
            </button>
          )}
          {outside}
        </div>
      </section>
    );
  }

  return (
    <>
      <div className="row tight">
        <span className="chip online-badge">{t.badge(site)}</span>
        {outside}
      </div>
      {!listening && parts.length > 1 && (
        <div className="row wrap">
          {parts.map((_, i) => (
            <button
              type="button"
              key={i}
              className="btn"
              aria-pressed={i === part}
              onClick={() => {
                setPart(i);
              }}
            >
              {messages.file.part(i + 1, parts.length)}
            </button>
          ))}
        </div>
      )}
      <ClipPlayer
        clip={clip}
        player={player}
        empty={t.noLines}
        stage={() => (
          <iframe
            ref={setFrame}
            className="online-frame"
            src={embedUrl(link, window.location.origin)}
            title={site}
            allow="encrypted-media; picture-in-picture; fullscreen"
            referrerPolicy="strict-origin-when-cross-origin"
            sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
            {...{ credentialless: true }}
          />
        )}
        note={link.provider === 'bilibili' ? <p className="muted small">{t.manual}</p> : null}
      />

      {!listening && <StudyPlan lines={lines} />}
      {!listening && !working && (
        <CaptionEditor
          key={clip.id}
          lines={lines}
          lang={lang}
          session
          save={(line, change, language) => {
            setTranslated({
              source,
              lang: language,
              lines: transcript.map((item) => (item === line ? change : item)),
            });
            return Promise.resolve();
          }}
        />
      )}
      {!listening && transcript.some((line) => !line.translation) && (
        <button
          type="button"
          className="btn"
          disabled={working}
          onClick={() => {
            void translate();
          }}
        >
          {working ? messages.file.translating(completed, source.length) : messages.file.translate}
        </button>
      )}
      {problem && <p role="alert">{problem}</p>}
      <section className="panel stack tight" aria-labelledby={`${subtitlesId}-title`}>
        <h2 className="field-label" id={`${subtitlesId}-title`}>
          {t.subtitles}
        </h2>
        <label className="muted small" htmlFor={subtitlesId}>
          {t.subtitlesDetail}
        </label>
        <input
          disabled={listening || working}
          id={subtitlesId}
          className="file-input"
          type="file"
          accept=".srt,.vtt,text/vtt"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (!file) {
              return;
            }
            if (file.size > MAX_SUBTITLE_BYTES) {
              setProblem(messages.file.detail);
              return;
            }
            void file
              .text()
              .then((content) => {
                const cues = linesFromSubtitles(content);
                if (!cues.length) {
                  setProblem(messages.file.noLines);
                  return;
                }
                if (cues.some((l) => l.end - (cues[0]?.start ?? 0) > 300)) {
                  setProblem(messages.file.tooLong(5));
                  return;
                }
                setProblem('');
                setPart(0);
                bump((n) => n + 1);
                setSubtitleLines(cues);
              })
              .catch(() => {
                setProblem(messages.file.failed);
              });
          }}
        />
      </section>

      <section className="panel stack tight" aria-labelledby={`${subtitlesId}-listen`}>
        <h2 className="field-label" id={`${subtitlesId}-listen`}>
          {t.listen}
        </h2>
        <p className="muted small">{t.listenDetail}</p>
        {listener.status === 'needsModels' ? (
          <div className="stack tight">
            <p className="muted small">{messages.file.needsModels}</p>
            <button type="button" className="btn primary" onClick={listener.download}>
              {messages.file.download}
            </button>
          </div>
        ) : listening ? (
          <button type="button" className="btn" onClick={listener.stop}>
            {t.stopListening}
          </button>
        ) : (
          <div className="row tight">
            <button
              type="button"
              className="btn"
              onClick={() => {
                setPart(0);
                bump((n) => n + 1);
                setSubtitleLines([]);
                listener.start('mic');
              }}
            >
              {t.listenMic}
            </button>
            {media.canCaptureTab() && (
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setPart(0);
                  bump((n) => n + 1);
                  setSubtitleLines([]);
                  listener.start('tab');
                }}
              >
                {t.listenTab}
              </button>
            )}
          </div>
        )}
        <p role="status" className="muted small">
          {listener.status === 'loading'
            ? t.loadingListener(listener.percent)
            : listener.status === 'listening'
              ? t.listeningNow
              : listener.status === 'failed'
                ? t.listenFailed
                : ''}
        </p>
      </section>
    </>
  );
}

/**
 * Online video, only once the learner has allowed it: a YouTube or Bilibili
 * link, loaded after a consent step that says which site it contacts.
 */
export default function OnlinePage(): JSX.Element {
  const messages = useClipMessages();
  const t = messages.online;
  const allowed = useSettings((settings) => settings.allowOnlineVideo);
  const update = useSettings((settings) => settings.update);
  const [link, setLink] = useState<VideoLink | null>(null);

  return (
    // While it is off the page is a short note and a switch, so one narrow column.
    <main className={allowed ? 'page clip-page' : 'page narrow clip-page'}>
      <PageHeader title={t.title}>
        <Link className="btn ghost small-btn" to="/clips">
          {messages.player.allClips}
        </Link>
      </PageHeader>
      {allowed ? (
        <>
          <p className="muted small">{t.allowedHere}</p>
          <LinkForm onLink={setLink} />
          {link && <OnlineVideo key={`${link.provider}:${link.video}`} link={link} />}
        </>
      ) : (
        <>
          <section className="panel stack">
            <p>{t.off}</p>
            <Toggle
              label={t.turnOn}
              checked={false}
              onChange={(checked) => {
                update({ allowOnlineVideo: checked });
              }}
            />
          </section>
          <section className="stack tight" aria-labelledby="online-how">
            <h2 className="section-title" id="online-how">
              {t.howTitle}
            </h2>
            <ol className="panel online-how">
              {t.how.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
            <p className="muted small">{t.meanwhile}</p>
          </section>
        </>
      )}
    </main>
  );
}
