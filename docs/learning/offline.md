# Offline-first content

The translator already works offline after one download. The learning side follows the same rule:
everything needed to study can be downloaded, and nothing breaks in airplane mode.

## What is cached automatically

The service worker precaches the app shell, fonts and the **Core pack**:

- Foundations, HSK 1–2 and Cantonese Survival vocabulary with glosses and romanisation;
- lessons, stories and scene scripts for HSK 1;
- stroke data and pictures for those characters;
- look-alike neighbours for those characters.

### Built so far (0.20)

`npm run content` (`scripts/build-content.mjs`) fetches the pinned sources into `.cache/content`,
checks each SHA-256 and writes `public/content/`:

| File                                   | Contents                                                                                            |
| -------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `manifest.json`                        | Every file with its size and SHA-256 (format 1)                                                     |
| `core/words-N.<hash>.tsv`              | About 51,000 words: all of HSK 3.0, every single character and the 30,000 most frequent other words |
| `core/chars.<hash>.json`               | About 9,500 characters: parts, radical, origin hint, readings, HSK level, frequency                 |
| `core/pictures.<hash>.json`            | OpenMoji outlines for about 170 everyday words, drawn in the theme's ink                            |
| `core/strokes/sN.<hash>.json`          | Stroke order for the HSK characters (16 buckets by code point)                                      |
| `dictionary/words-N.<hash>.tsv` (pack) | The other 73,000 CC-CEDICT words                                                                    |
| `strokes/sN.<hash>.json` (pack)        | Stroke order for every character (64 buckets)                                                       |
| `sounds/*.<hash>.{json,bin}` (pack)    | Recorded word sounds: an index and MP3 clips joined into files of about 1.5 MB                      |
| `licences/*.txt`                       | The licence texts of the sources                                                                    |

Word files are tab-separated: simplified, traditional (empty when the same), numbered pinyin,
jyutping, jieba frequency, HSK level (7 for 7–9) and definitions joined by `/`. Readings are ordered
so that the everyday one comes first (the HSK reading, lowest level first). The core is about
8 MB (about 3.4 MB compressed) and is precached; the packs are 7 MB and 31 MB.

Content is loaded by `src/content/store.ts`. Pack files are read only from the pack cache, never
fetched by a page, so a page never starts a large download by itself.

## Optional packs

Listed in **Me → Offline library** with their size, a progress bar and a delete button. Modules
that are ready show a "Ready offline" chip.

| Download           | Contents                                                                                                           | Size             |
| ------------------ | ------------------------------------------------------------------------------------------------------------------ | ---------------- |
| Full dictionary    | The other 73,000 CC-CEDICT words                                                                                   | 7 MB             |
| Stroke order       | hanzi-writer-data for about 9,500 characters                                                                       | 31 MB            |
| Look-alikes (full) | Neighbours for every character + shape-search vectors                                                              | 1.5 MB           |
| Word sounds        | Recordings of every HSK 1–3 word and syllable ([word-sounds.md](word-sounds.md))                                   | ~10 MB           |
| Speech recognition | SenseVoice and Silero VAD (sherpa-onnx)                                                                            | ~240 MB          |
| Translation        | Opus-MT zh↔en                                                                                                      | ~130 MB          |
| Voices             | Huayan (Mandarin), Xiaomai (Cantonese track) and the voice engine; English voices are in the translator's settings | 62 + 109 + 11 MB |

Packs are hash-pinned, served from the app's own origin, downloaded in parts (resumable) and stored
in the Cache API, reusing the model downloader (`src/models/downloader.ts`).

## Saving everything automatically (0.28)

After the first visit the app saves the rest for airplane mode by itself, one item at a time, in the
background (`src/offline/`). This replaced "Get ready for a trip".

**What, in order** (`plan.ts`, `sources.ts`):

