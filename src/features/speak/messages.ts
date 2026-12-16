import { useLocale } from '../../i18n/context';
import type { Locale } from '../../i18n/locale';
import type { Difference } from '../../engines/align/align';

/** Text for the tone trainer and shadowing. */
export interface SpeakMessages {
  tones: {
    title: string;
    lead: string;
    sets: string;
    language: string;
    mandarin: string;
    cantonese: string;
    setNames: Record<string, string>;
    item: (at: number, total: number) => string;
    listen: string;
    record: string;
    stop: string;
    again: string;
    next: string;
    recording: string;
    starting: string;
    noVoice: string;
    heardNothing: string;
    right: string;
    toneName: (tone: number) => string;
    expected: (tone: number) => string;
    heardAs: (tone: number) => string;
    neutral: string;
    allRight: string;
    someRight: (right: number, total: number) => string;
    done: (right: number, total: number) => string;
    another: string;
    chart: (syllables: number) => string;
    target: string;
    yours: string;
    guessedRange: string;
    privacy: string;
    saved: (xp: number) => string;
  };
  range: {
    title: string;
    notSet: string;
    set: (low: number, high: number) => string;
    measure: string;
    measureAgain: string;
    reset: string;
    instructions: string;
    measuring: string;
    tooLittle: string;
    cantoneseNote: string;
  };
  mic: {
    denied: string;
    failed: string;
    unsupported: string;
  };
  confusion: {
    title: string;
    detail: string;
    said: string;
    heardAs: string;
    empty: string;
    summary: (right: number, total: number) => string;
    cell: (count: number, said: number, heard: number) => string;
  };
  shadow: {
    title: string;
    lead: string;
    honest: string;
    lines: string;
    line: (at: number, total: number) => string;
    listen: string;
    slow: string;
    record: string;
    stop: string;
    again: string;
    next: string;
    previous: string;
    translation: string;
    heard: string;
    heardNothing: string;
    score: (percent: number) => string;
    legendRight: string;
    legendDifferent: string;
    legendMissing: string;
    differences: Record<Difference, string>;
    heardInstead: (heard: string) => string;
    extra: (chars: string) => string;
    needsModels: string;
    download: string;
    recognising: string;
    loading: (percent: number) => string;
    starting: string;
    failed: string;
    waveform: string;
    privacy: string;
    saved: (xp: number) => string;
  };
  speakExercise: {
    prompt: string;
    record: string;
    stop: string;
    skip: string;
    retry: string;
    noMic: string;
  };
}

