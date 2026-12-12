import type { JSX } from 'react';
import { Link } from 'react-router';
import type { Diagram } from '../../ai/diagram';
import { practiceWord } from '../../ai/practice';
import { useSettings } from '../../app/settings';
import { directParts } from '../../engines/chars/chars';
import type { Dictionary } from '../../engines/dictionary/dictionary';
import { segment } from '../../engines/dictionary/segment';
import { ToneContour } from '../learn/parts';
import { useChars, useDictionary, valueOf } from '../words/useContent';
import { useNotesMessages } from './messages';

/**
 * Draws a diagram the helper asked for. The model chose only the kind and the
 * words; readings, tones, meanings and parts come from the app's own data.
 */

function Breakdown({ word }: { word: string }): JSX.Element {
  const t = useNotesMessages();
  const chars = valueOf(useChars());
  const colours = useSettings((state) => state.toneColours);
  const dictionary = valueOf(useDictionary());
  const entry = dictionary?.first(word) ?? null;
  const whole = entry ? practiceWord(word, entry) : null;
  return (
    <figure className="diagram diagram-breakdown">
      <figcaption>
        {t.breakdownOf(word)}
        {whole && (
          <span className="muted">
            {' '}
            · {whole.pinyin} · {whole.meaning}
          </span>
        )}
      </figcaption>
      <div className="diagram-chars">
        {Array.from(word).map((char, index) => {
          const info = chars?.get(char) ?? null;
          const parts = info ? directParts(info) : [];
          const tone = whole?.tones[index];
          return (
            <div key={`${char}${String(index)}`} className="diagram-char">
              <Link
                className={`hz diagram-big ${colours && tone ? `t${String(tone)}` : ''}`.trim()}
                lang="zh-Hans"
                to={`/char/${encodeURIComponent(char)}`}
              >
                {char}
              </Link>
              <span className="mono-label">{whole?.syllables[index] ?? info?.pinyin[0] ?? ''}</span>
              {info?.definition && <span className="small">{info.definition.split(/[;]/)[0]}</span>}
              {parts.length > 0 && (
                <span className="small muted">
                  {t.builtFrom}:{' '}
                  <span className="hz" lang="zh-Hans">
                    {parts.join(' + ')}
                  </span>
                </span>
              )}
            </div>
          );
        })}
      </div>
    </figure>
  );
}

interface ToneSyllable {
  char: string;
  syllable: string;
  tone: number | null;
}

function toneSyllables(text: string, dictionary: Dictionary | null): ToneSyllable[] {
  if (!dictionary) {
    return Array.from(text).map((char) => ({ char, syllable: '', tone: null }));
  }
  const out: ToneSyllable[] = [];
  for (const token of segment(text, dictionary)) {
    if (!token.han) {
      continue;
    }
    const word = token.entry ? practiceWord(token.text, token.entry) : null;
    Array.from(token.text).forEach((char, index) => {
      out.push({
        char,
        syllable: word?.syllables[index] ?? '',
        tone: word?.tones[index] ?? null,
      });
    });
  }
  return out;
}

function Tones({ text }: { text: string }): JSX.Element {
  const t = useNotesMessages();
  const colours = useSettings((state) => state.toneColours);
  const syllables = toneSyllables(text, valueOf(useDictionary()));
  return (
    <figure className="diagram diagram-tones">
      <figcaption>{t.tonesOf(text)}</figcaption>
      <div className="diagram-chars">
        {syllables.map((item, index) => (
          <div
            key={`${item.char}${String(index)}`}
            className={`diagram-tone ${colours && item.tone ? `t${String(item.tone)}` : ''}`.trim()}
          >
            <span className="hz diagram-big" lang="zh-Hans">
              {item.char}
            </span>
            {item.tone !== null && <ToneContour system="pinyin" tone={String(item.tone)} />}
            <span className="mono-label">{item.syllable}</span>
            {item.tone !== null && <span className="small muted">{t.tone(item.tone)}</span>}
          </div>
        ))}
      </div>
    </figure>
  );
}

const HAN = /\p{Script=Han}/u;

function Structure({ diagram }: { diagram: Extract<Diagram, { type: 'structure' }> }): JSX.Element {
  const t = useNotesMessages();
  return (
    <figure className="diagram diagram-structure">
      <ol className="diagram-parts">
        {diagram.parts.map((part, index) => (
          <li key={`${part.text}${String(index)}`} className="diagram-part" data-role={part.role}>
            <span className="mono-label">{t.roles[part.role]}</span>
            <span className={HAN.test(part.text) ? 'hz diagram-mid' : 'diagram-mid'} lang="zh-Hans">
              {part.text}
            </span>
            {part.gloss && <span className="small muted">{part.gloss}</span>}
          </li>
        ))}
      </ol>
      {diagram.translation && <figcaption>{diagram.translation}</figcaption>}
    </figure>
  );
}

function Table({ diagram }: { diagram: Extract<Diagram, { type: 'table' }> }): JSX.Element {
  return (
    <div className="diagram diagram-table">
      <table>
        <thead>
          <tr>
            {diagram.columns.map((column, index) => (
              <th key={`${column}${String(index)}`} scope="col">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {diagram.rows.map((row, rowIndex) => (
            <tr key={String(rowIndex)}>
              {diagram.columns.map((_, index) => {
                const cell = row[index] ?? '';
                return (
                  <td key={String(index)} className={HAN.test(cell) ? 'hz' : undefined}>
                    {cell}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Steps({ diagram }: { diagram: Extract<Diagram, { type: 'steps' }> }): JSX.Element {
  return (
    <ol className="diagram diagram-steps">
      {diagram.items.map((item, index) => (
        <li key={`${item.label}${String(index)}`}>
          <strong>{item.label}</strong>
          {item.detail && <span className="muted"> {item.detail}</span>}
        </li>
      ))}
    </ol>
  );
}

export function DiagramView({ diagram }: { diagram: Diagram }): JSX.Element {
  switch (diagram.type) {
    case 'breakdown':
      return <Breakdown word={diagram.word} />;
    case 'tones':
      return <Tones text={diagram.text} />;
    case 'structure':
      return <Structure diagram={diagram} />;
    case 'table':
      return <Table diagram={diagram} />;
    case 'steps':
      return <Steps diagram={diagram} />;
  }
}
