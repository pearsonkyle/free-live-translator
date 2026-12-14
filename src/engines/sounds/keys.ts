// The keys of the word sounds pack. scripts/sounds/keys.mjs builds the same
// keys when it records the pack: change both together.

/** Numbered pinyin in CC-CEDICT's spelling, lower case: "Lü4 se4" → "lu:4 se4". */
export function normalisePinyin(pinyin: string): string {
  return pinyin.trim().toLowerCase().replace(/v|ü/g, 'u:').split(/\s+/).join(' ');
}

/** "银行|yin2 hang2"; a syllable on its own is "|hang2". */
export function soundKey(word: string, pinyin: string): string {
  return `${word}|${normalisePinyin(pinyin)}`;
}

/** The written word a line asks for: no spaces or end marks ("你好！" → 你好). */
export function bareWord(text: string): string {
  return text.replace(/[\s。．.！!？?，,、；;：:…～~「」『』“”"'()（）]/g, '');
}
