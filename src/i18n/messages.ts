import type { LanguageCode } from '../asr/language';
import type { Locale } from './locale';

/**
 * Everything the interface says, in one language. Numbers arrive already
 * formatted so that each language only arranges the words around them.
 * The copied diagnostic report stays in English for whoever reads it back.
 */
export interface Messages {
  appTitle: string;
  offline: string;
  interfaceLanguage: string;
  settings: string;
  close: string;
  sectionTranslation: string;
  sectionListening: string;
  sectionDiagnostics: string;
  version: (version: string) => string;

  privacyHint: string;
  previousCrash: (duration: string) => string;
  setupTitle: string;
  loadModels: string;
  reloadModels: string;
  preparing: string;
  stop: string;
  starting: string;
  startListening: string;
  translateMyEnglish: string;
  showMyChinese: string;
  showMyChineseDetail: string;
  myEnglishOff: string;
  myEnglishMandarin: string;
  myEnglishCantonese: string;
  /** The default choice: the Chinese studied in Learn. */
  myEnglishTrack: (language: string) => string;
  myEnglishTrackDetail: string;
  mandarinName: string;
  cantoneseName: string;
  /** The main screen's reminder of where spoken English goes; opens the settings. */
  englishRoute: (language: string) => string;
  englishRouteOff: string;
  englishRouteBlocked: string;
  /** Pinyin or Jyutping under a Chinese line. */
  readingsLabel: string;
  chineseOnlyBlocksEnglish: string;
  cantoneseHint: string;
  chineseOnly: string;
  chineseOnlyDetail: string;
  listeningLocked: string;
  batterySaver: string;
  batterySaverDetail: string;
  firstLoadHint: string;
  showTimings: string;

  speechModelDownload: string;
  speechModelProgress: (loadedMb: string, totalMb: string) => string;
  startingEngine: string;
  translationModelProgress: (loadedMb: string, totalMb: string) => string;
  translationModelStarting: string;
  translationReady: string;
  translationUnavailable: string;
  retry: string;

  statModelLoad: string;
  modelLoadTime: (seconds: string, fromCache: boolean) => string;
  statEngineMemory: string;
  statListening: string;
  hearingSpeech: string;
  waitingForSpeech: string;
  statUtterances: string;
  statSpeed: string;
  notApplicable: string;
  rtfSummary: (mean: string, worst: string, passes: boolean) => string;
  statTranslation: string;
  translationSummary: (done: string, meanMs: string) => string;

  typeEnglish: string;
  showInChinese: string;
  typeChinese: string;
  showInEnglish: string;
  chineseOutputProgress: (loadedMb: string, totalMb: string) => string;
  copyReport: string;
  reportCopied: string;
  report: string;

  emptyFeed: string;
  stillTalking: string;
  transcript: string;
  trimmed: (maxRows: string) => string;
  typed: string;
  translationNotes: {
    pending: string;
    skipped: string;
    failed: string;
    unavailable: string;
  };
  timing: (audioSec: string, decodeMs: string, rtf: string) => string;
  translatedIn: (ms: string) => string;
  languages: Record<LanguageCode, string>;
  duration: (totalSec: number) => string;

  microphoneError: (detail: string) => string;
  translationError: (detail: string) => string;
  translationWorkerCrashed: string;
  engineStopped: (detail: string) => string;
  engineWorkerCrashed: string;
  sectionVoices: string;
  voicesIntro: string;
  voiceEngineNote: (mb: string) => string;
  voiceLanguages: { en: string; mandarin: string; cantonese: string };
  voiceGenders: { female: string; male: string };
  /** A voice's language and gender, such as "Mandarin, female". */
  voiceKind: (language: string, gender: string) => string;
  voiceSize: (mb: string) => string;
  voiceSlowNote: string;
  voiceStored: string;
  downloadVoice: string;
  deleteVoice: string;
  deleteVoiceNamed: (name: string) => string;
  downloadVoiceNamed: (name: string) => string;
  voiceProgress: (loadedMb: string, totalMb: string) => string;
  voicesUnavailable: string;
  englishVoice: string;
  readAloud: string;
  readAloudDetail: string;
  readEnglishAloud: string;
  readEnglishAloudDetail: string;
  readAloudNeedsEnglishVoice: string;
  readAloudNeedsVoice: string;
  mandarinReadsCantonese: string;
  readThisAloud: string;
  stopReading: string;
  copyTranslation: string;
  copied: string;
  copyFailed: string;
  clearTranscript: string;
  confirmClear: string;
  voiceError: (detail: string) => string;
}

