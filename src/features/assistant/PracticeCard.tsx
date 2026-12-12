import { useMemo, useState, type JSX } from 'react';
import type { PracticeSet, PracticeWord } from '../../ai/practice';
import { shuffle } from '../../ai/practice';
import { useSettings } from '../../app/settings';
import { db } from '../../data/db';
import { addToReview } from '../../data/review';
import { useAssistantMessages } from './messages';

/** A word with its syllables in tone colours when the learner has them on. */
function Hanzi({ word, reveal }: { word: PracticeWord; reveal: boolean }): JSX.Element {
  const colours = useSettings((state) => state.toneColours);
  const chars = Array.from(word.word);
  return (
    <span className="hz practice-word" lang="zh-Hans">
      {chars.map((char, index) => (
        <ruby
          key={`${char}${String(index)}`}
          className={colours ? `t${String(word.tones[index] ?? 5)}` : ''}
        >
          {char}
          <rt className={reveal ? '' : 'rt-hidden'}>{word.syllables[index] ?? ''}</rt>
        </ruby>
      ))}
    </span>
  );
}

function Finish({
  right,
  total,
  missed,
  onAgain,
}: {
  right: number;
  total: number;
  missed: readonly PracticeWord[];
  onAgain: () => void;
}): JSX.Element {
  const t = useAssistantMessages().practice;
  const track = useSettings((state) => state.track);
  const [added, setAdded] = useState(false);
  return (
    <div className="stack tight practice-finish" aria-live="polite">
      <strong>{t.score(right, total)}</strong>
      <div className="row wrap">
        <button type="button" className="btn small-btn" onClick={onAgain}>
          {t.again}
        </button>
        {missed.length > 0 && (
          <button
            type="button"
            className="btn small-btn"
            disabled={added}
            onClick={() => {
              const lang = track === 'cantonese' ? 'zh-HK' : 'zh-Hans';
              void addToReview(
                db(),
                missed.map((word) => ({ word: word.word, lang, decks: ['saved'] })),
                Date.now(),
              ).then(() => {
                setAdded(true);
              });
            }}
          >
            {added ? t.added : t.addMissed}
          </button>
        )}
      </div>
    </div>
  );
}

function Quiz({ practice }: { practice: Extract<PracticeSet, { kind: 'quiz' }> }): JSX.Element {
  const t = useAssistantMessages().practice;
  const [at, setAt] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [missed, setMissed] = useState<PracticeWord[]>([]);
  const item = practice.items[at];
  if (!item) {
    return (
      <Finish
        right={practice.items.length - missed.length}
        total={practice.items.length}
        missed={missed}
        onAgain={() => {
          setAt(0);
          setMissed([]);
          setPicked(null);
        }}
      />
    );
  }
  const answered = picked !== null;
  return (
    <div className="stack tight">
      <Hanzi word={item.word} reveal={answered} />
      <div className="practice-choices" role="group" aria-label={item.word.word}>
        {item.choices.map((choice) => {
          const state = !answered
            ? ''
            : choice === item.word.meaning
              ? 'right'
              : choice === picked
                ? 'wrong'
                : '';
          return (
            <button
              key={choice}
              type="button"
              className={`btn practice-choice ${state}`.trim()}
              disabled={answered}
              onClick={() => {
                setPicked(choice);
                if (choice !== item.word.meaning) {
                  setMissed((now) => [...now, item.word]);
                }
              }}
            >
              {choice}
            </button>
          );
        })}
      </div>
      {answered && (
        <div className="row wrap" aria-live="polite">
          <span className={picked === item.word.meaning ? 'practice-right' : 'practice-wrong'}>
            {picked === item.word.meaning
              ? t.right
              : t.wrong(`${item.word.word} ${item.word.pinyin} = ${item.word.meaning}`)}
          </span>
          <button
            type="button"
            className="btn small-btn primary"
            onClick={() => {
              setAt((now) => now + 1);
              setPicked(null);
            }}
            aria-label={t.next}
          >
            →
          </button>
        </div>
      )}
    </div>
  );
}

