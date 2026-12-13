import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useId, useMemo, useRef, useState, type JSX, type ReactNode } from 'react';
import { Link } from 'react-router';
import { useSettings } from '../../app/settings';
import type { LessonLang } from '../../content/course';
import { db } from '../../data/db';
import { PageHeader } from '../../design/controls';
import { feedTaste, TASTE_DAYS, type FeedSlot, type Taste } from '../../engines/feed/taste';
import { cardKey, nextLesson, unitsFor } from '../../engines/lesson/course';
import { dayKey } from '../../engines/progress/days';
import { queueCounts } from '../../engines/srs/queue';
import { CONFUSABLES } from '../../engines/shapes/confusables';
import { clock } from '../../lib/clock';
import { scenesFor, findSceneClip } from '../clips/clipData';
import { SceneArt } from '../clips/scene/SceneArt';
import { COURSE, WORDS } from '../learn/courseData';
import { WordCard, WordPicture } from '../learn/parts';
import { learnTrack, useLearnProgress, useLessonText } from '../learn/useLearn';
import { drillQuestions, firstMeaning } from '../lookalikes/drill';
import { Inbox } from '../review/Inbox';
import { inboxWords, isSaved, saveWord, unsaveWord, useCards, useSavedWords } from '../words/saved';
import { displayPinyin } from '../words/reading';
import { useChars, usePictures, useShapes, valueOf } from '../words/useContent';
import { feedItems, type FeedItem, type FeedWhy } from './feedItems';
import { useFeedMessages } from './messages';
import '../../design/learn.css';
import '../clips/clips.css';
import './feed.css';

/** Tells the activity log that the learner came from the feed (see useActivity). */
const FROM_FEED = { from: 'feed' } as const;

type Tab = 'feed' | 'words';

function trackLangs(track: string): readonly LessonLang[] {
  if (track === 'both') {
    return ['zh-Hans', 'zh-HK'];
  }
  return track === 'cantonese' ? ['zh-HK'] : ['zh-Hans'];
}

/**
 * One card: what it shows, then a single row with the kind of card on the
 * left and its buttons on the right, where a right thumb reaches them.
 */
function Card({
  kind,
  why,
  note,
  action,
  children,
}: {
  /** What sort of card this is; null hides the label (a quiz once answered). */
  kind: string | null;
  /** Why it is in the feed, behind a "?" button. */
  why?: string;
  /** Shown on the left of the button row, after the kind. */
  note?: ReactNode;
  /** The card's main button. */
  action?: ReactNode;
  children: ReactNode;
}): JSX.Element {
  const t = useFeedMessages();
  const [open, setOpen] = useState(false);
  const whyId = useId();
  return (
    <article className="feed-card panel">
      {children}
      <div className="feed-foot">
        {kind !== null && <span className="mono-label feed-kind">{kind}</span>}
        {note}
        {why !== undefined && (
          <button
            type="button"
            className="btn feed-why-btn"
            aria-label={t.whyTitle}
            title={t.whyTitle}
            aria-expanded={open}
            aria-controls={whyId}
            onClick={() => {
              setOpen(!open);
            }}
          >
            ?
          </button>
        )}
        {action}
      </div>
      {why !== undefined && (
        <p id={whyId} className="muted small feed-why-text" hidden={!open}>
          {why}
        </p>
      )}
    </article>
  );
}

/** The reason a card is in the feed, in words. */
function whyText(
  t: ReturnType<typeof useFeedMessages>,
  why: FeedWhy,
  slot: FeedSlot,
  taste: Taste | null,
): string {
  const lean = taste?.[slot];
  if (why === 'liked' && lean) {
    return t.why.liked(t.why.things[slot], lean.finished, lean.opened);
  }
  return why === 'explore' ? t.why.explore : t.why.mix;
}