function splitDuration(totalSec: number): { min: string; sec: string; long: boolean } {
  const whole = Math.max(0, Math.round(totalSec));
  return {
    min: String(Math.floor(whole / 60)),
    sec: String(whole % 60),
    long: whole >= 60,
  };
}

const en: Messages = {
  appTitle: 'Live Translator',
  offline: 'Offline',
  interfaceLanguage: 'Interface language',
  settings: 'Settings',
  close: 'Close',
  sectionTranslation: 'Translation',
  sectionListening: 'Listening',
  sectionDiagnostics: 'Models and diagnostics',
  version: (version) => `Version ${version}`,

  privacyHint: 'Everything runs on this device; no audio or text leaves it.',
  previousCrash: (duration) =>
    `The previous session ended unexpectedly after ${duration}. iOS may have closed the app to free memory.`,
  setupTitle: 'Download the translator',
  loadModels: 'Download models',
  reloadModels: 'Load models again',
  preparing: 'Getting ready…',
  stop: 'Stop',
  starting: 'Starting…',
  startListening: 'Start listening',
  translateMyEnglish: 'Translate my English into',
  showMyChinese: 'Show my Chinese in English',
  showMyChineseDetail: 'What you say in Chinese appears as large English to show someone.',
  myEnglishOff: 'Off',
  myEnglishMandarin: 'Mandarin (Simplified)',
  myEnglishCantonese: 'Cantonese (Traditional)',
  myEnglishTrack: (language) => `Same as Learn: ${language}`,
  myEnglishTrackDetail: 'Change the Chinese you learn in Me → Settings → Learning.',
  mandarinName: 'Mandarin',
  cantoneseName: 'Cantonese',
  englishRoute: (language) => `Your English → ${language}`,
  englishRouteOff: 'Your English is not translated',
  englishRouteBlocked: 'English is not heard: Chinese only is on',
  readingsLabel: 'Pronunciation',
  chineseOnlyBlocksEnglish:
    'Turn off Chinese only under Listening, or English speech is not recognised.',
  cantoneseHint:
    'Written Chinese in Hong Kong characters, which Cantonese speakers read; not spoken-style Cantonese.',
  chineseOnly: 'Chinese only',
  chineseOnlyDetail:
    'Ignores English, Japanese and Korean so they are not misread. Changing it restarts the speech engine.',
  listeningLocked: 'Stop listening to change this.',
  batterySaver: 'Battery saver',
  batterySaverDetail: 'Text appears after each pause instead of while people talk.',
  firstLoadHint: 'A one-time download of about 370 MB. After that it works offline. Use Wi-Fi.',
  showTimings: 'Show timings on each line',

  speechModelDownload: 'Speech model download',
  speechModelProgress: (loaded, total) => `Speech model: ${loaded} of ${total} MB`,
  startingEngine: 'Starting the speech engine…',
  translationModelProgress: (loaded, total) => `Translation model: ${loaded} of ${total} MB`,
  translationModelStarting: 'Translation model: starting…',
  translationReady: 'Translation ready',
  translationUnavailable: 'Translation is unavailable.',
  retry: 'Retry',

  statModelLoad: 'Model load',
  modelLoadTime: (seconds, fromCache) =>
    `${seconds} s (${fromCache ? 'from cache' : 'downloaded'})`,
  statEngineMemory: 'Engine memory',
  statListening: 'Listening',
  hearingSpeech: 'hearing speech',
  waitingForSpeech: 'waiting for speech',
  statUtterances: 'Utterances',
  statSpeed: 'Speed (RTF)',
  notApplicable: 'n/a',
  rtfSummary: (mean, worst, passes) => `mean ${mean}, worst ${worst} · ${passes ? 'PASS' : 'FAIL'}`,
  statTranslation: 'Translation',
  translationSummary: (done, meanMs) => `${done} done, mean ${meanMs} ms`,

  typeEnglish: 'Type English to show in Chinese',
  showInChinese: 'Show in Chinese',
  typeChinese: 'Type Chinese to show in English',
  showInEnglish: 'Show in English',
  chineseOutputProgress: (loaded, total) =>
    `Chinese output model: ${loaded} of ${total} MB (first use only)`,
  copyReport: 'Copy report',
  reportCopied: 'Report copied',
  report: 'Report',

  emptyFeed:
    'Tap Start listening and speak. Speech and its translation appear here, and so does the Chinese for anything you type.',
  stillTalking: 'Still talking…',
  transcript: 'Transcript',
  trimmed: (maxRows) =>
    `Showing the latest ${maxRows} lines. Older lines are removed to keep long sessions running.`,
  typed: 'Typed',
  translationNotes: {
    pending: 'Translating…',
    skipped: 'Translation skipped (fell behind)',
    failed: 'Translation failed',
    unavailable: 'No translation (model not loaded)',
  },
  timing: (audioSec, decodeMs, rtf) => `${audioSec} s audio · ${decodeMs} ms · RTF ${rtf}`,
  translatedIn: (ms) => `translated in ${ms} ms`,
  languages: {
    zh: 'Mandarin',
    yue: 'Cantonese',
    en: 'English',
    ja: 'Japanese',
    ko: 'Korean',
    unknown: 'Unknown',
  },
  duration: (totalSec) => {
    const { min, sec, long } = splitDuration(totalSec);
    return long ? `${min} min ${sec} s` : `${sec} s`;
  },

  microphoneError: (detail) => `Microphone: ${detail}`,
  translationError: (detail) => `Translation: ${detail}`,
  translationWorkerCrashed: 'Translation worker crashed',
  engineStopped: (detail) => `Speech engine stopped: ${detail}. Load the models again.`,
  engineWorkerCrashed: 'the worker crashed',
  sectionVoices: 'Voices',
  voicesIntro:
    'Voices read translations aloud. Each is an optional download kept on this device, and works offline.',
  voiceEngineNote: (mb) => `The first voice also downloads the ${mb} MB voice engine.`,
  voiceLanguages: { en: 'English', mandarin: 'Mandarin', cantonese: 'Cantonese' },
  voiceGenders: { female: 'female', male: 'male' },
  voiceKind: (language, gender) => `${language}, ${gender}`,
  voiceSize: (mb) => `${mb} MB`,
  voiceSlowNote:
    'Slow: about 3 seconds of work per second of speech, and about 260 MB of memory while in use.',
  voiceStored: 'On this device',
  downloadVoice: 'Download',
  deleteVoice: 'Delete',
  deleteVoiceNamed: (name) => `Delete ${name}`,
  downloadVoiceNamed: (name) => `Download ${name}`,
  voiceProgress: (loaded, total) => `${loaded} of ${total} MB`,
  voicesUnavailable:
    'The voice list could not be loaded. Connect to the internet and reopen Settings.',
  englishVoice: 'English voice',
  readAloud: 'Read my Chinese aloud',
  readAloudDetail:
    'Speaks the Chinese for your English as soon as it appears. The microphone ignores the app while it talks.',
  readEnglishAloud: 'Read the English aloud',
  readEnglishAloudDetail:
    'Speaks the English for your Chinese as soon as it appears. The microphone ignores the app while it talks.',
  readAloudNeedsEnglishVoice: 'Download an English voice first.',
  readAloudNeedsVoice: 'Download a Mandarin or Cantonese voice first.',
  mandarinReadsCantonese:
    'No Cantonese voice on this device: the Mandarin voice reads the Cantonese text in Mandarin.',
  readThisAloud: 'Read aloud',
  stopReading: 'Stop reading',
  copyTranslation: 'Copy translation',
  copied: 'Copied',
  copyFailed: 'Could not copy',
  clearTranscript: 'Clear transcript',
  confirmClear: 'Tap again to clear',
  voiceError: (detail) => `Voice: ${detail}`,
};

