# Free Live Translator

A free live translator between Chinese and English that runs entirely on your
phone. It listens to Mandarin or Cantonese and shows the English as people
talk, and turns your English (spoken or typed) into Chinese for the people at
the table. No account, no server: audio and text never leave the device, and it
works offline after the first download.

**Open it:** https://pearsonkyle.github.io/free-live-translator/

<p align="center">
  <img src="docs/images/app.png" alt="The translator on a phone: Mandarin and Cantonese speech with English translations, and a typed English sentence shown in Chinese" width="300">
  &nbsp;
  <img src="docs/images/settings.png" alt="Settings: interface language, translate my English into Mandarin, Chinese only and battery saver" width="300">
</p>

## What it does

- **Hear Chinese, read English.** Mandarin and Cantonese speech is written down
  and translated line by line while people talk.
- **Speak or type English, show Chinese.** Your English appears large in
  Mandarin (Simplified) or in Hong Kong Traditional characters for Cantonese
  readers.
- **Read aloud.** Optional voices speak the Chinese for your English, or the
  English for what you heard (Mandarin, Cantonese and two US English voices).
- **English or Chinese interface.** English, 简体中文 or 繁體中文, picked from
  the phone's language on the first visit. The interface also decides whose
  side the app is on. In English it is the English speaker's: type English to
  show in Chinese. In Chinese it is the Chinese speaker's: type Chinese to show
  as large English, heard English is translated into Chinese to read, "Show my
  Chinese in English" puts your spoken Chinese up as large English, and read
  aloud speaks that English.
- **Works offline.** After the first visit the app saves everything for
  airplane mode in the background (speech recognition, translation, voices
  and the full dictionary: about 480 MB, or 590 MB with the Cantonese voice,
  resuming if cut off). It waits for Wi-Fi, asks before using mobile data and
  loads by itself on later visits.

## Learning Chinese (in progress)

The app is growing into a free place to learn to read, speak and write Mandarin
and Cantonese, built around the translator. Since version 0.19 it has tabs for
**Translate**, **Learn**, **For you**, **Review** and **Me**. **Me** already has
six colour themes, a calm mode, text and character sizes, learning
preferences, an offline library and backup files that combine progress from
several devices.

Since version 0.20 there is also a dictionary and a reader, offline:

- **Dictionary** (Learn → Dictionary): search by characters, pinyin with or
  without tones, or English. Each word has its readings (pinyin and jyutping)
  in tone colours, audio, a picture for common words, its characters and the
  longer words that contain it.
- **Characters**: tap a character for its stroke order, the parts it is built
  from, its origin and the characters that contain it. Long-press (or right
  click) any character in a text to enlarge it.
- **Reader** (Learn → Reader): paste Chinese, or open a `.txt`, `.srt` or
  `.vtt` file. Every word can be tapped; the words you have not saved yet are
  listed by how useful they are, and the text can be read aloud sentence by
  sentence at 0.5–1.5× speed. On Android, text shared to the installed app
  opens here.
- **Translator**: tap a Chinese word in a heard line to look it up. With
  traditional characters chosen in Me, heard Chinese is shown in Hong Kong
  characters.
- **Saved words** are kept on the device, with the sentence they came from.

Since version 0.21 there is spaced review and a progress page:

- **Review**: cards come back just before you would forget them (FSRS). New
  words come from HSK 1, HSK 2 and Cantonese survival decks, your saved words
  and imported lists, up to a daily limit you choose. Cards can test reading,
  recall from the meaning, or listening. On a computer, Space shows the answer,
  1–4 grade it and Z takes an answer back.
- **Progress** (Me): streak or study days, words and characters known,
  minutes, a study calendar, cards coming up, deck health and the share of each
  HSK level you know. Playful shows XP, a daily goal ring and streak freezes;
  Classic leaves them out.
- **Moving progress**: besides backup files, a phone can show a loop of QR
  codes for a laptop's camera to read, with no cable or internet. Words in
  review export to Anki or Pleco, and word lists import from them.

Since version 0.22 there is a course:

