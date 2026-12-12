# Talk

> **Built in 0.26, changed in 0.27.** The 0.26 study buddy (a 3D head with a wardrobe) was
> removed in 0.27: play-testers found it unsettling. The voice is now drawn as a waveform, and
> the wardrobe's unlock rules became [achievements](gamification.md#achievements-027).

Speaking practice in short role-plays that branch on what the learner says, and (since 0.30)
open-ended chat with a language model the learner connects.

## Who speaks

Each scenario names the other speaker (`partner` in `content/talk/*.json`): a barista, a
classmate, a manager, a shopkeeper, a dim sum waiter or a Hong Kong taxi driver. The page says
"The other voice is computer-generated. What you say is understood on this device and never
leaves it." There is no face.

## The voice waveform

Code: `src/features/talk/waveLine.ts` (pure, tested) and `VoiceWave.tsx` (SVG).

- **Shape.** 56 bars, asymmetric: full height above the midline and a 45 % echo below, like a
  printed sound wave rather than a mirrored meter.
- **Where it comes from.** The app's own voices give their audio, so the bars are its loudness
  (`waveformBars`, shaped by x^0.65) and the syllables come from its envelope (`syllableSpans`,
  `src/engines/voice/timing.ts`). The device's voices give only a start time, so the syllables are
  spread evenly over an estimated length and the bars are drawn from bursts per syllable.
- **Reading aid.** Under the bars, each syllable's pinyin (or jyutping) sits beneath its stretch
  of the wave, in its tone colour when tone colours are on. While the line plays, the wave fills
  in from the left and the current syllable is underlined; colour is never the only cue.
- **Your turn.** While recording, the bars show the microphone level live.
- **Calm.** Nothing moves until something is said. With Reduce motion the line is drawn whole.
  **Me → Learning → Show the voice as a waveform** turns it off.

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

The best intent above the threshold (0.6) moves the conversation on. Below it the other speaker asks "Did
you mean…?" and offers the model answer to shadow.

**Each turn shows** chat bubbles (tap any word, translation hidden until tapped), per-syllable
feedback, **Help me say it** (plays the model answer, then lets the learner try) and **Type
instead**.

**Scenarios**: 自我介绍 introductions, 咖啡馆 ordering coffee, 第一天上班 first day at work (工作),
买东西 shopping and prices, 飲茶 dim sum (Cantonese), 搭的士 taxi (Cantonese). Finishing one gives
XP and review cards for the phrases that needed help.

## Memory budget

Talk loads speech recognition and one voice, no translation model and no 3D. The Cantonese voice
is slow, so there can be a pause before a Cantonese line is spoken.

## Built so far

**Talk** (`/talk`, `/talk/:id`).

- Pages: the list, grouped by language (Cantonese only on the Cantonese or Both track), with a
  done chip; and the conversation.
- Answering: by voice (the speak recorder, at most 8 s, stopping after 1.2 s of silence) or
  typed, with an input-method-safe Enter.
- Feedback: **Did you mean…?**, **Help me say it**, and per-character marks on spoken answers.
- Finishing saves `talk:<id>` progress (kind `scenario`) with 15 XP, and puts the phrases that
  needed help in **My words** with source `talk:<id>`. The finish screen shows achievements just
  earned.
- Entry points: a Conversations card on Learn, links at the end of each unit in the course map,
  and the Me page.

**Removed in 0.27.** `src/three/`, the GNM head pack, lip-sync visemes, the performance layer and
the wardrobe. A stored `buddy: 'off'` setting becomes `voiceVisual: 'off'`; the old
`buddy.outfit` and `buddy.seen` meta rows are deleted once, and `/me/buddy` goes to
`/me/achievements`.

**Chat freely** (`/talk/free`, 0.30). Shown when a model is connected in Settings → AI
([ai.md](../ai.md)).

- The prompt (`src/ai/freeTalk.ts`) lists up to 160 words the learner knows and asks for short
  replies in those words, with at most one new word, an `EN:` line and a `FIX:` line when the
  learner's Chinese can be said better.
- The reply is parsed by the app: thinking, markdown and any pinyin the model wrote are removed;
  readings come from the dictionary (ruby), and a correction holding non-words is dropped.
- Each reply can be read aloud, its English is behind **Show English**, and words the learner
  does not know yet can be added to review.
- Topics: anything, food, family, the weekend, shopping, travel. Mandarin only for now.

**Not yet.**

- The one-tap **Ready to talk** bundle (Phase 10 saves everything for offline automatically).
