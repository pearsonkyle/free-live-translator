import { useLocale } from '../../i18n/context';
import type { Topic } from '../../ai/freeTalk';
import type { Locale } from '../../i18n/locale';

/** Text for Talk: short spoken role-plays. */
export interface TalkMessages {
  talk: {
    title: string;
    lead: string;
    disclosure: string;
    mandarin: string;
    cantonese: string;
    goesWith: (unit: string) => string;
    levelSummary: (count: number, done: number) => string;
    done: string;
    open: string;
    noVoice: string;
    offline: string;
    back: string;
    goal: string;
    startLead: string;
    start: string;
    speak: string;
    stop: string;
    listening: string;
    starting: string;
    recognising: string;
    help: string;
    helpLead: string;
    play: string;
    type: string;
    typeLabel: string;
    send: string;
    typeHint: string;
    hint: string;
    didYouMean: string;
    yesThat: string;
    tryAgain: string;
    heardNothing: string;
    heard: (text: string) => string;
    showTranslation: string;
    replay: string;
    chat: string;
    you: string;
    them: string;
    helped: string;
    matched: (percent: number) => string;
    finished: string;
    xp: (xp: number) => string;
    savedPhrases: (count: number) => string;
    next: string;
    all: string;
    again: string;
    notFound: string;
    honest: string;
    learnCard: string;
    learnCardDetail: string;
    unitLink: string;
    waveLabel: string;
    achievements: string;
  };
  free: {
    card: string;
    cardDetail: string;
    setup: string;
    setupLink: string;
    title: string;
    lead: string;
    topic: string;
    topics: Record<Topic, string>;
    start: string;
    placeholder: string;
    send: string;
    stop: string;
    newChat: string;
    live: string;
    endLive: string;
    listening: string;
    transcribing: string;
    replying: string;
    liveHelp: string;
    showEnglish: string;
    hideEnglish: string;
    newWords: string;
    add: string;
    added: string;
    fix: string;
    thinking: string;
    mandarinOnly: string;
    empty: string;
    from: (label: string) => string;
  };
}

const en: TalkMessages = {
  talk: {
    title: 'Talk',
    lead: 'Short role-plays, out loud. The other person answers what you say and helps when you are stuck.',
    disclosure:
      'The other voice is computer-generated. What you say is understood on this device and never leaves it.',
    mandarin: 'Mandarin',
    cantonese: 'Cantonese',
    goesWith: (unit) => `Goes with ${unit}`,
    levelSummary: (count, done) =>
      `${String(count)} ${count === 1 ? 'conversation' : 'conversations'} · ${String(done)} done`,
    done: 'Done',
    open: 'Talk',
    noVoice:
      'There is no Chinese voice on this device yet, so the other person’s lines are shown but not spoken. You can get a voice in the Offline library.',
    offline: 'Offline library',
    back: 'All conversations',
    goal: 'Goal',
    startLead: 'Tap Start, then answer out loud, or type.',
    start: 'Start',
    speak: 'Speak',
    stop: 'Stop',
    listening: 'Listening…',
    starting: 'Starting the microphone…',
    recognising: 'Working out what you said…',
    help: 'Help me say it',
    helpLead: 'Listen, then say it yourself.',
    play: 'Play',
    type: 'Type instead',
    typeLabel: 'Your answer',
    send: 'Send',
    typeHint: 'Characters or pinyin',
    hint: 'Hint',
    didYouMean: 'Did you mean…?',
    yesThat: 'Yes, say that',
    tryAgain: 'Try again',
    heardNothing: 'I didn’t catch that. Try again a little louder, or type.',
    heard: (text) => `Heard: ${text}`,
    showTranslation: 'Translation',
    replay: 'Say it again',
    chat: 'Conversation',
    you: 'You',
    them: 'Them',
    helped: 'with help',
    matched: (percent) => `${String(percent)}% match`,
    finished: 'Conversation done!',
    xp: (xp) => `+${String(xp)} XP`,
    savedPhrases: (count) =>
      count === 1
        ? 'The phrase you needed help with is in My words, for review.'
        : `The ${String(count)} phrases you needed help with are in My words, for review.`,
    next: 'Next conversation',
    all: 'All conversations',
    again: 'Talk again',
    notFound: 'There is no conversation with that name.',
    honest:
      'Talk goes by what the speech recogniser heard, so it is forgiving. For tones, practise on the Tones page.',
    learnCard: 'Conversations',
    learnCardDetail: 'Practise a real conversation out loud.',
    unitLink: 'Talk it through',
    waveLabel: 'The voice, drawn as a waveform coloured by tone',
    achievements: 'Achievements',
  },
  free: {
    card: 'Chat freely with Mo',
    cardDetail: 'Practise Mandarin by text or voice. Browser models support hands-free chat.',
    setup: 'To chat freely, connect a model first.',
    setupLink: 'Settings → AI',
    title: 'Chat freely',
    lead: 'Talk with Mo in simple Mandarin. Type a message, dictate it or start a live voice chat with a browser model.',
    topic: 'Topic',
    topics: {
      free: 'Anything',
      food: 'Food and drink',
      family: 'Family',
      weekend: 'The weekend',
      shopping: 'Shopping',
      travel: 'Travel',
    },
    start: 'Start',
    placeholder: 'Write in Chinese, or English if you are stuck…',
    send: 'Send',
    stop: 'Stop',
    newChat: 'New conversation',
    live: 'Live chat',
    endLive: 'End live chat',
    listening: 'Listening…',
    transcribing: 'Transcribing…',
    replying: 'Mo is speaking',
    liveHelp:
      'Speak Mandarin. After a pause, your words go to Mo on this device. The mic reopens after each reply.',
    showEnglish: 'Show English',
    hideEnglish: 'Hide English',
    newWords: 'New words',
    add: 'Add to review',
    added: 'Added',
    fix: 'A more natural way to say it (the model’s suggestion):',
    thinking: 'Thinking…',
    mandarinOnly: 'Free chat is in Mandarin for now.',
    empty: 'The model gave no Chinese reply. Try sending again.',
    from: (label) => `Replies from ${label}`,
  },
};

