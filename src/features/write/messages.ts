import { useLocale } from '../../i18n/context';
import type { Locale } from '../../i18n/locale';
import type { Direction } from '../../engines/writing/score';
import type { PadMode } from './model';

/** Text for writing practice and look-alike characters. */
export interface WriteMessages {
  title: string;
  pageTitle: (char: string) => string;
  lead: string;
  mode: string;
  modes: Record<PadMode, string>;
  modeDetail: Record<PadMode, string>;
  pad: (char: string) => string;
  undo: string;
  clear: string;
  check: string;
  hint: string;
  again: string;
  nextMode: string;
  showOrder: string;
  aboutChar: string;
  writeIt: string;
  strokeCount: (drawn: number, total: number) => string;
  guidedProgress: (done: number, total: number) => string;
  missed: string;
  hintShown: string;
  loading: string;
  noStrokes: string;
  scoreTitle: string;
  score: (score: number) => string;
  verdicts: { 1: string; 2: string; 3: string; 4: string };
  suggests: (rating: string) => string;
  ratings: { 1: string; 2: string; 3: string; 4: string };
  parts: { shape: string; order: string; direction: string; position: string; overlap: string };
  legend: { good: string; fair: string; poor: string };
  noTips: string;
  tips: {
    missing: (stroke: number) => string;
    extra: (drawn: number) => string;
    reversed: (stroke: number, direction: string) => string;
    order: (stroke: number, drawnAs: number) => string;
    shape: (stroke: number) => string;
    start: (stroke: number, move: string) => string;
    short: (stroke: number) => string;
    long: (stroke: number) => string;
    size: (bigger: boolean) => string;
  };
  /** How a stroke runs, for "Stroke 3 goes …". */
  directions: Record<Direction, string>;
  /** Where to move a stroke's start, for "Start stroke 2 …". */
  moves: Record<Direction, string>;
  saved: (xp: number) => string;
  card: {
    step: (at: number, total: number) => string;
    next: string;
    onPaper: string;
  };
  lookAlikes: {
    title: string;
    detail: string;
    graph: (char: string) => string;
    similarity: (percent: number) => string;
    none: string;
    needsPack: string;
    practise: string;
    drillTitle: string;
    drillLead: string;
    drillPrompt: (gloss: string) => string;
    drillDone: (right: number, total: number) => string;
    drillAgain: string;
    drillEmpty: string;
    pairs: string;
    /** Holding a character shows its reading and meaning. */
    holdHint: string;
    drillHold: string;
    /** After a right answer whose meaning the learner peeked at. */
    peeked: string;
  };
  search: {
    title: string;
    detail: string;
    pad: string;
    results: string;
    nothing: string;
    open: string;
  };
  recorder: {
    title: string;
    lead: string;
    save: string;
    copied: (count: number) => string;
  };
}

