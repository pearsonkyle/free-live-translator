import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, type JSX } from 'react';
import { Link } from 'react-router';
import { useSettings } from '../../app/settings';
import { useShellMessages } from '../../app/shellMessages';
import { db } from '../../data/db';
import { PageHeader, Section } from '../../design/controls';
import { TableView } from '../../design/charts';
import {
  activityMix,
  answersByHour,
  minutesPerDay,
  returnGaps,
  sessionLength,
  studyDays,
  tomorrowChance,
  weeks,
} from '../../engines/habits/habits';
import { addDays, dayDate, dayKey } from '../../engines/progress/days';
import { useLocale } from '../../i18n/context';
import { useNow } from '../../lib/useNow';
import { usePlanMessages } from '../plan/messages';
import { PlanLine } from '../plan/PlanLine';
import { ClearActivity } from './ClearActivity';
import { Columns, FinishBars, HourGrid } from './HabitCharts';
import { useHabitsMessages } from './messages';
import '../../design/review.css';

/** How far back the hour grid and the weekly charts look. */
const WEEKS = 12;
const LOG_DAYS = 182;
/** 1 January 2024 was a Monday. */
const A_MONDAY = '2024-01-01';

/**
 * What is kept, by where it is kept: each place and its usual way to delete
 * are said once, and an item that can also be deleted another way says how.
 */
function KeptList({
  rows,
  deleteWith,
}: {
  rows: readonly (readonly [string, string, string])[];
  deleteWith: (how: string) => string;
}): JSX.Element {
  const places: { where: string; items: (readonly [string, string, string])[] }[] = [];
  for (const row of rows) {
    const place = places.find((candidate) => candidate.where === row[1]);
    if (place) {
      place.items.push(row);
    } else {
      places.push({ where: row[1], items: [row] });
    }
  }
  return (
    <ul className="kept-list">
      {places.map(({ where, items }) => {
        const counts = new Map<string, number>();
        for (const [, , remove] of items) {
          counts.set(remove, (counts.get(remove) ?? 0) + 1);
        }
        const usual = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '';
        return (
          <li key={where}>
            <span className="field-label">{where}</span>
            <span className="muted small">{deleteWith(usual)}</span>
            <ul className="plain-list">
              {items.map(([what, , remove]) => (
                <li key={what}>
                  {what}
                  {remove !== usual && <span className="muted small"> · {deleteWith(remove)}</span>}
                </li>
              ))}
            </ul>
          </li>
        );
      })}
    </ul>
  );
}

function Tile({ label, value }: { label: string; value: string }): JSX.Element {
  return (
    <div className="tile">
      <div className="mono-label">{label}</div>
      <div className="tile-value">{value}</div>
    </div>
  );
}

