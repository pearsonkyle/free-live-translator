import { use } from 'react';
import { LocaleContext } from '../../i18n/context';
import type { Locale } from '../../i18n/locale';

/** Text for the word sheet, the character overlay, the dictionary and the Reader. */
export interface WordsMessages {
  word: string;
  close: string;
  save: string;
  saved: string;
  review: string;
  inReview: string;
  recording: string;
  listen: string;
  listenCantonese: string;
  stopListening: string;
  /** The word sheet's sound-by-sound breakdown. */
  sounds: {
    title: string;
    playSlowly: string;
    playSyllable: (syllable: string) => string;
    /** Why a syllable is said with another tone here. */
    change: (char: string, written: string, said: string, rule: 'third' | 'bu' | 'yi') => string;
  };
  noVoice: string;
  meanings: string;
  readings: string;
  characters: string;
  wordsInLine: string;
  fullEntry: string;
  charPage: string;
  notInDictionary: string;
  hsk: (level: number) => string;
  moreReadings: string;
  loading: string;
  missing: string;
  loadFailed: string;
  enlarge: (char: string) => string;
  strokeOrder: string;
  play: string;
  noStrokes: string;
  offlineLibrary: string;
  dictionary: {
    title: string;
    lead: string;
    search: string;
    placeholder: string;
    noResults: (query: string) => string;
    results: (count: number) => string;
    hint: string;
    fullPackHint: string;
    examples: string;
    tryThese: string;
  };
  char: {
    title: string;
    builtFrom: string;
    radical: string;
    origin: string;
    origins: { pictographic: string; ideographic: string; pictophonetic: string };
    meaningPart: string;
    soundPart: string;
    containing: string;
    commonWords: string;
    noParts: string;
    unknown: (char: string) => string;
    writeAt: (level: number) => string;
    /** Each way to say the character, with its meanings. */
    readings: string;
    mandarin: string;
    cantonese: string;
    /** A reading button: "Play zhòng" or "Play zhòng, as in 看中". */
    playReading: (reading: string, word: string | null) => string;
    asIn: string;
    /** Watch the stroke order, or practise writing, in the same square. */
    practise: string;
    watch: string;
  };
  reader: {
    title: string;
    lead: string;
    textLabel: string;
    placeholder: string;
    paste: string;
    openFile: string;
    clear: string;
    edit: string;
    read: string;
    readAloud: string;
    stop: string;
    previous: string;
    next: string;
    speed: string;
    sentence: (at: number, total: number) => string;
    suggested: string;
    suggestedDetail: string;
    noSuggestions: string;
    stats: (words: number, unknown: number) => string;
    tapHint: string;
    pasteDenied: string;
    fileUnreadable: string;
    times: (count: number) => string;
  };
  status: { learning: string; known: string };
}

