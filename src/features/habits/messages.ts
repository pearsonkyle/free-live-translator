import type { ActivityKind } from '../../data/db';
import { useLocale } from '../../i18n/context';
import type { Locale } from '../../i18n/locale';

/** Text for Me → Your habits. */
export interface HabitsMessages {
  title: string;
  lead: string;
  empty: string;
  tiles: { days: string; dayLength: string; visit: string; tomorrow: string };
  minutes: (value: string) => string;
  none: string;
  showTable: string;
  when: {
    title: string;
    detail: string;
    label: string;
    describe: (weekday: string, hour: string, count: number) => string;
    weekday: string;
    hour: string;
    answers: string;
    less: string;
    more: string;
  };
  dayLength: {
    title: string;
    detail: (median: string) => string;
    buckets: [string, string, string, string, string];
    describe: (bucket: string, days: number) => string;
    minutes: string;
    days: string;
  };
  breaks: {
    title: string;
    detail: (longest: number) => string;
    buckets: [string, string, string, string, string];
    describe: (bucket: string, times: number) => string;
    gap: string;
    times: string;
  };
  mix: {
    title: string;
    detail: string;
    empty: string;
    finished: (finished: number, opened: number) => string;
    kinds: Record<ActivityKind, string>;
    head: [string, string, string, string];
  };
  accuracy: {
    title: string;
    detail: string;
    describe: (week: string, value: string | null, answers: number) => string;
    week: string;
    value: string;
    answers: string;
  };
  pace: {
    title: string;
    detail: string;
    describe: (week: string, value: string | null, minutes: number) => string;
    week: string;
    value: string;
    minutes: string;
  };
  tomorrow: {
    title: string;
    explain: (studiedToday: boolean, similar: number, followed: number, window: number) => string;
    formula: (followed: number, similar: number, result: string) => string;
    note: string;
  };
  attention: {
    title: string;
    intro: string;
    theyTitle: string;
    they: string[];
    weTitle: string;
    we: string[];
  };
  kept: {
    title: string;
    detail: string;
    rows: [string, string, string][];
    deleteWith: (how: string) => string;
  };
  clear: { button: string; confirm: string; done: string };
}

