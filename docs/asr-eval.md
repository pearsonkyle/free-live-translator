# Speech recognition accuracy

## What was measured

400 clips from the FLEURS test split (200 Cantonese, 200 Mandarin, half male and
half female voices) were transcribed and scored by character error rate (CER)
after normalising traditional/simplified characters, punctuation and numbers
(2026-12-01). Full report, charts and scripts: the project's `asr-eval/` folder.

| Finding                                           | Result                                                                                                                               |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Best phone-sized model                            | The current SenseVoice small (2024): 5.7% Cantonese, 4.2% Mandarin on whole clips. 14 alternatives were no better on both languages. |
| 2025 Cantonese SenseVoice retrain                 | No better on Cantonese in any condition; better on Mandarin only in crowd noise; always tags Cantonese and drops punctuation.        |
| Qwen3-ASR 0.6B (940 MB)                           | 4.8% vs 4.9% overall: a bigger model is not where the gains are.                                                                     |
| Noise removal (GTCRN, DPDFNet) before recognition | Raises errors in every noisy condition.                                                                                              |
| Wrong language tags                               | 4.7% of the app's segments on clean speech came back as English or Japanese, so they were shown untranslated.                        |
| App's own segmentation                            | Raises CER from 4.9% (whole clip) to 8.4%.                                                                                           |

## Lead-in for the final decode (v0.8.1)

The VAD marks speech only once it is sure, so the start of a segment can clip
the first syllable. The segmenter now decodes each segment together with up to
0.3 s of the audio before it (the same lead-in the live preview already used).

Measured with the app's own `Segmenter` and the sherpa-onnx 1.12.20 WebAssembly
build, single thread, on the 400 clean clips:

|              | CER all | Cantonese | Mandarin | Non-Chinese tags | RTF  |
| ------------ | ------- | --------- | -------- | ---------------- | ---- |
| v0.8.0       | 8.37%   | 10.14%    | 6.75%    | 4.7% of segments | 0.22 |
| With lead-in | 7.08%   | 8.60%     | 5.67%    | 3.5% of segments | 0.23 |

The cost is decoding 0.3 s more audio per segment, about 5% more work.

## Not changed yet

- The 5 s cut: cutting at 8 s instead lowers CER further (about 6.4% with the
  lead-in in an offline replica) but delays the finished line by up to 3 s
  during long speech.
- Fixing the recogniser's language to Chinese would remove wrong English,
  Japanese and Korean tags, at the cost of real English speech and the
  automatic Mandarin/Cantonese label.
