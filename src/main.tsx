import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import '@fontsource/lilita-one/latin-400.css';
import '@fontsource-variable/source-sans-3/wght.css';
import '@fontsource/ibm-plex-mono/latin-400.css';
import '@fontsource/ibm-plex-mono/latin-600.css';
import './design/design.css';
import './features/translator/app.css';
import { App } from './app/App';
import { afterLoad } from './app/afterLoad';
import { startAppearance } from './app/appearance';
import { useSettings } from './app/settings';

// Retire saved one-way defaults once. Subsequent explicit choices still persist.
try {
  if (!localStorage.getItem('two-way-v1')) {
    if (localStorage.getItem('my-english') === 'off') localStorage.removeItem('my-english');
    if (localStorage.getItem('chinese-only') === 'on') localStorage.removeItem('chinese-only');
    localStorage.setItem('two-way-v1', 'yes');
  }
} catch {
  /* The app also works without persistent preferences. */
}

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Root element #root not found');
}

// Before the first paint, so the page never flashes the wrong theme.
startAppearance(document.documentElement, useSettings);

// Some static hosts embed the entry file explicitly. Route it to the same
// home screen as the directory URL, retaining the query and fragment.
if (location.pathname === `${import.meta.env.BASE_URL}index.html`) {
  history.replaceState(
    history.state,
    '',
    import.meta.env.BASE_URL + location.search + location.hash,
  );
}

createRoot(rootElement).render(
  <StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <App />
    </BrowserRouter>
  </StrictMode>,
);

afterLoad(() => {
  // The first time, achievements already earned count as seen (see startAchievements).
  void import('./features/achievements/achievementsData')
    .then(async ({ startAchievements }) => {
      const { db } = await import('./data/db');
      await startAchievements(db());
    })
    .catch(() => undefined);
  // Saves models, voices and packs for airplane mode, when that is on (Me → Offline).
  void import('./offline/browser')
    .then(({ startOfflineSync }) => startOfflineSync())
    .catch(() => undefined);
});
