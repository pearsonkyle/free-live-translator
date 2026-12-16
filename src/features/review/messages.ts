import { use } from 'react';
import type { CardFace } from '../../data/db';
import { LocaleContext } from '../../i18n/context';
import type { Locale } from '../../i18n/locale';

/** Text for Review, the progress dashboard, flashcard files and QR transfer. */
export interface ReviewMessages {
  title: string;
  lead: string;
  loading: string;
  today: string;
  dueNow: string;
  newWords: string;
  cards: string;
  start: (count: number) => string;
  allDone: string;
  nextIn: (when: string) => string;
  waiting: (count: number) => string;
  moreNew: (count: number) => string;
  nothingYet: string;
  goal: (xp: number, goal: number) => string;
  goalMet: string;
  xpToday: (xp: number) => string;
  session: {
    label: string;
    progress: (done: number, left: number) => string;
    show: string;
    quiz: string;
    unsure: string;
    correct: string;
    retry: (answer: string) => string;
    quizKeys: string;
    ratingKeys: string;
    ratings: { 1: string; 2: string; 3: string; 4: string };
    rateWith: (rating: string, interval: string) => string;
    keys: string;
    undo: string;
    finish: string;
    replay: string;
    prompt: Record<CardFace, string>;
    newWord: string;
    details: string;
    stop: string;
    stopped: string;
    metIn: string;
    noReading: string;
    doneTitle: string;
    doneDetail: (cards: number, minutes: number) => string;
    xpEarned: (xp: number) => string;
    back: string;
    aheadNote: string;
  };
  decks: {
    title: string;
    detail: string;
    names: Record<string, string>;
    details: Record<string, string>;
    notStarted: (count: number, total: number) => string;
    stages: {
      notStarted: string;
      learning: string;
      young: string;
      mature: string;
      relearning: string;
    };
    turnOn: (name: string) => string;
    words: (count: number) => string;
  };
  inbox: {
    title: string;
    detail: string;
    empty: string;
    add: string;
    addAll: (count: number) => string;
    dismiss: string;
    sources: Record<string, string>;
  };
  options: {
    title: string;
    newPerDay: string;
    faces: string;
    facesDetail: string;
    recognise: string;
    recall: string;
    recallDetail: string;
    listen: string;
    listenDetail: string;
    listenNoVoice: string;
    write: string;
    writeDetail: string;
    takeAway: string;
    takeAwayDetail: string;
  };
  progress: {
    title: string;
    streak: string;
    days: (count: number) => string;
    studyDays: string;
    freezes: (count: number) => string;
    freezeDetail: string;
    wordsKnown: string;
    charsKnown: string;
    minutes: string;
    goalRing: (xp: number, goal: number) => string;
    calendar: string;
    calendarSummary: (days: number, weeks: number) => string;
    calendarDay: (date: string, xp: number) => string;
    calendarFrozen: (date: string) => string;
    less: string;
    more: string;
    forecast: string;
    forecastSummary: (total: number, days: number) => string;
    forecastDay: (date: string, count: number) => string;
    today: string;
    decks: string;
    hsk: string;
    hskDetail: string;
    hskLevel: (level: number) => string;
    hskKnown: (known: number, total: number) => string;
    deckKnown: (known: number, total: number) => string;
    showTable: string;
    date: string;
    xp: string;
    reviews: string;
    due: string;
    deck: string;
    empty: string;
  };
  flashcards: {
    title: string;
    detail: string;
    anki: string;
    ankiDetail: string;
    pleco: string;
    plecoDetail: string;
    category: string;
    nothing: string;
    exported: (count: number) => string;
    importTitle: string;
    importDetail: string;
    choose: string;
    paste: string;
    pastePlaceholder: string;
    read: string;
    found: (count: number, known: number) => string;
    none: string;
    language: string;
    mandarin: string;
    cantonese: string;
    add: (count: number) => string;
    added: (count: number) => string;
    more: (count: number) => string;
  };
  qr: {
    title: string;
    detail: string;
    send: string;
    sendDetail: string;
    receive: string;
    receiveDetail: string;
    showing: (frame: number, count: number) => string;
    pause: string;
    resume: string;
    stop: string;
    preparing: string;
    scanning: string;
    received: (count: number, total: number) => string;
    missing: string;
    cameraFailed: string;
    noCamera: string;
    complete: string;
    codeLabel: (frame: number, count: number) => string;
  };
}

