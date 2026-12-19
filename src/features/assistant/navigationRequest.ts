import type { PageName } from '../../ai/toolspec';

type Destination =
  | { name: 'navigate'; args: { page: PageName; word?: string } }
  | { name: 'open_lesson' | 'start_talk'; args: Record<string, never> };
const screens: [PageName, RegExp][] = [
  [
    'clips',
    /^(?:(?:(?:anime|video|animated) )?(?:clips|shorts|videos)|(?:动画|動畫)?(?:视频|影片|短片|片段))$/iu,
  ],
  ['review', /^(?:flashcard )?review$|^(?:复习|複習)$/iu],
  ['speak', /^(?:pronunciation|speaking|(?:发音|發音)(?:练习|練習)?)$/iu],
  ['tones', /^(?:tones?|tone practice|声调练习|聲調練習)$/iu],
  ['dictionary', /^(?:dictionary|词典|詞典|字典)$/iu],
  ['learn', /^(?:lessons|courses|课程|課程)$/iu],
  ['notes', /^(?:study notes|notes|笔记|筆記)$/iu],
  ['settings', /^(?:settings|设置|設定)$/iu],
  ['offline', /^(?:offline library|离线资源|離線資源)$/iu],
  ['interactive', /^(?:interactive pages?|互动课堂|互動課堂)$/iu],
  ['feed', /^(?:for you|推荐|推薦)$/iu],
  ['translate', /^(?:translator|translation|翻译|翻譯)$/iu],
];
// Listing scenarios opens the practice library. Starting a particular
// scenario, asking for recommendations and discussing a chat need context.
function listsConversations(text: string): boolean {
  const english =
    /^(?:please )?(?:list|show(?: me)?|open|go to|take me to) (?:(?:the|a) )?(?:list of )?(?:(?:speaking )?practice conversations|conversation (?:drills|exercises|practice list)|speaking practice scenarios)$/iu;
  const chinese =
    /^(?:[请請]|[帮幫]我)?(?:列出|打[开開]|[显顯]示|[带帶]我去看)(?:[对對][话話][练練][习習](?:列表|清[单單]|目[录錄])?|口[语語][练練][习習](?:列表|清[单單]|目[录錄]))$/u;
  return english.test(text) || chinese.test(text);
}

/** Only a complete, explicit request to move within the app. No saves, quizzes or writes. */
export function navigationRequest(
  question: string,
  disabled: readonly string[],
): Destination | undefined {
  const text = question
    .trim()
    .replace(/[.!。！]$/u, '')
    .trim();
  const goal = /^我想[练練][习習]?(声调|聲調|发音|發音|对话|對話|口语|口語)[,，]\s*(.+)$/u.exec(
    text,
  );
  if (goal?.[1] && goal[2]) {
    // Only the second clause may request navigation, and it must agree with the goal.
    const destination = explicitRequest(goal[2], disabled);
    if (/^(?:对话|對話|口语|口語)$/u.test(goal[1]))
      return destination?.name === 'start_talk' ? destination : undefined;
    const page = /^(?:声调|聲調)$/u.test(goal[1]) ? 'tones' : 'speak';
    return destination?.name === 'navigate' && destination.args.page === page
      ? destination
      : undefined;
  }
  return explicitRequest(text, disabled);
}

function explicitRequest(text: string, disabled: readonly string[]): Destination | undefined {
  if (
    !disabled.includes('open_lesson') &&
    /^(?:(?:please )?(?:open|continue|start|resume)(?: my| the)? next lesson|(?:请|請)?(?:打开|打開|继续|繼續|开始|開始)下一(?:课|課|节课|節課))$/iu.test(
      text,
    )
  )
    return { name: 'open_lesson', args: {} };
  if (!disabled.includes('start_talk') && listsConversations(text))
    return { name: 'start_talk', args: {} };
  if (disabled.includes('navigate')) return;
  const word =
    /^(?:(?:show me how to write|practi[cs]e writing|show (?:me )?the stroke order for) (?:the character )?|(?:我想)?(?:练习写|練習寫|看笔顺|看筆順))([\p{Script=Han}])$/iu.exec(
      text,
    )?.[1];
  if (word) return { name: 'navigate', args: { page: 'write', word } };
  const topic =
    /^(?:please )?(?:open|show me|go to|take me to) (?:(?:my|the) )?(.+?)(?: page| screen)?$/iu.exec(
      text,
    )?.[1] ??
    /^(?:请|請|帮我|幫我)?(?:打开|打開|带我去看|帶我去看|带我去|帶我去)(.+?)(?:页面|頁面|页|頁)?$/u.exec(
      text,
    )?.[1];
  if (!topic) return;
  const page = screens.find(([, pattern]) => pattern.test(topic))?.[0];
  if (page) return { name: 'navigate', args: { page } };
}
