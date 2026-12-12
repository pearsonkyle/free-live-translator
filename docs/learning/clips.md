# Clips, scenes and the For-you feed

Short media with line-by-line study tools, following the clip-app screenshot and ChinesePod's
line-by-line dialogues.

## Built so far (0.25)

- **Scenes** (`content/clips/scenes.json`, checked by `src/content/clips.ts`): café (HSK 1 U3),
  office 工作 (U4), family dinner (U2), taxi (U1) and dim sum 飲茶 (Cantonese U1); 6–8 lines
  each, with up to three speakers standing left, middle or right and an optional focus word
  per line (checked to be in the line). The drawings (`SceneArt.tsx`) are flat SVG shapes in
  the theme's colours, people between a back and a front layer; the speaker of the current line
  has an accent outline, an open mouth and a speech bubble. Lines are read by the voice chain
  (our voice, else a system voice); without one the player says so and lines are stepped
  through by hand.
- **Player** (`ClipPlayer.tsx`, `/clips/:id`): progress segments (seen / current), an action
  rail (Play, Lines, Speed 1 / 0.75 / 0.5, Loop line, Hide translation), the line card ("Line
  2 of 7", speaker, ruby text with tap-any-word, the focus word with its reading, meaning and a
  **+** that saves it with the line, the clip and the time), Previous / Replay line / Next, and
  keys Space, ← →, L, S, T (not while typing, in a dialog, or Space on a button). It always
  starts paused. A clip counts (`clip:<id>`, 5 XP) once every line has been seen and playing
  has stopped; then it offers the next clip in the same language.
- **What plays the lines** is a `LinePlayer` (`play(line, rate, onEnd)`, `stop()`): the voice
  for scenes; for files and YouTube, `elementLinePlayer` seeks to the line's start, sets the
  speed and pauses at its end, checking the time every animation frame.
- **Your own files** (`/clips`, then `/clips/file/:id?part=n`): fingerprint (SHA-256 of the
  size and the first and last 64 KB) → known already? open it. Otherwise subtitles if given
  (`parseCues`: SRT and WebVTT, tags and settings dropped; a cue with Chinese and English lines
  gives the line and its translation), else: length from the file's metadata, limit 20 minutes
  on small devices (coarse pointer or ≤ 4 GB memory) and 60 elsewhere, `decodeAudioData` on a
  16 kHz `OfflineAudioContext` (the browser resamples) mixed to mono, then the speech
  recogniser in its own worker (`recogniseFile`: fixed to Chinese, audio sent in 30 s messages
  plus 0.3 s of quiet, every utterance with its time, then the worker is shut down). The
  recogniser's one-time download is asked for first if it is not on the device. Lines without
  Chinese are dropped. Then, if chosen, the translator's zh→en model translates line by line
  (`translateLines`, one at a time so its queue never drops one; a failed line stays blank).
  The transcript is a `media` row; the file goes to the origin private file system only if the
  learner ticks _Keep the file_ (and the browser can write there); otherwise it is held for the
  visit, and later the page asks for the file again and checks its fingerprint. Study parts:
  `chunkTimed` cuts 2–3 minutes in, at the widest pause between lines, and a last part under
  30 s joins the one before.
- **Online video** (`/clips/online`): only with **Allow online video** on (Me, off by
  default). A pasted link is read locally (YouTube watch / youtu.be / shorts / embed links with
  `t=`; Bilibili `BV…` links with `p=`); then a consent card names the site and host, with
  _Open on YouTube_ beside it. Only after _Load the video_ is the iframe made:
  `youtube-nocookie.com/embed/<id>?enablejsapi=1`, or `player.bilibili.com` without autoplay,
  sandboxed, `credentialless`, no referrer beyond the origin. Where the site is cross-origin
  isolated and the browser has no credentialless iframes, it offers only the link out.
  YouTube is controlled without YouTube's script (`YouTubeControl`): the page posts the IFrame
  API's own messages (`listening`, then `seekTo`, `playVideo`, `pauseVideo`,
  `setPlaybackRate`) and reads `infoDelivery` messages from that origin and that frame only,
  working out the time between reports from the clock. Bilibili cannot be controlled, so its
  lines are stepped through by hand. Lines come from a `.srt`/`.vtt` file or from **listen
  along**: the microphone, or on a computer this tab's sound (`getDisplayMedia` with
  `preferCurrentTab`; the picture track is stopped at once), streamed to the speech recogniser
  and timed from where the video was when listening started. Online lines are not kept.
