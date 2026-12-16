# Reading translations aloud (text to speech)

Since v0.15.0 the app can read lines aloud: the Chinese for your English (for
the people at the table), and the English for heard Chinese (for you, ideally
through earphones). Everything runs on the device with the
[sherpa-onnx 1.12.20](https://github.com/k2-fsa/sherpa-onnx/releases/tag/v1.12.20)
WebAssembly build, the same engine and version as speech recognition.

## Voices

The offline saver includes Mandarin and adds Cantonese for Cantonese learners.
The full language install also includes English (Lessac and Ryan) and Cantonese for
all tracks. Individual voices are available in Settings → Voices. The shared
voice engine is about 11 MB.

| Voice     | Speaks                      | Download | Model                                                                                                                                             |
| --------- | --------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Huayan    | Mandarin, female            | 62 MB    | [Piper zh_CN huayan medium](https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-piper-zh_CN-huayan-medium.tar.bz2)            |
| AISHELL-3 | Mandarin, multiple speakers | 31 MB    | [sherpa-onnx voice catalogue](https://k2-fsa.github.io/sherpa/onnx/tts/pretrained_models/vits.html)                                               |
| Xiaomai   | Cantonese, female           | 109 MB   | [VITS Cantonese (xiaomaiiwn)](https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-cantonese-hf-xiaomaiiwn.tar.bz2)            |
| Lessac    | English (US), female        | 18 MB    | [Piper en_US lessac medium, int8](https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-piper-en_US-lessac-medium-int8.tar.bz2) |
| Ryan      | English (US), male          | 18 MB    | [Piper en_US ryan medium, int8](https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-piper-en_US-ryan-medium-int8.tar.bz2)     |

### Character voices and pronunciation

The Mandarin pack includes a separate cast model. Each of 30 character IDs
maps to a different speaker index in [cast.ts](../src/features/clips/cast.ts).
Cantonese has one voice, so character differences use pitch and pace.
Both packs run locally. The lower Cantonese comparison is labelled simulated.

The word buttons use Mandarin speakers 6 and 10. In a browser spot check,
the middle pitch estimates for 咖啡 were about 250 Hz and 140 Hz respectively.
These are approximate measurements for that word. The 8 kHz model can soften
consonants, and isolated 妈、麻、马、骂 did not always give distinct tone contours.
Use **Recording** and the syllable drills for tone work. Pitch and level
checks do not establish intelligibility or replace native-speaker review.

### Prerecorded scene dialogue

Seven characters have complete Mandarin dialogue sets made with [Qwen3-TTS CustomVoice](https://github.com/QwenLM/Qwen3-TTS) on a local Mac. The browser downloads 248 mono MP3 files (24 kHz, about 4.8 MB total) with the app. It does not load Qwen's weights. The [recording index](../content/clips/takes.json) matches the exact speaker and Chinese line. A changed line or a failed decode falls back to browser synthesis. Speed changes preserve pitch.

| Role         | Voice    | Lines | Estimated median pitch |
| ------------ | -------- | ----- | ---------------------- |
| Qiao         | Sohee    | 25    | 228 Hz                 |
| Xiaoming     | Dylan    | 12    | 166 Hz                 |
| Doctor       | Uncle Fu | 6     | 153 Hz                 |
| Ning         | Vivian   | 66    | 250 Hz                 |
| Teacher Lin  | Ryan     | 35    | 112 Hz                 |
| Detective An | Serena   | 68    | 222 Hz                 |
| Unit Seven   | Aiden    | 36    | 135 Hz                 |

The audio pass checked duration, silences, levels and approximate pitch in voiced frames. The local SenseVoice recognizer transcribed the encoded takes. We compared the resulting Pinyin with the script and rerendered mismatches. All 248 final files passed this text comparison. A recognizer can infer a word from context, so this cannot certify individual tones. Qiao and Xiaoming use 24 kHz recordings across all nine of their Mandarin scenes. Xiaoming’s takes use standard Mandarin with Dylan’s dialect override disabled. We checked pace and register on each new line, including the pronunciation of 北辰 in Qiao’s dialogue.

### English scene playback

The Audio menu appears when a local English voice is available. The full offline install uses Lessac and Ryan for English dialogue with pacing and register changes per role. A device with one English voice can use it for all roles. Switching the audio keeps the current line. English playback leaves the Chinese subtitle unhighlighted because word order and syllable counts can differ.

### Translation playback

- **Which voice reads what.** Chinese for "Translate my English into
  Mandarin" is read by Huayan. Chinese for "Cantonese" is read by Xiaomai if it
  is downloaded. Without a matching voice the app leaves Cantonese audio
  unavailable. English is read by the chosen English voice.
- **Xiaomai is slow.** It is the only offline Cantonese voice sherpa-onnx
  offers, and needs about 3 seconds of work per second of speech on a desktop
  CPU (a 2 s sentence takes about 6 s before it starts), and about 260 MB of
  memory while loaded. It reads the standard written Chinese the app produces
  in Cantonese pronunciation.
- **One voice in memory at a time.** Each voice runs in its own worker; using
  a different voice replaces it, and a voice unused for 3 minutes is unloaded.
  (sherpa-onnx 1.12.20 also cannot switch espeak-ng languages inside one
  runtime: a Mandarin voice loaded after an English one fails to speak.)
- **The mic ignores the app.** While a line is read, and for half a second
  after, microphone audio is dropped instead of transcribed; speech already
  under way is finished off first. This also means people cannot be heard
  while the app talks.
- **Read my Chinese aloud** (off by default) reads the Chinese for your
  English as soon as it appears. Each line also has a speaker button.
- **Slower and faster speech.** The voices' own speed setting hardly changes
  them: Huayan asked for half speed is only about 1.3 times longer. So a voice
  speaks at its natural pace and the clip is then time-stretched to the speed
  asked for, keeping its pitch (`src/tts/stretch.ts`, overlap-add with a short
  search so the waves line up). A story line that takes 1.9 s at 1× takes
  2.5 s at 0.75× and 1.6 s at 1.25×. Stretching a 4 s clip takes a few
  milliseconds. System voices use the browser's own speech rate.

## Words are recorded, not read (0.32)

Single words and syllables on the learning pages play recordings made ahead of
time with a clearer voice (Matcha Baker), with the dictionary's reading and tone
changes forced and every clip checked by a recogniser and the tone checker.
The in-browser voices still read sentences, stories and translations. See
[learning/word-sounds.md](learning/word-sounds.md).

## How the voices were chosen

Fifteen sherpa-onnx voices were run in the app's WebAssembly build (one thread,
in Node, on a 4-core cloud CPU) on the app's own test sentences (15 Mandarin,
15 Cantonese, 15 English). Intelligibility is the error rate of the app's own
recogniser (SenseVoice) on each voice's speech: character error rate for
Chinese, word error rate for English. Memory is the WebAssembly memory
actually used after loading and after the 15 sentences (each runtime reserves
512 MB of address space, but only touched pages count).

| Voice                         | Language  | Download | Memory (load / after) | Speed (RTF) | Recogniser error | Notes                         |
| ----------------------------- | --------- | -------- | --------------------- | ----------- | ---------------- | ----------------------------- |
| **Piper lessac medium int8**  | English   | 18.6 MB  | 53 / 79 MB            | 0.45–0.51   | 2.3%             | chosen                        |
| **Piper ryan medium int8**    | English   | 18.6 MB  | 53 / 75 MB            | 0.46        | 2.3%             | chosen (male)                 |
| Piper amy low int8            | English   | 18.6 MB  | 52 / 77 MB            | 0.34        | 2.3%             | 16 kHz, duller                |
| Piper amy low                 | English   | 61 MB    | 139 MB                | 0.23–0.28   | 3.4%             |                               |
| Kitten nano 0.2 fp16          | English   | 24 MB    | 159 / 177 MB          | 0.65–0.69   | 4.5%             | 8 voices, slower              |
| **Piper huayan medium**       | Mandarin  | 62 MB    | 139 / 153 MB          | 0.33–0.35   | 4.4%             | chosen; reads Traditional too |
| VITS aishell3                 | Mandarin  | 31 MB    | 77 / 115 MB           | 0.21        | 9.8%             | 174 voices, 8 kHz audio       |
| VITS fanchen-C                | Mandarin  | 118 MB   | 270 MB                | 2.6         | 0.0%             | too slow                      |
| Matcha baker + vocos          | Mandarin  | 125 MB   | 326 MB                | 0.39        | 1.6%             | too much memory               |
| Matcha zh-en + vocos          | Mandarin  | 126 MB   | 322 MB                | 0.27        | 1.1%             | too much memory               |
| MeloTTS zh_en                 | Mandarin  | 169 MB   | 369 MB                | 3.0         | 2.2%             | too slow and large            |
| **VITS Cantonese xiaomaiiwn** | Cantonese | 109 MB   | 258 MB                | 2.7–2.8     | 15% / 21%        | chosen: the only one          |
| same, 8-bit (our own)         | Cantonese | 37 MB    | 107 / 148 MB          | 3.2         |                  | smaller but slower; not used  |

- RTF is seconds of computing per second of speech; below 1 is faster than
  real time. A phone's single core is in the same range as this CPU, so expect
  similar or slightly slower numbers on an iPhone.
- The two Cantonese error rates are for colloquial Cantonese sentences and for
  the app's own output (standard written Chinese in Hong Kong characters).
  Part of it is the recogniser: SenseVoice itself makes 5.7% errors on
  recorded Cantonese.
- Loading a voice takes about 2 s (the engine plus the model), then the
  first sentence about 0.5 to 1 s for the Piper voices. In headless Chrome
  the build loaded Huayan in 2.4 s and spoke a 1.8 s sentence in 0.75 s.

## Build

`scripts/fetch-tts.mjs` (part of `npm run models`) downloads the pinned
archives (`scripts/tts-config.mjs`, SHA-256 checked), keeps only the files
each voice needs (the espeak-ng data is cut to one language, about 1 MB),
joins them into one bundle per voice and splits it into 20 MiB parts for the
resumable downloader. The runtime's glue script normally loads a voice baked
into a data package; that loader is cut out, checked against exact markers,
so voices are written into its file system at run time instead.

Licences: the Piper voices come from the Piper project (Lessac: Blizzard 2013
data; Ryan: RyanSpeech), Huayan's training data has no stated licence, and
Xiaomai is a community VITS model. They are fine for personal use; check
before any public or commercial release.
