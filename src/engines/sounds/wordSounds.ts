import { z } from 'zod';
import { bareWord, normalisePinyin, soundKey } from './keys';

/**
 * The word sounds pack: a recording of every HSK 1–3 word in its usual
 * reading, and of every toned syllable those words use, made ahead of time
 * with a clearer voice than the one that runs in the browser
 * (scripts/sounds/). The index says where each clip sits in the pack's files.
 */

const clip = z.tuple([
  z.number().int().nonnegative(),
  z.number().int().nonnegative(),
  z.number().int().positive(),
  z.number().int().nonnegative(),
]);

export const soundsIndexSchema = z.object({
  format: z.literal(1),
  voice: z.object({ name: z.string(), speed: z.number(), licence: z.string() }),
  sampleRate: z.number().int().positive(),
  files: z.array(z.string()),
  /** Each word's usual reading, simplified and traditional. */
  main: z.record(z.string(), z.string()),
  /** Key → [file, byte offset, byte length, milliseconds]. */
  clips: z.record(z.string(), clip),
});

export type SoundsIndex = z.infer<typeof soundsIndexSchema>;

export interface SoundClip {
  key: string;
  file: number;
  offset: number;
  length: number;
  ms: number;
}

export class WordSounds {
  constructor(
    private readonly index: SoundsIndex,
    private readonly readFile: (file: number) => Promise<ArrayBuffer>,
  ) {}

  get sampleRate(): number {
    return this.index.sampleRate;
  }

  get voiceName(): string {
    return this.index.voice.name;
  }

  get size(): number {
    return Object.keys(this.index.clips).length;
  }

  private clip(key: string): SoundClip | null {
    const found = this.index.clips[key];
    if (!found) {
      return null;
    }
    const [file, offset, length, ms] = found;
    return { key, file, offset, length, ms };
  }

  /**
   * The clip of a word in a reading (numbered pinyin); with no reading, in
   * the word's usual one. A single character with no clip of its own is said
   * as its syllable. Null when the pack has neither.
   */
  find(text: string, pinyin?: string): SoundClip | null {
    const word = bareWord(text);
    const reading = pinyin === undefined ? this.index.main[word] : normalisePinyin(pinyin);
    if (reading === undefined || reading === '') {
      return null;
    }
    const own = word === '' ? null : this.clip(soundKey(word, reading));
    if (own) {
      return own;
    }
    return Array.from(word).length <= 1 && !reading.includes(' ')
      ? this.clip(soundKey('', reading))
      : null;
  }

  /** The clip's MP3 bytes. */
  async bytes(found: SoundClip): Promise<ArrayBuffer> {
    const data = await this.readFile(found.file);
    if (found.offset + found.length > data.byteLength) {
      throw new Error(`The word sounds pack is damaged (${found.key}).`);
    }
    return data.slice(found.offset, found.offset + found.length);
  }
}

export function parseSoundsIndex(value: unknown): SoundsIndex {
  return soundsIndexSchema.parse(value);
}
