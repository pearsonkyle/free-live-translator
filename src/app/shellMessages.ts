import { use } from 'react';
import { LocaleContext } from '../i18n/context';
import type { Locale } from '../i18n/locale';
import type { TableName } from '../data/db';
import type { ThemeId } from '../design/themes';

/**
 * Text for the app around the translator: navigation, the Me pages, backup and
 * the offline library. The translator's own text is in i18n/messages.ts.
 * Course content is written in English (the gloss language) for now.
 */
export interface ShellMessages {
  nav: {
    label: string;
    translate: string;
    learn: string;
    explore: string;
    feed: string;
    review: string;
    me: string;
    tagline: string;
  };
  common: {
    openTranslator: string;
    back: string;
    cancel: string;
    remove: string;
    confirmRemove: string;
    checking: string;
  };
  learn: {
    title: string;
  };
  review: { title: string; lead: string; empty: string };
  me: {
    title: string;
    lead: string;
    appearance: string;
    theme: string;
    auto: string;
    autoDetail: string;
    themes: Record<ThemeId, string>;
    calm: string;
    calmDetail: string;
    motion: string;
    motionSystem: string;
    motionReduce: string;
    motionFull: string;
    sceneStyle: string;
    sceneStyleDetail: string;
    sceneRetro: string;
    sceneFlat: string;
    sceneStorybook: string;
    textSize: string;
    hanziSize: string;
    sizes: { s: string; m: string; l: string; xl: string };
    preview: string;
    previewGloss: string;
    learning: string;
    experience: string;
    playful: string;
    playfulDetail: string;
    classic: string;
    classicDetail: string;
    dailyGoal: string;
    noGoal: string;
    goal: (xp: number) => string;
    track: string;
    mandarin: string;
    cantonese: string;
    both: string;
    script: string;
    simplified: string;
    traditional: string;
    romanisation: string;
    romanisationAlways: string;
    romanisationTap: string;
    romanisationNever: string;
    toneColours: string;
    toneColoursDetail: string;
    voiceWave: string;
    voiceWaveDetail: string;
    onlineVideo: string;
    onlineVideoDetail: string;
    language: string;
    data: string;
    offline: string;
    offlineDetail: string;
    transfer: string;
    transferDetail: string;
    about: string;
    aboutDetail: string;
    privacyNote: string;
    settings: string;
    settingsDetail: string;
    settingsLead: string;
    jump: string;
    habits: string;
    habitsDetail: string;
    notes: string;
    notesDetail: string;
    learningTrack: (track: string) => string;
    since: (date: string) => string;
    notStarted: string;
    voice: string;
    voiceRange: string;
    voiceRangeSet: (low: number, high: number) => string;
    voiceRangeUnset: string;
    voiceRangeLink: string;
    underlines: string;
    underlinesDetail: string;
    newPerDay: string;
    newPerDayDetail: string;
    offlineSection: string;
    activity: string;
    activityDetail: string;
  };
  offline: {
    title: string;
    lead: string;
    storage: (used: string, quota: string) => string;
    storageUnknown: string;
    keep: string;
    keepDetail: string;
    kept: string;
    notKept: string;
    appShell: string;
    appShellDetail: string;
    speech: string;
    speechDetail: string;
    translation: string;
    translationDetail: string;
    voices: string;
    voicesDetail: string;
    ready: string;
    notDownloaded: string;
    files: (count: number) => string;
    manage: string;
    packs: string;
    packsDetail: string;
    dictionaryPack: string;
    dictionaryPackDetail: (words: string) => string;
    strokesPack: string;
    strokesPackDetail: string;
    lookalikesPack: string;
    lookalikesPackDetail: string;
    soundsPack: string;
    soundsPackDetail: (clips: string) => string;
    download: string;
    downloading: (done: string, total: string) => string;
    partial: (stored: string, total: string) => string;
    packsMissing: string;
    downloadFailed: (reason: string) => string;
  };
  transfer: {
    title: string;
    lead: string;
    onDevice: string;
    tables: Record<TableName, string>;
    saveTitle: string;
    saveDetail: string;
    save: string;
    share: string;
    saved: string;
    restoreTitle: string;
    restoreDetail: string;
    choose: string;
    reading: string;
    preview: (date: string) => string;
    added: (count: number) => string;
    updated: (count: number) => string;
    nothingNew: string;
    alsoSettings: string;
    combine: string;
    combined: (count: number) => string;
    unreadable: string;
  };
  about: {
    title: string;
    lead: string;
    principles: string;
    principleList: { title: string; detail: string }[];
    privacy: string;
    privacyDetail: string;
    credits: string;
    creditsDetail: string;
    licenceFiles: string;
    version: (version: string) => string;
  };
  notFound: { title: string; detail: string };
}

