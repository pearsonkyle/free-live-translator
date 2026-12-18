import type { JSX } from 'react';
import { Link } from 'react-router';
import { PageHeader } from '../design/controls';
import { useShellMessages } from './shellMessages';

export default function NotFoundPage(): JSX.Element {
  const t = useShellMessages();
  return (
    <main className="page narrow">
      <PageHeader title={t.notFound.title} lead={t.notFound.detail} />
      <p>
        <Link className="btn" to="/translate">
          {t.common.openTranslator}
        </Link>
      </p>
    </main>
  );
}
