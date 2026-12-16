import { useLocale } from '../../i18n/context';
import type { Locale } from '../../i18n/locale';

/** Text for Learn: the path, lessons, stories and tests. Course content itself is in English. */
export interface LearnMessages {
  page: {
    lead: string;
    continueTitle: string;
    startTitle: string;
    start: string;
    resume: string;
    allDone: string;
    unitLessons: (done: number, total: number) => string;
    /** A folded level: how many units, and lessons done of all. */
    levelSummary: (units: number, done: number, total: number) => string;
    /** Opens a unit's lessons on the path. */
    showLessons: string;
    hideLessons: string;
    lessonNumber: (n: number) => string;
    done: string;
    best: (score: number) => string;
    notStarted: string;
    levels: Record<string, string>;
    storyCount: (count: number) => string;
    courseTitle: string;
    testTitle: string;
    tools: string;
    dictionary: string;
    dictionaryDetail: string;
    reader: string;
    readerDetail: string;
    lookAlikes: string;
    lookAlikesDetail: string;
    tones: string;
    tonesDetail: string;
    shadowing: string;
    shadowingDetail: string;
    clips: string;
    clipsDetail: string;
    stories: string;
    storiesDetail: string;
    placement: string;
    placementDetail: string;
    readinessDetail: string;
    startHere: string;
    changeAnswers: string;
  };
  onboarding: {
    title: string;
    lead: string;
    step: (n: number, total: number) => string;
    who: string;
    personas: Record<'ear' | 'eye' | 'heritage' | 'traveller', { title: string; detail: string }>;
    track: string;
    tracks: Record<'mandarin' | 'cantonese' | 'both', { title: string; detail: string }>;
    style: string;
    styles: Record<'playful' | 'classic', { title: string; detail: string }>;
    goal: string;
    goalDetail: string;
    goalNone: string;
    place: string;
    placeDetail: string;
    takePlacement: string;
    begin: string;
    back: string;
    next: string;
    skip: string;
  };
  lesson: {
    why: string;
    words: string;
    grammar: string;
    practice: string;
    start: string;
    startPractice: string;
    next: string;
    check: string;
    continue: string;
    leave: string;
    notFound: string;
    backToLearn: string;
    progress: (at: number, total: number) => string;
    retry: string;
    right: string;
    nearly: string;
    /** After a speaking exercise, which is practice and never wrong. */
    spoken: string;
    speakSkipped: string;
    addTones: string;
    checkTones: string;
    answerWas: string;
    prompts: {
      meaning: string;
      hanzi: (gloss: string) => string;
      reading: string;
      tone: string;
      listen: string;
      match: string;
      order: string;
      fill: string;
      typePinyin: string;
      typeJyutping: string;
      speak: string;
    };
    typeHint: { pinyin: string; jyutping: string };
    typeLabel: string;
    play: string;
    playSlowly: string;
    toneNames: { pinyin: Record<string, string>; jyutping: Record<string, string> };
    yourSentence: string;
    tiles: string;
    clear: string;
    matchMeanings: string;
    matchWords: string;
    noVoice: string;
    recapTitle: string;
    score: (score: number) => string;
    xp: (xp: number) => string;
    cards: (count: number) => string;
    readStory: string;
    nextLesson: string;
    again: string;
    showReading: string;
  };
  story: {
    title: string;
    lead: string;
    translations: string;
    readAll: string;
    stop: string;
    speed: string;
    playLine: (n: number) => string;
    noVoice: string;
    newWords: string;
    questions: string;
    finish: string;
    doneTitle: string;
    doneDetail: (right: number, total: number) => string;
    notFound: string;
  };
  test: {
    lead: string;
    begin: string;
    sections: Record<'listening' | 'reading' | 'characters', string>;
    noListening: string;
    readyTitle: string;
    notYetTitle: string;
    readyDetail: string;
    notYetDetail: string;
    part: (right: number, total: number) => string;
    passLine: (percent: number) => string;
    retake: string;
    notFound: string;
  };
  placement: {
    title: string;
    lead: string;
    begin: string;
    dontKnow: string;
    question: (n: number) => string;
    noWords: string;
    results: Record<'beginner' | 'some' | 'most', { title: string; detail: string }>;
    known: (count: number) => string;
    startHere: string;
  };
}

