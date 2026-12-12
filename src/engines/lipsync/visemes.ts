import { jyutpingParts, pinyinParts, type SoundParts } from '../align/align';

/**
 * Chinese syllables as mouth shapes for the study buddy's face. The names
 * are the GNM head's morph targets (`viseme_*`, `vowel_*`), so a shape can be
 * applied to the 3D head as it is, and to the 2D face through `mouthPicture`.
 */

export type Viseme = 'MBP' | 'FV' | 'L' | 'TDN' | 'SZ' | 'CHSH' | 'KG' | 'WQ';
export type Vowel = 'AA' | 'AH' | 'EH' | 'IH' | 'EE' | 'OH' | 'OO';

export interface SyllableShape {
  /** The consonant (or w-glide) the syllable starts with; null for a vowel start. */
  onset: Viseme | null;
  nucleus: Vowel;
  /** The consonant it closes on (-m, -n, -ng, -p, -t, -k); null for an open syllable. */
  coda: Viseme | null;
  /** How far the jaw opens on the vowel, 0–1. */
  open: number;
  /** Lip rounding on the vowel, 0–1. */
  round: number;
  tone: number;
}

export type ReadingSystem = 'pinyin' | 'jyutping';

export const visemeMorph = (viseme: Viseme): string => `viseme_${viseme}`;
export const vowelMorph = (vowel: Vowel): string => `vowel_${vowel}`;

/** Every morph a mouth track can set. */
export const MOUTH_MORPHS: readonly string[] = [
  ...(['MBP', 'FV', 'L', 'TDN', 'SZ', 'CHSH', 'KG', 'WQ'] as const).map(visemeMorph),
  ...(['AA', 'AH', 'EH', 'IH', 'EE', 'OH', 'OO'] as const).map(vowelMorph),
  'jawOpen',
  'mouthPucker',
];

const PINYIN_ONSETS: Record<string, Viseme> = {
  b: 'MBP',
  p: 'MBP',
  m: 'MBP',
  f: 'FV',
  d: 'TDN',
  t: 'TDN',
  n: 'TDN',
  l: 'L',
  z: 'SZ',
  c: 'SZ',
  s: 'SZ',
  zh: 'CHSH',
  ch: 'CHSH',
  sh: 'CHSH',
  r: 'CHSH',
  j: 'CHSH',
  q: 'CHSH',
  x: 'CHSH',
  g: 'KG',
  k: 'KG',
  h: 'KG',
};

const JYUTPING_ONSETS: Record<string, Viseme> = {
  b: 'MBP',
  p: 'MBP',
  m: 'MBP',
  f: 'FV',
  d: 'TDN',
  t: 'TDN',
  n: 'TDN',
  l: 'L',
  z: 'SZ',
  c: 'SZ',
  s: 'SZ',
  g: 'KG',
  k: 'KG',
  h: 'KG',
  ng: 'KG',
  gw: 'KG',
  kw: 'KG',
  w: 'WQ',
};

const VOWELS: Record<Vowel, { open: number; round: number }> = {
  AA: { open: 0.85, round: 0 },
  AH: { open: 0.6, round: 0 },
  EH: { open: 0.45, round: 0 },
  IH: { open: 0.25, round: 0 },
  EE: { open: 0.2, round: 0 },
  OH: { open: 0.55, round: 0.6 },
  OO: { open: 0.25, round: 0.85 },
};

function shape(
  onset: Viseme | null,
  nucleus: Vowel,
  coda: Viseme | null,
  tone: number,
  round?: number,
): SyllableShape {
  const vowel = VOWELS[nucleus];
  return { onset, nucleus, coda, open: vowel.open, round: round ?? vowel.round, tone };
}

/** Pinyin codas: only -n and -ng (written as part of the final). */
function pinyinCoda(final: string): Viseme | null {
  if (final.endsWith('ng')) {
    return 'KG';
  }
  if (final.endsWith('n')) {
    return 'TDN';
  }
  return null;
}