const en: SpeakMessages = {
  tones: {
    title: 'Tones',
    lead: 'Say a syllable or a word, and see your pitch drawn over the tone. Nothing you say leaves this device.',
    sets: 'Practice set',
    language: 'Language',
    mandarin: 'Mandarin',
    cantonese: 'Cantonese',
    setNames: {
      single: 'Single tones',
      sounds: 'Pinyin sounds',
      pairs: 'Tone pairs',
      sandhi: 'Tone changes',
      six: 'Six tones',
      cantonesePairs: 'Tone pairs',
    },
    item: (at, total) => `${String(at)} of ${String(total)}`,
    listen: 'Listen',
    record: 'Say it',
    stop: 'Stop',
    again: 'Try again',
    next: 'Next',
    recording: 'Listening… say it now.',
    starting: 'Starting the microphone…',
    noVoice: 'There is no voice for this language on this device. Read the tone marks instead.',
    heardNothing: 'No voice heard. Hold the device closer and try again.',
    right: 'Right',
    toneName: (tone) => (tone === 5 || tone === 0 ? 'neutral tone' : `tone ${String(tone)}`),
    expected: (tone) => `Asked for tone ${String(tone)}`,
    heardAs: (tone) => `sounded like tone ${String(tone)}`,
    neutral: 'neutral, any pitch is fine',
    allRight: 'All tones right.',
    someRight: (right, total) => `${String(right)} of ${String(total)} tones right.`,
    done: (right, total) =>
      `Set finished: ${String(right)} of ${String(total)} said with every tone right.`,
    another: 'Practise again',
    chart: (syllables) =>
      `Pitch chart for ${String(syllables)} ${syllables === 1 ? 'syllable' : 'syllables'}: the dashed line is the tone, the solid line is your voice`,
    target: 'The tone',
    yours: 'Your voice',
    guessedRange:
      'Your voice range is guessed from this recording. Measure it once for better results.',
    privacy: 'Pitch is measured on this device; the recording is not kept.',
    saved: (xp) => `+${String(xp)} XP`,
  },
  range: {
    title: 'Your voice range',
    notSet: 'Not measured yet. Tones are judged by shape until it is.',
    set: (low, high) => `${String(low)}–${String(high)} Hz`,
    measure: 'Measure my range',
    measureAgain: 'Measure again',
    reset: 'Forget it',
    instructions: 'Say mā, má, mǎ, mà slowly, from your highest comfortable pitch to your lowest.',
    measuring: 'Listening… say mā má mǎ mà.',
    tooLittle: 'Not enough voice heard. Try again a little louder.',
    cantoneseNote:
      'Cantonese level tones differ only in height, so measure your range first for the six tones.',
  },
  mic: {
    denied: 'The microphone is blocked. Allow it in the browser’s site settings, then try again.',
    failed: 'The microphone could not start.',
    unsupported: 'This browser cannot record from a microphone.',
  },
  confusion: {
    title: 'Tones you mix up',
    detail:
      'From the Tones page: each row is the tone you were asked for, each column how it sounded.',
    said: 'Asked for',
    heardAs: 'Sounded like',
    empty: 'Practise on the Tones page to see which tones you mix up.',
    summary: (right, total) => `${String(right)} of ${String(total)} syllables had the right tone.`,
    cell: (count, said, heard) =>
      `${String(count)} times tone ${String(said)} sounded like tone ${String(heard)}`,
  },
  shadow: {
    title: 'Shadowing',
    lead: 'Listen to a line, then say it the same way. The speech recogniser shows what it understood.',
    honest:
      'This checks what the recogniser understood, which fills in from context, so it is kinder than a teacher. The Tones page measures pitch directly.',
    lines: 'Lines',
    line: (at, total) => `Line ${String(at)} of ${String(total)}`,
    listen: 'Listen',
    slow: 'Slowly',
    record: 'Say it',
    stop: 'Stop',
    again: 'Try again',
    next: 'Next line',
    previous: 'Previous line',
    translation: 'Meaning',
    heard: 'Heard',
    heardNothing: 'Nothing was understood. Try again a little closer to the microphone.',
    score: (percent) => `${String(percent)}% of the line understood`,
    legendRight: 'understood',
    legendDifferent: 'heard differently',
    legendMissing: 'not heard',
    differences: {
      tone: 'tone',
      initial: 'first sound',
      final: 'vowel or ending',
      sound: 'different syllable',
    },
    heardInstead: (heard) => `heard ${heard}`,
    extra: (chars) => `Also heard: ${chars}`,
    needsModels:
      'Hearing what you say needs the speech recogniser. It downloads once from this site, then works offline.',
    download: 'Download it',
    recognising: 'Checking what you said…',
    loading: (percent) => `Loading the speech recogniser… ${String(percent)}%`,
    starting: 'Starting the speech recogniser…',
    failed: 'The speech recogniser could not start.',
    waveform: 'Your recording',
    privacy: 'Speech is recognised on this device; the recording is not kept.',
    saved: (xp) => `+${String(xp)} XP`,
  },
  speakExercise: {
    prompt: 'Say this word, then check your tones.',
    record: 'Say it',
    stop: 'Stop',
    skip: 'I can’t speak now',
    retry: 'Try again',
    noMic: 'No microphone: this question is skipped.',
  },
};

