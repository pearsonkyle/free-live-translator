import { jyutpingSyllables, jyutpingTone } from '../romanise/jyutping';
import { markSyllable, parseSyllable, searchKey, type Tone } from '../romanise/pinyin';

/**
 * Checking typed romanisation. Letters must match; tones may be typed as
 * numbers ("dian4nao3") or marks ("diànnǎo"). Leaving the tones out is
 * accepted but noted, since the word was nearly right.
 */

export type TypedResult = 'right' | 'toneless' | 'tones' | 'wrong';

const MARKED: Record<string, Tone> = {};
for (const [letters, tone] of [
  ['āēīōūǖĀĒŌ', 1],
  ['áéíóúǘÁÉÓ', 2],
  ['ǎěǐǒǔǚǍĚǑ', 3],
  ['àèìòùǜÀÈÒ', 4],
] as const) {
  for (const letter of letters) {
    MARKED[letter] = tone;
  }
}

/** The tones written in typed pinyin, in order, numbers or marks; neutral tones left out. */
export function typedTones(text: string): number[] {
  const tones: number[] = [];
  for (const ch of text.normalize('NFC')) {
    const marked = MARKED[ch];
    if (marked !== undefined) {
      tones.push(marked);
    } else if (/[1-4]/.test(ch)) {
      tones.push(Number(ch));
    }
  }
  return tones;
}

/** Tones of CEDICT pinyin, neutral left out: "ma1 ma5" → [1]. */
function pinyinTones(pinyin: string): number[] {
  return pinyin
    .split(/\s+/)
    .filter(Boolean)
    .map((syllable) => parseSyllable(syllable).tone)
    .filter((tone) => tone !== 5);
}

export function checkPinyin(typed: string, expected: string): TypedResult {
  if (searchKey(typed) !== searchKey(expected) || searchKey(typed) === '') {
    return 'wrong';
  }
  const tones = typedTones(typed);
  if (tones.length === 0) {
    return 'toneless';
  }
  const want = pinyinTones(expected);
  return tones.length === want.length && tones.every((tone, i) => tone === want[i])
    ? 'right'
    : 'tones';
}

export function checkJyutping(typed: string, expected: string): TypedResult {
  const letters = (value: string): string => value.toLowerCase().replace(/[^a-z]/g, '');
  const digits = (value: string): string => value.replace(/[^1-6]/g, '');
  if (letters(typed) === '' || letters(typed) !== letters(expected)) {
    return 'wrong';
  }
  const tones = digits(typed);
  if (tones === '') {
    return 'toneless';
  }
  return tones === digits(expected) ? 'right' : 'tones';
}

/** The same syllables with other tones, for "pick the right reading": marked pinyin. */
export function pinyinVariants(pinyin: string, count: number, random: () => number): string[] {
  const syllables = pinyin.split(/\s+/).filter(Boolean).map(parseSyllable);
  const show = (tones: number[]): string =>
    syllables.map((s, i) => markSyllable(`${s.base}${String(tones[i] ?? 5)}`)).join(' ');
  const original = syllables.map((s) => s.tone as number);
  return variants(original, [1, 2, 3, 4], count, random, show, 5);
}

/** The same syllables with other tones: Jyutping. */
export function jyutpingVariants(jyutping: string, count: number, random: () => number): string[] {
  const syllables = jyutpingSyllables(jyutping);
  const bases = syllables.map((s) => s.replace(/[1-6]$/, ''));
  const original = syllables.map((s) => jyutpingTone(s) ?? 0);
  const show = (tones: number[]): string =>
    bases.map((base, i) => `${base}${String(tones[i] ?? '')}`).join(' ');
  return variants(original, [1, 2, 3, 4, 5, 6], count, random, show, 0);
}

function variants(
  original: number[],
  tones: readonly number[],
  count: number,
  random: () => number,
  show: (tones: number[]) => string,
  /** Pinyin's neutral tone 5 has no other tones to swap with; Jyutping has none. */
  neutral: number,
): string[] {
  const seen = new Set([show(original)]);
  const out: string[] = [];
  const toned = original
    .map((tone, i) => (tone === 0 || tone === neutral ? -1 : i))
    .filter((i) => i >= 0);
  if (toned.length === 0) {
    return out;
  }
  for (let attempt = 0; attempt < 60 && out.length < count; attempt += 1) {
    const next = [...original];
    // Change one syllable's tone, sometimes two, as learners mix them up.
    const changes = toned.length > 1 && random() < 0.35 ? 2 : 1;
    for (let c = 0; c < changes; c += 1) {
      const at = toned[Math.floor(random() * toned.length)] ?? 0;
      const others = tones.filter((tone) => tone !== original[at]);
      next[at] = others[Math.floor(random() * others.length)] ?? 1;
    }
    const shown = show(next);
    if (!seen.has(shown)) {
      seen.add(shown);
      out.push(shown);
    }
  }
  return out;
}
