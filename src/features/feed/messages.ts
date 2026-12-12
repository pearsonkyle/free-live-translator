import type { FeedSlot } from '../../engines/feed/taste';
import { useLocale } from '../../i18n/context';
import type { Locale } from '../../i18n/locale';

export interface FeedMessages {
  title: string;
  lead: string;
  forYou: string;
  myWords: string;
  tabs: string;
  kinds: {
    clip: string;
    word: string;
    lookalike: string;
    story: string;
    review: string;
    next: string;
    inbox: string;
  };
  startLesson: string;
  whyTitle: string;
  why: {
    mix: string;
    explore: string;
    liked: (things: string, finished: number, opened: number) => string;
    next: string;
    things: Record<FeedSlot, string>;
  };
  watch: string;
  read: string;
  save: (word: string) => string;
  saved: (word: string) => string;
  which: (meaning: string) => string;
  right: string;
  wrong: (answer: string) => string;
  practice: string;
  due: (count: number) => string;
  reviewNow: string;
  waiting: (count: number) => string;
  openMyWords: string;
  more: string;
  empty: string;
}

const en: FeedMessages = {
  title: 'For you',
  lead: 'Short scenes, picture words and quick quizzes, for when you want something light. Nothing plays by itself.',
  forYou: 'For you',
  myWords: 'My words',
  tabs: 'Feed',
  kinds: {
    clip: 'Scene',
    word: 'Word',
    lookalike: 'Look-alikes',
    story: 'Story',
    review: 'Review',
    next: 'Next lesson',
    inbox: 'My words',
  },
  startLesson: 'Start',
  whyTitle: 'Why this?',
  why: {
    mix: 'Part of the usual mix. Once you have opened a few things, the feed leans towards what you finish.',
    explore:
      'Something you do less often. Two cards in every ten are kept for these, so the feed never narrows to one kind.',
    liked: (things, finished, opened) =>
      `In the last 30 days you finished ${String(finished)} of the ${String(opened)} ${things} you opened, so there are a few more of them.`,
    next: 'The next lesson in the course.',
    things: {
      word: 'lessons, reviews and writing pages',
      clip: 'clips and Talk scenes',
      lookalike: 'look-alike drills',
      story: 'stories and reading pages',
    },
  },
  watch: 'Watch',
  read: 'Read',
  save: (word) => `Save ${word}`,
  saved: (word) => `${word} saved`,
  which: (meaning) => `Which one means “${meaning}”?`,
  right: 'Right!',
  wrong: (answer) => `It was ${answer}.`,
  practice: 'More look-alikes',
  due: (count) => (count === 1 ? '1 card is due.' : `${String(count)} cards are due.`),
  reviewNow: 'Review now',
  waiting: (count) =>
    count === 1 ? '1 saved word is waiting.' : `${String(count)} saved words are waiting.`,
  openMyWords: 'Open My words',
  more: 'More',
  empty: 'Nothing to show yet. Content is still loading.',
};

const zhHans: FeedMessages = {
  title: '推荐',
  lead: '小场景、看图学词和小测验，适合想轻松一下的时候。不会自动播放。',
  forYou: '推荐',
  myWords: '我的生词',
  tabs: '推荐内容',
  kinds: {
    clip: '场景',
    word: '词语',
    lookalike: '形近字',
    story: '故事',
    review: '复习',
    next: '下一课',
    inbox: '我的生词',
  },
  startLesson: '开始',
  whyTitle: '为什么推荐这个？',
  why: {
    mix: '这是平常的组合。你打开过一些内容之后，推荐会偏向你常完成的那一类。',
    explore: '这是你比较少做的内容。每十张卡片里有两张留给这类内容，推荐就不会只剩一种。',
    liked: (things, finished, opened) =>
      `过去 30 天你打开了 ${String(opened)} 次${things}，完成了 ${String(finished)} 次，所以会多推荐一些。`,
    next: '课程里的下一课。',
    things: {
      word: '课程、复习和书写',
      clip: '短片和对话',
      lookalike: '形近字练习',
      story: '故事和阅读',
    },
  },
  watch: '观看',
  read: '阅读',
  save: (word) => `收藏 ${word}`,
  saved: (word) => `已收藏 ${word}`,
  which: (meaning) => `哪个字的意思是“${meaning}”？`,
  right: '对了！',
  wrong: (answer) => `答案是 ${answer}。`,
  practice: '更多形近字',
  due: (count) => `有 ${String(count)} 张卡片要复习。`,
  reviewNow: '现在复习',
  waiting: (count) => `有 ${String(count)} 个收藏的词在等你。`,
  openMyWords: '打开我的生词',
  more: '更多',
  empty: '还没有内容，正在加载。',
};

const zhHant: FeedMessages = {
  title: '推薦',
  lead: '小場景、看圖學詞和小測驗，適合想輕鬆一下的時候。不會自動播放。',
  forYou: '推薦',
  myWords: '我的生詞',
  tabs: '推薦內容',
  kinds: {
    clip: '場景',
    word: '詞語',
    lookalike: '形近字',
    story: '故事',
    review: '溫習',
    next: '下一課',
    inbox: '我的生詞',
  },
  startLesson: '開始',
  whyTitle: '為甚麼推介這個？',
  why: {
    mix: '這是平常的組合。你打開過一些內容之後，推介會偏向你常完成的那一類。',
    explore: '這是你比較少做的內容。每十張卡片裡有兩張留給這類內容，推介就不會只剩一種。',
    liked: (things, finished, opened) =>
      `過去 30 天你打開了 ${String(opened)} 次${things}，完成了 ${String(finished)} 次，所以會多推介一些。`,
    next: '課程裡的下一課。',
    things: {
      word: '課程、溫習和書寫',
      clip: '短片和對話',
      lookalike: '形近字練習',
      story: '故事和閱讀',
    },
  },
  watch: '觀看',
  read: '閱讀',
  save: (word) => `收藏 ${word}`,
  saved: (word) => `已收藏 ${word}`,
  which: (meaning) => `哪個字的意思是「${meaning}」？`,
  right: '對了！',
  wrong: (answer) => `答案是 ${answer}。`,
  practice: '更多形近字',
  due: (count) => `有 ${String(count)} 張卡片要溫習。`,
  reviewNow: '現在溫習',
  waiting: (count) => `有 ${String(count)} 個收藏的詞在等你。`,
  openMyWords: '打開我的生詞',
  more: '更多',
  empty: '還沒有內容，正在載入。',
};

export const FEED_MESSAGES: Record<Locale, FeedMessages> = {
  en,
  'zh-Hans': zhHans,
  'zh-Hant': zhHant,
};

export function useFeedMessages(): FeedMessages {
  return FEED_MESSAGES[useLocale()];
}
