# Writing scorer

The scorer compares a learner's handwriting with reference stroke data using geometry. It needs no
model download and runs in a few milliseconds per character. Code: `src/engines/writing/`.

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
- **Guided**: hanzi-writer's quiz checks each stroke as it is drawn and shows a hint after two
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
