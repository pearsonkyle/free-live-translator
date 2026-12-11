import { jyutpingTone } from '../romanise/jyutping';
import { readSyllable } from '../romanise/pinyin';

/**
 * Comparing what the learner was asked to say with what the speech
 * recogniser heard: an edit-distance alignment of the characters, then, for
 * each character heard differently, what differs in its sound (the tone,
 * the initial consonant or the final).
 */

export type AlignOp =
  | { kind: 'correct'; target: string; heard: string; at: number }
  | { kind: 'substituted'; target: string; heard: string; at: number }
  | { kind: 'missing'; target: string; at: number }
  /** Heard but not asked for; `at` is the target position it came before. */
  | { kind: 'extra'; heard: string; at: number };

const HAN = /\p{Script=Han}/u;

const DIGITS = '〇一二三四五六七八九';

/** Numbers the recogniser writes in digits, read out in characters: "25" → "二十五". */
function numberInChars(digits: string): string {
  const value = Number(digits);
  if (!Number.isInteger(value) || value >= 100 || digits.length > 2) {
    return Array.from(digits, (digit) => DIGITS[Number(digit)] ?? '').join('');
  }
  if (value < 10) {
    return DIGITS[value] ?? '';
  }
  const tens = Math.floor(value / 10);
  const ones = value % 10;
  return `${tens === 1 ? '' : (DIGITS[tens] ?? '')}十${ones === 0 ? '' : (DIGITS[ones] ?? '')}`;
}

/** The characters to compare: Chinese characters only, numbers in characters. */
export function speechChars(text: string): string[] {
  return Array.from(text.replace(/[0-9]+/g, numberInChars)).filter((char) => HAN.test(char));
}

/** What putting one character in place of another costs, by default: a little less than leaving one out and adding one. */
const CHANGE = 1.5;

/**
 * Edit-distance alignment of two character lists. Leaving out or adding a
 * character costs 1; a change costs `change(a, b)` (at most 2), so that
 * characters that sound alike pair up rather than ones that happen to sit
 * at the same place.
 */
export function alignChars(
  target: readonly string[],
  heard: readonly string[],
  change: (a: string, b: string) => number = () => CHANGE,
): AlignOp[] {
  const n = target.length;
  const m = heard.length;
  const swap = (a: string, b: string): number => (a === b ? 0 : Math.min(2, change(a, b)));
  const cost: number[][] = Array.from({ length: n + 1 }, (_, i) =>
    Array.from({ length: m + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)),
  );
  for (let i = 1; i <= n; i += 1) {
    for (let j = 1; j <= m; j += 1) {
      const row = cost[i] ?? [];
      row[j] = Math.min(
        (cost[i - 1]?.[j - 1] ?? 0) + swap(target[i - 1] ?? '', heard[j - 1] ?? ''),
        (cost[i - 1]?.[j] ?? 0) + 1,
        (row[j - 1] ?? 0) + 1,
      );
    }
  }
  const ops: AlignOp[] = [];
  let i = n;
  let j = m;
  // Walking back from the end: an exact match first; then, between equally
  // cheap choices, a character left out (learners trail off at the end of a
  // line) before a character changed.
  const close = (a: number, b: number): boolean => Math.abs(a - b) < 1e-9;
  while (i > 0 || j > 0) {
    const here = cost[i]?.[j] ?? 0;
    const t = target[i - 1] ?? '';
    const h = heard[j - 1] ?? '';
    const diagonal = i > 0 && j > 0 && close(here, (cost[i - 1]?.[j - 1] ?? 0) + swap(t, h));
    if (diagonal && t === h) {
      ops.push({ kind: 'correct', target: t, heard: h, at: i - 1 });
      i -= 1;
      j -= 1;
    } else if (i > 0 && close(here, (cost[i - 1]?.[j] ?? 0) + 1)) {
      ops.push({ kind: 'missing', target: t, at: i - 1 });
      i -= 1;
    } else if (diagonal) {
      ops.push({ kind: 'substituted', target: t, heard: h, at: i - 1 });
      i -= 1;
      j -= 1;
    } else {
      ops.push({ kind: 'extra', heard: h, at: i });
      j -= 1;
    }
  }
  return ops.reverse();
}

export interface SoundParts {
  initial: string;
  final: string;
  tone: number;
}

const PINYIN_INITIALS = [
  'zh',
  'ch',
  'sh',
  'b',
  'p',
  'm',
  'f',
  'd',
  't',
  'n',
  'l',
  'g',
  'k',
  'h',
  'j',
  'q',
  'x',
  'r',
  'z',
  'c',
  's',
];

/** y- and w- spellings as the finals they stand for: "you" → "iu", "wei" → "ui". */
const GLIDES: Record<string, string> = {
  yi: 'i',
  ya: 'ia',
  ye: 'ie',
  yao: 'iao',
  you: 'iu',
  yan: 'ian',
  yin: 'in',
  yang: 'iang',
  ying: 'ing',
  yong: 'iong',
  yu: 'ü',
  yue: 'üe',
  yuan: 'üan',
  yun: 'ün',
  wu: 'u',
  wa: 'ua',
  wo: 'uo',
  wai: 'uai',
  wei: 'ui',
  wan: 'uan',
  wen: 'un',
  wang: 'uang',
  weng: 'ueng',
};