const en: WriteMessages = {
  title: 'Write',
  pageTitle: (char) => `Write ${char}`,
  lead: 'Write with a finger, a pen or the mouse. Your strokes are compared with the model: their shape, order, direction and place.',
  mode: 'How to write',
  modes: { trace: 'Trace', guided: 'Guided', free: 'From memory' },
  modeDetail: {
    trace: 'Write over the grey model, then check.',
    guided:
      'Write in any order. A missed stroke lights up for one second. Miss it again and it stays lit.',
    free: 'A blank square, scored when you check.',
  },
  pad: (char) => `Writing square for ${char}`,
  undo: 'Undo',
  clear: 'Clear',
  check: 'Check',
  hint: 'Hint',
  again: 'Write it again',
  nextMode: 'Try the next step',
  showOrder: 'Watch the stroke order',
  aboutChar: 'About this character',
  writeIt: 'Write it',
  strokeCount: (drawn, total) => `${String(drawn)} of ${String(total)} strokes`,
  guidedProgress: (done, total) =>
    `Stroke ${String(Math.min(done + 1, total))} of ${String(total)}`,
  missed: 'Not quite. Try that stroke again.',
  hintShown: 'Follow the highlight from the dot.',
  loading: 'Loading the strokes…',
  noStrokes:
    'There is no stroke data for this character here, so it cannot be scored. Download "Stroke order for every character" in Offline, or write it on paper.',
  scoreTitle: 'Your writing',
  score: (score) => `${String(score)} out of 100`,
  verdicts: { 1: 'Keep practising', 2: 'Getting there', 3: 'Good', 4: 'Excellent' },
  suggests: (rating) => `Suggested rating: ${rating}`,
  ratings: { 1: 'Again', 2: 'Hard', 3: 'Good', 4: 'Easy' },
  parts: {
    shape: 'Shape',
    order: 'Stroke order',
    direction: 'Direction',
    position: 'Placement',
    overlap: 'Overlap',
  },
  legend: { good: 'Good', fair: 'Close', poor: 'Look again' },
  noTips: 'Every stroke is in place.',
  tips: {
    missing: (stroke) => `Stroke ${String(stroke)} is missing.`,
    extra: (drawn) => `Your stroke ${String(drawn)} is not part of this character.`,
    reversed: (stroke, direction) => `Stroke ${String(stroke)} goes ${direction}.`,
    order: (stroke, drawnAs) =>
      `Stroke ${String(stroke)} came ${ordinal(drawnAs)} in your writing. Check the stroke order.`,
    shape: (stroke) => `Compare the shape of stroke ${String(stroke)} with the model.`,
    start: (stroke, move) => `Start stroke ${String(stroke)} ${move}.`,
    short: (stroke) => `Make stroke ${String(stroke)} longer.`,
    long: (stroke) => `Make stroke ${String(stroke)} shorter.`,
    size: (bigger) =>
      bigger ? 'Write bigger, filling the square.' : 'Write a little smaller, inside the square.',
  },
  directions: {
    right: 'from left to right',
    'down-right': 'from top left to bottom right',
    down: 'from top to bottom',
    'down-left': 'from top right to bottom left',
    left: 'from right to left',
    'up-left': 'from bottom right up to the left',
    up: 'from bottom to top',
    'up-right': 'from bottom left up to the right',
  },
  moves: {
    right: 'further right',
    'down-right': 'lower and further right',
    down: 'lower',
    'down-left': 'lower and further left',
    left: 'further left',
    'up-left': 'higher and further left',
    up: 'higher',
    'up-right': 'higher and further right',
  },
  saved: (xp) => `Saved. +${String(xp)} XP`,
  card: {
    step: (at, total) => `Character ${String(at)} of ${String(total)}`,
    next: 'Next character',
    onPaper: 'This word has no stroke data here: write it on paper, then show the answer.',
  },
  lookAlikes: {
    title: 'Look-alikes',
    detail: 'Characters with a similar shape. Tap one to compare.',
    graph: (char) => `Characters that look like ${char}; nearer and thicker lines mean more alike`,
    similarity: (percent) => `${String(percent)}% alike`,
    none: 'No close look-alikes.',
    needsPack:
      'For look-alikes of rarer characters, download "Look-alikes for every character" in Offline.',
    practise: 'Practise telling them apart',
    drillTitle: 'Look-alikes',
    drillLead:
      'Characters that are easy to mix up, side by side. Pick the one that matches the meaning.',
    drillPrompt: (gloss) => `Which one means "${gloss}"?`,
    drillDone: (right, total) => `${String(right)} of ${String(total)} right.`,
    drillAgain: 'Another round',
    drillEmpty: 'The look-alikes data is not in this build yet.',
    pairs: 'Mixed up often',
    holdHint: 'Hold one to see how it is said and what it means.',
    drillHold: 'Not sure? Hold a character to see how it is said and what it means.',
    peeked: 'You peeked at this one, so it does not count as right.',
  },
  search: {
    title: 'Draw to search',
    detail: 'Draw a character you cannot type. Stroke order does not matter here.',
    pad: 'Drawing square for searching',
    results: 'Closest characters',
    nothing: 'Draw a character to see the closest ones.',
    open: 'Open',
  },
  recorder: {
    title: 'Writing recorder',
    lead: 'For tuning the scorer: write characters and save the strokes as a JSON fixture.',
    save: 'Copy all as JSON',
    copied: (count) => `Copied ${String(count)} drawings.`,
  },
};

