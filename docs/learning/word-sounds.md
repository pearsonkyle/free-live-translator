# Word sounds

Since 0.32, the app plays a **recording** for each HSK 1–3 word and for each toned syllable on its own, instead of
having the in-browser voice read the characters. The recordings are made ahead of time, on a computer, with a clearer
voice than any that fits in a browser, and checked one by one. They come as an optional pack that the offline saver
downloads with the dictionary.

## Why: what was wrong with the words

The in-browser Mandarin voice (Piper Huayan) reads characters through espeak-ng, which guesses each reading. An audit of
its readings for the 2,237 HSK 1–3 words found:

| Problem                                                                   | Words | Examples                                             |
| ------------------------------------------------------------------------- | ----: | ---------------------------------------------------- |
| Erhua words read as English letters                                       |    20 | 哪儿, 这儿, 一点儿, 一会儿, 玩儿, 面条儿, 没事儿     |
| A character's other reading said as its usual one                         |    13 | 还 huán, 长 zhǎng, 行 háng, 重 chóng, 干 gàn, 只 zhī |
| A wrong reading in a word                                                 |     1 | 便宜 said biàn yí, not pián yi                       |
| Neutral tones said as full tones, or full tones as neutral                |    62 | 东西 dōng xī, 朋友 péng yǒu, 知道 zhī dao            |
| Two third tones in a row, with the tone change never marked for the voice |    55 | 你好, 可以, 水果                                     |

A recogniser and the app's own tone checker heard the voice say the word right far less often than a learner
needs (table below). Single syllables were worse: a voice reads a lone 中 as zhōng, never zhòng, so the character page
could not say a character's other readings.

## How the recordings are made

1. **List** (`scripts/sounds/list.mjs`): every HSK 1–3 word in its HSK reading, the Mandarin course words, and every
   toned syllable those words and their characters use, including the tones they change to in words (ní in 你好).
   2,290 words and 786 syllables.
