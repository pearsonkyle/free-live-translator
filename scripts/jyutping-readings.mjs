/**
 * Jyutping for each Mandarin reading of a single character.
 *
 * to-jyutping gives a character on its own its most likely Cantonese reading,
 * whatever the Mandarin reading of the dictionary entry: 中 zhòng ("to hit")
 * came out as zung1, like 中 zhōng. In words it reads in context (中奖 is
 * zung3 zoeng2), so each reading of a character takes the Jyutping that the
 * words using that reading give it, weighted by how common the words are.
 * Mandarin and Cantonese tones correspond loosely; a reading whose tone fits
 * wins over a slightly more common one that does not.
 */

/** Cantonese tones that usually answer a Mandarin tone; checked syllables (-p/-t/-k) fit any. */
const TONES_FOR = {
  1: [1],
  2: [4],
  3: [2, 5],
  4: [3, 5, 6],
};

/** True if a Jyutping syllable's tone fits a pinyin syllable's tone. */
export function tonesFit(pinyin, jyutping) {
  const mandarin = Number(/([1-5])$/.exec(pinyin)?.[1] ?? 5);
  const match = /^([a-z]+)([1-6])$/.exec(jyutping);
  if (!match) {
    return false;
  }
  const [, letters, tone] = match;
  if (mandarin === 5 || /[ptk]$/.test(letters)) {
    return true;
  }
  return TONES_FOR[mandarin].includes(Number(tone));
}

/** A fitting reading counts if it has at least this share of the leader's weight. */
const FIT_SHARE = 0.25;

/**
 * Picks the Jyutping for one reading from weighted votes; null when there
 * are none.
 */
export function pickJyutping(pinyin, votes) {
  const ranked = [...votes].sort((a, b) => b[1] - a[1]);
  const top = ranked[0];
  if (!top) {
    return null;
  }
  const fitting = ranked.find(([jyutping]) => tonesFit(pinyin, jyutping));
  return fitting && fitting[1] >= top[1] * FIT_SHARE ? fitting[0] : top[0];
}

/**
 * Sets the Jyutping of every single-character entry from the words that use
 * the same reading. Entries are CC-CEDICT entries with `traditional`,
 * `pinyin`, `frequency` and a word-level `jyutping` already set.
 * `candidates(char)` lists the character's possible readings, for readings
 * no word uses. Returns how many entries changed.
 */
export function fixCharacterJyutping(entries, candidates) {
  const votes = new Map();
  for (const entry of entries) {
    const chars = Array.from(entry.traditional);
    const pinyin = entry.pinyin.split(' ');
    const jyutping = entry.jyutping.split(' ');
    if (chars.length < 2 || pinyin.length !== chars.length || jyutping.length !== chars.length) {
      continue;
    }
    const weight = Math.log(entry.frequency + 2);
    chars.forEach((char, i) => {
      const key = `${char}|${pinyin[i].toLowerCase()}`;
      const tally = votes.get(key) ?? new Map();
      tally.set(jyutping[i], (tally.get(jyutping[i]) ?? 0) + weight);
      votes.set(key, tally);
    });
  }
  let changed = 0;
  for (const entry of entries) {
    const chars = Array.from(entry.traditional);
    if (chars.length !== 1 || entry.pinyin.includes(' ')) {
      continue;
    }
    const pinyin = entry.pinyin.toLowerCase();
    const voted = pickJyutping(pinyin, votes.get(`${chars[0]}|${pinyin}`) ?? new Map());
    const fallback =
      entry.jyutping !== '' && tonesFit(pinyin, entry.jyutping)
        ? entry.jyutping
        : (candidates(chars[0]).find((reading) => tonesFit(pinyin, reading)) ?? entry.jyutping);
    const next = voted ?? fallback;
    if (next !== entry.jyutping) {
      entry.jyutping = next;
      changed += 1;
    }
  }
  return changed;
}