function ordinal(n: number): string {
  const tens = n % 100;
  const suffix =
    tens >= 11 && tens <= 13
      ? 'th'
      : n % 10 === 1
        ? 'st'
        : n % 10 === 2
          ? 'nd'
          : n % 10 === 3
            ? 'rd'
            : 'th';
  return `${String(n)}${suffix}`;
}

const zhHans: WriteMessages = {
  title: '写字',
  pageTitle: (char) => `写「${char}」`,
  lead: '用手指、笔或鼠标写。系统会把你的笔画和范字比较：形状、笔顺、方向和位置。',
  mode: '写法',
  modes: { trace: '描红', guided: '分步', free: '默写' },
  modeDetail: {
    trace: '照着灰色的范字描，写完再检查。',
    guided: '笔顺不限。写错时，最接近的笔画会亮一秒。再错一次就会一直亮到写对为止。',
    free: '空白格子，写完检查打分。',
  },
  pad: (char) => `「${char}」的书写格`,
  undo: '撤销',
  clear: '清除',
  check: '检查',
  hint: '提示',
  again: '再写一次',
  nextMode: '进入下一步',
  showOrder: '看笔顺',
  aboutChar: '关于这个字',
  writeIt: '练习书写',
  strokeCount: (drawn, total) => `已写 ${String(drawn)} 笔，共 ${String(total)} 笔`,
  guidedProgress: (done, total) =>
    `第 ${String(Math.min(done + 1, total))} 笔，共 ${String(total)} 笔`,
  missed: '不太对，再写一次这一笔。',
  hintShown: '从圆点开始，沿高亮笔画写。',
  loading: '正在载入笔画…',
  noStrokes:
    '这里没有这个字的笔画数据，所以无法打分。可以在「离线」里下载「所有汉字的笔顺」，或者在纸上写。',
  scoreTitle: '你的书写',
  score: (score) => `${String(score)} 分（满分 100）`,
  verdicts: { 1: '继续练习', 2: '快好了', 3: '不错', 4: '非常好' },
  suggests: (rating) => `建议评分：${rating}`,
  ratings: { 1: '重来', 2: '困难', 3: '良好', 4: '简单' },
  parts: { shape: '形状', order: '笔顺', direction: '方向', position: '位置', overlap: '重合' },
  legend: { good: '好', fair: '接近', poor: '再看看' },
  noTips: '每一笔的位置都对。',
  tips: {
    missing: (stroke) => `少了第 ${String(stroke)} 笔。`,
    extra: (drawn) => `你写的第 ${String(drawn)} 笔不属于这个字。`,
    reversed: (stroke, direction) => `第 ${String(stroke)} 笔应该${direction}写。`,
    order: (stroke, drawnAs) =>
      `第 ${String(stroke)} 笔你写成了第 ${String(drawnAs)} 笔，注意笔顺。`,
    shape: (stroke) => `对照范字，看看第 ${String(stroke)} 笔的形状。`,
    start: (stroke, move) => `第 ${String(stroke)} 笔起笔${move}。`,
    short: (stroke) => `第 ${String(stroke)} 笔写长一点。`,
    long: (stroke) => `第 ${String(stroke)} 笔写短一点。`,
    size: (bigger) => (bigger ? '字写大一点，写满格子。' : '字写小一点，写在格子里。'),
  },
  directions: {
    right: '从左到右',
    'down-right': '从左上到右下',
    down: '从上到下',
    'down-left': '从右上到左下',
    left: '从右到左',
    'up-left': '从右下到左上',
    up: '从下到上',
    'up-right': '从左下到右上',
  },
  moves: {
    right: '靠右一点',
    'down-right': '靠右下一点',
    down: '低一点',
    'down-left': '靠左下一点',
    left: '靠左一点',
    'up-left': '靠左上一点',
    up: '高一点',
    'up-right': '靠右上一点',
  },
  saved: (xp) => `已保存。+${String(xp)} XP`,
  card: {
    step: (at, total) => `第 ${String(at)} 个字，共 ${String(total)} 个`,
    next: '下一个字',
    onPaper: '这里没有这个词的笔画数据：先在纸上写，再看答案。',
  },
  lookAlikes: {
    title: '形近字',
    detail: '形状相似的字。点一个来比较。',
    graph: (char) => `和「${char}」相似的字；越近、线越粗，越相似`,
    similarity: (percent) => `相似度 ${String(percent)}%`,
    none: '没有很相似的字。',
    needsPack: '要查看生僻字的形近字，请在「离线」里下载「所有汉字的形近字」。',
    practise: '练习区分它们',
    drillTitle: '形近字',
    drillLead: '容易混淆的字放在一起。选出和意思相符的那个。',
    drillPrompt: (gloss) => `哪个字的意思是"${gloss}"？`,
    drillDone: (right, total) => `${String(total)} 题答对 ${String(right)} 题。`,
    drillAgain: '再来一轮',
    drillEmpty: '这个版本还没有形近字数据。',
    pairs: '常常混淆',
    holdHint: '按住一个字，可以看读音和意思。',
    drillHold: '不确定？按住一个字，可以看读音和意思。',
    peeked: '这题你看了提示，所以不算答对。',
  },
  search: {
    title: '手写查字',
    detail: '画出你打不出来的字。这里不看笔顺。',
    pad: '手写查字的格子',
    results: '最接近的字',
    nothing: '写一个字，就能看到最接近的字。',
    open: '打开',
  },
  recorder: {
    title: '书写记录器',
    lead: '用于调整评分：写字，然后把笔画存成 JSON。',
    save: '全部复制为 JSON',
    copied: (count) => `已复制 ${String(count)} 个字。`,
  },
};

