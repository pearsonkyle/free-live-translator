# Clips, scenes and the For-you feed

Short media with line-by-line study tools, following the clip-app screenshot and ChinesePod's
line-by-line dialogues.

## Clip format

```json
{
  "id": "office-1",
  "title": { "en": "The office", "zh": "办公室" },
  "lang": "zh-Hans",
  "level": "hsk1",
  "source": { "kind": "scene", "scene": "office" },
  "lines": [
    {
      "start": 0,
      "end": 2.4,
      "speaker": "boss",
      "text": "小王，你今天怎么这么晚？",
      "translation": "Xiao Wang, why are you so late today?",
      "focus": "今天"
    }
  ]
}
```

`source.kind` is `scene` (our SVG scenes voiced by on-device TTS), `file` (the learner's own
media, stored by fingerprint) or `embed` (an opt-in YouTube or Bilibili video).

## Player

- Full-bleed media area; **For you · My words** tabs; per-line progress segments.
- **Action rail**: Save, Lines (list), Slow (1 / 0.75 / 0.5), Loop line, Hide translation.
- **Line card**: "Line 2 of 6", ruby text with tap-any-word, the focus word as a chip with "+",
  translation, replay.
- "Swipe up for the next clip". Keys: ← → lines, L loop, S slow, space play.
- Always starts paused.

## Scenes

Our own layered SVG illustrations in the Paper & Ink style: café, office (工作), family dinner,
taxi, dim sum (Cantonese). Each line is synthesised by the on-device voice (or a system voice)
when played; durations come from the audio.

## Your own files

1. Decode the file with an `OfflineAudioContext` at 16 kHz.
2. Send the samples to the speech worker (`transcribe-buffer`), which finds speech with the VAD and
   transcribes each segment with timestamps.
3. Translate the lines with the translation worker.
4. Store the transcript by file fingerprint (size + hash of the first and last 64 KB). The file
   itself is kept in OPFS only if the learner chooses.
5. Long media is split into 2–3 minute study units at pauses. Phones are limited to about 20
   minutes per file.

A `.srt` or `.vtt` file next to the media skips speech recognition.

## Online embeds (opt-in)

The only feature that contacts another server, labelled "Online · contacts YouTube". Off by
default (Settings → Allow online video).

- The player loads only after consent, from `youtube-nocookie.com`, through the IFrame API so Loop
  and Slow work.
- Subtitles come from an imported `.srt`/`.vtt`, desktop tab-audio capture (`getDisplayMedia`), or
  listen-along through the microphone.
- On the Cloudflare host (COEP `require-corp`) the iframe needs `credentialless` (Chromium only);
  elsewhere the app offers "Open on YouTube".

## My words (immersion inbox)

Words saved from clips, the Reader or the translator keep their sentence, source and timestamp.
The list hides words already known, ranks suggestions by HSK level and frequency, and sends a word
to review with one tap.

## For-you feed

A vertical, snap-scrolling feed that mixes scene clips, picture word cards, look-alike quizzes and
due review cards. Each item is short and self-contained; nothing autoplays.
