import { useLiveQuery } from 'dexie-react-hooks';
import { type JSX } from 'react';
import { Link } from 'react-router';
import { useSettings } from '../../app/settings';
import { useShellMessages } from '../../app/shellMessages';
import { db } from '../../data/db';
import { PageHeader } from '../../design/controls';
import { ChevronIcon } from '../../design/navIcons';
import { studyDays } from '../../engines/habits/habits';
import { dayDate } from '../../engines/progress/days';
import { useLocale } from '../../i18n/context';
import { achievementsFor, useAchievements } from '../achievements/achievementsData';
import { Badge } from '../achievements/BadgeIcon';
import { useAchievementMessages } from '../achievements/messages';
import { Dashboard } from '../progress/Dashboard';
import { usePlanMessages } from '../plan/messages';
import { SettingLink } from './SettingLink';
import '../achievements/achievements.css';

/**
 * One card for achievements: anything new (named, with its badges), how many
 * are earned, and the way to the shelf, where new ones are marked as seen.
 */
function AchievementsTile(): JSX.Element {
  const t = useAchievementMessages();
  const locale = useLocale();
  const track = useSettings((settings) => settings.track);
  const state = useAchievements(track);
  const shown = achievementsFor(track);
  const earned = state ? shown.filter((item) => state.earned.has(item.id)) : [];
  const fresh = state?.fresh ?? [];
  const badges = fresh.length > 0 ? fresh.slice(0, 3) : earned.slice(-3);
  const first = fresh
    .slice(0, 3)
    .map((item) => item.name[locale])
    .join(locale === 'en' ? ', ' : '、');
  const names = fresh.length > 3 ? t.andMore(first, fresh.length - 3, fresh.length) : first;
  return (
    <Link
      className={`panel entry-card me-achievements${fresh.length > 0 ? ' has-news' : ''}`}
      to="/me/achievements"
    >
      <span className="badges" aria-hidden="true">
        {badges.length > 0
          ? badges.map((item) => (
              <Badge key={item.id} icon={item.icon} earned share={1} size={40} />
            ))
          : shown
              .slice(0, 3)
              .map((item) => (
                <Badge key={item.id} icon={item.icon} earned={false} share={0} size={40} />
              ))}
      </span>
      <span className="stack tight">
        <span className="row tight wrap">
          <span className="field-label">{t.title}</span>
          {fresh.length > 0 && <span className="chip new">{t.newTitle}</span>}
        </span>
        {fresh.length > 0 && <span className="small">{t.newDetail(names)}</span>}
        <span className="muted small">{t.meTileDetail(earned.length, shown.length)}</span>
      </span>
      <ChevronIcon />
    </Link>
  );
}

/** Who is learning what: the track, the script and when the record starts. */
function ProfileCard(): JSX.Element {
  const t = useShellMessages().me;
  const locale = useLocale();
  const settings = useSettings();
  const stats = useLiveQuery(() => db().stats.toArray());
  const first = stats ? studyDays(stats)[0] : undefined;
  const track = { mandarin: t.mandarin, cantonese: t.cantonese, both: t.both }[settings.track];
  const script = settings.script === 'simplified' ? t.simplified : t.traditional;
  const glyph =
    settings.track === 'cantonese' ? '粵' : settings.script === 'simplified' ? '学' : '學';
  return (
    <div className="panel profile-card">
      <span className="profile-glyph hz" aria-hidden="true">
        {glyph}
      </span>
      <span className="stack tight">
        <span className="profile-name">
          {settings.track === 'both' ? `${t.mandarin} · ${t.cantonese}` : t.learningTrack(track)}
        </span>
        <span className="muted small">
          {script} ·{' '}
          {stats === undefined
            ? ''
            : first
              ? t.since(
                  new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(dayDate(first)),
                )
              : t.notStarted}
        </span>
      </span>
      <Link className="btn ghost profile-settings" to="/me/settings">
        {t.settings}
      </Link>
    </div>
  );
}

/** Me: who is learning, how it is going, and the way to everything personal. */
export default function MePage(): JSX.Element {
  const t = useShellMessages().me;
  const plan = usePlanMessages();
  const settings = useSettings();
  return (
    <main className="page split me-page">
      <PageHeader title={t.title} lead={t.lead} />

      <div className="split-main">
        <ProfileCard />
        <Dashboard />
      </div>

      <div className="split-side">
        <AchievementsTile />
        <ul className="link-list panel flush me-links">
          {settings.track !== 'cantonese' && (
            <SettingLink to="/plan" title={plan.seePlan} detail={plan.meDetail} />
          )}
          <SettingLink to="/me/habits" title={t.habits} detail={t.habitsDetail} />
          <SettingLink to="/notes" title={t.notes} detail={t.notesDetail} />
          <SettingLink to="/me/settings" title={t.settings} detail={t.settingsDetail} />
          <SettingLink to="/me/offline" title={t.offline} detail={t.offlineDetail} />
          <SettingLink to="/me/transfer" title={t.transfer} detail={t.transferDetail} />
          <SettingLink to="/about" title={t.about} detail={t.aboutDetail} />
        </ul>
        <p className="muted small">{t.privacyNote}</p>
      </div>
    </main>
  );
}
