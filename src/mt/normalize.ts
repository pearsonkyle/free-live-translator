import { looksCantonese, type LanguageCode } from '../asr/language';

export { looksCantonese };

/**
 * Rewrites colloquial Cantonese (in Simplified characters, as SenseVoice
 * outputs it) into written Mandarin so that opus-mt-zh-en, which was trained
 * on Mandarin, can translate it. A word list, not a model: it fixes common
 * function words and everyday vocabulary and leaves everything else alone.
 * See docs/mt-eval.md for its measured effect.
 */

/** Shared Mandarin/Cantonese words containing characters that are rewritten below. */
const PROTECTED = [
  '关系',
  '联系',
  '系统',
  '系列',
  '体系',
  '维系',
  '中文系',
  '银河系',
  '食物',
  '食品',
  '食堂',
  '食谱',
  '饮食',
  '粮食',
  '美食',
  '食材',
  '食用',
  '零食',
  '素食',
  '饮料',
  '饮品',
  '饮用',
  '未来',
  '未必',
  '未知',
  '尚未',
  '从未',
  '未免',
  '未成年',
  '未曾',
  '并未',
  '电话',
  '说话',
  '对话',
  '笑话',
  '神话',
  '普通话',
  '广东话',
  '废话',
  '讲话',
  '的话',
  '听话',
  '话题',
  '话费',
  '银行',
  '行动',
  '行为',
  '旅行',
  '进行',
  '流行',
  '举行',
  '行业',
  '行李',
  '执行',
  '行政',
  '飞行',
  '不行',
  '行程',
  '自行车',
  '呢喃',
  '同意',
  '同时',
  '同样',
  '同事',
  '同学',
  '不同',
  '相同',
  '共同',
  '合同',
  '同情',
  '睇',
  '点心',
  '地点',
  '重点',
  '特点',
  '缺点',
  '优点',
  '观点',
  '起点',
  '终点',
  '一点',
  '有点',
  '快点',
  '慢点',
  '早点',
  '晚点',
  '几点',
  '点钟',
  '点半',
  '点击',
  '点头',
  '点菜',
  '点评',
  '倾向',
  '倾斜',
  '倾听',
  '返回',
  '往返',
  '靓丽',
  '的士高',
] as const;

/** Phrase rewrites, applied longest first. Multi-character entries come before single characters. */
const PHRASES: Record<string, string> = {
  // Politeness and fixed expressions
  唔好意思: '不好意思',
  唔该晒: '谢谢',
  多谢晒: '非常感谢',
  冇问题: '没问题',
  冇所谓: '无所谓',
  冇办法: '没办法',
  唔紧要: '没关系',
  唔使客气: '不用客气',
  早晨: '早上好',
  // Negation and questions
  可唔可以: '可不可以',
  要唔要: '要不要',
  系唔系: '是不是',
  好唔好: '好不好',
  得唔得: '行不行',
  识唔识: '会不会',
  知唔知: '知不知道',
  有冇: '有没有',
  唔好: '不要',
  唔使: '不用',
  唔系: '不是',
  唔知: '不知道',
  唔识: '不会',
  唔得: '不行',
  唔记得: '不记得',
  唔见咗: '不见了',
  点解: '为什么',
  点样: '怎么样',
  点算: '怎么办',
  做乜: '干什么',
  乜嘢: '什么',
  咩嘢: '什么',
  边度: '哪里',
  边个: '谁',
  边位: '哪位',
  几多: '多少',
  几时: '什么时候',
  几耐: '多久',
  // Pronouns and demonstratives
  我哋: '我们',
  你哋: '你们',
  佢哋: '他们',
  呢个: '这个',
  嗰个: '那个',
  呢度: '这里',
  嗰度: '那里',
  呢啲: '这些',
  嗰啲: '那些',
  呢份: '这份',
  呢几: '这几',
  喺度: '在这里',
  // Time
  而家: '现在',
  依家: '现在',
  今日: '今天',
  听日: '明天',
  寻日: '昨天',
  琴日: '昨天',
  朝早: '早上',
  晏昼: '下午',
  今晚: '今晚',
  头先: '刚才',
  啱啱: '刚刚',
  一阵: '一会儿',
  // Verbs and everyday vocabulary
  搞掂: '完成',
  食晏: '吃午饭',
  食饭: '吃饭',
  饮水: '喝水',
  饮茶: '喝茶',
  返嚟: '回来',
  返去: '回去',
  返工: '上班',
  放工: '下班',
  返学: '上学',
  返屋企: '回家',
  屋企: '家',
  塞车: '堵车',
  的士: '出租车',
  巴士: '公交车',
  合约: '合同',
  敏感: '过敏',
  落花生: '放花生',
  倾偈: '聊天',
  讲多次: '再说一次',
  讲下: '说一下',
  行下: '走走',
  行路: '走路',
  睇下: '看看',
  睇医生: '看医生',
  揾工: '找工作',
  俾钱: '付钱',
  识到: '认识',
  好明: '很明白',
  一齐: '一起',
  仲未: '还没',
  仲有: '还有',
  仲系: '还是',
  系咪: '是不是',
  多啲: '多点',
  平啲: '便宜点',
  快啲: '快点',
  慢啲: '慢点',
  好好多: '好很多',
  叫架: '叫辆',
  好靓: '很漂亮',
  好攰: '很累',
  肚饿: '肚子饿',
  瞓觉: '睡觉',
  唔得闲: '没空',
  得闲: '有空',
  后日: '后天',
  等阵: '等一下',
  咩名: '什么名字',
  件衫: '件衣服',
  太细: '太小',
  细个: '小的',
  // Single characters
  唔: '不',
  喺: '在',
  嘅: '的',
  咗: '了',
  佢: '他',
  冇: '没有',
  乜: '什么',
  咩: '吗',
  啲: '点',
  嘢: '东西',
  睇: '看',
  揾: '找',
  俾: '给',
  畀: '给',
  嚟: '来',
  攰: '累',
  靓: '漂亮',
  仲: '还',
  咁: '这么',
  噉: '这样',
  呢: '这',
  嗰: '那',
  哋: '们',
  系: '是',
  讲: '说',
  食: '吃',
  饮: '喝',
  呀: '啊',
  啦: '吧',
  喎: '哦',
  嘞: '了',
  㗎: '的',
};

