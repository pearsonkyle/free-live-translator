import { useLocale } from '../../i18n/context';
import type { Locale } from '../../i18n/locale';

/** Text for the clips list, the clip player, your own files and online video. */
export interface ClipMessages {
  list: {
    title: string;
    lead: string;
    shorts: string;
    scenes: string;
    find: string;
    empty: string;
    cast: string;
    yourFiles: string;
    yourFilesDetail: string;
    online: string;
    onlineDetail: string;
    onlineBadge: string;
    lines: (count: number) => string;
    done: string;
    /** A heading over the scenes of one level: 1–6 for HSK, 0 for Cantonese. */
    level: (level: number) => string;
    /** On a course unit, the link to its scene. */
    unitLink: string;
  };
  player: {
    audio: string;
    play: string;
    pause: string;
    restart: string;
    autoplay: string;
    line: (at: number, total: number) => string;
    previous: string;
    next: string;
    replay: string;
    lines: string;
    slow: (rate: number) => string;
    loop: string;
    translation: string;
    showTranslation: string;
    save: (word: string) => string;
    saved: (word: string) => string;
    noVoice: string;
    progress: string;
    finished: string;
    nextClip: string;
    allClips: string;
    xp: (xp: number) => string;
    notFound: string;
    scene: (title: string, speaker: string | null) => string;
    keys: string;
    controls: string;
  };
  file: {
    open: string;
    detail: string;
    subtitles: string;
    subtitlesDetail: string;
    keep: string;
    keepDetail: string;
    decoding: string;
    listening: (percent: number) => string;
    translating: (done: number, total: number) => string;
    tooLong: (minutes: number) => string;
    noSpeech: string;
    failed: string;
    needsModels: string;
    download: string;
    loadingModels: (percent: number) => string;
    part: (at: number, total: number) => string;
    reopen: string;
    reopenDetail: string;
    remove: string;
    translationMissing: string;
    start: string;
    translate: string;
    translateDetail: string;
    loadingTranslator: (percent: number) => string;
    noLines: string;
    differentFile: string;
    length: (minutes: number, parts: number) => string;
    kept: string;
    parts: string;
    chooseAgain: string;
  };
  online: {
    title: string;
    off: string;
    turnOn: string;
    howTitle: string;
    how: [string, string, string];
    meanwhile: string;
    badge: (site: string) => string;
    consent: (host: string) => string;
    isolated: (site: string) => string;
    show: string;
    listenMic: string;
    listeningNow: string;
    listenFailed: string;
    loadingListener: (percent: number) => string;
    allowedHere: string;
    agree: string;
    link: string;
    linkLabel: string;
    badLink: string;
    subtitles: string;
    subtitlesDetail: string;
    listen: string;
    listenDetail: string;
    listenTab: string;
    stopListening: string;
    openOutside: (site: string) => string;
    noLines: string;
    manual: string;
  };
}

