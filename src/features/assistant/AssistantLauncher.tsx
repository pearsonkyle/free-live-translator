import { lazy, Suspense, type JSX } from 'react';
import { aiReady, useAi } from '../../ai/config';
import { useAssistantMessages } from './messages';
import { useAssistantUi } from './ui';
import './launcher.css';

const AssistantPanel = lazy(() => import('./AssistantPanel'));

/**
 * The helper's button, on every page once a model is set up in Settings → AI.
 * The chat itself loads only when it is first opened.
 */
export function AssistantLauncher(): JSX.Element | null {
  const t = useAssistantMessages();
  const ready = useAi((state) => aiReady(state));
  const open = useAssistantUi((state) => state.open);
  const busy = useAssistantUi((state) => state.busy);
  const setOpen = useAssistantUi((state) => state.setOpen);
  if (!ready) {
    return null;
  }
  return (
    <>
      {!open && (
        <button
          type="button"
          className="assistant-launch"
          aria-label={t.open}
          title={t.open}
          onClick={() => {
            setOpen(true);
          }}
        >
          <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
            <path
              d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H11l-4.5 4v-4h0A2.5 2.5 0 0 1 4 13.5z"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <path
              d="M8 9.5h1.5M11.25 8v3M14.5 9.5H16"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
          {busy && <span className="assistant-busy-dot" aria-hidden="true" />}
        </button>
      )}
      {open && (
        <Suspense fallback={null}>
          <AssistantPanel />
        </Suspense>
      )}
    </>
  );
}