const zhHans: Messages = {
  appTitle: '实时翻译',
  offline: '离线',
  interfaceLanguage: '界面语言',
  settings: '设置',
  close: '关闭',
  sectionTranslation: '翻译',
  sectionListening: '收听',
  sectionDiagnostics: '模型与诊断',
  version: (version) => `版本 ${version}`,

  privacyHint: '所有处理都在本机完成，音频和文字不会离开这台设备。',
  previousCrash: (duration) =>
    `上次使用在 ${duration} 后意外结束。iOS 可能为了释放内存而关闭了应用。`,
  setupTitle: '下载翻译器',
  loadModels: '下载模型',
  reloadModels: '重新加载模型',
  preparing: '正在准备…',
  stop: '停止',
  starting: '正在启动…',
  startListening: '开始收听',
  translateMyEnglish: '把我的英语翻译成',
  showMyChinese: '把我说的中文显示为英文',
  showMyChineseDetail: '你说的中文会译成英文并以大字显示，方便给对方看。',
  myEnglishOff: '关闭',
  myEnglishMandarin: '普通话（简体字）',
  myEnglishCantonese: '粤语（繁体字）',
  myEnglishTrack: (language) => `与“学习”相同：${language}`,
  myEnglishTrackDetail: '可在“我 → 设置 → 学习”中更改要学的中文。',
  mandarinName: '普通话',
  cantoneseName: '粤语',
  englishRoute: (language) => `我的英语 → ${language}`,
  englishRouteOff: '我的英语不翻译',
  englishRouteBlocked: '已开启“仅中文”，不识别英语',
  readingsLabel: '读音',
  chineseOnlyBlocksEnglish: '请在“收听”中关闭“仅中文”，否则无法识别英语语音。',
  cantoneseHint: '以香港繁体字书写的书面中文，粤语使用者可以阅读；不是粤语口语。',
  chineseOnly: '仅中文',
  chineseOnlyDetail: '不识别英语、日语和韩语，避免误识别。更改后会重新启动语音引擎。',
  listeningLocked: '停止收听后才能更改。',
  batterySaver: '省电模式',
  batterySaverDetail: '每次停顿后才显示文字，说话时不显示。',
  firstLoadHint: '只需下载一次，约 370 MB，之后可离线使用。请使用 Wi-Fi。',
  showTimings: '在每行显示用时',

  speechModelDownload: '语音模型下载',
  speechModelProgress: (loaded, total) => `语音模型：${loaded} / ${total} MB`,
  startingEngine: '正在启动语音引擎…',
  translationModelProgress: (loaded, total) => `翻译模型：${loaded} / ${total} MB`,
  translationModelStarting: '翻译模型：正在启动…',
  translationReady: '翻译已就绪',
  translationUnavailable: '翻译不可用。',
  retry: '重试',

  statModelLoad: '模型加载',
  modelLoadTime: (seconds, fromCache) => `${seconds} 秒（${fromCache ? '来自缓存' : '已下载'}）`,
  statEngineMemory: '引擎内存',
  statListening: '收听时长',
  hearingSpeech: '正在听到说话',
  waitingForSpeech: '等待说话',
  statUtterances: '语句数',
  statSpeed: '速度 (RTF)',
  notApplicable: '无',
  rtfSummary: (mean, worst, passes) =>
    `平均 ${mean}，最慢 ${worst} · ${passes ? '通过' : '未通过'}`,
  statTranslation: '翻译',
  translationSummary: (done, meanMs) => `已完成 ${done} 句，平均 ${meanMs} 毫秒`,

  typeEnglish: '输入英文，显示为中文',
  showInChinese: '显示中文',
  typeChinese: '输入中文，显示为英文',
  showInEnglish: '显示英文',
  chineseOutputProgress: (loaded, total) => `中文输出模型：${loaded} / ${total} MB（仅首次使用）`,
  copyReport: '复制报告',
  reportCopied: '报告已复制',
  report: '报告',

  emptyFeed: '点按“开始收听”后说话。语音和翻译会显示在这里，您输入的中文也会在这里显示为英文。',
  stillTalking: '还在说…',
  transcript: '文字记录',
  trimmed: (maxRows) => `仅显示最新的 ${maxRows} 行。较早的内容已移除，以便长时间使用。`,
  typed: '输入',
  translationNotes: {
    pending: '正在翻译…',
    skipped: '已跳过翻译（处理跟不上）',
    failed: '翻译失败',
    unavailable: '无翻译（模型未加载）',
  },
  timing: (audioSec, decodeMs, rtf) => `${audioSec} 秒音频 · ${decodeMs} 毫秒 · RTF ${rtf}`,
  translatedIn: (ms) => `翻译用时 ${ms} 毫秒`,
  languages: {
    zh: '普通话',
    yue: '粤语',
    en: '英语',
    ja: '日语',
    ko: '韩语',
    unknown: '未知',
  },
  duration: (totalSec) => {
    const { min, sec, long } = splitDuration(totalSec);
    return long ? `${min} 分 ${sec} 秒` : `${sec} 秒`;
  },

  microphoneError: (detail) => `麦克风：${detail}`,
  translationError: (detail) => `翻译：${detail}`,
  translationWorkerCrashed: '翻译进程崩溃',
  engineStopped: (detail) => `语音引擎已停止：${detail}。请重新加载模型。`,
  engineWorkerCrashed: '后台进程崩溃',
  sectionVoices: '语音朗读',
  voicesIntro: '语音会朗读译文。每个语音都可选择下载，保存在本设备上，离线可用。',
  voiceEngineNote: (mb) => `首次下载语音时，还会下载 ${mb} MB 的语音引擎。`,
  voiceLanguages: { en: '英语', mandarin: '普通话', cantonese: '粤语' },
  voiceGenders: { female: '女声', male: '男声' },
  voiceKind: (language, gender) => `${language}，${gender}`,
  voiceSize: (mb) => `${mb} MB`,
  voiceSlowNote: '较慢：每秒语音约需 3 秒生成，使用时约占 260 MB 内存。',
  voiceStored: '已在本设备上',
  downloadVoice: '下载',
  deleteVoice: '删除',
  deleteVoiceNamed: (name) => `删除 ${name}`,
  downloadVoiceNamed: (name) => `下载 ${name}`,
  voiceProgress: (loaded, total) => `${loaded} / ${total} MB`,
  voicesUnavailable: '无法载入语音列表。请连接网络后重新打开设置。',
  englishVoice: '英语语音',
  readAloud: '朗读我的中文',
  readAloudDetail: '你的英语译成中文后立即朗读。朗读时麦克风会忽略本应用的声音。',
  readEnglishAloud: '朗读英文译文',
  readEnglishAloudDetail: '你的中文译成英文后立即朗读。朗读时麦克风会忽略本应用的声音。',
  readAloudNeedsEnglishVoice: '请先下载英语语音。',
  readAloudNeedsVoice: '请先下载普通话或粤语语音。',
  mandarinReadsCantonese: '本设备上没有粤语语音：将由普通话语音用普通话朗读粤语文字。',
  readThisAloud: '朗读',
  stopReading: '停止朗读',
  copyTranslation: '复制译文',
  copied: '已复制',
  copyFailed: '无法复制',
  clearTranscript: '清除文字记录',
  confirmClear: '再点一次清除',
  voiceError: (detail) => `语音：${detail}`,
};

