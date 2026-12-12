import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useLocation } from 'react-router';
import { activityId, entryFrom, MAX_ACTIVITY_SECONDS, saveActivity } from '../../data/activity';
import { db, type ActivityKind, type ActivityRow } from '../../data/db';

export interface ActivityResult {
  answers?: number;
  mistakes?: number;
}

interface Visit {
  row: ActivityRow;
  /** When the page last became visible, or null while hidden. */
  visibleSince: number | null;
}

function visibleNow(): boolean {
  return typeof document === 'undefined' || document.visibilityState !== 'hidden';
}

/** Adds the visible time since the last call. */
function tally(visit: Visit, now: number): void {
  if (visit.visibleSince !== null) {
    const seconds = visit.row.seconds + (now - visit.visibleSince) / 1000;
    visit.row.seconds = Math.min(MAX_ACTIVITY_SECONDS, seconds);
    visit.visibleSince = now;
  }
}

function save(visit: Visit, now: number): void {
  tally(visit, now);
  void saveActivity(db(), { ...visit.row, updatedAt: now }).catch(() => undefined);
}

/**
 * Keeps a note of this visit to an activity in the activity log: when it
 * started, how long it was on screen and whether it was finished. Call the
 * returned finish() when the learner completes it (again later replaces the
 * counts: a review session that carries on after its end).
 */
export function useActivity(
  kind: ActivityKind,
  ref: string,
): { finish: (result?: ActivityResult) => void } {
  const location = useLocation();
  const state: unknown = location.state;
  const visit = useRef<Visit | null>(null);
  const entryRef = useRef(entryFrom(state));

  useEffect(() => {
    const startedAt = Date.now();
    const current: Visit = {
      row: {
        id: activityId(kind, ref, startedAt),
        kind,
        ref,
        startedAt,
        seconds: 0,
        finished: false,
        entry: entryRef.current,
        answers: 0,
        mistakes: 0,
        updatedAt: startedAt,
      },
      visibleSince: visibleNow() ? startedAt : null,
    };
    visit.current = current;
    const onVisibility = (): void => {
      const now = Date.now();
      if (visibleNow()) {
        current.visibleSince ??= now;
      } else {
        save(current, now);
        current.visibleSince = null;
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      save(current, Date.now());
      if (visit.current === current) {
        visit.current = null;
      }
    };
  }, [kind, ref]);

  const finish = useCallback((result: ActivityResult = {}) => {
    const current = visit.current;
    if (!current) {
      return;
    }
    current.row.finished = true;
    current.row.answers = result.answers ?? current.row.answers;
    current.row.mistakes = result.mistakes ?? current.row.mistakes;
    save(current, Date.now());
  }, []);

  return useMemo(() => ({ finish }), [finish]);
}