function ClipItem({ id, why }: { id: string; why: string }): JSX.Element | null {
  const t = useFeedMessages();
  const clip = findSceneClip(id);
  const lesson = useLessonText(clip?.lang ?? 'zh-Hans');
  if (!clip || clip.source.kind !== 'scene') {
    return null;
  }
  const first = clip.lines[0];
  return (
    <Card
      kind={t.kinds.clip}
      why={why}
      action={
        <Link className="btn primary" to={`/clips/${clip.id}`} state={FROM_FEED}>
          {t.watch}
        </Link>
      }
    >
      <SceneArt
        scene={clip.source.scene}
        speakers={clip.source.speakers}
        speaking={first?.speaker ?? null}
        fill
      />
      <h2 className="feed-title">
        {clip.title}{' '}
        <span className="hz" lang={lesson.markup}>
          {lesson.display(clip.zh)}
        </span>
      </h2>
      {first && (
        <p className="feed-line">
          <span className="hz" lang={lesson.markup}>
            {lesson.display(first.zh)}
          </span>
          <span className="muted small">{first.en}</span>
        </p>
      )}
    </Card>
  );
}

function WordItem({ id, why }: { id: string; why: string }): JSX.Element | null {
  const t = useFeedMessages();
  const ref = WORDS.get(id);
  const lesson = useLessonText(ref?.lang ?? 'zh-Hans');
  const saved = useSavedWords();
  if (!ref) {
    return null;
  }
  const key = cardKey(ref.word);
  const written = lesson.written(ref.word);
  const isWordSaved = isSaved(saved?.get(key));
  const save = (
    <button
      type="button"
      className="btn"
      aria-pressed={isWordSaved}
      onClick={() => {
        if (isWordSaved) {
          void unsaveWord(key);
          return;
        }
        void saveWord({
          word: key,
          romanisation:
            ref.lang === 'zh-HK' ? (ref.word.jyutping ?? '') : displayPinyin(ref.word.pinyin ?? ''),
          gloss: ref.word.gloss,
          lang: ref.lang,
          source: 'feed',
        });
      }}
    >
      {isWordSaved ? t.saved(written) : t.save(written)}
    </button>
  );
  return (
    <Card kind={t.kinds.word} why={why} action={save}>
      <WordCard word={ref.word} lesson={lesson} />
    </Card>
  );
}

function LookAlikeItem({
  answer,
  options,
  meaning,
  lang,
  why,
}: {
  answer: string;
  options: readonly string[];
  meaning: string;
  lang: string;
  why: string;
}): JSX.Element {
  const t = useFeedMessages();
  const [picked, setPicked] = useState<string | null>(null);
  return (
    <Card
      kind={picked === null ? t.kinds.lookalike : null}
      why={why}
      note={
        <span role="status" className="feed-result">
          {picked === null ? '' : picked === answer ? t.right : t.wrong(answer)}
        </span>
      }
      action={
        picked !== null && (
          <Link className="btn ghost" to="/practice/lookalikes" state={FROM_FEED}>
            {t.practice}
          </Link>
        )
      }
    >
      <h2 className="feed-title">{t.which(meaning)}</h2>
      <div className="feed-options" role="group" aria-label={t.which(meaning)}>
        {options.map((char) => (
          <button
            key={char}
            type="button"
            className={
              picked === null
                ? 'feed-option'
                : char === answer
                  ? 'feed-option right'
                  : char === picked
                    ? 'feed-option wrong'
                    : 'feed-option'
            }
            disabled={picked !== null}
            lang={lang}
            onClick={() => {
              setPicked(char);
            }}
          >
            {char}
          </button>
        ))}
      </div>
    </Card>
  );
}

function StoryItem({ id, why }: { id: string; why: string }): JSX.Element | null {
  const t = useFeedMessages();
  const story = COURSE.stories.find((one) => one.id === id);
  const lesson = useLessonText(story?.lang ?? 'zh-Hans');
  if (!story) {
    return null;
  }
  const first = story.lines[0];
  return (
    <Card
      kind={t.kinds.story}
      why={why}
      action={
        <Link className="btn primary" to={`/learn/story/${story.id}`} state={FROM_FEED}>
          {t.read}
        </Link>
      }
    >
      <div className="row feed-head">
        <WordPicture word={{ word: story.picture, gloss: story.title }} size={64} />
        <h2 className="feed-title">
          {story.title}{' '}
          <span className="hz" lang={lesson.markup}>
            {lesson.display(story.zh)}
          </span>
        </h2>
      </div>
      {first && (
        <p className="feed-line">
          <span className="hz" lang={lesson.markup}>
            {lesson.display(first.zh)}
          </span>
          <span className="muted small">{first.en}</span>
        </p>
      )}
    </Card>
  );
}

