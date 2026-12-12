import { useLiveQuery } from 'dexie-react-hooks';
import { useState, type JSX } from 'react';
import { Link } from 'react-router';
import { clock } from '../../lib/clock';
import { useSettings } from '../../app/settings';
import { db } from '../../data/db';
import { newToday } from '../../data/review';
import { GoalRing } from '../../design/charts';
import { PageHeader, PillField, Section, Toggle } from '../../design/controls';
import { ChevronIcon } from '../../design/navIcons';
import { dayKey } from '../../engines/progress/days';
import { nextDue, queueCounts } from '../../engines/srs/queue';
import { formatInterval } from '../../engines/srs/cards';
import { useLocale } from '../../i18n/context';
import { useNow } from '../../lib/useNow';
import { useSavedWords, useWordStatuses, useCards } from '../words/saved';
import { useDictionary, valueOf } from '../words/useContent';
import { useVoice } from '../words/voiceContext';
import { activeFaces } from './faces';
import { DeckList } from './DeckList';
import { DECKS_KEY, freshSpecs, parseDecks, type DeckId } from './decks';
import { Inbox } from './Inbox';
import { useReviewMessages } from './messages';
import { Session, type SessionStart } from './Session';
import '../../design/review.css';

export default function ReviewPage(): JSX.Element {
  const t = useReviewMessages();
  const locale = useLocale();
  const settings = useSettings();
  const voice = useVoice();
  const now = useNow();
  const today = dayKey(now);
  const loaded = useDictionary();
  const dictionary = valueOf(loaded);
  const cards = useCards();
  const saved = useSavedWords();
  const statuses = useWordStatuses();
  const decksRow = useLiveQuery(() => db().meta.get(DECKS_KEY), [], null);
  const introduced = useLiveQuery(() => newToday(db(), clock.now()), [today], 0);
  const stats = useLiveQuery(() => db().stats.get(today), [today]);
  const [session, setSession] = useState<{ start: SessionStart; at: number } | null>(null);
  const [extraNew, setExtraNew] = useState(0);

  const decks = parseDecks(decksRow?.value, settings.track);
  const { faces, usable } = activeFaces(settings, voice);
  const playful = settings.experience === 'playful';
  const xpToday = stats?.xp ?? 0;
  const ready = cards !== undefined && decksRow !== null && loaded.status !== 'loading';

  const usableCards = (cards ?? []).filter(usable);
  const fresh = ready ? freshSpecs({ decks, dictionary, cards: cards, faces }).filter(usable) : [];
  const newLeft = Math.max(0, settings.newPerDay + extraNew - introduced);
  const counts = queueCounts({ cards: usableCards, fresh, newLeft, now });
  const toStudy = counts.learning + counts.due + counts.fresh;
  const next = nextDue(usableCards, now);

  const setDecks = (next: DeckId[]): void => {
    void db().meta.put({ key: DECKS_KEY, value: next, updatedAt: clock.now() });
  };

  const begin = async (): Promise<void> => {
    const at = clock.now();
    const snapshot = (await db().cards.toArray()).filter(usable);
    const done = await newToday(db(), at);
    setSession({
      at,
      start: {
        cards: snapshot,
        fresh: freshSpecs({ decks, dictionary, cards: snapshot, faces }).filter(usable),
        newLeft: Math.max(0, settings.newPerDay + extraNew - done),
      },
    });
  };

  if (session) {
    return (
      <main className="page narrow review-page">
        <Session
          start={session.start}
          startedAt={session.at}
          dictionary={dictionary}
          saved={saved}
          statuses={statuses}
          xpToday={xpToday}
          onExit={() => {
            setSession(null);
          }}
        />
      </main>
    );
  }

  return (
    <main className="page split review-page">
      <PageHeader title={t.title} lead={t.lead} />

      <div className="split-main">
        <section className="panel stack" aria-labelledby="review-today">
          <h2 className="section-title" id="review-today">
            {t.today}
          </h2>
          {!ready ? (
            <p className="muted">{t.loading}</p>
          ) : (
            <>
              <div className="today-row">
                <div className="grid-3 today-tiles">
                  <div className="tile key">
                    <div className="mono-label">{t.dueNow}</div>
                    <div className="tile-value">{counts.learning + counts.due}</div>
                  </div>
                  <div className="tile">
                    <div className="mono-label">{t.newWords}</div>
                    <div className="tile-value">{counts.fresh}</div>
                  </div>
                  <div className="tile">
                    <div className="mono-label">{t.cards}</div>
                    <div className="tile-value">
                      {usableCards.filter((card) => !card.suspended).length}
                    </div>
                  </div>
                </div>
                {playful && settings.dailyGoal > 0 && (
                  <div className="stack tight today-goal">
                    <GoalRing
                      value={xpToday}
                      goal={settings.dailyGoal}
                      label={t.progress.goalRing(xpToday, settings.dailyGoal)}
                    />
                    <span className="muted small">
                      {xpToday >= settings.dailyGoal
                        ? t.goalMet
                        : t.goal(xpToday, settings.dailyGoal)}
                    </span>
                  </div>
                )}
              </div>
              {toStudy > 0 ? (
                <button type="button" className="btn primary big" onClick={() => void begin()}>
                  {t.start(toStudy)}
                </button>
              ) : usableCards.length === 0 && fresh.length === 0 ? (
                <p className="muted">{t.nothingYet}</p>
              ) : (
                <div className="stack tight">
                  <p>
                    {t.allDone}
                    {next !== null && ` ${t.nextIn(formatInterval(next - now, locale))}`}
                  </p>
                  {counts.waiting > 0 && (
                    <div className="row wrap">
                      <span className="muted">{t.waiting(counts.waiting)}</span>
                      <button
                        type="button"
                        className="btn"
                        onClick={() => {
                          setExtraNew((extra) => extra + 10);
                        }}
                      >
                        {t.moreNew(Math.min(10, counts.waiting))}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </section>

        <Inbox saved={saved} lang={settings.track === 'cantonese' ? 'zh-HK' : 'zh-Hans'} />
      </div>

      <div className="split-side">
        <DeckList decks={decks} onChange={setDecks} cards={cards ?? []} dictionary={dictionary} />

        <Section title={t.options.title}>
          <PillField
            label={t.options.newPerDay}
            value={settings.newPerDay}
            options={([0, 5, 10, 15, 20, 30] as const).map((value) => ({
              value,
              label: String(value),
            }))}
            onChange={(newPerDay) => {
              settings.update({ newPerDay });
            }}
          />
          <div className="field">
            <span className="field-label">{t.options.faces}</span>
            <span className="muted small">{t.options.facesDetail}</span>
            <p className="small">{t.options.recognise}</p>
          </div>
          <Toggle
            label={t.options.recall}
            detail={t.options.recallDetail}
            checked={settings.faceRecall}
            onChange={(faceRecall) => {
              settings.update({ faceRecall });
            }}
          />
          <Toggle
            label={t.options.listen}
            detail={
              voice.canSpeak('mandarin') || voice.canSpeak('cantonese')
                ? t.options.listenDetail
                : `${t.options.listenDetail}. ${t.options.listenNoVoice}`
            }
            checked={settings.faceListen}
            onChange={(faceListen) => {
              settings.update({ faceListen });
            }}
          />
          <Toggle
            label={t.options.write}
            detail={t.options.writeDetail}
            checked={settings.faceWrite}
            onChange={(faceWrite) => {
              settings.update({ faceWrite });
            }}
          />
        </Section>

        <ul className="link-list panel flush">
          <li>
            <Link className="link-row" to="/me/transfer">
              <span className="stack tight">
                <span className="field-label">{t.options.takeAway}</span>
                <span className="muted small">{t.options.takeAwayDetail}</span>
              </span>
              <ChevronIcon />
            </Link>
          </li>
        </ul>
      </div>
    </main>
  );
}
