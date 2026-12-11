# Talk and the study buddy

Speaking practice with a 3D study buddy that answers, reacts and corrects you. This version uses
**scripted role-play** that branches on what the learner says. Open-ended chat with an on-device
language model is a later step.

## The avatar

- **Head**: the [GNM](https://github.com/google/GNM) runtime head (Apache-2.0), as packaged by
  [threejs-talking-avatar](https://github.com/majidmanzarpour/threejs-talking-avatar):
  `gnm-neutral.runtime.glb`, 1,636,180 bytes, SHA-256
  `01b3b21382d5b4e8d2fed15e31fda78728f608186543262925ed949545f523e4`. It is a population-mean
  synthetic face with named morph targets (visemes, `jawOpen`, `eyeOpen`, brows). It is
  self-hosted in the **buddy** pack and verified by hash.
- **Rendering**: three.js in a lazy chunk, loaded only on `/talk` and `/me/buddy`. Frame rate is
  capped at 30, the loop runs only while visible and pauses when idle, and the WebGL context is
  disposed when the page closes.
- **2D fallback**: an SVG portrait with six mouth shapes, used without WebGL2, on low-power
  devices, or by choice (Settings → Buddy: 3D / 2D / off).
- **Disclosure**: the Talk page says "a computer-generated face and voice".

## Chinese lip-sync

Code: `src/engines/lipsync/`.

**Text → visemes.** Each syllable (pinyin from `pinyin-pro`, jyutping from `to-jyutping`) is split
into initial and final:

| Initial          | Viseme | Final starts with | Viseme        |
| ---------------- | ------ | ----------------- | ------------- |
| b p m            | MBP    | a                 | aa            |
| f                | FV     | o, ou             | O             |
| d t n            | TDN    | e, ei, er         | E             |
| l                | L      | i, y              | I             |
| z c s            | SZ     | u, w              | U / WQ        |
| zh ch sh r j q x | CHSH   | ü, yu             | U (rounded I) |
| g k h            | KG     | (none)            | (rest)        |
| ng (Cantonese)   | KG     |                   |               |

**Timing.** For on-device voices the audio is known, so an energy and voicing envelope splits it
into exactly as many syllables as the text has. Each syllable gets an onset (initial viseme, about
30 % of the syllable) and a nucleus (final viseme). System voices use word boundary events plus a
duration estimate.

**Smoothing.** Viseme weights ease in and out (coarticulation); bilabial closures (MBP) take
priority so lips always close for b, p and m. Everything is driven by the Web Audio clock.

## Performance layer

Deterministic, no ML: blinks every 2–6 s, small gaze shifts, brow lifts on stressed syllables, a
nod while the learner speaks, a smile on a good answer, a gentle "hmm" on a retry. Reduce motion
keeps only lip-sync and blinks.

## Scenarios

Code: `src/engines/dialogue/`; content: `content/talk/*.json`.

```json
{
  "id": "cafe",
  "title": { "en": "Ordering coffee", "zh": "咖啡馆" },
  "lang": "zh-Hans",
  "unit": "hsk1-u3",
  "slots": { "drink": ["咖啡", "茶", "水", "可乐"] },
  "start": "greet",
  "nodes": {
    "greet": {
      "buddy": {
        "text": "你好！你想喝什么？",
        "translation": "Hi! What would you like to drink?",
        "expression": "smile"
      },
      "intents": [
        {
          "id": "order",
          "accept": ["我想喝{drink}", "我要{drink}", "{drink}"],
          "next": "size",
          "model": "我想喝咖啡。"
        }
      ],
      "hint": "Say what you want: 我想喝… (I'd like to drink…)"
    },
    "size": {
      "buddy": {
        "text": "好的，{drink}。大杯还是小杯？",
        "translation": "OK, {drink}. Large or small?"
      },
      "intents": [],
      "end": true
    }
  }
}
```

**Matching.** The learner's words (from the recogniser, or typed) are normalised (punctuation,
Traditional → Simplified, common Cantonese) and compared with each accepted phrasing:

- character similarity: 1 − Levenshtein ÷ length;
- **pinyin similarity** with tones ignored, so 我要 said with the wrong tone still matches;
- slots (`{drink}`, `{number}`, `{time}`) are filled from their word lists or from numbers.

The best intent above the threshold (0.6) moves the conversation on. Below it the buddy asks "Did
you mean…?" and offers the model answer to shadow.

**Each turn shows** chat bubbles (tap any word, translation hidden until tapped), per-syllable
feedback, **Help me say it** (plays the model answer, then lets the learner try) and **Type
instead**.

**Scenarios**: 自我介绍 introductions, 咖啡馆 ordering coffee, 第一天上班 first day at work (工作),
买东西 shopping and prices, 飲茶 dim sum (Cantonese), 搭的士 taxi (Cantonese). Finishing one gives
XP and review cards for the phrases that needed help.

## Wardrobe

The GNM head has no body or hair, so a stylised **bust** (procedural neck and shoulders) carries
clothing, and **hair caps** are items. Accessories attach to anchors found from the head mesh
(crown, nose bridge, ears, neck). Items are procedural three.js geometry, so they are tiny and take
theme colours.

| Slot     | Items                                                               |
| -------- | ------------------------------------------------------------------- |
| Hat      | beanie, cap, straw hat, graduation cap                              |
| Glasses  | round, square, sunglasses                                           |
| Ears     | headphones, earrings                                                |
| Top      | tee, hoodie, collared shirt, blazer and tie, mandarin collar, qipao |
| Neck     | scarf                                                               |
| Hair     | short, bob, bun                                                     |
| Pin      | brush pin                                                           |
| Backdrop | plain, café, office, harbour at night, tea house 茶樓, classroom    |

Skin, eye and hair colours are material settings.

## Unlocks

A starter set is free. Everything else comes from progress, by fixed rules (no purchases, loot
boxes or random drops). Each locked item says how to earn it and links to the module.

| Achievement                    | Unlocks                         |
| ------------------------------ | ------------------------------- |
| Finish the _At work 工作_ unit | Blazer and tie, office backdrop |
| Finish a Cantonese unit        | 茶樓 backdrop                   |
| Pass the HSK 1 readiness test  | Graduation cap                  |
| 20 tone pairs at ≥ 90 %        | Headphones                      |
| 10 writing scores ≥ 90         | Brush pin                       |
| 7-day streak                   | Scarf                           |
| Finish any Talk scenario       | Café backdrop                   |
| Review 100 cards               | Round glasses                   |

Unlocks are computed from stored progress, so they survive backup, transfer and merge. Classic
mode keeps unlocks but drops the celebration.

## Memory budget

Talk loads speech recognition, one voice and three.js (no translation model). The Cantonese voice
is slow, so Cantonese buddy lines are synthesised one line ahead while the learner is speaking,
with the system zh-HK voice as a fallback.

## Later

Free chat on the same avatar and speech pipeline using an opt-in on-device language model (decision
gate: download size, iPhone memory, quality at HSK 1–3); more GNM identities; authored clothing.