const en: ShellMessages = {
  nav: {
    label: 'Main',
    translate: 'Translate',
    learn: 'Learn',
    explore: 'Explore',
    feed: 'For you',
    review: 'Review',
    me: 'Me',
    tagline: 'Learn Chinese, offline',
  },
  common: {
    openTranslator: 'Open the translator',
    back: 'Back',
    cancel: 'Cancel',
    remove: 'Remove',
    confirmRemove: 'Tap again to remove',
    checking: 'Checking…',
  },
  learn: {
    title: 'Learn',
  },
  review: {
    title: 'Review',
    lead: 'Words come back just before you would forget them. Review is always free and never locked.',
    empty: 'Nothing to review yet. Words you save and lessons you finish will appear here.',
  },
  me: {
    title: 'Me',
    lead: 'Your progress, your habits and your settings.',
    appearance: 'Appearance',
    theme: 'Colour theme',
    auto: 'Auto',
    autoDetail: 'Paper by day, Ink when your device is dark',
    themes: {
      paper: 'Paper',
      jade: 'Jade',
      lantern: 'Lantern',
      porcelain: 'Porcelain',
      ink: 'Ink',
      midnight: 'Midnight jade',
    },
    calm: 'Calm visuals',
    calmDetail: 'Thin lines, no shadows or stripes. Easier on tired eyes.',
    motion: 'Motion',
    motionSystem: 'Auto',
    motionReduce: 'Less',
    motionFull: 'Full',
    sceneStyle: 'Scene style',
    sceneStyleDetail: 'How the people and places in clips are drawn.',
    sceneRetro: 'Retro anime',
    sceneFlat: 'Flat',
    sceneStorybook: 'Storybook',
    textSize: 'Text size',
    hanziSize: 'Chinese character size',
    sizes: { s: 'Small', m: 'Medium', l: 'Large', xl: 'Extra large' },
    preview: 'Preview',
    previewGloss: 'work; job',
    learning: 'Learning',
    experience: 'Style',
    playful: 'Playful',
    playfulDetail: 'Points, a daily goal and small celebrations',
    classic: 'Classic',
    classicDetail: 'Plain pages, no game parts',
    dailyGoal: 'Daily goal',
    noGoal: 'None',
    goal: (xp) => `${String(xp)} XP`,
    track: 'I am learning',
    mandarin: 'Mandarin',
    cantonese: 'Cantonese',
    both: 'Both',
    script: 'Characters',
    simplified: 'Simplified',
    traditional: 'Traditional',
    romanisation: 'Pinyin and Jyutping',
    romanisationAlways: 'Always',
    romanisationTap: 'On tap',
    romanisationNever: 'Hidden',
    toneColours: 'Tone colours',
    toneColoursDetail: 'Colours each syllable by its tone. Tone marks always stay.',
    voiceWave: 'Voice waveform in Talk',
    voiceWaveDetail: 'Draws each spoken line as a waveform, syllable by syllable, in tone colours.',
    onlineVideo: 'Allow online video',
    onlineVideoDetail:
      'Lets Clips load YouTube and Bilibili videos you choose. Only then does this app contact another site, after asking each time.',
    language: 'Interface language',
    data: 'Your data',
    offline: 'Offline library',
    offlineDetail: 'What is saved for use without internet',
    transfer: 'Backup and transfer',
    transferDetail: 'Save your progress, or move it to another device',
    about: 'About and principles',
    aboutDetail: 'Free, private, and what we promise',
    privacyNote: 'Everything stays on this device. No account, no ads, no tracking.',
    settings: 'Settings',
    settingsDetail: 'Appearance, learning, voice, offline and privacy',
    settingsLead: 'Changes are saved in this browser as you make them.',
    jump: 'Go to',
    habits: 'Your habits',
    habitsDetail: 'When and how you study, and what the app keeps',
    notes: 'Notes',
    notesDetail: 'What the helper explained, kept to read again',
    learningTrack: (track) => `Learning ${track}`,
    since: (date) => `Studying since ${date}`,
    notStarted: 'Your first lesson starts the record.',
    voice: 'Voice and speech',
    voiceRange: 'Your speaking range',
    voiceRangeSet: (low, high) =>
      `${String(low)}–${String(high)} Hz. Pitch charts are drawn to fit it.`,
    voiceRangeUnset: 'Not measured yet. Measure it on Tones so pitch charts fit your voice.',
    voiceRangeLink: 'Open Tones',
    underlines: 'Underline words by how well you know them',
    underlinesDetail: 'In the Reader, clips and lessons: learning or known.',
    newPerDay: 'New review cards a day',
    newPerDayDetail: 'How many new words review starts each day.',
    offlineSection: 'Offline',
    activity: 'Activity history',
    activityDetail: 'What you opened and finished, kept for Your habits and the feed.',
  },
  offline: {
    title: 'Offline library',
    lead: 'Everything here is stored in this browser, so it keeps working in airplane mode.',
    storage: (used, quota) => `Using ${used} of about ${quota} available`,
    storageUnknown: 'This browser does not say how much space is used.',
    keep: 'Keep offline files',
    keepDetail: 'Asks the browser not to clear these files when space runs low.',
    kept: 'The browser will keep these files.',
    notKept:
      'The browser may clear these files when space runs low. Adding the app to your home screen usually helps.',
    appShell: 'App and fonts',
    appShellDetail:
      'The app, fonts, the everyday dictionary and stroke order for common characters. Saved automatically on your first visit.',
    speech: 'Speech recognition',
    speechDetail: 'Hears Mandarin, Cantonese and English.',
    translation: 'Translation',
    translationDetail: 'Chinese to English and back, on this device.',
    voices: 'Voices',
    voicesDetail: 'Read Chinese aloud.',
    ready: 'Ready offline',
    notDownloaded: 'Not downloaded',
    files: (count) => (count === 1 ? '1 file' : `${String(count)} files`),
    manage: 'Download speech, translation and voices on the Translate tab.',
    packs: 'Downloads for learning',
    packsDetail:
      'Add these for clear word sounds, and for lookups and stroke order beyond the everyday words.',
    dictionaryPack: 'Full dictionary',
    dictionaryPackDetail: (words) => `${words} more words from CC-CEDICT, for any text you read.`,
    strokesPack: 'Stroke order for every character',
    strokesPackDetail: 'Animated stroke order for about 9,500 characters, rare ones included.',
    lookalikesPack: 'Look-alikes for every character',
    lookalikesPackDetail:
      'Characters that look alike, and search by drawing, for rare characters too. Common ones work without it.',
    soundsPack: 'Word sounds',
    soundsPackDetail: (clips) =>
      `${clips} clear recordings: every HSK 1–3 word and each syllable on its own, with the right tones.`,
    download: 'Download',
    downloading: (done, total) => `Downloading: ${done} of ${total}`,
    partial: (stored, total) => `${stored} of ${total} stored`,
    packsMissing: 'This build of the app has no learning content to download.',
    downloadFailed: (reason) => `The download stopped: ${reason}`,
  },
  transfer: {
    title: 'Backup and transfer',
    lead: 'Your progress lives only in this browser. Save a backup now and then, or use one to move to another device.',
    onDevice: 'On this device',
    tables: {
      cards: 'Review cards',
      logs: 'Answers',
      words: 'Saved words',
      progress: 'Activities',
      stats: 'Study days',
      meta: 'Rewards and details',
      media: 'Media transcripts',
      activity: 'Activity history',
      notes: 'Notes',
    },
    saveTitle: 'Save a backup',
    saveDetail: 'One small file with your cards, progress, saved words and settings.',
    save: 'Save backup file',
    share: 'Share backup…',
    saved: 'Backup saved.',
    restoreTitle: 'Restore or combine',
    restoreDetail:
      'Open a backup file. It is combined with what is already here, keeping the newer version of each item, so nothing is lost.',
    choose: 'Choose a backup file',
    reading: 'Reading…',
    preview: (date) => `Backup from ${date}. Combining it will change:`,
    added: (count) => `${String(count)} new`,
    updated: (count) => `${String(count)} updated`,
    nothingNew: 'Nothing new: this device already has everything in the backup.',
    alsoSettings: "Also use the backup's appearance and learning settings",
    combine: 'Combine',
    combined: (count) =>
      count === 1
        ? 'Done: 1 item added or updated.'
        : `Done: ${String(count)} items added or updated.`,
    unreadable: 'That file could not be read as a backup.',
  },
  about: {
    title: 'About',
    lead: 'A free place to learn to read, speak and write Chinese, built around an offline translator.',
    principles: 'Principles',
    principleList: [
      {
        title: 'Free for good',
        detail: 'No paywall, adverts, account or tracking. Review is never locked.',
      },
      {
        title: 'No guilt',
        detail: 'No leaderboards, no timers unless you want them, no punishment for missed days.',
      },
      {
        title: 'A real course',
        detail: 'A visible path, with a short note on why each lesson matters and its grammar.',
      },
      {
        title: 'Review first',
        detail: 'Spaced review you can take with you, to Anki or Pleco or another device.',
      },
      {
        title: 'Built to graduate',
        detail:
          'Readiness tests tell you when to move up, from lessons to stories to your own media.',
      },
      {
        title: 'Works with everything',
        detail: 'Paste any text, open your own videos, or look up words from the translator.',
      },
      {
        title: 'Characters matter',
        detail: 'Parts, origins, stroke order, writing practice and look-alikes.',
      },
      {
        title: 'Speak out loud',
        detail: 'Speech recognition on your device gives feedback on tones and words.',
      },
      {
        title: 'Your device, your data',
        detail: 'Works offline. What you say, write and study stays here.',
      },
    ],
    privacy: 'Privacy',
    privacyDetail:
      'Speech, text and progress stay in this browser. Models are downloaded once, from this site, and then run on your device. Nothing you say or write is sent anywhere.',
    credits: 'Credits',
    creditsDetail: 'Fonts, models and learning data used by the app, with their licences:',
    licenceFiles:
      'The learning data was converted and combined for this app. Its licence texts come with it:',
    version: (version) => `Version ${version}`,
  },
  notFound: {
    title: 'Page not found',
    detail: 'This page does not exist, or not yet.',
  },
};