const en: LearnMessages = {
  page: {
    lead: 'Short lessons, one step at a time. Go at your own pace: nothing is locked, and review is always free.',
    continueTitle: 'Up next',
    startTitle: 'Start here',
    start: 'Start',
    resume: 'Continue',
    allDone:
      'You have done every lesson here. Review keeps them fresh, and the stories are good practice.',
    unitLessons: (done, total) => `${String(done)} of ${String(total)} lessons`,
    levelSummary: (units, done, total) =>
      `${String(units)} ${units === 1 ? 'unit' : 'units'} · ${String(done)} of ${String(total)} lessons`,
    showLessons: 'Show lessons',
    hideLessons: 'Hide lessons',
    lessonNumber: (n) => `Lesson ${String(n)}`,
    done: 'Done',
    best: (score) => `Best ${String(score)}%`,
    notStarted: 'Not started',
    storyCount: (count) => (count === 1 ? '1 story' : `${String(count)} stories`),
    levels: {
      foundations: 'Foundations',
      hsk1: 'HSK 1',
      hsk2: 'HSK 2',
      hsk3: 'HSK 3',
      cantonese: 'Cantonese',
    },
    courseTitle: 'Course',
    testTitle: 'Check your level',
    tools: 'Tools',
    dictionary: 'Dictionary',
    dictionaryDetail: 'Look up any word by characters, pinyin or English, with stroke order.',
    reader: 'Reader',
    readerDetail: 'Paste Chinese text or open subtitles, tap any word, and listen.',
    lookAlikes: 'Look-alikes',
    lookAlikesDetail: 'Tell apart characters that are easy to mix up, like 己 已 巳.',
    tones: 'Tones',
    tonesDetail: 'Practise Pinyin or Jyutping, replay your voice and explore pitch.',
    shadowing: 'Shadowing',
    shadowingDetail: 'Listen to a line, say it back, and see which sounds came through.',
    clips: 'Clips',
    clipsDetail: 'Short scenes line by line, and your own videos and recordings.',
    stories: 'Stories',
    storiesDetail: 'Short graded stories to read and listen to.',
    placement: 'Placement test',
    placementDetail: 'Know some Chinese already? Find where to start in about three minutes.',
    readinessDetail: 'Listening, reading and characters. Take it any time, as often as you like.',
    startHere: 'Start here',
    changeAnswers: 'Change how you learn',
  },
  onboarding: {
    title: 'Welcome',
    lead: 'A few quick questions so that the app fits you. You can change every answer later in Me → Settings.',
    step: (n, total) => `Step ${String(n)} of ${String(total)}`,
    who: 'What matters most to you?',
    personas: {
      ear: {
        title: 'Speaking and listening',
        detail: 'Romanisation always shown; listening cards on',
      },
      eye: { title: 'Reading and writing', detail: 'Characters first; romanisation on tap' },
      heritage: {
        title: 'I speak some, but cannot read',
        detail: 'Skip the sound basics and start with characters',
      },
      traveller: { title: 'I am travelling soon', detail: 'Survival phrases first' },
    },
    track: 'What are you learning?',
    tracks: {
      mandarin: { title: 'Mandarin', detail: 'Standard Chinese, with pinyin' },
      cantonese: { title: 'Cantonese', detail: 'Hong Kong Cantonese, with Jyutping' },
      both: { title: 'Both', detail: 'Mandarin first, with Cantonese alongside' },
    },
    style: 'Which style suits you?',
    styles: {
      playful: {
        title: 'Playful',
        detail: 'A path of lessons, points, a daily goal and small celebrations',
      },
      classic: {
        title: 'Classic',
        detail: 'A table of contents and plain pages, like a good textbook',
      },
    },
    goal: 'A daily goal?',
    goalDetail: 'Ten points is a few minutes. Missing a day costs nothing.',
    goalNone: 'None',
    place: 'Know some Chinese already?',
    placeDetail: 'The placement test takes about three minutes and finds where to start.',
    takePlacement: 'Take the placement test',
    begin: 'Start from the beginning',
    back: 'Back',
    next: 'Next',
    skip: 'Skip for now',
  },
  lesson: {
    why: 'Why this matters',
    words: 'Words',
    grammar: 'Grammar',
    practice: 'Practice',
    start: 'Start',
    startPractice: 'Start the practice',
    next: 'Next',
    check: 'Check',
    continue: 'Continue',
    leave: 'Leave the lesson',
    notFound: 'There is no lesson here.',
    backToLearn: 'Back to Learn',
    progress: (at, total) => `Question ${String(at)} of ${String(total)}`,
    retry: 'Once more',
    right: 'Right!',
    nearly: 'Nearly!',
    spoken: 'Well said. Keep going!',
    speakSkipped: 'Skipped. Practise tones any time on the Tones page.',
    addTones: 'Add the tones next time.',
    checkTones: 'The letters are right; check the tones.',
    answerWas: 'The answer:',
    prompts: {
      meaning: 'What does this mean?',
      hanzi: (gloss) => `Which is “${gloss}”?`,
      reading: 'How is this read?',
      tone: 'Which tone is this?',
      listen: 'Which word do you hear?',
      match: 'Match each word to its meaning',
      order: 'Put the words in order',
      fill: 'Fill the gap',
      typePinyin: 'Type the pinyin',
      typeJyutping: 'Type the Jyutping',
      speak: 'Say it out loud',
    },
    typeHint: {
      pinyin: 'Tones as numbers or marks: dian4nao3 or diànnǎo.',
      jyutping: 'Tones as numbers: jam2caa4.',
    },
    typeLabel: 'Your answer',
    play: 'Play',
    playSlowly: 'Play slowly',
    toneNames: {
      pinyin: { '1': 'High, level', '2': 'Rising', '3': 'Low, dipping', '4': 'Falling' },
      jyutping: {
        '1': 'High, level',
        '2': 'Rising',
        '3': 'Mid, level',
        '4': 'Low, falling',
        '5': 'Low, rising',
        '6': 'Low, level',
      },
    },
    yourSentence: 'Your sentence',
    tiles: 'Words to use',
    clear: 'Start again',
    matchMeanings: 'Meanings',
    matchWords: 'Words',
    noVoice:
      'Listening questions are left out: there is no voice for this language yet. Download one on the Translate tab, or use a system voice.',
    recapTitle: 'Lesson done',
    score: (score) => `${String(score)}% right on the first try`,
    xp: (xp) => `+${String(xp)} XP`,
    cards: (count) =>
      count === 1 ? '1 word added to review' : `${String(count)} words added to review`,
    readStory: 'Read the story',
    nextLesson: 'Next lesson',
    again: 'Do it again',
    showReading: 'Show the reading',
  },
  story: {
    title: 'Stories',
    lead: 'Short stories with the words from the lessons. Tap a word to look it up; listen line by line.',
    translations: 'Translations',
    readAll: 'Read aloud',
    stop: 'Stop',
    speed: 'Speed',
    playLine: (n) => `Play line ${String(n)}`,
    noVoice:
      'Reading aloud needs a voice for this language. Download one on the Translate tab, or use a system voice.',
    newWords: 'New words in this story',
    questions: 'Questions',
    finish: 'Finish',
    doneTitle: 'Story done',
    doneDetail: (right, total) => `${String(right)} of ${String(total)} questions right.`,
    notFound: 'There is no story here.',
  },
  test: {
    lead: 'Questions in three parts: listening, reading and characters. It never locks anything; take it again whenever you like.',
    begin: 'Begin',
    sections: { listening: 'Listening', reading: 'Reading', characters: 'Characters' },
    noListening: 'The listening part needs a voice for this language, so it is left out this time.',
    readyTitle: 'Ready for the next level',
    notYetTitle: 'Not quite yet',
    readyDetail: 'You know this level well. Keep reviewing, and move on when you like.',
    notYetDetail: 'Look back at the parts with the lowest scores, then try again.',
    part: (right, total) => `${String(right)} of ${String(total)}`,
    passLine: (percent) => `Ready means ${String(percent)}% or more.`,
    retake: 'Take it again',
    notFound: 'There is no test here.',
  },
  placement: {
    title: 'Placement test',
    lead: 'Pick the meaning of each word. Choose “I don’t know” rather than guess, so that the result fits you.',
    begin: 'Begin',
    dontKnow: 'I don’t know',
    question: (n) => `Word ${String(n)}`,
    noWords: 'The dictionary is not ready yet. Try again in a moment.',
    results: {
      beginner: {
        title: 'Start from the beginning',
        detail: 'The foundations explain how Chinese works, then the first unit begins.',
      },
      some: {
        title: 'You know the first words',
        detail: 'Start with the first unit; the foundations are there if you want them.',
      },
      most: {
        title: 'You know most of the first level',
        detail: 'Start with the last unit, then take the readiness test.',
      },
    },
    known: (count) =>
      count === 1
        ? '1 word you knew goes into review as known.'
        : `${String(count)} words you knew go into review as known.`,
    startHere: 'Start here',
  },
};

