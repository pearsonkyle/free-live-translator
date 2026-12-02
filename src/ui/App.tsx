import { useCallback, useEffect, useState, type JSX } from 'react';
import { LocaleContext } from '../i18n/context';
import { detectLocale, readLocale, saveLocale, type Locale } from '../i18n/locale';
import { safeLocalStorage } from '../lib/sessionMarker';
import SpikePage from './SpikePage';

/** The saved choice, else the browser's own language. */
function initialLocale(): Locale {
  return readLocale(safeLocalStorage()) ?? detectLocale(navigator.languages);
}

/** Opens straight into the translator, in the interface language last chosen. */
export function App(): JSX.Element {
  const [locale, setLocale] = useState(initialLocale);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const changeLocale = useCallback((next: Locale): void => {
    setLocale(next);
    saveLocale(safeLocalStorage(), next);
  }, []);

  return (
    <LocaleContext value={locale}>
      <SpikePage onLocaleChange={changeLocale} />
    </LocaleContext>
  );
}