const en: ClipMessages = {
  list: {
    title: 'Clips',
    lead: 'Short scenes to watch line by line, your own videos and recordings, and online video if you allow it.',
    scenes: 'Scenes',
    find: 'Search scenes or characters',
    empty: 'No matches. Try another name or language.',
    cast: 'Meet the cast',
    yourFiles: 'Make study clips',
    yourFilesDetail:
      'Open a video or recording; it is transcribed and translated on this device. A subtitle file skips the listening.',
    online: 'Online video',
    onlineDetail:
      'Study a YouTube or Bilibili video line by line, with its subtitles or by listening along.',
    onlineBadge: 'Online',
    lines: (count) => `${String(count)} lines`,
    done: 'Watched',
    level: (level) => (level === 0 ? 'Cantonese' : `HSK ${String(level)}`),
    shorts: 'Anime shorts · 动画短片',
    unitLink: 'Watch the scene',
  },
  player: {
    audio: 'Audio',
    play: 'Play',
    pause: 'Pause',
    restart: 'Start over',
    autoplay: 'Play next episode',
    line: (at, total) => `Line ${String(at)} of ${String(total)}`,
    previous: 'Previous line',
    next: 'Next line',
    replay: 'Replay line',
    lines: 'Lines',
    slow: (rate) => (rate === 1 ? 'Speed 1×' : `Speed ${String(rate)}×`),
    loop: 'Loop line',
    translation: 'Hide translation',
    showTranslation: 'Show translation',
    save: (word) => `Save ${word}`,
    saved: (word) => `${word} saved`,
    noVoice: 'There is no voice for this language on this device, so read along line by line.',
    progress: 'Jump to a line',
    finished: 'Clip finished.',
    nextClip: 'Next clip',
    allClips: 'All clips',
    xp: (xp) => `+${String(xp)} XP`,
    notFound: 'There is no clip here.',
    scene: (title, speaker) => (speaker ? `${title}: ${speaker} is speaking` : title),
    keys: 'Keys: Space plays, ← → change line, L loops, S slows, T hides the translation.',
    controls: 'Clip controls',
  },
  file: {
    open: 'Open a video or recording',
    detail:
      'Mandarin, Cantonese or English · up to 100 MB and 5 minutes. Trim longer files first. Subtitles up to 1 MB. Processing stays on this device.',
    subtitles: 'Subtitles (optional)',
    subtitlesDetail: 'A .srt or .vtt file for the same video skips the listening.',
    keep: 'Keep the file on this device',
    keepDetail: 'So it plays again without opening it. It uses storage space.',
    decoding: 'Reading the file…',
    listening: (percent) => `Listening for speech… ${String(percent)}%`,
    translating: (done, total) => `Translating line ${String(done)} of ${String(total)}…`,
    tooLong: (minutes) =>
      `This file is too long to transcribe here (more than ${String(minutes)} minutes).`,
    noSpeech: 'No speech was found in this file.',
    failed: 'This file could not be read.',
    needsModels:
      'Transcribing uses the translator’s speech recogniser, a one-time download from this site.',
    download: 'Download it',
    loadingModels: (percent) => `Loading the speech recogniser… ${String(percent)}%`,
    part: (at, total) => `Part ${String(at)} of ${String(total)}`,
    reopen: 'Open the file again to play it',
    reopenDetail: 'The transcript is kept, but not the file. Open the same file to play along.',
    remove: 'Remove',
    translationMissing: 'Translation not loaded',
    start: 'Make study clips',
    translate: 'Translate the lines',
    translateDetail:
      'With the translator’s model, downloaded from this site once if it is not here yet.',
    loadingTranslator: (percent) => `Loading the translator… ${String(percent)}%`,
    noLines: 'No timed lines were found in these subtitles.',
    differentFile: 'This is a different file from the one transcribed.',
    length: (minutes, parts) =>
      `${String(minutes)} min · ${String(parts)} ${parts === 1 ? 'part' : 'parts'}`,
    kept: 'Kept here',
    parts: 'Parts',
    chooseAgain: 'Choose another file',
  },
  online: {
    title: 'Online video',
    off: 'Online video is off. Turning it on lets you study YouTube and Bilibili videos; they come from those sites, not this one.',
    turnOn: 'Allow online video',
    howTitle: 'How it works',
    how: [
      'Paste a YouTube or Bilibili link.',
      'The video loads from that site only after you agree, each time.',
      'Study it line by line with a subtitle file (.srt or .vtt), or let the speech recogniser listen along as it plays.',
    ],
    meanwhile: 'The drawn scenes and your own video and audio files work without it, offline.',
    badge: (site) => `Online · contacts ${site}`,
    consent: (host) =>
      `The video loads from ${host}, which then knows your address and what you watch. Nothing else leaves this device.`,
    isolated: (site) =>
      `This browser cannot show ${site} videos inside this site. Open the video there, and listen along here.`,
    show: 'Show',
    listenMic: 'Use the microphone',
    listeningNow: 'Listening. New lines appear as they are heard.',
    listenFailed: 'Listening stopped. The microphone may be in use or not allowed.',
    loadingListener: (percent) => `Loading the speech recogniser… ${String(percent)}%`,
    allowedHere: 'Online video is allowed on this device. You can turn it off in Me → Settings.',
    agree: 'Load the video',
    link: 'Video link',
    linkLabel: 'A YouTube or Bilibili link',
    badLink: 'This is not a YouTube or Bilibili link.',
    subtitles: 'Subtitles',
    subtitlesDetail: 'Open a .srt or .vtt file for this video.',
    listen: 'Listen along',
    listenDetail:
      'Makes subtitles as it plays, through the microphone (keep the sound up), or from this tab’s sound on a computer.',
    listenTab: 'Use this tab’s sound',
    stopListening: 'Stop listening',
    openOutside: (site) => `Open on ${site}`,
    noLines: 'No lines yet. Open subtitles or listen along.',
    manual: 'Bilibili cannot be controlled from here: play it, and step through the lines.',
  },
};