1. the learning packs: word sounds, full dictionary, stroke order, look-alikes (about 50 MB);
2. speech recognition;
3. the Mandarin voice;
4. translation;
5. the Cantonese voice, only on the Cantonese or Both track.

Each item writes the **same caches and keys the workers read** (`sherpa-models-v1`,
`mt-models-v1`, `tts-voices-v1`, `content-packs-v1`), with the same SHA-256 checks, so saving never
starts a worker, runs WebAssembly or holds a model in memory. Files already verified are skipped,
so a cut-off download carries on where it stopped. A manifest that is missing (a 404, or the app's
own page on hosts that answer every path with it) means "Not in this version".

**When it waits** (`syncBlocker`):

| Situation                                          | What it does                                       |
| -------------------------------------------------- | -------------------------------------------------- |
| No connection                                      | Waits, and carries on when the connection is back  |
| Mobile data (`connection.type` cellular, or 2g/3g) | Asks first: "Use mobile data", for this visit only |
| Data saver on (`connection.saveData`)              | Asks first, the same way                           |
| Free space under 1.2× what is left to save         | Asks first: "Try anyway"                           |

Between files it checks the connection again; it also listens for `online`, `offline` and
connection changes, stopping a download in the middle when the connection turns into mobile data.
It asks for persistent storage (`navigator.storage.persist()`) once, when saving starts.

**Where it shows** (`SyncStatus.tsx`, `SyncPanel.tsx`):

- phones: a thin line over the tab bar while saving, and a small "Save for offline?" question
  above it when it needs an answer, which can be put away for the visit;
- wide screens: "Saving for offline 34 %" with Pause at the foot of the rail, then "Ready for
  airplane mode";
- **Me → Offline library → Airplane mode**: the status with Pause, Resume or Try again, each item
  with its size and state, and the switch **Save everything for offline automatically** (on by
  default; off turns it into a "Save everything now" button);
- screen readers hear only when it finishes or asks, never the percentage.

**Never saved by itself**: a language model for the assistant (an opt-in download, 0.30) and online
videos, which always need a connection.

### The airplane-mode check

`npm run e2e:offline` (`scripts/e2e-offline.mjs`, also in CI) opens the built app on a fresh
profile, waits for the saver to finish, turns the network off and opens every page
(`scripts/app-pages.mjs`), failing on any request that does not succeed or goes to another site.
It checks that a word and a character's stroke order that only the packs have are found, and with
the real models it translates a sentence and reads it aloud with no connection. Without the models
(a local build) it serves small made-up model files, which checks saving but not running them.

The service worker precaches every route's code and the Latin Extended font subset, which has the
tone marks of pinyin (ā, ǎ, ü).

## Your progress

Progress lives in IndexedDB on the device. It can be moved without a server:

- **Backup file**: a gzip JSON snapshot to save, share (Web Share) or import.
- **QR transfer** (built in 0.21): the snapshot split into frames of 700 bytes, each written as
  `LT1:<id>:<i>/<n>:<CRC32>:<Base45>` so it fits the QR alphanumeric mode, and shown as a loop at
  5 codes a second (2 with Calm visuals or Reduce motion). The other device reads them with its
  camera (`BarcodeDetector`, or `jsQR` loaded only when needed) in any order, shows which are still
  missing, checks each CRC and then offers the usual merge preview.
- **Merge**: last writer wins per record (`updatedAt`); logs and saved words are combined; daily
  stats take the larger value (and the smaller goal).
- **Anki and Pleco** (built in 0.21): export the words in review as tab-separated text, for Anki
  with the columns simplified, traditional, pinyin, jyutping, meaning, sentence, source and tags,
  and for Pleco as `简[繁]⇥pinyin⇥meaning` under one category. Import reads Anki and Pleco exports,
  CSV with named columns, or any list with one word a line, shows a preview, and adds the words to
  review as new cards.

## Missing data

A feature that needs a pack that is not downloaded points to the Offline library instead of
showing a network error. Online embeds are the only online-only feature and are labelled as such.