- **Lessons**: Foundations (how Chinese works, pinyin and the four tones,
  Jyutping and the six tones, strokes and radicals, numbers and money), HSK 1
  units 1–4 (the last one is _At work 工作_) and a Cantonese survival unit:
  22 lessons with pictures, grammar cards and ten kinds of exercise (meaning,
  characters, reading, tones, listening, matching, word order, gaps, typing
  pinyin or Jyutping, and questions). A missed question comes back once at the
  end; the words go into review. On a computer, number keys answer and Enter
  checks.
- **Playful or Classic**: Playful is a path of lessons taught one step at a
  time, with XP. Classic is a table of contents, and each lesson is one page,
  like a textbook. Nothing is locked.
- **Stories**: five short graded stories, read aloud line by line at the speed
  you choose, with translations on request and questions at the end.
- **Where to start**: a few questions the first time you open Learn, an
  optional placement test that puts the words you already know into review,
  and an HSK 1 readiness test you can take whenever you like.

Since version 0.23 there is writing practice and look-alike characters:

- **Writing** (**Write it** on any character page): write with a finger, pen
  or mouse on a 米字格 grid. _Trace_ shows the character under the grid,
  _Guided_ checks each stroke as you draw and shows the next one after two
  misses, and _Free write_ scores the whole character at the end. The score
  (out of 100) comes from geometry, not a downloaded model: stroke shape,
  order, direction, position and overlap, with each stroke coloured and a
  plain tip such as "Stroke 2 goes top to bottom".
- **Writing in review**: turn on _Writing_ in Review's options, and cards ask
  you to write the word from its meaning; the score suggests the grade.
- **Look-alikes**: every character page lists the characters of nearly the
  same shape (己 已 巳, 人 入), with a little map of how alike they are. The
  _Look-alikes_ drill (Learn → Tools) asks which one has a meaning, and lesson
  questions now offer look-alikes as wrong answers.
- **Draw to search** (Dictionary): draw a character you cannot type and pick
  it from the closest shapes.

Since version 0.24 there is speaking practice, measured on the device:

- **Tones** (Learn → Tools): say a syllable or a word and see your pitch drawn
  over the tone, with which tone each syllable sounded like. Sets cover the
  four Mandarin tones, tone pairs, tone changes such as 你好 _ní hǎo_, and
  Cantonese's six tones. Measure your voice range once for steadier results;
  **Me** shows a grid of the tones you mix up.
- **Shadowing** (Learn → Tools): listen to a line from a story or a lesson,
  say it, and see which characters the translator's speech recogniser
  understood, and whether a miss was the tone, the first sound or the vowel.
  The recogniser fills in from context, so it is kinder than a teacher.
- **Speaking in lessons**: some lessons now ask you to say a word aloud. It is
  practice: it is never marked wrong, and you can skip it.

Recordings stay in the browser and are not kept.

<p align="center">
  <img src="docs/images/learn.png" alt="Learn on a phone: the lesson up next, and the course path with two lessons done" width="300">
  &nbsp;
  <img src="docs/images/lesson.png" alt="A lesson question: which is company? 公司 is picked and marked right" width="300">
</p>

Since version 0.25 there are clips and the **For you** tab:

- **Clips** (Learn → Tools): five short drawn scenes (a café, the office
  _工作_, a family dinner, a taxi and Cantonese dim sum), read aloud line by
  line by the device's voice. Play, step through the lines, loop one, slow it
  to 0.75× or 0.5×, or hide the translation; each line has a word worth saving
  with a **+**. On a computer, Space plays, ← → change line, L loops, S slows
  and T hides the translation.
- **Your own videos and recordings** (Clips): open a file and the
  translator's speech recogniser writes down what is said, on the device, with
  a translation of each line; a `.srt` or `.vtt` file skips the listening.
  Long files become study parts of two to three minutes. The transcript is
  kept; the file too, if you choose. Phones take files of up to 20 minutes.
- **Online video** (off unless you turn it on in **Me → Settings**): study a YouTube or
  Bilibili video line by line with its subtitles, or by listening along as it
  plays. The video loads from that site only after you agree, each time.
- **For you**: a scroll of scenes, picture words, look-alike quizzes and
  stories, with a nudge when cards are due. Nothing plays by itself. **My
  words** lists the words you saved from clips, reading and the translator,
  ready to send to review.

The everyday dictionary (about 51,000 words), stroke order and look-alikes
for common characters come with the app. The full dictionary, and stroke order
and look-alikes for every character, are downloads in **Me → Offline
library**. Since 0.28 they, the speech models and the voices are saved by
themselves after the first visit, so every page works in airplane mode (see
[offline](docs/learning/offline.md)).

