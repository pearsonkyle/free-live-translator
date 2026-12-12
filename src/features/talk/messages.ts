import type { Slot } from '../../content/wardrobe';
import { useLocale } from '../../i18n/context';
import type { Locale } from '../../i18n/locale';

/** Text for Talk and for the study buddy's wardrobe. */
export interface TalkMessages {
  talk: {
    title: string;
    lead: string;
    disclosure: string;
    dress: string;
    mandarin: string;
    cantonese: string;
    goesWith: (unit: string) => string;
    done: string;
    open: string;
    noVoice: string;
    offline: string;
    needs3d: string;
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
    buddy: string;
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
    buddyLabel: string;
  };
  buddy: {
    title: string;
    lead: string;
    slots: Record<Slot, string>;
    skin: string;
    eyes: string;
    hairColour: string;
    colour: (n: number) => string;
    wearing: string;
    none: string;
    locked: (name: string) => string;
    earned: string;
    levels: Record<string, string>;
    rules: {
      unit: (unit: string) => string;
      levelAll: (level: string) => string;
      levelAny: (level: string) => string;
      test: (test: string) => string;
      tones: (count: number, percent: number) => string;
      writing: (count: number, score: number) => string;
      streak: (days: number) => string;
      talkScenario: (name: string) => string;
      talkCount: (count: number) => string;
      reviews: (count: number) => string;
    };
    progress: (done: number, total: number) => string;
    go: string;
    newTitle: string;
    newDetail: (names: string) => string;
    look: string;
    dismiss: string;
    turntable: string;
    show: string;
    modes: { '3d': string; '2d': string; off: string };
    meTile: string;
    meTileDetail: (earned: number, total: number) => string;
    saved: string;
    back: string;
  };
}

const en: TalkMessages = {
  talk: {
    title: 'Talk with your study buddy',
    lead: 'Short role-plays, out loud. Your buddy answers what you say and helps when you are stuck.',
    disclosure:
      'Your buddy is a computer-generated face and voice. What you say is understood on this device and never leaves it.',
    dress: 'Dress your buddy',
    mandarin: 'Mandarin',
    cantonese: 'Cantonese',
    goesWith: (unit) => `Goes with ${unit}`,
    done: 'Done',
    open: 'Talk',
    noVoice:
      'There is no Chinese voice on this device yet, so your buddy’s lines are shown but not spoken. You can get a voice in the Offline library.',
    offline: 'Offline library',
    needs3d:
      'The 3D buddy is a 1.6 MB download in the Offline library. Until then it is drawn flat.',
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
    buddy: 'Buddy',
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
      'Your buddy goes by what the speech recogniser heard, so it is forgiving. For tones, practise on the Tones page.',
    learnCard: 'Talk with your buddy',
    learnCardDetail: 'Practise a real conversation out loud.',
    unitLink: 'Talk it through',
    buddyLabel: 'Your study buddy',
  },
  buddy: {
    title: 'Your study buddy',
    lead: 'Dress your buddy with things you earn by learning. Nothing to buy, nothing random.',
    slots: {
      hair: 'Hair',
      top: 'Tops',
      hat: 'Hats',
      glasses: 'Glasses',
      ears: 'Ears',
      neck: 'Scarves',
      pin: 'Pins',
      backdrop: 'Places',
    },
    skin: 'Skin',
    eyes: 'Eyes',
    hairColour: 'Hair colour',
    colour: (n) => `Colour ${String(n)}`,
    wearing: 'Wearing',
    none: 'None',
    locked: (name) => `${name}, locked`,
    earned: 'Earned',
    levels: { foundations: 'Foundations', hsk1: 'HSK 1', cantonese: 'Cantonese' },
    rules: {
      unit: (unit) => `Finish the unit “${unit}”`,
      levelAll: (level) => `Finish every ${level} unit`,
      levelAny: (level) => `Finish a ${level} unit`,
      test: (test) => `Pass “${test}”`,
      tones: (count, percent) =>
        `Get ${String(percent)}% of your last ${String(count)} tones right on the Tones page`,
      writing: (count, score) =>
        `Score ${String(score)} or more on ${String(count)} characters in Write`,
      streak: (days) => `Keep up a ${String(days)}-day streak`,
      talkScenario: (name) => `Finish the conversation “${name}”`,
      talkCount: (count) =>
        count === 1
          ? 'Finish a conversation in Talk'
          : `Finish ${String(count)} conversations in Talk`,
      reviews: (count) => `Review ${String(count)} cards`,
    },
    progress: (done, total) => `${String(done)} of ${String(total)}`,
    go: 'Go there',
    newTitle: 'New for your buddy',
    newDetail: (names) => `You earned: ${names}.`,
    look: 'Have a look',
    dismiss: 'OK',
    turntable: 'Drag to turn your buddy.',
    show: 'Show your buddy',
    modes: { '3d': '3D', '2d': 'Flat', off: 'Off' },
    meTile: 'Your buddy',
    meTileDetail: (earned, total) => `${String(earned)} of ${String(total)} things earned`,
    saved: 'Saved',
    back: 'Back to Me',
  },
};

