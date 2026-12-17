import type { JSX } from 'react';
import { WEIGHTS, type WritingScore } from '../../engines/writing/score';
import { useWriteMessages } from './messages';
import { tipText } from './tips';

const PARTS = Object.keys(WEIGHTS) as (keyof typeof WEIGHTS)[];

/** A writing score: the total, how each part did, and what to fix. */
export function ScoreView({
  score,
  suggested,
}: {
  score: WritingScore;
  /** The review rating suggested, when there is one to show. */
  suggested?: 1 | 2 | 3 | 4;
}): JSX.Element {
  const t = useWriteMessages();
  return (
    <div className="score-view stack">
      <div className="row score-head">
        <span className={`score-number r${String(score.rating)}`}>{score.score}</span>
        <span className="stack tight">
          <strong>{t.verdicts[score.rating]}</strong>
          <span className="muted small">{t.score(score.score)}</span>
          {suggested !== undefined && (
            <span className="muted small">{t.suggests(t.ratings[suggested])}</span>
          )}
        </span>
      </div>
      <ul className="score-parts">
        {PARTS.map((part) => {
          if (part === 'order' && score.gradeOrder === false) return null;
          const value = Math.round(score.parts[part] * 100);
          return (
            <li key={part}>
              <span className="small">{t.parts[part]}</span>
              <span
                className={`meter ${value >= 70 ? '' : value >= 45 ? 'due' : 'lapsed'}`.trim()}
                role="meter"
                aria-label={t.parts[part]}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={value}
              >
                <span style={{ width: `${String(value)}%` }} />
              </span>
            </li>
          );
        })}
      </ul>
      <div className="row tight wrap legend-row" aria-hidden="true">
        <span className="legend-item">
          <span className="grade-key good" /> {t.legend.good}
        </span>
        <span className="legend-item">
          <span className="grade-key fair" /> {t.legend.fair}
        </span>
        <span className="legend-item">
          <span className="grade-key poor" /> {t.legend.poor}
        </span>
      </div>
      {score.tips.length === 0 ? (
        <p>{t.noTips}</p>
      ) : (
        <ul className="tips">
          {score.tips.slice(0, 5).map((tip, i) => (
            <li key={i}>{tipText(tip, t)}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
