import { useEffect, useMemo, useRef, useState, type JSX, type ReactNode } from 'react';
import { Link } from 'react-router';
import { useSettings } from '../../app/settings';
import type { LessonLang } from '../../content/course';
import { PageHeader } from '../../design/controls';
import { cardKey } from '../../engines/lesson/course';
import { dayKey } from '../../engines/progress/days';
import { queueCounts } from '../../engines/srs/queue';
import { CONFUSABLES } from '../../engines/shapes/confusables';
import { clock } from '../../lib/clock';
import { scenesFor, findSceneClip } from '../clips/clipData';
import { SceneArt } from '../clips/SceneArt';
import { COURSE, WORDS } from '../learn/courseData';
import { WordCard, WordPicture } from '../learn/parts';
import { useLessonText } from '../learn/useLearn';
import { drillQuestions, firstMeaning } from '../lookalikes/drill';
import { Inbox } from '../review/Inbox';
import { inboxWords, isSaved, saveWord, unsaveWord, useCards, useSavedWords } from '../words/saved';
import { displayPinyin } from '../words/reading';
import { useChars, usePictures, useShapes, valueOf } from '../words/useContent';
import { feedItems, type FeedItem } from './feedItems';
import { useFeedMessages } from './messages';
import '../../design/learn.css';
import '../clips/clips.css';
import './feed.css';

type Tab = 'feed' | 'words';

function trackLangs(track: string): readonly LessonLang[] {
  if (track === 'both') {
    return ['zh-Hans', 'zh-HK'];
  }
  return track === 'cantonese' ? ['zh-HK'] : ['zh-Hans'];
}

function Card({ kind, children }: { kind: string; children: ReactNode }): JSX.Element {
  return (
    <article className="feed-card panel">
      <span className="mono-label feed-kind">{kind}</span>
      {children}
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
    <Card kind={t.kinds.clip}>
      <SceneArt
        scene={clip.source.scene}
        speakers={clip.source.speakers}
        speaking={first?.speaker ?? null}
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
      <Link className="btn primary" to={`/clips/${clip.id}`}>
        {t.watch}
      </Link>
    </Card>
  );
}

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
  return (
    <Card kind={t.kinds.word}>
      <WordCard word={ref.word} lesson={lesson} />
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
              ref.lang === 'zh-HK'
                ? (ref.word.jyutping ?? '')
                : displayPinyin(ref.word.pinyin ?? ''),
            gloss: ref.word.gloss,
            lang: ref.lang,
            source: 'feed',
          });
        }}
      >
        {isWordSaved ? t.saved(written) : t.save(written)}
      </button>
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
    <Card kind={t.kinds.lookalike}>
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
      <p role="status" className="feed-result">
        {picked === null ? '' : picked === answer ? t.right : t.wrong(answer)}
      </p>
      {picked !== null && (
        <Link className="btn ghost" to="/practice/lookalikes">
          {t.practice}
        </Link>
      )}
    </Card>
  );
}

function StoryItem({ id }: { id: string }): JSX.Element | null {
  const t = useFeedMessages();
  const story = COURSE.stories.find((one) => one.id === id);
  const lesson = useLessonText(story?.lang ?? 'zh-Hans');
  if (!story) {
    return null;
  }
  const first = story.lines[0];
  return (
    <Card kind={t.kinds.story}>
      <div className="row">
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
      <Link className="btn primary" to={`/learn/story/${story.id}`}>
        {t.read}
      </Link>
    </Card>
  );
}

function FeedEntry({
  item,
  meaning,
  lang,
  onMyWords,
}: {
  item: FeedItem;
  meaning: (char: string) => string;
  lang: string;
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
    case 'review':
      return (
        <Card kind={t.kinds.review}>
          <h2 className="feed-title">{t.due(item.count)}</h2>
          <Link className="btn primary" to="/review">
            {t.reviewNow}
          </Link>
        </Card>
      );
    case 'inbox':
      return (
        <Card kind={t.kinds.inbox}>
          <h2 className="feed-title">{t.waiting(item.count)}</h2>
          <button type="button" className="btn primary" onClick={onMyWords}>
            {t.openMyWords}
          </button>
        </Card>
      );
  }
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
          seed,
        },
        pages,
      ),
    [settings.track, words, langs, lookalikes, due, inbox, seed, pages],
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