const zhHans: TalkMessages = {
  talk: {
    title: '对话',
    lead: '开口练习简短的情景对话。对方会回应你说的话，卡住时也会帮你。',
    disclosure: '对方的声音是电脑生成的。你说的话只在这台设备上识别，不会传出去。',
    mandarin: '普通话',
    cantonese: '粤语',
    goesWith: (unit) => `配合：${unit}`,
    levelSummary: (count, done) => `${String(count)} 个对话 · 已完成 ${String(done)} 个`,
    done: '完成',
    open: '对话',
    noVoice: '这台设备还没有中文语音，对方的话只显示，不朗读。可以在离线资料库里下载语音。',
    offline: '离线资料库',
    back: '全部对话',
    goal: '目标',
    startLead: '点“开始”，然后开口回答，或者打字。',
    start: '开始',
    speak: '说话',
    stop: '停止',
    listening: '正在听…',
    starting: '正在打开麦克风…',
    recognising: '正在识别你说的话…',
    help: '教我怎么说',
    helpLead: '先听，再自己说一遍。',
    play: '播放',
    type: '改为打字',
    typeLabel: '你的回答',
    send: '发送',
    typeHint: '汉字或拼音',
    hint: '提示',
    didYouMean: '你是想说……吗？',
    yesThat: '对，就说这句',
    tryAgain: '再试一次',
    heardNothing: '没听清楚。请大声一点再试，或者打字。',
    heard: (text) => `听到：${text}`,
    showTranslation: '翻译',
    replay: '再说一遍',
    chat: '对话',
    you: '你',
    them: '对方',
    helped: '有提示',
    matched: (percent) => `吻合 ${String(percent)}%`,
    finished: '对话完成！',
    xp: (xp) => `+${String(xp)} 经验`,
    savedPhrases: (count) => `需要帮助的 ${String(count)} 句已放进“我的词语”，方便复习。`,
    next: '下一个对话',
    all: '全部对话',
    again: '再聊一次',
    notFound: '没有这个对话。',
    honest: '“对话”根据语音识别听到的内容来判断，所以比较宽松。练声调请到“声调”页面。',
    learnCard: '情景对话',
    learnCardDetail: '开口练习真实的对话。',
    unitLink: '用对话练一练',
    waveLabel: '声音波形，按声调着色',
    achievements: '成就',
  },
  free: {
    card: '和小墨聊天',
    cardDetail: '和你自己的模型自由对话，只用你学过的词。',
    setup: '要自由聊天，请先连接一个模型。',
    setupLink: '设置 → AI',
    title: '自由聊天',
    lead: '你的模型用简单的中文和你聊天。读音和生词来自词典，而不是模型。',
    topic: '话题',
    topics: {
      free: '随便聊',
      food: '吃的喝的',
      family: '家人',
      weekend: '周末',
      shopping: '购物',
      travel: '旅行',
    },
    start: '开始',
    placeholder: '用中文写，想不出来也可以用英文…',
    send: '发送',
    stop: '停止',
    newChat: '新对话',
    live: '语音聊天',
    endLive: '结束语音聊天',
    listening: '正在听…',
    transcribing: '正在识别…',
    replying: '小墨正在说话',
    liveHelp: '请说普通话。停顿后，设备会自动把文字发给本机的小墨。小墨说完后，麦克风会再次开启。',
    showEnglish: '显示英文',
    hideEnglish: '隐藏英文',
    newWords: '生词',
    add: '加入复习',
    added: '已加入',
    fix: '更自然的说法（模型的建议）：',
    thinking: '正在想…',
    mandarinOnly: '自由聊天目前只支持普通话。',
    empty: '模型没有给出中文回答。请再发送一次。',
    from: (label) => `回答来自 ${label}`,
  },
};

