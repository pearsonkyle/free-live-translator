import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, type JSX } from 'react';
import { useSettings } from '../../app/settings';
import { db } from '../../data/db';
import { Forecast, GoalRing, Heatmap, Legend, StackBar, TableView } from '../../design/charts';
import { addDays, dayDate, dayKey } from '../../engines/progress/days';
import { useLocale } from '../../i18n/context';
import { useNow } from '../../lib/useNow';
import { allDeckHealth, healthLabel, healthLegend, healthSegments } from '../review/deckView';
import { hskWords } from '../review/decks';
import { useReviewMessages } from '../review/messages';
import { useCards } from '../words/saved';
import { useDictionary, valueOf } from '../words/useContent';
import { ToneConfusion } from '../speak/ToneConfusion';
import { summarise } from './summary';
import '../../design/review.css';

const WEEKS = 18;
const FORECAST_DAYS = 14;

function Tile({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: boolean;
}): JSX.Element {
  return (
    <div className={accent ? 'tile key' : 'tile'}>
      <div className="mono-label">{label}</div>
      <div className="tile-value">{value}</div>
    </div>
  );
}

/** Streak, words known, a study calendar, what is coming up, decks and HSK coverage. */
export function Dashboard(): JSX.Element {
  const t = useReviewMessages();
  const locale = useLocale();
  const settings = useSettings();
  const now = useNow(60_000);
  const today = dayKey(now);
  const cards = useCards();
  const stats = useLiveQuery(() => db().stats.toArray());
  const dictionaryLoaded = useDictionary();
  const dictionary = valueOf(dictionaryLoaded);
  const playful = settings.experience === 'playful';
  const number = new Intl.NumberFormat(locale);

  const summary = useMemo(
    () => (cards && stats ? summarise(cards, stats, now, FORECAST_DAYS) : null),
    [cards, stats, now],
  );
  const decks = useMemo(() => (cards ? allDeckHealth(cards, dictionary) : []), [cards, dictionary]);
  const hsk = useMemo(() => {
    if (!dictionary || !summary) {
      return [];
    }
    const levels = [1, 2, 3, 4, 5, 6, 7].map((level) => {
      const words = hskWords(dictionary, level);
      const known = words.filter((word) => summary.known['zh-Hans'].has(word)).length;
      return { level, total: words.length, known };
    });
    const furthest = Math.max(
      3,
      ...levels.filter((row) => row.known > 0).map((row) => row.level + 1),
    );
    return levels.filter((row) => row.total > 0 && row.level <= furthest);
  }, [dictionary, summary]);

  // Levels with no deck above (HSK 4 and up) keep their own meters.
  const beyondDecks = hsk.filter(
    (row) => !decks.some((health) => health.id === `hsk${String(row.level)}`),
  );

  if (!summary) {
    return (
      <section className="stack" aria-label={t.progress.title}>
        <p className="muted">{t.loading}</p>
      </section>
    );
  }

  const empty = summary.studyDays === 0 && (cards?.length ?? 0) === 0;
  const dateFormat = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' });
  const forecastTotal = summary.forecast.reduce((sum, count) => sum + count, 0);
  const studiedInView = [...summary.heat.entries()].filter(
    ([day, entry]) => !entry.frozen && day >= addDays(today, -(WEEKS * 7 - 1)),
  ).length;
  const recent = [...(stats ?? [])]
    .filter((day) => day.xp > 0 || day.reviews > 0)
    .sort((a, b) => (a.day < b.day ? 1 : -1))
    .slice(0, 14);

  return (
    <section className="stack" aria-labelledby="progress-title">
      <h2 className="section-title" id="progress-title">
        {t.progress.title}
      </h2>
      <div className="panel stack">
        <div className="grid-2 wide-4 progress-tiles">
          {playful ? (
            <Tile
              label={t.progress.streak}
              value={t.progress.days(summary.streak.current)}
              accent
            />
          ) : (
            <Tile label={t.progress.studyDays} value={number.format(summary.studyDays)} accent />
          )}
          <Tile label={t.progress.wordsKnown} value={number.format(summary.wordsKnown)} />
          <Tile label={t.progress.charsKnown} value={number.format(summary.charsKnown)} />
          <Tile label={t.progress.minutes} value={number.format(summary.minutes)} />
        </div>

        {empty && <p className="muted">{t.progress.empty}</p>}

        {playful && (settings.dailyGoal > 0 || summary.streak.freezes > 0) && (
          <div className="progress-goal">
            {settings.dailyGoal > 0 && (
              <GoalRing
                value={summary.xpToday}
                goal={settings.dailyGoal}
                label={t.progress.goalRing(summary.xpToday, settings.dailyGoal)}
              />
            )}
            <div className="stack tight">
              {settings.dailyGoal > 0 && (
                <span>
                  {summary.xpToday >= settings.dailyGoal
                    ? t.goalMet
                    : t.goal(summary.xpToday, settings.dailyGoal)}
                </span>
              )}
              <span className="muted small">
                {t.progress.freezes(summary.streak.freezes)} · {t.progress.freezeDetail}
              </span>
            </div>
          </div>
        )}

        {!empty && (
          <>
            <div className="stack tight">
              <span className="mono-label">{t.progress.calendar}</span>
              <Heatmap
                days={summary.heat}
                today={today}
                weeks={WEEKS}
                goal={playful ? settings.dailyGoal : 0}
                locale={locale}
                label={t.progress.calendarSummary(studiedInView, WEEKS)}
                describe={t.progress.calendarDay}
                describeFrozen={t.progress.calendarFrozen}
                less={t.progress.less}
                more={t.progress.more}
              />
              <TableView
                summary={t.progress.showTable}
                head={[t.progress.date, t.progress.xp, t.progress.reviews]}
                rows={recent.map((day) => [
                  dateFormat.format(dayDate(day.day)),
                  day.xp,
                  day.reviews,
                ])}
              />
            </div>

            <div className="stack tight">
              <span className="mono-label">{t.progress.forecast}</span>
              <Forecast
                counts={summary.forecast}
                today={today}
                locale={locale}
                label={t.progress.forecastSummary(forecastTotal, FORECAST_DAYS)}
                todayLabel={t.progress.today}
                describe={t.progress.forecastDay}
              />
              <TableView
                summary={t.progress.showTable}
                head={[t.progress.date, t.progress.due]}
                rows={summary.forecast.map((count, i) => [
                  i === 0 ? t.progress.today : dateFormat.format(dayDate(addDays(today, i))),
                  count,
                ])}
              />
            </div>
          </>
        )}

        {decks.length > 0 && (
          <div className="stack tight">
            <span className="mono-label">{t.progress.decks}</span>
            <ul className="deck-list">
              {decks.map((health) => {
                const name = t.decks.names[health.id] ?? health.id;
                // An HSK deck says how many of its words are known, so the level is shown once.
                const known = hsk.find((row) => `hsk${String(row.level)}` === health.id);
                return (
                  <li key={health.id} className="deck-row flush-row">
                    <span className="row tight">
                      <span className="field-label">{name}</span>
                      <span className="spacer" />
                      {known ? (
                        <span
                          className="muted small"
                          role="meter"
                          aria-label={t.progress.hskLevel(known.level)}
                          aria-valuemin={0}
                          aria-valuemax={known.total}
                          aria-valuenow={known.known}
                          aria-valuetext={t.progress.deckKnown(known.known, known.total)}
                        >
                          {t.progress.deckKnown(known.known, known.total)}
                        </span>
                      ) : (
                        <span className="muted small">
                          {health.notStarted > 0
                            ? t.decks.notStarted(health.notStarted, health.total)
                            : t.decks.words(health.total)}
                        </span>
                      )}
                    </span>
                    <StackBar
                      segments={healthSegments(health, t.decks)}
                      label={healthLabel(health, name, t.decks)}
                    />
                  </li>
                );
              })}
            </ul>
            <Legend items={healthLegend(t.decks)} />
            <TableView
              summary={t.progress.showTable}
              head={[
                t.progress.deck,
                t.decks.stages.mature,
                t.decks.stages.young,
                t.decks.stages.learning,
                t.decks.stages.relearning,
                t.decks.stages.notStarted,
              ]}
              rows={decks.map((health) => [
                t.decks.names[health.id] ?? health.id,
                health.mature,
                health.young,
                health.learning,
                health.relearning,
                health.notStarted,
              ])}
            />
          </div>
        )}

        {beyondDecks.length > 0 && (
          <div className="stack tight">
            <span className="mono-label">{t.progress.hsk}</span>
            <span className="muted small">{t.progress.hskDetail}</span>
            <ul className="hsk-meters">
              {beyondDecks.map((row) => {
                const share = row.total === 0 ? 0 : row.known / row.total;
                return (
                  <li key={row.level}>
                    <span>{t.progress.hskLevel(row.level)}</span>
                    <span
                      className="meter"
                      role="meter"
                      aria-label={t.progress.hskLevel(row.level)}
                      aria-valuemin={0}
                      aria-valuemax={row.total}
                      aria-valuenow={row.known}
                      aria-valuetext={`${String(Math.round(share * 100))}%, ${t.progress.hskKnown(row.known, row.total)}`}
                    >
                      <span style={{ width: `${String(share * 100)}%` }} />
                    </span>
                    <span className="hsk-count">
                      {Math.round(share * 100)}% · {t.progress.hskKnown(row.known, row.total)}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        <ToneConfusion
          showMandarin={settings.track !== 'cantonese'}
          showCantonese={settings.track !== 'mandarin'}
        />
      </div>
    </section>
  );
}
