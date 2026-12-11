# Offline-first content

The translator already works offline after one download. The learning side follows the same rule:
everything needed to study can be downloaded, and nothing breaks in airplane mode.

## What is cached automatically

The service worker precaches the app shell, fonts and the **Core pack**:

- Foundations, HSK 1–2 and Cantonese Survival vocabulary with glosses and romanisation;
- lessons, stories and scene scripts for HSK 1;
- stroke data and pictures for those characters;
- look-alike neighbours for those characters.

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
- **QR transfer**: the snapshot split into ~1.5 KB frames shown as a looping QR code; the other
  device scans them in any order.
- **Merge**: last writer wins per record (`updatedAt`); logs and saved words are combined; daily
  stats take the larger value.
- **Anki and Pleco**: flashcard export and import as tab-separated text.

## Missing data

A feature that needs a pack that is not downloaded shows "Needs download · 4 MB" with a button, not
a network error. Online embeds are the only online-only feature and are labelled as such.
