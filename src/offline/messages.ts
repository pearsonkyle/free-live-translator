import { useLocale } from '../i18n/context';
import type { Locale } from '../i18n/locale';
import type { SyncItemId } from './plan';
import type { ItemState } from './syncState';

/** Text for saving everything for offline use: the shell chip and Me → Offline. */
export interface SyncMessages {
  title: string;
  auto: string;
  autoDetail: string;
  saveNow: string;
  ready: string;
  readyDetail: string;
  /** Ready, in a build that leaves some items out (a local build without the models). */
  readyPartial: string;
  saving: (share: string) => string;
  progress: (done: string, total: string) => string;
  checking: string;
  idle: (need: string) => string;
  paused: string;
  pause: string;
  resume: string;
  retry: string;
  waitingOffline: string;
  askMobile: (need: string) => string;
  askSaveData: (need: string) => string;
  useMobile: string;
  askStorage: (need: string, free: string) => string;
  tryAnyway: string;
  failed: string;
  items: Record<SyncItemId, string>;
  itemDetails: Record<SyncItemId, string>;
  states: Record<ItemState, string>;
  never: string;
  /** The shell's quiet line while saving, and its question when it waits for an answer. */
  chip: (share: string) => string;
  chipAsk: string;
  notNow: string;
  /** Under the list of saved items, while automatic saving is on. */
  removeNote: string;
}

const en: SyncMessages = {
  title: 'Airplane mode',
  auto: 'Save everything for offline automatically',
  autoDetail:
    'After a visit, the full dictionary, speech recognition, voices and translation are saved in the background, one at a time. It stops on mobile data and asks first when space is short.',
  saveNow: 'Save everything now',
  ready: 'Ready for airplane mode',
  readyDetail:
    'Lessons, review, writing, speaking, Talk, clips and the translator work with no connection.',
  readyPartial:
    'Everything this version offers is saved. Items marked "Not in this version" need a connection.',
  saving: (share) => `Saving for offline · ${share}`,
  progress: (done, total) => `${done} of ${total}`,
  checking: 'Checking what is saved…',
  idle: (need) => `${need} still to save for airplane mode.`,
  paused: 'Paused. What is saved stays saved.',
  pause: 'Pause',
  resume: 'Resume',
  retry: 'Try again',
  waitingOffline: 'Waiting for a connection. It carries on by itself.',
  askMobile: (need) => `This looks like mobile data. Saving the rest needs ${need}.`,
  askSaveData: (need) => `Data saver is on. Saving the rest needs ${need}.`,
  useMobile: 'Use mobile data',
  askStorage: (need, free) => `Saving the rest needs ${need}, and about ${free} is free.`,
  tryAnyway: 'Try anyway',
  failed: 'Some things could not be saved. Everything else is ready.',
  items: {
    packs: 'Word sounds, full dictionary, stroke order and look-alikes',
    speech: 'Speech recognition',
    'voice-zh': 'Mandarin voice',
    translation: 'Translation',
    'voice-en': 'English voice',
    'voice-yue': 'Cantonese voice',
  },
  itemDetails: {
    packs: 'Clear recordings of the HSK words, and every word and character',
    speech: 'Hears what you say in Talk, Shadowing and the translator',
    'voice-zh': 'Reads lessons, stories and conversations aloud',
    translation: 'Chinese to English and back',
    'voice-en': 'Reads English translations aloud',
    'voice-yue': 'Reads Cantonese aloud',
  },
  states: {
    checking: 'Checking',
    waiting: 'Waiting',
    saving: 'Saving',
    ready: 'Saved',
    failed: 'Not saved',
    unavailable: 'Not in this version',
  },
  never:
    'Never downloaded by itself: a language model for the assistant, and online videos, which always need a connection.',
  chip: (share) => `Saving for offline ${share}`,
  chipAsk: 'Save for offline?',
  notNow: 'Not now',
  removeNote:
    'While automatic saving is on, anything you remove is saved again on your next visit.',
};