const EN: ReviewMessages = {
  title: 'Review',
  lead: 'Words come back just before you would forget them. Review is always free and never locked.',
  loading: 'Loading your cards…',
  today: 'Today',
  dueNow: 'Due now',
  newWords: 'New words',
  cards: 'Cards',
  start: (count) => (count === 1 ? 'Review 1 card' : `Review ${String(count)} cards`),
  allDone: 'All done for now.',
  nextIn: (when) => `The next card is due in ${when}.`,
  waiting: (count) =>
    count === 1
      ? '1 new word is waiting for tomorrow.'
      : `${String(count)} new words are waiting for tomorrow.`,
  moreNew: (count) => `Learn ${String(count)} more now`,
  nothingYet:
    'Nothing to review yet. Turn on a deck below, or save words from the dictionary, the Reader or the translator.',
  goal: (xp, goal) => `${String(xp)} of ${String(goal)} XP today`,
  goalMet: 'Daily goal met',
  xpToday: (xp) => `${String(xp)} XP today`,
  session: {
    label: 'Review session',
    progress: (done, left) => `${String(done)} done · ${String(left)} left`,
    show: 'Show answer',
    quiz: 'Choose an answer',
    unsure: 'I don’t know',
    correct: 'Correct',
    quizKeys: 'Choose with 1–4. Z undoes the last rating.',
    ratingKeys: 'Rate with 1–4. Z undoes the last rating.',
    retry: (answer) => 'Review again · ' + answer,
    ratings: { 1: 'Again', 2: 'Hard', 3: 'Good', 4: 'Easy' },
    rateWith: (rating, interval) => `${rating}, next in ${interval}`,
    keys: 'Keys: Space shows the answer, then 1–4 or Space for Good. Z takes an answer back.',
    undo: 'Undo',
    finish: 'Finish',
    replay: 'Play again',
    prompt: {
      recognise: 'What does it mean, and how is it said?',
      recall: 'How is this written?',
      listen: 'What did you hear?',
      write: 'Write it',
      speak: 'Say it',
    },
    newWord: 'New word',
    details: 'Word details',
    stop: 'Stop reviewing this word',
    stopped: 'This word will not come back. Add it again from its word sheet any time.',
    metIn: 'Where you met it',
    noReading: 'No reading on file',
    doneTitle: 'Session done',
    doneDetail: (cards, minutes) =>
      `You answered ${String(cards)} ${cards === 1 ? 'card' : 'cards'} in ${String(minutes)} ${minutes === 1 ? 'minute' : 'minutes'}.`,
    xpEarned: (xp) => `+${String(xp)} XP`,
    back: 'Back to Review',
    aheadNote: 'This card was due in a few minutes, so it is shown early.',
  },
  decks: {
    title: 'Decks',
    detail: 'New words come from the decks you turn on, most useful first.',
    names: {
      hsk1: 'HSK 1',
      hsk2: 'HSK 2',
      hsk3: 'HSK 3',
      cantonese: 'Cantonese survival',
      saved: 'Saved words',
      import: 'Imported words',
      lessons: 'From lessons',
      placement: 'From the placement test',
    },
    details: {
      hsk1: 'Mandarin: the first level of the HSK 3.0 word list',
      hsk2: 'Mandarin: the second level',
      hsk3: 'Mandarin: the third level',
      cantonese: 'Hong Kong: greetings, numbers, food, getting around',
      saved: 'Words you sent to review from My words',
      import: 'Words from an Anki, Pleco or plain list file',
      lessons: 'Words from the lessons you have done',
      placement: 'Words you showed you already know',
    },
    notStarted: (count, total) => `${String(count)} of ${String(total)} not started`,
    stages: {
      notStarted: 'Not started',
      learning: 'Learning',
      young: 'Remembered',
      mature: 'Strong',
      relearning: 'Relearning',
    },
    turnOn: (name) => `Learn new words from ${name}`,
    words: (count) => (count === 1 ? '1 word' : `${String(count)} words`),
  },
  inbox: {
    title: 'My words',
    detail: 'Words you saved. Send them to review when you are ready.',
    empty: 'Save words from the dictionary, the Reader or the translator and they will wait here.',
    add: 'Review',
    addAll: (count) => `Review all ${String(count)}`,
    dismiss: 'Remove',
    sources: {
      translator: 'Translator',
      reader: 'Reader',
      dictionary: 'Dictionary',
      review: 'Review',
      import: 'Imported',
      clip: 'Clip',
      story: 'Story',
      lesson: 'Lesson',
      feed: 'For you',
      talk: 'Talk',
    },
  },
  options: {
    title: 'Options',
    newPerDay: 'New words a day',
    faces: 'Card types',
    facesDetail: 'Every word starts with a reading card. Once you know it, more skills can follow.',
    recognise: 'Reading: characters to meaning and sound',
    recall: 'Recall',
    recallDetail: 'Meaning to characters',
    listen: 'Listening',
    listenDetail: 'Sound to meaning and characters',
    listenNoVoice: 'Needs a voice: download one on the Translate tab, or use a system voice.',
    write: 'Writing',
    writeDetail: 'Meaning and sound to characters, written on a pad and scored',
    takeAway: 'Anki, Pleco and other devices',
    takeAwayDetail: 'Export your words, import a list, or move everything with a QR code',
  },
  progress: {
    title: 'Progress',
    streak: 'Streak',
    days: (count) => (count === 1 ? '1 day' : `${String(count)} days`),
    studyDays: 'Study days',
    freezes: (count) => (count === 1 ? '1 freeze held' : `${String(count)} freezes held`),
    freezeDetail: 'A freeze saves your streak on a missed day. You earn one every 7 days.',
    wordsKnown: 'Words known',
    charsKnown: 'Characters known',
    minutes: 'Minutes studied',
    goalRing: (xp, goal) => `Daily goal: ${String(xp)} of ${String(goal)} XP`,
    calendar: 'Study calendar',
    calendarSummary: (days, weeks) =>
      `Studied on ${String(days)} of the last ${String(weeks * 7)} days`,
    calendarDay: (date, xp) => `${date}: ${String(xp)} XP`,
    calendarFrozen: (date) => `${date}: saved by a freeze`,
    less: 'Less',
    more: 'More',
    forecast: 'Coming up',
    forecastSummary: (total, days) =>
      `${String(total)} ${total === 1 ? 'card' : 'cards'} due in the next ${String(days)} days`,
    forecastDay: (date, count) => `${date}: ${String(count)} ${count === 1 ? 'card' : 'cards'} due`,
    today: 'Today',
    decks: 'Decks',
    hsk: 'HSK words known',
    hskDetail: 'Share of each HSK 3.0 level whose reading card you have learned.',
    hskLevel: (level) => (level === 7 ? 'HSK 7–9' : `HSK ${String(level)}`),
    hskKnown: (known, total) => `${String(known)} of ${String(total)}`,
    deckKnown: (known, total) => `${String(known)} of ${String(total)} known`,
    showTable: 'Show as a table',
    date: 'Date',
    xp: 'XP',
    reviews: 'Answers',
    due: 'Due',
    deck: 'Deck',
    empty: 'Your progress appears here once you start reviewing.',
  },
  flashcards: {
    title: 'Anki and Pleco',
    detail:
      'Take the words you review to other apps, or bring in a list. Review history stays here.',
    anki: 'Export for Anki',
    ankiDetail:
      'A text file Anki imports as notes: characters, Pinyin, Jyutping, meaning and sentence.',
    pleco: 'Export for Pleco',
    plecoDetail: 'A flashcard file for Pleco’s Import Cards.',
    category: 'Learn Chinese',
    nothing: 'There are no words in review to export yet.',
    exported: (count) => (count === 1 ? 'Exported 1 word.' : `Exported ${String(count)} words.`),
    importTitle: 'Import a word list',
    importDetail:
      'An Anki export, a Pleco flashcard file, a spreadsheet saved as CSV, or any text with one word a line.',
    choose: 'Choose a file',
    paste: 'Or paste the list',
    pastePlaceholder: '工作\n学习\n喝茶',
    read: 'Read the list',
    found: (count, known) =>
      `Found ${String(count)} ${count === 1 ? 'word' : 'words'}, ${String(known)} in the dictionary.`,
    none: 'No Chinese words were found.',
    language: 'These words are',
    mandarin: 'Mandarin',
    cantonese: 'Cantonese',
    add: (count) => `Add ${String(count)} to review`,
    added: (count) =>
      count === 1 ? 'Added 1 word to review.' : `Added ${String(count)} words to review.`,
    more: (count) => `and ${String(count)} more`,
  },
  qr: {
    title: 'Move with QR codes',
    detail:
      'For moving from phone to laptop with no cable or internet. One device shows a loop of codes, the other reads them with its camera.',
    send: 'Show codes',
    sendDetail: 'Shows your backup as moving QR codes.',
    receive: 'Scan codes',
    receiveDetail: 'Reads codes from the other device’s screen.',
    showing: (frame, count) => `Code ${String(frame)} of ${String(count)}`,
    pause: 'Pause',
    resume: 'Play',
    stop: 'Stop',
    preparing: 'Preparing…',
    scanning: 'Point the camera at the other screen. Codes can be read in any order.',
    received: (count, total) => `${String(count)} of ${String(total)} codes read`,
    missing: 'Still to read',
    cameraFailed: 'The camera could not be opened. Allow camera access, or use a backup file.',
    noCamera: 'This browser cannot read QR codes from the camera. Use a backup file instead.',
    complete: 'All codes read.',
    codeLabel: (frame, count) => `QR code ${String(frame)} of ${String(count)}`,
  },
};