const zhHant: Messages = {
  appTitle: '即時翻譯',
  offline: '離線',
  interfaceLanguage: '介面語言',
  settings: '設定',
  close: '關閉',
  sectionTranslation: '翻譯',
  sectionListening: '收聽',
  sectionDiagnostics: '模型與診斷',
  version: (version) => `版本 ${version}`,

  privacyHint: '所有處理都在本機完成，音訊和文字不會離開這部裝置。',
  previousCrash: (duration) =>
    `上次使用在 ${duration} 後意外結束。iOS 可能為了釋放記憶體而關閉了應用程式。`,
  setupTitle: '下載翻譯器',
  loadModels: '下載模型',
  reloadModels: '重新載入模型',
  preparing: '正在準備…',
  stop: '停止',
  starting: '正在啟動…',
  startListening: '開始收聽',
  translateMyEnglish: '把我的英語翻譯成',
  showMyChinese: '把我說的中文顯示為英文',
  showMyChineseDetail: '你說的中文會譯成英文並以大字顯示，方便給對方看。',
  myEnglishOff: '關閉',
  myEnglishMandarin: '普通話（簡體字）',
  myEnglishCantonese: '粵語（繁體字）',
  myEnglishTrack: (language) => `與「學習」相同：${language}`,
  myEnglishTrackDetail: '可在「我 → 設定 → 學習」中更改要學的中文。',
  mandarinName: '普通話',
  cantoneseName: '粵語',
  englishRoute: (language) => `我的英語 → ${language}`,
  englishRouteOff: '我的英語不翻譯',
  englishRouteBlocked: '已開啟「只限中文」，不辨認英語',
  readingsLabel: '讀音',
  chineseOnlyBlocksEnglish: '請在「收聽」中關閉「只限中文」，否則無法辨認英語語音。',
  cantoneseHint: '以香港繁體字書寫的書面中文，粵語使用者可以閱讀；不是粵語口語。',
  chineseOnly: '只限中文',
  chineseOnlyDetail: '不辨認英語、日語和韓語，避免誤認。更改後會重新啟動語音引擎。',
  listeningLocked: '停止收聽後才能更改。',
  batterySaver: '省電模式',
  batterySaverDetail: '每次停頓後才顯示文字，說話時不顯示。',
  firstLoadHint: '只需下載一次，約 370 MB，之後可離線使用。請使用 Wi-Fi。',
  showTimings: '在每行顯示用時',

  speechModelDownload: '語音模型下載',
  speechModelProgress: (loaded, total) => `語音模型：${loaded} / ${total} MB`,
  startingEngine: '正在啟動語音引擎…',
  translationModelProgress: (loaded, total) => `翻譯模型：${loaded} / ${total} MB`,
  translationModelStarting: '翻譯模型：正在啟動…',
  translationReady: '翻譯已就緒',
  translationUnavailable: '暫時無法翻譯。',
  retry: '重試',

  statModelLoad: '模型載入',
  modelLoadTime: (seconds, fromCache) => `${seconds} 秒（${fromCache ? '來自快取' : '已下載'}）`,
  statEngineMemory: '引擎記憶體',
  statListening: '收聽時間',
  hearingSpeech: '正在聽到說話',
  waitingForSpeech: '等待說話',
  statUtterances: '語句數',
  statSpeed: '速度 (RTF)',
  notApplicable: '無',
  rtfSummary: (mean, worst, passes) =>
    `平均 ${mean}，最慢 ${worst} · ${passes ? '通過' : '未通過'}`,
  statTranslation: '翻譯',
  translationSummary: (done, meanMs) => `已完成 ${done} 句，平均 ${meanMs} 毫秒`,

  typeEnglish: '輸入英文，顯示為中文',
  showInChinese: '顯示中文',
  typeChinese: '輸入中文，顯示為英文',
  showInEnglish: '顯示英文',
  chineseOutputProgress: (loaded, total) => `中文輸出模型：${loaded} / ${total} MB（只限首次使用）`,
  copyReport: '複製報告',
  reportCopied: '報告已複製',
  report: '報告',

  emptyFeed: '按「開始收聽」後說話。語音和翻譯會顯示在這裏，你輸入的中文也會在這裏顯示為英文。',
  stillTalking: '還在說…',
  transcript: '文字記錄',
  trimmed: (maxRows) => `只顯示最新的 ${maxRows} 行。較早的內容已移除，以便長時間使用。`,
  typed: '輸入',
  translationNotes: {
    pending: '正在翻譯…',
    skipped: '已略過翻譯（處理跟不上）',
    failed: '翻譯失敗',
    unavailable: '沒有翻譯（模型未載入）',
  },
  timing: (audioSec, decodeMs, rtf) => `${audioSec} 秒音訊 · ${decodeMs} 毫秒 · RTF ${rtf}`,
  translatedIn: (ms) => `翻譯用時 ${ms} 毫秒`,
  languages: {
    zh: '普通話',
    yue: '粵語',
    en: '英語',
    ja: '日語',
    ko: '韓語',
    unknown: '未知',
  },
  duration: (totalSec) => {
    const { min, sec, long } = splitDuration(totalSec);
    return long ? `${min} 分 ${sec} 秒` : `${sec} 秒`;
  },

  microphoneError: (detail) => `麥克風：${detail}`,
  translationError: (detail) => `翻譯：${detail}`,
  translationWorkerCrashed: '翻譯程序當機',
  engineStopped: (detail) => `語音引擎已停止：${detail}。請重新載入模型。`,
  engineWorkerCrashed: '背景程序當機',
  sectionVoices: '語音朗讀',
  voicesIntro: '語音會朗讀譯文。每個語音都可選擇下載，儲存在本裝置上，離線可用。',
  voiceEngineNote: (mb) => `首次下載語音時，還會下載 ${mb} MB 的語音引擎。`,
  voiceLanguages: { en: '英語', mandarin: '普通話', cantonese: '粵語' },
  voiceGenders: { female: '女聲', male: '男聲' },
  voiceKind: (language, gender) => `${language}，${gender}`,
  voiceSize: (mb) => `${mb} MB`,
  voiceSlowNote: '較慢：每秒語音約需 3 秒生成，使用時約佔 260 MB 記憶體。',
  voiceStored: '已在本裝置上',
  downloadVoice: '下載',
  deleteVoice: '刪除',
  deleteVoiceNamed: (name) => `刪除 ${name}`,
  downloadVoiceNamed: (name) => `下載 ${name}`,
  voiceProgress: (loaded, total) => `${loaded} / ${total} MB`,
  voicesUnavailable: '無法載入語音列表。請連接網絡後重新開啟設定。',
  englishVoice: '英語語音',
  readAloud: '朗讀我的中文',
  readAloudDetail: '你的英語譯成中文後立即朗讀。朗讀時麥克風會忽略本應用程式的聲音。',
  readEnglishAloud: '朗讀英文譯文',
  readEnglishAloudDetail: '你的中文譯成英文後立即朗讀。朗讀時麥克風會忽略本應用程式的聲音。',
  readAloudNeedsEnglishVoice: '請先下載英語語音。',
  readAloudNeedsVoice: '請先下載普通話或粵語語音。',
  mandarinReadsCantonese: '本裝置上沒有粵語語音：將由普通話語音以普通話朗讀粵語文字。',
  readThisAloud: '朗讀',
  stopReading: '停止朗讀',
  copyTranslation: '複製譯文',
  copied: '已複製',
  copyFailed: '無法複製',
  clearTranscript: '清除文字記錄',
  confirmClear: '再按一次清除',
  voiceError: (detail) => `語音：${detail}`,
};

export const MESSAGES: Record<Locale, Messages> = {
  en,
  'zh-Hans': zhHans,
  'zh-Hant': zhHant,
};