const zhHans: SpeakMessages = {
  tones: {
    title: '声调',
    lead: '说一个音节或一个词，就能看到你的音高画在声调上。你说的话不会离开这台设备。',
    sets: '练习内容',
    language: '语言',
    mandarin: '普通话',
    cantonese: '粤语',
    setNames: {
      single: '单字声调',
      sounds: '拼音辨音',
      pairs: '双音节声调',
      sandhi: '变调',
      six: '六个声调',
      cantonesePairs: '双音节声调',
    },
    item: (at, total) => `第 ${String(at)} 个，共 ${String(total)} 个`,
    listen: '听',
    record: '说',
    stop: '停',
    again: '再试一次',
    next: '下一个',
    recording: '正在听……请说。',
    starting: '正在打开麦克风……',
    noVoice: '这台设备没有这种语言的声音。请看声调符号。',
    heardNothing: '没有听到声音。请靠近一点再试。',
    right: '对',
    toneName: (tone) => (tone === 5 || tone === 0 ? '轻声' : `第 ${String(tone)} 声`),
    expected: (tone) => `要求第 ${String(tone)} 声`,
    heardAs: (tone) => `听起来像第 ${String(tone)} 声`,
    neutral: '轻声，音高不限',
    allRight: '声调全对。',
    someRight: (right, total) => `${String(total)} 个声调对了 ${String(right)} 个。`,
    done: (right, total) => `练习完成：${String(total)} 个里有 ${String(right)} 个声调全对。`,
    another: '再练一次',
    chart: (syllables) => `${String(syllables)} 个音节的音高图：虚线是声调，实线是你的声音`,
    target: '声调',
    yours: '你的声音',
    guessedRange: '你的音域是根据这段录音估计的。先测一次会更准。',
    privacy: '音高在这台设备上计算，录音不会保存。',
    saved: (xp) => `+${String(xp)} XP`,
  },
  range: {
    title: '你的音域',
    notSet: '还没有测。测之前只按声调的形状判断。',
    set: (low, high) => `${String(low)}–${String(high)} Hz`,
    measure: '测我的音域',
    measureAgain: '重新测',
    reset: '清除',
    instructions: '慢慢说 mā、má、mǎ、mà，从你舒服的最高音到最低音。',
    measuring: '正在听……请说 mā má mǎ mà。',
    tooLittle: '听到的声音不够。请大声一点再试。',
    cantoneseNote: '粤语的平调只差在高低，所以练六个声调前请先测音域。',
  },
  mic: {
    denied: '麦克风被阻止了。请在浏览器的网站设置里允许，然后再试。',
    failed: '麦克风无法启动。',
    unsupported: '这个浏览器不能用麦克风录音。',
  },
  confusion: {
    title: '容易混淆的声调',
    detail: '来自「声调」页：每一行是要求的声调，每一列是听起来的声调。',
    said: '要求',
    heardAs: '听起来像',
    empty: '在「声调」页练习后，这里会显示你容易混淆的声调。',
    summary: (right, total) => `${String(total)} 个音节里 ${String(right)} 个声调正确。`,
    cell: (count, said, heard) =>
      `第 ${String(said)} 声听起来像第 ${String(heard)} 声：${String(count)} 次`,
  },
  shadow: {
    title: '跟读',
    lead: '听一句话，然后照着说。语音识别会显示它听懂了什么。',
    honest:
      '这里检查的是语音识别听懂了什么，它会根据上下文补全，所以比老师宽松。「声调」页会直接测量音高。',
    lines: '句子',
    line: (at, total) => `第 ${String(at)} 句，共 ${String(total)} 句`,
    listen: '听',
    slow: '慢速',
    record: '说',
    stop: '停',
    again: '再试一次',
    next: '下一句',
    previous: '上一句',
    translation: '意思',
    heard: '听到的',
    heardNothing: '什么都没听懂。请靠近麦克风再试。',
    score: (percent) => `听懂了 ${String(percent)}%`,
    legendRight: '听懂了',
    legendDifferent: '听成别的',
    legendMissing: '没听到',
    differences: {
      tone: '声调',
      initial: '声母',
      final: '韵母',
      sound: '音节不同',
    },
    heardInstead: (heard) => `听成「${heard}」`,
    extra: (chars) => `还听到：${chars}`,
    needsModels: '要听懂你说的话，需要语音识别。它只需从本网站下载一次，之后离线也能用。',
    download: '下载',
    recognising: '正在识别你说的话……',
    loading: (percent) => `正在加载语音识别……${String(percent)}%`,
    starting: '正在启动语音识别……',
    failed: '语音识别无法启动。',
    waveform: '你的录音',
    privacy: '语音在这台设备上识别，录音不会保存。',
    saved: (xp) => `+${String(xp)} XP`,
  },
  speakExercise: {
    prompt: '说出这个词，看看声调对不对。',
    record: '说',
    stop: '停',
    skip: '现在不方便说',
    retry: '再试一次',
    noMic: '没有麦克风：跳过这一题。',
  },
};