function FeedEntry({
  item,
  meaning,
  lang,
  taste,
  next,
  onMyWords,
}: {
  item: FeedItem;
  meaning: (char: string) => string;
  lang: string;
  taste: Taste | null;
  next: NextCard | null;
  onMyWords: () => void;
}): JSX.Element | null {
  const t = useFeedMessages();
  switch (item.kind) {
    case 'clip':
      return <ClipItem id={item.id} why={whyText(t, item.why, 'clip', taste)} />;
    case 'word':
      return <WordItem id={item.id} why={whyText(t, item.why, 'word', taste)} />;
    case 'story':
      return <StoryItem id={item.id} why={whyText(t, item.why, 'story', taste)} />;
    case 'lookalike':
      return (
        <LookAlikeItem
          answer={item.answer}
          options={item.options}
          meaning={meaning(item.answer)}
          lang={lang}
          why={whyText(t, item.why, 'lookalike', taste)}
        />
      );
    case 'next':
      return next ? (
        <Card
          kind={t.kinds.next}
          why={t.why.next}
          action={
            <Link className="btn primary" to={`/learn/${next.id}`} state={FROM_FEED}>
              {t.startLesson}
            </Link>
          }
        >
          <h2 className="feed-title">
            {next.title} <span className="muted small feed-detail">{next.detail}</span>
          </h2>
        </Card>
      ) : null;
    case 'review':
      return (
        <Card
          kind={t.kinds.review}
          action={
            <Link className="btn primary" to="/review" state={FROM_FEED}>
              {t.reviewNow}
            </Link>
          }
        >
          <h2 className="feed-title">{t.due(item.count)}</h2>
        </Card>
      );
    case 'inbox':
      return (
        <Card
          kind={t.kinds.inbox}
          action={
            <button type="button" className="btn primary" onClick={onMyWords}>
              {t.openMyWords}
            </button>
          }
        >
          <h2 className="feed-title">{t.waiting(item.count)}</h2>
        </Card>
      );
  }
}

interface NextCard {
  id: string;
  title: string;
  detail: string;
}

/**
 * What the learner leans towards, from the activity before today, so the
 * feed keeps one order all day and changes overnight.
 */
function useTaste(): Taste | null {
  const [dayStart] = useState(() => new Date(clock.now()).setHours(0, 0, 0, 0));
  const visits = useLiveQuery(
    () =>
      db()
        .activity.where('startedAt')
        .between(dayStart - TASTE_DAYS * 86_400_000, dayStart)
        .toArray(),
    [dayStart],
  );
  return useMemo(() => (visits ? feedTaste(visits, dayStart) : null), [visits, dayStart]);
}

/** Adds a page when the end of the feed comes into view, where the browser can tell. */
function useAutoMore(onMore: () => void): (element: HTMLElement | null) => void {
  const observer = useRef<IntersectionObserver | null>(null);
  const more = useRef(onMore);
  useEffect(() => {
    more.current = onMore;
  }, [onMore]);
  useEffect(
    () => () => {
      observer.current?.disconnect();
    },
    [],
  );
  return (element) => {
    observer.current?.disconnect();
    observer.current = null;
    if (!element || typeof IntersectionObserver === 'undefined') {
      return;
    }
    observer.current = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          more.current();
        }
      },
      { rootMargin: '400px' },
    );
    observer.current.observe(element);
  };
}

/**
 * For you: a scroll of scenes, picture words and quick quizzes, and the
 * words saved from clips and reading ("My words"). Nothing plays by itself.
 */
