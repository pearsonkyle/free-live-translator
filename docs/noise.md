# Background noise and music

## What was measured

A Node script ran the same SenseVoice and Silero VAD files the browser uses over
synthetic mixes (2026-12-01):

| Input                                         | Result                  |
| --------------------------------------------- | ----------------------- |
| Noise only, music only (no speech)            | No utterances           |
| Speech over noise or music at 20, 10, 5, 0 dB | Transcribed correctly   |
| Speech over music                             | Correct text, tagged `< | BGM | >` by model |

So segments tagged as music cannot simply be dropped: real speech over music
carries that tag too.

## What the app does

- `src/asr/filter.ts` drops segments that are empty or punctuation only, shorter
  than 0.3 s, made only of fillers (嗯, 啊, uh, mm), or tagged as a non-speech
  event (music, applause, laughter) with fewer than four characters or words.
- Rumble below 100 Hz (traffic, air conditioning, handling) is always cut
  before speech detection. Speech detection uses one fixed setting: threshold
  0.5, minimum speech 0.25 s. The microphone's own noise suppression is not
  requested, since noise removal raised recognition errors in every noisy test
  (docs/asr-eval.md).
- Until v0.11.0 a "Noisy place" switch raised the threshold to 0.7 and the
  minimum speech to 0.4 s and asked for noise suppression. It was removed
  because it did not work well in real use.

## Limits

- The mixes were synthetic. Real rooms need a device check.
- Songs with vocals and other people talking nearby are speech, so they are
  still transcribed.
- Quiet input is boosted before detection; see `docs/quiet-voices.md`.
