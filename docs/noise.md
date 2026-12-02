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
- "Noisy place" on the live screen (off by default) raises the speech detection
  threshold from 0.5 to 0.7 and the minimum speech length from 0.25 s to 0.4 s,
  asks the device for microphone noise suppression, and cuts rumble below 100 Hz.

## Limits

- The mixes were synthetic. Real rooms need a device check.
- Songs with vocals and other people talking nearby are speech, so they are
  still transcribed.
- iOS may ignore the noise suppression request; the other measures still apply.
- Noisy place can miss very short replies. Turn it off in a quiet room.
- Quiet input is boosted before detection in both modes; see `docs/quiet-voices.md`.
