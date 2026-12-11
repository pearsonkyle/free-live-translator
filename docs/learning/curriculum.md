# Curriculum

Content lives in `content/course/` as typed JSON, validated by the zod schemas in
`src/content/course.ts`. The course names its gloss language (`"gloss": "en"`) so other languages
can be added later.

## Map

**Foundations** (both tracks)

| Unit | Title                     | Covers                                                        |
| ---- | ------------------------- | ------------------------------------------------------------- |
| F1   | How Chinese works         | Characters, words, syllables, tones; Mandarin vs Cantonese    |
| F2   | Pinyin and the four tones | Initials, finals, tone marks, neutral tone, 3-3 sandhi, 不/一 |
| F3   | Jyutping and six tones    | Initials, finals, tone numbers, entering tones                |
| F4   | Strokes and radicals      | 8 basic strokes, order rules, 20 core radicals with origins   |
| F5   | Numbers and money         | 一 to 一万, 两 vs 二, 块/元, prices                           |

**HSK 1** (Mandarin)

| Unit | Title                | Key words and grammar                      |
| ---- | -------------------- | ------------------------------------------ |
| U1   | Greetings and names  | 你好 我 你 叫 是 吗 呢 什么 名字           |
| U2   | People and family    | 的 有 没有 几 个 爸爸 妈妈 朋友            |
| U3   | Food and drink       | 想 要 吃 喝 茶 咖啡 多少钱 块              |
| U4   | **At work 工作**     | 工作 公司 老板 同事 上班 下班 忙 电脑 开会 |
| Test | HSK 1 readiness test | Listening, reading, characters             |

**Cantonese Survival** (U1): greetings, 唔該 vs 多謝, ordering dim sum, numbers and prices,
係/唔係, and spoken vs written Cantonese. Seeded from the `PHRASES` table in
`src/mt/normalize.ts`.

## Lesson shape

1. **Why this matters**: one or two sentences on where the learner will meet this.
2. **Vocabulary**: picture, characters, romanisation, gloss and audio for each word.
3. **Grammar card**: one pattern, two examples.
4. **Exercises** (4–8): choose meaning, choose character (with look-alike distractors), match
   pairs, order tiles, type romanisation, listen and pick, tone pick, trace or write, speak this.
5. **Scene or story**: the words in use.
6. **Recap**: new words go into review.

Exercises are graded into FSRS cards: a wrong answer is _Again_, a hinted answer is _Hard_, and a
first-try answer is _Good_.

## Sample lesson: Tones 101 (F2, lesson 2)

**Why this matters.** 妈 mā "mum" and 马 mǎ "horse" differ only by tone. Tones are part of the
word, not decoration.

**Vocabulary**

| Hanzi | Pinyin | Tone | Gloss               |
| ----- | ------ | ---- | ------------------- |
| 妈    | mā     | 1    | mum                 |
| 麻    | má     | 2    | hemp                |
| 马    | mǎ     | 3    | horse               |
| 骂    | mà     | 4    | scold               |
| 吗    | ma     | 0    | (question particle) |

**Grammar card.** Tone 1 is high and level (55). Tone 2 rises (35). Tone 3 dips (214), and
before another syllable it is usually just low (21). Tone 4 falls sharply (51). The neutral tone
is short and light.

**Exercises**

1. _Listen and pick_: play 马, choose from mā / má / mǎ / mà.
2. _Tone pick_: show 妈, tap the tone 1 contour.
3. _Listen and pick_: play 骂.
4. _Match_: 妈 ↔ mum, 马 ↔ horse, 骂 ↔ scold.
5. _Speak this_: say 妈妈 in the tone trainer; the pitch chart shows your contour.
6. _Choose meaning_: 吗 → question particle.

**Recap.** Five words added to review.

## Sample lesson: At work 工作 (HSK 1, U4, lesson 1)

**Why this matters.** "What do you do?" is the second question after your name. These words let
you answer it.

**Vocabulary** (each with an OpenMoji picture)