const ZH_HANS: ReviewMessages = {
  title: '复习',
  lead: '在你快要忘记之前，单词会再次出现。复习永远免费，从不锁定。',
  loading: '正在载入卡片…',
  today: '今天',
  dueNow: '待复习',
  newWords: '新词',
  cards: '卡片',
  start: (count) => `复习 ${String(count)} 张卡片`,
  allDone: '暂时都复习完了。',
  nextIn: (when) => `下一张卡片在 ${when} 后到期。`,
  waiting: (count) => `还有 ${String(count)} 个新词留到明天。`,
  moreNew: (count) => `现在再学 ${String(count)} 个`,
  nothingYet: '还没有要复习的内容。在下面打开一个词库，或者在词典、阅读器和翻译里收藏单词。',
  goal: (xp, goal) => `今天 ${String(xp)} / ${String(goal)} XP`,
  goalMet: '今天的目标已完成',
  xpToday: (xp) => `今天 ${String(xp)} XP`,
  session: {
    label: '复习中',
    progress: (done, left) => `已完成 ${String(done)} · 剩余 ${String(left)}`,
    show: '显示答案',
    quiz: '请选择答案',
    unsure: '不知道',
    correct: '答对了',
    quizKeys: '按 1–4 选择，按 Z 撤销上次评分。',
    ratingKeys: '按 1–4 评分，按 Z 撤销上次评分。',
    retry: (answer) => '需要再练习 · ' + answer,
    ratings: { 1: '重来', 2: '困难', 3: '良好', 4: '简单' },
    rateWith: (rating, interval) => `${rating}，${interval}后再见`,
    keys: '按键：空格显示答案，然后按 1–4，或按空格选“良好”。Z 撤销上一个答案。',
    undo: '撤销',
    finish: '结束',
    replay: '再听一次',
    prompt: {
      recognise: '是什么意思？怎么读？',
      recall: '怎么写？',
      listen: '你听到了什么？',
      write: '写出来',
      speak: '说出来',
    },
    newWord: '新词',
    details: '单词详情',
    stop: '不再复习这个词',
    stopped: '这个词不会再出现。随时可以在单词卡片里重新加入。',
    metIn: '在哪里遇到',
    noReading: '没有读音资料',
    doneTitle: '本轮完成',
    doneDetail: (cards, minutes) => `你用 ${String(minutes)} 分钟回答了 ${String(cards)} 张卡片。`,
    xpEarned: (xp) => `+${String(xp)} XP`,
    back: '返回复习',
    aheadNote: '这张卡片几分钟后到期，所以提前显示。',
  },
  decks: {
    title: '词库',
    detail: '新词来自你打开的词库，最常用的先学。',
    names: {
      hsk1: 'HSK 一级',
      hsk2: 'HSK 二级',
      hsk3: 'HSK 三级',
      cantonese: '粤语生存词汇',
      saved: '收藏的单词',
      import: '导入的单词',
      lessons: '来自课程',
      placement: '来自分级测试',
    },
    details: {
      hsk1: '普通话：HSK 3.0 词汇表第一级',
      hsk2: '普通话：第二级',
      hsk3: '普通话：第三级',
      cantonese: '香港：问候、数字、饮食、出行',
      saved: '从“我的单词”加入复习的词',
      import: '来自 Anki、Pleco 或单词列表文件',
      lessons: '你学过的课程里的单词',
      placement: '你已经会的单词',
    },
    notStarted: (count, total) => `${String(total)} 个中还有 ${String(count)} 个未开始`,
    stages: {
      notStarted: '未开始',
      learning: '学习中',
      young: '已记住',
      mature: '很牢固',
      relearning: '重新学习',
    },
    turnOn: (name) => `从${name}学新词`,
    words: (count) => `${String(count)} 个词`,
  },
  inbox: {
    title: '我的单词',
    detail: '你收藏的单词。准备好了就把它们加入复习。',
    empty: '在词典、阅读器或翻译里收藏单词，它们会在这里等你。',
    add: '复习',
    addAll: (count) => `全部 ${String(count)} 个加入复习`,
    dismiss: '移除',
    sources: {
      translator: '翻译',
      reader: '阅读器',
      dictionary: '词典',
      review: '复习',
      import: '导入',
      clip: '短片',
      story: '故事',
      lesson: '课',
      feed: '推荐',
      talk: '对话',
    },
  },
  options: {
    title: '选项',
    newPerDay: '每天新词',
    faces: '卡片类型',
    facesDetail: '每个词先从认读卡开始。认识之后，可以加练其他技能。',
    recognise: '认读：看汉字，说意思和读音',
    recall: '回想',
    recallDetail: '看意思，想汉字',
    listen: '听力',
    listenDetail: '听读音，想意思和汉字',
    listenNoVoice: '需要语音：在“翻译”页下载，或使用系统语音。',
    write: '书写',
    writeDetail: '看意思和读音，在格子里写出汉字并打分',
    takeAway: 'Anki、Pleco 和其他设备',
    takeAwayDetail: '导出单词、导入列表，或用二维码转移全部数据',
  },
  progress: {
    title: '进度',
    streak: '连续天数',
    days: (count) => `${String(count)} 天`,
    studyDays: '学习天数',
    freezes: (count) => `持有 ${String(count)} 个冻结`,
    freezeDetail: '错过一天时，冻结会保住你的连续天数。每连续 7 天获得一个。',
    wordsKnown: '认识的词',
    charsKnown: '认识的字',
    minutes: '学习分钟',
    goalRing: (xp, goal) => `每日目标：${String(xp)} / ${String(goal)} XP`,
    calendar: '学习日历',
    calendarSummary: (days, weeks) => `最近 ${String(weeks * 7)} 天中学习了 ${String(days)} 天`,
    calendarDay: (date, xp) => `${date}：${String(xp)} XP`,
    calendarFrozen: (date) => `${date}：由冻结保住`,
    less: '少',
    more: '多',
    forecast: '即将到期',
    forecastSummary: (total, days) => `未来 ${String(days)} 天有 ${String(total)} 张卡片到期`,
    forecastDay: (date, count) => `${date}：${String(count)} 张到期`,
    today: '今天',
    decks: '词库',
    hsk: 'HSK 词汇掌握',
    hskDetail: '每个 HSK 3.0 等级中，你已学会认读卡的比例。',
    hskLevel: (level) => (level === 7 ? 'HSK 七至九级' : `HSK ${String(level)} 级`),
    hskKnown: (known, total) => `${String(known)} / ${String(total)}`,
    deckKnown: (known, total) => `已掌握 ${String(known)} / ${String(total)}`,
    showTable: '以表格显示',
    date: '日期',
    xp: 'XP',
    reviews: '回答',
    due: '到期',
    deck: '词库',
    empty: '开始复习后，进度会显示在这里。',
  },
  flashcards: {
    title: 'Anki 和 Pleco',
    detail: '把复习中的单词带到其他应用，或者导入一个列表。复习记录留在这里。',
    anki: '导出到 Anki',
    ankiDetail: 'Anki 可导入的文本文件：汉字、拼音、粤拼、释义和例句。',
    pleco: '导出到 Pleco',
    plecoDetail: '可用 Pleco 的“导入卡片”打开的文件。',
    category: '学中文',
    nothing: '复习中还没有可导出的单词。',
    exported: (count) => `已导出 ${String(count)} 个词。`,
    importTitle: '导入单词列表',
    importDetail: 'Anki 导出文件、Pleco 卡片文件、存成 CSV 的表格，或每行一个词的文本。',
    choose: '选择文件',
    paste: '或粘贴列表',
    pastePlaceholder: '工作\n学习\n喝茶',
    read: '读取列表',
    found: (count, known) => `找到 ${String(count)} 个词，其中 ${String(known)} 个在词典里。`,
    none: '没有找到中文单词。',
    language: '这些词是',
    mandarin: '普通话',
    cantonese: '粤语',
    add: (count) => `将 ${String(count)} 个加入复习`,
    added: (count) => `已将 ${String(count)} 个词加入复习。`,
    more: (count) => `还有 ${String(count)} 个`,
  },
  qr: {
    title: '用二维码转移',
    detail: '不用数据线和网络，就能从手机转到电脑。一台设备循环显示二维码，另一台用摄像头读取。',
    send: '显示二维码',
    sendDetail: '把你的备份显示成循环播放的二维码。',
    receive: '扫描二维码',
    receiveDetail: '读取另一台设备屏幕上的二维码。',
    showing: (frame, count) => `第 ${String(frame)} / ${String(count)} 个`,
    pause: '暂停',
    resume: '播放',
    stop: '停止',
    preparing: '准备中…',
    scanning: '把摄像头对准另一块屏幕。二维码可以按任意顺序读取。',
    received: (count, total) => `已读取 ${String(count)} / ${String(total)} 个`,
    missing: '还未读取',
    cameraFailed: '无法打开摄像头。请允许使用摄像头，或改用备份文件。',
    noCamera: '这个浏览器无法用摄像头读取二维码。请改用备份文件。',
    complete: '全部读取完成。',
    codeLabel: (frame, count) => `二维码 ${String(frame)} / ${String(count)}`,
  },
};