const en: HabitsMessages = {
  title: 'Your habits',
  lead: 'When and how you study, worked out on this device from your own record. Nothing here is sent anywhere.',
  empty: 'Your habits show up here after a few days of study.',
  tiles: {
    days: 'Days studied',
    dayLength: 'A usual study day',
    visit: 'A usual visit',
    tomorrow: 'Chance of tomorrow',
  },
  minutes: (value) => `${value} min`,
  none: '–',
  showTable: 'Show as a table',
  when: {
    title: 'When you study',
    detail: 'Answers in the last six months, by day of the week and hour. Darker means more.',
    label: 'Answers by weekday and hour',
    describe: (weekday, hour, count) =>
      `${weekday} ${hour}: ${String(count)} ${count === 1 ? 'answer' : 'answers'}`,
    weekday: 'Day',
    hour: 'Hour',
    answers: 'Answers',
    less: 'Less',
    more: 'More',
  },
  dayLength: {
    title: 'How long a study day is',
    detail: (median) => `Half your study days are shorter than ${median}, half longer.`,
    buckets: ['Under 5 min', '5–10 min', '10–20 min', '20–40 min', '40 min or more'],
    describe: (bucket, days) => `${bucket}: ${String(days)} ${days === 1 ? 'day' : 'days'}`,
    minutes: 'Minutes',
    days: 'Days',
  },
  breaks: {
    title: 'How you come back',
    detail: (longest) =>
      longest > 1
        ? `The time from one study day to the next. Your longest break was ${String(longest)} days, and you came back.`
        : 'The time from one study day to the next.',
    buckets: ['The next day', 'After 2 days', '3–6 days', '1–2 weeks', '2 weeks or more'],
    describe: (bucket, times) => `${bucket}: ${String(times)} ${times === 1 ? 'time' : 'times'}`,
    gap: 'Came back',
    times: 'Times',
  },
  mix: {
    title: 'What you open, and what you finish',
    detail:
      'Since 0.29. Starting something and leaving it is normal; this only shows what suits you.',
    empty: 'This fills in as you open lessons, reviews, clips and the rest.',
    finished: (finished, opened) => `${String(finished)} of ${String(opened)} finished`,
    kinds: {
      lesson: 'Lessons',
      story: 'Stories',
      test: 'Tests',
      review: 'Review',
      clip: 'Clips',
      scenario: 'Talk',
      drill: 'Look-alikes',
      tones: 'Tones',
      speak: 'Shadowing',
      write: 'Writing',
      reader: 'Reading',
    },
    head: ['Activity', 'Opened', 'Finished', 'Minutes'],
  },
  accuracy: {
    title: 'Right first time',
    detail:
      'The share of answers that were not "Again", week by week. Weeks with under 10 answers are left out.',
    describe: (week, value, answers) =>
      value === null
        ? `Week of ${week}: ${String(answers)} answers, not enough to say`
        : `Week of ${week}: ${value} of ${String(answers)} answers`,
    week: 'Week of',
    value: 'Right',
    answers: 'Answers',
  },
  pace: {
    title: 'New words per hour',
    detail:
      'New words met for each hour of study, week by week. Weeks with under 10 minutes are left out.',
    describe: (week, value, minutes) =>
      value === null
        ? `Week of ${week}: ${String(minutes)} min, not enough to say`
        : `Week of ${week}: ${value} new words an hour`,
    week: 'Week of',
    value: 'Words an hour',
    minutes: 'Minutes',
  },
  tomorrow: {
    title: 'Chance you study tomorrow',
    explain: (studiedToday, similar, followed, window) =>
      studiedToday
        ? `You studied today. In the last ${String(window)} days there were ${String(similar)} days like that, and ${String(followed)} of them were followed by a study day.`
        : `You have not studied today yet. In the last ${String(window)} days there were ${String(similar)} days like that, and ${String(followed)} of them were followed by a study day.`,
    formula: (followed, similar, result) =>
      `(${String(followed)} + 1) ÷ (${String(similar)} + 2) = ${result}`,
    note: 'Adding one and two keeps a short history close to a half. Only you see this number, and the app never uses it to send you anything.',
  },
  attention: {
    title: 'How apps hold your attention, and what this one does',
    intro:
      'Engineers at Duolingo have described in public how their app decides when and how to remind you, as a reminder that a learning app is also a business.',
    theyTitle: 'What they described',
    they: [
      'A daily estimate of how likely each learner is to stop, from how the app was opened (a notification, a widget or the icon), lessons done, wrong answers and crashes.',
      'Wi-Fi history and silent mode, used to pick the moment a notification is most likely to be seen.',
      'Notifications re-written around whatever the learner seems to care about.',
    ],
    weTitle: 'What this app does',
    we: [
      'No notifications, no account, no tracking, no ads. Nothing about you leaves this device.',
      'The only estimate of you is the one above, from your own record, with its formula shown.',
      'Streaks are off unless you choose Playful, and missing a day costs nothing.',
    ],
  },
  kept: {
    title: 'What the app keeps',
    detail:
      'All of it is in this browser. A backup file, made only when you ask, is the one way out.',
    deleteWith: (how) => `To delete: ${how}`,
    rows: [
      [
        'Review cards and your answers',
        'This browser (IndexedDB)',
        'Clear the site data in the browser',
      ],
      ['Study days and minutes', 'This browser (IndexedDB)', 'Clear the site data in the browser'],
      [
        'Lessons, stories and Talk progress',
        'This browser (IndexedDB)',
        'Clear the site data in the browser',
      ],
      ['Activity history (this page)', 'This browser (IndexedDB)', 'The button below'],
      [
        'Saved words and your own transcripts',
        'This browser (IndexedDB)',
        'My words; Clips → Your files',
      ],
      ['Settings', 'This browser (local storage)', 'Clear the site data in the browser'],
      ['Downloads for offline use', 'This browser (cache storage)', 'Me → Offline library'],
    ],
  },
  clear: {
    button: 'Delete my activity history',
    confirm: 'Tap again to delete it',
    done: 'Activity history deleted. Your progress and review cards are unchanged.',
  },
};

