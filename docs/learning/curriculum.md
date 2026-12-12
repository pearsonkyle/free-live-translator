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

**HSK 1–3** (Mandarin). Each unit's own words are chosen for its theme and grammar; the rest of
the level's words come in word sets attached to it (below).

**HSK 1**

| Unit | Title                     | Grammar                                                                      | Words | Word sets (words) |
| ---- | ------------------------- | ---------------------------------------------------------------------------- | ----- | ----------------- |
| U1   | Greetings and names 你好  | Questions with 吗, 呢 and 什么                                               | 18    | 5 (50)            |
| U2   | People and family 家      | 的: 's and of; 有, 没有 and measure words                                    | 16    | 4 (40)            |
| U3   | Food and drink 吃         | 想 and 要; Cups of tea                                                       | 15    | 4 (40)            |
| U4   | At work 工作              | Where you work: 在 + place + 工作; What time? 几点                           | 14    | 4 (40)            |
| U5   | Time and dates 时间       | Dates go from big to small; Weekdays, with no 是; Time comes before the verb | 29    | 4 (40)            |
| U6   | Places and 在 在哪儿      | Thing + 在 + place; Place + 有 + thing; Go somewhere to do something         | 31    | 4 (40)            |
| U7   | Daily routine and 了 一天 | A day in order; 了: the action is done; 没 for 'didn't', and 以前 / 以后     | 29    | 4 (40)            |
| U8   | Can do: 会, 能, 可以 我会 | 会: skills you have learned; 能: when the situation allows; 可以: may I?     | 27    | 4 (40)            |

**HSK 2**

| Unit | Title                       | Grammar                                                                                                                        | Words | Word sets (words) |
| ---- | --------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ----- | ----------------- |
| U1   | Have you been? 去过         | Have you ever? V + 过; Never: 没 + V + 过, and 过 or 了; How many times: 次 and 遍                                             | 28    | 5 (50)            |
| U2   | Comparing 比一比            | A 比 B + adjective; Not as… as: 没有; the same as: 跟…一样; The most: 最, and 更                                               | 29    | 5 (50)            |
| U3   | Weather and change 天气     | 了 at the end: something has changed; About to happen: 要…了, 快…了; Not any more: 不…了, 没有…了                              | 29    | 5 (50)            |
| U4   | Sports and how well 运动    | How well: V + 得 + adjective; Asking how well: 得怎么样？ 得…不…？; With an object: 说汉语说得很好                             | 29    | 4 (40)            |
| U5   | Health and reasons 看病     | Why? Because: 为什么, 因为; Reason and result: 因为…所以…; Giving advice: 应该, 最好, 别                                       | 29    | 5 (51)            |
| U6   | Shopping for clothes 买衣服 | Measure words: 件, 条, 双, 张, 辆; Trying and choosing: 试试, and 红色的 'the red one'; 有点儿 + adjective, adjective + 一点儿 | 28    | 5 (50)            |
| U7   | Getting around 坐地铁       | Towards you or away: V + 来/去; Two-part directions: 走进来, 跑出去, 站起来; With a place: 进教室来, 走进教室                  | 30    | 4 (40)            |
| U8   | Hobbies and how long 爱好   | How long: the time after the verb; Up to now: 已经…了; All along: 一直                                                         | 29    | 5 (50)            |
| U9   | Describing a scene 照片     | A lasting state: V + 着; What's where: place + V着 + thing; Two things at once: V着 + V                                        | 29    | 5 (50)            |
| U10  | Plans and contrasts 计划    | Or: 还是 in questions, 或者 in statements; Although…: 虽然…但是/可是; The three de: 的, 地, 得                                 | 28    | 4 (40)            |

**HSK 3**

| Unit | Title                       | Grammar                                                                                               | Words | Word sets (words) |
| ---- | --------------------------- | ----------------------------------------------------------------------------------------------------- | ----- | ----------------- |
| U1   | At home 搬家                | Doing something to a thing: 把; 把 needs something after the verb; 没把, 别把, 要把                   | 30    | 6 (60)            |
| U2   | Mishaps 倒霉                | Things that happened to you: 被; 被 without the doer; 没被, and 叫 or 让 in speech                    | 30    | 6 (59)            |
| U3   | Getting results 做完了      | Finished and ready: 完, 好; Did it work? 懂, 见, 错, 清楚; Getting there: 到, 会, 住, 干净            | 30    | 6 (60)            |
| U4   | Can or can't 来得及         | Can or can't: 听得懂, 听不懂; Can't get it: 买不到, 回不去; 不能 or verb + 不 + result?               | 29    | 5 (49)            |
| U5   | Telling the past 怎么来的   | Focus on the details: 是…的; How, who with, and dropping 是; 不是…的, and where the object goes       | 27    | 6 (60)            |
| U6   | Changes over time 变化      | More and more: 越来越; The more…, the more…: 越…越…; Talking about change: 变, 变化, 习惯             | 29    | 6 (59)            |
| U7   | Early or late 就和才        | As soon as: 一…就…; 就: early, quick or easy; 才: late, slow or hard                                  | 27    | 6 (60)            |
| U8   | If and only if 条件         | As long as: 只要…就…; If: 如果 / 要是…(的话)，就…; Only if: 只有…才…                                  | 29    | 5 (50)            |
| U9   | Even and besides 连和除了   | Even: 连…都 / 也…; Besides: 除了…以外，还 / 也…; Except: 除了…以外，都…                               | 30    | 6 (59)            |
| U10  | Not only, but also 不但而且 | Not only… but also: 不但…而且…; One more point: 而且 and 还; In addition: 另外                        | 29    | 6 (60)            |
| U11  | Doubling up 看看            | Have a go: doubled verbs; Vivid: doubled adjectives; Every: 天天, 人人, 个个                          | 28    | 6 (59)            |
| U12  | Opinions and plans 打算     | I think: 觉得 and 认为; Hopes and plans: 希望, 打算, 计划, 决定; Will probably: 会 for what is likely | 28    | 5 (50)            |

