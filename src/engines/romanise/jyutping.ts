/** Jyutping syllables ("gung1", "zok3"): six tones. */

export type CantoneseTone = 1 | 2 | 3 | 4 | 5 | 6;

export function jyutpingTone(syllable: string): CantoneseTone | null {
  const match = /([1-6])$/.exec(syllable.trim());
  return match ? (Number(match[1]) as CantoneseTone) : null;
}

export function jyutpingSyllables(jyutping: string): string[] {
  return jyutping.split(/\s+/).filter(Boolean);
}