Since version 0.26 you can **talk** in Chinese, and since 0.27 the app is
light by default, folds away the units you have finished and uses wide screens
in two columns:

- **Talk** (Learn → Conversations, or the end of a unit): six short
  role-plays, out loud: introductions, ordering coffee, a first day at work
  (_工作_), shopping, and in Cantonese, dim sum and a taxi. The barista,
  shopkeeper or driver speaks its line; answer by speaking or by typing. It
  understands answers said in different ways (我要茶, 我想喝茶, 茶…), and a tone
  slip still counts. When it is not sure it asks **Did you mean…?** and offers
  the line to say; **Help me say it** plays the possible answers first. Phrases
  you needed help with go to **My words** for review.
- **The voice, drawn**: each line is shown as a waveform that fills in as it
  is spoken, coloured by tone, with the pinyin of each syllable under it, so
  you can see the shape of what you hear. While you answer it shows your own
  voice. Nothing moves until something is said; you can turn it off in **Me →
  Settings**.
- **Achievements** (Me → Achievements): badges for words known, units and
  tests finished, good tone and writing scores, conversations and days
  studied. They are worked out from your progress by fixed rules; each one
  not yet earned says how to earn it and links there. They show only on the
  screen at the end of a lesson (or as a quiet line in Classic), never in the
  middle of one, with no pop-ups, sounds, streak warnings or leaderboards.

Since version 0.29 **Me** is a profile with its own **Settings** page, and the
app shows you your own habits:

- **Your habits** (Me → Your habits): when you study (weekday by hour), how
  long a study day is, how you come back after a break, what you open and what
  you finish, how often you are right first time and how many new words you
  meet per hour, week by week. Every chart has a table under it.
- **One estimate, with its formula**: the chance you study tomorrow, from your
  own last 60 days, shown as (followed + 1) ÷ (similar + 2). Beside it, how
  other learning apps use what they know about you, and what this one keeps,
  where, and how to delete it. **Delete my activity history** takes two taps.
- **A feed that follows you**: For you leans towards the kinds of thing you
  finish, keeps two cards in ten for what you do less, starts with your next
  lesson, and each card says **Why this?**. It changes once a day.
- **Settings**: appearance, learning (now with the daily limit of new review
  cards and status underlines), voice and speech, offline, your data and the
  interface language, in two columns on a computer.

Since version 0.30 you can bring **your own AI**, which is off until you set
it up in **Me → Settings → AI**:

- **Where it runs**: a model on your computer or network (LM Studio, Ollama or
  llama.cpp, with a **Test connection** button and help for each), or a small
  model downloaded once to run in this browser, even on a phone. You choose
  the model, see its size and the memory it needs, and agree before anything
  is downloaded from huggingface.co.
- **The helper**: a button on every page that answers questions about Chinese
  and about the app. It can open any page ("show me how to write 好"), look
  words up, explain a sentence word by word, quiz you, add words to review,
  start your next lesson or a conversation, and save **notes** with diagrams
  (characters, tones, sentence parts, tables). Anything it changes can be
  undone, and each kind of action can be switched off.
- **Exercises in the chat**: ask for a quiz, a tone drill, a matching game or
  a word-order puzzle and play it right there; the ones you miss go to review.
- **Checked, not trusted**: the model only picks the words. Readings,
  meanings, tones and wrong options come from the app's dictionary. Each reply
  is checked: a reading that is not the dictionary's, Chinese that is not a
  word, a made-up word given a meaning, or a number about you that the app did
  not give it is pointed out under the reply.
- **Pictures and sound**: with a model that can see or hear (LFM3 Omni in the
  browser, or a vision model on your server), attach a photo of a sign or a
  menu, or a short recording, and ask what it says. The model copies the
  Chinese; the dictionary gives the readings and meanings.
- **Interactive pages** (off unless you allow them): the model can write a
  small page with code, such as a drill or a game, which runs sealed off from
  the app, its data and the internet. Its code is one tap away.
- **Chat freely** (Talk): an open conversation in simple Chinese, kept to the
  words you know, with readings, new words to add and a gentle correction of
  what you wrote.
