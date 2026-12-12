import type { JSX } from 'react';
import { Link, useLocation } from 'react-router';
import { useSettings } from '../../app/settings';
import type { WardrobeItem } from '../../content/wardrobe';
import { db } from '../../data/db';
import { useLocale } from '../../i18n/context';
import { useTalkMessages } from '../talk/messages';
import { markSeen } from './buddyData';

/**
 * Things just earned for the buddy. Playful shows a small celebration;
 * Classic a quiet line. Either way it goes once seen.
 */
export function NewUnlocks({ fresh }: { fresh: readonly WardrobeItem[] }): JSX.Element | null {
  const t = useTalkMessages().buddy;
  const locale = useLocale();
  const playful = useSettings((settings) => settings.experience === 'playful');
  const onWardrobe = useLocation().pathname.endsWith('/me/buddy');
  if (fresh.length === 0) {
    return null;
  }
  const names = fresh.map((item) => item.name[locale]).join(locale === 'en' ? ', ' : '、');
  const seen = (): void => {
    void markSeen(
      db(),
      fresh.map((item) => item.id),
    );
  };
  return (
    <div
      className={playful ? 'panel highlight stack tight new-unlocks' : 'row wrap new-unlocks quiet'}
      role="status"
    >
      {playful ? <strong>{t.newTitle}</strong> : <span className="chip new">{t.newTitle}</span>}
      <span>{t.newDetail(names)}</span>
      <span className="row wrap tight">
        {!onWardrobe && (
          <Link className="btn small-btn" to="/me/buddy" onClick={seen}>
            {t.look}
          </Link>
        )}
        <button type="button" className="btn ghost small-btn" onClick={seen}>
          {t.dismiss}
        </button>
      </span>
    </div>
  );
}
