import type { JSX } from 'react';
import { useShellMessages } from '../../app/shellMessages';
import { ComingSoon } from '../learn/ComingSoon';

export default function FeedPage(): JSX.Element {
  const t = useShellMessages().feed;
  return <ComingSoon title={t.title} lead={t.lead} coming={t.coming} />;
}