export default function HabitsPage(): JSX.Element {
  const t = useHabitsMessages();
  const plan = usePlanMessages();
  const track = useSettings((state) => state.track);
  const me = useShellMessages().me;
  const locale = useLocale();
  const now = useNow(60_000);
  const today = dayKey(now);
  const since = dayDate(addDays(today, -LOG_DAYS)).getTime();
  const logs = useLiveQuery(
    () => db().logs.where('reviewedAt').aboveOrEqual(since).toArray(),
    [since],
  );
  const stats = useLiveQuery(() => db().stats.toArray());
  const visits = useLiveQuery(() => db().activity.toArray());

  const number = useMemo(() => new Intl.NumberFormat(locale), [locale]);
  const decimal = useMemo(
    () => new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }),
    [locale],
  );
  const percent = useMemo(
    () => new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }),
    [locale],
  );
  const weekdays = useMemo(() => {
    const format = new Intl.DateTimeFormat(locale, { weekday: 'short' });
    return Array.from({ length: 7 }, (_, i) => format.format(dayDate(addDays(A_MONDAY, i))));
  }, [locale]);
  const weekFormat = useMemo(
    () => new Intl.DateTimeFormat(locale, { month: 'numeric', day: 'numeric' }),
    [locale],
  );

  const data = useMemo(() => {
    if (!logs || !stats || !visits) {
      return null;
    }
    const days = studyDays(stats);
    return {
      days,
      grid: answersByHour(logs),
      dayLength: minutesPerDay(stats),
      gaps: returnGaps(days),
      mix: activityMix(visits),
      visit: sessionLength(visits),
      weeks: weeks(logs, stats, today, WEEKS),
      tomorrow: tomorrowChance(days, today),
    };
  }, [logs, stats, visits, today]);

  const minutes = (value: number | null): string =>
    value === null ? t.none : t.minutes(number.format(Math.max(1, Math.round(value))));
  const hourName = (hour: number): string => `${String(hour).padStart(2, '0')}:00`;

  if (!data) {
    return (
      <main className="page split habits-page">
        <p className="back-link">
          <Link to="/me">← {me.title}</Link>
        </p>
        <PageHeader title={t.title} lead={t.lead} />
      </main>
    );
  }

  const weekNames = data.weeks.map((week) => weekFormat.format(dayDate(week.start)));
  const weekTicks = weekNames.map((name, i) => ((data.weeks.length - 1 - i) % 2 === 0 ? name : ''));
  const hasHistory = data.days.length > 0;

  return (
    <main className="page split habits-page">
      <p className="back-link">
        <Link to="/me">← {me.title}</Link>
      </p>
      <PageHeader title={t.title} lead={t.lead} />

      <div className="split-main">
        {!hasHistory && <p className="panel muted">{t.empty}</p>}

        <div className="grid-2 wide-4">
          <Tile label={t.tiles.days} value={number.format(data.days.length)} />
          <Tile label={t.tiles.dayLength} value={minutes(data.dayLength.median)} />
          <Tile
            label={t.tiles.visit}
            value={data.visit === null ? t.none : minutes(data.visit / 60)}
          />
          <Tile
            label={t.tiles.tomorrow}
            value={hasHistory ? percent.format(data.tomorrow.chance) : t.none}
          />
        </div>

        {hasHistory && (
          <>
            <Section title={t.when.title}>
              <p className="muted small">{t.when.detail}</p>
              <HourGrid
                grid={data.grid}
                weekdays={weekdays}
                label={t.when.label}
                describe={(weekday, hour, count) =>
                  t.when.describe(weekdays[weekday] ?? '', hourName(hour), count)
                }
                less={t.when.less}
                more={t.when.more}
              />
              <TableView
                summary={t.showTable}
                head={[t.when.weekday, ...Array.from({ length: 24 }, (_, hour) => String(hour))]}
                rows={data.grid.map((row, weekday) => [weekdays[weekday] ?? '', ...row])}
              />
            </Section>

            <Section title={t.dayLength.title}>
              <p className="muted small">{t.dayLength.detail(minutes(data.dayLength.median))}</p>
              <Columns
                values={data.dayLength.buckets.map((bucket) => bucket.count)}
                ticks={['<5', '5', '10', '20', '40+']}
                slot={56}
                widest={104}
                label={t.dayLength.title}
                describe={(i) =>
                  t.dayLength.describe(
                    t.dayLength.buckets[i] ?? '',
                    data.dayLength.buckets[i]?.count ?? 0,
                  )
                }
                format={(value) => number.format(value)}
              />
              <TableView
                summary={t.showTable}
                head={[t.dayLength.minutes, t.dayLength.days]}
                rows={data.dayLength.buckets.map((bucket, i) => [
                  t.dayLength.buckets[i] ?? '',
                  bucket.count,
                ])}
              />
            </Section>

            <Section title={t.breaks.title}>
              <p className="muted small">{t.breaks.detail(data.gaps.longest)}</p>
              <Columns
                values={data.gaps.buckets.map((bucket) => bucket.count)}
                ticks={['1', '2', '3–6', '7–13', '14+']}
                slot={56}
                widest={104}
                label={t.breaks.title}
                describe={(i) =>
                  t.breaks.describe(t.breaks.buckets[i] ?? '', data.gaps.buckets[i]?.count ?? 0)
                }
                format={(value) => number.format(value)}
              />
              <TableView
                summary={t.showTable}
                head={[t.breaks.gap, t.breaks.times]}
                rows={data.gaps.buckets.map((bucket, i) => [
                  t.breaks.buckets[i] ?? '',
                  bucket.count,
                ])}
              />
            </Section>
          </>
        )}

        <Section title={t.mix.title}>
          <p className="muted small">{t.mix.detail}</p>
          {data.mix.length === 0 ? (
            <p className="muted">{t.mix.empty}</p>
          ) : (
            <>
              <FinishBars
                rows={data.mix.map((mix) => ({
                  label: t.mix.kinds[mix.kind],
                  opened: mix.opened,
                  finished: mix.finished,
                  detail: `${t.mix.finished(mix.finished, mix.opened)} · ${minutes(mix.minutes)}`,
                }))}
              />
              <TableView
                summary={t.showTable}
                head={t.mix.head}
                rows={data.mix.map((mix) => [
                  t.mix.kinds[mix.kind],
                  mix.opened,
                  mix.finished,
                  Math.round(mix.minutes),
                ])}
              />
            </>
          )}
        </Section>

        {hasHistory && (
          <>
            <Section title={t.accuracy.title}>
              <p className="muted small">{t.accuracy.detail}</p>
              <Columns
                values={data.weeks.map((week) => week.accuracy)}
                ticks={weekTicks}
                focus="last"
                slot={20}
                max={1}
                label={t.accuracy.title}
                describe={(i) => {
                  const week = data.weeks[i];
                  return t.accuracy.describe(
                    weekNames[i] ?? '',
                    week?.accuracy == null ? null : percent.format(week.accuracy),
                    week?.answers ?? 0,
                  );
                }}
                format={(value) => percent.format(value)}
              />
              <TableView
                summary={t.showTable}
                head={[t.accuracy.week, t.accuracy.value, t.accuracy.answers]}
                rows={data.weeks.map((week, i) => [
                  weekNames[i] ?? '',
                  week.accuracy === null ? t.none : percent.format(week.accuracy),
                  week.answers,
                ])}
              />
            </Section>

            <Section title={t.pace.title}>
              <p className="muted small">{t.pace.detail}</p>
              <Columns
                values={data.weeks.map((week) => week.wordsPerHour)}
                ticks={weekTicks}
                focus="last"
                slot={20}
                label={t.pace.title}
                describe={(i) => {
                  const week = data.weeks[i];
                  return t.pace.describe(
                    weekNames[i] ?? '',
                    week?.wordsPerHour == null ? null : decimal.format(week.wordsPerHour),
                    Math.round(week?.minutes ?? 0),
                  );
                }}
                format={(value) => decimal.format(value)}
              />
              <TableView
                summary={t.showTable}
                head={[t.pace.week, t.pace.value, t.pace.minutes]}
                rows={data.weeks.map((week, i) => [
                  weekNames[i] ?? '',
                  week.wordsPerHour === null ? t.none : decimal.format(week.wordsPerHour),
                  Math.round(week.minutes),
                ])}
              />
            </Section>
          </>
        )}
      </div>

      <div className="split-side">
        {track !== 'cantonese' && (
          <Section title={plan.title}>
            <PlanLine />
          </Section>
        )}

        {hasHistory && (
          <Section title={t.tomorrow.title} className="tomorrow-card">
            <p>
              {t.tomorrow.explain(
                data.tomorrow.today,
                data.tomorrow.similar,
                data.tomorrow.followed,
                data.tomorrow.window,
              )}
            </p>
            <p className="formula">
              {t.tomorrow.formula(
                data.tomorrow.followed,
                data.tomorrow.similar,
                percent.format(data.tomorrow.chance),
              )}
            </p>
            <p className="muted small">{t.tomorrow.note}</p>
          </Section>
        )}

        <Section title={t.attention.title}>
          <p>{t.attention.intro}</p>
          <h3 className="field-label">{t.attention.theyTitle}</h3>
          <ul className="plain-list">
            {t.attention.they.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <h3 className="field-label">{t.attention.weTitle}</h3>
          <ul className="plain-list">
            {t.attention.we.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </Section>

        <Section title={t.kept.title} className="kept-panel">
          <p className="muted small">{t.kept.detail}</p>
          <KeptList rows={t.kept.rows} deleteWith={t.kept.deleteWith} />
          <ClearActivity />
        </Section>
      </div>
    </main>
  );
}
