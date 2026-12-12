import { useLocale } from '../../i18n/context';
import type { Locale } from '../../i18n/locale';

/** Text for the helper's chat panel and the exercises it shows. */
export interface AssistantMessages {
  open: string;
  title: string;
  close: string;
  placeholder: string;
  send: string;
  stop: string;
  clear: string;
  working: string;
  suggestions: string[];
  intro: string;
  answeredBy: (label: string, seconds: string) => string;
  fromTools: string;
  checked: string;
  notWords: (words: string) => string;
  guesses: (words: string) => string;
  reading: (text: string, said: string, expected: string) => string;
  numbers: (claims: string) => string;
  actions: {
    navigated: (path: string) => string;
    added: (words: string) => string;
    addedNone: string;
    note: (title: string) => string;
    practice: (title: string) => string;
    playground: (title: string) => string;
  };
  undo: string;
  undone: string;
  openNote: string;
  settings: string;
  attach: {
    /** The button: what this model can take. */
    button: (kinds: string) => string;
    kinds: { image: string; audio: string; both: string };
    remove: (name: string) => string;
    preparing: string;
    /** Asked when the learner sends a picture or clip with no words. */
    defaultQuestion: { image: string; audio: string };
    seconds: (seconds: string) => string;
    problems: { 'too-big': string; unreadable: string; unsupported: string };
    /** Under a reply about a picture or clip. */
    caution: string;
  };
  practice: {
    check: string;
    next: string;
    right: string;
    wrong: (answer: string) => string;
    score: (right: number, total: number) => string;
    again: string;
    addMissed: string;
    added: string;
    tones: string[];
    toneOf: (syllable: string) => string;
    reset: string;
    translation: (text: string) => string;
    matchHint: string;
    orderHint: string;
  };
  playground: {
    note: string;
    showCode: string;
    hideCode: string;
    stopped: string;
    runAgain: string;
  };
}

const en: AssistantMessages = {
  open: 'Ask the helper',
  title: 'Helper',
  close: 'Close',
  placeholder: 'Ask about Chinese or about this app…',
  send: 'Send',
  stop: 'Stop',
  clear: 'New chat',
  working: 'Working…',
  suggestions: [
    'What should I do next?',
    'Quiz me on my words',
    'How do I write 好?',
    'Explain 我想喝咖啡',
  ],
  intro:
    'I can explain words and sentences, quiz you, make exercises and notes, and take you to any part of the app.',
  answeredBy: (label, seconds) => `${label} · ${seconds} s`,
  fromTools: 'Made from the app’s own data',
  checked: 'Words and readings match the dictionary.',
  notWords: (words) => `Not words in the dictionary: ${words}.`,
  guesses: (words) =>
    `${words}: not a word in the dictionary. Any meaning given for it is the model’s guess.`,
  reading: (text, said, expected) => `${text} is read ${expected}, not ${said}.`,
  numbers: (claims) => `Not found in your data: ${claims}. Check before trusting it.`,
  actions: {
    navigated: (path) => `Opened ${path}`,
    added: (words) => `Added to review: ${words}`,
    addedNone: 'Nothing new to add',
    note: (title) => `Saved the note “${title}”`,
    practice: (title) => title,
    playground: (title) => title,
  },
  undo: 'Undo',
  undone: 'Undone',
  openNote: 'Open',
  settings: 'Helper settings',
  attach: {
    button: (kinds) => `Attach ${kinds}`,
    kinds: { image: 'a picture', audio: 'a sound clip', both: 'a picture or sound clip' },
    remove: (name) => `Remove ${name}`,
    preparing: 'Getting it ready…',
    defaultQuestion: {
      image: 'What does the Chinese in this picture say?',
      audio: 'What is said in this clip?',
    },
    seconds: (seconds) => `${seconds} s`,
    problems: {
      'too-big': 'That file is too big. Try one under 40 MB.',
      unreadable: 'This browser could not open that file.',
      unsupported: 'This model cannot take that kind of file.',
    },
    caution:
      'The model read the picture or clip itself and can get characters wrong. Readings and meanings come from the dictionary.',
  },
  practice: {
    check: 'Check',
    next: 'Next',
    right: 'Right!',
    wrong: (answer) => `Not quite: ${answer}`,
    score: (right, total) => `${String(right)} of ${String(total)} right`,
    again: 'Try again',
    addMissed: 'Add the ones I missed to review',
    added: 'Added to review',
    tones: ['1st', '2nd', '3rd', '4th', 'neutral'],
    toneOf: (syllable) => `Tone of ${syllable}`,
    reset: 'Start over',
    translation: (text) => `The model’s translation: ${text}`,
    matchHint: 'Tap a word, then its meaning.',
    orderHint: 'Tap the words in order.',
  },
  playground: {
    note: 'Written by the model. It runs sealed off from the app: it cannot see your data, your key or this page.',
    showCode: 'Show the code',
    hideCode: 'Hide the code',
    stopped: 'This page tried to open another website, so it was stopped. Nothing was sent.',
    runAgain: 'Run it again',
  },
};

