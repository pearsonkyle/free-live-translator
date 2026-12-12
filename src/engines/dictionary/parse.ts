import type { WordEntry } from './types';

/**
 * Reads a word file from scripts/build-content.mjs: one reading per line,
 * tab-separated simplified, traditional (empty if the same), pinyin,
 * jyutping, frequency, HSK level and definitions joined with "/".
 */
export function parseWords(text: string): WordEntry[] {
  const entries: WordEntry[] = [];
  for (const line of text.split('\n')) {
    if (line === '' || line.startsWith('#')) {
      continue;
    }
    const [
      simplified = '',
      traditional = '',
      pinyin = '',
      jyutping = '',
      frequency,
      hsk,
      definitions,
    ] = line.split('\t');
    if (simplified === '' || definitions === undefined) {
      continue;
    }
    entries.push({
      simplified,
      traditional: traditional === '' ? simplified : traditional,
      pinyin,
      jyutping,
      frequency: Number(frequency) || 0,
      hsk: Number(hsk) || 0,
      definitions: definitions.split('/').filter(Boolean),
    });
  }
  return entries;
}
