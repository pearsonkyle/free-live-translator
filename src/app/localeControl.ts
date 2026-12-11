import { createContext, use } from 'react';
import type { Locale } from '../i18n/locale';

/** Changes the interface language; App provides it. */
export const SetLocaleContext = createContext<(locale: Locale) => void>(() => undefined);

export function useSetLocale(): (locale: Locale) => void {
  return use(SetLocaleContext);
}