const zhHans: AssistantMessages = {
  open: '问助手',
  title: '助手',
  close: '关闭',
  placeholder: '问中文或这个应用的问题…',
  send: '发送',
  stop: '停止',
  clear: '新对话',
  working: '正在处理…',
  suggestions: ['我下一步该做什么？', '用我的词考考我', '“好”怎么写？', '讲解：我想喝咖啡'],
  intro: '我可以讲解词语和句子、给你出题、做练习和笔记，还能带你去应用的任何地方。',
  answeredBy: (label, seconds) => `${label} · ${seconds} 秒`,
  fromTools: '根据应用自己的数据生成',
  checked: '词语和读音与词典一致。',
  notWords: (words) => `词典里没有这些词：${words}。`,
  guesses: (words) => `${words}：词典里没有这个词。给出的意思只是模型的猜测。`,
  reading: (text, said, expected) => `${text} 读作 ${expected}，不是 ${said}。`,
  numbers: (claims) => `在你的数据中找不到：${claims}。请先核实。`,
  actions: {
    navigated: (path) => `已打开 ${path}`,
    added: (words) => `已加入复习：${words}`,
    addedNone: '没有新词可加',
    note: (title) => `已保存笔记“${title}”`,
    practice: (title) => title,
    playground: (title) => title,
  },
  undo: '撤销',
  undone: '已撤销',
  openNote: '打开',
  settings: '助手设置',
  attach: {
    button: (kinds) => `附上${kinds}`,
    kinds: { image: '图片', audio: '录音', both: '图片或录音' },
    remove: (name) => `移除 ${name}`,
    preparing: '正在准备…',
    defaultQuestion: {
      image: '这张图片里的中文是什么意思？',
      audio: '这段录音说了什么？',
    },
    seconds: (seconds) => `${seconds} 秒`,
    problems: {
      'too-big': '文件太大了。请选 40 MB 以下的文件。',
      unreadable: '这个浏览器打不开这个文件。',
      unsupported: '这个模型不能读这种文件。',
    },
    caution: '图片或录音是模型自己读的，可能会读错字。读音和意思来自词典。',
  },
  practice: {
    check: '检查',
    next: '下一个',
    right: '答对了！',
    wrong: (answer) => `不太对：${answer}`,
    score: (right, total) => `答对 ${String(right)} / ${String(total)}`,
    again: '再试一次',
    addMissed: '把答错的词加入复习',
    added: '已加入复习',
    tones: ['一声', '二声', '三声', '四声', '轻声'],
    toneOf: (syllable) => `${syllable} 的声调`,
    reset: '重新开始',
    translation: (text) => `模型的翻译：${text}`,
    matchHint: '先点一个词，再点它的意思。',
    orderHint: '按顺序点词。',
  },
  playground: {
    note: '由模型编写。它与应用隔离运行：看不到你的数据、密钥或此页面。',
    showCode: '显示代码',
    hideCode: '隐藏代码',
    stopped: '这个页面想打开别的网站，已被阻止。没有发送任何内容。',
    runAgain: '重新运行',
  },
};