- **MCP server**: desktop AI apps such as Claude Desktop can use the same
  tools on a backup of your data; see [mcp/README.md](mcp/README.md).

Which small models work well, how they were tested, and how to reach a model on
your network from the hosted site: [docs/ai.md](docs/ai.md).

Since version 0.31 the course goes from your first sounds to **HSK 3**, with a
year plan to pace it:

- **HSK 1 to HSK 3**: 8 HSK 1 units, 10 HSK 2 and 12 HSK 3, 244 lessons in
  all. Each unit has its own grammar (了 and 过, 比, 得, directions, 把 and
  被, results, 是…的, 就 and 才, and more) with a grammar card, notes,
  speaking, tones, writing and listening, a graded story and a conversation in
  Talk. Each level ends with a readiness test and has its own review deck and
  badges.
- **Every HSK 1–3 word**: all 2,237 words and readings of HSK 3.0 levels 1–3
  are taught. Those that do not fit a unit's theme come in short **word sets**
  of about ten, most useful first, alongside the units of their level.
- **One new word at a time**: every sentence in the course brings at most one
  word you have not met yet, and every reading matches the dictionary. A check
  enforces both whenever the content is built.
- **Year plan** (Me → Year plan): HSK 1 in weeks 1–12, HSK 2 in 13–28, HSK 3
  in 29–48, then four weeks of review and tests. It shows this week's
  lessons, what a day takes (a short lesson most days, six or seven new words
  and 15–20 minutes) and how many days ahead or behind you are, never with
  guilt. You can move
  its start date. Learn and Your habits show where you are in it, and the
  helper's next step follows it.
- **Stories** on Learn are grouped by level.

What you say is understood on the device and never leaves it. See the
[plan and designs](docs/learning/README.md).

## How to use it

1. Open the link above in Safari (iPhone) or Chrome (Android), then **Share →
   Add to Home Screen** so it opens like an app.
2. On the first visit tap **Download models** (about 370 MB, use Wi-Fi).
3. Tap **Start listening** and put the phone on the table.
4. The gear button opens Settings: the interface language, **Translate my
   English into** (Mandarin or Cantonese), **Chinese only** (ignore English
   speech), **Battery saver**, the voices and diagnostics.
5. The copy button on a line copies its translation. The bin button at the top
   clears the transcript; tap it again within a few seconds to confirm.

<p align="center">
  <img src="docs/images/app-zh-hant.png" alt="The same screen with the interface in Traditional Chinese" width="300">
  &nbsp;
  <img src="docs/images/voices.png" alt="Settings, Voices: Huayan downloaded; Xiaomai, Lessac and Ryan available to download" width="300">
</p>

Good to know:

- Cantonese output is standard written Chinese in Hong Kong characters, which
  Cantonese speakers read, not spoken-style Cantonese (佢哋, 係, 唔).
- The Cantonese voice is slow (a sentence takes a few seconds to start) and
  sounds less natural than the Mandarin one. Without it, the Mandarin voice
  reads Cantonese text in Mandarin.
- Noisy rooms and several people talking at once make mistakes more likely.

## How well it works

Measured on 400 recorded sentences from
[FLEURS](https://huggingface.co/datasets/google/fleurs) (200 Cantonese, 200
Mandarin). Lower error is better.

| Speech recognition                       | Characters wrong |
| ---------------------------------------- | ---------------- |
| Quiet room                               | 5% (7% live)     |
| Steady background noise                  | 7%               |
| Speaker across the room                  | 10%              |
| Crowd talking, a little quieter than you | 10%              |
| Crowd talking, almost as loud as you     | 19%              |

| Translation, everyday sentences | Right meaning                                       |
| ------------------------------- | --------------------------------------------------- |
| Mandarin to English             | 12 of 15                                            |
| Cantonese to English            | 12 of 15 (6 of 10 on sentences it was not tuned on) |

| Speed (desktop Chrome, one core) | Time                                   |
| -------------------------------- | -------------------------------------- |
| Speech recognition               | about a quarter of the speech's length |
| Translation                      | 0.1 to 0.3 s per sentence              |
| Loading from storage on launch   | about 4 to 5 s                         |
| Mandarin and English voices      | starts in under 1 s                    |
| Cantonese voice                  | about 3 s of work per 1 s of speech    |

