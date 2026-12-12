import type { JSX } from 'react';
import { Link } from 'react-router';
import { useSettings } from '../../app/settings';
import { ACHIEVEMENT_GROUPS, type Achievement } from '../../content/achievements';
import { PageHeader } from '../../design/controls';
import { ruleProgress, type RewardInput } from '../../engines/achievements/rules';
import { useLocale } from '../../i18n/context';
import { achievementsFor, useAchievements } from './achievementsData';
import { Badge } from './BadgeIcon';
import { useAchievementMessages } from './messages';
import { NewAchievements } from './NewAchievements';
import { ruleLink, ruleText } from './ruleText';
import './achievements.css';

function Tile({
  achievement,
  input,
  earned,
}: {
  achievement: Achievement;
  input: RewardInput | undefined;
  earned: boolean;
}): JSX.Element {
  const t = useAchievementMessages();
  const locale = useLocale();
  const progress = input ? ruleProgress(achievement.rule, input) : { done: 0, total: 1 };
  const name = achievement.name[locale];
  return (
    <li className={`achievement${earned ? ' earned' : ''}`}>
      <Badge
        icon={achievement.icon}
        earned={earned}
        share={progress.total > 0 ? progress.done / progress.total : 0}
      />
      <span className="stack tight achievement-text">
        <span className="achievement-name">
          {name}
          {!earned && <span className="visually-hidden"> · {t.notYet}</span>}
        </span>
        <span className="muted small">{ruleText(achievement.rule, t)}</span>
        {earned ? (
          <span className="chip mastered">{t.earned}</span>
        ) : (
          <span className="row tight wrap achievement-next">
            {progress.total > 1 && (
              <span
                className="muted small"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={progress.total}
                aria-valuenow={progress.done}
                aria-label={name}
              >
                {t.progress(progress.done, progress.total)}
              </span>
            )}
            {input && (
              <Link className="small tap-link" to={ruleLink(achievement.rule, input.progress)}>
                {t.go}
              </Link>
            )}
          </span>
        )}
      </span>
    </li>
  );
}

/** Every achievement, grouped, with the way to earn the rest. */
export default function AchievementsPage(): JSX.Element {
  const t = useAchievementMessages();
  const track = useSettings((settings) => settings.track);
  const state = useAchievements(track);
  const shown = achievementsFor(track);
  const earnedCount = state ? shown.filter((item) => state.earned.has(item.id)).length : 0;
  return (
    <main className="page achievements-page">
      <p className="back-link">
        <Link to="/me">← {t.back}</Link>
      </p>
      <PageHeader title={t.title} lead={t.lead} />
      <p className="row wrap tight">
        <span className="chip">{t.earnedCount(earnedCount, shown.length)}</span>
      </p>
      <NewAchievements fresh={state?.fresh ?? []} />
      {ACHIEVEMENT_GROUPS.map((group) => {
        const items = shown.filter((achievement) => achievement.group === group);
        if (items.length === 0) {
          return null;
        }
        return (
          <section key={group} className="stack tight" aria-labelledby={`achievements-${group}`}>
            <h2 className="section-title" id={`achievements-${group}`}>
              {t.groups[group]}
            </h2>
            <ul className="achievement-grid">
              {items.map((achievement) => (
                <Tile
                  key={achievement.id}
                  achievement={achievement}
                  input={state?.input}
                  earned={state?.earned.has(achievement.id) ?? false}
                />
              ))}
            </ul>
          </section>
        );
      })}
      <p className="muted small">{t.quiet}</p>
    </main>
  );
}