const zhHans: ClipMessages = {
  list: {
    title: '短片',
    lead: '一句一句看的小场景、你自己的视频和录音，还有你允许的在线视频。',
    scenes: '场景',
    find: '搜索场景或人物',
    empty: '没有结果，请更换名称或语言。',
    cast: '角色',
    yourFiles: '制作学习短片',
    yourFilesDetail: '打开视频或录音，在这台设备上转写和翻译。有字幕文件就不用听写。',
    online: '在线视频',
    onlineDetail: '一句一句学习 YouTube 或哔哩哔哩的视频：用字幕，或边听边写。',
    onlineBadge: '在线',
    lines: (count) => `${String(count)} 句`,
    done: '看过了',
    level: (level) => (level === 0 ? '粤语' : `HSK ${String(level)} 级`),
    shorts: '动画短片',
    unitLink: '看一段场景',
  },
  player: {
    audio: '配音',
    play: '播放',
    pause: '暂停',
    restart: '从头播放',
    autoplay: '自动连播',
    line: (at, total) => `第 ${String(at)} 句，共 ${String(total)} 句`,
    previous: '上一句',
    next: '下一句',
    replay: '重播这句',
    lines: '句子',
    slow: (rate) => `速度 ${String(rate)}×`,
    loop: '循环这句',
    translation: '隐藏翻译',
    showTranslation: '显示翻译',
    save: (word) => `收藏 ${word}`,
    saved: (word) => `已收藏 ${word}`,
    noVoice: '这台设备没有这种语言的声音，请一句一句跟着读。',
    progress: '跳转到指定句子',
    finished: '短片播完了。',
    nextClip: '下一个短片',
    allClips: '所有短片',
    xp: (xp) => `+${String(xp)} XP`,
    notFound: '这里没有短片。',
    scene: (title, speaker) => (speaker ? `${title}：${speaker}在说话` : title),
    keys: '按键：空格播放，← → 换句，L 循环，S 放慢，T 隐藏翻译。',
    controls: '短片控制',
  },
  file: {
    open: '打开视频或录音',
    detail: '只留在这台设备上。普通话、粤语或英语。请先裁剪到 5 分钟、100 MB 以内。字幕限 1 MB。',
    subtitles: '字幕（可选）',
    subtitlesDetail: '同一个视频的 .srt 或 .vtt 文件，就不用听写了。',
    keep: '把文件留在这台设备上',
    keepDetail: '这样不用再打开也能播放。会占用存储空间。',
    decoding: '正在读取文件……',
    listening: (percent) => `正在听写……${String(percent)}%`,
    translating: (done, total) => `正在翻译第 ${String(done)} 句，共 ${String(total)} 句……`,
    tooLong: (minutes) => `这个文件太长，这里无法转写（超过 ${String(minutes)} 分钟）。`,
    noSpeech: '这个文件里没有找到语音。',
    failed: '无法读取这个文件。',
    needsModels: '转写要用翻译器的语音识别，只需从本网站下载一次。',
    download: '下载',
    loadingModels: (percent) => `正在加载语音识别……${String(percent)}%`,
    part: (at, total) => `第 ${String(at)} 段，共 ${String(total)} 段`,
    reopen: '再次打开文件来播放',
    reopenDetail: '转写保存了，文件没有保存。打开同一个文件就能跟着播放。',
    remove: '删除',
    translationMissing: '翻译未加载',
    start: '生成学习短片',
    translate: '翻译句子',
    translateDetail: '用翻译器的模型；如果还没有，会从本网站下载一次。',
    loadingTranslator: (percent) => `正在加载翻译器……${String(percent)}%`,
    noLines: '这个字幕文件里没有找到带时间的句子。',
    differentFile: '这不是转写过的那个文件。',
    length: (minutes, parts) => `${String(minutes)} 分钟 · ${String(parts)} 段`,
    kept: '已保存在这里',
    parts: '分段',
    chooseAgain: '选择其他文件',
  },
  online: {
    title: '在线视频',
    off: '在线视频已关闭。打开后可以学习 YouTube 和哔哩哔哩的视频；视频来自那些网站，不是本网站。',
    turnOn: '允许在线视频',
    howTitle: '怎样使用',
    how: [
      '粘贴 YouTube 或哔哩哔哩的链接。',
      '每次都要你同意后，视频才会从那个网站加载。',
      '用字幕文件（.srt 或 .vtt）逐句学习，或者在播放时让语音识别跟着听。',
    ],
    meanwhile: '不打开它，手绘场景和你自己的视频、音频文件也都能离线使用。',
    badge: (site) => `在线 · 会连接 ${site}`,
    consent: (host) =>
      `视频从 ${host} 加载，它会知道你的地址和你看的内容。其他内容不会离开这台设备。`,
    isolated: (site) =>
      `这个浏览器无法在本网站里显示 ${site} 的视频。请在那里打开视频，在这里边听边写。`,
    show: '显示',
    listenMic: '用麦克风',
    listeningNow: '正在听写，听到的新句子会出现在这里。',
    listenFailed: '听写停止了。麦克风可能正被占用或没有获得允许。',
    loadingListener: (percent) => `正在加载语音识别……${String(percent)}%`,
    allowedHere: '这台设备允许在线视频。你可以在“我的 → 设置”里关闭。',
    agree: '加载视频',
    link: '视频链接',
    linkLabel: 'YouTube 或哔哩哔哩链接',
    badLink: '这不是 YouTube 或哔哩哔哩的链接。',
    subtitles: '字幕',
    subtitlesDetail: '打开这个视频的 .srt 或 .vtt 文件。',
    listen: '边听边写',
    listenDetail: '播放时生成字幕：用麦克风（请把声音开大），或在电脑上用这个标签页的声音。',
    listenTab: '用这个标签页的声音',
    stopListening: '停止听写',
    openOutside: (site) => `在 ${site} 打开`,
    noLines: '还没有句子。请打开字幕或边听边写。',
    manual: '这里无法控制哔哩哔哩的播放：请自己播放，然后一句一句往下看。',
  },
};