- **For you** (`/feed`): pages of ten: word, scene, word, look-alike quiz, word, story, word,
  scene, quiz, word; each kind goes through its whole list before repeating, in an order fixed
  for the day. Words are the track's course words that have a picture; quizzes are made like the
  look-alikes drill; a "cards are due" card and a "saved words are waiting" card come near the
  top when there are any. A new page is added as the end comes into view (and by a _More_
  button). Cards snap gently into place (`scroll-snap-type: y proximity`); nothing plays.
- **My words** is the For-you tab next to the feed, the same list as Review's inbox, with each
  word's source (Clip, Reader, Translator, For you …).

What changed from the design below:

- The action rail has no separate _Save_: the focus word's **+** on the line card does it, and
  any other word saves from its word sheet.
- Scene lines get their timing from the voice itself (its end), so scene clips have no times.
- Files are transcribed by a worker of their own from the page, rather than a new
  `transcribe-buffer` message: the existing `audio` / `flush` messages already give timed
  utterances.
- Online transcripts and listen-along lines last for the visit only.

## Design

### Clip format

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

### Player

- Full-bleed media area; **For you · My words** tabs; per-line progress segments.
- **Action rail**: Save, Lines (list), Slow (1 / 0.75 / 0.5), Loop line, Hide translation.
- **Line card**: "Line 2 of 6", ruby text with tap-any-word, the focus word as a chip with "+",
  translation, replay.
- "Swipe up for the next clip". Keys: ← → lines, L loop, S slow, space play.
- Always starts paused.

### Scenes

Our own layered SVG illustrations in the Paper & Ink style: café, office (工作), family dinner,
taxi, dim sum (Cantonese). Each line is synthesised by the on-device voice (or a system voice)
when played; durations come from the audio.

### Your own files

1. Decode the file with an `OfflineAudioContext` at 16 kHz.
2. Send the samples to the speech worker (`transcribe-buffer`), which finds speech with the VAD and
   transcribes each segment with timestamps.
3. Translate the lines with the translation worker.
4. Store the transcript by file fingerprint (size + hash of the first and last 64 KB). The file
   itself is kept in OPFS only if the learner chooses.
5. Long media is split into 2–3 minute study units at pauses. Phones are limited to about 20
   minutes per file.

A `.srt` or `.vtt` file next to the media skips speech recognition.

### Online embeds (opt-in)

The only feature that contacts another server, labelled "Online · contacts YouTube". Off by
default (Settings → Allow online video).

- The player loads only after consent, from `youtube-nocookie.com`, through the IFrame API so Loop
  and Slow work.
- Subtitles come from an imported `.srt`/`.vtt`, desktop tab-audio capture (`getDisplayMedia`), or
  listen-along through the microphone.
- On the Cloudflare host (COEP `require-corp`) the iframe needs `credentialless` (Chromium only);
  elsewhere the app offers "Open on YouTube".

### My words (immersion inbox)

Words saved from clips, the Reader or the translator keep their sentence, source and timestamp.
The list hides words already known, ranks suggestions by HSK level and frequency, and sends a word
to review with one tap.

### For-you feed

A vertical, snap-scrolling feed that mixes scene clips, picture word cards, look-alike quizzes and
due review cards. Each item is short and self-contained; nothing autoplays.

Since 0.29 the mix leans towards what the learner finishes, keeps two places in ten for what they
do least, starts with the next lesson and says on each card why it is there. See
[habits](habits.md#the-personalised-feed).
