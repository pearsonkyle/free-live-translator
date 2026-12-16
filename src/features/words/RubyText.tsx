import { useMemo, useRef, type JSX, type PointerEvent as ReactPointerEvent } from 'react';
import { useSettings } from '../../app/settings';
import type { Dictionary } from '../../engines/dictionary/dictionary';
import { segment, type Token } from '../../engines/dictionary/segment';
import { displayPinyin, readingKind, readingsFor, type ReadingKind } from './reading';
import type { WordStatus } from './saved';
import { useWords } from './wordsContext';

export interface WordPreview {
  meaning: (word: string) => string;
  show: (word: string | null) => void;
}

const LONG_PRESS_MS = 450;
const MOVE_TOLERANCE = 10;

/**
 * Chinese text split into words. Each word is a button that opens the word
 * sheet; a long press (or right click) on a character enlarges it. Readings,
 * tone colours and status underlines follow the learner's settings.
 */
export function RubyText({
  text,
  dictionary,
  statuses,
  source,
  sentence,
  translation,
  lang,
  readingsVisible,
  replayBeforeOpen,
  onOpenWord,
  preview,
  kind: kindOverride,
}: {
  text: string;
  dictionary: Dictionary;
  statuses?: ReadonlyMap<string, WordStatus> | undefined;
  source: string;
  /** The line to show as "Words in this line"; the text itself by default. */
  sentence?: string | undefined;
  translation?: string | undefined;
  lang: string;
  preview?: WordPreview | undefined;
  /** Leave the animated speaker visible until a clip word finishes. */
  replayBeforeOpen?: ((word: string, offset: number, open: () => void) => void) | undefined;
  /** Called before the sheet opens, e.g. to pause reading aloud. */
  readingsVisible?: boolean | undefined;
  onOpenWord?: (() => void) | undefined;
  /** Pinyin or Jyutping regardless of the learner's track, e.g. in a Cantonese lesson. */
  kind?: ReadingKind | undefined;
}): JSX.Element {
  const settings = useSettings();
  const words = useWords();
  const tokens = useMemo(() => segment(text, dictionary), [text, dictionary]);
  const press = useRef<{ timer: number; x: number; y: number; fired: boolean } | null>(null);
  const kind = kindOverride ?? readingKind(settings.track);
  const showReadings = readingsVisible ?? settings.romanisation === 'always';
  const underline = settings.statusUnderlines;

  const cancelPress = (): void => {
    if (press.current) {
      window.clearTimeout(press.current.timer);
    }
  };

  const charAt = (target: EventTarget | null): string | null => {
    const element = target instanceof Element ? target.closest('[data-char]') : null;
    return element?.getAttribute('data-char') ?? null;
  };

  const onPointerDown = (event: ReactPointerEvent): void => {
    cancelPress();
    const char = charAt(event.target);
    const state = { timer: 0, x: event.clientX, y: event.clientY, fired: false };
    if (char !== null) {
      state.timer = window.setTimeout(() => {
        state.fired = true;
        words.enlarge(char);
      }, LONG_PRESS_MS);
    }
    press.current = state;
  };

  const onPointerMove = (event: ReactPointerEvent): void => {
    const state = press.current;
    if (state && Math.hypot(event.clientX - state.x, event.clientY - state.y) > MOVE_TOLERANCE) {
      window.clearTimeout(state.timer);
    }
  };

  const renderWord = (token: Token): JSX.Element => {
    const reveal =
      preview &&
      (() => {
        preview.show(token.text);
      });
    const dismiss =
      preview &&
      (() => {
        preview.show(null);
      });
    const status = underline
      ? (statuses?.get(token.entry?.simplified ?? token.text) ?? null)
      : null;
    const parts = readingsFor(token.text, token.entry, kind);
    return (
      <button
        key={token.start}
        type="button"
        className={status ? `word s-${status}` : 'word'}
        aria-label={token.entry ? `${token.text} ${displayPinyin(token.entry.pinyin)}` : token.text}
        aria-description={preview?.meaning(token.text)}
        onMouseEnter={reveal}
        onMouseLeave={dismiss}
        onFocus={reveal}
        onBlur={dismiss}
        onClick={() => {
          dismiss?.();
          if (press.current?.fired) {
            press.current = null;
            return;
          }
          const open = () => {
            words.open({ word: token.text, sentence: sentence ?? text, translation, source });
          };
          if (replayBeforeOpen) replayBeforeOpen(token.text, token.start, open);
          else {
            onOpenWord?.();
            open();
          }
        }}
      >
        {parts.map((part, i) => {
          const toneClass =
            settings.toneColours && part.tone > 0 ? `t${String(part.tone)}` : undefined;
          const single = Array.from(part.text).length === 1 ? part.text : undefined;
          return showReadings && part.reading !== '' ? (
            <ruby key={i} className={toneClass} data-char={single}>
              {part.text}
              <rt>{part.reading}</rt>
            </ruby>
          ) : (
            <span key={i} className={toneClass} data-char={single}>
              {part.text}
            </span>
          );
        })}
      </button>
    );
  };

  return (
    <span
      className={showReadings ? 'ruby-text with-readings hz' : 'ruby-text hz'}
      lang={lang}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={cancelPress}
      onPointerCancel={cancelPress}
      onContextMenu={(event) => {
        const char = charAt(event.target);
        if (char !== null) {
          event.preventDefault();
          cancelPress();
          words.enlarge(char);
        }
      }}
    >
      {tokens.map((token, i) => {
        // A button creates a line-break opportunity even before a full stop.
        // Keep trailing punctuation attached to its word in illustrated readers.
        if (readingsVisible !== undefined) {
          const next = tokens[i + 1];
          const closing = (value: string) => /^[。，！？、；：」”）…]+$/u.test(value);
          if (token.han && next && !next.han && closing(next.text))
            return (
              <span key={token.start} className="word-ending">
                {renderWord(token)}
                {next.text}
              </span>
            );
          if (!token.han && tokens[i - 1]?.han && closing(token.text)) return null;
        }
        return token.han ? renderWord(token) : <span key={token.start}>{token.text}</span>;
      })}
    </span>
  );
}
