# Look-alike characters

Characters that look alike (己 已 巳, 未 末, 土 士) are a classic source of mistakes. The app finds
them by **shape**, using cosine similarity between feature vectors. Code: `src/engines/shape/`;
data build: `scripts/build-shapes.mjs`.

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

A unit test checks that curated confusable sets land in each other's top 10 for at least 80 % of
pairs: 己已巳, 未末, 土士, 日曰, 人入八, 戊戌戍, 天夫, 大太犬, 王玉主, 贝见, 甲由申田, 刀力,
千干于.
