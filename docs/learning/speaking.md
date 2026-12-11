# Speaking: tones and shadowing

Two tools give speaking feedback on the device. Neither sends audio anywhere.

## Built so far (0.24)

- **Tone trainer** (`/tones`, Learn → Tools): sets of single tones (妈 麻 马 骂 …), 20 Mandarin
  tone pairs (including 工作), tone changes (你好, 很好, 不是, 一个, 一起 …), Cantonese six tones
  (詩 史 試 時 市 事, 夫 苦 富 扶 婦 父) and Cantonese pairs (飲茶, 唔該, 早晨 …). Say it, and
  the pitch is drawn over the tone while recording and afterwards, with "Asked for tone 3,
  sounded like tone 2" for each syllable. Recording stops by itself after 0.8 s of quiet once a
  voice has been heard. All tones right earns 3 XP.
- **Voice range**: _Measure my range_ records up to 6 s (the 5th to 95th percentile of the
  voiced pitch, at least six semitones wide) and keeps it in settings (`voiceRange`). Without it,
  the range is guessed from the recording (its median taken as 7 semitones above the bottom and
  5 below the top); the screen says so, and the voice is drawn moved up or down as a whole onto
  the tones, since its height is unknown.
- **Tone confusion grid** (Me → progress): each attempt is saved as its own row in `meta`
  (`tones:<lang>:<time>:<random>`, so backups from two devices merge without losing any) and the
  grid adds up tone asked for × tone heard, shaded by share of the row, with a table for screen
  readers. Lesson speaking exercises add to it too.
- **Shadowing** (`/speak`, Learn → Tools): lines from the graded stories and from the example
  sentences of each unit (2–24 characters). Listen at normal speed or slowly, say it, see the
  waveform, the line with each character marked understood / heard differently / not heard, what
  the recogniser heard, and notes such as "工: heard 公 (tone)". A line said with 80 % or more
  understood earns 2 XP, once per line per visit; the last score is kept under `drill:shadowing`.
- **Speaking exercises in lessons** (`{"type": "speak", "word": "工作"}`, in 8 lessons): say the
  word, see the chart and the tones. It is practice: whatever the pitch check says, the lesson
  counts it as done, and _I can't speak now_ skips it.

What changed from the design below:

- **Pitch**: YIN with a threshold of 0.15 between 65 and 500 Hz; when no dip is under the
  threshold, the deepest dip is taken if it is under 0.35, with parabolic interpolation. Frames
  quieter than 0.4 % (or 8 % of the loudest frame) are unvoiced. A 5-frame median filter and an
  octave fix (a frame an octave from its neighbours' median is folded back) smooth the track.
- **Syllables**: voiced runs with gaps of up to 30 ms joined, at least 60 ms long. When the count
  differs from the syllables asked for, runs are merged, or the longest is split at its quietest
  point in its middle half. The ends of each contour (10 % each side) are trimmed, where the
  voice settles.
- **Classification**: each contour is resampled to 20 points; the distance to a tone is DTW
  (band 25 %, normalised by path length) on the curves with their means removed, plus a height
  term: the difference of the means, weighted 0.25 in Mandarin with a measured range (0 with a
  guessed one) and 0.9 in Cantonese (0.4 guessed). Mandarin tone 3 is 2-1-1-3, and before another
  syllable it may also be the half third (2-1-1). A neutral tone always passes. A syllable counts
  as right when the tone asked for is within 0.12 of the best.
- **Tone changes** for lesson words: 3 + 3 → 2 + 3, 不 before tone 4 → bú, 一 before tone 4 → yí
  and before tones 1–3 → yì (not at the end of a word or after 第). The drills write their tone
  changes in.
- **Calibration is synthetic only.** The tests sing every tone of both systems in a male (95–190
  Hz) and a female (170–340 Hz) range, with harmonics, soft edges and noise, plus realistic
  variants (late rises, a dipping tone 3 that never rises, a short tone 4); YIN is within 2 %,
  and every tone is classified right. In a browser, Chromium's fake microphone fed a synthetic
  level tone came back as tone 1. Real learners' voices have not been measured yet: that is the
  device checklist's _tone trainer in a quiet room_.
- **Shadowing alignment**: edit distance on Chinese characters (digits read as Chinese numbers),
  where a substitution costs by sound: 0.1 for the same sound (so 他 for 她, or 說 for 说, count as
  understood), 0.6 for a tone, 1 for an initial or a final, 1.5 otherwise; ties keep omissions at
  the end. Target characters are read as words in context (银行 yín háng). The recogniser is the
  translator's, fixed to Chinese, with previews off and no translation model; it loads by itself
  if it was downloaded before, and otherwise offers the download (from this site, once). The
  worker now answers a `flush` with `flushed`, so the page knows when every utterance is in.
- Not yet: shadowing clip segments (with the clips in 0.25), dictation, and per-syllable pitch
  feedback inside shadowing (the Talk screen will combine both).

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