const zhHans: LearnMessages = {
  page: {
    lead: '短小的课，一步一步来。按自己的节奏学：没有任何内容被锁住，复习永远免费。',
    continueTitle: '下一课',
    startTitle: '从这里开始',
    start: '开始',
    resume: '继续',
    allDone: '这里的课你都学完了。复习能让它们保持新鲜，读故事也是很好的练习。',
    unitLessons: (done, total) => `${String(total)} 课中已完成 ${String(done)} 课`,
    levelSummary: (units, done, total) =>
      `${String(units)} 个单元 · ${String(total)} 课中已完成 ${String(done)} 课`,
    showLessons: '展开课程',
    hideLessons: '收起课程',
    lessonNumber: (n) => `第 ${String(n)} 课`,
    done: '已完成',
    best: (score) => `最佳 ${String(score)}%`,
    notStarted: '未开始',
    storyCount: (count) => `${String(count)} 个故事`,
    levels: {
      foundations: '基础',
      hsk1: 'HSK 一级',
      hsk2: 'HSK 二级',
      hsk3: 'HSK 三级',
      cantonese: '粤语',
    },
    courseTitle: '课程',
    testTitle: '测测你的水平',
    tools: '工具',
    dictionary: '词典',
    dictionaryDetail: '用汉字、拼音或英文查任何词，还能看笔顺。',
    reader: '阅读器',
    readerDetail: '粘贴中文或打开字幕，点任何词就能查，还能朗读。',
    lookAlikes: '形近字',
    lookAlikesDetail: '分清容易混淆的字，比如 己 已 巳。',
    tones: '声调',
    tonesDetail: '练习拼音或粤拼，回听录音并查看音高。',
    shadowing: '跟读',
    shadowingDetail: '听一句，跟着说，看看哪些音说对了。',
    clips: '短片',
    clipsDetail: '一句一句看的小场景，还有你自己的视频和录音。',
    stories: '故事',
    storiesDetail: '分级小故事，可读可听。',
    placement: '分级测试',
    placementDetail: '已经会一点中文？大约三分钟找到适合你的起点。',
    readinessDetail: '听力、阅读和汉字。随时可以做，做多少次都行。',
    startHere: '从这里开始',
    changeAnswers: '更改学习方式',
  },
  onboarding: {
    title: '欢迎',
    lead: '回答几个简单的问题，让应用更适合你。所有答案之后都能在“我的 → 设置”里更改。',
    step: (n, total) => `第 ${String(n)} 步，共 ${String(total)} 步`,
    who: '你最看重什么？',
    personas: {
      ear: { title: '说和听', detail: '一直显示拼音或粤拼；开启听力卡片' },
      eye: { title: '读和写', detail: '汉字优先；点一下才显示拼音' },
      heritage: { title: '我会说一些，但看不懂', detail: '跳过发音基础，从汉字开始' },
      traveller: { title: '我快要去旅行', detail: '先学生存用语' },
    },
    track: '你在学什么？',
    tracks: {
      mandarin: { title: '普通话', detail: '标准汉语，配拼音' },
      cantonese: { title: '粤语', detail: '香港粤语，配粤拼' },
      both: { title: '两种都学', detail: '先学普通话，同时学粤语' },
    },
    style: '哪种风格适合你？',
    styles: {
      playful: { title: '轻松', detail: '学习路径、积分、每日目标和小小的庆祝' },
      classic: { title: '经典', detail: '目录和朴素的页面，像一本好课本' },
    },
    goal: '设一个每日目标？',
    goalDetail: '十分大约是几分钟。哪天没学也不会失去什么。',
    goalNone: '不设',
    place: '已经会一点中文？',
    placeDetail: '分级测试大约三分钟，帮你找到起点。',
    takePlacement: '做分级测试',
    begin: '从头开始',
    back: '上一步',
    next: '下一步',
    skip: '先跳过',
  },
  lesson: {
    why: '为什么要学',
    words: '生词',
    grammar: '语法',
    practice: '练习',
    start: '开始',
    startPractice: '开始练习',
    next: '下一个',
    check: '检查',
    continue: '继续',
    leave: '退出这一课',
    notFound: '这里没有课。',
    backToLearn: '返回学习',
    progress: (at, total) => `第 ${String(at)} 题，共 ${String(total)} 题`,
    retry: '再来一次',
    right: '对了！',
    nearly: '差一点！',
    spoken: '说得好，继续！',
    speakSkipped: '已跳过。随时可以在「声调」页练习。',
    addTones: '下次记得加上声调。',
    checkTones: '字母对了，再看看声调。',
    answerWas: '答案：',
    prompts: {
      meaning: '这是什么意思？',
      hanzi: (gloss) => `哪个是“${gloss}”？`,
      reading: '这个怎么读？',
      tone: '这是第几声？',
      listen: '你听到的是哪个词？',
      match: '把词和意思配对',
      order: '把词排成句子',
      fill: '填空',
      typePinyin: '输入拼音',
      typeJyutping: '输入粤拼',
      speak: '大声说出来',
    },
    typeHint: {
      pinyin: '声调用数字或符号都行：dian4nao3 或 diànnǎo。',
      jyutping: '声调用数字：jam2caa4。',
    },
    typeLabel: '你的答案',
    play: '播放',
    playSlowly: '慢速播放',
    toneNames: {
      pinyin: { '1': '高平', '2': '上升', '3': '低降升', '4': '下降' },
      jyutping: {
        '1': '高平',
        '2': '高升',
        '3': '中平',
        '4': '低降',
        '5': '低升',
        '6': '低平',
      },
    },
    yourSentence: '你的句子',
    tiles: '可用的词',
    clear: '重新排',
    matchMeanings: '意思',
    matchWords: '词',
    noVoice: '听力题先省略：这种语言还没有语音。可以在“翻译”页下载一个，或使用系统语音。',
    recapTitle: '这一课完成了',
    score: (score) => `第一次就答对 ${String(score)}%`,
    xp: (xp) => `+${String(xp)} 分`,
    cards: (count) => `${String(count)} 个词已加入复习`,
    readStory: '读故事',
    nextLesson: '下一课',
    again: '再学一次',
    showReading: '显示读音',
  },
  story: {
    title: '故事',
    lead: '用课上学过的词写成的小故事。点词就能查，可以一句一句听。',
    translations: '翻译',
    readAll: '朗读',
    stop: '停止',
    speed: '语速',
    playLine: (n) => `播放第 ${String(n)} 句`,
    noVoice: '朗读需要这种语言的语音。可以在“翻译”页下载，或使用系统语音。',
    newWords: '故事里的新词',
    questions: '问题',
    finish: '完成',
    doneTitle: '故事读完了',
    doneDetail: (right, total) => `${String(total)} 道题答对 ${String(right)} 道。`,
    notFound: '这里没有故事。',
  },
  test: {
    lead: '题目分三部分：听力、阅读和汉字。它不会锁住任何内容，随时可以再做。',
    begin: '开始',
    sections: { listening: '听力', reading: '阅读', characters: '汉字' },
    noListening: '听力部分需要这种语言的语音，这次先省略。',
    readyTitle: '可以学下一级了',
    notYetTitle: '还差一点',
    readyDetail: '这一级你掌握得很好。继续复习，想往前走就往前走。',
    notYetDetail: '回头看看得分最低的部分，然后再试一次。',
    part: (right, total) => `${String(total)} 题中对 ${String(right)} 题`,
    passLine: (percent) => `达到 ${String(percent)}% 或以上就算准备好了。`,
    retake: '再做一次',
    notFound: '这里没有测试。',
  },
  placement: {
    title: '分级测试',
    lead: '选出每个词的意思。不会就选“不知道”，别猜，这样结果才适合你。',
    begin: '开始',
    dontKnow: '不知道',
    question: (n) => `第 ${String(n)} 个词`,
    noWords: '词典还没准备好，请稍后再试。',
    results: {
      beginner: { title: '从头开始', detail: '基础课会讲中文是怎么回事，然后开始第一单元。' },
      some: { title: '你认识最初的那些词', detail: '从第一单元开始；想补基础的话随时可以学。' },
      most: { title: '第一级的词你大多认识', detail: '从最后一个单元开始，然后做水平测试。' },
    },
    known: (count) => `你认识的 ${String(count)} 个词已作为“已掌握”加入复习。`,
    startHere: '从这里开始',
  },
};

