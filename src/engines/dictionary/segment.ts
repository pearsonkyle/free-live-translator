import type { Dictionary } from './dictionary';
import type { WordEntry } from './types';

export interface Token {
  text: string;
  /** Offset in the original text, in UTF-16 code units. */
  start: number;
  /** True for Chinese characters; punctuation, Latin text and spaces are false. */
  han: boolean;
  /** The word's usual reading, or null for unknown characters and non-Chinese text. */
  entry: WordEntry | null;
}

const HAN = /\p{Script=Han}/u;

/** Unknown characters score as if seen this rarely, so known words win. */
const UNKNOWN_FREQUENCY = 0.5;
/** Words in the dictionary but not in the frequency list still beat a split into rare parts. */
const UNSEEN_FREQUENCY = 1;

/**
 * Splits a run of Chinese characters into words, choosing the split with the
 * highest product of word probabilities (the approach of jieba), so that
 * "我们在银行工作" reads as 我们 在 银行 工作.
 */
function segmentHan(chars: string[], dictionary: Dictionary): string[] {
  const n = chars.length;
  const logTotal = Math.log(Math.max(dictionary.total, 1));
  const best = new Array<number>(n + 1).fill(-Infinity);
  const next = new Array<number>(n + 1).fill(n);
  best[n] = 0;
  for (let i = n - 1; i >= 0; i -= 1) {
    let word = '';
    const limit = Math.min(n, i + dictionary.maxLength);
    for (let j = i; j < limit; j += 1) {
      word += chars[j] ?? '';
      const known = dictionary.has(word);
      if (!known && j > i) {
        continue;
      }
      const frequency = known
        ? Math.max(dictionary.frequency(word), UNSEEN_FREQUENCY)
        : UNKNOWN_FREQUENCY;
      const score = Math.log(frequency) - logTotal + (best[j + 1] ?? -Infinity);
      if (score > (best[i] ?? -Infinity)) {
        best[i] = score;
        next[i] = j + 1;
      }
    }
  }
  const words: string[] = [];
  for (let i = 0; i < n; i = next[i] ?? n) {
    words.push(chars.slice(i, next[i]).join(''));
  }
  return words;
}

/** Resolve common grammatical uses only when the dictionary contains that sense.
 * Keep the full entry so the meaning and pronunciation follow the same choice. */
function contextualEntry(text: string, word: string, offset: number, dictionary: Dictionary) {
  const usual = dictionary.first(word);
  if (!usual || word.length !== 1) return usual;
  const before = text[offset - 1] ?? '';
  const after = text[offset + 1] ?? '';
  switch (usual.simplified) {
    case '只':
      if (/[一两兩二三四五六七八九十几幾每那这這]/u.test(before))
        return (
          dictionary.lookup(word).find((e) => e.traditional === '隻' && e.pinyin === 'zhi1') ??
          usual
        );
      break;
    case '种':
      if (/[花树樹菜草田]/u.test(after) && !/[一两兩几幾各那这這]/u.test(before))
        return dictionary.lookup(word).find((e) => e.pinyin === 'zhong4') ?? usual;
      break;
    case '过':
      if (/[去吃听聽见見试試想看]/u.test(before) && !/[来來去河桥橋路年]/u.test(after))
        return dictionary.lookup(word).find((e) => e.pinyin === 'guo5') ?? usual;
      break;
    case '得':
      if (/[过過]/u.test(before) && text.startsWith('怎', offset + 1))
        return dictionary.lookup(word).find((e) => e.pinyin === 'de5') ?? usual;
      if (/[打跑跳练練说說画畫做睡教吃儿兒]/u.test(before) && /[很好快不越最非更]/u.test(after))
        return dictionary.lookup(word).find((e) => e.pinyin === 'de5') ?? usual;
      break;
    case '地':
      if (/[心慢兴興]/u.test(before) && /[唱挑说說]/u.test(after))
        return dictionary.lookup(word).find((e) => e.pinyin === 'de5') ?? usual;
      break;
    case '长':
      if (before === '多' && /[时時]/u.test(after))
        return dictionary.lookup(word).find((e) => e.pinyin === 'chang2') ?? usual;
      break;
  }
  return usual;
}

/** Splits text into words and the pieces between them. */
export function segment(text: string, dictionary: Dictionary): Token[] {
  const tokens: Token[] = [];
  let offset = 0;
  // Runs of Chinese characters, and everything else one run at a time.
  for (const run of text.match(/\p{Script=Han}+|[^\p{Script=Han}]+/gu) ?? []) {
    if (HAN.test(run)) {
      for (const word of segmentHan(Array.from(run), dictionary)) {
        tokens.push({
          text: word,
          start: offset,
          han: true,
          entry: contextualEntry(text, word, offset, dictionary),
        });
        offset += word.length;
      }
    } else {
      tokens.push({ text: run, start: offset, han: false, entry: null });
      offset += run.length;
    }
  }
  return tokens;
}

/** Sentences, each ending with its punctuation, for reading aloud one at a time. */
export function sentences(text: string): { text: string; start: number }[] {
  const out: { text: string; start: number }[] = [];
  const pattern = /[^。！？!?；;\n]+[。！？!?；;]*[」』”’"）)]*|\n+/g;
  for (const match of text.matchAll(pattern)) {
    if (match[0].trim() !== '') {
      out.push({ text: match[0], start: match.index });
    }
  }
  return out;
}
