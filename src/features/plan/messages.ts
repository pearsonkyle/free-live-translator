import type { PhaseId } from '../../engines/plan/yearPlan';
import { useLocale } from '../../i18n/context';
import type { Locale } from '../../i18n/locale';

/** Text for the year plan (/plan) and its line on Learn. */
export interface PlanMessages {
  title: string;
  lead: string;
  week: (week: number) => string;
  afterYear: string;
  phases: Record<PhaseId, string>;
  weeks: (first: number, last: number) => string;
  onTrack: string;
  ahead: (days: number) => string;
  behind: (days: number) => string;
  catchUp: (lessons: string) => string;
  finish: (week: number) => string;
  daily: { title: string; lessons: string; words: string; minutes: string };
  aboutMinutes: (minutes: number) => string;
  thisWeek: string;
  weekDates: (from: string, to: string) => string;
  status: { done: string; next: string; open: string };
  reviewWeek: {
    lead: string;
    tests: string;
    testsDetail: string;
    review: string;
    reviewDetail: string;
    stories: string;
    storiesDetail: string;
    talk: string;
    talkDetail: string;
  };
  year: string;
  yearDetail: string;
  lessonsDone: (done: number, total: number) => string;
  words: (count: number) => string;
  now: string;
  start: {
    title: string;
    detail: (date: string) => string;
    chosen: (date: string) => string;
    label: string;
    save: string;
    reset: string;
  };
  cantonese: string;
  toLearn: string;
  learnLine: (week: number, pace: string) => string;
  seePlan: string;
  meDetail: string;
}

const en: PlanMessages = {
  title: 'Year plan',
  lead: 'From your first sounds to HSK 3 in 52 weeks: a short lesson most days, and your reviews. It moves with you.',
  week: (week) => `Week ${String(week)} of 52`,
  afterYear: 'The year is done. Keep going at your own pace: every lesson stays open.',
  phases: { hsk1: 'HSK 1', hsk2: 'HSK 2', hsk3: 'HSK 3', review: 'Review and tests' },
  weeks: (first, last) => `weeks ${String(first)}–${String(last)}`,
  onTrack: 'On track',
  ahead: (days) => (days === 1 ? '1 day ahead' : `${String(days)} days ahead`),
  behind: (days) => (days === 1 ? '1 day behind' : `${String(days)} days behind`),
  catchUp: (lessons) =>
    `About ${lessons} lessons a day for two weeks brings you back on track. Or move the start date below: it is your plan.`,
  finish: (week) => `At your pace of the last two weeks, you would finish in week ${String(week)}.`,
  daily: {
    title: 'A day, on average',
    lessons: 'Lessons',
    words: 'New words',
    minutes: 'Time',
  },
  aboutMinutes: (minutes) => `${String(minutes)} min`,
  thisWeek: 'This week',
  weekDates: (from, to) => `${from} – ${to}`,
  status: { done: 'Done', next: 'Up next', open: 'Not yet' },
  reviewWeek: {
    lead: 'No new lessons: these weeks are for going over the year and trying the level tests again.',
    tests: 'Level tests',
    testsDetail: 'Try HSK 1, 2 and 3 again, one a week',
    review: 'Review',
    reviewDetail: 'Clear the cards that are due, every day',
    stories: 'Stories',
    storiesDetail: 'Read them again: you will understand much more now',
    talk: 'Talk',
    talkDetail: 'Go through the role-plays, or chat freely with your own AI',
  },
  year: 'The year',
  yearDetail:
    'Each level’s lessons, the units’ own and the word sets, spread evenly over its weeks.',
  lessonsDone: (done, total) => `${String(done)} of ${String(total)} lessons`,
  words: (count) => `${String(count)} words`,
  now: 'now',
  start: {
    title: 'Start date',
    detail: (date) => `The plan started on your first day of study, ${date}.`,
    chosen: (date) => `The plan starts on ${date}, the day you chose.`,
    label: 'Start the plan on',
    save: 'Save',
    reset: 'Use my first day of study',
  },
  cantonese:
    'The year plan follows the Mandarin course. The Cantonese course is short, and has no plan: its units are on Learn.',
  toLearn: 'Go to Learn',
  learnLine: (week, pace) => `Week ${String(week)} of the year plan · ${pace}`,
  seePlan: 'Year plan',
  meDetail: 'HSK 1 to HSK 3 in 52 weeks, and where you are in it',
};

