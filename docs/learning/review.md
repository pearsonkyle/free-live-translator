# Review

Spaced review brings each word back just before it would be forgotten. It is free, never locked,
and works offline. Built in version 0.21.

## Cards

- **One card per word, skill and language**, with the id `word|face|lang` (for example
  `工作|recognise|zh-Hans`). The word key is always the simplified form; Cantonese cards are shown
  in Hong Kong characters.
- **Faces (skills):**

  | Face      | Front          | Back                                         |
  | --------- | -------------- | -------------------------------------------- |
  | Reading   | the characters | readings over each character, audio, meaning |
  | Recall    | the meaning    | the characters with readings                 |
  | Listening | the sound      | characters, readings and meaning             |

  Reading is always on. Recall and Listening are opt-in in Review → Options, and a word gets them
  only after its reading card has graduated. Listening needs a voice for that language. Writing and
  speaking cards follow with the writing scorer and shadowing.

- **Scheduling** uses FSRS through `ts-fsrs` with 90 % target retention, a 10-year maximum interval
  and fuzz. Learning steps are 1 and 10 minutes; a lapse relearns after 10 minutes.
- A card counts as **mature** at an interval of 21 days, as in Anki. A word counts as **known**
  (green underline in the Reader, "words known" on Me) once one of its cards is in review and not
  suspended.

## Decks

| Deck               | Words                                                 |
| ------------------ | ----------------------------------------------------- |
| HSK 1, HSK 2       | the HSK 3.0 lists, most frequent first                |
| Cantonese survival | 116 Hong Kong phrases and words, in groups            |
| My words (Saved)   | words saved from the dictionary, Reader or translator |
| Imported           | lists imported from Anki, Pleco or plain text         |

New words come from the decks that are switched on (by default HSK 1 for Mandarin, Cantonese
survival for Cantonese, both for both). Cards are created only when a new word is first answered,
so turning a deck on costs nothing.

## A session

Order: learning cards that are due → review cards that are due → new words, up to the daily limit
(0–30, default 10), first the words you saved or imported and then words from the decks → cards due
within the next 20 minutes. "Learn 10 more now" lifts the limit for today.

| Key          | Action                     |
| ------------ | -------------------------- |
| Space, Enter | show the answer, then Good |
| 1 2 3 4      | Again, Hard, Good, Easy    |
| Z            | take the last answer back  |
| R            | play the sound again       |

Keys are ignored while typing or while a word sheet is open. Each answer is saved at once with its
review log and the day's XP and minutes (at most 60 seconds an answer), so closing the page loses
nothing.

## Progress (Me)

- Tiles: streak (Playful) or study days (Classic), words known, characters known, minutes.
- The daily goal ring, a study calendar for the last 18 weeks, cards coming up in the next 14 days,
  deck health bars and the share of each HSK level known. Every chart has a table view.
- Streaks and freezes are worked out from the study days alone, so they come out the same on every
  device after combining backups (see [gamification.md](gamification.md)).

## Moving cards

See [offline.md](offline.md#your-progress): backup files, QR transfer, and Anki or Pleco files.
Imported words start as new cards; review history from other apps is not imported.