const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const byLengthDesc = (a: string, b: string): number => b.length - a.length;

const PROTECTED_PATTERN = new RegExp(
  [...PROTECTED].sort(byLengthDesc).map(escapeRegExp).join('|'),
  'g',
);
const PHRASE_PATTERN = new RegExp(
  Object.keys(PHRASES).sort(byLengthDesc).map(escapeRegExp).join('|'),
  'g',
);

/** Private-use characters stand in for protected words while rewriting. */
const PLACEHOLDER_BASE = 0xe000;
const PLACEHOLDER_PATTERN = /[-]/g;

const PUNCTUATION = '，,。.！!？?；;';
const CLAUSE_END = `(?=[${PUNCTUATION}]|$)`;

/** Context rules that a plain word list cannot express, applied before the phrase table. */
const RULES: readonly [RegExp, string][] = [
  // 唔该 opening a question is "excuse me"; opening a request is "please"; alone it is "thanks".
  [/唔该晒/g, '谢谢'],
  [new RegExp(`唔该[，,]?(?=[^${PUNCTUATION}]+[？?])`, 'g'), '请问'],
  [new RegExp(`唔该[，,]?(?=[^${PUNCTUATION}])`, 'g'), '请'],
  [/唔该/g, '谢谢'],
  // Sentence-final 未 asks "yet?": 食咗饭未 → 吃了饭了吗.
  [new RegExp(`未${CLAUSE_END}`, 'g'), '了吗'],
  // "X 话 ..." meaning "X says": only after a person, to avoid 电话, 说话 etc.
  [/(我|你|佢|他|她|医生|老师|老板|妈妈|爸爸|人)话(?!题|费)/g, '$1说'],
  // Cantonese puts the recipient last: 俾杯水我 → 给我杯水.
  [new RegExp(`[俾畀]([^我你佢${PUNCTUATION}]{1,6})我${CLAUSE_END}`, 'g'), '给我$1'],
  // Cantonese puts 多啲 after the verb; Mandarin puts 多 before it.
  [/(休息|饮|喝|食|吃|讲|说|做|买|睇|看)多啲/g, '多$1啲'],
  // 好 + adjective as "very" in the 唔系好X pattern.
  [/唔系好明(?!白)/g, '不是很明白'],
  [/唔系好(?=[清熟识知])/g, '不是很'],
];

/** Rewrites Cantonese-specific words into Mandarin. Mandarin text passes through unchanged. */
export function normaliseCantonese(text: string): string {
  const kept: string[] = [];
  let out = text.replace(PLACEHOLDER_PATTERN, '').replace(PROTECTED_PATTERN, (word) => {
    kept.push(word);
    return String.fromCharCode(PLACEHOLDER_BASE + kept.length - 1);
  });
  for (const [pattern, replacement] of RULES) {
    out = out.replace(pattern, replacement);
  }
  out = out.replace(PHRASE_PATTERN, (match) => PHRASES[match] ?? match);
  return out.replace(
    PLACEHOLDER_PATTERN,
    (mark) => kept[mark.charCodeAt(0) - PLACEHOLDER_BASE] ?? '',
  );
}

/** Characters used in written Cantonese but essentially never in Mandarin. */
/**
 * The text to hand to the translator. Cantonese is normalised to Mandarin
 * first, whether the recogniser tagged it as Cantonese or the text itself
 * shows it (the tag is unreliable on short utterances, and typed text has none).
 */
export function prepareForTranslation(text: string, lang: LanguageCode | null): string {
  return lang === 'yue' || looksCantonese(text) ? normaliseCantonese(text) : text;
}

/** The reverse model sometimes opens polite requests with the telephone greeting 喂.
 * Preserve actual phone greetings and punctuation in numbers, URLs and English names. */
export function writtenChinese(source: string, translation: string): string {
  const request = /^\s*(?:hello|hi),?\s+(?:where|how|could|can|would|may|is there|do you)\b/iu.test(
    source,
  );
  const text = request ? translation.replace(/^喂[,，]\s*/u, '你好，') : translation;
  return text
    .replace(/(\p{Script=Han}),\s*(?=\p{Script=Han})/gu, '$1，')
    .replace(/(\p{Script=Han})\?$/u, '$1？')
    .replace(/(\p{Script=Han})!$/u, '$1！')
    .replace(/(\p{Script=Han})\.$/u, '$1。');
}
