/** One reading of a word, from CC-CEDICT with HSK level, frequency and Jyutping. */
export interface WordEntry {
  simplified: string;
  traditional: string;
  /** CC-CEDICT pinyin with tone numbers, one syllable per character: "gong1 zuo4". */
  pinyin: string;
  /** Jyutping, one syllable per character, or "" when unknown. */
  jyutping: string;
  /** Count in the jieba corpus; 0 when the word does not appear there. */
  frequency: number;
  /** HSK 3.0 level 1–6, 7 for the advanced band 7–9, 0 when not on the list. */
  hsk: number;
  definitions: string[];
}
