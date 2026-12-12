import { searchKey } from '../romanise/pinyin';

/**
 * Matching what the learner said (or typed) against the phrasings a scenario
 * accepts. Speech arrives as characters from the recogniser, so a tone slip
 * often shows up as a different character with the same sound: those cost
 * little. Typed pinyin or Jyutping, with or without tones, is compared by
 * sound. Words before and after the phrase cost little too ("你好，我想喝咖啡").
 */

export interface Unit {
  /** A character (or a run of digits); null for a typed syllable. */
  char: string | null;
  /** The sound without its tone ("hao", "gwong"), when known. */
  sound: string | null;
  /** A typed syllable: the word it came from, as typed ("Anna" → an + na). */
  word?: { text: string; id: number };
}

export interface MatchContext {
  /** The usual reading of a character, with its tone. */
  soundOf: (char: string) => string | null;
  /** The scenario's slot values. */
  slots: Readonly<Record<string, readonly string[]>>;
}

/** Answers scoring at least this go on; below it the buddy asks "Did you mean…?". */
export const MATCH_THRESHOLD = 0.6;
/** A different character with the same sound (a tone slip, or a homophone). */
const SOUND_COST = 0.25;
/** A word said before or after the phrase. */
const EDGE_COST = 0.3;
/** A word said in the middle of the phrase. */
const INSERT_COST = 0.5;
/** The phrase matched, but not with one of the slot's own values. */
const MISSING_SLOT_FACTOR = 0.8;
/** Names are 1–6 characters or syllables. */
const MAX_NAME = 6;

const HAN = /\p{Script=Han}/u;
const LATIN = /[\p{Script=Latin}\d:]/u;

/** A reading without its tone: "hǎo" → "hao", "gwong2" → "gwong", "lü4" → "lv". */
export function toneless(reading: string): string {
  return searchKey(reading);
}

const INITIALS = ['', 'b', 'p', 'm', 'f', 'd', 't', 'n', 'l', 'g', 'k', 'h', 'j', 'q', 'x'];
const INITIALS_2 = ['zh', 'ch', 'sh', 'r', 'z', 'c', 's', 'y', 'w'];
const FINALS = (
  'a o e ai ei ao ou an en ang eng ong er i ia ie iao iu ian in iang ing iong ' +
  'u ua uo uai ui uan un uang ueng v ve van vn ue'
).split(' ');
/** Toneless pinyin syllables (a superset: some combinations do not exist, which is harmless here). */
const SYLLABLES = new Set(
  [...INITIALS, ...INITIALS_2].flatMap((initial) => FINALS.map((final) => initial + final)),
);

/**
 * Typed pinyin without spaces, as syllables: "kafei" → ka fei, "xiexie" →
 * xie xie. The fewest syllables that cover the word; the word itself if no
 * split works (Jyutping, English).
 */
export function splitSyllables(word: string): string[] {
  const best: (string[] | null)[] = [[]];
  for (let end = 1; end <= word.length; end++) {
    let found: string[] | null = null;
    for (let start = Math.max(0, end - 6); start < end; start++) {
      const before = best[start];
      const piece = word.slice(start, end);
      if (before && SYLLABLES.has(piece) && (!found || before.length + 1 < found.length)) {
        found = [...before, piece];
      }
    }
    best.push(found);
  }
  return best[word.length] ?? [word];
}

/** Splits text into characters and typed syllables, dropping punctuation and spaces. */
export function units(text: string, soundOf: (char: string) => string | null): Unit[] {
  const out: Unit[] = [];
  let latin = '';
  let words = 0;
  const flush = (): void => {
    if (latin === '') {
      return;
    }
    if (/^\d+$/.test(latin)) {
      out.push({ char: latin, sound: null });
    } else {
      const sound = toneless(latin);
      const word = { text: latin, id: words++ };
      for (const syllable of sound === '' ? [] : splitSyllables(sound)) {
        out.push({ char: null, sound: syllable, word });
      }
    }
    latin = '';
  };
  for (const ch of text.normalize('NFC')) {
    if (HAN.test(ch)) {
      flush();
      const reading = soundOf(ch);
      out.push({ char: ch, sound: reading ? toneless(reading) : null });
    } else if (LATIN.test(ch)) {
      latin += ch;
    } else {
      flush();
    }
  }
  flush();
  return out;
}

function cost(a: Unit, b: Unit): number {
  if (a.char !== null && a.char === b.char) {
    return 0;
  }
  if (a.sound !== null && a.sound === b.sound) {
    return a.char !== null && b.char !== null ? SOUND_COST : 0;
  }
  return 1;
}

/**
 * How well `said` matches `target`, 0–1: an edit distance in which words
 * before and after the target are cheap, normalised by the target's length.
 */