function pinyinShape(parts: SoundParts): SyllableShape {
  const { initial, final, tone } = parts;
  let onset = PINYIN_ONSETS[initial] ?? null;
  // A u-glide with no consonant (wa, wo, wei) starts with rounded lips.
  if (onset === null && (final.startsWith('u') || final.startsWith('ü')) && final.length > 1) {
    onset = 'WQ';
  }
  const coda = pinyinCoda(final);
  const body = final.replace(/ng?$/, '');
  const round = (vowel: Vowel): number =>
    initial !== '' && 'gkh'.includes(initial) && body.startsWith('u') && body.length > 1
      ? Math.max(VOWELS[vowel].round, 0.4)
      : VOWELS[vowel].round;
  if (body.includes('a')) {
    return shape(onset, 'AA', coda, tone, round('AA'));
  }
  // iu is written short for iou.
  if (body.includes('o') || body === 'iu') {
    return shape(onset, 'OH', coda, tone);
  }
  if (body.includes('e')) {
    return shape(onset, 'EH', coda, tone, round('EH'));
  }
  if (body.startsWith('ü')) {
    return shape(onset, 'EE', coda, tone, 0.7);
  }
  if (body.startsWith('u') && body !== 'ui') {
    return shape(onset, 'OO', coda, tone);
  }
  if (body === 'ui') {
    return shape(onset ?? 'WQ', 'EE', coda, tone);
  }
  // -i after z c s zh ch sh r is the buzzing apical vowel, not "ee".
  if (body === 'i' && ['z', 'c', 's', 'zh', 'ch', 'sh', 'r'].includes(initial)) {
    return shape(onset, 'IH', coda, tone);
  }
  return shape(onset, 'EE', coda, tone);
}

function jyutpingCoda(final: string): Viseme | null {
  if (/(m|p)$/.test(final)) {
    return 'MBP';
  }
  if (/(ng|k)$/.test(final)) {
    return 'KG';
  }
  if (/(n|t)$/.test(final)) {
    return 'TDN';
  }
  return null;
}

function jyutpingShape(parts: SoundParts): SyllableShape {
  const { initial, final, tone } = parts;
  // Syllabic m (唔) and ng (五): lips or tongue stay closed.
  if (final === 'm') {
    return shape('MBP', 'EE', 'MBP', tone);
  }
  if (final === 'ng') {
    return shape('KG', 'EE', 'KG', tone);
  }
  const onset = JYUTPING_ONSETS[initial] ?? null;
  const rounded = initial === 'gw' || initial === 'kw' ? 0.4 : 0;
  const coda = jyutpingCoda(final);
  const body = final.replace(/(ng|[mnptk])$/, '');
  if (body.startsWith('aa')) {
    return shape(onset, 'AA', coda, tone, rounded);
  }
  if (body.startsWith('a')) {
    return shape(onset, 'AH', coda, tone, rounded);
  }
  // oe and eo are rounded front vowels (香 hoeng1, 水 seoi2).
  if (body.startsWith('oe') || body.startsWith('eo')) {
    return shape(onset, 'EH', coda, tone, 0.6);
  }
  if (body.startsWith('e')) {
    return shape(onset, 'EH', coda, tone, rounded);
  }
  if (body.startsWith('o')) {
    return shape(onset, 'OH', coda, tone);
  }
  if (body.startsWith('yu')) {
    return shape(onset, 'EE', coda, tone, 0.7);
  }
  if (body.startsWith('u')) {
    return shape(onset, 'OO', coda, tone);
  }
  return shape(onset, 'EE', coda, tone, rounded);
}

/** A syllable's mouth shape; null for anything that is not a syllable. */
export function syllableShape(reading: string, system: ReadingSystem): SyllableShape | null {
  const parts = system === 'pinyin' ? pinyinParts(reading) : jyutpingParts(reading);
  if (!parts) {
    return null;
  }
  return system === 'pinyin' ? pinyinShape(parts) : jyutpingShape(parts);
}

/** A neutral "ah" for characters whose reading is unknown. */
export const UNKNOWN_SHAPE: SyllableShape = shape(null, 'AH', null, 0);

/** The shapes of a line from its sounds (as `lineSounds` gives them). */
export function lineShapes(
  sounds: readonly (string | null)[],
  system: ReadingSystem,
): SyllableShape[] {
  return sounds.map((sound) => (sound ? syllableShape(sound, system) : null) ?? UNKNOWN_SHAPE);
}

/** The six mouths of the 2D buddy. */
export type MouthPicture = 'rest' | 'closed' | 'open' | 'round' | 'wide' | 'teeth';

/** The 2D mouth that best matches a set of morph weights. */
export function mouthPicture(weights: Readonly<Record<string, number>>): MouthPicture {
  const w = (name: string): number => weights[name] ?? 0;
  if (w('viseme_MBP') >= 0.5) {
    return 'closed';
  }
  if (w('viseme_FV') >= 0.5) {
    return 'teeth';
  }
  const open = w('jawOpen');
  const round = Math.max(w('mouthPucker'), w('viseme_WQ'), w('vowel_OO'), w('vowel_OH') * 0.8);
  if (open < 0.12 && round < 0.3) {
    return 'rest';
  }
  if (round >= 0.45) {
    return 'round';
  }
  if (open >= 0.4) {
    return 'open';
  }
  return 'wide';
}
