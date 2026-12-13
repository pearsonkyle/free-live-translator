import { useState, type JSX } from 'react';
import { Link } from 'react-router';
import { useSettings } from '../../app/settings';
import { PageHeader, Section } from '../../design/controls';
import { ChevronIcon } from '../../design/navIcons';
import {
  PHASES,
  YEAR_WEEKS,
  dailyTarget,
  phaseProgress,
  weekStart,
  type PlanState,
} from '../../engines/plan/yearPlan';
import { addDays, dayDate } from '../../engines/progress/days';
import { useLocale } from '../../i18n/context';
import { useNow } from '../../lib/useNow';
import { paceText, usePlanMessages } from './messages';
import { setPlanStart, usePlan, type PlanView } from './planData';
import './plan.css';

function Tile({ label, value }: { label: string; value: string }): JSX.Element {
  return (
    <div className="tile">
      <div className="mono-label">{label}</div>
      <div className="tile-value">{value}</div>
    </div>
  );
}

/** Where the learner is in the year, and how the pace is going. */
function Now({ view }: { view: PlanView }): JSX.Element {
  const t = usePlanMessages();
  const locale = useLocale();
  const { state } = view;
  const decimal = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  const past = state.week > YEAR_WEEKS;
  const pace = paceText(t, state.daysAhead);
  return (
    <section className="panel highlight plan-now stack tight" aria-labelledby="plan-week">
      <span className="mono-label">
        {t.phases[state.phase.id]} · {t.weeks(state.phase.first, state.phase.last)}
      </span>
      <h2 className="plan-week" id="plan-week">
        {past ? t.afterYear : t.week(state.week)}
      </h2>
      {!past && (
        <p
          className={`plan-pace ${state.daysAhead >= 1 ? 'ahead' : state.daysAhead <= -1 ? 'behind' : 'on'}`}
        >
          {pace}
        </p>
      )}
      {state.catchUp !== null && !past && (
        <p className="muted small">{t.catchUp(decimal.format(state.catchUp))}</p>
      )}
      {view.finish !== null && <p className="muted small">{t.finish(view.finish)}</p>}
    </section>
  );
}

/** What an average day of this part of the year holds. */
function Daily({ state }: { state: PlanState }): JSX.Element {
  const t = usePlanMessages();
  const locale = useLocale();
  const decimal = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  const target = state.target;
  return (
    <Section title={t.daily.title}>
      <div className="grid-3 plan-daily">
        <Tile label={t.daily.lessons} value={decimal.format(target.lessons)} />
        <Tile label={t.daily.words} value={decimal.format(Math.round(target.words))} />
        <Tile label={t.daily.minutes} value={t.aboutMinutes(target.minutes)} />
      </div>
    </Section>
  );
}