const zhHant: WriteMessages = {
  ...zhHans,
  title: '寫字',
  pageTitle: (char) => `寫「${char}」`,
  lead: '用手指、筆或滑鼠寫。系統會把你的筆畫和範字比較：形狀、筆順、方向和位置。',
  mode: '寫法',
  modes: { trace: '描紅', guided: '分步', free: '默寫' },
  modeDetail: {
    trace: '照着灰色的範字描，寫完再檢查。',
    guided: '筆順不限。寫錯時，最接近的筆畫會亮一秒。再錯一次就會一直亮到寫對為止。',
    free: '空白格子，寫完檢查評分。',
  },
  pad: (char) => `「${char}」的書寫格`,
  undo: '復原',
  clear: '清除',
  check: '檢查',
  hint: '提示',
  again: '再寫一次',
  nextMode: '進入下一步',
  showOrder: '看筆順',
  aboutChar: '關於這個字',
  writeIt: '練習書寫',
  strokeCount: (drawn, total) => `已寫 ${String(drawn)} 筆，共 ${String(total)} 筆`,
  guidedProgress: (done, total) =>
    `第 ${String(Math.min(done + 1, total))} 筆，共 ${String(total)} 筆`,
  missed: '不太對，再寫一次這一筆。',
  hintShown: '從圓點開始，沿高亮筆畫寫。',
  loading: '正在載入筆畫…',
  noStrokes:
    '這裏沒有這個字的筆畫資料，所以無法評分。可以在「離線」下載「所有漢字的筆順」，或者在紙上寫。',
  scoreTitle: '你的書寫',
  score: (score) => `${String(score)} 分（滿分 100）`,
  verdicts: { 1: '繼續練習', 2: '快好了', 3: '不錯', 4: '非常好' },
  suggests: (rating) => `建議評分：${rating}`,
  ratings: { 1: '重來', 2: '困難', 3: '良好', 4: '簡單' },
  parts: { shape: '形狀', order: '筆順', direction: '方向', position: '位置', overlap: '重合' },
  legend: { good: '好', fair: '接近', poor: '再看看' },
  noTips: '每一筆的位置都對。',
  tips: {
    missing: (stroke) => `少了第 ${String(stroke)} 筆。`,
    extra: (drawn) => `你寫的第 ${String(drawn)} 筆不屬於這個字。`,
    reversed: (stroke, direction) => `第 ${String(stroke)} 筆應該${direction}寫。`,
    order: (stroke, drawnAs) =>
      `第 ${String(stroke)} 筆你寫成了第 ${String(drawnAs)} 筆，注意筆順。`,
    shape: (stroke) => `對照範字，看看第 ${String(stroke)} 筆的形狀。`,
    start: (stroke, move) => `第 ${String(stroke)} 筆起筆${move}。`,
    short: (stroke) => `第 ${String(stroke)} 筆寫長一點。`,
    long: (stroke) => `第 ${String(stroke)} 筆寫短一點。`,
    size: (bigger) => (bigger ? '字寫大一點，寫滿格子。' : '字寫小一點，寫在格子裏。'),
  },
  directions: {
    right: '從左到右',
    'down-right': '從左上到右下',
    down: '從上到下',
    'down-left': '從右上到左下',
    left: '從右到左',
    'up-left': '從右下到左上',
    up: '從下到上',
    'up-right': '從左下到右上',
  },
  moves: {
    right: '靠右一點',
    'down-right': '靠右下一點',
    down: '低一點',
    'down-left': '靠左下一點',
    left: '靠左一點',
    'up-left': '靠左上一點',
    up: '高一點',
    'up-right': '靠右上一點',
  },
  saved: (xp) => `已儲存。+${String(xp)} XP`,
  card: {
    step: (at, total) => `第 ${String(at)} 個字，共 ${String(total)} 個`,
    next: '下一個字',
    onPaper: '這裏沒有這個詞的筆畫資料：先在紙上寫，再看答案。',
  },
  lookAlikes: {
    title: '形近字',
    detail: '形狀相似的字。點一個來比較。',
    graph: (char) => `和「${char}」相似的字；越近、線越粗，越相似`,
    similarity: (percent) => `相似度 ${String(percent)}%`,
    none: '沒有很相似的字。',
    needsPack: '要查看罕用字的形近字，請在「離線」下載「所有漢字的形近字」。',
    practise: '練習分辨它們',
    drillTitle: '形近字',
    drillLead: '容易混淆的字放在一起。選出和意思相符的那個。',
    drillPrompt: (gloss) => `哪個字的意思是「${gloss}」？`,
    drillDone: (right, total) => `${String(total)} 題答對 ${String(right)} 題。`,
    drillAgain: '再來一輪',
    drillEmpty: '這個版本還沒有形近字資料。',
    pairs: '常常混淆',
    holdHint: '按住一個字，可以看讀音和意思。',
    drillHold: '不確定？按住一個字，可以看讀音和意思。',
    peeked: '這題你看了提示，所以不算答對。',
  },
  search: {
    title: '手寫查字',
    detail: '畫出你打不出來的字。這裏不看筆順。',
    pad: '手寫查字的格子',
    results: '最接近的字',
    nothing: '寫一個字，就能看到最接近的字。',
    open: '打開',
  },
  recorder: {
    title: '書寫記錄器',
    lead: '用於調整評分：寫字，然後把筆畫存成 JSON。',
    save: '全部複製為 JSON',
    copied: (count) => `已複製 ${String(count)} 個字。`,
  },
};

export const WRITE_MESSAGES: Record<Locale, WriteMessages> = {
  en,
  'zh-Hans': zhHans,
  'zh-Hant': zhHant,
};

export function useWriteMessages(): WriteMessages {
  return WRITE_MESSAGES[useLocale()];
}