/** A pinyin syllable, marked or numbered, as initial, final and tone (5 for neutral). */
export function pinyinParts(syllable: string): SoundParts | null {
  const { base, tone } = readSyllable(syllable.toLowerCase());
  if (!/^[a-zü]+$/.test(base)) {
    return null;
  }
  const glide = GLIDES[base];
  if (glide) {
    return { initial: '', final: glide, tone };
  }
  const initial = PINYIN_INITIALS.find((candidate) => base.startsWith(candidate)) ?? '';
  let final = base.slice(initial.length);
  // ju, qu, xu are written with u but said with ü.
  if ('jqx'.includes(initial) && initial !== '' && final.startsWith('u')) {
    final = `ü${final.slice(1)}`;
  }
  return { initial, final, tone };
}

const JYUTPING_INITIALS = [
  'gw',
  'kw',
  'ng',
  'b',
  'p',
  'm',
  'f',
  'd',
  't',
  'n',
  'l',
  'g',
  'k',
  'h',
  'z',
  'c',
  's',
  'j',
  'w',
];

/** A Jyutping syllable as initial, final and tone: "gwong2" → gw + ong, 2. */
export function jyutpingParts(syllable: string): SoundParts | null {
  const text = syllable.trim().toLowerCase();
  const tone = jyutpingTone(text);
  const letters = text.replace(/[1-6]$/, '');
  if (tone === null || !/^[a-z]+$/.test(letters)) {
    return null;
  }
  // m and ng can be whole syllables (唔 m4, 五 ng5).
  if (letters === 'm' || letters === 'ng') {
    return { initial: '', final: letters, tone };
  }
  const initial =
    JYUTPING_INITIALS.find(
      (candidate) => letters.startsWith(candidate) && letters.length > candidate.length,
    ) ?? '';
  return { initial, final: letters.slice(initial.length), tone };
}

/**
 * What differs between the sound asked for and the sound heard: just the
 * tone, the initial, the final, or more than one; null when they sound the
 * same (the recogniser wrote a different character for the same sound).
 */
export type Difference = 'tone' | 'initial' | 'final' | 'sound';

export function soundDifference(target: SoundParts, heard: SoundParts): Difference | null {
  const initial = target.initial !== heard.initial;
  const final = target.final !== heard.final;
  const tone = target.tone !== heard.tone && target.tone !== 5 && heard.tone !== 5;
  if (!initial && !final) {
    return tone ? 'tone' : null;
  }
  if (initial && final) {
    return 'sound';
  }
  return initial ? 'initial' : 'final';
}

export interface CharResult {
  char: string;
  /** right: heard as asked, or as another character with the same sound. */
  status: 'right' | 'different' | 'missing';
  heard: string | null;
  difference: Difference | null;
}

export interface ShadowResult {
  chars: CharResult[];
  extra: string[];
  /** Characters right ÷ characters asked for, 0–1. */
  score: number;
}

export interface ShadowOptions {
  /** The sound of each target character, as the lesson gives it. */
  targetSounds: readonly (string | null)[];
  /** The usual sound of any character (for what was heard). */
  soundOf: (char: string) => string | null;
  system: 'pinyin' | 'jyutping';
}

/** Scores a recording of a line by what the recogniser heard. */
export function compareSpeech(target: string, heard: string, options: ShadowOptions): ShadowResult {
  const wanted = speechChars(target);
  const parts = options.system === 'pinyin' ? pinyinParts : jyutpingParts;
  const partsOf = (char: string, at: number | null): SoundParts | null => {
    const sound = (at === null ? null : options.targetSounds[at]) ?? options.soundOf(char);
    return sound ? parts(sound) : null;
  };
  // Changes between characters that sound alike cost less, so they pair up.
  const wantedParts = wanted.map((char, i) => partsOf(char, i));
  const heardChars = speechChars(heard);
  const ops = alignChars(wanted, heardChars, (a, b) => {
    const own = wantedParts[wanted.indexOf(a)] ?? null;
    const other = partsOf(b, null);
    if (!own || !other) {
      return CHANGE;
    }
    const difference = soundDifference(own, other);
    return difference === null
      ? 0.1
      : difference === 'tone'
        ? 0.6
        : difference === 'sound'
          ? CHANGE
          : 1;
  });
  const chars: CharResult[] = wanted.map((char) => ({
    char,
    status: 'missing',
    heard: null,
    difference: null,
  }));
  const extra: string[] = [];
  for (const op of ops) {
    if (op.kind === 'extra') {
      extra.push(op.heard);
      continue;
    }
    const result = chars[op.at];
    if (!result) {
      continue;
    }
    if (op.kind === 'correct') {
      result.status = 'right';
      result.heard = op.heard;
    } else if (op.kind === 'substituted') {
      result.heard = op.heard;
      const a = wantedParts[op.at] ?? null;
      const b = partsOf(op.heard, null);
      const difference = a && b ? soundDifference(a, b) : 'sound';
      result.status = difference === null ? 'right' : 'different';
      result.difference = difference;
    }
  }
  const right = chars.filter((char) => char.status === 'right').length;
  return { chars, extra, score: wanted.length === 0 ? 0 : right / wanted.length };
}
