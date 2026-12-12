# Writing scorer

The scorer compares a learner's handwriting with reference stroke data using geometry. It needs no
model download and runs in a few milliseconds per character. Code: `src/engines/writing/`.

## Built so far (0.23)

The scorer, the writing pad and writing review cards are in the app:

- **Writing page** (`/write/:char`, from the **Write it** button on a character page): Trace,
  Guided and Free write, a score out of 100 with five part meters, coloured strokes, numbered
  model strokes and up to five tips. Results are saved under `write:<char>` with XP.
- **Writing cards in review** (turn on **Writing** in Review's options; on by default for the
  "eye-first" persona): the meaning and reading are shown, each character is written from memory,
  and the score suggests a grade. Enter takes the suggestion; any grade can still be picked.
- **Recorder** (`/dev/writing-recorder`, not linked from the app): saves drawings as JSON
  fixtures for tuning.

What changed from the design below while calibrating:

- **One frame for the whole character.** The drawing is moved and scaled onto the reference by
  its length-weighted centroid and RMS spread (scale clamped to ⅓–3×), so small or off-centre
  writing is not punished stroke by stroke. Size and place are judged once, in _balance_, with a
  "write it bigger/smaller" tip when the spread is under 0.6× or over 1.5× the reference. When
  there are extra strokes the frame is measured again from the matched strokes only.
- **Per stroke**: shape is `exp(-(F/0.3)²)` of the Fréchet distance relative to the reference
  stroke's length; position is `exp(-(gap/0.07)²)` of the mean start, end and centroid gap in the
  unit box; length is `exp(-(ln r/0.4)²)` and multiplies shape.
- **Combining strokes**: 0.75 × mean + 0.25 × worst, scaled by `count / (count + extra strokes)`,
  so one bad stroke or a scribble on top cannot hide behind good ones.
- **Position** = 0.6 × the strokes' positions + 0.4 × balance. **Overlap** = 0.5 × IoU (full marks
  at 0.5) + 0.5 × a Chamfer term, on 64 × 64 rasters of the normalised drawing and the reference
  medians.
- **Grades**: a missing, extra, reversed or out-of-order stroke caps the grade at Good, whatever
  the score.
- **Guided mode is our own** rather than hanzi-writer's quiz: a stroke passes with shape ≥ 0.45,
  direction > 0.3 and position ≥ 0.3; after two misses the next stroke is highlighted with its
  starting dot. The grade it suggests is capped (Good with up to two misses, lower with hints).

Calibration results (unit tests in `tests/engines/writing.test.ts`): careful copies of the
reference medians (永 王 工 人 口, with jitter) score 85 or more with no tips; a copy at 80 % size,
moved off centre, still scores 90 or more; the score falls step by step as the jitter grows;
reversed strokes, swapped order, missing and extra strokes are flagged; 士 written for 土 scores
under 75 with tips on strokes 1 and 3; and a different character (木 for 永, 王 or 人) scores
under 55. **Known tolerance:**
己 and 已 differ only by where one stroke starts (about 5 % of the box), so writing one for the
other still scores in the high 90s. The look-alikes drill covers that pair instead.

## Reference data

[hanzi-writer-data](https://github.com/chanind/hanzi-writer-data) (Arphic Public Licence) gives,
for each character, the stroke `medians` (centre lines, as point lists) and the stroke `strokes`
(outlines as SVG paths), in a 1024 × 1024 box with the y axis pointing up. Drawings are converted
into the same box.

## Pipeline

**Per stroke**

1. **Resample** both the drawn stroke and the reference median to 32 points spaced evenly along
   the arc.
2. **Procrustes alignment.** Centre both curves, scale them to unit size, and find the rotation
   that best aligns them, limited to ±20° so a stroke drawn the wrong way round cannot pass.
3. **Shape**: the discrete **Fréchet distance** between the aligned curves, mapped to 0–1 with
   `exp(-(d/σ)²)`.
4. **Direction**: cosine between the start→end vectors. Below 0 means the stroke is reversed.
5. **Position**: distance between the start points, end points and centroids, relative to the
   1024 box.
6. **Length**: ratio of arc lengths.

**Whole character**

1. **Assignment.** A cost matrix (drawn stroke × reference stroke) built from shape, direction and
   position is solved with the **Hungarian algorithm**. Unassigned reference strokes are
   _missing_; unassigned drawn strokes are _extra_.
2. **Order.** The number of inversions in the assignment (pairs drawn in the wrong order).
3. **Overlap.** The drawing (at reference stroke width) and the reference medians, both drawn
   thick, are rasterised at 64 × 64. The score combines **IoU** with a symmetric **Chamfer**
   distance computed with a distance transform.
4. **Balance.** Bounding box and centroid against the reference.

## Score

| Part                | Weight |
| ------------------- | ------ |
| Shape               | 40     |
| Order               | 20     |
| Direction           | 15     |
| Position/proportion | 15     |
| Overlap             | 10     |

Missing strokes score zero for shape, direction and position. The total maps to an FSRS grade:

| Score | Grade |
| ----- | ----- |
| ≥ 85  | Easy  |
| ≥ 70  | Good  |
| ≥ 50  | Hard  |
| < 50  | Again |

## Feedback

Each stroke is coloured green (≥ 0.8), amber (≥ 0.5) or red, with one plain tip for the worst
problem: "Stroke 3 goes left to right", "Stroke 5 is missing", "Strokes 2 and 3 are in the wrong
order", "Start stroke 1 further left".

## Modes

- **Trace**: the outline is shown under the pad.
- **Guided**: each stroke is checked as it is drawn, and the next stroke is shown after two
  misses.
- **Free write**: a blank 米字格 grid, scored when the learner taps Check.

## Calibration

The dev route `/dev/writing-recorder` records drawings as JSON fixtures. The unit tests use
synthetic fixtures made from the reference medians with noise, scaling, reversal, swapped order
and missing strokes; the score must fall as the damage grows, and reversed strokes and order
errors must be flagged.

## Why not machine learning?

A handwriting recogniser answers "which character is this?", not "how well was this character
written?". Open training sets such as CASIA are licensed for research only. An ML recogniser stays
a roadmap option for draw-to-search.
