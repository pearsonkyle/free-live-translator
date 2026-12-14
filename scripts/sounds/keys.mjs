// Shared by the word sounds scripts. The key format must match
// src/engines/sounds/keys.ts, which the app looks clips up with.

/** "爸爸|爸" → 爸爸, "第（第二）" → 第, "称1" → 称. */
export function cleanHeadword(headword) {
  return headword
    .split('|')[0]
    .replace(/（.*?）|\(.*?\)|\d/g, '')
    .trim();
}

/** Numbered pinyin in CC-CEDICT's spelling (lü → lu:4), or null if it is not pinyin. */
export function pinyinSyllables(pinyin) {
  const syllables = pinyin.trim().toLowerCase().replace(/v|ü/g, 'u:').split(/\s+/);
  return syllables.length > 0 && syllables.every((s) => /^[a-z:]+[1-5]$/.test(s))
    ? syllables
    : null;
}

/** "银行|yin2 hang2"; a syllable on its own is "|hang2". */
export function soundKey(word, pinyin) {
  return `${word}|${pinyin}`;
}

/**
 * The tones a word is said with, as src/engines/pitch/tones.ts spokenWordTones:
 * a third tone before a third becomes a second (你好 ní hǎo); 不 before a
 * fourth tone is bú; 一 is yí before a fourth tone and yì before others,
 * but stays yī at the end, after 第 and in 一月.
 */
export function spokenTones(word, tones) {
  const out = [...tones];
  for (let i = out.length - 2; i >= 0; i -= 1) {
    if (out[i] === 3 && tones[i + 1] === 3) {
      out[i] = 2;
    }
  }
  const chars = Array.from(word);
  if (chars.length !== tones.length) {
    return out;
  }
  for (let i = 0; i < chars.length - 1; i += 1) {
    const next = tones[i + 1];
    if (chars[i] === '不' && tones[i] === 4 && next === 4) {
      out[i] = 2;
    } else if (
      chars[i] === '一' &&
      tones[i] === 1 &&
      chars[i - 1] !== '第' &&
      chars[i + 1] !== '月' &&
      next >= 1 &&
      next <= 4
    ) {
      out[i] = next === 4 ? 2 : 4;
    }
  }
  return out;
}

/** A small CSV reader (quoted fields, commas, no newlines in fields). */
export function parseCsv(text) {
  const lines = text.split(/\r?\n/).filter((line) => line !== '');
  const split = (line) => {
    const out = [];
    let field = '';
    let quoted = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (quoted) {
        if (c === '"' && line[i + 1] === '"') {
          field += '"';
          i++;
        } else if (c === '"') {
          quoted = false;
        } else {
          field += c;
        }
      } else if (c === '"') {
        quoted = true;
      } else if (c === ',') {
        out.push(field);
        field = '';
      } else {
        field += c;
      }
    }
    out.push(field);
    return out;
  };
  const [header, ...rows] = lines.map(split);
  return rows.map((row) => Object.fromEntries(header.map((name, i) => [name, row[i] ?? ''])));
}
