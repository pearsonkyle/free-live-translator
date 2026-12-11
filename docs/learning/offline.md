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

| Pack               | Contents                                              |
| ------------------ | ----------------------------------------------------- |
| HSK 3–4            | Vocabulary, glosses, romanisation                     |
| Dictionary         | The full CC-CEDICT dictionary                         |
| All stroke data    | hanzi-writer-data for about 9,500 characters          |
| Look-alikes (full) | Neighbours for every character + shape-search vectors |
| Study buddy        | The 3D head, backdrops and Talk scenarios             |
| Speech recognition | SenseVoice (existing download)                        |
| Translation        | Opus-MT zh↔en (existing download)                     |
| Voices             | Huayan, Xiaomai, Lessac, Ryan (existing downloads)    |

Packs are hash-pinned, served from the app's own origin, downloaded in parts (resumable) and stored
in the Cache API, reusing the model downloader (`src/models/downloader.ts`).

## Get ready for a trip

Pick what to take, see the total size against `navigator.storage.estimate()`, and download it in
one go. The app asks for persistent storage (`navigator.storage.persist()`) so the browser does not
evict it. "Ready to talk" bundles the buddy pack, speech recognition and one voice.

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

A feature that needs a pack that is not downloaded shows "Needs download · 4 MB" with a button, not
a network error. Online embeds are the only online-only feature and are labelled as such.
