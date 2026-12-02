# Offline translation quality

Model: `Xenova/opus-mt-zh-en` at commit `39d480d5`, 8-bit ONNX (encoder 53 MB,
decoder 60 MB), run with transformers.js. The tables at the end are the output
of `npm run mt-eval` in CI on 2026-12-01 (Node, same model files as the browser).

Sentences are in `tests/fixtures/mt-sentences.json`, written in Simplified
characters the way SenseVoice outputs them:

- `mandarin`: 15 everyday sentences.
- `cantonese`: the same 15 ideas in colloquial Cantonese. The normalisation
  word list was written while looking at these, so they overstate its benefit.
- `cantonese_heldout`: 10 further Cantonese sentences written after the word
  list and scored before any change was made in response to them.

Ratings are one reviewer's judgement of whether a listener would get the right
meaning. They are not a formal metric, and the sets are small.

## Summary

| Set                                 | Right meaning | Partly right | Wrong |
| ----------------------------------- | ------------- | ------------ | ----- |
| Mandarin (15)                       | 12            | 1            | 2     |
| Cantonese, raw (15)                 | 6             | 4            | 5     |
| Cantonese, normalised (15)          | 12            | 2            | 1     |
| Cantonese held-out, raw (10)        | 5             | 1            | 4     |
| Cantonese held-out, normalised (10) | 6             | 3            | 1     |

- **Mandarin is usable.** Errors are the usual small-model kind: a wrong word
  ("afford" for "cheaper") or a swapped pronoun.
- **Raw Cantonese is not reliable.** Failures cluster on Cantonese-only words:
  唔该 ("please / excuse me") becomes "No", 唔 and 咗 / 未 are misread, 食晏
  (lunch) and 塞车 (traffic jam) are lost.
- **Normalising Cantonese to Mandarin first helps clearly.** On the held-out
  set, wrong answers drop from 4 to 1, though several only reach "partly
  right". The remaining errors were words missing from the list (瞓觉 sleep,
  得闲 free, 衫 shirt); those have since been added, so the held-out numbers
  above are a floor for the current list, not a fresh measurement.
- Speed is not a concern: 120 to 300 ms per sentence on the CI machine, and
  about 300 ms in headless Chrome on single-thread WebAssembly.

## Decision gate (PLAN.md Phase 2)

- **(a) Cantonese → Mandarin normalisation: adopted** (`src/mt/normalize.ts`).
  A word list plus a few context rules; no download or memory cost. It is
  applied when SenseVoice tags an utterance as Cantonese or the text contains
  Cantonese-only characters. The original Cantonese is still what is displayed.
- **(b) NLLB-200-distilled-600M with `yue_Hant`: not pursued.** Roughly 600 MB
  or more on top of a speech engine that already reserves 512 MB.
- **(c) Online mode for Cantonese** (Phase 6) remains the route to better
  quality when there is signal.

Known limits of (a): it only knows the words in its list, it cannot reorder
Cantonese grammar beyond two patterns, and a wrong rewrite of a word that is
also valid Mandarin is possible (a protected-word list guards the common cases
such as 关系, 食物, 电话).

## Raw output

### mandarin

| #   | Chinese                              | Model output                                               | Reference                                                      |
| --- | ------------------------------------ | ---------------------------------------------------------- | -------------------------------------------------------------- |
| 1   | 你好，很高兴认识你。                 | Hello, nice to meet you.                                   | Hello, nice to meet you.                                       |
| 2   | 请问洗手间在哪里？                   | Where's the bathroom?                                      | Excuse me, where is the restroom?                              |
| 3   | 我们明天早上九点开会。               | We'll meet tomorrow morning at 9:00.                       | We have a meeting at nine tomorrow morning.                    |
| 4   | 这个多少钱？可以便宜一点吗？         | How much is this? Can you afford it?                       | How much is this? Can it be a bit cheaper?                     |
| 5   | 我不太明白你的意思，可以再说一遍吗？ | I don't know what you mean. Can I say it again?            | I don't quite understand what you mean, can you say it again?  |
| 6   | 今天天气很好，我们出去走走吧。       | It's a nice day. Let's go for a walk.                      | The weather is nice today, let's go out for a walk.            |
| 7   | 他已经在路上了，大概十分钟就到。     | He's on his way. He'll be there in about ten minutes.      | He is already on the way and will arrive in about ten minutes. |
| 8   | 你吃饭了吗？要不要一起去吃午饭？     | Have you eaten? Shall we go to lunch?                      | Have you eaten? Do you want to go for lunch together?          |
| 9   | 这份合同需要你签字。                 | This contract needs your signature.                        | This contract needs your signature.                            |
| 10  | 我对花生过敏，请不要放花生。         | I'm allergic to peanuts. Please don't put peanuts on them. | I am allergic to peanuts, please don't add peanuts.            |
| 11  | 麻烦你帮我叫一辆出租车去机场。       | Please get me a cab to the airport.                        | Please call me a taxi to the airport.                          |
| 12  | 我们需要在周五之前完成这个项目。     | We need to finish this project by Friday.                  | We need to finish this project before Friday.                  |
| 13  | 不好意思，我迟到了，路上堵车。       | Sorry I'm late, traffic jam.                               | Sorry I'm late, there was a traffic jam.                       |
| 14  | 医生说你需要多休息，多喝水。         | The doctor said you needed more rest, more water.          | The doctor says you need to rest more and drink more water.    |
| 15  | 如果有什么问题，随时给我打电话。     | Call me anytime if there's a problem.                      | If there are any problems, call me anytime.                    |