| Hanzi | Pinyin   | Gloss       | Picture |
| ----- | -------- | ----------- | ------- |
| 工作  | gōngzuò  | work; job   | 🧑‍💼      |
| 公司  | gōngsī   | company     | 🏢      |
| 老板  | lǎobǎn   | boss        | 👔      |
| 同事  | tóngshì  | colleague   | 🤝      |
| 上班  | shàngbān | go to work  | 🚶      |
| 下班  | xiàbān   | finish work | 🏠      |
| 忙    | máng     | busy        | ⏳      |
| 电脑  | diànnǎo  | computer    | 💻      |

**Grammar card.** _Subject + 在 + place + 工作_: 我在公司工作。 "I work at a company." Ask
with 你在哪儿工作？ "Where do you work?"

**Exercises**

1. _Choose meaning_: 工作 → work.
2. _Choose character_: "company" → 公司 (distractors 公可, 工司).
3. _Order tiles_: 我 / 在 / 公司 / 工作 → 我在公司工作。
4. _Listen and pick_: 上班 or 下班.
5. _Type pinyin_: 电脑 → diannao (tone numbers or marks accepted).
6. _Trace_: 工, then free-write 工 for a score.
7. _Speak this_: 我很忙。

**Scene.** _The office_: a short SVG scene, six lines. 小王 arrives late, the boss asks why, a
colleague covers. Each line can be replayed, slowed and saved.

**Recap.** Eight words to review. Finishing the unit unlocks the buddy's blazer and tie and the
office backdrop, and opens the Talk scenario 第一天上班 (first day at work).

## Graded stories

Short HSK 1–2 stories (6–10 sentences), each with an illustration, narration by the on-device
voice, sentence highlighting, speed control and two comprehension questions. Unknown words can be
saved to review.

## Built so far (0.22)

- **Units**: F1–F5, HSK 1 U1–U4 and Cantonese survival Y1 (three lessons: greetings and 唔該 vs
  多謝, 係/唔係, dim sum and prices). 22 lessons and 177 exercises. F1 and F4 explain concepts
  only, so they add no cards; F2 and F5 are on the Mandarin track, F3 and Y1 on the Cantonese one.
- **Exercises**: meaning, characters (wrong answers from the lesson, its unit, then the course),
  reading (the same syllables in other tones), tone, listening (left out when no voice can read
  the language), match, word order, fill the gap, type pinyin or Jyutping (numbers or marks;
  missing tones count as nearly right), and multiple choice. Trace, write and speak come with the
  writing and speaking versions.
- **Grading**: the first try counts. Right is _Good_, nearly right is _Hard_, a miss is _Again_
  and comes back once at the end of the lesson. Each word's card starts from its worst answer and
  joins the _Lessons_ deck; cards already in review keep their schedule. Lesson answers do not use
  up the day's new words for review.
- **Pages**: `/learn` (path or contents, up next, level checks, stories), `/learn/:lesson`,
  `/learn/story/:id`, `/learn/test/:id` and `/learn/placement`. The course is bundled with the
  Learn pages, so it works offline from the first visit.
- **Onboarding**: four kinds of learner (speaking and listening, reading and writing, heritage
  speaker, traveller) set reading defaults and a starting unit; then track, style and daily goal.
- **Placement**: word meanings in bands (the most common HSK 1 words, the rest of HSK 1, HSK 2;
  for Cantonese, the survival deck), five words a band, with "I don't know". It stops at the
  first band missed, starts the course at F1, U1 or U4 (F1 or Y1 for Cantonese), and puts the
  words answered right into review as known.
- **Readiness test**: HSK 1 after U4, in listening, reading and characters parts, ready at 80 %.
- **Checks**: `scripts/check-course.mjs` runs with `npm run content` and compares every pinyin
  reading with CC-CEDICT (whole words, or a split into dictionary words) and every Jyutping
  reading with to-jyutping, with a short list of accepted exceptions.

## Roadmap

HSK 1 U5–U6, then HSK 2–4 by theme; deeper Cantonese (佢哋 咗 緊 過 嘅, sentence particles); more
scenes and stories; localised gloss packs (Spanish, Dutch, German, French).
