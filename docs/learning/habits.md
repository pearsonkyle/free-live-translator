# Your habits, the activity log and the personalised feed (0.29)

Learning apps watch how people use them to keep them coming back. This app keeps a small record
too, but every use of it is shown to the learner, worked out on the device, and can be deleted
with two taps. Nothing about the learner leaves the browser.

## The activity log

A Dexie table, `activity` (database version 2), with one row per visit to an activity page:

| Field                  | Meaning                                                                                                                                |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `kind`                 | `lesson`, `story`, `test`, `review`, `clip`, `scenario` (Talk), `drill` (look-alikes), `tones`, `speak` (shadowing), `write`, `reader` |
| `ref`                  | which one: the lesson, story, test, clip or scenario id, the character written, the tone system                                        |
| `startedAt`, `seconds` | when the visit began, and the time the page was visible (not just open)                                                                |
| `finished`             | whether the activity reached its end                                                                                                   |
| `entry`                | how the page was reached: `link`, `feed` (For you), `plan` (Up next on Learn), later `assistant`                                       |
| `answers`, `mistakes`  | first-try answers and misses, where the activity has answers                                                                           |

- Written by `useActivity(kind, ref)` (`src/features/activity/useActivity.ts`). It counts only the
  time the page is visible (`visibilitychange`), saves when the page is hidden or left, and
  `finish(result)` marks the end with the answer counts.
- A visit shorter than 5 seconds that did not finish is not kept; one visit counts at most an
  hour (`src/data/activity.ts`).
- Included in backup files and merged by id like the other tables. An older backup without it
  still imports.
- **Delete my activity history** (on Your habits and in Settings → Your data) empties the table.
  Progress, review cards and study days are left alone.

## Your habits (`/me/habits`)

Small SVG charts in the Paper & Ink style (`src/features/habits/HabitCharts.tsx`): one hue, thin
columns from one baseline, a readout line that names the pointed (or most telling) value, and a
table under every chart. Weeks or buckets without enough data are drawn as a short tick, not as
zero. The maths is in `src/engines/habits/habits.ts` and is tested on its own.

| Chart                              | From                                   | Notes                                                                                                          |
| ---------------------------------- | -------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| When you study                     | review answers of the last six months  | weekday × hour heatmap; darker is more                                                                         |
| How long a study day is            | study days (`stats`)                   | under 5, 5–10, 10–20, 20–40, 40+ minutes; the median in words                                                  |
| How you come back                  | study days                             | days from one study day to the next: 1, 2, 3–6, 7–13, 14+; the longest break is named with "and you came back" |
| What you open, and what you finish | the activity log                       | a pale bar for what was opened, the solid start of it for what was finished, minutes beside it                 |
| Right first time                   | review answers                         | per week, the share not answered "Again"; weeks under 10 answers left out                                      |
| New words per hour                 | answers to new cards and study minutes | per week; weeks under 10 minutes left out                                                                      |

The tiles above them: days studied, a usual study day (median minutes), a usual visit (median
length) and the chance of studying tomorrow.

### The chance you study tomorrow

The one estimate the app makes about the learner, shown with its inputs and formula:

> Of the past days in the last 60 (from the first study day on) that were like today (studied, or
> not yet), how many were followed by a study day?
>
> chance = (followed + 1) ÷ (similar + 2)

Adding one and two (Laplace's rule of succession) keeps a short history close to a half. Today is
left out of the count because it is not over. The number is never used to send anything.

### How apps hold your attention

The page sets this beside what Duolingo engineers have described in public: a daily estimate of
how likely each learner is to stop (from how the app was opened, lessons done, wrong answers and
crashes), Wi-Fi history and silent mode used to time notifications, and notifications re-written
around what the learner seems to care about. Then it lists what this app does: no notifications,
account, tracking or ads; one estimate, shown above; streaks only in Playful, with nothing lost for
a missed day. A table lists every kind of data kept, where it lives and how to remove it.

## The personalised feed

`src/engines/feed/taste.ts` works out what the For-you feed leans towards; `feedItems.ts` builds
the pages.

- **Signals.** The activity of the last 30 days, before today. Each kind of card maps to the
  activities it leads to: words → lessons, reviews and writing; scenes → clips and Talk;
  look-alike quizzes → the look-alike drill; stories → stories and the Reader.
- **Lean.** For each kind, points = things finished + minutes ÷ 5. The usual mix (words 50 %,
  scenes 20 %, look-alikes 20 %, stories 10 %) predicts a share of the points; the lean is
  (points + 1) ÷ (predicted + 1), kept between ½ and 2. Fewer than three visits and the feed keeps
  the usual mix.
- **Order.** Eight places in every ten are filled by smooth weighted round robin over the leaned
  shares, which keeps to the shares and spreads each kind out. Places 5 and 10 of each page go to
  the two kinds done least, so at least 20 % of the feed is something different and it never
  narrows to one kind.
- **Always there.** The next lesson in the course near the top, the due reviews and the saved
  words, as before.
- **Same all day.** The order is seeded by the day and the lean uses activity before today, so
  coming back from a lesson does not reshuffle the feed.
- **Why this?** Every card has a line that opens on tap: "In the last 30 days you finished 6 of
  the 7 clips and Talk scenes you opened…", "Something you do less often…", "Part of the usual
  mix…" or "The next lesson in the course."

## Me and Settings

- **Me** is now a profile: what is being learned and since when, the progress dashboard, the
  achievements tile, and links to Your habits, Settings, the offline library, backup and transfer,
  and About.
- **Settings** (`/me/settings`) holds every choice in sections: Appearance, Learning (with the new
  review limit and the underline-by-status switch), Voice and speech (the waveform and the voice
  range measured on Tones), Offline (the save-everything switch), Your data (online video, the
  activity history and its delete button) and Interface language. Two columns on wide screens; on
  phones a row of links jumps to each section.
