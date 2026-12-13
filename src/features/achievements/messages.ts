import type { AchievementGroup } from '../../content/achievements';
import { useLocale } from '../../i18n/context';
import type { Locale } from '../../i18n/locale';

/** Text for achievements: the shelf on Me, the quiet note on finish screens. */
export interface AchievementMessages {
  title: string;
  lead: string;
  groups: Record<AchievementGroup, string>;
  earnedCount: (earned: number, total: number) => string;
  later: (count: number) => string;
  earned: string;
  notYet: string;
  levels: Record<string, string>;
  rules: {
    unit: (unit: string) => string;
    levelAll: (level: string) => string;
    levelAny: (level: string) => string;
    test: (test: string) => string;
    tones: (count: number, percent: number) => string;
    writing: (count: number, score: number) => string;
    talkScenario: (name: string) => string;
    talkCount: (count: number) => string;
    reviews: (count: number) => string;
    words: (count: number) => string;
    chars: (count: number) => string;
    days: (count: number) => string;
  };
  progress: (done: number, total: number) => string;
  go: string;
  newTitle: string;
  newDetail: (names: string) => string;
  andMore: (shown: string, more: number, total: number) => string;
  look: string;
  dismiss: string;
  meTileDetail: (earned: number, total: number) => string;
  quiet: string;
  back: string;
}

const en: AchievementMessages = {
  title: 'Achievements',
  lead: 'Milestones you reach by learning. They never run out, nothing is random, and they show up only when you finish something.',
  groups: {
    course: 'Course',
    words: 'Words and characters',
    skills: 'Skills',
    habits: 'Days of study',
  },
  earnedCount: (earned, total) => `${String(earned)} of ${String(total)} earned`,
  later: (count) => `${String(count)} more after these`,
  earned: 'Earned',
  notYet: 'Not earned yet',
  levels: {
    foundations: 'Foundations',
    hsk1: 'HSK 1',
    hsk2: 'HSK 2',
    hsk3: 'HSK 3',
    cantonese: 'Cantonese',
  },
  rules: {
    unit: (unit) => `Finish the unit “${unit}”`,
    levelAll: (level) => `Finish every ${level} unit`,
    levelAny: (level) => `Finish a ${level} unit`,
    test: (test) => `Pass “${test}”`,
    tones: (count, percent) =>
      `Get ${String(percent)}% of your last ${String(count)} tones right on the Tones page`,
    writing: (count, score) =>
      `Score ${String(score)} or more on ${String(count)} characters in Write`,
    talkScenario: (name) => `Finish the conversation “${name}”`,
    talkCount: (count) =>
      count === 1
        ? 'Finish a conversation in Talk'
        : `Finish ${String(count)} conversations in Talk`,
    reviews: (count) => `Review ${count.toLocaleString('en')} cards`,
    words: (count) => `Know ${count.toLocaleString('en')} words`,
    chars: (count) => `Know ${count.toLocaleString('en')} characters`,
    days: (count) => `Study on ${String(count)} different days, in a row or not`,
  },
  progress: (done, total) => `${done.toLocaleString('en')} of ${total.toLocaleString('en')}`,
  go: 'Go there',
  newTitle: 'New achievement',
  newDetail: (names) => `You earned: ${names}.`,
  andMore: (shown, more) => `${shown} and ${String(more)} more`,
  look: 'See all',
  dismiss: 'OK',
  meTileDetail: (earned, total) => `${String(earned)} of ${String(total)} earned`,
  quiet:
    'No pop-ups in the middle of a lesson, no sounds, no notifications and no leaderboards. Days of study count whenever they happen; missing a day never takes anything away.',
  back: 'Back to Me',
};

