# Free Live Translator

Learn Chinese for free, right in your browser. Mandarin first, Cantonese too.
It also has a live translator for when you talk with real people.

No account, no ads, no tracking. After the first visit it works offline.

**Open it:** https://pearsonkyle.github.io/free-live-translator/

<p align="center">
  <img src="docs/images/learn.png" alt="Learn: the next lesson, the year plan and the course by level" width="195">
  <img src="docs/images/lesson.png" alt="A lesson question: what does 爸爸 mean? dad is picked and marked right" width="195">
  <img src="docs/images/review.png" alt="A review card for 什么 with its readings, meanings and the Again, Hard, Good and Easy buttons" width="195">
  <img src="docs/images/talk.png" alt="Talk: ordering coffee from a barista, with Speak, Help me say it and Type instead" width="195">
</p>

## What you can do

- **Learn.** A course from your very first sounds up to HSK 3: 244 short lessons
  and all 2,237 HSK 1–3 words. A year plan tells you what to do each week.
- **Hear every word clearly.** Each HSK 1–3 word and each syllable has a
  recording with the right tones. Play a word sound by sound, slowly.
- **Review.** Flashcards that come back just before you forget them.
- **Speak.** Practise tones and see your pitch as a line. Have short
  conversations (32 role-plays) by speaking or typing.
- **Write.** Draw characters with your finger and get a score.
- **Watch and read.** 21 short cartoon scenes, graded stories, a dictionary and
  a reader for any Chinese text. You can study your own videos too.
- **For you.** A feed of scenes, words and quick quizzes. Nothing plays by itself.
- **Translate.** Put your phone on the table. It listens to Mandarin or
  Cantonese and shows the English. Say or type English and it shows big Chinese,
  with pinyin, for the other person.
- **Your own AI (optional).** Connect a model on your computer, or download a
  small one to your phone. It can explain sentences, quiz you and make notes.

<p align="center">
  <img src="docs/images/clip.png" alt="A cartoon scene at a café, with the line 你好！你想喝什么？ in tone colours" width="195">
  <img src="docs/images/feed.png" alt="For you: a picture word with a Save button, the next lesson and a school scene" width="195">
  <img src="docs/images/me.png" alt="Me: days studied, words and characters known, minutes, the daily goal and a study calendar" width="195">
  <img src="docs/images/app.png" alt="The translator: Mandarin and Cantonese speech with English under it, and a typed English sentence shown in Chinese" width="195">
</p>

## Your data stays with you

- Everything runs on your phone or computer. Your voice, your text and your
  progress stay there.
- On the first visit (on Wi-Fi) it saves about 600 MB, so every page works in
  airplane mode. It asks before it uses mobile data.
- No notifications, no streak guilt, no leaderboards.
- The app only loads files from its own site. Three things can reach other
  sites, and all three are off until you turn them on: online videos (YouTube
  or Bilibili), a phone AI model from Hugging Face, and your own AI server.

## Getting started

1. Open the link on your phone: Safari on iPhone, Chrome on Android.
2. Tap **Share → Add to Home Screen**. Now it opens like an app.
3. Go to **Learn** and start the first lesson. Or open **Translate**, tap
   **Start listening** and put the phone on the table.

The app itself can also be in 简体中文 or 繁體中文: **Me → Settings**.

<details>
<summary>More screenshots</summary>
<p align="center">
  <img src="docs/images/app-zh-hant.png" alt="The translator with the app in Traditional Chinese" width="195">
  <img src="docs/images/settings.png" alt="Translator settings: app language, translate my English into Mandarin, Chinese only and battery saver" width="195">
  <img src="docs/images/voices.png" alt="Voices: the Mandarin voice downloaded; Cantonese and two English voices ready to download" width="195">
</p>
</details>

## Good to know

- Cantonese translations use written Chinese with Hong Kong characters. Cantonese
  speakers read this, but it is not how they talk (no 佢哋, 係 or 唔).