const zhHans: TalkMessages = {
  talk: {
    title: '和学习伙伴对话',
    lead: '开口练习简短的情景对话。伙伴会回应你说的话，卡住时也会帮你。',
    disclosure: '学习伙伴的脸和声音都是电脑生成的。你说的话只在这台设备上识别，不会传出去。',
    dress: '给伙伴换装',
    mandarin: '普通话',
    cantonese: '粤语',
    goesWith: (unit) => `配合：${unit}`,
    done: '完成',
    open: '对话',
    noVoice: '这台设备还没有中文语音，伙伴的话只显示，不朗读。可以在离线资料库里下载语音。',
    offline: '离线资料库',
    needs3d: '3D 伙伴需要在离线资料库下载 1.6 MB。下载之前用平面画像。',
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
    buddy: '伙伴',
    helped: '有提示',
    matched: (percent) => `吻合 ${String(percent)}%`,
    finished: '对话完成！',
    xp: (xp) => `+${String(xp)} 经验`,
    savedPhrases: (count) => `需要帮助的 ${String(count)} 句已放进“我的词语”，方便复习。`,
    next: '下一个对话',
    all: '全部对话',
    again: '再聊一次',
    notFound: '没有这个对话。',
    honest: '伙伴根据语音识别听到的内容来判断，所以比较宽松。练声调请到“声调”页面。',
    learnCard: '和伙伴对话',
    learnCardDetail: '开口练习真实的对话。',
    unitLink: '用对话练一练',
    buddyLabel: '你的学习伙伴',
  },
  buddy: {
    title: '你的学习伙伴',
    lead: '用学习赢来的衣服和配件打扮伙伴。不用花钱，也没有随机抽奖。',
    slots: {
      hair: '发型',
      top: '上衣',
      hat: '帽子',
      glasses: '眼镜',
      ears: '耳饰',
      neck: '围巾',
      pin: '胸针',
      backdrop: '场景',
    },
    skin: '肤色',
    eyes: '眼睛',
    hairColour: '发色',
    colour: (n) => `颜色 ${String(n)}`,
    wearing: '正在穿戴',
    none: '不戴',
    locked: (name) => `${name}（未解锁）`,
    earned: '已获得',
    levels: { foundations: '入门', hsk1: 'HSK 1', cantonese: '粤语' },
    rules: {
      unit: (unit) => `完成单元“${unit}”`,
      levelAll: (level) => `完成全部${level}单元`,
      levelAny: (level) => `完成一个${level}单元`,
      test: (test) => `通过“${test}”`,
      tones: (count, percent) =>
        `在“声调”页面，最近 ${String(count)} 个声调答对 ${String(percent)}%`,
      writing: (count, score) => `在“书写”中有 ${String(count)} 个字得到 ${String(score)} 分以上`,
      streak: (days) => `连续学习 ${String(days)} 天`,
      talkScenario: (name) => `完成对话“${name}”`,
      talkCount: (count) => `在“对话”中完成 ${String(count)} 个对话`,
      reviews: (count) => `复习 ${String(count)} 张卡片`,
    },
    progress: (done, total) => `${String(done)} / ${String(total)}`,
    go: '去完成',
    newTitle: '伙伴有新装扮',
    newDetail: (names) => `你获得了：${names}。`,
    look: '去看看',
    dismiss: '好',
    turntable: '拖动可以转动伙伴。',
    show: '伙伴的显示方式',
    modes: { '3d': '3D', '2d': '平面', off: '不显示' },
    meTile: '你的伙伴',
    meTileDetail: (earned, total) => `已获得 ${String(earned)} / ${String(total)} 件`,
    saved: '已保存',
    back: '返回“我”',
  },
};

