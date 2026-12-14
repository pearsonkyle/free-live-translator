// Picks the best take of each clip that scripts/sounds/record.py recorded.
// A take is judged two ways: SenseVoice's transcript must say the right
// syllables (any character with that toneless reading counts, so 他 for 她
// is fine), and the app's own tone checker must hear the right tones. Among
// equals, the take whose length is nearest the middle of the takes wins, so
// that a clipped or a drawn-out take is never kept.
//
// usage: npx tsx scripts/sounds/pick.mts ITEMS.json TAKES_DIR
// Writes TAKES_DIR/picks.json, doubtful.tsv (clips heard wrong or with a tone
// heard wrong) and unheard.tsv (clips heard wrong in every take, for
// record.py --only), and prints how many clips passed.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { checkTones, readingTones, spokenWordTones } from '../../src/engines/pitch/tones';
import { pitchTrack } from '../../src/engines/pitch/track';

interface Item {
  id: string;
  word: string;
  pinyin: string;
}
interface Take {
  heard: string;
  seconds: number;
}
interface Pick {
  take: number;
  /** Share of syllables the recogniser heard right, 0–1. */
  heard: number;
  /** Share of tones the tone checker heard right, 0–1. */
  tones: number;
  seconds: number;
  transcript: string;
}

const [itemsPath, dir] = process.argv.slice(2);
if (!itemsPath || !dir) {
  throw new Error('usage: npx tsx scripts/sounds/pick.mts ITEMS.json TAKES_DIR');
}
const list = JSON.parse(readFileSync(itemsPath, 'utf8')) as {
  items: Item[];
  heardAs: Record<string, string>;
};
const recorded = JSON.parse(readFileSync(join(dir, 'takes.json'), 'utf8')) as {
  takes: Record<string, Take[]>;
};

const readingsOf = new Map<string, Set<string>>();
for (const [syllable, chars] of Object.entries(list.heardAs)) {
  for (const char of chars) {
    readingsOf.set(char, (readingsOf.get(char) ?? new Set()).add(syllable));
  }
}
readingsOf.set('儿', (readingsOf.get('儿') ?? new Set()).add('er'));

function readWav(path: string): { samples: Float32Array; rate: number } {
  const bytes = readFileSync(path);
  let pos = 12;
  let rate = 0;
  let bits = 0;
  while (pos + 8 <= bytes.length) {
    const id = bytes.toString('ascii', pos, pos + 4);
    const size = bytes.readUInt32LE(pos + 4);
    if (id === 'fmt ') {
      rate = bytes.readUInt32LE(pos + 12);
      bits = bytes.readUInt16LE(pos + 22);
    } else if (id === 'data') {
      if (bits !== 16 || bytes.readUInt16LE(22) !== 1) {
        throw new Error(`${path}: expected 16-bit mono`);
      }
      const samples = new Float32Array(size / 2);
      for (let i = 0; i < samples.length; i += 1) {
        samples[i] = bytes.readInt16LE(pos + 8 + i * 2) / 32768;
      }
      return { samples, rate };
    }
    pos += 8 + size + (size % 2);
  }
  throw new Error(`${path}: no audio`);
}

/** The syllables a clip should say, toneless, with erhua as its own 儿 (er). */
function toneless(pinyin: string): string[] {
  return pinyin
    .split(' ')
    .map((syllable) => (syllable === 'r5' ? 'er' : syllable.slice(0, -1).replace('u:', 'v')));
}

function heardShare(item: Item, transcript: string): number {
  const said = Array.from(transcript.replace(/[\s。，、？！,.?!…]/g, ''));
  const want = toneless(item.pinyin);
  if (said.length !== want.length) {
    return 0;
  }
  const right = want.filter((syllable, i) => readingsOf.get(said[i] ?? '')?.has(syllable) === true);
  return right.length / want.length;
}

function middle(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

const picks: Record<string, Pick> = {};
let heardAll = 0;
let tonesAll = 0;
let both = 0;
const doubtful: string[] = [];
const unheard: string[] = [];
for (const item of list.items) {
  const takes = recorded.takes[item.id];
  if (!takes || takes.length === 0) {
    continue;
  }
  const syllables = item.pinyin
    .split(' ')
    .map((syllable) => (syllable === 'r5' ? 'er5' : syllable));
  const expected = spokenWordTones(item.word, readingTones(syllables.join(' ')));
  const typical = middle(takes.map((take) => take.seconds));
  let best: (Pick & { score: number }) | null = null;
  takes.forEach((take, n) => {
    const wav = readWav(join(dir, `${item.id}.${String(n)}.wav`));
    const tones = checkTones(pitchTrack(wav.samples, wav.rate), expected, 'mandarin', null).score;
    const heard = heardShare(item, take.heard);
    const score = 2 * heard + tones - Math.abs(take.seconds - typical) / Math.max(typical, 0.2) / 4;
    if (best === null || score > best.score) {
      best = { take: n, heard, tones, seconds: take.seconds, transcript: take.heard, score };
    }
  });
  if (best === null) {
    continue;
  }
  const { score: _score, ...pick } = best as Pick & { score: number };
  picks[item.id] = pick;
  heardAll += pick.heard === 1 ? 1 : 0;
  tonesAll += pick.tones === 1 ? 1 : 0;
  both += pick.heard === 1 && pick.tones === 1 ? 1 : 0;
  if (pick.heard < 1) {
    unheard.push(`${item.id}\t${item.word || '·'}\t${item.pinyin}\theard ${pick.transcript}`);
  }
  if (pick.heard < 1 || pick.tones < 1) {
    doubtful.push(
      `${item.id}\t${item.word || '·'}\t${item.pinyin}\theard ${pick.transcript}\ttones ${pick.tones.toFixed(2)}`,
    );
  }
}
writeFileSync(join(dir, 'picks.json'), JSON.stringify(picks));
writeFileSync(join(dir, 'doubtful.tsv'), `${doubtful.join('\n')}\n`);
writeFileSync(join(dir, 'unheard.tsv'), `${unheard.join('\n')}\n`);
const total = Object.keys(picks).length;
console.log(
  `${String(total)} clips: heard right ${String(heardAll)}, tones right ${String(tonesAll)}, both ${String(both)}; ${String(doubtful.length)} doubtful in doubtful.tsv`,
);
