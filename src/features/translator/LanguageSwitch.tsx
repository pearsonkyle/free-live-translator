import type { JSX } from 'react';
import { useMessages } from '../../i18n/context';
import { LOCALES, type Locale } from '../../i18n/locale';

/** Each choice is written in its own language, so anyone can find theirs. */
const NAMES: Record<Locale, string> = {
  en: 'English',
  'zh-Hans': '简体中文',
  'zh-Hant': '繁體中文',
};

export function LanguageSwitch({
  locale,
  onChange,
}: {
  locale: Locale;
  onChange: (locale: Locale) => void;
}): JSX.Element {
  const t = useMessages();
  return (
    <div className="language-switch" role="group" aria-label={t.interfaceLanguage}>
      {LOCALES.map((choice) => (
        <button
          key={choice}
          type="button"
          lang={choice}
          aria-pressed={choice === locale}
          onClick={() => {
            onChange(choice);
          }}
        >
          {NAMES[choice]}
        </button>
      ))}
    </div>
  );
}
