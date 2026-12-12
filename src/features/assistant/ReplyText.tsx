import { Fragment, type JSX, type ReactNode } from 'react';
import type { Dictionary } from '../../engines/dictionary/dictionary';
import { segment } from '../../engines/dictionary/segment';
import { useWords } from '../words/wordsContext';
import './reply.css';

/**
 * A model's reply as text, never as HTML: paragraphs, bullet lists and
 * **bold** are drawn by React, and each Chinese word is a button that opens
 * the word sheet with the app's own entry.
 */

function Words({
  text,
  dictionary,
  sentence,
}: {
  text: string;
  dictionary: Dictionary | null;
  sentence: string;
}): JSX.Element {
  const words = useWords();
  if (!dictionary || !/\p{Script=Han}/u.test(text)) {
    return <>{text}</>;
  }
  return (
    <>
      {segment(text, dictionary).map((token) =>
        token.han && token.entry ? (
          <button
            key={token.start}
            type="button"
            className="reply-word"
            lang="zh-Hans"
            onClick={() => {
              words.open({ word: token.text, sentence, source: 'assistant' });
            }}
          >
            {token.text}
          </button>
        ) : token.han ? (
          <span key={token.start} lang="zh-Hans" className="reply-unknown">
            {token.text}
          </span>
        ) : (
          <Fragment key={token.start}>{token.text}</Fragment>
        ),
      )}
    </>
  );
}

/** **bold** and `code` inside a line. */
function inline(line: string, dictionary: Dictionary | null, sentence: string): ReactNode[] {
  return line.split(/(\*\*[^*]+\*\*|`[^`]+`)/).map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={index}>
          <Words text={part.slice(2, -2)} dictionary={dictionary} sentence={sentence} />
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return <code key={index}>{part.slice(1, -1)}</code>;
    }
    return <Words key={index} text={part} dictionary={dictionary} sentence={sentence} />;
  });
}

const BULLET = /^\s*(?:[-*•]|\d+[.)])\s+/;

export function ReplyText({
  text,
  dictionary,
}: {
  text: string;
  dictionary: Dictionary | null;
}): JSX.Element {
  const blocks = text
    .replace(/\r/g, '')
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);
  return (
    <div className="reply-text">
      {blocks.map((block, index) => {
        const lines = block.split('\n').map((line) => line.replace(/^#{1,6}\s+/, ''));
        const sentence = lines.join(' ').replace(/[*`]/g, '').slice(0, 200);
        if (lines.length > 0 && lines.every((line) => BULLET.test(line))) {
          return (
            <ul key={index}>
              {lines.map((line, at) => (
                <li key={at}>{inline(line.replace(BULLET, ''), dictionary, sentence)}</li>
              ))}
            </ul>
          );
        }
        return (
          <p key={index}>
            {lines.map((line, at) => (
              <Fragment key={at}>
                {at > 0 && <br />}
                {inline(line, dictionary, sentence)}
              </Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
}
