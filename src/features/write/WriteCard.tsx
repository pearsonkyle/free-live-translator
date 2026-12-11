import { useState, type JSX } from 'react';
import type { Rating } from '../../engines/srs/srs';
import { useContent, valueOf } from '../words/useContent';
import { useWriteMessages } from './messages';
import { charModel, wordRating, type CharModel } from './model';
import { WritingPad } from './WritingPad';

/**
 * A review card's writing: each character of the word written from memory,
 * one after another, then a suggested rating. Without stroke data for every
 * character, the learner writes on paper and reveals as usual.
 */
export function WriteCard({
  word,
  onWritten,
}: {
  /** The word as shown (Simplified or Traditional). */
  word: string;
  onWritten: (rating: Rating) => void;
}): JSX.Element {
  const t = useWriteMessages();
  const chars = Array.from(word);
  const loaded = useContent(async (store) => {
    const models: CharModel[] = [];
    for (const char of chars) {
      const data = await store.strokes(char);
      if (!data) {
        return null;
      }
      models.push(charModel(char, data));
    }
    return models;
  }, `write-card:${word}`);
  const models = valueOf(loaded);
  const [at, setAt] = useState(0);
  const [ratings, setRatings] = useState<Rating[]>([]);

  if (loaded.status === 'loading') {
    return <p className="muted">{t.loading}</p>;
  }
  if (!models) {
    return <p className="muted small">{t.card.onPaper}</p>;
  }
  const model = models[at];
  const finishedChar = ratings.length > at;
  return (
    <div className="write-card stack tight">
      {models.length > 1 && (
        <span className="mono-label">{t.card.step(at + 1, models.length)}</span>
      )}
      {model && (
        <WritingPad
          key={at}
          model={model}
          mode="free"
          onResult={(result) => {
            // Writing a character again replaces its rating.
            const next = [...ratings.slice(0, at), result.rating];
            setRatings(next);
            if (next.length === models.length) {
              onWritten(wordRating(next));
            }
          }}
        />
      )}
      {finishedChar && at < models.length - 1 && (
        <button
          type="button"
          className="btn primary"
          onClick={() => {
            setAt(at + 1);
          }}
        >
          {t.card.next}
        </button>
      )}
    </div>
  );
}
