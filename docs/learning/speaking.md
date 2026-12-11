# Speaking: tones and shadowing

Two tools give speaking feedback on the device. Neither sends audio anywhere.

## Tone trainer (`/tones`)

Code: `src/engines/pitch/`.

1. **Pitch.** Microphone audio (16 kHz from the existing capture pipeline) is cut into 40 ms frames
   every 10 ms. The **YIN** algorithm estimates the fundamental frequency of each frame; frames
   with a weak periodicity or little energy are unvoiced.
2. **Smoothing.** A 5-frame median filter removes octave jumps. Pitch is converted to semitones
   relative to the learner's calibrated range (low and high from a short "say aaa low, then
   high" step), then scaled to the classic 1–5 tone scale.
3. **Syllables.** Voiced runs separated by short gaps or energy dips are syllables.
4. **Classification.** Each syllable's contour is resampled to 20 points and compared by **dynamic
   time warping** with canonical templates:

| Mandarin | Contour | Cantonese | Contour |
| -------- | ------- | --------- | ------- |
| T1       | 55      | T1        | 55      |
| T2       | 35      | T2        | 25      |
| T3       | 214     | T3        | 33      |
| T4       | 51      | T4        | 21      |
| Neutral  | short   | T5        | 23      |
|          |         | T6        | 22      |

Cantonese level tones (T1, T3, T6) differ only in register, so the absolute height within the
calibrated range is part of the distance.

**Drills**: single tones, the 20 Mandarin tone pairs, minimal pairs (mā má mǎ mà; 詩 史 試 時 市
事) and sandhi (你好 → ní hǎo). The live chart draws the learner's pitch over the target. A **tone
confusion grid** on the progress page shows which tones are mixed up.

## Shadowing (`/speak`)

Code: `src/engines/align/`.

1. Play the target line (on-device voice, a system voice marked `localService`, or a clip
   segment).
2. Record the learner. The speech recogniser (SenseVoice, loaded without the translation model)
   transcribes it.
3. **Align** the transcript with the target by Levenshtein distance on characters. Each target
   character is _correct_, _substituted_, _missing_, or there are _extra_ characters.
4. **Diagnose** substitutions by romanisation: same syllable but different tone → **tone** error;
   different initial → **initial** error; different final → **final** error.
5. Show the waveform, the coloured line and a score (correct characters ÷ target length), with
   retry.

The screen says plainly that this "checks what the recogniser understood", which is lenient: a
recogniser fills in context. The tone trainer measures pitch directly and complements it.

## Listening

Listen-and-pick, tone-pick and dictation exercises use the same voices.