### cantonese

| #   | Chinese                            | Raw output                                                  | Normalised to Mandarin                   | Output after normalising                                        | Reference                                                          |
| --- | ---------------------------------- | ----------------------------------------------------------- | ---------------------------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------ |
| 1   | 你好，好高兴识到你。               | Hello, I'm so happy to meet you.                            | 你好，好高兴认识你。                     | Hello, nice to meet you.                                        | Hello, nice to meet you.                                           |
| 2   | 唔该，洗手间喺边度？               | - No, where's the bathroom?                                 | 请问洗手间在哪里？                       | Where's the bathroom?                                           | Excuse me, where is the restroom?                                  |
| 3   | 我哋听日朝早九点开会。             | We're meeting at 9:00 a.m.                                  | 我们明天早上九点开会。                   | We'll meet tomorrow morning at 9:00.                            | We have a meeting at nine tomorrow morning.                        |
| 4   | 呢个几多钱？可唔可以平啲？         | How much is this? Can we keep it even?                      | 这个多少钱？可不可以便宜点？             | How much is this? Can you afford it?                            | How much is this? Can it be a bit cheaper?                         |
| 5   | 我唔系好明你讲乜，可唔可以讲多次？ | I'm not telling you what to say, can I say it a lot?        | 我不是很明白你说什么，可不可以再说一次？ | I don't know what you're talking about, but can I say it again? | I don't quite understand what you're saying, can you say it again? |
| 6   | 今日天气好好，我哋出去行下啦。     | It's a nice day. Let's go out.                              | 今天天气好好，我们出去走走吧。           | It's a nice day. Let's go for a walk.                           | The weather is nice today, let's go out for a walk.                |
| 7   | 佢已经喺路上，大概十分钟就到。     | He's on his way. He'll be there in about ten minutes.       | 他已经在路上，大概十分钟就到。           | He's on his way. He'll be there in about ten minutes.           | He is already on the way and will arrive in about ten minutes.     |
| 8   | 你食咗饭未？要唔要一齐去食晏？     | You want to go together?                                    | 你吃了饭了吗？要不要一起去吃午饭？       | Did you eat? Shall we go to lunch?                              | Have you eaten yet? Do you want to go for lunch together?          |
| 9   | 呢份合约要你签名。                 | This contract is for your signature.                        | 这份合同要你签名。                       | This contract is for you to sign.                               | This contract needs your signature.                                |
| 10  | 我对花生敏感，唔该唔好落花生。     | I'm sensitive to peanuts, so don't leave them behind.       | 我对花生过敏，请不要放花生。             | I'm allergic to peanuts. Please don't put peanuts on them.      | I am allergic to peanuts, please don't add peanuts.                |
| 11  | 唔该帮我叫架的士去机场。           | I'm not sure I can help you.                                | 请帮我叫辆出租车去机场。                 | Please get me a cab to the airport.                             | Please call me a taxi to the airport.                              |
| 12  | 我哋要喺星期五之前搞掂呢个项目。   | We're gonna do this by Friday.                              | 我们要在星期五之前完成这个项目。         | We have to complete this project by Friday.                     | We need to finish this project before Friday.                      |
| 13  | 唔好意思，我迟到咗，塞车呀。       | No, I'm late. I'm stuck.                                    | 不好意思，我迟到了，堵车啊。             | Sorry I'm late, traffic jam.                                    | Sorry I'm late, there was a traffic jam.                           |
| 14  | 医生话你要休息多啲，饮多啲水。     | Doctor says you should take more rest and drink more water. | 医生说你要多休息点，多喝点水。           | The doctor said you need more rest, more water.                 | The doctor says you need to rest more and drink more water.        |
| 15  | 呢几个字都表达唔到我想讲嘅意思。   | These words don't mean what I want to say.                  | 这几个字都表达不到我想说的意思。         | None of these words is what I want to say.                      | These few words can't express what I want to say.                  |

