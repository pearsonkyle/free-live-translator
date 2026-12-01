import { lazy, Suspense, useSyncExternalStore, type JSX } from 'react';
import { useOnlineStatus } from './useOnlineStatus';

const SpikePage = lazy(() => import('./SpikePage'));

const SPIKE_HASH = '#spike';

function subscribeToHash(onChange: () => void): () => void {
  window.addEventListener('hashchange', onChange);
  return () => {
    window.removeEventListener('hashchange', onChange);
  };
}

export function App(): JSX.Element {
  const online = useOnlineStatus();
  const hash = useSyncExternalStore(
    subscribeToHash,
    () => window.location.hash,
    () => '',
  );
  const showSpike = hash === SPIKE_HASH;

  return (
    <main className={showSpike ? 'app app-live' : 'app'}>
      <header className="app-header">
        <h1>Live Translator</h1>
        <p className="tagline">中文 → English</p>
        <p role="status" className={online ? 'status online' : 'status offline'}>
          {online ? 'Online' : 'Offline'}
        </p>
      </header>
      {showSpike ? (
        <Suspense fallback={<p>Loading…</p>}>
          <SpikePage />
        </Suspense>
      ) : (
        <a className="button" href={SPIKE_HASH}>
          Open live test
        </a>
      )}
      <footer className="version">v{__APP_VERSION__}</footer>
    </main>
  );
}
