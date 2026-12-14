// Packs the picked takes into the word sounds pack in content/sounds/zh:
// each clip trimmed of silence, brought to the same peak, encoded as MP3
// (mono, 32 kb/s, which every browser decodes) and joined into files of about
// 1.5 MB, with index.json saying where each clip is. A clip the recogniser
// could not hear right in any take is left out: the app says that word with
// its usual voice instead. Kokoro gets tones wrong more often than Baker (a
// quarter of its lone syllables, against Baker's few lone third tones that the
// tone checker hears as rising), so a Kokoro clip is kept only if every tone
// was heard right too. Kokoro's takes (24 kHz) are brought to Baker's
// 22.05 kHz, so the whole pack has one rate.
//
// usage: node scripts/sounds/pack.mjs ITEMS.json TAKES_DIR [OUT_DIR]
//   ITEMS.json from scripts/sounds/list.mjs; TAKES_DIR from scripts/sounds/record.py,
//   with picks.json from scripts/sounds/pick.mts
// Needs ffmpeg with libmp3lame.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { soundKey } from './keys.mjs';

const [itemsPath, takesDir, outDir = new URL('../../content/sounds/zh', import.meta.url).pathname] =
  process.argv.slice(2);
if (!itemsPath || !takesDir) {
  throw new Error('usage: node scripts/sounds/pack.mjs ITEMS.json TAKES_DIR [OUT_DIR]');
}

const FILE_BYTES = 1.5 * 1024 * 1024;
const PEAK = 0.89; // -1 dBFS
const LEAD_SECONDS = 0.03;
const TAIL_SECONDS = 0.12;
const RATE = 22050;
const VOICES = {
  baker: {
    name: 'Matcha-TTS, Baker voice (sherpa-onnx matcha-icefall-zh-baker, vocos-22khz-univ)',
    licence:
      'Apache-2.0; trained on the Baker Chinese Standard Mandarin Speech Corpus, which is for non-commercial use only',
  },
  kokoro: {
    name: 'Kokoro v1.1-zh (sherpa-onnx kokoro-multi-lang-v1_1)',
    licence: 'Apache-2.0',
  },
};

function readWav(path) {
  const b = readFileSync(path);
  let pos = 12;
  let rate = 0;
  while (pos < b.length) {
    const id = b.toString('ascii', pos, pos + 4);
    const size = b.readUInt32LE(pos + 4);
    if (id === 'fmt ') {
      rate = b.readUInt32LE(pos + 12);
    } else if (id === 'data') {
      const samples = new Float32Array(size / 2);
      for (let i = 0; i < samples.length; i++) {
        samples[i] = b.readInt16LE(pos + 8 + i * 2) / 32768;
      }
      return { samples, rate };
    }
    pos += 8 + size + (size % 2);
  }
  throw new Error(`no audio in ${path}`);
}

function writeWav(path, samples, rate) {
  const b = Buffer.alloc(44 + samples.length * 2);
  b.write('RIFF', 0);
  b.writeUInt32LE(36 + samples.length * 2, 4);
  b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24);
  b.writeUInt32LE(rate * 2, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36);
  b.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((value, i) => {
    b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, value)) * 32767), 44 + i * 2);
  });
  writeFileSync(path, b);
}

/** The clip without the silence around it, at the same peak as the others. */
function tidy(samples, rate) {
  let peak = 0;
  for (const value of samples) {
    peak = Math.max(peak, Math.abs(value));
  }
  const threshold = Math.max(0.01, peak * 0.04);
  let start = samples.findIndex((value) => Math.abs(value) > threshold);
  let end = samples.length - 1;
  while (end > start && Math.abs(samples[end]) <= threshold) {
    end--;
  }
  start = Math.max(0, start - Math.round(LEAD_SECONDS * rate));
  end = Math.min(samples.length, end + Math.round(TAIL_SECONDS * rate));
  const gain = peak > 0 ? PEAK / peak : 1;
  const out = samples.slice(start, end).map((value) => value * gain);
  // Short fades so a cut never clicks.
  const fade = Math.round(0.005 * rate);
  for (let i = 0; i < fade && i < out.length; i++) {
    out[i] *= i / fade;
    out[out.length - 1 - i] *= i / fade;
  }
  return out;
}

const { items } = JSON.parse(readFileSync(itemsPath, 'utf8'));
const recorded = JSON.parse(readFileSync(join(takesDir, 'takes.json'), 'utf8'));
const picks = JSON.parse(readFileSync(join(takesDir, 'picks.json'), 'utf8'));
const work = mkdtempSync(join(tmpdir(), 'sounds-'));
rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

const clips = {};
const main = {};
const left = [];
const byVoice = { baker: 0, kokoro: 0 };
const files = [];
let chunks = [];
let size = 0;
const flush = () => {
  if (chunks.length > 0) {
    const name = `clips-${String(files.length)}.bin`;
    writeFileSync(join(outDir, name), Buffer.concat(chunks));
    files.push(name);
    chunks = [];
    size = 0;
  }
};
for (const item of items) {
  const pick = picks[item.id];
  const voice = pick ? recorded.takes[item.id][pick.take].voice : '';
  if (!pick || pick.heard < 1 || (voice === 'kokoro' && pick.tones < 1)) {
    left.push(`${item.word}|${item.pinyin}`);
    continue;
  }
  const wav = readWav(join(takesDir, `${item.id}.${String(pick.take)}.wav`));
  const samples = tidy(wav.samples, wav.rate);
  const input = join(work, 'clip.wav');
  const output = join(work, 'clip.mp3');
  writeWav(input, samples, wav.rate);
  execFileSync('ffmpeg', [
    '-v',
    'error',
    '-y',
    '-i',
    input,
    '-codec:a',
    'libmp3lame',
    '-b:a',
    '32k',
    '-ac',
    '1',
    '-ar',
    String(RATE),
    '-id3v2_version',
    '0',
    output,
  ]);
  const mp3 = readFileSync(output);
  if (size + mp3.length > FILE_BYTES) {
    flush();
  }
  const clip = [files.length, size, mp3.length, Math.round((1000 * samples.length) / wav.rate)];
  // Traditional forms share the simplified form's clip.
  for (const word of [item.word, ...(item.traditional ?? [])]) {
    clips[soundKey(word, item.pinyin)] = clip;
    if (word !== '' && !(word in main)) {
      main[word] = item.pinyin;
    }
  }
  chunks.push(mp3);
  size += mp3.length;
  byVoice[voice] += 1;
}
flush();
rmSync(work, { recursive: true, force: true });

const used = Object.keys(byVoice).filter((voice) => byVoice[voice] > 0);
writeFileSync(
  join(outDir, 'index.json'),
  `${JSON.stringify({
    format: 1,
    voice: {
      name: used
        .map((voice) => `${VOICES[voice].name}: ${String(byVoice[voice])} clips`)
        .join('; '),
      speed: recorded.runs.baker.speed,
      licence: used.map((voice) => `${VOICES[voice].name}: ${VOICES[voice].licence}`).join('; '),
    },
    sampleRate: RATE,
    files,
    main,
    clips,
  })}\n`,
);
const total = files.reduce((sum, name) => sum + readFileSync(join(outDir, name)).length, 0);
console.log(
  `${String(Object.keys(clips).length)} clips in ${String(files.length)} files, ${(total / 1048576).toFixed(1)} MB (${used.map((voice) => `${voice} ${String(byVoice[voice])}`).join(', ')}); left out ${String(left.length)}: ${left.join(' ')}`,
);