const zhHans: ShellMessages = {
  nav: {
    label: '主菜单',
    translate: '翻译',
    learn: '学习',
    explore: '探索',
    feed: '推荐',
    review: '复习',
    me: '我的',
    tagline: '离线学中文',
  },
  common: {
    openTranslator: '打开翻译',
    back: '返回',
    cancel: '取消',
    remove: '删除',
    confirmRemove: '再点一次删除',
    checking: '正在检查…',
  },
  learn: {
    title: '学习',
  },
  review: {
    title: '复习',
    lead: '每个词会在你快要忘记之前再次出现。复习永远免费，不会被锁住。',
    empty: '还没有要复习的内容。你收藏的词和完成的课会出现在这里。',
  },
  me: {
    title: '我的',
    lead: '你的进度、学习习惯和设置。',
    appearance: '外观',
    theme: '颜色主题',
    auto: '自动',
    autoDetail: '白天用“纸”，设备为深色时用“墨”',
    themes: {
      paper: '纸',
      jade: '玉',
      lantern: '灯笼',
      porcelain: '青花',
      ink: '墨',
      midnight: '夜玉',
    },
    calm: '柔和视觉',
    calmDetail: '细线条，没有阴影和斜纹，眼睛累的时候更舒服。',
    motion: '动画',
    motionSystem: '跟随设备',
    motionReduce: '少一些',
    motionFull: '完整',
    sceneStyle: '场景画风',
    sceneStyleDetail: '短片里的人物和地方怎么画。',
    sceneRetro: '复古动画',
    sceneFlat: '扁平',
    sceneStorybook: '绘本',
    textSize: '文字大小',
    hanziSize: '汉字大小',
    sizes: { s: '小', m: '中', l: '大', xl: '特大' },
    preview: '预览',
    previewGloss: '工作；职业',
    learning: '学习',
    experience: '风格',
    playful: '轻松',
    playfulDetail: '积分、每日目标和小小的庆祝',
    classic: '经典',
    classicDetail: '朴素页面，没有游戏元素',
    dailyGoal: '每日目标',
    noGoal: '不设',
    goal: (xp) => `${String(xp)} 积分`,
    track: '我在学',
    mandarin: '普通话',
    cantonese: '粤语',
    both: '两种都学',
    script: '字体',
    simplified: '简体',
    traditional: '繁体',
    romanisation: '拼音和粤拼',
    romanisationAlways: '一直显示',
    romanisationTap: '点击显示',
    romanisationNever: '隐藏',
    toneColours: '声调颜色',
    toneColoursDetail: '按声调给每个音节上色，声调符号始终保留。',
    voiceWave: '对话中的声音波形',
    voiceWaveDetail: '把说出的每句话画成波形，一个音节一个音节，按声调着色。',
    onlineVideo: '允许在线视频',
    onlineVideoDetail:
      '让短片加载你选择的 YouTube 和哔哩哔哩视频。只有这时本应用才会连接别的网站，而且每次都会先问你。',
    language: '界面语言',
    data: '你的数据',
    offline: '离线资料库',
    offlineDetail: '保存在本机、不联网也能用的内容',
    transfer: '备份与转移',
    transferDetail: '保存学习进度，或转移到另一台设备',
    about: '关于与原则',
    aboutDetail: '免费、私密，以及我们的承诺',
    privacyNote: '所有内容都保存在这台设备上。不用注册，没有广告，不做追踪。',
    settings: '设置',
    settingsDetail: '外观、学习、语音、离线和隐私',
    settingsLead: '更改会立即保存在这个浏览器里。',
    jump: '跳到',
    habits: '你的学习习惯',
    habitsDetail: '你什么时候学、怎么学，以及应用保存了什么',
    notes: '笔记',
    notesDetail: '助手讲解过的内容，留着以后再看',
    learningTrack: (track) => `正在学${track}`,
    since: (date) => `从 ${date} 开始学习`,
    notStarted: '完成第一课后就会开始记录。',
    voice: '语音与说话',
    voiceRange: '你的音域',
    voiceRangeSet: (low, high) => `${String(low)}–${String(high)} 赫兹。音高图会按这个范围绘制。`,
    voiceRangeUnset: '还没有测量。在“声调”页测量后，音高图会配合你的声音。',
    voiceRangeLink: '打开声调',
    underlines: '按熟悉程度给词语加下划线',
    underlinesDetail: '在阅读、短片和课程中标出正在学和已掌握的词。',
    newPerDay: '每天新复习卡片',
    newPerDayDetail: '复习每天开始学习多少个新词。',
    offlineSection: '离线',
    activity: '活动记录',
    activityDetail: '你打开和完成了什么，用于“你的学习习惯”和推荐。',
  },
  offline: {
    title: '离线资料库',
    lead: '这里的内容都保存在浏览器中，开飞行模式也能继续用。',
    storage: (used, quota) => `已用 ${used}，可用约 ${quota}`,
    storageUnknown: '这个浏览器不提供已用空间的信息。',
    keep: '保留离线文件',
    keepDetail: '请浏览器在空间不足时不要清除这些文件。',
    kept: '浏览器会保留这些文件。',
    notKept: '空间不足时，浏览器可能会清除这些文件。把应用添加到主屏幕通常会有帮助。',
    appShell: '应用和字体',
    appShellDetail: '应用、字体、常用词典和常用字笔顺。第一次打开时自动保存。',
    speech: '语音识别',
    speechDetail: '能听懂普通话、粤语和英语。',
    translation: '翻译',
    translationDetail: '中英互译，在本机运行。',
    voices: '朗读声音',
    voicesDetail: '把中文读出来。',
    ready: '可离线使用',
    notDownloaded: '尚未下载',
    files: (count) => `${String(count)} 个文件`,
    manage: '语音识别、翻译和朗读声音可在“翻译”页下载。',
    packs: '学习资料下载',
    packsDetail: '下载这些，就有清楚的词语录音，还能查常用词以外的词，看更多字的笔顺。',
    dictionaryPack: '完整词典',
    dictionaryPackDetail: (words) => `来自 CC-CEDICT 的另外 ${words} 个词，读什么都能查。`,
    strokesPack: '所有汉字的笔顺',
    strokesPackDetail: '约 9,500 个汉字的笔顺动画，包括生僻字。',
    lookalikesPack: '所有汉字的形近字',
    lookalikesPackDetail: '形近字和手写查字，也包括生僻字。常用字不需要下载。',
    soundsPack: '词语录音',
    soundsPackDetail: (clips) => `${clips} 段清楚的录音：HSK 1–3 的每个词和每个音节，声调准确。`,
    download: '下载',
    downloading: (done, total) => `正在下载：${done} / ${total}`,
    partial: (stored, total) => `已保存 ${stored} / ${total}`,
    packsMissing: '这个版本没有可下载的学习资料。',
    downloadFailed: (reason) => `下载中断：${reason}`,
  },
  transfer: {
    title: '备份与转移',
    lead: '你的学习进度只保存在这个浏览器中。不时备份一下，或用备份把进度转到另一台设备。',
    onDevice: '本机现有',
    tables: {
      cards: '复习卡片',
      logs: '作答记录',
      words: '收藏的词',
      progress: '学习活动',
      stats: '学习天数',
      meta: '奖励和其他信息',
      media: '媒体字幕',
      activity: '活动记录',
      notes: '笔记',
    },
    saveTitle: '保存备份',
    saveDetail: '一个小文件，包含你的卡片、进度、收藏的词和设定。',
    save: '保存备份文件',
    share: '分享备份…',
    saved: '备份已保存。',
    restoreTitle: '恢复或合并',
    restoreDetail:
      '打开一个备份文件。它会与本机现有内容合并，每项保留较新的版本，不会丢失任何东西。',
    choose: '选择备份文件',
    reading: '正在读取…',
    preview: (date) => `${date} 的备份。合并后会有以下变化：`,
    added: (count) => `新增 ${String(count)}`,
    updated: (count) => `更新 ${String(count)}`,
    nothingNew: '没有新内容：本机已有备份中的全部内容。',
    alsoSettings: '同时使用备份中的外观和学习设定',
    combine: '合并',
    combined: (count) => `完成：新增或更新了 ${String(count)} 项。`,
    unreadable: '无法将这个文件读取为备份。',
  },
  about: {
    title: '关于',
    lead: '一个免费学习读、说、写中文的地方，以离线翻译为核心。',
    principles: '原则',
    principleList: [
      { title: '永久免费', detail: '没有付费墙、广告、账号或追踪。复习永远不会被锁住。' },
      { title: '没有压力', detail: '没有排行榜，除非你想要否则没有计时，漏了几天也没有惩罚。' },
      { title: '真正的课程', detail: '看得见的学习路径，每课都简短说明为什么重要，并附语法。' },
      { title: '复习优先', detail: '间隔复习可以带走：导出到 Anki、Pleco 或另一台设备。' },
      { title: '为毕业而设计', detail: '水平测试告诉你何时进阶：从课程到故事，再到你自己的媒体。' },
      { title: '什么都能配合', detail: '粘贴任意文字，打开自己的视频，或从翻译中查词。' },
      { title: '重视汉字', detail: '部件、字源、笔顺、书写练习和形近字。' },
      { title: '开口说', detail: '在你设备上运行的语音识别，给出声调和用词的反馈。' },
      { title: '你的设备，你的数据', detail: '可离线使用。你说的、写的、学的都留在这里。' },
    ],
    privacy: '隐私',
    privacyDetail:
      '语音、文字和学习进度都留在这个浏览器中。模型只从本站下载一次，之后在你的设备上运行。你说的和写的都不会被发送到任何地方。',
    credits: '鸣谢',
    creditsDetail: '应用使用的字体、模型和学习资料，以及它们的许可：',
    licenceFiles: '学习资料经过转换和合并，许可文本随资料一起提供：',
    version: (version) => `版本 ${version}`,
  },
  notFound: {
    title: '找不到页面',
    detail: '这个页面不存在，或者还没做好。',
  },
};