function Tones({ practice }: { practice: Extract<PracticeSet, { kind: 'tones' }> }): JSX.Element {
  const t = useAssistantMessages().practice;
  const [at, setAt] = useState(0);
  const [chosen, setChosen] = useState<number[]>([]);
  const [checked, setChecked] = useState(false);
  const [missed, setMissed] = useState<PracticeWord[]>([]);
  const item = practice.items[at];
  if (!item) {
    return (
      <Finish
        right={practice.items.length - missed.length}
        total={practice.items.length}
        missed={missed}
        onAgain={() => {
          setAt(0);
          setMissed([]);
          setChosen([]);
          setChecked(false);
        }}
      />
    );
  }
  const chars = Array.from(item.word);
  const complete = chars.every((_, index) => chosen[index] !== undefined);
  const allRight = chars.every((_, index) => chosen[index] === item.tones[index]);
  return (
    <div className="stack tight">
      <Hanzi word={item} reveal={checked} />
      {chars.map((char, index) => (
        <div key={`${char}${String(index)}`} className="practice-tone-row">
          <span className="hz" lang="zh-Hans">
            {char}
          </span>
          <div className="pills" role="group" aria-label={t.toneOf(char)}>
            {[1, 2, 3, 4, 5].map((tone) => {
              const mark =
                checked && tone === item.tones[index]
                  ? 'right'
                  : checked && tone === chosen[index]
                    ? 'wrong'
                    : '';
              return (
                <button
                  key={tone}
                  type="button"
                  className={`pill ${mark}`.trim()}
                  aria-pressed={chosen[index] === tone}
                  disabled={checked}
                  onClick={() => {
                    setChosen((now) => {
                      const next = [...now];
                      next[index] = tone;
                      return next;
                    });
                  }}
                >
                  {t.tones[tone - 1]}
                </button>
              );
            })}
          </div>
        </div>
      ))}
      <div className="row wrap" aria-live="polite">
        {!checked ? (
          <button
            type="button"
            className="btn small-btn primary"
            disabled={!complete}
            onClick={() => {
              setChecked(true);
              if (!allRight) {
                setMissed((now) => [...now, item]);
              }
            }}
          >
            {t.check}
          </button>
        ) : (
          <>
            <span className={allRight ? 'practice-right' : 'practice-wrong'}>
              {allRight ? t.right : t.wrong(item.pinyin)}
            </span>
            <button
              type="button"
              className="btn small-btn primary"
              onClick={() => {
                setAt((now) => now + 1);
                setChosen([]);
                setChecked(false);
              }}
              aria-label={t.next}
            >
              →
            </button>
          </>
        )}
      </div>
    </div>
  );
}

