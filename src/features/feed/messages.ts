import { useLocale } from '../../i18n/context';
import type { Locale } from '../../i18n/locale';

export interface FeedMessages {
  title: string;
  lead: string;
  shuffle: string;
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
  lead: 'Short scenes, words and quick quizzes. Nothing plays by itself.',
  shuffle: 'Shuffle',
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
  lead: '小场景、生词和小测验。不会自动播放。',
  shuffle: '换一批',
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
  lead: '小場景、生詞和小測驗。不會自動播放。',
  shuffle: '換一批',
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