const zhHant: TalkMessages = {
  talk: {
    title: '和學習夥伴對話',
    lead: '開口練習簡短的情景對話。夥伴會回應你說的話，卡住時也會幫你。',
    disclosure: '學習夥伴的臉和聲音都是電腦生成的。你說的話只在這部裝置上識別，不會傳出去。',
    dress: '幫夥伴換裝',
    mandarin: '普通話',
    cantonese: '粵語',
    goesWith: (unit) => `配合：${unit}`,
    done: '完成',
    open: '對話',
    noVoice: '這部裝置還沒有中文語音，夥伴的話只顯示，不朗讀。可以在離線資料庫下載語音。',
    offline: '離線資料庫',
    needs3d: '3D 夥伴需要在離線資料庫下載 1.6 MB。下載之前用平面畫像。',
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
    buddy: '夥伴',
    helped: '有提示',
    matched: (percent) => `吻合 ${String(percent)}%`,
    finished: '對話完成！',
    xp: (xp) => `+${String(xp)} 經驗`,
    savedPhrases: (count) => `需要幫助的 ${String(count)} 句已放進「我的詞語」，方便溫習。`,
    next: '下一個對話',
    all: '全部對話',
    again: '再聊一次',
    notFound: '沒有這個對話。',
    honest: '夥伴根據語音識別聽到的內容來判斷，所以比較寬鬆。練聲調請到「聲調」頁面。',
    learnCard: '和夥伴對話',
    learnCardDetail: '開口練習真實的對話。',
    unitLink: '用對話練一練',
    buddyLabel: '你的學習夥伴',
  },
  buddy: {
    title: '你的學習夥伴',
    lead: '用學習贏來的衣服和配件打扮夥伴。不用花錢，也沒有隨機抽獎。',
    slots: {
      hair: '髮型',
      top: '上衣',
      hat: '帽子',
      glasses: '眼鏡',
      ears: '耳飾',
      neck: '頸巾',
      pin: '襟針',
      backdrop: '場景',
    },
    skin: '膚色',
    eyes: '眼睛',
    hairColour: '髮色',
    colour: (n) => `顏色 ${String(n)}`,
    wearing: '正在穿戴',
    none: '不戴',
    locked: (name) => `${name}（未解鎖）`,
    earned: '已獲得',
    levels: { foundations: '入門', hsk1: 'HSK 1', cantonese: '粵語' },
    rules: {
      unit: (unit) => `完成單元「${unit}」`,
      levelAll: (level) => `完成全部${level}單元`,
      levelAny: (level) => `完成一個${level}單元`,
      test: (test) => `通過「${test}」`,
      tones: (count, percent) =>
        `在「聲調」頁面，最近 ${String(count)} 個聲調答對 ${String(percent)}%`,
      writing: (count, score) => `在「書寫」中有 ${String(count)} 個字得到 ${String(score)} 分以上`,
      streak: (days) => `連續學習 ${String(days)} 天`,
      talkScenario: (name) => `完成對話「${name}」`,
      talkCount: (count) => `在「對話」中完成 ${String(count)} 個對話`,
      reviews: (count) => `溫習 ${String(count)} 張卡片`,
    },
    progress: (done, total) => `${String(done)} / ${String(total)}`,
    go: '去完成',
    newTitle: '夥伴有新裝扮',
    newDetail: (names) => `你獲得了：${names}。`,
    look: '去看看',
    dismiss: '好',
    turntable: '拖動可以轉動夥伴。',
    show: '夥伴的顯示方式',
    modes: { '3d': '3D', '2d': '平面', off: '不顯示' },
    meTile: '你的夥伴',
    meTileDetail: (earned, total) => `已獲得 ${String(earned)} / ${String(total)} 件`,
    saved: '已儲存',
    back: '返回「我」',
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