### cantonese_heldout

| #   | Chinese                          | Raw output                                                  | Normalised to Mandarin           | Output after normalising                                  | Reference                                                |
| --- | -------------------------------- | ----------------------------------------------------------- | -------------------------------- | --------------------------------------------------------- | -------------------------------------------------------- |
| 1   | 你叫咩名呀？                     | What's your name?                                           | 你叫吗名啊？                     | What's your name?                                         | What is your name?                                       |
| 2   | 我听日唔得闲，后日得唔得？       | I'm not free to listen to you.                              | 我明天不行闲，后日行不行？       | I can't do anything tomorrow. Can I do it the day after?  | I'm not free tomorrow, is the day after okay?            |
| 3   | 呢度附近有冇地铁站？             | Is there a subway station nearby?                           | 这里附近有没有地铁站？           | Is there a subway station around here?                    | Is there a subway station near here?                     |
| 4   | 我唔识讲广东话，你识唔识讲英文？ | I don't speak Cantonese. Do you speak English?              | 我不会说广东话，你会不会说英文？ | I don't speak Cantonese. Do you speak English?            | I can't speak Cantonese, can you speak English?          |
| 5   | 佢哋今晚会嚟我屋企食饭。         | They're coming to my house tonight to eat.                  | 他们今晚会来我家吃饭。           | They're coming to my place tonight for dinner.            | They will come to my home for dinner tonight.            |
| 6   | 唔该俾杯水我。                   | I don't want to drink water.                                | 请给杯水我。                     | Please give me a glass of water.                          | Please give me a glass of water.                         |
| 7   | 你等阵，我而家即刻过嚟。         | Wait a minute, I'll be right there.                         | 你等阵，我现在即刻过来。         | Wait a minute, I'll be right there.                       | Wait a moment, I'm coming over right now.                |
| 8   | 我头先打电话俾你，点解你唔听？   | I'll call you first. Why don't you listen?                  | 我刚才打电话给你，为什么你不听？ | I just called you. Why didn't you listen?                 | I called you just now, why didn't you answer?            |
| 9   | 呢件衫太细，有冇大啲嘅？         | It's too thin. Is it any big?                               | 这件衫太细，有没有大点的？       | It's too thin. Is it bigger?                              | This shirt is too small, do you have a bigger one?       |
| 10  | 我今日好攰，想早啲返屋企瞓觉。   | I'm fine today, I want to go home early and get some sleep. | 我今天很累，想早点回家瞓觉。     | I'm tired today and I want to go home early and clean up. | I'm very tired today and want to go home early to sleep. |

## English to Chinese: target tags (2026-12-02)

`Xenova/opus-mt-en-zh` (8-bit) is a multi-target Marian model whose upstream
card asks for a leading `>>tag<<` naming the output variety. Output of
`node scripts/en-zh-eval.mjs` in CI on 15 dinner-table sentences
(`tests/fixtures/en-sentences.json`), shortened to six rows:

| English                        | No tag (used)       | `>>cmn_Hant<<`                  | `>>yue_Hant<<`              |
| ------------------------------ | ------------------- | ------------------------------- | --------------------------- |
| Hello, nice to meet you.       | 你好,很高兴见到你。 | "你好,很高兴见到你"             | "你好,很高兴认识你"         |
| Where is the bathroom?         | 厕所在哪里?         | 洗手间在哪里?                   | "浴室在哪里?"               |
| Can you pass me the soy sauce? | 能把酱油递给我吗?   | 能不能把酱汁递给我?             | "你给我的酱油递给我好吗?    |
| What is this dish called?      | 这盘菜叫什么?       | " \` mmn_Hant < < 这道菜叫什么? | "yue_Hant < < 这盘菜叫什么? |
| Do you want more tea?          | 还要茶吗?           | "你还要茶吗?                    | "你还要茶吗?                |
| I don't eat spicy food.        | 我不吃辣食,我吃辣食 | "不吃辣味食物"                  | "我不吃辣味食物"            |

- Every tag still gives Simplified Mandarin. None gives Traditional characters
  or Cantonese words.
- The converted tokenizer does not treat the tags as single tokens, so they add
  stray quotes and sometimes pieces of the tag itself to the output.
- A tag occasionally reads better (the spicy food row, where the untagged
  output contradicts itself), but stray quotes and tag pieces on a screen shown
  to someone are worse, so the app sends no tag. For Cantonese readers it converts the output to Hong
  Kong Traditional characters with OpenCC's tables (`src/mt/hant.ts`), which
  is standard written Chinese, not colloquial Cantonese.
