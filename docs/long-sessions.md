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
segmenter decodes the audio so far, first after 1.2 s (`PARTIAL_INTERVAL_SEC`), and the
screen shows those words, and their translation, in a "Still talking" block
that the finished segment replaces. If a look takes more than a third of the
interval, the interval doubles for the rest of that segment so listening never
falls behind. In desktop Chrome with looped speech the first words appeared
about 2 s after speech began, against about 7 s when waiting for the segment.

## Processing cost (battery)

Processor time used by the page in desktop Chrome, measured with
`npm run soak` on 2026-12-01 (speech engine only, no translation):

| Situation                         | Processor time             |
| --------------------------------- | -------------------------- |
| Listening to silence              | 5 s per 120 s (4%)         |
| Nonstop speech, live previews on  | 58 to 61 s per 180 s (33%) |
| Nonstop speech, live previews off | 34 s per 180 s (19%)       |

Recognising speech is the cost; waiting for it is cheap. Each live preview
re-reads all the speech so far, so previews roughly double the work while
someone talks. What limits that:

- Previews come 1.2 s into a stretch of speech, then 2.4 s later, each gap
  twice the last (`PARTIAL_GROWTH`).
- A preview is skipped when audio has waited more than 0.4 s to be processed
  (`MAX_PARTIAL_LAG_MS`), so a phone that is behind catches up first.
- "Battery saver" on the live screen turns previews off; text then appears
  after each pause, as before v0.7.0.
- Transcript lines are memoised, so the once-a-second timer and each new line
  do not redraw the lines already on screen, and the report is only built when
  copied.

## Memory

Nothing found grows with session length (see the table at the top). What is
held is the models: a 512 MB WebAssembly heap for the speech engine (fixed by
the upstream build), about 128 MB for the Chinese to English model, and
another 128 MB for English to Chinese, loaded only on the first typed
sentence.

## Not verified

- An iPhone. iOS limits memory far more tightly than desktop Chrome, and the
  app holds two models (three after typing English).
