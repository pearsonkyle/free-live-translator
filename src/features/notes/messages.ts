import type { Role } from '../../ai/diagram';
import { useLocale } from '../../i18n/context';
import type { Locale } from '../../i18n/locale';

/** Text for the notes page and the diagrams in it. */
export interface NotesMessages {
  title: string;
  lead: string;
  empty: string;
  emptyAction: string;
  back: string;
  delete: string;
  confirmDelete: (title: string) => string;
  exportOne: string;
  exportAll: string;
  from: Record<'assistant' | 'mcp' | 'me', string>;
  roles: Record<Role, string>;
  breakdownOf: (word: string) => string;
  tonesOf: (text: string) => string;
  builtFrom: string;
  tone: (tone: number) => string;
  charPage: string;
}

const en: NotesMessages = {
  title: 'Notes',
  lead: 'What the helper explained, kept to read again. They stay on this device and go into your backups.',
  empty: 'No notes yet. Ask the helper to explain something and keep it as a note.',
  emptyAction: 'Settings → AI',
  back: 'All notes',
  delete: 'Delete',
  confirmDelete: (title) => `Delete the note “${title}”?`,
  exportOne: 'Save as Markdown',
  exportAll: 'Save all as Markdown',
  from: { assistant: 'From the helper', mcp: 'From an MCP client', me: 'Yours' },
  roles: {
    subject: 'subject',
    time: 'time',
    place: 'place',
    verb: 'verb',
    object: 'object',
    complement: 'complement',
    particle: 'particle',
    other: 'other',
  },
  breakdownOf: (word) => `The characters of ${word}`,
  tonesOf: (text) => `The tones of ${text}`,
  builtFrom: 'Built from',
  tone: (tone) => (tone === 5 ? 'neutral tone' : `tone ${String(tone)}`),
  charPage: 'Open',
};

const zhHans: NotesMessages = {
  title: '笔记',
  lead: '助手讲解过的内容，留着以后再看。笔记只保存在这台设备上，并包含在你的备份中。',
  empty: '还没有笔记。让助手讲解一些内容，再把它保存为笔记。',
  emptyAction: '设置 → AI',
  back: '全部笔记',
  delete: '删除',
  confirmDelete: (title) => `删除笔记“${title}”？`,
  exportOne: '保存为 Markdown',
  exportAll: '全部保存为 Markdown',
  from: { assistant: '来自助手', mcp: '来自 MCP 客户端', me: '你写的' },
  roles: {
    subject: '主语',
    time: '时间',
    place: '地点',
    verb: '动词',
    object: '宾语',
    complement: '补语',
    particle: '助词',
    other: '其他',
  },
  breakdownOf: (word) => `“${word}”的每个字`,
  tonesOf: (text) => `“${text}”的声调`,
  builtFrom: '组成部分',
  tone: (tone) => (tone === 5 ? '轻声' : `第${String(tone)}声`),
  charPage: '打开',
};

const zhHant: NotesMessages = {
  ...zhHans,
  title: '筆記',
  lead: '助手講解過的內容，留著以後再看。筆記只儲存在這部裝置上，並包含在你的備份中。',
  empty: '還沒有筆記。讓助手講解一些內容，再把它儲存為筆記。',
  emptyAction: '設定 → AI',
  back: '全部筆記',
  delete: '刪除',
  confirmDelete: (title) => `刪除筆記「${title}」？`,
  exportOne: '儲存為 Markdown',
  exportAll: '全部儲存為 Markdown',
  from: { assistant: '來自助手', mcp: '來自 MCP 用戶端', me: '你寫的' },
  roles: {
    subject: '主語',
    time: '時間',
    place: '地點',
    verb: '動詞',
    object: '賓語',
    complement: '補語',
    particle: '助詞',
    other: '其他',
  },
  breakdownOf: (word) => `「${word}」的每個字`,
  tonesOf: (text) => `「${text}」的聲調`,
  builtFrom: '組成部分',
  tone: (tone) => (tone === 5 ? '輕聲' : `第${String(tone)}聲`),
};

const MESSAGES: Record<Locale, NotesMessages> = { en, 'zh-Hans': zhHans, 'zh-Hant': zhHant };

export function useNotesMessages(): NotesMessages {
  return MESSAGES[useLocale()];
}
