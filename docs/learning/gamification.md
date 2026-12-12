# Gamification

Game elements are for motivation, never pressure. They appear only in **Playful**; **Classic**
hides them and keeps the same lessons, review and progress.

## Rules

- **No competition.** No leaderboards, leagues or friends lists.
- **No timers** by default. Timed drills are opt-in.
- **No punishment.** No hearts or lives; a missed day never removes anything.
- **No nagging.** No push notifications.
- **No purchases.** Everything is earned by learning, by fixed rules.

## XP

| Action                     | XP  |
| -------------------------- | --- |
| Review card (any grade)    | 1   |
| Lesson exercise, first try | 2   |
| Lesson finished            | 10  |
| Story finished             | 5   |
| Readiness test taken       | 10  |
| Writing score ≥ 70         | 3   |
| Tone drill ≥ 90 %          | 3   |
| Talk scenario finished     | 15  |
| Clip finished              | 5   |

## Daily goal and streak

- **Daily goal**: 10, 20, 30 or 50 XP (or off). A ring fills on the Learn page.
- **Streak**: consecutive local days with the goal met. Days are counted in the learner's time
  zone at the time of study, so travel and daylight-saving changes do not break a streak.
- **Freezes**: one freeze is earned for every 7-day streak (up to 2 held). A missed day uses a
  freeze automatically. Without a freeze the streak simply restarts; nothing else is lost.

### Built so far (0.21)

Review answers earn 1 XP each, recorded in Classic too but shown only in Playful. The goal ring is
on Review and Me. A day counts toward the streak when its goal was met (any XP when the goal is
off); every 7 counted days in a row earn a freeze, up to 2 held; today never breaks the streak
before it is over. The streak and freezes are worked out from the study days alone, so a combined
backup gives the same answer on every device; when two devices had different goals on the same
day, the smaller one counts.

### Built so far (0.22)

Lessons give 2 XP for each question right on the first try and 10 for finishing; a story gives 5
and a readiness test 10. The placement test gives none. Classic records the same XP but does not
show it, and the lesson recap there shows only the score and the words added to review.

## Achievements (0.27)

The 0.26 study buddy's wardrobe was the reward system; in 0.27 its rules became achievements
(`content/achievements.json`, rules in `src/engines/achievements/rules.ts`). Each is a badge drawn
in line art (`BadgeIcon.tsx`) with a ring that fills with progress.

- **Groups.** Course (Foundations, the first unit, HSK 1, the readiness test, a first Cantonese
  unit); words and characters known (10 to all 2,245 HSK 1–3 words, 100 and 500 characters);
  skills (tone accuracy, writing scores, cards reviewed, conversations); and days studied (3 to
  200, counted as different days, never "in a row").
- **Worked out, not stored.** Every achievement is computed from progress, review cards and
  study days, so it survives backup, transfer and merge, and cannot drift. Only the ids already
  shown are kept (`achievements.seen` in meta); the first time, everything already earned counts
  as seen, so an update brings no wall of badges.
- **Not annoying.** New ones appear only on the finish screen of a lesson, test or conversation
  (Playful: up to three badges; Classic: one quiet line), never in the middle of one. There are
  no pop-ups, sounds, notifications, streak warnings, leaderboards, purchases or random drops.
- **Every badge points at something to learn.** **Me → Achievements** shows each group; one not
  yet earned says how to earn it ("Know 150 words: 63 of 150") with a **Go there** link.
- Achievements follow the track: Cantonese ones show only on the Cantonese or Both track.

## Celebrations

A short confetti burst at the end of a lesson, only in Playful and never with Reduce motion.

## Later

Mini-games (tone tennis, radical match), opt-in.