const zhHans: SyncMessages = {
  title: '飞行模式',
  auto: '自动保存全部内容以便离线使用',
  autoDetail:
    '访问之后，完整词典、语音识别、朗读声音和翻译会在后台逐项保存。使用移动数据时会暂停，空间不足时会先问你。',
  saveNow: '现在全部保存',
  ready: '可以在飞行模式下使用',
  readyDetail: '课程、复习、书写、口语、对话、短片和翻译都不需要网络。',
  readyPartial: '此版本提供的内容都已保存。标着“此版本没有”的功能需要网络。',
  saving: (share) => `正在保存离线内容 · ${share}`,
  progress: (done, total) => `${done} / ${total}`,
  checking: '正在检查已保存的内容…',
  idle: (need) => `还有 ${need} 需要保存，才能在飞行模式下使用。`,
  paused: '已暂停。已保存的内容会保留。',
  pause: '暂停',
  resume: '继续',
  retry: '重试',
  waitingOffline: '正在等待网络连接，连上后会自动继续。',
  askMobile: (need) => `你好像在用移动数据。保存剩下的内容需要 ${need}。`,
  askSaveData: (need) => `省流量模式已开启。保存剩下的内容需要 ${need}。`,
  useMobile: '使用移动数据',
  askStorage: (need, free) => `保存剩下的内容需要 ${need}，可用空间约 ${free}。`,
  tryAnyway: '仍然尝试',
  failed: '有些内容没能保存，其他内容都已就绪。',
  items: {
    packs: '词语录音、完整词典、笔顺和形近字',
    speech: '语音识别',
    'voice-zh': '普通话朗读',
    translation: '翻译',
    'voice-en': '英语朗读',
    'voice-yue': '粤语朗读',
  },
  itemDetails: {
    packs: 'HSK 词语的清楚录音，还有所有的词和字',
    speech: '在对话、跟读和翻译中听你说话',
    'voice-zh': '朗读课程、故事和对话',
    translation: '中文和英文互译',
    'voice-en': '用英语朗读译文',
    'voice-yue': '用粤语朗读',
  },
  states: {
    checking: '检查中',
    waiting: '等待中',
    saving: '保存中',
    ready: '已保存',
    failed: '未保存',
    unavailable: '此版本没有',
  },
  never: '不会自动下载：助手用的语言模型，以及在线视频（在线视频总是需要网络）。',
  chip: (share) => `正在保存离线内容 ${share}`,
  chipAsk: '保存离线内容？',
  notNow: '以后再说',
  removeNote: '自动保存开启时，删除的内容会在你下次访问时重新保存。',
};

const zhHant: SyncMessages = {
  title: '飛行模式',
  auto: '自動儲存全部內容以便離線使用',
  autoDetail:
    '造訪之後，完整詞典、語音辨識、朗讀聲音和翻譯會在背景逐項儲存。使用流動數據時會暫停，空間不足時會先問你。',
  saveNow: '現在全部儲存',
  ready: '可以在飛行模式下使用',
  readyDetail: '課程、溫習、書寫、口語、對話、短片和翻譯都不需要網絡。',
  readyPartial: '此版本提供的內容都已儲存。標著「此版本沒有」的功能需要網絡。',
  saving: (share) => `正在儲存離線內容 · ${share}`,
  progress: (done, total) => `${done} / ${total}`,
  checking: '正在檢查已儲存的內容…',
  idle: (need) => `還有 ${need} 需要儲存，才能在飛行模式下使用。`,
  paused: '已暫停。已儲存的內容會保留。',
  pause: '暫停',
  resume: '繼續',
  retry: '重試',
  waitingOffline: '正在等待網絡連線，連上後會自動繼續。',
  askMobile: (need) => `你好像在用流動數據。儲存餘下的內容需要 ${need}。`,
  askSaveData: (need) => `省數據模式已開啟。儲存餘下的內容需要 ${need}。`,
  useMobile: '使用流動數據',
  askStorage: (need, free) => `儲存餘下的內容需要 ${need}，可用空間約 ${free}。`,
  tryAnyway: '仍然嘗試',
  failed: '有些內容未能儲存，其他內容都已就緒。',
  items: {
    packs: '詞語錄音、完整詞典、筆順和形近字',
    speech: '語音辨識',
    'voice-zh': '普通話朗讀',
    translation: '翻譯',
    'voice-en': '英語朗讀',
    'voice-yue': '粵語朗讀',
  },
  itemDetails: {
    packs: 'HSK 詞語的清楚錄音，還有所有的詞和字',
    speech: '在對話、跟讀和翻譯中聽你說話',
    'voice-zh': '朗讀課程、故事和對話',
    translation: '中文和英文互譯',
    'voice-en': '用英語朗讀譯文',
    'voice-yue': '用粵語朗讀',
  },
  states: {
    checking: '檢查中',
    waiting: '等待中',
    saving: '儲存中',
    ready: '已儲存',
    failed: '未儲存',
    unavailable: '此版本沒有',
  },
  never: '不會自動下載：助手用的語言模型，以及網上影片（網上影片總是需要網絡）。',
  chip: (share) => `正在儲存離線內容 ${share}`,
  chipAsk: '儲存離線內容？',
  notNow: '稍後再說',
  removeNote: '自動儲存開啟時，刪除的內容會在你下次造訪時重新儲存。',
};

export const SYNC_MESSAGES: Record<Locale, SyncMessages> = {
  en,
  'zh-Hans': zhHans,
  'zh-Hant': zhHant,
};

export function useSyncMessages(): SyncMessages {
  return SYNC_MESSAGES[useLocale()];
}