const zhHant: TalkMessages = {
  talk: {
    title: '對話',
    lead: '開口練習簡短的情景對話。對方會回應你說的話，卡住時也會幫你。',
    disclosure: '對方的聲音是電腦生成的。你說的話只在這部裝置上識別，不會傳出去。',
    mandarin: '普通話',
    cantonese: '粵語',
    goesWith: (unit) => `配合：${unit}`,
    levelSummary: (count, done) => `${String(count)} 個對話 · 已完成 ${String(done)} 個`,
    done: '完成',
    open: '對話',
    noVoice: '這部裝置還沒有中文語音，對方的話只顯示，不朗讀。可以在離線資料庫下載語音。',
    offline: '離線資料庫',
    back: '全部對話',
    goal: '目標',
    startLead: '點「開始」，然後開口回答，或者打字。',
    start: '開始',
    speak: '說話',
    stop: '停止',
    listening: '正在聽…',
    starting: '正在開啟咪高峰…',
    recognising: '正在識別你說的話…',
    help: '教我怎麼說',
    helpLead: '先聽，再自己說一遍。',
    play: '播放',
    type: '改為打字',
    typeLabel: '你的回答',
    send: '傳送',
    typeHint: '漢字或拼音',
    hint: '提示',
    didYouMean: '你是想說……嗎？',
    yesThat: '對，就說這句',
    tryAgain: '再試一次',
    heardNothing: '聽不清楚。請大聲一點再試，或者打字。',
    heard: (text) => `聽到：${text}`,
    showTranslation: '翻譯',
    replay: '再說一遍',
    chat: '對話',
    you: '你',
    them: '對方',
    helped: '有提示',
    matched: (percent) => `吻合 ${String(percent)}%`,
    finished: '對話完成！',
    xp: (xp) => `+${String(xp)} 經驗`,
    savedPhrases: (count) => `需要幫助的 ${String(count)} 句已放進「我的詞語」，方便溫習。`,
    next: '下一個對話',
    all: '全部對話',
    again: '再聊一次',
    notFound: '沒有這個對話。',
    honest: '「對話」根據語音識別聽到的內容來判斷，所以比較寬鬆。練聲調請到「聲調」頁面。',
    learnCard: '情景對話',
    learnCardDetail: '開口練習真實的對話。',
    unitLink: '用對話練一練',
    waveLabel: '聲音波形，按聲調著色',
    achievements: '成就',
  },
  free: {
    card: '和小墨聊天',
    cardDetail: '和你自己的模型自由對話，只用你學過的詞。',
    setup: '要自由聊天，請先連接一個模型。',
    setupLink: '設定 → AI',
    title: '自由聊天',
    lead: '你的模型用簡單的中文和你聊天。讀音和生詞來自詞典，而不是模型。',
    topic: '話題',
    topics: {
      free: '隨便聊',
      food: '吃的喝的',
      family: '家人',
      weekend: '週末',
      shopping: '購物',
      travel: '旅行',
    },
    start: '開始',
    placeholder: '用中文寫，想不出來也可以用英文…',
    send: '傳送',
    stop: '停止',
    newChat: '新對話',
    live: '語音聊天',
    endLive: '結束語音聊天',
    listening: '正在聽…',
    transcribing: '正在辨識…',
    replying: '小墨正在說話',
    liveHelp: '請說普通話。停頓後，裝置會自動把文字傳給本機的小墨。小墨說完後，麥克風會再次開啟。',
    showEnglish: '顯示英文',
    hideEnglish: '隱藏英文',
    newWords: '生詞',
    add: '加入溫習',
    added: '已加入',
    fix: '更自然的說法（模型的建議）：',
    thinking: '正在想…',
    mandarinOnly: '自由聊天目前只支援普通話。',
    empty: '模型沒有給出中文回答。請再傳送一次。',
    from: (label) => `回答來自 ${label}`,
  },
};

export const TALK_MESSAGES: Record<Locale, TalkMessages> = {
  en,
  'zh-Hans': zhHans,
  'zh-Hant': zhHant,
};

export function useTalkMessages(): TalkMessages {
  return TALK_MESSAGES[useLocale()];
}