const zhHans: HabitsMessages = {
  title: '你的学习习惯',
  lead: '你什么时候学、怎么学，都是在这台设备上根据你自己的记录算出来的，不会发送到任何地方。',
  empty: '学习几天之后，这里会显示你的学习习惯。',
  tiles: {
    days: '学习天数',
    dayLength: '一般一天学多久',
    visit: '一般一次多久',
    tomorrow: '明天学习的可能性',
  },
  minutes: (value) => `${value} 分钟`,
  none: '–',
  showTable: '以表格显示',
  when: {
    title: '你什么时候学习',
    detail: '最近六个月按星期几和钟点统计的作答次数。颜色越深，次数越多。',
    label: '按星期和钟点统计的作答次数',
    describe: (weekday, hour, count) => `${weekday} ${hour}：作答 ${String(count)} 次`,
    weekday: '星期',
    hour: '钟点',
    answers: '作答次数',
    less: '少',
    more: '多',
  },
  dayLength: {
    title: '一天学多久',
    detail: (median) => `你有一半的学习日短于 ${median}，一半长于它。`,
    buckets: ['不到 5 分钟', '5–10 分钟', '10–20 分钟', '20–40 分钟', '40 分钟以上'],
    describe: (bucket, days) => `${bucket}：${String(days)} 天`,
    minutes: '分钟',
    days: '天数',
  },
  breaks: {
    title: '你怎么回来',
    detail: (longest) =>
      longest > 1
        ? `从一个学习日到下一个学习日的间隔。你最长停了 ${String(longest)} 天，然后又回来了。`
        : '从一个学习日到下一个学习日的间隔。',
    buckets: ['第二天', '隔两天', '3–6 天', '1–2 周', '两周以上'],
    describe: (bucket, times) => `${bucket}：${String(times)} 次`,
    gap: '回来时',
    times: '次数',
  },
  mix: {
    title: '你打开什么，完成什么',
    detail: '从 0.29 版开始记录。开始了又放下很正常，这里只是看看什么适合你。',
    empty: '你打开课程、复习、短片等内容之后，这里会慢慢填满。',
    finished: (finished, opened) => `打开 ${String(opened)} 次，完成 ${String(finished)} 次`,
    kinds: {
      lesson: '课程',
      story: '故事',
      test: '测验',
      review: '复习',
      clip: '短片',
      scenario: '对话',
      drill: '形近字',
      tones: '声调',
      speak: '跟读',
      write: '书写',
      reader: '阅读',
    },
    head: ['活动', '打开', '完成', '分钟'],
  },
  accuracy: {
    title: '第一次就答对',
    detail: '每周不是“重来”的作答所占的比例。作答少于 10 次的周不计算。',
    describe: (week, value, answers) =>
      value === null
        ? `${week} 这周：作答 ${String(answers)} 次，还不够判断`
        : `${week} 这周：${String(answers)} 次作答中答对 ${value}`,
    week: '周起始日',
    value: '答对',
    answers: '作答次数',
  },
  pace: {
    title: '每小时学会的新词',
    detail: '每周每学习一小时遇到的新词数。学习少于 10 分钟的周不计算。',
    describe: (week, value, minutes) =>
      value === null
        ? `${week} 这周：${String(minutes)} 分钟，还不够判断`
        : `${week} 这周：每小时 ${value} 个新词`,
    week: '周起始日',
    value: '每小时新词',
    minutes: '分钟',
  },
  tomorrow: {
    title: '你明天学习的可能性',
    explain: (studiedToday, similar, followed, window) =>
      studiedToday
        ? `你今天学习了。过去 ${String(window)} 天里有 ${String(similar)} 天也是这样，其中 ${String(followed)} 天的第二天你也学习了。`
        : `你今天还没学习。过去 ${String(window)} 天里有 ${String(similar)} 天也是这样，其中 ${String(followed)} 天的第二天你学习了。`,
    formula: (followed, similar, result) =>
      `(${String(followed)} + 1) ÷ (${String(similar)} + 2) = ${result}`,
    note: '分子加一、分母加二，记录少的时候结果会接近一半。这个数字只有你看得到，应用也绝不会用它给你发任何东西。',
  },
  attention: {
    title: '应用怎样吸引你的注意力，这个应用又怎么做',
    intro:
      'Duolingo 的工程师曾公开介绍过他们的应用如何决定什么时候、用什么方式提醒你。学习应用也是一门生意，这一点值得记住。',
    theyTitle: '他们介绍的做法',
    they: [
      '每天估算每位学习者放弃的可能性，依据包括你怎样打开应用（通知、小组件还是图标）、完成的课程、答错的题和程序崩溃。',
      '利用 Wi-Fi 记录和静音模式，挑选通知最可能被看到的时机。',
      '根据学习者似乎在意的事情改写通知内容。',
    ],
    weTitle: '这个应用的做法',
    we: [
      '没有通知、没有账号、没有跟踪、没有广告。关于你的一切都不会离开这台设备。',
      '对你唯一的估算就是上面那个数字，来自你自己的记录，公式也写在那里。',
      '除非你选择“活泼”模式，否则不显示连续天数；少学一天也没有任何损失。',
    ],
  },
  kept: {
    title: '应用保存了什么',
    detail: '全部都在这个浏览器里。只有你要求时生成的备份文件才会带出去。',
    deleteWith: (how) => `删除方法：${how}`,
    rows: [
      ['复习卡片和你的作答', '这个浏览器（IndexedDB）', '在浏览器中清除网站数据'],
      ['学习天数和时长', '这个浏览器（IndexedDB）', '在浏览器中清除网站数据'],
      ['课程、故事和对话进度', '这个浏览器（IndexedDB）', '在浏览器中清除网站数据'],
      ['活动记录（本页）', '这个浏览器（IndexedDB）', '下面的按钮'],
      ['收藏的词和你自己的字幕', '这个浏览器（IndexedDB）', '我的词；短片 → 你的文件'],
      ['设置', '这个浏览器（本地存储）', '在浏览器中清除网站数据'],
      ['离线使用的下载', '这个浏览器（缓存存储）', '我 → 离线资料库'],
    ],
  },
  clear: {
    button: '删除我的活动记录',
    confirm: '再点一次以删除',
    done: '活动记录已删除。你的进度和复习卡片没有变化。',
  },
};

