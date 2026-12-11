import { Dictionary } from './dictionary';
import type { WordEntry } from './types';

/**
 * A dictionary with a few extra words laid over another: a lesson's own
 * words, such as Cantonese 唔該 with its Jyutping, which the base dictionary
 * lacks or reads differently. The extra words come first and win in
 * segmentation; everything else falls through to the base.
 */
export class OverlayDictionary extends Dictionary {
  private readonly base: Dictionary;

  constructor(base: Dictionary, extra: Iterable<WordEntry>) {
    super(extra);
    this.base = base;
    this.maxLength = Math.max(this.maxLength, base.maxLength);
    this.total += base.total;
  }

  override lookup(word: string): WordEntry[] {
    const own = super.lookup(word);
    return own.length > 0 ? [...own, ...this.base.lookup(word)] : this.base.lookup(word);
  }

  override has(word: string): boolean {
    return super.has(word) || this.base.has(word);
  }

  override first(word: string): WordEntry | null {
    return super.first(word) ?? this.base.first(word);
  }

  override frequency(word: string): number {
    return super.has(word) ? super.frequency(word) : this.base.frequency(word);
  }

  override entries(): readonly WordEntry[] {
    return [...super.entries(), ...this.base.entries()];
  }

  override byPinyin(key: string): WordEntry[] {
    return [...super.byPinyin(key), ...this.base.byPinyin(key)];
  }
}
