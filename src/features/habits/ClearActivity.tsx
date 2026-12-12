import { useEffect, useState, type JSX } from 'react';
import { clearActivity } from '../../data/activity';
import { db } from '../../data/db';
import { useHabitsMessages } from './messages';

const CONFIRM_MS = 4000;

/** "Delete my activity history": two taps, and progress and cards are left alone. */
export function ClearActivity(): JSX.Element {
  const t = useHabitsMessages().clear;
  const [confirming, setConfirming] = useState(false);
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!confirming) {
      return undefined;
    }
    const timer = setTimeout(() => {
      setConfirming(false);
    }, CONFIRM_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [confirming]);
  return (
    <div className="stack tight clear-activity">
      <button
        type="button"
        className={confirming ? 'btn danger' : 'btn ghost'}
        onClick={() => {
          if (!confirming) {
            setConfirming(true);
            setDone(false);
            return;
          }
          setConfirming(false);
          void clearActivity(db()).then(() => {
            setDone(true);
          });
        }}
      >
        {confirming ? t.confirm : t.button}
      </button>
      {done && (
        <p className="muted small" role="status">
          {t.done}
        </p>
      )}
    </div>
  );
}