const zhHant: SpeakMessages = {
  tones: {
    title: '聲調',
    lead: '說一個音節或一個詞，就能看到你的音高畫在聲調上。你說的話不會離開這部裝置。',
    sets: '練習內容',
    language: '語言',
    mandarin: '普通話',
    cantonese: '粵語',
    setNames: {
      single: '單字聲調',
      sounds: '拼音辨音',
      pairs: '雙音節聲調',
      sandhi: '變調',
      six: '六個聲調',
      cantonesePairs: '雙音節聲調',
    },
    item: (at, total) => `第 ${String(at)} 個，共 ${String(total)} 個`,
    listen: '聽',
    record: '說',
    stop: '停',
    again: '再試一次',
    next: '下一個',
    recording: '正在聽……請說。',
    starting: '正在開啟咪高峰……',
    noVoice: '這部裝置沒有這種語言的聲音。請看聲調符號。',
    heardNothing: '沒有聽到聲音。請靠近一點再試。',
    right: '對',
    toneName: (tone) => (tone === 5 || tone === 0 ? '輕聲' : `第 ${String(tone)} 聲`),
    expected: (tone) => `要求第 ${String(tone)} 聲`,
    heardAs: (tone) => `聽起來像第 ${String(tone)} 聲`,
    neutral: '輕聲，音高不限',
    allRight: '聲調全對。',
    someRight: (right, total) => `${String(total)} 個聲調對了 ${String(right)} 個。`,
    done: (right, total) => `練習完成：${String(total)} 個裏有 ${String(right)} 個聲調全對。`,
    another: '再練一次',
    chart: (syllables) => `${String(syllables)} 個音節的音高圖：虛線是聲調，實線是你的聲音`,
    target: '聲調',
    yours: '你的聲音',
    guessedRange: '你的音域是根據這段錄音估計的。先測一次會更準。',
    privacy: '音高在這部裝置上計算，錄音不會保存。',
    saved: (xp) => `+${String(xp)} XP`,
  },
  range: {
    title: '你的音域',
    notSet: '還沒有測。測之前只按聲調的形狀判斷。',
    set: (low, high) => `${String(low)}–${String(high)} Hz`,
    measure: '測我的音域',
    measureAgain: '重新測',
    reset: '清除',
    instructions: '慢慢說 mā、má、mǎ、mà，從你舒服的最高音到最低音。',
    measuring: '正在聽……請說 mā má mǎ mà。',
    tooLittle: '聽到的聲音不夠。請大聲一點再試。',
    cantoneseNote: '粵語的平調只差在高低，所以練六個聲調前請先測音域。',
  },
  mic: {
    denied: '咪高峰被封鎖了。請在瀏覽器的網站設定裏允許，然後再試。',
    failed: '咪高峰無法啟動。',
    unsupported: '這個瀏覽器不能用咪高峰錄音。',
  },
  confusion: {
    title: '容易混淆的聲調',
    detail: '來自「聲調」頁：每一行是要求的聲調，每一列是聽起來的聲調。',
    said: '要求',
    heardAs: '聽起來像',
    empty: '在「聲調」頁練習後，這裏會顯示你容易混淆的聲調。',
    summary: (right, total) => `${String(total)} 個音節裏 ${String(right)} 個聲調正確。`,
    cell: (count, said, heard) =>
      `第 ${String(said)} 聲聽起來像第 ${String(heard)} 聲：${String(count)} 次`,
  },
  shadow: {
    title: '跟讀',
    lead: '聽一句話，然後照着說。語音識別會顯示它聽懂了甚麼。',
    honest:
      '這裏檢查的是語音識別聽懂了甚麼，它會根據上下文補全，所以比老師寬鬆。「聲調」頁會直接量度音高。',
    lines: '句子',
    line: (at, total) => `第 ${String(at)} 句，共 ${String(total)} 句`,
    listen: '聽',
    slow: '慢速',
    record: '說',
    stop: '停',
    again: '再試一次',
    next: '下一句',
    previous: '上一句',
    translation: '意思',
    heard: '聽到的',
    heardNothing: '甚麼都沒聽懂。請靠近咪高峰再試。',
    score: (percent) => `聽懂了 ${String(percent)}%`,
    legendRight: '聽懂了',
    legendDifferent: '聽成別的',
    legendMissing: '沒聽到',
    differences: {
      tone: '聲調',
      initial: '聲母',
      final: '韻母',
      sound: '音節不同',
    },
    heardInstead: (heard) => `聽成「${heard}」`,
    extra: (chars) => `還聽到：${chars}`,
    needsModels: '要聽懂你說的話，需要語音識別。它只需從本網站下載一次，之後離線也能用。',
    download: '下載',
    recognising: '正在識別你說的話……',
    loading: (percent) => `正在載入語音識別……${String(percent)}%`,
    starting: '正在啟動語音識別……',
    failed: '語音識別無法啟動。',
    waveform: '你的錄音',
    privacy: '語音在這部裝置上識別，錄音不會保存。',
    saved: (xp) => `+${String(xp)} XP`,
  },
  speakExercise: {
    prompt: '說出這個詞，看看聲調對不對。',
    record: '說',
    stop: '停',
    skip: '現在不方便說',
    retry: '再試一次',
    noMic: '沒有咪高峰：跳過這一題。',
  },
};

export const SPEAK_MESSAGES: Record<Locale, SpeakMessages> = {
  en,
  'zh-Hans': zhHans,
  'zh-Hant': zhHant,
};

export function useSpeakMessages(): SpeakMessages {
  return SPEAK_MESSAGES[useLocale()];
}
