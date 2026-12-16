import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useRef, useState, type JSX, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { useSettings } from '../../app/settings';
import type { LessonLang } from '../../content/course';
import { db } from '../../data/db';
import { PageHeader } from '../../design/controls';
import { feedTaste, TASTE_DAYS, type Taste } from '../../engines/feed/taste';
import { cardKey, nextLesson, unitsFor } from '../../engines/lesson/course';

import { queueCounts } from '../../engines/srs/queue';
import { CONFUSABLES } from '../../engines/shapes/confusables';
import { clock } from '../../lib/clock';
import { scenesFor, findSceneClip } from '../clips/clipData';
import { SceneArt } from '../clips/scene/SceneArt';
import { COURSE, WORDS } from '../learn/courseData';
import { StoryCover } from '../learn/StoryCover';
import { SpeakButton, WordFace, WordPicture } from '../learn/parts';
import { useStoryLanguage, learnTrack, useLearnProgress, useLessonText } from '../learn/useLearn';
import { drillQuestions, firstMeaning } from '../lookalikes/drill';
import { Inbox } from '../review/Inbox';
import { inboxWords, isSaved, saveWord, unsaveWord, useCards, useSavedWords } from '../words/saved';
import { displayPinyin } from '../words/reading';
import { wordIllustration } from '../words/art';
import { useChars, useShapes, valueOf } from '../words/useContent';
import { feedItems, type FeedItem } from './feedItems';
import { useFeedMessages } from './messages';
import '../../design/learn.css';
import '../clips/clips.css';
import './feed.css';

/** Tells the activity log that the learner came from the feed (see useActivity). */
const firstVisit = String(clock.now());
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
  note,
  action,
  children,
}: {
  /** What sort of card this is; null hides the label (a quiz once answered). */
  kind: string | null;
  /** Shown on the left of the button row, after the kind. */
  note?: ReactNode;
  /** The card's main button. */
  action?: ReactNode;
  children: ReactNode;
}): JSX.Element {
  return (
    <article className="feed-card panel">
      {children}
      <div className="feed-foot">
        {kind !== null && <span className="mono-label feed-kind">{kind}</span>}
        {note}
        {action}
      </div>
    </article>
  );
}

function ClipItem({ id }: { id: string }): JSX.Element | null {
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
      action={
        <Link className="btn primary" to={`/clips/${clip.id}`} state={FROM_FEED}>
          {t.watch}
        </Link>
      }
    >
      <SceneArt
        episode={clip.id}
        scene={clip.source.scene}
        speakers={clip.source.speakers}
        speaking={first?.speaker ?? null}
        still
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

/**
 * A word as one row: its picture, the word with its reading above, the
 * meaning, and the sound button on the right, above Save. A meaning too long
 * for the row moves under the picture.
 */
function WordItem({ id }: { id: string }): JSX.Element | null {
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
    <Card kind={t.kinds.word} action={save}>
      <div className="feed-word">
        <div className="feed-word-main">
          <WordPicture word={ref.word} size={64} />
          <WordFace word={ref.word} lesson={lesson} reading="show" />
          <p className="word-gloss feed-word-gloss">{ref.word.gloss}</p>
        </div>
        <SpeakButton text={written} lesson={lesson} />
      </div>
    </Card>
  );
}

function LookAlikeItem({
  answer,
  options,
  meaning,
  lang,
}: {
  answer: string;
  options: readonly string[];
  meaning: string;
  lang: string;
}): JSX.Element {
  const t = useFeedMessages();
  const [picked, setPicked] = useState<string | null>(null);
  return (
    <Card
      kind={picked === null ? t.kinds.lookalike : null}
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

function StoryItem({ id }: { id: string }): JSX.Element | null {
  const t = useFeedMessages();
  const story = COURSE.stories.find((one) => one.id === id);
  const language = useStoryLanguage(story?.lang ?? 'zh-Hans');
  const lesson = useLessonText(language);
  if (!story) {
    return null;
  }
  const first = story.lines[0];
  return (
    <Card
      kind={t.kinds.story}
      action={
        <Link className="btn primary" to={`/learn/story/${story.id}`} state={FROM_FEED}>
          {t.read}
        </Link>
      }
    >
      <div className="row feed-head">
        <StoryCover story={story} width={108} />
        <h2 className="feed-title">
          {story.title}{' '}
          <span className="hz" lang={lesson.markup}>
            {lesson.display(language === story.lang ? story.zh : story.alternateTitle)}
          </span>
        </h2>
      </div>
      {first && (
        <p className="feed-line">
          <span className="hz" lang={lesson.markup}>
            {lesson.display(language === story.lang ? first.zh : first.alternate)}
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
  next,
  onMyWords,
}: {
  item: FeedItem;
  meaning: (char: string) => string;
  lang: string;
  next: NextCard | null;
  onMyWords: () => void;
}): JSX.Element | null {
  const t = useFeedMessages();
  switch (item.kind) {
    case 'clip':
      return <ClipItem id={item.id} />;
    case 'word':
      return <WordItem id={item.id} />;
    case 'story':
      return <StoryItem id={item.id} />;
    case 'lookalike':
      return (
        <LookAlikeItem
          answer={item.answer}
          options={item.options}
          meaning={meaning(item.answer)}
          lang={lang}
        />
      );
    case 'next':
      return next ? (
        <Card
          kind={t.kinds.next}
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

  const shapes = valueOf(useShapes());
  const chars = valueOf(useChars());
  const langs = trackLangs(settings.track);
  const mainLang = langs[0] ?? 'zh-Hans';
  const inbox = inboxWords(saved).length;
  const location = useLocation();
  const navigate = useNavigate();
  const seed = location.key === 'default' ? firstVisit : location.key;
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
        .filter(([, ref]) => wordIllustration(cardKey(ref.word)) !== undefined)
        .map(([id]) => id),
    [langs],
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
          stories: COURSE.stories.map((s) => s.id),
          lookalikes,
          due,
          inbox,
          next: next?.id ?? null,
          taste,
          seed,
        },
        pages,
      ),
    [settings.track, words, lookalikes, due, inbox, next?.id, taste, seed, pages],
  );

  const more = (): void => {
    setPages((count) => count + 1);
  };
  const sentinel = useAutoMore(more);
  const charLang = mainLang === 'zh-HK' || settings.script === 'traditional' ? 'zh-HK' : 'zh-Hans';

  return (
    <main className="page narrow feed-page">
      <PageHeader title={t.title} lead={t.lead} />
      <div className="row wrap">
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

        {tab === 'feed' && (
          <button
            type="button"
            className="btn ghost small-btn"
            onClick={() => {
              setPages(2);
              void navigate(location.pathname + location.search, { replace: true });
            }}
          >
            {t.shuffle}
          </button>
        )}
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
