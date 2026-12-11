import { searchKey } from '../romanise/pinyin';
import type { WordEntry } from './types';

/**
 * Words by their Simplified and Traditional forms. Each form lists its
 * readings in the order the content build chose: the everyday (HSK) reading
 * first.
 */
export class Dictionary {
  private readonly byForm = new Map<string, WordEntry[]>();
  private readonly all: WordEntry[] = [];
  private pinyinIndex: Map<string, WordEntry[]> | null = null;
  /** Longest word, in characters; segmentation never looks further ahead. */
  maxLength = 1;
  /** Sum of all frequencies, for word probabilities. */
  total = 0;

  constructor(entries: Iterable<WordEntry> = []) {
    this.add(entries);
  }

  get size(): number {
    return this.all.length;
  }

  add(entries: Iterable<WordEntry>): void {
    const seenWords = new Set<string>();
    for (const entry of entries) {
      this.all.push(entry);
      for (const form of new Set([entry.simplified, entry.traditional])) {
        const list = this.byForm.get(form);
        if (list) {
          list.push(entry);
        } else {
          this.byForm.set(form, [entry]);
        }
        this.maxLength = Math.max(this.maxLength, Array.from(form).length);
      }
      if (!seenWords.has(entry.simplified)) {
        seenWords.add(entry.simplified);
        this.total += entry.frequency;
      }
    }
    this.pinyinIndex = null;
  }

  /** Every reading of a word, written in either script. */
  lookup(word: string): WordEntry[] {
    return this.byForm.get(word) ?? [];
  }

  has(word: string): boolean {
    return this.byForm.has(word);
  }

  /** The usual reading of a word, or null. */
  first(word: string): WordEntry | null {
    return this.byForm.get(word)?.[0] ?? null;
  }

  frequency(word: string): number {
    return this.byForm.get(word)?.[0]?.frequency ?? 0;
  }

  entries(): readonly WordEntry[] {
    return this.all;
  }

  /** Entries whose toneless pinyin is exactly this key (see searchKey). */
  byPinyin(key: string): WordEntry[] {
    if (!this.pinyinIndex) {
      this.pinyinIndex = new Map();
      for (const entry of this.all) {
        const entryKey = searchKey(entry.pinyin);
        const list = this.pinyinIndex.get(entryKey);
        if (list) {
          list.push(entry);
        } else {
          this.pinyinIndex.set(entryKey, [entry]);
        }
      }
    }
    return this.pinyinIndex.get(key) ?? [];
  }
}