const EN: WordsMessages = {
  word: 'Word',
  close: 'Close',
  save: 'Save word',
  saved: 'Saved',
  review: 'Add to review',
  inReview: 'In review',
  recording: 'Recording',
  listen: 'Listen',
  listenCantonese: 'Listen in Cantonese',
  stopListening: 'Stop',
  sounds: {
    title: 'Sound by sound',
    playSlowly: 'Play slowly',
    playSyllable: (syllable) => `Play ${syllable}`,
    change: (char, written, said, rule) =>
      rule === 'third'
        ? `${char} ${written} is said ${said} here: a third tone before another third tone rises.`
        : rule === 'bu'
          ? `${char} ${written} is said ${said} before a fourth tone.`
          : `${char} ${written} is said ${said} here: yí before a fourth tone, yì before the others.`,
  },
  noVoice:
    'No Chinese voice on this device yet. Download one in the translator settings to hear words read aloud.',
  meanings: 'Meanings',
  readings: 'Readings',
  characters: 'Characters',
  wordsInLine: 'Words in this line',
  fullEntry: 'Full entry',
  charPage: 'Character page',
  notInDictionary: 'Not in the dictionary.',
  hsk: (level) => (level >= 7 ? 'HSK 7–9' : `HSK ${String(level)}`),
  moreReadings: 'Other readings',
  loading: 'Loading…',
  missing: 'The dictionary is not part of this build of the app.',
  loadFailed: 'The dictionary could not be loaded.',
  enlarge: (char) => `${char}, enlarged`,
  strokeOrder: 'Stroke order',
  play: 'Play strokes',
  noStrokes:
    'Stroke order for this character is in the Stroke order download, in the Offline library.',
  offlineLibrary: 'Offline library',
  dictionary: {
    title: 'Dictionary',
    lead: 'Look up words by characters, pinyin (with or without tones) or English.',
    search: 'Search the dictionary',
    placeholder: '工作, gongzuo, gong1zuo4 or work',
    noResults: (query) => `No words match “${query}”.`,
    results: (count) => (count === 1 ? '1 word' : `${String(count)} words`),
    hint: 'Tap a word to see its meanings, hear it and save it for review.',
    fullPackHint:
      'This is the everyday dictionary. The full dictionary (73,000 more words) is in the Offline library.',
    examples: 'Words with it',
    tryThese: 'Try',
  },
  char: {
    title: 'Character',
    builtFrom: 'Built from',
    radical: 'Radical',
    origin: 'Origin',
    origins: {
      pictographic: 'A picture of a thing',
      ideographic: 'An idea drawn from its parts',
      pictophonetic: 'A meaning part and a sound part',
    },
    meaningPart: 'Meaning part',
    soundPart: 'Sound part',
    containing: 'Characters that contain it',
    commonWords: 'Common words',
    noParts: 'A basic shape: it is not built from smaller parts.',
    unknown: (char) => `No details for “${char}” yet.`,
    writeAt: (level) => `Written by hand from HSK ${String(level)}`,
    readings: 'Readings',
    mandarin: 'Mandarin',
    cantonese: 'Cantonese',
    playReading: (reading, word) =>
      word === null ? `Play ${reading}` : `Play ${reading}, said in ${word}`,
    asIn: 'Said in',
    practise: 'Watch or practise',
    watch: 'Watch',
  },
  reader: {
    title: 'Reader',
    lead: 'Paste any Chinese text, or open a .txt or subtitle file. Tap a word to look it up.',
    textLabel: 'Chinese text',
    placeholder: '把中文粘贴到这里…',
    paste: 'Paste',
    openFile: 'Open file',
    clear: 'Clear',
    edit: 'Edit text',
    read: 'Read',
    readAloud: 'Read aloud',
    stop: 'Stop',
    previous: 'Previous sentence',
    next: 'Next sentence',
    speed: 'Speed',
    sentence: (at, total) => `Sentence ${String(at)} of ${String(total)}`,
    suggested: 'Words to learn here',
    suggestedDetail: 'Words in this text you have not saved, most useful first.',
    noSuggestions: 'You have saved every word in this text.',
    stats: (words, unknown) =>
      `${String(words)} different words · ${String(unknown)} not saved yet`,
    tapHint: 'Tap a word for its meaning. Long-press a character to enlarge it.',
    pasteDenied: 'The browser did not allow pasting. Paste into the box instead.',
    fileUnreadable: 'That file could not be read as text.',
    times: (count) => `×${String(count)}`,
  },
  status: { learning: 'Saved', known: 'Known' },
};

