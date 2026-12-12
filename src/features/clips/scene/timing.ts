import type { Beat, Hair, Look, Speaker } from '../../../content/clips';
import { HAIR } from '../../../content/clips';
import { speechChars } from '../../../engines/align/align';
import type { WaveSyllable } from '../../talk/waveLine';

/**
 * The timing behind a talking scene: which syllable is being said, how open
 * the speaker's mouth is, and when a line's beat lands. Kept apart from the
 * drawing so it can be tested.
 */

export type Mouth = 'closed' | 'mid' | 'open';

/** The syllable being said at `seconds`, or -1 between syllables and outside the line. */
export function syllableAt(syllables: readonly WaveSyllable[], seconds: number): number {
  return syllables.findIndex((one) => seconds >= one.start && seconds < one.end);
}

/**
 * The mouth at `seconds`: open for the first part of each syllable, half
 * open for the rest, closed between them. Two shapes and a rest read as
 * talking without trying to look real.
 */
export function mouthAt(syllables: readonly WaveSyllable[], seconds: number): Mouth {
  const index = syllableAt(syllables, seconds);
  const one = syllables[index];
  if (!one) {
    return 'closed';
  }
  const along = (seconds - one.start) / Math.max(1e-6, one.end - one.start);
  return along < 0.55 ? 'open' : 'mid';
}

/**
 * Which syllable of the line starts the beat's word: its place among the
 * line's spoken characters (punctuation and spaces are not said). -1 when
 * the word is not in the line.
 */
export function beatSyllable(zh: string, beat: Beat | undefined): number {
  if (!beat) {
    return -1;
  }
  const at = zh.indexOf(beat.word);
  return at < 0 ? -1 : speechChars(zh.slice(0, at)).length;
}

/** A small, repeatable number from a speaker's id. */
function hash(text: string): number {
  let value = 2166136261;
  for (const char of text) {
    value ^= char.codePointAt(0) ?? 0;
    value = Math.imul(value, 16777619);
  }
  return value >>> 0;
}

export type FullLook = { [K in keyof Look]-?: NonNullable<Look[K]> };

/** Hair a speaker gets by default: not caps or none, which are kept for when a clip asks. */
const EVERYDAY_HAIR: readonly Hair[] = HAIR.filter((one) => one !== 'cap' && one !== 'none');

/** How a speaker looks: what their clip says, and the rest picked from their id. */
export function lookOf(speaker: Pick<Speaker, 'id' | 'look'>, index: number): FullLook {
  const seed = hash(speaker.id);
  const given = speaker.look ?? {};
  return {
    hair: given.hair ?? EVERYDAY_HAIR[seed % EVERYDAY_HAIR.length] ?? 'short',
    skin: given.skin ?? 1 + ((seed >>> 4) % 4),
    // Neighbours wear different colours, so that speakers are easy to tell apart.
    top: given.top ?? 1 + ((index * 2 + (seed >>> 8)) % 6),
    age: given.age ?? 'adult',
    glasses: given.glasses ?? (seed >>> 12) % 5 === 0,
  };
}
