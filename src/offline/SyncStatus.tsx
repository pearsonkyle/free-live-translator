import { useEffect, useState, type JSX } from 'react';
import { Link } from 'react-router';
import { useLocale } from '../i18n/context';
import { formatShare, snapshotShare, syncEngine } from './control';
import { useSyncMessages } from './messages';
import type { SyncBlocker } from './plan';
import { useSyncState } from './syncState';

/** Blockers that need the learner's answer; "offline" just waits. */
const QUESTIONS: ReadonlySet<SyncBlocker> = new Set(['mobile-data', 'save-data', 'storage']);
const DISMISSED_KEY = 'offline-sync-ask-dismissed';

function wasDismissed(): boolean {
  try {
    return sessionStorage.getItem(DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
}

type Said = 'ready' | 'failed' | 'ask' | null;

/**
 * Saving for offline, in the shell. On phones a thin line over the tab bar
 * while saving, and a small question when it needs an answer; on wide
 * screens a line in the rail with Pause. Screen readers hear only when it
 * finishes or asks, never the percentage.
 */
export function SyncStatus(): JSX.Element {
  const t = useSyncMessages();
  const locale = useLocale();
  const phase = useSyncState((state) => state.phase);
  const blocker = useSyncState((state) => state.blocker);
  const share = useSyncState(snapshotShare);
  const [dismissed, setDismissed] = useState(wasDismissed);
  const [said, setSaid] = useState<Said>(null);

  useEffect(
    () =>
      useSyncState.subscribe((now, before) => {
        if (now.phase === before.phase && now.blocker === before.blocker) {
          return;
        }
        if (before.phase === 'saving' && now.phase === 'done') {
          setSaid('ready');
        } else if (before.phase === 'saving' && now.phase === 'failed') {
          setSaid('failed');
        } else if (now.phase === 'blocked' && now.blocker && QUESTIONS.has(now.blocker)) {
          setSaid('ask');
        }
      }),
    [],
  );

  const asking = phase === 'blocked' && blocker !== null && QUESTIONS.has(blocker) && !dismissed;
  const pct = formatShare(share, locale);
  const announcement =
    said === 'ready' ? t.ready : said === 'failed' ? t.failed : said === 'ask' ? t.chipAsk : '';

  return (
    <div className="sync-status" data-phase={phase}>
      <span className="visually-hidden" aria-live="polite" aria-atomic="true">
        {announcement}
      </span>
      {phase === 'saving' && (
        <>
          <span className="sync-line" aria-hidden="true">
            <span style={{ inlineSize: `${String(Math.max(2, share * 100))}%` }} />
          </span>
          <span className="sync-rail">
            <Link to="/me/offline">{t.chip(pct)}</Link>
            <span className="sync-meter" aria-hidden="true">
              <span style={{ inlineSize: `${String(Math.max(2, share * 100))}%` }} />
            </span>
            <button
              type="button"
              className="sync-button"
              onClick={() => {
                void syncEngine().then((engine) => {
                  engine.pause();
                });
              }}
            >
              {t.pause}
            </button>
          </span>
        </>
      )}
      {asking && (
        <span className="sync-ask">
          <Link to="/me/offline">{t.chipAsk}</Link>
          <button
            type="button"
            className="sync-button"
            aria-label={t.notNow}
            onClick={() => {
              setDismissed(true);
              try {
                sessionStorage.setItem(DISMISSED_KEY, '1');
              } catch {
                // Private modes may refuse; it stays dismissed for this page.
              }
            }}
          >
            <span aria-hidden="true">×</span>
          </button>
        </span>
      )}
      {phase === 'done' && (
        <span className="sync-rail sync-ready">
          <Link to="/me/offline">
            <span aria-hidden="true">✓ </span>
            {t.ready}
          </Link>
        </span>
      )}
    </div>
  );
}
