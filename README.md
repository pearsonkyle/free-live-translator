# translation-website

Offline Chinese (Mandarin + Cantonese) → English live translator, built as an
installable iPhone PWA, that can also turn your own English into Chinese. See
[PLAN.md](PLAN.md) for the full plan and phases.

Live site: https://pearsonkyle.github.io/translation-website/

<p align="center">
  <img src="docs/images/app.png" alt="Live Translator on a phone-sized screen: models loaded, Mandarin and Cantonese speech transcribed with English translations, and a typed English sentence shown in Chinese" width="360">
</p>

Everything runs on the device: no audio or text leaves it. The screenshot is
the real production build with both models loaded, listening to SenseVoice's
own Mandarin and Cantonese sample clips (`npm run screenshot`, refreshed by the
"README screenshot" workflow).

## Models

- **Speech detection:** [Silero VAD](https://github.com/snakers4/silero-vad)
  (`silero_vad.onnx`), which decides when someone is talking.
- **Speech recognition:** [SenseVoice small](https://github.com/FunAudioLLM/SenseVoice)
  (2024 release), which writes down Mandarin, Cantonese and English and tags the
  language.
- Both run in the browser with the
  [sherpa-onnx 1.12.20](https://github.com/k2-fsa/sherpa-onnx/releases/tag/v1.12.20)
  WebAssembly build, downloaded as one package of about 166 MB:
  [`sherpa-onnx-wasm-simd-1.12.20-vad-asr-zh_en_ja_ko_cantonese-sense_voice_small.tar.bz2`](https://github.com/k2-fsa/sherpa-onnx/releases/download/v1.12.20/sherpa-onnx-wasm-simd-1.12.20-vad-asr-zh_en_ja_ko_cantonese-sense_voice_small.tar.bz2).
- **Translation, Chinese → English:**
  [Xenova/opus-mt-zh-en](https://huggingface.co/Xenova/opus-mt-zh-en/tree/39d480d52a9ea3065a1f117adfe4dbc55de10e6f),
  an 8-bit ONNX copy of [Helsinki-NLP/opus-mt-zh-en](https://huggingface.co/Helsinki-NLP/opus-mt-zh-en)
  (about 113 MB).
- **Translation, English → Chinese** (for typed sentences, and for your spoken
  English when "Translate my English" is on; downloaded on first use, about 128 MB):
  [Xenova/opus-mt-en-zh](https://huggingface.co/Xenova/opus-mt-en-zh/tree/046f55aec303cdee3e0318604406d4df20f1e8ea),
  an 8-bit ONNX copy of [Helsinki-NLP/opus-mt-en-zh](https://huggingface.co/Helsinki-NLP/opus-mt-en-zh).
- Both translation models run with
  [transformers.js](https://github.com/huggingface/transformers.js).
- **Reading aloud** (optional downloads): Piper and VITS voices run with the
  sherpa-onnx 1.12.20 text to speech WebAssembly build; see [docs/tts.md](docs/tts.md).

## Using it

The app opens straight into the translator. On the first visit it asks once
before downloading the models (about 370 MB, use Wi-Fi); on every later visit
they load from the phone's storage by themselves, so the only tap needed is
**Start listening**. If the browser has cleared its storage, it asks again
rather than downloading over a mobile connection unasked.

The main screen holds only the transcript, the typing box and the microphone
button. Everything else is behind the gear button:

- **Interface language:** English, 简体中文 or 繁體中文.
- **Translation:** "Translate my English into" (see below).
- **Listening:** "Chinese only" and "Battery saver" (text appears after each
  pause instead of while people talk). Changing "Chinese only" restarts the
  speech engine from storage, which takes a few seconds.
- **Models and diagnostics:** load times, memory, speed, per-line timings and
  "Copy report" for bug reports.

## Translate my English

Pick **Mandarin** or **Cantonese** under "Translate my English into" (in
Settings) and
each English sentence you say is shown large in Chinese, with your English
under it, so the people at the table can read it. The choice is remembered, also
applies to typed English, and takes effect from the next sentence. It needs
"Chinese only" off, since that setting stops English being recognised.

- The English → Chinese model only writes standard Mandarin in Simplified
  characters. Its Cantonese and Traditional target tags do not change that and
  garble the output (`scripts/en-zh-eval.mjs`).
- So **Cantonese** gives the same standard written Chinese in Hong Kong
  Traditional characters (OpenCC's tables, about 100 KB, loaded only when
  used), which is how Cantonese speakers in Hong Kong and overseas read formal
  Chinese. It is not colloquial written Cantonese (佢哋, 係, 唔); that would
  need a much larger model.
- Cost: the 128 MB model is held in memory once the option is on, and each
  English sentence takes a few hundred milliseconds of translation.

## Read aloud

Settings → Voices offers four optional voices that read lines aloud, offline:
**Huayan** (Mandarin, 62 MB), **Xiaomai** (Cantonese, 109 MB, slow),
**Lessac** and **Ryan** (US English, 18 MB each), plus an 11 MB voice engine
with the first one. Each line gets a speaker button, and **Read my Chinese
aloud** speaks the Chinese for your English as soon as it appears. The
microphone ignores the app while it speaks. Without the Cantonese voice,
Cantonese text is read by the Mandarin voice, in Mandarin. Voices, sizes,
speed and memory are compared in [docs/tts.md](docs/tts.md).

Versions are pinned with SHA-256 checksums in
[`scripts/fetch-models.mjs`](scripts/fetch-models.mjs) and
[`scripts/mt-config.mjs`](scripts/mt-config.mjs). The app serves every file from
its own origin; the first load downloads about 370 MB in total.

## Benchmarks

Measured on 400 [FLEURS](https://huggingface.co/datasets/google/fleurs) clips
(200 Cantonese, 200 Mandarin, half male and half female voices). Character error
rate (CER) is the share of characters transcribed wrong; lower is better.

| Speech recognition (SenseVoice small)              | CER                                  |
| -------------------------------------------------- | ------------------------------------ |
| Clean speech, whole clips                          | 4.9% (Cantonese 5.7%, Mandarin 4.2%) |
| Clean speech, as segmented live in the app         | 7.1%                                 |
| Steady background noise, 5 dB below the speech     | 6.8%                                 |
| Talker across the room (echo, quieter, room noise) | 9.9%                                 |
| Crowd talking, 10 dB below the speech              | 10.5%                                |
| Crowd talking, 5 dB below the speech               | 19.4%                                |

| Speech detection (Silero VAD), speech covered at -55 dBFS with dinner noise 10 dB below | Share |
| --------------------------------------------------------------------------------------- | ----- |
| Before v0.10.0                                                                          | 46%   |
| With the input boost (v0.10.0)                                                          | 97%   |

- None of the 14 alternatives tried was better than SenseVoice on both
  languages. FunASR-Nano was the only larger model that did (5.0% Cantonese,
  3.0% Mandarin) but is about 950 MB; a quantized version is under evaluation.
- Recognition runs at about a quarter of real time on one WebAssembly thread.
- Limits: FLEURS is read-aloud speech, and all noise, echo and distance were
  simulated rather than recorded, so expect real conversations to score worse.

Full tables, including per-voice results, every model compared and translation
quality: [docs/benchmarks.md](docs/benchmarks.md).

## Develop

```sh
npm ci
npm run models   # one-time: download the speech, translation and voice models
npm run dev      # http://localhost:5173/translation-website/
npm run test     # Vitest + React Testing Library
npm run lint     # ESLint + Prettier check
npm run build    # type-check + production build to dist/
npm run e2e      # headless Chrome check of the build (needs models + build)
npm run mt-eval  # translate the 30-sentence fixture (see docs/mt-eval.md)
node scripts/en-zh-eval.mjs  # English → Chinese with each target tag
```

## Deploy

Every push to `main` runs `.github/workflows/deploy.yml`, which lints, tests,
builds and publishes `dist/` to GitHub Pages. Pull requests run the same checks
without deploying. Hosting trade-offs are in [docs/hosting.md](docs/hosting.md).

## Install on iPhone

Open the live site in Safari → Share → Add to Home Screen. Open it once while
online so the service worker caches the app; after that it opens offline.
