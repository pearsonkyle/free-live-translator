# Look-alike characters

Characters that look alike (己 已 巳, 未 末, 土 士) are a classic source of mistakes. The app finds
them by **shape**, using cosine similarity between feature vectors. Code: `src/engines/shapes/`;
data build: `scripts/shapes.mjs`, run by `npm run content`.

## Built so far (0.23)

- **Character page**: a Look-alikes row (each with "n % alike") and a neighbourhood graph, where
  nearer nodes and thicker lines mean more alike; a button opens the drill on that character.
- **Look-alikes drill** (`/practice/lookalikes`, Learn → Tools): "Which one means …?" with up to
  four characters of nearly the same shape. It starts with the character it was opened from, then
  the curated groups below, then course characters and their nearest shapes. Two characters with
  the same meaning are never in one question. Rounds of 8 are saved under `drill:lookalikes`.
- **Lesson distractors**: in pick-the-characters and listening questions on a single character,
  course characters of nearly the same shape come first (马 and 吗 for 妈). Only course words are
  used, so a variant form never shows up as a wrong answer; listening questions leave out
  characters that sound exactly the same (她 for 他). The look-alikes are taken up only until the
  first answer, so choices never change on screen.
- **Draw to search** on the Dictionary page: draw a character and the 20 closest shapes appear
  after every stroke.
- **Files**: `core/shapes.*.json` + `.bin` (about 680 KB, 3,827 common characters: the most
  frequent 3,500, HSK, the course and the curated groups) are precached; the
  **lookalikes** pack in the Offline library has all 9,574 characters with stroke data (1.5 MB).
- Not yet: the Look-alikes row in the Word sheet and the Enlarge overlay, and drawing search
  filtered by the learner's own known characters.

What changed from the design below while measuring the quality gate:

- **Features** (1,792 values): pixels at 32 × 32 after centring on the centroid and scaling by the
  spread (weight 0.6); pixels at 24 × 24 with the bounding box stretched to fill the square
  (weight 1); 4 × 4 × 8 undirected stroke directions (weight 1); and a 64-slot hashed bag of
  stroke types (each stroke simplified with Douglas–Peucker and written as its turn directions;
  brush-tip hooks under 8 % of the stroke are skipped) (weight 0.8).
- **Similarity**: the 60 nearest by the 64-dimensional embedding are re-ranked by the cosine of
  the full features, plus 0.25 × the component TF-IDF cosine only when both characters have two
  or more parts (so 己 and 已 are compared by shape alone). The stored score is the shape cosine.
  The fixed 0.65/0.35 blend below measured worse: it ranked characters that share a radical above
  characters that look alike.
- **Embeddings**: PCA by randomised subspace iteration to 64 dimensions (68 % of the variance),
  quantised to int8 per axis. Search by drawing subtracts 0.03 per stroke of difference beyond the
  first instead of filtering by stroke count, so a missed stroke does not hide the answer.
- **Gate results** (checked by `npm run content` and the unit test): 83 % of curated pairs in the
  common index (gate 80 %), 73 % in the full index (gate 65 %, where rare variant forms crowd
  in).

## Features

For each character with stroke data:

1. **Pixels.** The stroke medians are drawn as thick lines on a 32 × 32 grid and lightly blurred.
   This gives a 1024-dimensional vector.
2. **Stroke direction.** A 4 × 4 grid of cells, each with an 8-bin histogram of segment
   directions weighted by length: 128 dimensions. This separates 人 from 入, which have nearly the
   same pixels but strokes in different directions.
3. **Components** (when decomposition data is available): the character's components expanded to
   atoms, weighted by TF-IDF.

The pixel and direction vectors are joined and L2-normalised to form the **visual** vector.

## Similarity

```
similarity(a, b) = 0.65 · cos(visual_a, visual_b) + 0.35 · cos(components_a, components_b)
```

Without component data the visual cosine is used alone. For storage the visual vectors are reduced
to 64 dimensions with PCA and quantised to int8; each character keeps its **top 12 neighbours**.

## Files

- `neighbours.json`: character → top 12 neighbours with scores. The Core subset is precached; the
  full set is an optional pack.
- `embeddings.i8` plus an index: the reduced vectors, for draw-to-search.

## Uses

- A **Look-alikes** row on the Word sheet, the Enlarge overlay and the character page.
- An SVG **neighbourhood graph**: edges weighted by similarity.
- **Confusable drills** in Practice: "Which is 已?" with its neighbours as options.
- **Distractors** in choose-the-character exercises: neighbours the learner has not mastered.
- **Draw-to-search**: a sketch goes through the same feature pipeline, and the closest characters
  (filtered by stroke count ± 2) are listed.

## Quality gate

A unit test checks that curated confusable sets (`src/engines/shapes/confusables.ts`) land in each
other's top 10 for at least 80 % of pairs: 己已巳, 未末, 土士, 日曰, 人入八, 戊戌戍, 天夫, 大太犬, 王玉主, 贝见, 甲由申田, 刀力,
千干于.