const ZH_HANT: ReviewMessages = {
  title: '溫習',
  lead: '在你快要忘記之前，詞語會再次出現。溫習永遠免費，從不鎖定。',
  loading: '正在載入卡片…',
  today: '今天',
  dueNow: '待溫習',
  newWords: '新詞',
  cards: '卡片',
  start: (count) => `溫習 ${String(count)} 張卡片`,
  allDone: '暫時都溫習完了。',
  nextIn: (when) => `下一張卡片在 ${when} 後到期。`,
  waiting: (count) => `還有 ${String(count)} 個新詞留到明天。`,
  moreNew: (count) => `現在再學 ${String(count)} 個`,
  nothingYet: '還沒有要溫習的內容。在下面打開一個詞庫，或者在詞典、閱讀器和翻譯裡收藏詞語。',
  goal: (xp, goal) => `今天 ${String(xp)} / ${String(goal)} XP`,
  goalMet: '今天的目標已完成',
  xpToday: (xp) => `今天 ${String(xp)} XP`,
  session: {
    label: '溫習中',
    progress: (done, left) => `已完成 ${String(done)} · 剩餘 ${String(left)}`,
    show: '顯示答案',
    quiz: '請選擇答案',
    unsure: '不知道',
    correct: '答對了',
    quizKeys: '按 1–4 選擇，按 Z 撤銷上次評分。',
    ratingKeys: '按 1–4 評分，按 Z 撤銷上次評分。',
    retry: (answer) => '需要再練習 · ' + answer,
    ratings: { 1: '重來', 2: '困難', 3: '良好', 4: '簡單' },
    rateWith: (rating, interval) => `${rating}，${interval}後再見`,
    keys: '按鍵：空格顯示答案，然後按 1–4，或按空格選「良好」。Z 撤銷上一個答案。',
    undo: '撤銷',
    finish: '結束',
    replay: '再聽一次',
    prompt: {
      recognise: '是甚麼意思？怎麼讀？',
      recall: '怎麼寫？',
      listen: '你聽到了甚麼？',
      write: '寫出來',
      speak: '說出來',
    },
    newWord: '新詞',
    details: '詞語詳情',
    stop: '不再溫習這個詞',
    stopped: '這個詞不會再出現。隨時可以在詞語卡片裡重新加入。',
    metIn: '在哪裡遇到',
    noReading: '沒有讀音資料',
    doneTitle: '本輪完成',
    doneDetail: (cards, minutes) => `你用 ${String(minutes)} 分鐘回答了 ${String(cards)} 張卡片。`,
    xpEarned: (xp) => `+${String(xp)} XP`,
    back: '返回溫習',
    aheadNote: '這張卡片幾分鐘後到期，所以提前顯示。',
  },
  decks: {
    title: '詞庫',
    detail: '新詞來自你打開的詞庫，最常用的先學。',
    names: {
      hsk1: 'HSK 一級',
      hsk2: 'HSK 二級',
      hsk3: 'HSK 三級',
      cantonese: '粵語生存詞彙',
      saved: '收藏的詞語',
      import: '匯入的詞語',
      lessons: '來自課程',
      placement: '來自分級測驗',
    },
    details: {
      hsk1: '普通話：HSK 3.0 詞彙表第一級',
      hsk2: '普通話：第二級',
      hsk3: '普通話：第三級',
      cantonese: '香港：問候、數字、飲食、出行',
      saved: '從「我的詞語」加入溫習的詞',
      import: '來自 Anki、Pleco 或詞語列表檔案',
      lessons: '你學過的課程裏的詞語',
      placement: '你已經會的詞語',
    },
    notStarted: (count, total) => `${String(total)} 個中還有 ${String(count)} 個未開始`,
    stages: {
      notStarted: '未開始',
      learning: '學習中',
      young: '已記住',
      mature: '很牢固',
      relearning: '重新學習',
    },
    turnOn: (name) => `從${name}學新詞`,
    words: (count) => `${String(count)} 個詞`,
  },
  inbox: {
    title: '我的詞語',
    detail: '你收藏的詞語。準備好了就把它們加入溫習。',
    empty: '在詞典、閱讀器或翻譯裡收藏詞語，它們會在這裡等你。',
    add: '溫習',
    addAll: (count) => `全部 ${String(count)} 個加入溫習`,
    dismiss: '移除',
    sources: {
      translator: '翻譯',
      reader: '閱讀器',
      dictionary: '詞典',
      review: '溫習',
      import: '匯入',
      clip: '短片',
      story: '故事',
      lesson: '課',
      feed: '推薦',
      talk: '對話',
    },
  },
  options: {
    title: '選項',
    newPerDay: '每天新詞',
    faces: '卡片類型',
    facesDetail: '每個詞先從認讀卡開始。認識之後，可以加練其他技能。',
    recognise: '認讀：看漢字，說意思和讀音',
    recall: '回想',
    recallDetail: '看意思，想漢字',
    listen: '聆聽',
    listenDetail: '聽讀音，想意思和漢字',
    listenNoVoice: '需要語音：在「翻譯」頁下載，或使用系統語音。',
    write: '書寫',
    writeDetail: '看意思和讀音，在格子裏寫出漢字並評分',
    takeAway: 'Anki、Pleco 和其他裝置',
    takeAwayDetail: '匯出詞語、匯入列表，或用二維碼轉移全部資料',
  },
  progress: {
    title: '進度',
    streak: '連續天數',
    days: (count) => `${String(count)} 天`,
    studyDays: '學習天數',
    freezes: (count) => `持有 ${String(count)} 個凍結`,
    freezeDetail: '錯過一天時，凍結會保住你的連續天數。每連續 7 天獲得一個。',
    wordsKnown: '認識的詞',
    charsKnown: '認識的字',
    minutes: '學習分鐘',
    goalRing: (xp, goal) => `每日目標：${String(xp)} / ${String(goal)} XP`,
    calendar: '學習日曆',
    calendarSummary: (days, weeks) => `最近 ${String(weeks * 7)} 天中學習了 ${String(days)} 天`,
    calendarDay: (date, xp) => `${date}：${String(xp)} XP`,
    calendarFrozen: (date) => `${date}：由凍結保住`,
    less: '少',
    more: '多',
    forecast: '即將到期',
    forecastSummary: (total, days) => `未來 ${String(days)} 天有 ${String(total)} 張卡片到期`,
    forecastDay: (date, count) => `${date}：${String(count)} 張到期`,
    today: '今天',
    decks: '詞庫',
    hsk: 'HSK 詞彙掌握',
    hskDetail: '每個 HSK 3.0 等級中，你已學會認讀卡的比例。',
    hskLevel: (level) => (level === 7 ? 'HSK 七至九級' : `HSK ${String(level)} 級`),
    hskKnown: (known, total) => `${String(known)} / ${String(total)}`,
    deckKnown: (known, total) => `已掌握 ${String(known)} / ${String(total)}`,
    showTable: '以表格顯示',
    date: '日期',
    xp: 'XP',
    reviews: '回答',
    due: '到期',
    deck: '詞庫',
    empty: '開始溫習後，進度會顯示在這裡。',
  },
  flashcards: {
    title: 'Anki 和 Pleco',
    detail: '把溫習中的詞語帶到其他應用程式，或者匯入一個列表。溫習記錄留在這裡。',
    anki: '匯出到 Anki',
    ankiDetail: 'Anki 可匯入的文字檔：漢字、拼音、粵拼、釋義和例句。',
    pleco: '匯出到 Pleco',
    plecoDetail: '可用 Pleco 的「匯入卡片」打開的檔案。',
    category: '學中文',
    nothing: '溫習中還沒有可匯出的詞語。',
    exported: (count) => `已匯出 ${String(count)} 個詞。`,
    importTitle: '匯入詞語列表',
    importDetail: 'Anki 匯出檔、Pleco 卡片檔、存成 CSV 的試算表，或每行一個詞的文字。',
    choose: '選擇檔案',
    paste: '或貼上列表',
    pastePlaceholder: '工作\n學習\n飲茶',
    read: '讀取列表',
    found: (count, known) => `找到 ${String(count)} 個詞，其中 ${String(known)} 個在詞典裡。`,
    none: '沒有找到中文詞語。',
    language: '這些詞是',
    mandarin: '普通話',
    cantonese: '粵語',
    add: (count) => `將 ${String(count)} 個加入溫習`,
    added: (count) => `已將 ${String(count)} 個詞加入溫習。`,
    more: (count) => `還有 ${String(count)} 個`,
  },
  qr: {
    title: '用二維碼轉移',
    detail: '不用數據線和網絡，就能從手機轉到電腦。一部裝置循環顯示二維碼，另一部用鏡頭讀取。',
    send: '顯示二維碼',
    sendDetail: '把你的備份顯示成循環播放的二維碼。',
    receive: '掃描二維碼',
    receiveDetail: '讀取另一部裝置螢幕上的二維碼。',
    showing: (frame, count) => `第 ${String(frame)} / ${String(count)} 個`,
    pause: '暫停',
    resume: '播放',
    stop: '停止',
    preparing: '準備中…',
    scanning: '把鏡頭對準另一塊螢幕。二維碼可以按任意次序讀取。',
    received: (count, total) => `已讀取 ${String(count)} / ${String(total)} 個`,
    missing: '還未讀取',
    cameraFailed: '無法打開鏡頭。請允許使用鏡頭，或改用備份檔案。',
    noCamera: '這個瀏覽器無法用鏡頭讀取二維碼。請改用備份檔案。',
    complete: '全部讀取完成。',
    codeLabel: (frame, count) => `二維碼 ${String(frame)} / ${String(count)}`,
  },
};

export const REVIEW_MESSAGES: Record<Locale, ReviewMessages> = {
  en: EN,
  'zh-Hans': ZH_HANS,
  'zh-Hant': ZH_HANT,
};

export function useReviewMessages(): ReviewMessages {
  return REVIEW_MESSAGES[use(LocaleContext)];
}