| Download                                 | Size                  | When                  |
| ---------------------------------------- | --------------------- | --------------------- |
| Speech recognition (SenseVoice)          | 240 MB                | first visit           |
| Chinese to English translation           | 113 MB                | first visit           |
| English to Chinese translation           | 128 MB                | first time it is used |
| Voice engine                             | 11 MB                 | with the first voice  |
| Voices: Huayan / Xiaomai / Lessac / Ryan | 62 / 109 / 18 / 18 MB | only if you pick one  |

The tests used read-aloud speech with simulated noise, not real dinners, so
expect real conversations to do somewhat worse. Full results, including every
model that was compared and how each voice was chosen:
[docs/benchmarks.md](docs/benchmarks.md).

## Models

All open models, run in the browser with
[sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx) and
[transformers.js](https://github.com/huggingface/transformers.js):

| Job                | Model                                                                                                                                                |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Detect speech      | [Silero VAD](https://github.com/snakers4/silero-vad)                                                                                                 |
| Write down speech  | [SenseVoice small](https://github.com/FunAudioLLM/SenseVoice) (Mandarin, Cantonese, English)                                                         |
| Chinese to English | [Opus-MT zh-en](https://huggingface.co/Xenova/opus-mt-zh-en), 8-bit                                                                                  |
| English to Chinese | [Opus-MT en-zh](https://huggingface.co/Xenova/opus-mt-en-zh), 8-bit, plus [OpenCC](https://github.com/BYVoid/OpenCC) tables for Hong Kong characters |
| Read aloud         | Piper and VITS voices from [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx/releases/tag/tts-models); see [docs/tts.md](docs/tts.md)              |

Every file is pinned by SHA-256 in `scripts/` and served from the site itself,
so the app never contacts another server. There are three exceptions, each off
until you turn it on: online video in Clips, which asks before each video loads
from YouTube or Bilibili; an AI model you download from huggingface.co to run
in the browser (pinned by SHA-256 too); and an AI server of your own that you
connect in Settings → AI.

Learning data, built by `scripts/build-content.mjs` from pinned sources (see
**About** in the app and `content/licences/` in the build):
[CC-CEDICT](https://cc-cedict.org/wiki/) (CC BY-SA 4.0), the
[HSK 3.0 list](https://github.com/ivankra/hsk30) (MIT),
[jieba](https://github.com/fxsjy/jieba) word frequencies (MIT),
[Make Me a Hanzi](https://github.com/skishore/makemeahanzi) (LGPL-3.0+),
[hanzi-writer-data](https://github.com/chanind/hanzi-writer-data) stroke order
and the look-alike shapes computed from it (Arphic PL), [OpenMoji](https://openmoji.org) pictures (CC BY-SA 4.0) and
[to-jyutping](https://github.com/CanCLID/to-jyutping) (BSD-2-Clause).

## For developers

```sh
npm ci
npm run models   # one-time: download the speech, translation and voice models
npm run content  # one-time: build the dictionary, characters, stroke order and look-alikes into public/content
npm run dev      # http://localhost:5173/free-live-translator/
npm run test     # unit tests
npm run lint     # ESLint + Prettier
npm run build    # production build to dist/
npm run e2e      # headless Chrome check of the build
npm run mcp:build # the MCP server, to mcp/dist/server.mjs (see mcp/README.md)
```

Every push to `main` is tested, built and published to GitHub Pages by
`.github/workflows/deploy.yml`. The screenshots above come from the real build
and are retaken by the **README screenshot** workflow in the Actions tab.

Code layout: `src/app` (shell, routes, settings), `src/features/*` (one folder
per screen; the translator is in `src/features/translator`), `src/data`
(IndexedDB through Dexie, backups and merging), `src/design` (themes and the
shared `design.css`), `src/engines` (dictionary, word splitting, romanisation,
characters: plain functions with tests) and `src/content` (loading the content
build and the optional packs). Course text is English for now; the interface around it
is in English, 简体中文 and 繁體中文.

More detail: [learning app](docs/learning/README.md), [your own AI](docs/ai.md), [hosting](docs/hosting.md), [speech recognition tests](docs/asr-eval.md),
[translation tests](docs/mt-eval.md), [quiet voices](docs/quiet-voices.md),
[long sessions](docs/long-sessions.md), [voices](docs/tts.md) and the original
[plan](PLAN.md).
