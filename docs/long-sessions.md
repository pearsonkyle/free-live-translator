# Long sessions

Checked on 2026-12-01 with `npm run soak` and a Node script driving the same
speech engine files.

| Check                                                        | Result                                                                             |
| ------------------------------------------------------------ | ---------------------------------------------------------------------------------- |
| Speech engine alone, 40 min of nonstop speech (400 segments) | WASM heap stayed 512 MB, process memory 1311 to 1317 MB                            |
| Browser, 8 min of nonstop speech on a fake microphone        | Rose about 6 MB a minute, back to the starting figure after a forced collection    |
| Browser on CI, 250 typed translations with all three models  | 2059 MB after the first, 2021 MB after the last, 1984 MB after a forced collection |

The rise in the browser is audio that has already been used and is waiting for
the garbage collector (about 6 MB of buffers are produced per minute), not
memory the app still holds. The collector decides when to release it.

## What keeps a session bounded

- The transcript keeps the latest 300 lines on screen (`MAX_ROWS`). Totals in
  the stats and the report cover the whole session (`src/ui/sessionStats.ts`).
- The segmenter reuses one 512-sample window instead of allocating per frame.
- Every recogniser stream, VAD segment and result is freed after use.
- The translation queue holds at most four waiting items and drops the oldest.
- At most 20 error messages are kept.

## Translation cadence

Speech is cut after 0.4 s of silence. Someone who talks without pausing is cut
at the first weak point after 5 s (`MAX_SPEECH_SEC`), and regardless at 8 s
(`HARD_MAX_SPEECH_SEC`), because a fast talker may leave no weak point.

Finished segments are not the only output. While speech is in progress the
segmenter decodes the audio so far every 1.2 s (`PARTIAL_INTERVAL_SEC`) and the
screen shows those words, and their translation, in a "Still talking" block
that the finished segment replaces. If a look takes more than a third of the
interval, the interval doubles for the rest of that segment so listening never
falls behind. In desktop Chrome with looped speech the first words appeared
about 2 s after speech began, against about 7 s when waiting for the segment.

## Not verified

- An iPhone. iOS limits memory far more tightly than desktop Chrome, and the
  app holds two models (three after typing English).