const zhHant: LearnMessages = {
  page: {
    lead: '短小的課，一步一步來。按自己的節奏學：沒有任何內容被鎖住，溫習永遠免費。',
    continueTitle: '下一課',
    startTitle: '從這裏開始',
    start: '開始',
    resume: '繼續',
    allDone: '這裏的課你都學完了。溫習能讓它們保持新鮮，讀故事也是很好的練習。',
    unitLessons: (done, total) => `${String(total)} 課中已完成 ${String(done)} 課`,
    levelSummary: (units, done, total) =>
      `${String(units)} 個單元 · ${String(total)} 課中已完成 ${String(done)} 課`,
    showLessons: '展開課程',
    hideLessons: '收起課程',
    lessonNumber: (n) => `第 ${String(n)} 課`,
    done: '已完成',
    best: (score) => `最佳 ${String(score)}%`,
    notStarted: '未開始',
    storyCount: (count) => `${String(count)} 個故事`,
    levels: {
      foundations: '基礎',
      hsk1: 'HSK 一級',
      hsk2: 'HSK 二級',
      hsk3: 'HSK 三級',
      cantonese: '粵語',
    },
    courseTitle: '課程',
    testTitle: '測測你的程度',
    tools: '工具',
    dictionary: '詞典',
    dictionaryDetail: '用漢字、拼音或英文查任何詞，還能看筆順。',
    reader: '閱讀器',
    readerDetail: '貼上中文或打開字幕，按任何詞就能查，還能朗讀。',
    lookAlikes: '形近字',
    lookAlikesDetail: '分清容易混淆的字，比如 己 已 巳。',
    tones: '聲調',
    tonesDetail: '練習拼音或粵拼，重聽錄音並查看音高。',
    shadowing: '跟讀',
    shadowingDetail: '聽一句，跟著說，看看哪些音說對了。',
    clips: '短片',
    clipsDetail: '一句一句看的小場景，還有你自己的影片和錄音。',
    stories: '故事',
    storiesDetail: '分級小故事，可讀可聽。',
    placement: '分級測驗',
    placementDetail: '已經會一點中文？大約三分鐘找到適合你的起點。',
    readinessDetail: '聆聽、閱讀和漢字。隨時可以做，做多少次都行。',
    startHere: '從這裏開始',
    changeAnswers: '更改學習方式',
  },
  onboarding: {
    title: '歡迎',
    lead: '回答幾個簡單的問題，讓應用程式更適合你。所有答案之後都能在「我的 → 設定」裡更改。',
    step: (n, total) => `第 ${String(n)} 步，共 ${String(total)} 步`,
    who: '你最看重甚麼？',
    personas: {
      ear: { title: '說和聽', detail: '一直顯示拼音或粵拼；開啟聆聽卡片' },
      eye: { title: '讀和寫', detail: '漢字優先；按一下才顯示拼音' },
      heritage: { title: '我會說一些，但看不懂', detail: '跳過發音基礎，從漢字開始' },
      traveller: { title: '我快要去旅行', detail: '先學生存用語' },
    },
    track: '你在學甚麼？',
    tracks: {
      mandarin: { title: '普通話', detail: '標準漢語，配拼音' },
      cantonese: { title: '粵語', detail: '香港粵語，配粵拼' },
      both: { title: '兩種都學', detail: '先學普通話，同時學粵語' },
    },
    style: '哪種風格適合你？',
    styles: {
      playful: { title: '輕鬆', detail: '學習路徑、積分、每日目標和小小的慶祝' },
      classic: { title: '經典', detail: '目錄和樸素的頁面，像一本好課本' },
    },
    goal: '設一個每日目標？',
    goalDetail: '十分大約是幾分鐘。哪天沒學也不會失去甚麼。',
    goalNone: '不設',
    place: '已經會一點中文？',
    placeDetail: '分級測驗大約三分鐘，幫你找到起點。',
    takePlacement: '做分級測驗',
    begin: '從頭開始',
    back: '上一步',
    next: '下一步',
    skip: '先跳過',
  },
  lesson: {
    why: '為甚麼要學',
    words: '生詞',
    grammar: '語法',
    practice: '練習',
    start: '開始',
    startPractice: '開始練習',
    next: '下一個',
    check: '檢查',
    continue: '繼續',
    leave: '退出這一課',
    notFound: '這裏沒有課。',
    backToLearn: '返回學習',
    progress: (at, total) => `第 ${String(at)} 題，共 ${String(total)} 題`,
    retry: '再來一次',
    right: '對了！',
    nearly: '差一點！',
    spoken: '說得好，繼續！',
    speakSkipped: '已跳過。隨時可以在「聲調」頁練習。',
    addTones: '下次記得加上聲調。',
    checkTones: '字母對了，再看看聲調。',
    answerWas: '答案：',
    prompts: {
      meaning: '這是甚麼意思？',
      hanzi: (gloss) => `哪個是「${gloss}」？`,
      reading: '這個怎麼讀？',
      tone: '這是第幾聲？',
      listen: '你聽到的是哪個詞？',
      match: '把詞和意思配對',
      order: '把詞排成句子',
      fill: '填充',
      typePinyin: '輸入拼音',
      typeJyutping: '輸入粵拼',
      speak: '大聲說出來',
    },
    typeHint: {
      pinyin: '聲調用數字或符號都行：dian4nao3 或 diànnǎo。',
      jyutping: '聲調用數字：jam2caa4。',
    },
    typeLabel: '你的答案',
    play: '播放',
    playSlowly: '慢速播放',
    toneNames: {
      pinyin: { '1': '高平', '2': '上升', '3': '低降升', '4': '下降' },
      jyutping: {
        '1': '高平',
        '2': '高升',
        '3': '中平',
        '4': '低降',
        '5': '低升',
        '6': '低平',
      },
    },
    yourSentence: '你的句子',
    tiles: '可用的詞',
    clear: '重新排',
    matchMeanings: '意思',
    matchWords: '詞',
    noVoice: '聆聽題先省略：這種語言還沒有語音。可以在「翻譯」頁下載一個，或使用系統語音。',
    recapTitle: '這一課完成了',
    score: (score) => `第一次就答對 ${String(score)}%`,
    xp: (xp) => `+${String(xp)} 分`,
    cards: (count) => `${String(count)} 個詞已加入溫習`,
    readStory: '讀故事',
    nextLesson: '下一課',
    again: '再學一次',
    showReading: '顯示讀音',
  },
  story: {
    title: '故事',
    lead: '用課上學過的詞寫成的小故事。按詞就能查，可以一句一句聽。',
    translations: '翻譯',
    readAll: '朗讀',
    stop: '停止',
    speed: '語速',
    playLine: (n) => `播放第 ${String(n)} 句`,
    noVoice: '朗讀需要這種語言的語音。可以在「翻譯」頁下載，或使用系統語音。',
    newWords: '故事裏的新詞',
    questions: '問題',
    finish: '完成',
    doneTitle: '故事讀完了',
    doneDetail: (right, total) => `${String(total)} 道題答對 ${String(right)} 道。`,
    notFound: '這裏沒有故事。',
  },
  test: {
    lead: '題目分三部分：聆聽、閱讀和漢字。它不會鎖住任何內容，隨時可以再做。',
    begin: '開始',
    sections: { listening: '聆聽', reading: '閱讀', characters: '漢字' },
    noListening: '聆聽部分需要這種語言的語音，這次先省略。',
    readyTitle: '可以學下一級了',
    notYetTitle: '還差一點',
    readyDetail: '這一級你掌握得很好。繼續溫習，想往前走就往前走。',
    notYetDetail: '回頭看看得分最低的部分，然後再試一次。',
    part: (right, total) => `${String(total)} 題中對 ${String(right)} 題`,
    passLine: (percent) => `達到 ${String(percent)}% 或以上就算準備好了。`,
    retake: '再做一次',
    notFound: '這裏沒有測驗。',
  },
  placement: {
    title: '分級測驗',
    lead: '選出每個詞的意思。不會就選「不知道」，別猜，這樣結果才適合你。',
    begin: '開始',
    dontKnow: '不知道',
    question: (n) => `第 ${String(n)} 個詞`,
    noWords: '詞典還沒準備好，請稍後再試。',
    results: {
      beginner: { title: '從頭開始', detail: '基礎課會講中文是怎麼回事，然後開始第一單元。' },
      some: { title: '你認識最初的那些詞', detail: '從第一單元開始；想補基礎的話隨時可以學。' },
      most: { title: '第一級的詞你大多認識', detail: '從最後一個單元開始，然後做程度測驗。' },
    },
    known: (count) => `你認識的 ${String(count)} 個詞已作為「已掌握」加入溫習。`,
    startHere: '從這裏開始',
  },
};

export const LEARN_MESSAGES: Record<Locale, LearnMessages> = {
  en,
  'zh-Hans': zhHans,
  'zh-Hant': zhHant,
};

export function useLearnMessages(): LearnMessages {
  return LEARN_MESSAGES[useLocale()];
}