A readiness test follows each level: HSK 1 after U8, HSK 2 after HSK 2 U10 and HSK 3 after HSK 3
U12 (listening, reading and characters; ready at 80 %).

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

31 short stories, one for most units (6–11 sentences), grouped by level on Learn. Each has an
illustration, narration by the on-device voice, sentence highlighting, speed control and two or
three comprehension questions. Unknown words can be saved to review.

## Word sets

Every HSK 3.0 word of levels 1–3 is taught somewhere: in a unit, chosen by hand for its theme and
grammar, or in a **word set**. A word set is about ten words of one level, most frequent first,
taught with their reading, meaning, sound, tone, characters and look-alike distractors.

- `scripts/build-word-sets.mjs` writes `content/course/word-sets.json` from `hsk30.csv`, the
  SUBTLEX frequency list and CC-CEDICT, with hand glosses in `word-set-glosses.json` where the
  dictionary's first meaning is not the common one.
- Sets are attached to the units of their level in course order, the most useful words to the
  earliest units, so a learner meets them alongside the unit's own lessons.
- A word listed with two readings (还 hái and huán, 只 zhī and zhǐ) is two words: a unit teaching
  one does not teach the other, and the two never share a set. A word listed at two levels with
  the same reading and a new sense (米 metre, then rice) is taught at each level with that sense.
- Two readings share one review card, which is keyed by the characters.
- The app turns each set into a lesson at runtime (`src/engines/lesson/wordSets.ts`): meaning and
  characters for each word, a match, listening, then reading, typing and speaking.
- `npm run content` fails if the file is stale (`build-word-sets.mjs --check`).

## Checks

`scripts/check-course.mjs` runs with `npm run content`:

- **Readings**: every pinyin reading against CC-CEDICT (whole words, or a split into dictionary
  words), every Jyutping reading against to-jyutping.
- **One new word at a time**: walking the Mandarin units in course order, each sentence (examples,
  exercises, notes, stories, tests and Talk scenarios) may bring at most one word the learner has
  not met. Sentences are split into the fewest unknown dictionary words. A course word not yet
  taught counts as new even when its characters are known (大家 "everyone" is not 大 + 家),
  unless its meaning is plainly its parts' (吃饭, 下来: the `TRANSPARENT` list in
  `scripts/course-files.mjs`). A few names, and the foundations, are exempt.
- **Taught once**: a word, with its reading, is taught in one lesson per level; another reading is
  another word (只 zhī the measure word, 只 zhǐ "only"). The foundations may preview words.
- **Coverage**: every HSK 1–3 entry, word and reading, is in a unit or a word set of its level.
- `--partial` skips missing units and the coverage check while units are being written; `--only`
  limits the report to some units.

## The year plan

`/plan` spreads the Mandarin course over 52 weeks (`src/engines/plan/yearPlan.ts`):

| Weeks | Part             | What                                                 |
| ----- | ---------------- | ---------------------------------------------------- |
| 1–12  | HSK 1            | Foundations, HSK 1 units and their word sets         |
| 13–28 | HSK 2            | HSK 2 units and word sets                            |
| 29–48 | HSK 3            | HSK 3 units and word sets                            |
| 49–52 | Review and tests | Level tests again, review, stories and conversations |

- A part's lessons are spread evenly over its days, so the daily target follows from the course:
  lessons, new words and minutes a day.
- The plan starts on the first day of study, or a date the learner picks. Lessons skipped by the
  placement test count as done.
- Pace is said in days: "2 days ahead", "On track" or "3 days behind". Behind, it suggests how many
  lessons a day for two weeks would catch up, or moving the start date. It never scolds.
- At the pace of the last two weeks, it says in which week the course would be finished.
- The plan's line shows under **Up next** on Learn and on **Your habits**; the helper's
  `next_step` tool reports the week and pace.

## The first version (0.22)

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

HSK 4 by theme; deeper Cantonese (佢哋 咗 緊 過 嘅, sentence particles); more scenes and stories;
localised gloss packs (Spanish, Dutch, German, French).