export default function FeedPage(): JSX.Element {
  const t = useFeedMessages();
  const settings = useSettings();
  const [tab, setTab] = useState<Tab>('feed');
  const [pages, setPages] = useState(2);
  const saved = useSavedWords();
  const cards = useCards();
  const pictures = valueOf(usePictures());
  const shapes = valueOf(useShapes());
  const chars = valueOf(useChars());
  const langs = trackLangs(settings.track);
  const mainLang = langs[0] ?? 'zh-Hans';
  const inbox = inboxWords(saved).length;
  const [seed] = useState(() => dayKey(clock.now()));
  const taste = useTaste();
  const progress = useLearnProgress();
  const track = learnTrack(settings.track);
  const nextPlace = useMemo(
    () =>
      progress.ready ? nextLesson(unitsFor(COURSE, track), progress.done, progress.start) : null,
    [progress.ready, progress.done, progress.start, track],
  );
  const next: NextCard | null = nextPlace
    ? {
        id: nextPlace.lesson.id,
        title: nextPlace.lesson.title,
        detail: `${nextPlace.unit.label} · ${nextPlace.unit.title}`,
      }
    : null;

  const due = useMemo(() => {
    if (!cards) {
      return 0;
    }
    const counts = queueCounts({
      cards: cards.filter((card) => !card.suspended),
      fresh: [],
      newLeft: 0,
      now: clock.now(),
    });
    return counts.learning + counts.due;
  }, [cards]);

  const words = useMemo(
    () =>
      [...WORDS.entries()]
        .filter(([, ref]) => langs.includes(ref.lang))
        .filter(([, ref]) => !pictures || pictures.words[cardKey(ref.word)] !== undefined)
        .map(([id]) => id),
    [langs, pictures],
  );

  const glosses = useMemo(() => {
    const map = new Map<string, string>();
    for (const ref of WORDS.values()) {
      if (langs.includes(ref.lang) && Array.from(ref.word.word).length === 1) {
        map.set(ref.word.word, ref.word.gloss);
      }
    }
    return map;
  }, [langs]);

  const meaning = useMemo(
    () =>
      (char: string): string =>
        glosses.get(char) ?? firstMeaning(chars?.get(char)?.definition ?? '') ?? char,
    [glosses, chars],
  );

  const lookalikes = useMemo(() => {
    if (!shapes || !chars) {
      return [];
    }
    const known = [...new Set([...glosses.keys()].flatMap((word) => Array.from(word)))];
    return drillQuestions({
      groups: CONFUSABLES,
      known: known.filter((char) => shapes.has(char)),
      shapes: (char) => shapes.lookAlikes(char).map((near) => near.char),
      gloss: (char) => glosses.get(char) ?? firstMeaning(chars.get(char)?.definition ?? ''),
      seed,
      count: 40,
    });
  }, [shapes, chars, glosses, seed]);

  const items = useMemo(
    () =>
      feedItems(
        {
          clips: scenesFor(settings.track).map((clip) => clip.id),
          words,
          stories: COURSE.stories.filter((story) => langs.includes(story.lang)).map((s) => s.id),
          lookalikes,
          due,
          inbox,
          next: next?.id ?? null,
          taste,
          seed,
        },
        pages,
      ),
    [settings.track, words, langs, lookalikes, due, inbox, next?.id, taste, seed, pages],
  );

  const more = (): void => {
    setPages((count) => count + 1);
  };
  const sentinel = useAutoMore(more);
  const charLang = mainLang === 'zh-HK' || settings.script === 'traditional' ? 'zh-HK' : 'zh-Hans';

  return (
    <main className="page narrow feed-page">
      <PageHeader title={t.title} lead={t.lead} />
      <div className="pills feed-tabs" role="tablist" aria-label={t.tabs}>
        <button
          type="button"
          role="tab"
          className="pill"
          id="feed-tab-feed"
          aria-controls="feed-panel-feed"
          aria-selected={tab === 'feed'}
          onClick={() => {
            setTab('feed');
          }}
        >
          {t.forYou}
        </button>
        <button
          type="button"
          role="tab"
          className="pill"
          id="feed-tab-words"
          aria-controls="feed-panel-words"
          aria-selected={tab === 'words'}
          onClick={() => {
            setTab('words');
          }}
        >
          {t.myWords}
          {inbox > 0 && <span className="chip new feed-badge">{inbox}</span>}
        </button>
      </div>

      {tab === 'feed' ? (
        <section
          id="feed-panel-feed"
          role="tabpanel"
          aria-labelledby="feed-tab-feed"
          className="feed-list"
        >
          {items.length === 0 && <p className="muted">{t.empty}</p>}
          {items.map((item) => (
            <FeedEntry
              key={item.key}
              item={item}
              meaning={meaning}
              lang={charLang}
              taste={taste}
              next={next}
              onMyWords={() => {
                setTab('words');
              }}
            />
          ))}
          {items.length > 0 && (
            <button ref={sentinel} type="button" className="btn ghost block" onClick={more}>
              {t.more}
            </button>
          )}
        </section>
      ) : (
        <section id="feed-panel-words" role="tabpanel" aria-labelledby="feed-tab-words">
          <Inbox saved={saved} lang={mainLang} />
        </section>
      )}
    </main>
  );
}
