import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useState,
  useSyncExternalStore,
  type JSX,
} from 'react';
import { LocaleContext } from '../i18n/context';
import { detectLocale, readLocale, saveLocale, type Locale } from '../i18n/locale';
import { MESSAGES } from '../i18n/messages';
import { safeLocalStorage } from '../lib/sessionMarker';
import { LanguageSwitch } from './LanguageSwitch';
import { useOnlineStatus } from './useOnlineStatus';

const SpikePage = lazy(() => import('./SpikePage'));

const SPIKE_HASH = '#spike';

function subscribeToHash(onChange: () => void): () => void {
  window.addEventListener('hashchange', onChange);
  return () => {
    window.removeEventListener('hashchange', onChange);
  };
}

/** The saved choice, else the browser's own language. */
function initialLocale(): Locale {
  return readLocale(safeLocalStorage()) ?? detectLocale(navigator.languages);
}

export function App(): JSX.Element {
  const online = useOnlineStatus();
  const hash = useSyncExternalStore(
    subscribeToHash,
    () => window.location.hash,
    () => '',
  );
  const showSpike = hash === SPIKE_HASH;
  const [locale, setLocale] = useState(initialLocale);
  const t = MESSAGES[locale];

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const changeLocale = useCallback((next: Locale): void => {
    setLocale(next);
    saveLocale(safeLocalStorage(), next);
  }, []);

  return (
    <LocaleContext value={locale}>
      <main className={showSpike ? 'app app-live' : 'app'}>
        <LanguageSwitch locale={locale} onChange={changeLocale} />
        <header className="app-header">
          <h1>{t.appTitle}</h1>
          <p className="tagline">中文 → English</p>
          <p role="status" className={online ? 'status online' : 'status offline'}>
            {online ? t.online : t.offline}
          </p>
        </header>
        {showSpike ? (
          <Suspense fallback={<p>{t.loading}</p>}>
            <SpikePage />
          </Suspense>
        ) : (
          <a className="button" href={SPIKE_HASH}>
            {t.openLiveTest}
          </a>
        )}
        <footer className="version">v{__APP_VERSION__}</footer>
      </main>
    </LocaleContext>
  );
}