const zhHant: ShellMessages = {
  nav: {
    label: '主選單',
    translate: '翻譯',
    learn: '學習',
    explore: '探索',
    feed: '推介',
    review: '溫習',
    me: '我的',
    tagline: '離線學中文',
  },
  common: {
    openTranslator: '打開翻譯',
    back: '返回',
    cancel: '取消',
    remove: '刪除',
    confirmRemove: '再按一次刪除',
    checking: '正在檢查…',
  },
  learn: {
    title: '學習',
  },
  review: {
    title: '溫習',
    lead: '每個詞會在你快要忘記之前再次出現。溫習永遠免費，不會被鎖住。',
    empty: '還沒有要溫習的內容。你收藏的詞和完成的課會出現在這裡。',
  },
  me: {
    title: '我的',
    lead: '你的進度、學習習慣和設定。',
    appearance: '外觀',
    theme: '顏色主題',
    auto: '自動',
    autoDetail: '白天用「紙」，裝置為深色時用「墨」',
    themes: {
      paper: '紙',
      jade: '玉',
      lantern: '燈籠',
      porcelain: '青花',
      ink: '墨',
      midnight: '夜玉',
    },
    calm: '柔和視覺',
    calmDetail: '細線條，沒有陰影和斜紋，眼睛累的時候更舒服。',
    motion: '動畫',
    motionSystem: '跟隨裝置',
    motionReduce: '少一些',
    motionFull: '完整',
    sceneStyle: '場景畫風',
    sceneStyleDetail: '短片裡的人物和地方怎麼畫。',
    sceneRetro: '復古動畫',
    sceneFlat: '扁平',
    sceneStorybook: '繪本',
    textSize: '文字大小',
    hanziSize: '漢字大小',
    sizes: { s: '小', m: '中', l: '大', xl: '特大' },
    preview: '預覽',
    previewGloss: '工作；職業',
    learning: '學習',
    experience: '風格',
    playful: '輕鬆',
    playfulDetail: '積分、每日目標和小小的慶祝',
    classic: '經典',
    classicDetail: '樸素頁面，沒有遊戲元素',
    dailyGoal: '每日目標',
    noGoal: '不設',
    goal: (xp) => `${String(xp)} 積分`,
    track: '我在學',
    mandarin: '普通話',
    cantonese: '粵語',
    both: '兩種都學',
    script: '字體',
    simplified: '簡體',
    traditional: '繁體',
    romanisation: '拼音和粵拼',
    romanisationAlways: '一直顯示',
    romanisationTap: '點按顯示',
    romanisationNever: '隱藏',
    toneColours: '聲調顏色',
    toneColoursDetail: '按聲調給每個音節上色，聲調符號始終保留。',
    voiceWave: '對話中的聲音波形',
    voiceWaveDetail: '把說出的每句話畫成波形，一個音節一個音節，按聲調著色。',
    onlineVideo: '允許網上影片',
    onlineVideoDetail:
      '讓短片載入你選擇的 YouTube 和嗶哩嗶哩影片。只有這時本應用才會連接別的網站，而且每次都會先問你。',
    language: '介面語言',
    data: '你的資料',
    offline: '離線資料庫',
    offlineDetail: '儲存在本機、不連網也能用的內容',
    transfer: '備份與轉移',
    transferDetail: '儲存學習進度，或轉移到另一部裝置',
    about: '關於與原則',
    aboutDetail: '免費、私密，以及我們的承諾',
    privacyNote: '所有內容都儲存在這部裝置上。不用註冊，沒有廣告，不做追蹤。',
    settings: '設定',
    settingsDetail: '外觀、學習、語音、離線和私隱',
    settingsLead: '更改會立即儲存在這個瀏覽器裡。',
    jump: '跳到',
    habits: '你的學習習慣',
    habitsDetail: '你甚麼時候學、怎樣學，以及應用儲存了甚麼',
    notes: '筆記',
    notesDetail: '助手講解過的內容，留著以後再看',
    learningTrack: (track) => `正在學${track}`,
    since: (date) => `從 ${date} 開始學習`,
    notStarted: '完成第一課後就會開始紀錄。',
    voice: '語音與說話',
    voiceRange: '你的音域',
    voiceRangeSet: (low, high) => `${String(low)}–${String(high)} 赫茲。音高圖會按這個範圍繪製。`,
    voiceRangeUnset: '還沒有量度。在「聲調」頁量度後，音高圖會配合你的聲音。',
    voiceRangeLink: '打開聲調',
    underlines: '按熟悉程度給詞語加底線',
    underlinesDetail: '在閱讀、短片和課程中標出正在學和已掌握的詞。',
    newPerDay: '每天新溫習卡',
    newPerDayDetail: '溫習每天開始學習多少個新詞。',
    offlineSection: '離線',
    activity: '活動紀錄',
    activityDetail: '你打開和完成了甚麼，用於「你的學習習慣」和推介。',
  },
  offline: {
    title: '離線資料庫',
    lead: '這裡的內容都儲存在瀏覽器中，開飛航模式也能繼續用。',
    storage: (used, quota) => `已用 ${used}，可用約 ${quota}`,
    storageUnknown: '這個瀏覽器不提供已用空間的資訊。',
    keep: '保留離線檔案',
    keepDetail: '請瀏覽器在空間不足時不要清除這些檔案。',
    kept: '瀏覽器會保留這些檔案。',
    notKept: '空間不足時，瀏覽器可能會清除這些檔案。把應用程式加到主畫面通常會有幫助。',
    appShell: '應用程式和字型',
    appShellDetail: '應用程式、字型、常用詞典和常用字筆順。第一次打開時自動儲存。',
    speech: '語音識別',
    speechDetail: '能聽懂普通話、粵語和英語。',
    translation: '翻譯',
    translationDetail: '中英互譯，在本機運行。',
    voices: '朗讀聲音',
    voicesDetail: '把中文讀出來。',
    ready: '可離線使用',
    notDownloaded: '尚未下載',
    files: (count) => `${String(count)} 個檔案`,
    manage: '語音識別、翻譯和朗讀聲音可在「翻譯」頁下載。',
    packs: '學習資料下載',
    packsDetail: '下載這些，就有清楚的詞語錄音，還能查常用詞以外的詞，看更多字的筆順。',
    dictionaryPack: '完整詞典',
    dictionaryPackDetail: (words) => `來自 CC-CEDICT 的另外 ${words} 個詞，讀甚麼都能查。`,
    strokesPack: '所有漢字的筆順',
    strokesPackDetail: '約 9,500 個漢字的筆順動畫，包括罕用字。',
    lookalikesPack: '所有漢字的形近字',
    lookalikesPackDetail: '形近字和手寫查字，也包括罕用字。常用字不需要下載。',
    soundsPack: '詞語錄音',
    soundsPackDetail: (clips) => `${clips} 段清楚的錄音：HSK 1–3 的每個詞和每個音節，聲調準確。`,
    download: '下載',
    downloading: (done, total) => `正在下載：${done} / ${total}`,
    partial: (stored, total) => `已儲存 ${stored} / ${total}`,
    packsMissing: '這個版本沒有可下載的學習資料。',
    downloadFailed: (reason) => `下載中斷：${reason}`,
  },
  transfer: {
    title: '備份與轉移',
    lead: '你的學習進度只儲存在這個瀏覽器中。不時備份一下，或用備份把進度轉到另一部裝置。',
    onDevice: '本機現有',
    tables: {
      cards: '溫習卡',
      logs: '作答紀錄',
      words: '收藏的詞',
      progress: '學習活動',
      stats: '學習日數',
      meta: '獎勵和其他資料',
      media: '媒體字幕',
      activity: '活動紀錄',
      notes: '筆記',
    },
    saveTitle: '儲存備份',
    saveDetail: '一個小檔案，包含你的溫習卡、進度、收藏的詞和設定。',
    save: '儲存備份檔案',
    share: '分享備份…',
    saved: '備份已儲存。',
    restoreTitle: '還原或合併',
    restoreDetail:
      '打開一個備份檔案。它會與本機現有內容合併，每項保留較新的版本，不會遺失任何東西。',
    choose: '選擇備份檔案',
    reading: '正在讀取…',
    preview: (date) => `${date} 的備份。合併後會有以下變化：`,
    added: (count) => `新增 ${String(count)}`,
    updated: (count) => `更新 ${String(count)}`,
    nothingNew: '沒有新內容：本機已有備份中的全部內容。',
    alsoSettings: '同時使用備份中的外觀和學習設定',
    combine: '合併',
    combined: (count) => `完成：新增或更新了 ${String(count)} 項。`,
    unreadable: '無法將這個檔案讀取為備份。',
  },
  about: {
    title: '關於',
    lead: '一個免費學習讀、說、寫中文的地方，以離線翻譯為核心。',
    principles: '原則',
    principleList: [
      { title: '永久免費', detail: '沒有付費牆、廣告、帳戶或追蹤。溫習永遠不會被鎖住。' },
      { title: '沒有壓力', detail: '沒有排行榜，除非你想要否則沒有計時，漏了幾天也沒有懲罰。' },
      { title: '真正的課程', detail: '看得見的學習路徑，每課都簡短說明為何重要，並附語法。' },
      { title: '溫習優先', detail: '間隔溫習可以帶走：匯出到 Anki、Pleco 或另一部裝置。' },
      { title: '為畢業而設計', detail: '程度測驗告訴你何時進階：從課程到故事，再到你自己的媒體。' },
      { title: '甚麼都能配合', detail: '貼上任何文字，打開自己的影片，或從翻譯中查詞。' },
      { title: '重視漢字', detail: '部件、字源、筆順、書寫練習和形近字。' },
      { title: '開口說', detail: '在你裝置上運行的語音識別，給出聲調和用詞的回饋。' },
      { title: '你的裝置，你的資料', detail: '可離線使用。你說的、寫的、學的都留在這裡。' },
    ],
    privacy: '私隱',
    privacyDetail:
      '語音、文字和學習進度都留在這個瀏覽器中。模型只從本站下載一次，之後在你的裝置上運行。你說的和寫的都不會被傳送到任何地方。',
    credits: '鳴謝',
    creditsDetail: '應用程式使用的字型、模型和學習資料，以及它們的授權：',
    licenceFiles: '學習資料經過轉換和合併，授權文本隨資料一起提供：',
    version: (version) => `版本 ${version}`,
  },
  notFound: {
    title: '找不到頁面',
    detail: '這個頁面不存在，或者還沒做好。',
  },
};

export const SHELL_MESSAGES: Record<Locale, ShellMessages> = {
  en,
  'zh-Hans': zhHans,
  'zh-Hant': zhHant,
};

export function useShellMessages(): ShellMessages {
  return SHELL_MESSAGES[use(LocaleContext)];
}
