import type { JSX, ReactNode } from 'react';
import { Link } from 'react-router';
import { useShellMessages } from '../../app/shellMessages';
import { PageHeader } from '../../design/controls';

/** An honest page for a part of the app that is not built yet. */
export function ComingSoon({
  title,
  lead,
  coming,
  picture,
  children,
}: {
  title: string;
  lead: string;
  coming: readonly string[];
  picture?: ReactNode;
  children?: ReactNode;
}): JSX.Element {
  const t = useShellMessages().common;
  return (
    <main className="page narrow">
      <PageHeader title={title} lead={lead}>
        <span className="chip accent">{t.later}</span>
      </PageHeader>
      {picture}
      {coming.length > 0 && (
        <ul className="steps">
          {coming.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )}
      {children}
      <p>
        <Link className="btn" to="/">
          {t.openTranslator}
        </Link>
      </p>
    </main>
  );
}
