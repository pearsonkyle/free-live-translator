# Talk and the study buddy

> **Built in 0.26.** See [Built so far (0.26)](#built-so-far-026) at the end for what shipped and
> where it differs from this design.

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

## Built so far (0.26)

**Head.** The pack serves `head.<hash>.glb` from `content/buddy/`, unchanged, verified by size
(1,636,180 bytes) and SHA-256
`ef3aea507a8cc1eef24d9f9f4f5352a70a017faac5c6140f5ca8b72f94b37c81`. That is the file in the
talking-avatar repository at the pinned commit; its notice lists `01b3b213…`, which is not the
committed file. The build fetches it from `raw.githubusercontent.com`. If it cannot, the build
goes on without the pack and the app draws the buddy flat. The head needs three's
`MeshoptDecoder`, which has its wasm built in and fetches nothing. Credits:
`content/licences/README.txt`, `gnm-head-LICENSE.txt` and the About page.

**Stage** (`src/three/`).

- `BuddyStage` is a plain class around a `WebGLRenderer`, and React only creates and disposes
  it. Disposing frees every geometry and material and loses the context.
- The skin shader darkens the mouth and colours the lips from the head's vertex colours (the
  oral-shading idea from threejs-talking-avatar, written anew).
- The head's ragged neck edge is cut in rest-pose coordinates, so the bust's neck takes over
  cleanly.
- The eye interior is drawn from the back, or it covers the eyes.
- Frame rate: 30 fps while speaking, listening, turning or blinking, and 12 fps at rest. With
  Reduce motion it sleeps until the next blink.
- Rendering stops while the canvas is off screen or the tab is hidden.

**Wardrobe in 3D.**

- Anchors (crown, eyes, ears, neck, chin) come from the bounding boxes of the skin and eye parts
  (`anchors.ts`, tested with every item).
- The bust is two lathes: a neck that leans forward, and shoulders in the colour of the top.
- Hair is a shell with an opening for the face. Under a hat, long hair is swapped for short.

**Lip-sync.**

- Readings come from the app's dictionary (`lineSounds`), not from `pinyin-pro`.
- Visemes map onto GNM's own morphs (`viseme_*`, `vowel_*`, `jawOpen`, `mouthPucker`).
- The app's own voices give their audio, which is split into syllables by its envelope.
- The device's voices give only a start time, so syllables are spread evenly over an estimated
  length. Boundary events are not used: they are unreliable for Chinese.

**2D buddy.** An SVG face with seven mouth shapes plus smile and concern, brows by mood, blinks,
and flat versions of every item and backdrop. It is used until the pack is downloaded, without
WebGL 2, with 2 GB of memory or less, or by choice (**Show your buddy: 3D / Flat / Off** on the
wardrobe page).

**Talk** (`/talk`, `/talk/:id`).

- Pages: the list, grouped by language, with a done chip; and the conversation.
- Answering: by voice (the speak recorder, at most 8 s, stopping after 1.2 s of silence) or
  typed, with an input-method-safe Enter.
- Feedback: **Did you mean…?**, **Help me say it**, and per-character marks on spoken answers.
- Finishing saves `talk:<id>` progress (kind `scenario`) with 15 XP, and puts the phrases that
  needed help in **My words** with source `talk:<id>`.
- Entry points: a card on Learn, links at the end of each unit in the course map, and the Me
  page.

**Unlocks as shipped** (`content/wardrobe.json`).

- Free from the start: short hair, bob and bun; tee, hoodie and collared shirt; beanie and cap;
  square glasses; earrings; the plain place.
- Earned:

| Rule                                    | Unlocks                |
| --------------------------------------- | ---------------------- |
| Finish U1 Greetings and names           | Classroom              |
| Finish U2 People and family             | Mandarin collar        |
| Finish U3 Food and drink                | Straw hat              |
| Finish U4 At work                       | Blazer and tie, office |
| Finish every Foundations unit           | Qipao collar           |
| Finish a Cantonese unit                 | Tea house              |
| Pass the HSK 1 readiness test           | Graduation cap         |
| Last 20 tones on the Tones page ≥ 90 %  | Headphones             |
| 10 characters with a writing score ≥ 90 | Brush pin              |
| A 7-day streak                          | Scarf                  |
| Finish any conversation / three of them | Café / sunglasses      |
| Finish the Cantonese taxi conversation  | Harbour at night       |
| Review 100 cards                        | Round glasses          |

- The outfit is stored in meta as `buddy.outfit`, and the unlocks already shown as
  `buddy.seen`. Both travel with backups and transfers.

**Not yet.**

- The one-tap **Ready to talk** bundle in the Offline library. Talk offers the speech
  recogniser itself and links to the buddy pack.
- Synthesising the next Cantonese line ahead of time. The Cantonese voice is slow, so there can
  be a pause before the buddy answers.
