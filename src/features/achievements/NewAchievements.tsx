import type { JSX } from 'react';
import { Link, useLocation } from 'react-router';
import { useSettings } from '../../app/settings';
import type { Achievement } from '../../content/achievements';
import { db } from '../../data/db';
import { useLocale } from '../../i18n/context';
import { markSeen } from './achievementsData';
import { Badge } from './BadgeIcon';
import { useAchievementMessages } from './messages';
import './achievements.css';

/**
 * Achievements just earned, shown on a finish screen and on the shelf, never
 * in the middle of an exercise. Playful shows the badges; Classic a quiet
 * line. Either way it goes once seen.
 */
export function NewAchievements({ fresh }: { fresh: readonly Achievement[] }): JSX.Element | null {
  const t = useAchievementMessages();
  const locale = useLocale();
  const playful = useSettings((settings) => settings.experience === 'playful');
  const onShelf = useLocation().pathname.endsWith('/me/achievements');
  if (fresh.length === 0) {
    return null;
  }
  const names = fresh
    .map((achievement) => achievement.name[locale])
    .join(locale === 'en' ? ', ' : '、');
  const seen = (): void => {
    void markSeen(
      db(),
      fresh.map((achievement) => achievement.id),
    );
  };
  return (
    <div
      className={playful ? 'panel new-achievements' : 'row wrap new-achievements quiet'}
      role="status"
    >
      {playful && (
        <span className="new-badges" aria-hidden="true">
          {fresh.slice(0, 3).map((achievement) => (
            <Badge key={achievement.id} icon={achievement.icon} earned share={1} size={44} />
          ))}
        </span>
      )}
      <span className="stack tight new-achievements-text">
        {playful ? <strong>{t.newTitle}</strong> : <span className="chip new">{t.newTitle}</span>}
        <span>{t.newDetail(names)}</span>
      </span>
      <span className="row wrap tight">
        {!onShelf && (
          <Link className="btn small-btn" to="/me/achievements" onClick={seen}>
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