function Match({ practice }: { practice: Extract<PracticeSet, { kind: 'match' }> }): JSX.Element {
  const t = useAssistantMessages().practice;
  const meanings = useMemo(
    () =>
      shuffle(
        practice.items.map((item) => item.meaning),
        `${practice.title}:match`,
      ),
    [practice],
  );
  const [selected, setSelected] = useState<string | null>(null);
  const [done, setDone] = useState<Set<string>>(new Set());
  const [missed, setMissed] = useState<Set<string>>(new Set());
  const [flash, setFlash] = useState<string | null>(null);
  const finished = done.size === practice.items.length;
  if (finished) {
    return (
      <Finish
        right={practice.items.length - missed.size}
        total={practice.items.length}
        missed={practice.items.filter((item) => missed.has(item.word))}
        onAgain={() => {
          setDone(new Set());
          setMissed(new Set());
          setSelected(null);
        }}
      />
    );
  }
  return (
    <div className="stack tight">
      <span className="muted small">{t.matchHint}</span>
      <div className="practice-match">
        <div className="stack tight">
          {practice.items.map((item) => (
            <button
              key={item.word}
              type="button"
              className={`btn practice-choice ${done.has(item.word) ? 'right' : ''}`.trim()}
              aria-pressed={selected === item.word}
              disabled={done.has(item.word)}
              onClick={() => {
                setSelected(item.word);
              }}
            >
              <Hanzi word={item} reveal={done.has(item.word)} />
            </button>
          ))}
        </div>
        <div className="stack tight">
          {meanings.map((meaning) => {
            const owner = practice.items.find((item) => item.meaning === meaning);
            const matched = owner !== undefined && done.has(owner.word);
            return (
              <button
                key={meaning}
                type="button"
                className={`btn practice-choice ${matched ? 'right' : flash === meaning ? 'wrong' : ''}`.trim()}
                disabled={matched || selected === null}
                onClick={() => {
                  const word = practice.items.find((item) => item.word === selected);
                  if (!word) {
                    return;
                  }
                  if (word.meaning === meaning) {
                    setDone((now) => new Set(now).add(word.word));
                    setSelected(null);
                    setFlash(null);
                  } else {
                    setMissed((now) => new Set(now).add(word.word));
                    setFlash(meaning);
                  }
                }}
              >
                {meaning}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function Order({ practice }: { practice: Extract<PracticeSet, { kind: 'order' }> }): JSX.Element {
  const t = useAssistantMessages().practice;
  const [placed, setPlaced] = useState<number[]>([]);
  const [checked, setChecked] = useState(false);
  const answer = placed.map((index) => practice.shuffled[index] ?? '');
  const right = answer.join('') === practice.tokens.join('');
  return (
    <div className="stack tight">
      <span className="muted small">{t.orderHint}</span>
      <div className="practice-answer hz" lang="zh-Hans" aria-live="polite">
        {placed.map((index, at) => (
          <button
            key={`${String(index)}-${String(at)}`}
            type="button"
            className={`btn practice-token ${checked ? (right ? 'right' : 'wrong') : ''}`.trim()}
            disabled={checked}
            onClick={() => {
              setPlaced((now) => now.filter((_, position) => position !== at));
            }}
          >
            {practice.shuffled[index]}
          </button>
        ))}
      </div>
      <div className="practice-bank hz" lang="zh-Hans">
        {practice.shuffled.map((token, index) => (
          <button
            key={`${token}-${String(index)}`}
            type="button"
            className="btn practice-token"
            disabled={placed.includes(index) || checked}
            onClick={() => {
              setPlaced((now) => [...now, index]);
            }}
          >
            {token}
          </button>
        ))}
      </div>
      {checked && (
        <div className="stack tight" aria-live="polite">
          <span className={right ? 'practice-right' : 'practice-wrong'}>
            {right ? t.right : t.wrong(practice.tokens.join(''))}
          </span>
          <span className="muted">{practice.words.map((word) => word.pinyin).join(' ')}</span>
          {practice.translation && (
            <span className="muted small">{t.translation(practice.translation)}</span>
          )}
        </div>
      )}
      <div className="row wrap">
        {!checked ? (
          <button
            type="button"
            className="btn small-btn primary"
            disabled={placed.length !== practice.shuffled.length}
            onClick={() => {
              setChecked(true);
            }}
          >
            {t.check}
          </button>
        ) : (
          <button
            type="button"
            className="btn small-btn"
            onClick={() => {
              setPlaced([]);
              setChecked(false);
            }}
          >
            {t.reset}
          </button>
        )}
      </div>
    </div>
  );
}

/** An exercise from the helper, checked by the app. */
export function PracticeCard({ practice }: { practice: PracticeSet }): JSX.Element {
  return (
    <section className="practice-card stack tight" aria-label={practice.title}>
      <strong>{practice.title}</strong>
      {practice.kind === 'quiz' && <Quiz practice={practice} />}
      {practice.kind === 'tones' && <Tones practice={practice} />}
      {practice.kind === 'match' && <Match practice={practice} />}
      {practice.kind === 'order' && <Order practice={practice} />}
    </section>
  );
}
