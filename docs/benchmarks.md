# Benchmarks

Measured accuracy and speed of the speech detection, speech recognition,
translation and voices the app ships, and of the alternatives that were tried.
All numbers come from the evaluations written up in [asr-eval.md](asr-eval.md),
[quiet-voices.md](quiet-voices.md), [mt-eval.md](mt-eval.md) and
[tts.md](tts.md); scripts and raw outputs are in the project's `asr-eval/` and
`tts-eval/` folders. Nothing on this page was re-run for it.

- [Speech recognition](#speech-recognition-sensevoice-small)
- [Speech detection](#speech-detection-silero-vad)
- [Translation](#translation-opus-mt)
- [Reading aloud](#reading-aloud-text-to-speech)
- [Downloads and memory](#downloads-and-memory)

## Test set and limits

- **Clips:** 400 recordings from the [FLEURS](https://huggingface.co/datasets/google/fleurs)
  test split, 200 Cantonese and 200 Mandarin, half male and half female voices.
- **Metric:** character error rate (CER), the share of characters wrong, after
  normalising traditional/simplified characters, punctuation and numbers. Lower
  is better.
- **Speed:** real-time factor (RTF), seconds of compute per second of audio on
  one CPU thread. Below 1 keeps up with live speech.
- **Limits:** FLEURS is read-aloud speech, not conversation, so real casual
  speech will score worse. All noise, echo, distance and pitch changes were
  simulated by mixing or filtering the clean clips, not recorded in real rooms,
  and no test was run on an iPhone.

## Speech recognition: SenseVoice small

The current model on whole clips, Python sherpa-onnx, int8, one thread
(2026-12-01).

| Condition                                           | All    | Cantonese | Mandarin | Male voices | Female voices |
| --------------------------------------------------- | ------ | --------- | -------- | ----------- | ------------- |
| Clean                                               | 4.94%  | 5.69%     | 4.24%    | 4.94%       | 4.93%         |
| Steady noise (pink noise, 5 dB below speech)        | 6.82%  | 8.09%     | 5.64%    | 7.90%       | 5.73%         |
| Room echo (0.7 s)                                   | 8.34%  | 10.14%    | 6.68%    | 9.17%       | 7.50%         |
| Across the room (echo, 20 dB quieter, steady noise) | 9.92%  | 11.52%    | 8.45%    | 12.33%      | 7.50%         |
| Crowd talking (8 talkers, 10 dB below speech)       | 10.45% | 7.97%     | 12.74%   | 12.80%      | 8.10%         |
| Crowd talking (8 talkers, 5 dB below speech)        | 19.37% | 14.41%    | 23.95%   | 25.16%      | 13.56%        |
| Voice pitched up 4 semitones                        | 9.81%  | 11.08%    | 8.64%    | 10.70%      | 8.92%         |
| Voice pitched down 4 semitones                      | 17.36% | 19.96%    | 14.95%   | 22.96%      | 11.73%        |

RTF on clean clips was 0.12. Male voices and lower-pitched voices suffer most
once there is noise or the pitch drops.

### Inside the app

The app cuts speech into segments with its voice activity detector before
recognition, which costs some accuracy compared with whole clips. Measured with
the app's own `Segmenter` and the sherpa-onnx 1.12.20 WebAssembly build, single
thread, on the 400 clean clips:

| Version                          | CER all | Cantonese | Mandarin | Lines tagged as a non-Chinese language | RTF  |
| -------------------------------- | ------- | --------- | -------- | -------------------------------------- | ---- |
| v0.8.0                           | 8.37%   | 10.14%    | 6.75%    | 4.7%                                   | 0.22 |
| v0.8.1 and later (0.3 s lead-in) | 7.08%   | 8.60%     | 5.67%    | 3.5%                                   | 0.23 |

Since v0.9.0, lines wrongly tagged Japanese or Korean are relabelled Cantonese
or Mandarin, so about 3% of Chinese lines can still come out tagged English.
The "Chinese only" setting stops that.

### Models compared (clean clips)

All run through sherpa-onnx, int8 where available, one thread.

| Model                                | CER all | Cantonese | Mandarin | RTF  |
| ------------------------------------ | ------- | --------- | -------- | ---- |
| Qwen3-ASR 0.6B (about 940 MB)        | 4.80%   | 6.13%     | 3.58%    | 1.22 |
| **SenseVoice small, 2024 (shipped)** | 4.94%   | 5.69%     | 4.24%    | 0.12 |
| SenseVoice, 2025 Cantonese retrain   | 5.24%   | 5.76%     | 4.76%    | 0.12 |
| Paraformer trilingual                | 7.19%   | 10.83%    | 3.82%    | 0.26 |
| Dolphin small                        | 9.22%   | 11.58%    | 7.05%    | 0.13 |
| WenetSpeech-Yue U2++                 | 9.53%   | 7.72%     | 11.19%   | 0.06 |
| Zipformer CTC zh (2025)              | 12.64%  | 22.56%    | 3.48%    | 0.08 |
| Dolphin base                         | 12.82%  | 15.41%    | 10.43%   | 0.05 |
| Paraformer Chuan (2025)              | 24.10%  | 44.98%    | 4.82%    | 0.09 |
| TeleSpeech                           | 34.66%  | 56.53%    | 14.47%   | 0.09 |
| Paraformer zh small                  | 38.49%  | 73.33%    | 6.32%    | 0.03 |
| Zipformer Cantonese                  | 65.42%  | 33.53%    | 94.86%   | 0.14 |

Larger models, run separately (Cantonese / Mandarin CER, with SenseVoice on the
same clips in brackets):

| Model                            | Clips | Cantonese      | Mandarin      | RTF       |
| -------------------------------- | ----- | -------------- | ------------- | --------- |
| FunASR-Nano (800M, about 950 MB) | 400   | 5.01% (5.69%)  | 3.02% (4.24%) | 0.42–0.49 |
| FireRed v2 CTC                   | 400   | 7.32% (5.69%)  | 6.42% (4.24%) | 0.48–0.56 |
| Whisper turbo, language given    | 200   | 12.88% (5.30%) | 6.62% (4.90%) | 0.77–0.82 |
| FireRed large AED (1.1B)         | 100   | 22.35% (6.49%) | 5.01% (5.07%) | 2.00      |

FunASR-Nano is the only one that beat SenseVoice, and it did so in every
condition tried (crowd, across the room, echo, low pitch), but at about 950 MB
it is too large to ship as is. A 4-bit version was tried and rejected; see
below.
Putting a noise-removal model (GTCRN or DPDFNet) in front of SenseVoice made
errors worse in every noisy condition (for example 19.4% to 26.2% with GTCRN in
the louder crowd).

### FunASR-Nano at 4 bits: tried and rejected (December 2026)

Do not repeat this without a new reason (see "When to revisit").

What was done: the int8 language model and audio encoder were converted back to
float, then quantized to 4 bits with ONNX Runtime's `MatMulNBits` (block 32 and
64, symmetric). The int8 word-embedding table was kept. Scripts: `dequant.py`,
`q4.py`, `guard.py` and `run.js` in the project files under `asr-eval/`.

| Version               | Size   | Clean: Cantonese / Mandarin | Crowd: Cantonese / Mandarin |
| --------------------- | ------ | --------------------------- | --------------------------- |
| SenseVoice (shipped)  | 240 MB | 5.69% / 4.24%               | 7.97% / 12.74%              |
| Nano int8             | 950 MB | 5.01% / 3.02%               | 7.22% / 11.18%              |
| Nano 4-bit (block 32) | 690 MB | 5.57% / 3.07%               | 8.00% / 9.89%               |

Crowd figures for Nano include a guard that cuts runaway repeats (for example
六六六六…); without it, 4-bit Mandarin in the crowd rose to 15–49%.

Why it was rejected: in the sherpa-onnx 2.0.3 WebAssembly build on one thread,
the 4-bit model ran at 5.3x real time with a 1.8 GB heap. SenseVoice in the same
build ran at 0.17x real time with a 537 MB heap. The int8 version was slower
still. Natively, the 4-bit model ran at 0.46x real time, so the browser build,
not the model, is the bottleneck. A 5 s sentence would take about 26 s, and the
memory is beyond what iPhone Safari reliably gives a page.

When to revisit: in a dedicated native app (iOS or Android), where this model
runs about 11x faster than in the browser; or if the WebAssembly runtime gains
fast 4-bit kernels, or threads become available on the hosting.

## Speech detection: Silero VAD

How much of the speech ends up inside a detected segment, over 100 FLEURS clips
(50 Cantonese, 50 Mandarin) given room echo and a synthetic dinner background:
six distant overlapping talkers, steady room noise and cutlery clatter. Python
sherpa-onnx with the app's `silero_vad.onnx` and settings (2026-12-02). Levels
are the speech's average loudness while talking (0 dBFS is the loudest the
microphone can record).

| Speech level | Background  | Before v0.10.0 | With the input boost (v0.10.0) |
| ------------ | ----------- | -------------- | ------------------------------ |
| -35 dBFS     | 10 dB below | 94.5%          | 98.1%                          |
| -45 dBFS     | 10 dB below | 68.8%          | 98.5%                          |
| -55 dBFS     | 10 dB below | 46.3%          | 96.6%                          |
| -45 dBFS     | 5 dB below  | 37.4%          | 96.3%                          |
| -55 dBFS     | 5 dB below  | 17.8%          | 92.1%                          |

With more speech detected, recognition improved too: SenseVoice CER with the
background 10 dB below went from 44.6% to 21.3% at -45 dBFS and from 61.6% to
21.9% at -55 dBFS. The cost: chatter from other tables, with nobody at the
phone's table talking, now produces about 5 short lines a minute at -55 dBFS
(none before). A "Noisy place" switch cut that to about 1.4 a minute in this
test, but was removed in v0.11.0 because it did not work well at real tables.
Steady noise and
clatter alone never started a segment. Details in [quiet-voices.md](quiet-voices.md).

## Translation: Opus-MT

Chinese to English with `Xenova/opus-mt-zh-en` (8-bit), on short sets of
everyday sentences, judged by one reviewer (not a formal metric):

| Set                                 | Right meaning | Partly right | Wrong |
| ----------------------------------- | ------------- | ------------ | ----- |
| Mandarin (15)                       | 12            | 1            | 2     |
| Cantonese, raw (15)                 | 6             | 4            | 5     |
| Cantonese, normalised (15)          | 12            | 2            | 1     |
| Cantonese held-out, normalised (10) | 6             | 3            | 1     |

About 120 to 300 ms per sentence. Details in [mt-eval.md](mt-eval.md).

English to Chinese (`Xenova/opus-mt-en-zh`) was checked on 15 dinner-table
sentences for which target tag to send, not scored for accuracy; see
[mt-eval.md](mt-eval.md#english-to-chinese-target-tags-2026-12-02).

## Reading aloud: text to speech

The four voices offered in Settings → Voices, run in the app's sherpa-onnx
1.12.20 WebAssembly build on one thread (4-core cloud CPU, December 2026).
Speed is seconds of computing per second of speech (below 1 is faster than
real time). Clarity is how often the app's own recogniser misheard the voice:
characters wrong for Chinese, words wrong for English. Lower is better.

| Voice   | Speaks    | Download | Memory while loaded | Speed     | Clarity (error) |
| ------- | --------- | -------- | ------------------- | --------- | --------------- |
| Huayan  | Mandarin  | 62 MB    | 139–153 MB          | 0.33–0.35 | 4.4%            |
| Xiaomai | Cantonese | 109 MB   | 258 MB              | 2.7–2.8   | 15–21%          |
| Lessac  | English   | 18 MB    | 53–79 MB            | 0.45–0.51 | 2.3%            |
| Ryan    | English   | 18 MB    | 53–75 MB            | 0.46      | 2.3%            |

- Loading a voice takes about 2 s; a Piper voice (Huayan, Lessac, Ryan) then
  starts a sentence in 0.5 to 1 s. Xiaomai takes about 6 s for a 2 s
  sentence.
- Xiaomai's two error figures are for colloquial Cantonese and for the app's
  own output (standard written Chinese in Hong Kong characters); part of the
  error is the recogniser, which gets 5.7% wrong on recorded Cantonese.
- On an iPhone, Huayan sounded good and Xiaomai noticeably less natural
  (one listener, December 2026). Xiaomai is the only offline Cantonese voice
  sherpa-onnx offers.
- Fifteen voices were compared; the full table is in [tts.md](tts.md#how-the-voices-were-chosen).

## Downloads and memory

| Part                                | Download  | When                  |
| ----------------------------------- | --------- | --------------------- |
| Speech detection and recognition    | 240 MB    | first visit           |
| Chinese to English translation      | 113 MB    | first visit           |
| English to Chinese translation      | 128 MB    | first time it is used |
| Hong Kong character tables (OpenCC) | 0.1 MB    | first Cantonese use   |
| Voice engine                        | 11 MB     | with the first voice  |
| Each voice                          | 18–109 MB | when you download it  |

- Every download is split into 20 MiB parts that are checked by SHA-256 and
  kept in the browser's storage; an interrupted download resumes where it
  stopped (v0.13.0).
- The speech engine reserves 512 to 600 MB of WebAssembly memory. Only one
  voice is in memory at a time, and it is unloaded after 3 minutes unused.
- Launching with everything already stored took about 4 to 5 s in desktop
  Chrome, from the app's own diagnostics (Settings → Models and
  diagnostics).
