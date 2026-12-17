# Design and continuity guide

Use this checklist when changing Learn, Explore, Review, Translate or the helper. A learner should be able to start the next activity, hear an example, see its meaning and return without searching for the previous page.

## Screens and interaction

- Use the shared page header, type scale, colour tokens, focus ring, buttons and navigation in [design.css](../src/design/design.css). Check paper and ink themes. Keep saturated backgrounds and film grain inside illustrations. Text, controls and captions sit on quiet, opaque surfaces.
- Aim for 44 × 44 CSS pixels for primary actions and standalone navigation. Use `.tap-link` for navigation links. Flag targets below 24 px in either direction. Keep inline words in natural reading order. Every hover action needs a tap or keyboard equivalent.
- Keep prose within 72 characters per line where practical. Use a single centred column for one task. Add a side column only with useful secondary content. Avoid fixed heights on changing explanations, translations or quiz prompts.
- Start at 320 CSS pixels. Check landscape, tablet, desktop, ultrawide, large text, keyboard focus, reduced motion and back navigation. Test dark mode on a phone and a computer. Confirm that the bottom bar never obscures the last action.
- Use Simplified Mandarin as the starting track. Label Cantonese material clearly. Keep the original Chinese beside the matching Pinyin or Jyutping, with English available separately. A learner must be able to pause a clip without losing the active caption.

## Teaching and accuracy

1. Choose one teachable idea for a scene. Introduce it in a short exchange, reuse it in a different context, then ask the learner to recall it. In maths, check quantities against what is visible and what is spoken.
2. Check the Chinese script, natural English, intended sense and syllables together. For example, distinguish 过 in 过桥 (guò, cross) and 去过 (guo, experience). Check modal 得, complement 得 and 得 meaning obtain separately. Check Jyutping against a Cantonese dictionary such as [Rime Cantonese](https://github.com/rime/rime-cantonese).
3. Use the same reading and sense for a question and its reveal. Reject choices that leak an answer through characters, pronunciation, dictionary references or extreme length. Avoid guessing an answer from a written form alone. Skip scoring when there are too few distinct choices.
4. Listen at normal and slow speeds. Verify initial consonants, final syllables, tone changes, vowel quality, pauses and actor identity. A successful decode or speech recognition match cannot validate tone accuracy. Record outstanding listening questions for a fluent reviewer.

## Characters and story arcs

The [cast stories](../content/course/stories-cast.json) define the recurring ID, bilingual display name, introduction and linked clip. Use that ID for all portraits, speaker settings, narration files and word takes. Use the [cast tests](../tests/features/clips/clips.test.tsx) for local forms of address. Different characters may share a profession or first name. Never assign a new identity to an existing ID to fit one line.

| Series                 | Continuity to preserve                                                                                             | Teaching progression                                            |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------- |
| Star Cat Maths         | Mo teaches through the fish shop and classroom. Lulu's map links the lessons. Keep Granny Hex's bargains playful.  | Count real objects, then compare, group, draw and calculate.    |
| Orbit Pawn             | Ning's family shop and pirate past inform every deal. Bobo values things that return.                              | Prices and quantities, bargaining, directions and consequences. |
| River of Names         | Tao trades help with history homework for solving the spirits' unfinished mysteries.                               | Names, dates, past events and explaining evidence.              |
| Echo Protocol          | Unit Seven remembers the lab and investigates the researcher's death. Keep Qiao's memories distinct from evidence. | Sequence, uncertainty, cause and effect.                        |
| Everyday conversations | Preserve shared events across viewpoints, such as the breakfast shop and the doctor's childhood.                   | Everyday requests, health, travel, work and family.             |

For each new chapter record what the character knows before the scene, what changes and what is left unresolved. Close the lesson's immediate question before opening the next mystery. Check the preceding and following episode for contradictions.

## Art and sound

- Follow the [scene production guide](scene-art.md). Use the established retro cel look, dark contours, legible silhouettes, warm highlights and restrained shadows. Match hair, age, eyes, costume, proportions and signature props against the existing rig. Vary lighting and setting by series.
- Frame portraits from the actual speaking rig, keeping eyes, mouth and chin visible in the shelf crop. Inspect a light and a dark background for matte remnants. Check hand anatomy, prop counts, reflected poses and edge clipping on the first, middle and last frame.
- Only the active speaker mouths the line. Anchor shoulders, keep lip colour compatible with the face, preserve pauses and provide a still frame under reduced motion. Check [voice settings](../src/features/clips/cast.ts) and [audio workflow](tts.md) before adding takes.
- Any change to a numbered narration line requires a check of both language files and all subsequent indices. Replay the individual word and full line. Keep a bundled backup for digits, and reuse the original performance if a word take is absent.

## Before publishing

Run the following from the repository root with the local language packs and Chrome available. Run preview-based checks sequentially. Use the generated contact sheets for a visual review.

```sh
npm run lint
npm test
node scripts/check-course.mjs
npm run build
npm run e2e
npm run e2e:offline
node scripts/layout-audit.mjs --strict --out /tmp/translator-layout
```

Check the optional helper in a fresh browser profile. Save a model, disconnect, reload, ask a short question and play the Chinese example. Check Translate separately with recorded and live speech in each language. Verify that both sides remain visible and that playback does not trigger another turn. External videos, remote AI servers and a first download require a connection.

For a full reading check, run `npm run e2e:offline -- --stories`. Set `TRANSLATOR_TEST_WAV` to the absolute path of a WAV file with one clear utterance each in English, Mandarin and Cantonese separated by pauses to exercise the microphone path in the same test. This uses Chromium's simulated microphone with the actual offline models. The test checks both scripts appear. Listen and inspect the translations separately for meaning.

### Mo across lessons and conversation

Use the professor portrait from Star Cat Maths and the cast key `mo`. Keep both ears, the pointer and the glasses inside the frame. Her short greeting can mention counting fish or growing up behind the fish shop. Let the learner set the topic. Keep generated coaching distinct from dictionary readings and suppress corrections that repeat the input or only praise it.

Test the recorded story line, a fresh synthesized reply, a quiet pause, interruption, replay, reduced motion and microphone permission denial. Keep the editable transcript and Send button clear of the helper launcher. For offline tests, reload after disconnecting and verify that the model answers a second turn.