const zhHant: ClipMessages = {
  list: {
    title: '短片',
    lead: '一句一句看的小場景、你自己的影片和錄音，還有你允許的網上影片。',
    scenes: '場景',
    find: '搜尋場景或人物',
    empty: '沒有結果，請更換名稱或語言。',
    cast: '角色',
    yourFiles: '製作學習短片',
    yourFilesDetail: '打開影片或錄音，在這部裝置上轉寫和翻譯。有字幕檔就不用聽寫。',
    online: '網上影片',
    onlineDetail: '一句一句學習 YouTube 或嗶哩嗶哩的影片：用字幕，或邊聽邊寫。',
    onlineBadge: '網上',
    lines: (count) => `${String(count)} 句`,
    done: '看過了',
    level: (level) => (level === 0 ? '粵語' : `HSK ${String(level)} 級`),
    shorts: '動畫短片',
    unitLink: '看一段場景',
  },
  player: {
    audio: '配音',
    play: '播放',
    pause: '暫停',
    restart: '從頭播放',
    autoplay: '自動連播',
    line: (at, total) => `第 ${String(at)} 句，共 ${String(total)} 句`,
    previous: '上一句',
    next: '下一句',
    replay: '重播這句',
    lines: '句子',
    slow: (rate) => `速度 ${String(rate)}×`,
    loop: '循環這句',
    translation: '隱藏翻譯',
    showTranslation: '顯示翻譯',
    save: (word) => `收藏 ${word}`,
    saved: (word) => `已收藏 ${word}`,
    noVoice: '這部裝置沒有這種語言的聲音，請一句一句跟著讀。',
    progress: '跳轉到指定句子',
    finished: '短片播完了。',
    nextClip: '下一個短片',
    allClips: '所有短片',
    xp: (xp) => `+${String(xp)} XP`,
    notFound: '這裏沒有短片。',
    scene: (title, speaker) => (speaker ? `${title}：${speaker}在說話` : title),
    keys: '按鍵：空白鍵播放，← → 換句，L 循環，S 放慢，T 隱藏翻譯。',
    controls: '短片控制',
  },
  file: {
    open: '打開影片或錄音',
    detail: '只留在這部裝置上。普通話、粵語或英語。請先裁剪到 5 分鐘、100 MB 以內。字幕限 1 MB。',
    subtitles: '字幕（可選）',
    subtitlesDetail: '同一段影片的 .srt 或 .vtt 檔，就不用聽寫了。',
    keep: '把檔案留在這部裝置上',
    keepDetail: '這樣不用再打開也能播放。會佔用儲存空間。',
    decoding: '正在讀取檔案……',
    listening: (percent) => `正在聽寫……${String(percent)}%`,
    translating: (done, total) => `正在翻譯第 ${String(done)} 句，共 ${String(total)} 句……`,
    tooLong: (minutes) => `這個檔案太長，這裏無法轉寫（超過 ${String(minutes)} 分鐘）。`,
    noSpeech: '這個檔案裏沒有找到語音。',
    failed: '無法讀取這個檔案。',
    needsModels: '轉寫要用翻譯器的語音識別，只需從本網站下載一次。',
    download: '下載',
    loadingModels: (percent) => `正在載入語音識別……${String(percent)}%`,
    part: (at, total) => `第 ${String(at)} 段，共 ${String(total)} 段`,
    reopen: '再次打開檔案來播放',
    reopenDetail: '轉寫保存了，檔案沒有保存。打開同一個檔案就能跟著播放。',
    remove: '刪除',
    translationMissing: '翻譯未載入',
    start: '產生學習短片',
    translate: '翻譯句子',
    translateDetail: '用翻譯器的模型；如果還沒有，會從本網站下載一次。',
    loadingTranslator: (percent) => `正在載入翻譯器……${String(percent)}%`,
    noLines: '這個字幕檔裏沒有找到帶時間的句子。',
    differentFile: '這不是轉寫過的那個檔案。',
    length: (minutes, parts) => `${String(minutes)} 分鐘 · ${String(parts)} 段`,
    kept: '已保存在這裏',
    parts: '分段',
    chooseAgain: '選擇其他檔案',
  },
  online: {
    title: '網上影片',
    off: '網上影片已關閉。打開後可以學習 YouTube 和嗶哩嗶哩的影片；影片來自那些網站，不是本網站。',
    turnOn: '允許網上影片',
    howTitle: '怎樣使用',
    how: [
      '貼上 YouTube 或嗶哩嗶哩的連結。',
      '每次都要你同意後，影片才會從那個網站載入。',
      '用字幕檔案（.srt 或 .vtt）逐句學習，或者在播放時讓語音辨識跟著聽。',
    ],
    meanwhile: '不打開它，手繪場景和你自己的影片、音訊檔案也都能離線使用。',
    badge: (site) => `網上 · 會連接 ${site}`,
    consent: (host) =>
      `影片從 ${host} 載入，它會知道你的地址和你看的內容。其他內容不會離開這部裝置。`,
    isolated: (site) =>
      `這個瀏覽器無法在本網站裏顯示 ${site} 的影片。請在那裏打開影片，在這裏邊聽邊寫。`,
    show: '顯示',
    listenMic: '用咪高峰',
    listeningNow: '正在聽寫，聽到的新句子會出現在這裏。',
    listenFailed: '聽寫停止了。咪高峰可能正被佔用或沒有獲得允許。',
    loadingListener: (percent) => `正在載入語音識別……${String(percent)}%`,
    allowedHere: '這部裝置允許網上影片。你可以在「我的 → 設定」裡關閉。',
    agree: '載入影片',
    link: '影片連結',
    linkLabel: 'YouTube 或嗶哩嗶哩連結',
    badLink: '這不是 YouTube 或嗶哩嗶哩的連結。',
    subtitles: '字幕',
    subtitlesDetail: '打開這段影片的 .srt 或 .vtt 檔。',
    listen: '邊聽邊寫',
    listenDetail: '播放時產生字幕：用咪高峰（請把聲音開大），或在電腦上用這個分頁的聲音。',
    listenTab: '用這個分頁的聲音',
    stopListening: '停止聽寫',
    openOutside: (site) => `在 ${site} 打開`,
    noLines: '還沒有句子。請打開字幕或邊聽邊寫。',
    manual: '這裏無法控制嗶哩嗶哩的播放：請自己播放，然後一句一句往下看。',
  },
};

export const CLIP_MESSAGES: Record<Locale, ClipMessages> = {
  en,
  'zh-Hans': zhHans,
  'zh-Hant': zhHant,
};

export function useClipMessages(): ClipMessages {
  return CLIP_MESSAGES[useLocale()];
}