const zhHans: AchievementMessages = {
  title: '成就',
  lead: '学习过程中自然达成的里程碑。不会失去，没有随机，只在你完成某件事时出现。',
  groups: { course: '课程', words: '词和汉字', skills: '技能', habits: '学习天数' },
  earnedCount: (earned, total) => `已获得 ${String(earned)} / ${String(total)}`,
  later: (count) => `之后还有 ${String(count)} 个`,
  earned: '已获得',
  notYet: '还没获得',
  levels: { foundations: '入门', hsk1: 'HSK 1', hsk2: 'HSK 2', hsk3: 'HSK 3', cantonese: '粤语' },
  rules: {
    unit: (unit) => `完成单元“${unit}”`,
    levelAll: (level) => `完成全部${level}单元`,
    levelAny: (level) => `完成一个${level}单元`,
    test: (test) => `通过“${test}”`,
    tones: (count, percent) => `在“声调”页面，最近 ${String(count)} 个声调答对 ${String(percent)}%`,
    writing: (count, score) => `在“书写”中有 ${String(count)} 个字得到 ${String(score)} 分以上`,
    talkScenario: (name) => `完成对话“${name}”`,
    talkCount: (count) => `在“对话”中完成 ${String(count)} 个对话`,
    reviews: (count) => `复习 ${String(count)} 张卡片`,
    words: (count) => `认识 ${String(count)} 个词`,
    chars: (count) => `认识 ${String(count)} 个汉字`,
    days: (count) => `在 ${String(count)} 个不同的日子学习，不必连续`,
  },
  progress: (done, total) => `${String(done)} / ${String(total)}`,
  go: '去完成',
  newTitle: '新成就',
  newDetail: (names) => `你获得了：${names}。`,
  andMore: (shown, _more, total) => `${shown}等 ${String(total)} 项`,
  look: '查看全部',
  dismiss: '好',
  meTileDetail: (earned, total) => `已获得 ${String(earned)} / ${String(total)}`,
  quiet:
    '课程中间不弹窗，没有声音，没有通知，也没有排行榜。学习天数随时累计，少学一天也不会失去任何东西。',
  back: '返回“我”',
};

const zhHant: AchievementMessages = {
  title: '成就',
  lead: '學習過程中自然達成的里程碑。不會失去，沒有隨機，只在你完成某件事時出現。',
  groups: { course: '課程', words: '詞和漢字', skills: '技能', habits: '學習天數' },
  earnedCount: (earned, total) => `已獲得 ${String(earned)} / ${String(total)}`,
  later: (count) => `之後還有 ${String(count)} 個`,
  earned: '已獲得',
  notYet: '還沒獲得',
  levels: { foundations: '入門', hsk1: 'HSK 1', hsk2: 'HSK 2', hsk3: 'HSK 3', cantonese: '粵語' },
  rules: {
    unit: (unit) => `完成單元「${unit}」`,
    levelAll: (level) => `完成全部${level}單元`,
    levelAny: (level) => `完成一個${level}單元`,
    test: (test) => `通過「${test}」`,
    tones: (count, percent) =>
      `在「聲調」頁面，最近 ${String(count)} 個聲調答對 ${String(percent)}%`,
    writing: (count, score) => `在「書寫」中有 ${String(count)} 個字得到 ${String(score)} 分以上`,
    talkScenario: (name) => `完成對話「${name}」`,
    talkCount: (count) => `在「對話」中完成 ${String(count)} 個對話`,
    reviews: (count) => `溫習 ${String(count)} 張卡片`,
    words: (count) => `認識 ${String(count)} 個詞`,
    chars: (count) => `認識 ${String(count)} 個漢字`,
    days: (count) => `在 ${String(count)} 個不同的日子學習，不必連續`,
  },
  progress: (done, total) => `${String(done)} / ${String(total)}`,
  go: '去完成',
  newTitle: '新成就',
  newDetail: (names) => `你獲得了：${names}。`,
  andMore: (shown, _more, total) => `${shown}等 ${String(total)} 項`,
  look: '查看全部',
  dismiss: '好',
  meTileDetail: (earned, total) => `已獲得 ${String(earned)} / ${String(total)}`,
  quiet:
    '課程中間不彈窗，沒有聲音，沒有通知，也沒有排行榜。學習天數隨時累計，少學一天也不會失去任何東西。',
  back: '返回「我」',
};

export const ACHIEVEMENT_MESSAGES: Record<Locale, AchievementMessages> = {
  en,
  'zh-Hans': zhHans,
  'zh-Hant': zhHant,
};

export function useAchievementMessages(): AchievementMessages {
  return ACHIEVEMENT_MESSAGES[useLocale()];
}
