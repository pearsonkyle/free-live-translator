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

## Languages (v0.9.0)

The app now handles English, Cantonese and Mandarin only.

- Default: when the recogniser tags a line Japanese or Korean but the text is
  Chinese characters, the line is relabelled Cantonese or Mandarin from marker
  characters (唔, 喺, 嘅, 咗 for Cantonese; 是, 的, 了, 这 for Mandarin), or keeps
  the previous line's label when there are no markers. Lines with kana or
  hangul are dropped. English tags are kept, so about 3% of Chinese lines can
  still come out as English.
- "Chinese only" (off by default; changing it restarts the speech engine): fixes the recogniser's
  language, which stops the wrong English tags too. Real English then comes out
  as garbled Chinese, and the Cantonese/Mandarin label comes from the marker
  characters. In offline tests on FLEURS it did not change Chinese accuracy
  (4.93% against 4.94% CER).

## Not changed yet

- The 5 s cut: an 8 s cut with the lead-in scored 7.07% against 7.08%, so it is
  not worth the longer wait for the finished line.
