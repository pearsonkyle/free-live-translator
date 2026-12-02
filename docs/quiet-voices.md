# Quiet and distant voices

## The problem

With the phone lying on a dinner table, the app often stayed on "waiting for
speech" while people were talking. The microphone is requested without echo
cancellation, and on iPhone that also means without the system's automatic
gain, so a talker across the table arrives very quietly. Silero VAD, which
decides when someone is speaking, is level dependent: it misses speech below
about -45 dBFS even when that speech is well above the room noise.

## What was measured (2026-12-02)

Python sherpa-onnx with the same `silero_vad.onnx`, the app's VAD settings and
its 0.3 s minimum segment, over 100 FLEURS clips (50 Cantonese, 50 Mandarin).
Each clip was given room echo and played over a synthetic dinner background:
six distant overlapping talkers, steady room noise and cutlery/plate clatter.
Levels are the speech's active RMS. "Covered" is the share of the speech that
ended up inside a detected segment. Scripts: `asr-eval/quiet/` in the project
files.

| Speech level, background 10 dB below | Before: covered | With the boost |
| ------------------------------------ | --------------- | -------------- |
| -35 dBFS                             | 94.5%           | 98.1%          |
| -45 dBFS                             | 68.8%           | 98.5%          |
| -55 dBFS                             | 46.3%           | 96.6%          |

| Background 5 dB below the speech | Before | With the boost |
| -------------------------------- | ------ | -------------- |
| -45 dBFS                         | 37.4%  | 96.3%          |
| -55 dBFS                         | 17.8%  | 92.1%          |

Lowering the detection threshold instead (0.5 to 0.35) helped far less: 52.6%
covered at -45 dBFS with the background 5 dB below.

Transcripts improved with it, since less speech is cut off. Character error rate
with SenseVoice, background 10 dB below: 44.6% to 21.3% at -45 dBFS and 61.6%
to 21.9% at -55 dBFS.

## What the app does

`src/audio/inputGain.ts` raises quiet input before speech detection, by up to
+24 dB, so that its peaks reach 0.3. A loud sound lowers the boost at once, so
nothing clips, and it comes back at 6 dB per second. Audio already at a normal
level is not changed. The recogniser hears the same boosted audio. Cost: two
passes over each 32 ms window, no extra model.

## Trade-offs

- Steady room noise and clatter alone never started speech, with or without the
  boost (8 minutes of each, at every level tried).
- Other tables talking, with nobody at the phone's table speaking, now gets
  picked up when it is loud enough: about 5 short lines a minute (often
  fragments such as "It." or "I.") with the chatter at -55 dBFS, against none
  before. When people at the table talk, the boost drops and this shrinks.
- A "Noisy place" switch (stricter detection, mic noise suppression) cut that
  to about 1.4 lines a minute at -55 dBFS in this test. It did not work well at
  real tables and was removed in v0.11.0. The app now always uses the normal
  detection settings, which keep short replies and quiet voices, and always
  cuts rumble below 100 Hz. Stray lines from other tables remain possible.
- The mixes are synthetic; levels on a real iPhone still need a device check.