const zhHans: PlanMessages = {
  title: '年度计划',
  lead: '52 周从第一个音学到 HSK 三级：大多数日子学一节短课，再加复习。计划会跟着你调整。',
  week: (week) => `第 ${String(week)} 周，共 52 周`,
  afterYear: '这一年结束了。按自己的节奏继续学吧：所有课程都可以随时打开。',
  phases: { hsk1: 'HSK 一级', hsk2: 'HSK 二级', hsk3: 'HSK 三级', review: '复习和测试' },
  weeks: (first, last) => `第 ${String(first)}–${String(last)} 周`,
  onTrack: '进度正常',
  ahead: (days) => `提前 ${String(days)} 天`,
  behind: (days) => `落后 ${String(days)} 天`,
  catchUp: (lessons) =>
    `接下来两周每天大约学 ${lessons} 课，就能赶上计划。也可以在下面改开始日期：这是你自己的计划。`,
  finish: (week) => `按最近两周的速度，你会在第 ${String(week)} 周学完。`,
  daily: { title: '平均每天', lessons: '课程', words: '新词', minutes: '时间' },
  aboutMinutes: (minutes) => `${String(minutes)} 分钟`,
  thisWeek: '本周',
  weekDates: (from, to) => `${from} – ${to}`,
  status: { done: '已完成', next: '下一课', open: '未开始' },
  reviewWeek: {
    lead: '没有新课：这几周用来回顾这一年，并再做一次各级测试。',
    tests: '水平测试',
    testsDetail: '每周再做一次 HSK 一、二、三级测试',
    review: '复习',
    reviewDetail: '每天把到期的卡片复习完',
    stories: '故事',
    storiesDetail: '再读一遍：现在你能看懂多得多',
    talk: '对话',
    talkDetail: '练习角色对话，或者和你自己的 AI 自由聊天',
  },
  year: '这一年',
  yearDetail: '每一级的课程（单元课程和词语组）平均分配到这一级的各周。',
  lessonsDone: (done, total) => `${String(done)} / ${String(total)} 课`,
  words: (count) => `${String(count)} 个词`,
  now: '现在',
  start: {
    title: '开始日期',
    detail: (date) => `计划从你第一天学习开始：${date}。`,
    chosen: (date) => `计划从你选择的日期开始：${date}。`,
    label: '计划开始于',
    save: '保存',
    reset: '用我第一天学习的日期',
  },
  cantonese: '年度计划按普通话课程安排。粤语课程比较短，没有年度计划：单元都在“学习”页。',
  toLearn: '去“学习”',
  learnLine: (week, pace) => `年度计划第 ${String(week)} 周 · ${pace}`,
  seePlan: '年度计划',
  meDetail: '52 周从 HSK 一级到三级，看看你学到哪儿了',
};

const zhHant: PlanMessages = {
  title: '年度計劃',
  lead: '52 週從第一個音學到 HSK 三級：大多數日子學一節短課，再加溫習。計劃會跟著你調整。',
  week: (week) => `第 ${String(week)} 週，共 52 週`,
  afterYear: '這一年結束了。按自己的節奏繼續學吧：所有課程都可以隨時打開。',
  phases: { hsk1: 'HSK 一級', hsk2: 'HSK 二級', hsk3: 'HSK 三級', review: '溫習和測驗' },
  weeks: (first, last) => `第 ${String(first)}–${String(last)} 週`,
  onTrack: '進度正常',
  ahead: (days) => `提前 ${String(days)} 天`,
  behind: (days) => `落後 ${String(days)} 天`,
  catchUp: (lessons) =>
    `接下來兩週每天大約學 ${lessons} 課，就能趕上計劃。也可以在下面改開始日期：這是你自己的計劃。`,
  finish: (week) => `按最近兩週的速度，你會在第 ${String(week)} 週學完。`,
  daily: { title: '平均每天', lessons: '課程', words: '新詞', minutes: '時間' },
  aboutMinutes: (minutes) => `${String(minutes)} 分鐘`,
  thisWeek: '本週',
  weekDates: (from, to) => `${from} – ${to}`,
  status: { done: '已完成', next: '下一課', open: '未開始' },
  reviewWeek: {
    lead: '沒有新課：這幾週用來回顧這一年，並再做一次各級測驗。',
    tests: '程度測驗',
    testsDetail: '每週再做一次 HSK 一、二、三級測驗',
    review: '溫習',
    reviewDetail: '每天把到期的卡片溫習完',
    stories: '故事',
    storiesDetail: '再讀一遍：現在你能看懂多得多',
    talk: '對話',
    talkDetail: '練習角色對話，或者和你自己的 AI 自由聊天',
  },
  year: '這一年',
  yearDetail: '每一級的課程（單元課程和詞語組）平均分配到這一級的各週。',
  lessonsDone: (done, total) => `${String(done)} / ${String(total)} 課`,
  words: (count) => `${String(count)} 個詞`,
  now: '現在',
  start: {
    title: '開始日期',
    detail: (date) => `計劃從你第一天學習開始：${date}。`,
    chosen: (date) => `計劃從你選擇的日期開始：${date}。`,
    label: '計劃開始於',
    save: '儲存',
    reset: '用我第一天學習的日期',
  },
  cantonese: '年度計劃按普通話課程安排。粵語課程比較短，沒有年度計劃：單元都在「學習」頁。',
  toLearn: '去「學習」',
  learnLine: (week, pace) => `年度計劃第 ${String(week)} 週 · ${pace}`,
  seePlan: '年度計劃',
  meDetail: '52 週從 HSK 一級到三級，看看你學到哪裡了',
};

export const PLAN_MESSAGES: Record<Locale, PlanMessages> = {
  en,
  'zh-Hans': zhHans,
  'zh-Hant': zhHant,
};

/** "On track", "3 days ahead" or "2 days behind". */
export function paceText(t: PlanMessages, daysAhead: number): string {
  if (daysAhead >= 1) {
    return t.ahead(daysAhead);
  }
  return daysAhead <= -1 ? t.behind(-daysAhead) : t.onTrack;
}

export function usePlanMessages(): PlanMessages {
  return PLAN_MESSAGES[useLocale()];
}