const ZH_HANS: WordsMessages = {
  word: '词语',
  close: '关闭',
  save: '收藏',
  saved: '已收藏',
  review: '加入复习',
  inReview: '复习中',
  recording: '录音',
  listen: '听',
  listenCantonese: '听粤语',
  stopListening: '停止',
  sounds: {
    title: '一个音一个音听',
    playSlowly: '慢慢听',
    playSyllable: (syllable) => `听 ${syllable}`,
    change: (char, written, said, rule) =>
      rule === 'third'
        ? `${char} ${written} 在这里读 ${said}：两个第三声连在一起，前一个变成第二声。`
        : rule === 'bu'
          ? `${char} ${written} 在第四声前读 ${said}。`
          : `${char} ${written} 在这里读 ${said}：在第四声前读 yí，在其他声调前读 yì。`,
  },
  noVoice: '这台设备上还没有中文语音。在翻译设置里下载一个，就能听到读音。',
  meanings: '释义',
  readings: '读音',
  characters: '汉字',
  wordsInLine: '这句里的词',
  fullEntry: '完整词条',
  charPage: '汉字详情',
  notInDictionary: '词典里没有这个词。',
  hsk: (level) => (level >= 7 ? 'HSK 7–9' : `HSK ${String(level)}`),
  moreReadings: '其他读音',
  loading: '正在加载…',
  missing: '这个版本没有包含词典。',
  loadFailed: '词典加载失败。',
  enlarge: (char) => `放大的「${char}」`,
  strokeOrder: '笔顺',
  play: '播放笔顺',
  noStrokes: '这个字的笔顺在「笔顺」下载包里，可以在离线资料库下载。',
  offlineLibrary: '离线资料库',
  dictionary: {
    title: '词典',
    lead: '用汉字、拼音（带不带声调都行）或英文查词。',
    search: '搜索词典',
    placeholder: '工作、gongzuo、gong1zuo4 或 work',
    noResults: (query) => `没有找到「${query}」。`,
    results: (count) => `${String(count)} 个词`,
    hint: '点一个词，看释义、听读音，收藏起来复习。',
    fullPackHint: '这是常用词典。完整词典（另外 73,000 个词）在离线资料库里。',
    examples: '含这个字的词',
    tryThese: '试试',
  },
  char: {
    title: '汉字',
    builtFrom: '由这些部件组成',
    radical: '部首',
    origin: '字源',
    origins: {
      pictographic: '象形：画出事物的样子',
      ideographic: '会意：由部件合成意思',
      pictophonetic: '形声：一部分表意，一部分表音',
    },
    meaningPart: '表意部件',
    soundPart: '表音部件',
    containing: '包含它的字',
    commonWords: '常用词',
    noParts: '基本字形，不能再拆分。',
    unknown: (char) => `还没有「${char}」的资料。`,
    writeAt: (level) => `HSK ${String(level)} 起要求手写`,
    readings: '读音',
    mandarin: '普通话',
    cantonese: '粤语',
    playReading: (reading, word) =>
      word === null ? `播放 ${reading}` : `播放 ${reading}（${word}）`,
    asIn: '例词',
    practise: '看笔顺或练习',
    watch: '看笔顺',
  },
  reader: {
    title: '阅读器',
    lead: '粘贴任何中文，或打开 .txt 或字幕文件。点一个词就能查。',
    textLabel: '中文文本',
    placeholder: '把中文粘贴到这里…',
    paste: '粘贴',
    openFile: '打开文件',
    clear: '清空',
    edit: '编辑文本',
    read: '阅读',
    readAloud: '朗读',
    stop: '停止',
    previous: '上一句',
    next: '下一句',
    speed: '语速',
    sentence: (at, total) => `第 ${String(at)} 句，共 ${String(total)} 句`,
    suggested: '值得学的词',
    suggestedDetail: '这段文字里你还没收藏的词，最有用的排在前面。',
    noSuggestions: '这段文字里的词你都收藏了。',
    stats: (words, unknown) => `${String(words)} 个不同的词 · ${String(unknown)} 个还没收藏`,
    tapHint: '点词看释义，长按一个字可以放大。',
    pasteDenied: '浏览器不允许粘贴，请直接粘贴到文本框里。',
    fileUnreadable: '这个文件无法作为文本读取。',
    times: (count) => `×${String(count)}`,
  },
  status: { learning: '已收藏', known: '已掌握' },
};

