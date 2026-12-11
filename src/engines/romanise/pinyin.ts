/**
 * Pinyin as CC-CEDICT writes it ("zhong1 guo2", "nu:3", "r5") and as people
 * read it ("zhōng guó", "nǚ", "r"). Tone 5 is the neutral tone.
 */

export type Tone = 1 | 2 | 3 | 4 | 5;

export interface Syllable {
  /** Letters without the tone, ü written as ü. */
  base: string;
  tone: Tone;
}

const MARKS: Record<string, readonly [string, string, string, string]> = {
  a: ['ā', 'á', 'ǎ', 'à'],
  e: ['ē', 'é', 'ě', 'è'],
  i: ['ī', 'í', 'ǐ', 'ì'],
  o: ['ō', 'ó', 'ǒ', 'ò'],
  u: ['ū', 'ú', 'ǔ', 'ù'],
  ü: ['ǖ', 'ǘ', 'ǚ', 'ǜ'],
  A: ['Ā', 'Á', 'Ǎ', 'À'],
  E: ['Ē', 'É', 'Ě', 'È'],
  O: ['Ō', 'Ó', 'Ǒ', 'Ò'],
};

/** Marked vowel → [plain vowel, tone]. */
const UNMARK = new Map<string, [string, Tone]>();
for (const [vowel, marks] of Object.entries(MARKS)) {
  marks.forEach((mark, i) => {
    UNMARK.set(mark, [vowel, (i + 1) as Tone]);
  });
}

/** "zhong1" → { base: "zhong", tone: 1 }; "nu:3" and "nv3" → "nü". A syllable with no number is neutral. */
export function parseSyllable(text: string): Syllable {
  const match = /^(.*?)([1-5])?$/.exec(text.trim());
  const letters = (match?.[1] ?? '').replace(/u:|v/g, 'ü').replace(/U:|V/g, 'Ü');
  const tone = Number(match?.[2] ?? '5') as Tone;
  return { base: letters, tone };
}

/** Where the tone mark goes: a or e; the o of ou; otherwise the last vowel. */
function markIndex(base: string): number {
  const lower = base.toLowerCase();
  for (const vowel of ['a', 'e']) {
    const at = lower.indexOf(vowel);
    if (at >= 0) {
      return at;
    }
  }
  const ou = lower.indexOf('ou');
  if (ou >= 0) {
    return ou;
  }
  for (let i = lower.length - 1; i >= 0; i -= 1) {
    if ('iouü'.includes(lower[i] ?? '')) {
      return i;
    }
  }
  return -1;
}

/** "zhong1" → "zhōng"; neutral and unknown syllables keep their letters. */
export function markSyllable(text: string): string {
  const { base, tone } = parseSyllable(text);
  if (tone === 5) {
    return base;
  }
  const at = markIndex(base);
  const vowel = base[at];
  const marks = vowel === undefined ? undefined : MARKS[vowel];
  if (at < 0 || !marks) {
    return base;
  }
  return base.slice(0, at) + (marks[tone - 1] ?? '') + base.slice(at + 1);
}

/** CEDICT pinyin → one marked syllable per character slot. */
export function markedSyllables(pinyin: string): string[] {
  return pinyin
    .split(/\s+/)
    .filter(Boolean)
    .map((syllable) => (/[a-zü:]/i.test(syllable) ? markSyllable(syllable) : syllable));
}

/** "gong1 zuo4" → "gōngzuò", the way a word is written in running pinyin. */
export function markedWord(pinyin: string): string {
  return markedSyllables(pinyin).join('');
}

/**
 * A syllable written either way: "hǎo" and "hao3" both → { base: "hao", tone: 3 };
 * "lü4" and "lǜ" → "lü".
 */
export function readSyllable(text: string): Syllable {
  const trimmed = text.trim();
  if (/[1-5]$/.test(trimmed)) {
    return parseSyllable(trimmed);
  }
  let tone: Tone = 5;
  let base = '';
  for (const char of trimmed) {
    const unmarked = UNMARK.get(char);
    if (unmarked) {
      base += unmarked[0];
      tone = unmarked[1];
    } else {
      base += char;
    }
  }
  return parseSyllable(`${base.replace(/u:|v/g, 'ü')}${tone === 5 ? '' : String(tone)}`);
}

export function toneOf(text: string): Tone {
  return parseSyllable(text).tone;
}

/**
 * A search key: lower case, no tones, no spaces or apostrophes, ü as v.
 * "Zhōng guó", "zhong1guo2" and "zhongguo" all become "zhongguo".
 */
export function searchKey(text: string): string {
  let out = '';
  for (const ch of text.normalize('NFC').toLowerCase().replace(/u:/g, 'v')) {
    const unmarked = UNMARK.get(ch);
    if (unmarked) {
      out += unmarked[0] === 'ü' ? 'v' : unmarked[0];
    } else if (ch === 'ü') {
      out += 'v';
    } else if (/[a-z]/.test(ch)) {
      out += ch;
    }
  }
  return out;
}

/** True if the text could be pinyin typed in a search box (letters, tone numbers, marks). */
export function looksLikePinyin(text: string): boolean {
  const trimmed = text.trim();
  return trimmed !== '' && /^[a-zA-ZüÜāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ:1-5\s']+$/.test(trimmed);
}