const zhHant: HabitsMessages = {
  title: '你的學習習慣',
  lead: '你甚麼時候學、怎樣學，都是在這部裝置上根據你自己的紀錄算出來的，不會傳送到任何地方。',
  empty: '學習幾天之後，這裡會顯示你的學習習慣。',
  tiles: {
    days: '學習日數',
    dayLength: '一般一天學多久',
    visit: '一般一次多久',
    tomorrow: '明天學習的可能性',
  },
  minutes: (value) => `${value} 分鐘`,
  none: '–',
  showTable: '以表格顯示',
  when: {
    title: '你甚麼時候學習',
    detail: '最近六個月按星期幾和鐘點統計的作答次數。顏色越深，次數越多。',
    label: '按星期和鐘點統計的作答次數',
    describe: (weekday, hour, count) => `${weekday} ${hour}：作答 ${String(count)} 次`,
    weekday: '星期',
    hour: '鐘點',
    answers: '作答次數',
    less: '少',
    more: '多',
  },
  dayLength: {
    title: '一天學多久',
    detail: (median) => `你有一半的學習日短於 ${median}，一半長於它。`,
    buckets: ['不到 5 分鐘', '5–10 分鐘', '10–20 分鐘', '20–40 分鐘', '40 分鐘以上'],
    describe: (bucket, days) => `${bucket}：${String(days)} 天`,
    minutes: '分鐘',
    days: '日數',
  },
  breaks: {
    title: '你怎樣回來',
    detail: (longest) =>
      longest > 1
        ? `從一個學習日到下一個學習日的間隔。你最長停了 ${String(longest)} 天，然後又回來了。`
        : '從一個學習日到下一個學習日的間隔。',
    buckets: ['第二天', '隔兩天', '3–6 天', '1–2 星期', '兩星期以上'],
    describe: (bucket, times) => `${bucket}：${String(times)} 次`,
    gap: '回來時',
    times: '次數',
  },
  mix: {
    title: '你打開甚麼，完成甚麼',
    detail: '從 0.29 版開始紀錄。開始了又放下很正常，這裡只是看看甚麼適合你。',
    empty: '你打開課程、溫習、短片等內容之後，這裡會慢慢填滿。',
    finished: (finished, opened) => `打開 ${String(opened)} 次，完成 ${String(finished)} 次`,
    kinds: {
      lesson: '課程',
      story: '故事',
      test: '測驗',
      review: '溫習',
      clip: '短片',
      scenario: '對話',
      drill: '形近字',
      tones: '聲調',
      speak: '跟讀',
      write: '書寫',
      reader: '閱讀',
    },
    head: ['活動', '打開', '完成', '分鐘'],
  },
  accuracy: {
    title: '第一次就答對',
    detail: '每星期不是「重來」的作答所佔的比例。作答少於 10 次的星期不計算。',
    describe: (week, value, answers) =>
      value === null
        ? `${week} 這星期：作答 ${String(answers)} 次，還不夠判斷`
        : `${week} 這星期：${String(answers)} 次作答中答對 ${value}`,
    week: '星期起始日',
    value: '答對',
    answers: '作答次數',
  },
  pace: {
    title: '每小時學會的新詞',
    detail: '每星期每學習一小時遇到的新詞數。學習少於 10 分鐘的星期不計算。',
    describe: (week, value, minutes) =>
      value === null
        ? `${week} 這星期：${String(minutes)} 分鐘，還不夠判斷`
        : `${week} 這星期：每小時 ${value} 個新詞`,
    week: '星期起始日',
    value: '每小時新詞',
    minutes: '分鐘',
  },
  tomorrow: {
    title: '你明天學習的可能性',
    explain: (studiedToday, similar, followed, window) =>
      studiedToday
        ? `你今天學習了。過去 ${String(window)} 天裡有 ${String(similar)} 天也是這樣，其中 ${String(followed)} 天的第二天你也學習了。`
        : `你今天還沒學習。過去 ${String(window)} 天裡有 ${String(similar)} 天也是這樣，其中 ${String(followed)} 天的第二天你學習了。`,
    formula: (followed, similar, result) =>
      `(${String(followed)} + 1) ÷ (${String(similar)} + 2) = ${result}`,
    note: '分子加一、分母加二，紀錄少的時候結果會接近一半。這個數字只有你看得到，應用也絕不會用它給你傳送任何東西。',
  },
  attention: {
    title: '應用怎樣吸引你的注意力，這個應用又怎樣做',
    intro:
      'Duolingo 的工程師曾公開介紹過他們的應用如何決定甚麼時候、用甚麼方式提醒你。學習應用也是一盤生意，這一點值得記住。',
    theyTitle: '他們介紹的做法',
    they: [
      '每天估算每位學習者放棄的可能性，依據包括你怎樣打開應用（通知、小工具還是圖示）、完成的課程、答錯的題目和程式當機。',
      '利用 Wi-Fi 紀錄和靜音模式，挑選通知最可能被看到的時機。',
      '根據學習者似乎在意的事情改寫通知內容。',
    ],
    weTitle: '這個應用的做法',
    we: [
      '沒有通知、沒有帳戶、沒有追蹤、沒有廣告。關於你的一切都不會離開這部裝置。',
      '對你唯一的估算就是上面那個數字，來自你自己的紀錄，公式也寫在那裡。',
      '除非你選擇「活潑」模式，否則不顯示連續日數；少學一天也沒有任何損失。',
    ],
  },
  kept: {
    title: '應用儲存了甚麼',
    detail: '全部都在這個瀏覽器裡。只有你要求時產生的備份檔案才會帶出去。',
    deleteWith: (how) => `刪除方法：${how}`,
    rows: [
      ['溫習卡和你的作答', '這個瀏覽器（IndexedDB）', '在瀏覽器中清除網站資料'],
      ['學習日數和時間', '這個瀏覽器（IndexedDB）', '在瀏覽器中清除網站資料'],
      ['課程、故事和對話進度', '這個瀏覽器（IndexedDB）', '在瀏覽器中清除網站資料'],
      ['活動紀錄（本頁）', '這個瀏覽器（IndexedDB）', '下面的按鈕'],
      ['收藏的詞和你自己的字幕', '這個瀏覽器（IndexedDB）', '我的詞；短片 → 你的檔案'],
      ['設定', '這個瀏覽器（本機儲存）', '在瀏覽器中清除網站資料'],
      ['離線使用的下載', '這個瀏覽器（快取儲存）', '我 → 離線資料庫'],
    ],
  },
  clear: {
    button: '刪除我的活動紀錄',
    confirm: '再按一次以刪除',
    done: '活動紀錄已刪除。你的進度和溫習卡沒有改變。',
  },
};

export const HABITS_MESSAGES: Record<Locale, HabitsMessages> = {
  en,
  'zh-Hans': zhHans,
  'zh-Hant': zhHant,
};

export function useHabitsMessages(): HabitsMessages {
  return HABITS_MESSAGES[useLocale()];
}