function ReviewWeek(): JSX.Element {
  const t = usePlanMessages().reviewWeek;
  const rows: { to: string; title: string; detail: string }[] = [
    { to: '/learn', title: t.tests, detail: t.testsDetail },
    { to: '/review', title: t.review, detail: t.reviewDetail },
    { to: '/learn', title: t.stories, detail: t.storiesDetail },
    { to: '/talk', title: t.talk, detail: t.talkDetail },
  ];
  return (
    <>
      <p className="muted small">{t.lead}</p>
      <ul className="link-list panel flush">
        {rows.map((row) => (
          <li key={row.title}>
            <Link className="link-row" to={row.to}>
              <span className="stack tight">
                <span className="field-label">{row.title}</span>
                <span className="muted small">{row.detail}</span>
              </span>
              <ChevronIcon />
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

/** This week's lessons, with what is done and what comes next. */
function ThisWeek({ view }: { view: PlanView }): JSX.Element {
  const t = usePlanMessages();
  const locale = useLocale();
  const { state, done } = view;
  const format = new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric' });
  const from = weekStart(state.start, state.week);
  const next = state.lessons.find((item) => !done.has(item.place.lesson.id));
  // A week inside one unit names it once, above its lessons.
  const units = new Set(state.thisWeek.map(({ place }) => place.unit.id));
  const oneUnit = units.size === 1 ? state.thisWeek[0]?.place.unit : undefined;
  return (
    <Section title={t.thisWeek}>
      <p className="muted small">
        {t.weekDates(format.format(dayDate(from)), format.format(dayDate(addDays(from, 6))))}
        {oneUnit && ` · ${oneUnit.label} · ${oneUnit.title}`}
      </p>
      {state.phase.id === 'review' || state.thisWeek.length === 0 ? (
        <ReviewWeek />
      ) : (
        <ol className="link-list panel flush plan-lessons">
          {state.thisWeek.map(({ place }) => {
            const id = place.lesson.id;
            const status = done.has(id) ? 'done' : id === next?.place.lesson.id ? 'next' : 'open';
            return (
              <li key={id}>
                <Link
                  className={`link-row plan-lesson ${status}`}
                  to={`/learn/${id}`}
                  state={{ from: 'plan' }}
                  aria-current={status === 'next' ? 'step' : undefined}
                >
                  <span className="plan-mark" aria-hidden="true">
                    {status === 'done' ? '✓' : ''}
                  </span>
                  <span className="stack tight">
                    <span className="field-label">{place.lesson.title}</span>
                    {oneUnit ? (
                      status !== 'open' && <span className="muted small">{t.status[status]}</span>
                    ) : (
                      <span className="muted small">
                        {place.unit.label} · {place.unit.title} · {t.status[status]}
                      </span>
                    )}
                  </span>
                  <ChevronIcon />
                </Link>
              </li>
            );
          })}
        </ol>
      )}
    </Section>
  );
}

/** The four parts of the year, each with its lessons done. */
function Year({ view }: { view: PlanView }): JSX.Element {
  const t = usePlanMessages();
  const { state, done } = view;
  return (
    <Section title={t.year}>
      <p className="muted small">{t.yearDetail}</p>
      <ol className="plan-phases">
        {PHASES.map((phase) => {
          const progress = phaseProgress(state.lessons, done, phase.id);
          const current = state.phase.id === phase.id && state.week <= YEAR_WEEKS;
          const share = progress.total === 0 ? 0 : progress.done / progress.total;
          const minutes = dailyTarget(state.lessons, phase).minutes;
          return (
            <li key={phase.id} className={`panel plan-phase${current ? ' current' : ''}`}>
              <span className="row plan-phase-head">
                <span className="field-label">{t.phases[phase.id]}</span>
                {current && <span className="chip accent">{t.now}</span>}
                <span className="spacer" />
                <span className="muted small">{t.weeks(phase.first, phase.last)}</span>
              </span>
              {progress.total > 0 ? (
                <>
                  <span
                    className="meter"
                    role="meter"
                    aria-label={t.phases[phase.id]}
                    aria-valuemin={0}
                    aria-valuemax={progress.total}
                    aria-valuenow={progress.done}
                    aria-valuetext={t.lessonsDone(progress.done, progress.total)}
                  >
                    <span style={{ width: `${String(share * 100)}%` }} />
                  </span>
                  <span className="muted small">
                    {t.lessonsDone(progress.done, progress.total)} · {t.words(progress.words)} ·{' '}
                    {t.aboutMinutes(minutes)}
                  </span>
                </>
              ) : (
                <span className="muted small">{t.reviewWeek.testsDetail}</span>
              )}
            </li>
          );
        })}
      </ol>
    </Section>
  );
}

/** When the plan starts: the first day of study, or a day the learner picks. */
function StartDate({ view }: { view: PlanView }): JSX.Element {
  const t = usePlanMessages().start;
  const locale = useLocale();
  const [day, setDay] = useState(view.state.start);
  const shown = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(
    dayDate(view.state.start),
  );
  return (
    <Section title={t.title}>
      <p className="muted small">{view.chosen ? t.chosen(shown) : t.detail(shown)}</p>
      <form
        className="row wrap plan-start"
        onSubmit={(event) => {
          event.preventDefault();
          void setPlanStart(day);
        }}
      >
        <label className="field">
          <span className="field-label">{t.label}</span>
          <input
            type="date"
            value={day}
            max={view.state.today}
            onChange={(event) => {
              setDay(event.target.value);
            }}
          />
        </label>
        <button type="submit" className="btn" disabled={day === '' || day === view.state.start}>
          {t.save}
        </button>
        {view.chosen && (
          <button
            type="button"
            className="btn ghost"
            onClick={() => {
              void setPlanStart(null);
            }}
          >
            {t.reset}
          </button>
        )}
      </form>
    </Section>
  );
}

/** The year plan: HSK 1 to HSK 3 in 52 weeks, worked out from what the learner has done. */
export default function PlanPage(): JSX.Element {
  const t = usePlanMessages();
  const track = useSettings((settings) => settings.track);
  const now = useNow(60_000);
  const view = usePlan(now);

  if (track === 'cantonese') {
    return (
      <main className="page plan-page">
        <PageHeader title={t.title} lead={t.lead} />
        <p className="panel">{t.cantonese}</p>
        <p>
          <Link className="btn" to="/learn">
            {t.toLearn}
          </Link>
        </p>
      </main>
    );
  }

  return (
    <main className="page split plan-page">
      <PageHeader title={t.title} lead={t.lead} />
      {view && (
        <>
          <div className="split-main">
            <Now view={view} />
            <Daily state={view.state} />
            <ThisWeek view={view} />
          </div>
          <div className="split-side">
            <Year view={view} />
            <StartDate key={view.state.start} view={view} />
          </div>
        </>
      )}
    </main>
  );
}