export function similarity(said: readonly Unit[], target: readonly Unit[]): number {
  const n = said.length;
  const m = target.length;
  if (m === 0 || n === 0) {
    return 0;
  }
  let previous = new Float64Array(m + 1);
  for (let j = 0; j <= m; j++) {
    previous[j] = j;
  }
  let best = previous[m] ?? m;
  best += n * EDGE_COST;
  for (let i = 1; i <= n; i++) {
    const row = new Float64Array(m + 1);
    row[0] = i * EDGE_COST;
    const unit = said[i - 1];
    for (let j = 1; j <= m; j++) {
      const goal = target[j - 1];
      const swap = (previous[j - 1] ?? 0) + (unit && goal ? cost(unit, goal) : 1);
      const extra = (previous[j] ?? 0) + (j === m ? EDGE_COST : INSERT_COST);
      const missing = (row[j - 1] ?? 0) + 1;
      row[j] = Math.min(swap, extra, missing);
    }
    best = Math.min(best, (row[m] ?? m) + (n - i) * EDGE_COST);
    previous = row;
  }
  return Math.max(0, 1 - best / m);
}

/** Does `value` appear in what was said (by character or by sound)? */
function contains(said: readonly Unit[], value: readonly Unit[]): boolean {
  if (value.length === 0) {
    return false;
  }
  for (let start = 0; start + value.length <= said.length; start++) {
    if (value.every((unit, i) => cost(said[start + i] ?? unit, unit) < 1)) {
      return true;
    }
  }
  return false;
}

const NUMBER = /[零〇一二两兩三四五六七八九十百千\d]+/gu;
const TIME = /[零〇一二两兩三四五六七八九十\d]+[点點](?:半|[零〇一二三四五六七八九十\d]+分?)?/gu;

/** Fills {slot} in a template; slots without a value keep their braces. */
export function fillTemplate(template: string, slots: Readonly<Record<string, string>>): string {
  return template.replace(/\{([a-z]+)\}/g, (whole, name: string) => slots[name] ?? whole);
}

interface Candidate {
  units: Unit[];
  slot: { name: string; value: string } | null;
  found: boolean;
}

/** Units back as text: characters run together, typed words keep their spelling and spaces. */
function joinUnits(list: readonly Unit[]): string {
  const parts: string[] = [];
  let lastWord = -1;
  for (const unit of list) {
    if (unit.word) {
      if (unit.word.id === lastWord) {
        continue;
      }
      lastWord = unit.word.id;
    }
    const piece = unit.word?.text ?? unit.char ?? unit.sound ?? '';
    const last = parts[parts.length - 1];
    // Typed syllables keep their spaces; characters run together.
    if (last !== undefined && (unit.char === null || !HAN.test(last.slice(-1)))) {
      parts.push(' ');
    }
    parts.push(piece);
  }
  return parts.join('').trim();
}

/** The phrasings a template stands for, given what was said. */
function candidates(
  phrasing: string,
  said: string,
  saidUnits: readonly Unit[],
  context: MatchContext,
): Candidate[] {
  const unitsOf = (text: string): Unit[] => units(text, context.soundOf);
  const match = /\{([a-z]+)\}/.exec(phrasing);
  if (!match) {
    return [{ units: unitsOf(phrasing), slot: null, found: true }];
  }
  const name = match[1] ?? '';
  const before = unitsOf(phrasing.slice(0, match.index));
  const after = unitsOf(phrasing.slice(match.index + match[0].length));
  const withValue = (value: string, found: boolean, valueUnits = unitsOf(value)): Candidate => ({
    units: [...before, ...valueUnits, ...after],
    slot: { name, value },
    found,
  });
  if (name === 'name') {
    const out: Candidate[] = [];
    for (let start = 0; start < saidUnits.length; start++) {
      for (let length = 1; length <= MAX_NAME && start + length <= saidUnits.length; length++) {
        const window = saidUnits.slice(start, start + length);
        out.push(withValue(joinUnits(window), true, window));
      }
    }
    return out;
  }
  if (name === 'number' || name === 'time') {
    const pattern = name === 'number' ? NUMBER : TIME;
    const heard = Array.from(said.matchAll(pattern), (found) => found[0]);
    if (heard.length > 0) {
      return heard.map((value) => withValue(value, true));
    }
    return [withValue(name === 'number' ? '两' : '三点', false)];
  }
  const values = context.slots[name] ?? [];
  return values.map((value) => withValue(value, contains(saidUnits, unitsOf(value))));
}

export interface MatchedPhrase<T> {
  item: T;
  score: number;
  slots: Record<string, string>;
}

/**
 * The best match among a list of items (intents), each with its phrasings;
 * null when nothing was said. Ties go to the earlier item.
 */
export function bestMatch<T>(
  said: string,
  items: readonly T[],
  phrasingsOf: (item: T) => readonly string[],
  context: MatchContext,
): MatchedPhrase<T> | null {
  const saidUnits = units(said, context.soundOf);
  if (saidUnits.length === 0) {
    return null;
  }
  let best: MatchedPhrase<T> | null = null;
  for (const item of items) {
    for (const phrasing of phrasingsOf(item)) {
      for (const candidate of candidates(phrasing, said, saidUnits, context)) {
        const score =
          similarity(saidUnits, candidate.units) * (candidate.found ? 1 : MISSING_SLOT_FACTOR);
        if (!best || score > best.score) {
          best = {
            item,
            score,
            slots: candidate.slot ? { [candidate.slot.name]: candidate.slot.value } : {},
          };
        }
      }
    }
  }
  return best;
}