const ZH_HANT: WordsMessages = {
  word: '詞語',
  close: '關閉',
  save: '收藏',
  saved: '已收藏',
  review: '加入溫習',
  inReview: '溫習中',
  recording: '錄音',
  listen: '聽',
  listenCantonese: '聽粵語',
  stopListening: '停止',
  sounds: {
    title: '一個音一個音聽',
    playSlowly: '慢慢聽',
    playSyllable: (syllable) => `聽 ${syllable}`,
    change: (char, written, said, rule) =>
      rule === 'third'
        ? `${char} ${written} 在這裡讀 ${said}：兩個第三聲連在一起，前一個變成第二聲。`
        : rule === 'bu'
          ? `${char} ${written} 在第四聲前讀 ${said}。`
          : `${char} ${written} 在這裡讀 ${said}：在第四聲前讀 yí，在其他聲調前讀 yì。`,
  },
  noVoice: '這部裝置上還沒有中文語音。在翻譯設定裡下載一個，就能聽到讀音。',
  meanings: '釋義',
  readings: '讀音',
  characters: '漢字',
  wordsInLine: '這句裡的詞',
  fullEntry: '完整詞條',
  charPage: '漢字詳情',
  notInDictionary: '詞典裡沒有這個詞。',
  hsk: (level) => (level >= 7 ? 'HSK 7–9' : `HSK ${String(level)}`),
  moreReadings: '其他讀音',
  loading: '正在載入…',
  missing: '這個版本沒有包含詞典。',
  loadFailed: '詞典載入失敗。',
  enlarge: (char) => `放大的「${char}」`,
  strokeOrder: '筆順',
  play: '播放筆順',
  noStrokes: '這個字的筆順在「筆順」下載包裡，可以在離線資料庫下載。',
  offlineLibrary: '離線資料庫',
  dictionary: {
    title: '詞典',
    lead: '用漢字、拼音（帶不帶聲調都可以）或英文查詞。',
    search: '搜尋詞典',
    placeholder: '工作、gongzuo、gong1zuo4 或 work',
    noResults: (query) => `找不到「${query}」。`,
    results: (count) => `${String(count)} 個詞`,
    hint: '按一個詞，看釋義、聽讀音，收藏起來溫習。',
    fullPackHint: '這是常用詞典。完整詞典（另外 73,000 個詞）在離線資料庫裡。',
    examples: '含這個字的詞',
    tryThese: '試試',
  },
  char: {
    title: '漢字',
    builtFrom: '由這些部件組成',
    radical: '部首',
    origin: '字源',
    origins: {
      pictographic: '象形：畫出事物的樣子',
      ideographic: '會意：由部件合成意思',
      pictophonetic: '形聲：一部分表意，一部分表音',
    },
    meaningPart: '表意部件',
    soundPart: '表音部件',
    containing: '包含它的字',
    commonWords: '常用詞',
    noParts: '基本字形，不能再拆分。',
    unknown: (char) => `還沒有「${char}」的資料。`,
    writeAt: (level) => `HSK ${String(level)} 起要求手寫`,
    readings: '讀音',
    mandarin: '普通話',
    cantonese: '粵語',
    playReading: (reading, word) =>
      word === null ? `播放 ${reading}` : `播放 ${reading}（${word}）`,
    asIn: '例詞',
    practise: '看筆順或練習',
    watch: '看筆順',
  },
  reader: {
    title: '閱讀器',
    lead: '貼上任何中文，或打開 .txt 或字幕檔案。按一個詞就能查。',
    textLabel: '中文文本',
    placeholder: '把中文貼到這裡…',
    paste: '貼上',
    openFile: '打開檔案',
    clear: '清空',
    edit: '編輯文本',
    read: '閱讀',
    readAloud: '朗讀',
    stop: '停止',
    previous: '上一句',
    next: '下一句',
    speed: '語速',
    sentence: (at, total) => `第 ${String(at)} 句，共 ${String(total)} 句`,
    suggested: '值得學的詞',
    suggestedDetail: '這段文字裡你還沒收藏的詞，最有用的排在前面。',
    noSuggestions: '這段文字裡的詞你都收藏了。',
    stats: (words, unknown) => `${String(words)} 個不同的詞 · ${String(unknown)} 個還沒收藏`,
    tapHint: '按詞看釋義，長按一個字可以放大。',
    pasteDenied: '瀏覽器不允許貼上，請直接貼到文本框裡。',
    fileUnreadable: '這個檔案無法作為文本讀取。',
    times: (count) => `×${String(count)}`,
  },
  status: { learning: '已收藏', known: '已掌握' },
};

export const WORDS_MESSAGES: Record<Locale, WordsMessages> = {
  en: EN,
  'zh-Hans': ZH_HANS,
  'zh-Hant': ZH_HANT,
};

export function useWordsMessages(): WordsMessages {
  return WORDS_MESSAGES[use(LocaleContext)];
}
