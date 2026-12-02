import { createContext, use } from 'react';
import type { Locale } from './locale';
import { MESSAGES, type Messages } from './messages';

/** The interface language. English unless the app sets another. */
export const LocaleContext = createContext<Locale>('en');

export function useLocale(): Locale {
  return use(LocaleContext);
}

/** Interface text in the current language. */
export function useMessages(): Messages {
  return MESSAGES[use(LocaleContext)];
}
