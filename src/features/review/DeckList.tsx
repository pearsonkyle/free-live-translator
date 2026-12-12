import type { JSX } from 'react';
import type { CardRow } from '../../data/db';
import { Legend, StackBar } from '../../design/charts';
import type { Dictionary } from '../../engines/dictionary/dictionary';
import { healthLabel, healthLegend, healthSegments } from './deckView';
import { DECK_IDS, DECK_LANG, deckHealth, deckWords, OWN_DECKS, type DeckId } from './decks';
import { useReviewMessages } from './messages';

export function DeckList({
  decks,
  onChange,
  cards,
  dictionary,
}: {
  decks: readonly DeckId[];
  onChange: (decks: DeckId[]) => void;
  cards: readonly CardRow[];
  dictionary: Dictionary | null;
}): JSX.Element {
  const t = useReviewMessages().decks;
  const own = OWN_DECKS.map((id) => deckHealth(id, cards, null, null)).filter(
    (health) => health.total > 0,
  );
  return (
    <section className="stack tight" aria-labelledby="decks-title">
      <h2 className="section-title" id="decks-title">
        {t.title}
      </h2>
      <p className="muted small">{t.detail}</p>
      <ul className="panel flush deck-list">
        {DECK_IDS.map((id) => {
          const words = deckWords(id, dictionary);
          const health = deckHealth(id, cards, words, DECK_LANG[id]);
          const on = decks.includes(id);
          const name = t.names[id] ?? id;
          return (
            <li key={id} className="deck-row">
              <label className="deck-head">
                <span className="stack tight">
                  <span className="field-label">{name}</span>
                  <span className="muted small">{t.details[id]}</span>
                </span>
                <input
                  type="checkbox"
                  role="switch"
                  className="switch"
                  checked={on}
                  aria-label={t.turnOn(name)}
                  onChange={(event) => {
                    onChange(
                      event.target.checked
                        ? DECK_IDS.filter((deck) => deck === id || decks.includes(deck))
                        : decks.filter((deck) => deck !== id),
                    );
                  }}
                />
              </label>
              {health.total > 0 && (
                <>
                  <StackBar
                    segments={healthSegments(health, t)}
                    label={healthLabel(health, name, t)}
                  />
                  <span className="muted small">
                    {t.notStarted(health.notStarted, health.total)}
                  </span>
                </>
              )}
            </li>
          );
        })}
        {own.map((health) => {
          const name = t.names[health.id] ?? health.id;
          return (
            <li key={health.id} className="deck-row">
              <span className="stack tight">
                <span className="field-label">{name}</span>
                <span className="muted small">{t.details[health.id]}</span>
              </span>
              <StackBar segments={healthSegments(health, t)} label={healthLabel(health, name, t)} />
              <span className="muted small">{t.words(health.total)}</span>
            </li>
          );
        })}
      </ul>
      <Legend items={healthLegend(t)} />
    </section>
  );
}