- Noisy rooms, or people talking at the same time, cause more mistakes.
- The Cantonese voice is slow to start and sounds less natural than the Mandarin
  one.

## How well does it work?

We tested it on 400 recorded sentences from
[FLEURS](https://huggingface.co/datasets/google/fleurs) (200 Mandarin, 200
Cantonese).

| Test                             | Result                                 |
| -------------------------------- | -------------------------------------- |
| Speech to text, quiet room       | 5% of characters wrong                 |
| Speech to text, noise or a crowd | 7–19% wrong                            |
| Translation, everyday sentences  | right meaning 12 times out of 15       |
| Speed on a laptop (one core)     | text in about ¼ of the speech's length |
| Translation speed                | 0.1–0.3 s per sentence                 |

Real conversations will be a bit worse than these tests. All the numbers are in
[docs/benchmarks.md](docs/benchmarks.md).

## Thanks

This app is built on open models and open data.

- **Models**, run in the browser with
  [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx) and
  [transformers.js](https://github.com/huggingface/transformers.js):
  [Silero VAD](https://github.com/snakers4/silero-vad) (hears when someone
  talks), [SenseVoice small](https://github.com/FunAudioLLM/SenseVoice) (speech
  to text), [Opus-MT zh-en](https://huggingface.co/Xenova/opus-mt-zh-en) and
  [en-zh](https://huggingface.co/Xenova/opus-mt-en-zh) (translation),
  [OpenCC](https://github.com/BYVoid/OpenCC) (Hong Kong characters) and Piper
  and VITS voices from
  [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx/releases/tag/tts-models)
  (reading aloud, see [docs/tts.md](docs/tts.md)). The word recordings were made
  on a computer with the Matcha Baker voice from sherpa-onnx (Apache-2.0; its
  training data is for non-commercial use, see
  [docs/learning/word-sounds.md](docs/learning/word-sounds.md)), and the few
  that Baker says wrong with
  [Kokoro v1.1-zh](https://huggingface.co/hexgrad/Kokoro-82M-v1.1-zh)
  (Apache-2.0).
- **Data:** [CC-CEDICT](https://cc-cedict.org/wiki/) (CC BY-SA 4.0), the
  [HSK 3.0 list](https://github.com/ivankra/hsk30) (MIT),
  [jieba](https://github.com/fxsjy/jieba) word frequencies (MIT),
  [Make Me a Hanzi](https://github.com/skishore/makemeahanzi) (LGPL-3.0+),
  [hanzi-writer-data](https://github.com/chanind/hanzi-writer-data) stroke order
  and the look-alike shapes made from it (Arphic PL),
  [OpenMoji](https://openmoji.org) pictures (CC BY-SA 4.0) and
  [to-jyutping](https://github.com/CanCLID/to-jyutping) (BSD-2-Clause).

Every model file is pinned by SHA-256 and served from this site. The full
licences are under **About** in the app, and in `content/licences/` in the
build.

## For developers

```sh
npm ci
npm run models       # once: download the speech, translation and voice models
npm run content      # once: build the dictionary, strokes and course
npm run dev          # http://localhost:5173/free-live-translator/
npm run test         # unit tests
npm run lint         # ESLint + Prettier
npm run build        # production build in dist/
npm run e2e          # check the build in headless Chrome
npm run mcp:build    # MCP server for desktop AI apps (see mcp/README.md)
```

Each push to `main` is tested and published to GitHub Pages
(`.github/workflows/deploy.yml`). The screenshots come from the real app. To take
them again, run the **README screenshot** workflow in the Actions tab, or
`npm run screenshot` and `npm run readme-shots` on your computer.

Where things are: `src/features` has one folder per screen, `src/engines` has
the logic with tests (dictionary, word splitting, tones, writing scores),
`src/data` is storage and backups, and `content/` is the course.

More docs: [learning app](docs/learning/README.md),
[your own AI](docs/ai.md), [hosting](docs/hosting.md),
[benchmarks](docs/benchmarks.md), [voices](docs/tts.md) and the first
[plan](PLAN.md).
