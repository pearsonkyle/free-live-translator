import type { JSX } from 'react';
import { useShellMessages } from '../../app/shellMessages';
import { ComingSoon } from '../learn/ComingSoon';

export default function ReviewPage(): JSX.Element {
  const t = useShellMessages().review;
  return (
    <ComingSoon title={t.title} lead={t.lead} coming={[]}>
      <div className="panel flat empty-state">{t.empty}</div>
    </ComingSoon>
  );
}