const zhHant: AssistantMessages = {
  open: '問助手',
  title: '助手',
  close: '關閉',
  placeholder: '問中文或這個應用程式的問題…',
  send: '發送',
  stop: '停止',
  clear: '新對話',
  working: '正在處理…',
  suggestions: ['我下一步該做甚麼？', '用我的詞考考我', '「好」怎麼寫？', '講解：我想喝咖啡'],
  intro: '我可以講解詞語和句子、給你出題、做練習和筆記，還能帶你去應用程式的任何地方。',
  answeredBy: (label, seconds) => `${label} · ${seconds} 秒`,
  fromTools: '根據應用程式自己的資料生成',
  checked: '詞語和讀音與詞典一致。',
  notWords: (words) => `詞典裡沒有這些詞：${words}。`,
  guesses: (words) => `${words}：詞典裡沒有這個詞。給出的意思只是模型的猜測。`,
  reading: (text, said, expected) => `${text} 讀作 ${expected}，不是 ${said}。`,
  numbers: (claims) => `在你的資料中找不到：${claims}。請先核實。`,
  actions: {
    navigated: (path) => `已打開 ${path}`,
    added: (words) => `已加入複習：${words}`,
    addedNone: '沒有新詞可加',
    note: (title) => `已儲存筆記「${title}」`,
    practice: (title) => title,
    playground: (title) => title,
  },
  undo: '撤銷',
  undone: '已撤銷',
  openNote: '打開',
  settings: '助手設定',
  attach: {
    button: (kinds) => `附上${kinds}`,
    kinds: { image: '圖片', audio: '錄音', both: '圖片或錄音' },
    remove: (name) => `移除 ${name}`,
    preparing: '正在準備…',
    defaultQuestion: {
      image: '這張圖片裡的中文是什麼意思？',
      audio: '這段錄音說了什麼？',
    },
    seconds: (seconds) => `${seconds} 秒`,
    problems: {
      'too-big': '檔案太大了。請選 40 MB 以下的檔案。',
      unreadable: '這個瀏覽器打不開這個檔案。',
      unsupported: '這個模型不能讀這種檔案。',
    },
    caution: '圖片或錄音是模型自己讀的，可能會讀錯字。讀音和意思來自詞典。',
  },
  practice: {
    check: '檢查',
    next: '下一個',
    right: '答對了！',
    wrong: (answer) => `不太對：${answer}`,
    score: (right, total) => `答對 ${String(right)} / ${String(total)}`,
    again: '再試一次',
    addMissed: '把答錯的詞加入複習',
    added: '已加入複習',
    tones: ['一聲', '二聲', '三聲', '四聲', '輕聲'],
    toneOf: (syllable) => `${syllable} 的聲調`,
    reset: '重新開始',
    translation: (text) => `模型的翻譯：${text}`,
    matchHint: '先點一個詞，再點它的意思。',
    orderHint: '按順序點詞。',
  },
  playground: {
    note: '由模型編寫。它與應用程式隔離運行：看不到你的資料、金鑰或此頁面。',
    showCode: '顯示程式碼',
    hideCode: '隱藏程式碼',
    stopped: '這個頁面想打開別的網站，已被阻止。沒有傳送任何內容。',
    runAgain: '重新執行',
  },
};

export const ASSISTANT_MESSAGES: Record<Locale, AssistantMessages> = {
  en,
  'zh-Hans': zhHans,
  'zh-Hant': zhHant,
};

export function useAssistantMessages(): AssistantMessages {
  return ASSISTANT_MESSAGES[useLocale()];
}
