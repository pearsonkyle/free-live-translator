import type { JSX } from 'react';
import { useOnlineStatus } from './useOnlineStatus';

export function App(): JSX.Element {
  const online = useOnlineStatus();

  return (
    <main className="app">
      <h1>Live Translator</h1>
      <p className="tagline">中文 → English</p>
      <p role="status" className={online ? 'status online' : 'status offline'}>
        {online ? 'Online' : 'Offline'}
      </p>
      <footer className="version">v{__APP_VERSION__}</footer>
    </main>
  );
}