2. **Record** (`scripts/sounds/record.py`): the
   [Matcha-TTS Baker voice](https://github.com/k2-fsa/sherpa-onnx/releases/tag/tts-models) with the vocos 22 kHz
   vocoder, at 0.9× speed, four takes of each. The reading is **forced**: each syllable is written as a rare
   placeholder character whose lexicon entry is exactly that toned syllable, so the voice says the dictionary's reading
   (银行 yín háng, 便宜 pián yi), with tone changes applied first (你好 ní hǎo, 不对 bú duì, 一起 yì qǐ, but 一月 yī yuè).
   Erhua is said as a light 儿. Baker never learned shéi, zhèi or biā, so 谁 and those syllables keep the app's usual
   voice.
3. **Pick** (`scripts/sounds/pick.mts`): each take is transcribed by SenseVoice and its tones are checked by the app's
   own tone checker (`src/engines/pitch`). The best take wins (heard right counts twice as much as tones; among equals,
   the take of typical length).
4. **Try again**: the clips not heard right in any take get eight more Baker takes (`--only unheard.tsv`), and are
   picked again.
5. **Second voice**: Baker says some words wrong in every take, and the same way each time (三 as cān, 饭 as dàn, 忙 as
   méng, 万 as an English "one"). Those clips are recorded with
   [Kokoro v1.1-zh](https://huggingface.co/hexgrad/Kokoro-82M-v1.1-zh), forced the same way (erhua joins its syllable),
   in eight takes at 0.9× by four of its female speakers (zf_072, zf_099, zf_092, zf_007), then eight at 1.0× by four
   (zf_072, zf_047, zf_004, zf_001) for those still wrong, which brought back 三, 谁, 晚 and 万. Kokoro gets the tone
   wrong more often (on a quarter of its lone syllables, against a few of Baker's lone third tones that the tone
   checker hears as rising), so a Kokoro clip is kept only if the tone checker heard every tone right too. A clip
   that does not pass is left out, and the app says it with its usual voice.
6. **Pack** (`scripts/sounds/pack.mjs`): trimmed, levelled, MP3 at 32 kb/s mono (every browser decodes it), joined into
   files of about 1.5 MB, with `index.json` saying where each clip is. Traditional forms share the clip of the
   simplified word. The result is committed in `content/sounds/zh/` and copied, renamed by hash, by
   `npm run content`.

## What the pack holds

3,004 clips in 8.9 MB (4,356 entries, counting traditional forms): 2,860 by Baker and 144 by Kokoro.

| Items           | With a clip |
| --------------- | ----------: |
| HSK 1 words     |     493/499 |
| HSK 2 words     |     741/747 |
| HSK 3 words     |     949/955 |
| Course words    |       88/89 |
| Toned syllables |     733/786 |

Left out, because no take of either voice passed: 19 words (忙, 男, 南, 难, 少, 外, 或, 鸟, 提, 咱, 厂, 活, 仍, 团, 拿到,
心里, 吵架, 要是, 钥匙) and 53 syllables, most of them rare or neutral-tone forms (nǎo, sào, shào, ne…). The app says
these with its usual voice, as before.

## Voices compared

94 test items (60 HSK words, 34 lone syllables). "Heard right" is SenseVoice writing exactly the word, or for a
syllable a character with that reading; "tones right" is the share of syllables the app's tone checker accepts.

| Voice                               | How                                 | Heard right | Tones right |
| ----------------------------------- | ----------------------------------- | ----------: | ----------: |
| Piper Huayan (the in-browser voice) | the app's own text                  |       38/94 |       56.7% |
| Melo TTS zh_en                      | forced readings                     |       32/94 |       29.1% |
| VITS fanchen-C                      | forced readings                     |       54/94 |       53.0% |
| Kokoro 1.1 zh, best of 34 speakers  | forced readings                     |       68/94 |       66.4% |
| Matcha Baker, 1.0×                  | forced readings                     |       70/94 |       79.1% |
| **Matcha Baker, 0.9×**              | forced readings, neutral tone fixed |   **79/94** |   **76.9%** |
| As shipped: best of up to 28 takes  | Baker, then Kokoro                  |    81/82 \* |    91.9% \* |

\* Of the 94 items, 82 are in the pack's list; the other 12 are phrases (一个, 很好, 喝水…) or syllables no HSK 1–3
word uses (bá, dèng…).

Baker at 0.9× was the clearest; slower than that (0.85×, 0.8×) the recogniser heard it less well. Baker rarely says a
neutral tone outside particles and suffixes, so other neutral syllables take their character's own tone (as Baker's
own lexicon does), which the recogniser heard better. Its output differs from take to take, which is what makes
picking the best of four worth it.

## In the app

- **Words** (`src/engines/sounds/`, `VoiceProvider`): any Mandarin word with a recording plays it, wherever the app
  says a word (word sheet, lessons, review, the feed). Sentences, stories and conversations still use a voice. The
  word sheet passes the entry's reading, so 行 in 银行 is háng.
- **Speed**: the recordings are a little slower than normal speech; a slower speed is time-stretched as for the
  voices (`src/tts/stretch.ts`).
- **The character page**: each Mandarin reading bubble plays that syllable on its own (中 zhòng), not a word.
- **Sound by sound** (word sheet): each syllable as it is said in the word, after tone changes, to play one at a
  time or all slowly and then the whole word, with a note on any tone that changes (你 nǐ is said ní here).
- **Memory**: the pack's files are read from the cache as clips play; at most three (about 4.7 MB) are kept in memory.
  A word plays in a few milliseconds, with no voice model loaded.

## Making the pack again

Needs Python with `sherpa-onnx`, `numpy` and `soundfile`, Node, and ffmpeg with libmp3lame. Download and unpack
`matcha-icefall-zh-baker`, `vocos-22khz-univ.onnx`, `kokoro-multi-lang-v1_1` and
`sherpa-onnx-sense-voice-zh-en-ja-ko-yue-2024-07-17` from the sherpa-onnx releases. Then make the list:

```bash
npm run content
```

```bash
node scripts/sounds/list.mjs /tmp/sounds/items.json
```

Record four Baker takes of every clip, and pick:

```bash
python -I scripts/sounds/record.py BAKER_DIR SENSEVOICE_DIR /tmp/sounds/items.json /tmp/sounds/takes --vocoder vocos-22khz-univ.onnx --takes 4
```

```bash
npx tsx scripts/sounds/pick.mts /tmp/sounds/items.json /tmp/sounds/takes
```

Eight more Baker takes of the clips no take was heard right in (`unheard.tsv`), then pick again:

```bash
python -I scripts/sounds/record.py BAKER_DIR SENSEVOICE_DIR /tmp/sounds/items.json /tmp/sounds/takes --vocoder vocos-22khz-univ.onnx --takes 8 --only /tmp/sounds/takes/unheard.tsv
```

```bash
npx tsx scripts/sounds/pick.mts /tmp/sounds/items.json /tmp/sounds/takes
```

Kokoro for the clips still heard wrong, then pick again and pack:

```bash
python -I scripts/sounds/record.py KOKORO_DIR SENSEVOICE_DIR /tmp/sounds/items.json /tmp/sounds/takes --speakers 39,57,54,9 --takes 8 --only /tmp/sounds/takes/unheard.tsv
```

```bash
npx tsx scripts/sounds/pick.mts /tmp/sounds/items.json /tmp/sounds/takes
```

```bash
node scripts/sounds/pack.mjs /tmp/sounds/items.json /tmp/sounds/takes
```

Recording the 3,072 clips in four takes takes about half an hour on four CPU cores.

## Licence

The Matcha Baker model is Apache-2.0, but it learned from the
[Baker Chinese Standard Mandarin Speech Corpus](https://en.data-baker.com/datasets/freeDatasets/), which is for
non-commercial use only. The recordings carry that condition: fine for this free app, not for a commercial one.
