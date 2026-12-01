# Phase 2: offline translation quality

Model: `Xenova/opus-mt-zh-en` at commit `39d480d5`, 8-bit ONNX (encoder 53 MB,
decoder 60 MB), run with transformers.js. The table below is the output of
`npm run mt-eval` in CI on 2026-12-01 (Node, same model files as the browser).
The sentences are in `tests/fixtures/mt-sentences.json`: 15 everyday Mandarin
sentences and the same 15 ideas in colloquial Cantonese, written in Simplified
characters the way SenseVoice outputs them.

The ratings are one reviewer's judgement of whether a listener would get the
right meaning; they are not a formal metric.

## Summary

|           | Right meaning                | Partly right         | Wrong                    |
| --------- | ---------------------------- | -------------------- | ------------------------ |
| Mandarin  | 12                           | 1 (#14)              | 2 (#4, #5)               |
| Cantonese | 6 (#1, #6, #7, #9, #14, #15) | 4 (#3, #4, #10, #12) | 5 (#2, #5, #8, #11, #13) |

- **Mandarin is usable.** Errors are the usual small-model kind: a wrong word
  (#4 "afford" for "cheaper") or a swapped pronoun (#5).
- **Cantonese is not reliable.** About a third of sentences come out with the
  wrong meaning. The failures cluster on Cantonese-only words: 唔该 ("please /
  excuse me") becomes "No", 唔 (not) and 咗 / 未 (aspect particles) are
  misread, 食晏 (lunch) and 塞车 (traffic jam) are lost. Sentences that are
  mostly shared vocabulary (#7, #14) come out fine.
- Speed is not a concern: 120 to 300 ms per sentence on the CI machine, and
  293 ms for a sentence in headless Chrome on single-thread WebAssembly.

## Decision gate

PLAN.md asks, if Cantonese is unusable, to evaluate:

- **(a) Cantonese → Mandarin normalisation before translating.** Recommended
  next. The errors above are mostly a small set of function words (唔 → 不,
  喺 → 在, 嘅 → 的, 咗 → 了, 佢 → 他, 我哋 → 我们, 唔该 → 请 / 谢谢, 边度 → 哪里,
  乜 → 什么, 啲 → 些, 食 → 吃, 饮 → 喝, 听日 → 明天). A word list of a few
  hundred entries costs no memory or download and can be scored against this
  same fixture.
- **(b) NLLB-200-distilled-600M with `yue_Hant`.** Roughly 600 MB or more
  quantised, on top of a speech engine that already reserves 512 MB. Likely too
  much memory for iOS; only worth trying if (a) falls short.
- **(c) Online mode for Cantonese** (Phase 6). Best quality, needs signal.

## Raw output

### Mandarin

| #   | Chinese                              | Model output                                               | Reference                                                      | ms  |
| --- | ------------------------------------ | ---------------------------------------------------------- | -------------------------------------------------------------- | --- |
| 1   | 你好，很高兴认识你。                 | Hello, nice to meet you.                                   | Hello, nice to meet you.                                       | 194 |
| 2   | 请问洗手间在哪里？                   | Where's the bathroom?                                      | Excuse me, where is the restroom?                              | 117 |
| 3   | 我们明天早上九点开会。               | We'll meet tomorrow morning at 9:00.                       | We have a meeting at nine tomorrow morning.                    | 149 |
| 4   | 这个多少钱？可以便宜一点吗？         | How much is this? Can you afford it?                       | How much is this? Can it be a bit cheaper?                     | 180 |
| 5   | 我不太明白你的意思，可以再说一遍吗？ | I don't know what you mean. Can I say it again?            | I don't quite understand what you mean, can you say it again?  | 230 |
| 6   | 今天天气很好，我们出去走走吧。       | It's a nice day. Let's go for a walk.                      | The weather is nice today, let's go out for a walk.            | 235 |
| 7   | 他已经在路上了，大概十分钟就到。     | He's on his way. He'll be there in about ten minutes.      | He is already on the way and will arrive in about ten minutes. | 268 |
| 8   | 你吃饭了吗？要不要一起去吃午饭？     | Have you eaten? Shall we go to lunch?                      | Have you eaten? Do you want to go for lunch together?          | 167 |
| 9   | 这份合同需要你签字。                 | This contract needs your signature.                        | This contract needs your signature.                            | 119 |
| 10  | 我对花生过敏，请不要放花生。         | I'm allergic to peanuts. Please don't put peanuts on them. | I am allergic to peanuts, please don't add peanuts.            | 271 |
| 11  | 麻烦你帮我叫一辆出租车去机场。       | Please get me a cab to the airport.                        | Please call me a taxi to the airport.                          | 150 |
| 12  | 我们需要在周五之前完成这个项目。     | We need to finish this project by Friday.                  | We need to finish this project before Friday.                  | 205 |
| 13  | 不好意思，我迟到了，路上堵车。       | Sorry I'm late, traffic jam.                               | Sorry I'm late, there was a traffic jam.                       | 146 |
| 14  | 医生说你需要多休息，多喝水。         | The doctor said you needed more rest, more water.          | The doctor says you need to rest more and drink more water.    | 176 |
| 15  | 如果有什么问题，随时给我打电话。     | Call me anytime if there's a problem.                      | If there are any problems, call me anytime.                    | 171 |

### Cantonese

| #   | Chinese                            | Model output                                                | Reference                                                          | ms  |
| --- | ---------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------ | --- |
| 1   | 你好，好高兴识到你。               | Hello, I'm so happy to meet you.                            | Hello, nice to meet you.                                           | 177 |
| 2   | 唔该，洗手间喺边度？               | - No, where's the bathroom?                                 | Excuse me, where is the restroom?                                  | 157 |
| 3   | 我哋听日朝早九点开会。             | We're meeting at 9:00 a.m.                                  | We have a meeting at nine tomorrow morning.                        | 173 |
| 4   | 呢个几多钱？可唔可以平啲？         | How much is this? Can we keep it even?                      | How much is this? Can it be a bit cheaper?                         | 183 |
| 5   | 我唔系好明你讲乜，可唔可以讲多次？ | I'm not telling you what to say, can I say it a lot?        | I don't quite understand what you're saying, can you say it again? | 304 |
| 6   | 今日天气好好，我哋出去行下啦。     | It's a nice day. Let's go out.                              | The weather is nice today, let's go out for a walk.                | 213 |
| 7   | 佢已经喺路上，大概十分钟就到。     | He's on his way. He'll be there in about ten minutes.       | He is already on the way and will arrive in about ten minutes.     | 297 |
| 8   | 你食咗饭未？要唔要一齐去食晏？     | You want to go together?                                    | Have you eaten yet? Do you want to go for lunch together?          | 148 |
| 9   | 呢份合约要你签名。                 | This contract is for your signature.                        | This contract needs your signature.                                | 126 |
| 10  | 我对花生敏感，唔该唔好落花生。     | I'm sensitive to peanuts, so don't leave them behind.       | I am allergic to peanuts, please don't add peanuts.                | 251 |
| 11  | 唔该帮我叫架的士去机场。           | I'm not sure I can help you.                                | Please call me a taxi to the airport.                              | 213 |
| 12  | 我哋要喺星期五之前搞掂呢个项目。   | We're gonna do this by Friday.                              | We need to finish this project before Friday.                      | 151 |
| 13  | 唔好意思，我迟到咗，塞车呀。       | No, I'm late. I'm stuck.                                    | Sorry I'm late, there was a traffic jam.                           | 208 |
| 14  | 医生话你要休息多啲，饮多啲水。     | Doctor says you should take more rest and drink more water. | The doctor says you need to rest more and drink more water.        | 226 |
| 15  | 呢几个字都表达唔到我想讲嘅意思。   | These words don't mean what I want to say.                  | These few words can't express what I want to say.                  | 226 |
