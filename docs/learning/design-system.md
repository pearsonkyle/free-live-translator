# Design system: Paper & Ink

Ported from the Agent Loop Index Space
(`agent-loop-bench/src/agent_loop_bench/space_template/style.css`). The aim is calm and legible:
one accent per screen, plenty of whitespace, chunky but quiet shapes, and motion only in Playful.

Palettes live in `src/design/themes.ts`. `src/app/appearance.ts` writes the chosen theme onto
`<html>` as `--c-*` variables, plus `data-theme`, `data-calm` and `data-motion`. The shared
classes are in one global stylesheet, `src/design/design.css`, rather than CSS Modules. The tokens
below use their short names; the variables in code are `--c-bg`, `--c-surface` and so on.

## Tokens

| Token            | Paper value | Use                                   |
| ---------------- | ----------- | ------------------------------------- |
| `--bg`           | `#E9E6DD`   | Page                                  |
| `--surface`      | `#FBF8F1`   | Cards and panels                      |
| `--ink`          | `#232323`   | Text and borders                      |
| `--soft`         | `#55524B`   | Secondary text                        |
| `--line`         | `#D8D3C8`   | Hairlines                             |
| `--paper`        | `#FFF1C6`   | Highlighted rows, `<mark>`            |
| `--track`        | `#E4E0D5`   | Meter and progress tracks             |
| `--accent`       | `#FFD21E`   | The one accent: key tile, active pill |
| `--accent-ink`   | `#232323`   | Text on the accent                    |
| `--border-w`     | `2px`       | Ink borders                           |
| `--shadow-s/m/l` | 3 / 4 / 6px | Hard offset shadows, no blur          |
| `--radius`       | `14px`      | Cards (12px for chips and buttons)    |

**Fonts** (self-hosted with `@fontsource`): Lilita One for display, Source Sans 3 for body, IBM
Plex Mono for labels and romanisation. Hanzi use system CJK fonts, with a Kai face for display
characters. Every Chinese node carries `lang="zh-Hans"` or `lang="zh-HK"` so the right glyphs are
chosen.

## States and tones

The Space's outcome palette is reused for learning states and tones.

| Learning state | Colour             | Tone         | Colour    | Text on light themes |
| -------------- | ------------------ | ------------ | --------- | -------------------- |
| mastered       | `#3E8E5E`          | T1           | `#EF3E36` | `#BD2A24`            |
| learning       | `#3B7CF6`          | T2           | `#FF9D00` | `#9A5300`            |
| new or due     | `#FF9D00`          | T3           | `#3E8E5E` | `#2E6E48`            |
| lapsed         | `#EF3E36`, hatched | T4           | `#3B7CF6` | `#2558C9`            |
|                |                    | Cantonese T5 | `#8E5BD0` | `#7A45BF`            |
|                |                    | Cantonese T6 | `#178A8A` | `#0F7272`            |

The bright values are for fills and charts. Tone-coloured text uses darker values so that it
passes WCAG AA on every light theme's page, surface and highlight; dark themes have their own
lighter set.

Colour never carries meaning alone: tones also show marks or numbers, and states also show a
label or pattern.

## Themes

Set with `data-theme` on `<html>`. **Auto** follows the system (Paper or Ink).

| Theme              | Page      | Surface   | Ink       | Accent    |
| ------------------ | --------- | --------- | --------- | --------- |
| **Paper**          | `#E9E6DD` | `#FBF8F1` | `#232323` | `#FFD21E` |
| **Jade**           | `#E3EAE4` | `#F8FBF8` | `#1E2A24` | `#2BB58A` |
| **Lantern**        | `#F1E6DE` | `#FFF8F2` | `#2A1F1C` | `#F0643C` |
| **Porcelain** 青花 | `#E4E8F0` | `#F9FAFD` | `#1C2333` | `#3E6BE8` |
| **Ink** (dark)     | `#16161A` | `#222227` | `#EEEAE0` | `#FFD21E` |
| **Midnight Jade**  | `#121917` | `#1B2421` | `#E6F0EA` | `#3CCB9A` |

A unit test (`tests/design/themes.test.ts`) checks WCAG AA contrast (4.5:1) in every theme: ink,
soft, link, shown and warning text and all six tone colours on the page, surface and highlight
colours, and text on the accent.

## Comfort settings (anti-migraine)

- **Calm visuals:** 1px borders, no offset shadows, a muted accent and no hatching.
- **Reduce motion:** follows the system setting by default; removes transitions and celebrations.
- **Text size** and **Hanzi size**, S to XL, as root multipliers.
- Nothing flashes or autoplays. Clips and the For-you feed always start paused.

## Patterns

- **Panel:** surface, 2px ink border, radius 14, `--shadow-m`.
- **Tile:** a stat with a mono uppercase label; the key tile uses the accent.
- **Pill switch:** a row of pills with mono uppercase labels; the active pill is ink with surface
  text. Also used as the mobile tab bar.
- **Meter:** a track with a fill and a label; stacked bars for deck health.
- **Steps:** left-border list items for lesson outlines.
- **Hatched:** diagonal stripes for "needs attention" (lapsed cards, missing strokes).
- **`<mark>`:** highlights one word in a heading.

## Layout

- Mobile first, with breakpoints at 600, 900 and 1200px and a maximum width of 1180px.
- `100dvh`, safe-area padding and 44px touch targets.
- Mobile: a bottom tab bar (Translate · Learn · For you · Review · Me).
- From 900px: a left nav rail. From 1200px: a persistent word panel on reading screens.
- The translator's dock sits above the tab bar using `--tabbar-h`.

## Components

`Panel`, `Tile`, `PillSwitch`, `Chip`, `Meter`, `StackBar`, `Legend`, `Heatmap`, `RubyText`,
`ToneBadge`, `WordSheet`, `EnlargeOverlay`, `AudioButton`, `ExerciseShell`, `LessonNode`,
`StrokePlayer`, `WritingPad`, `ScoreOverlay`, `NeighbourGraph`, `PitchChart`, `Waveform`,
`ClipPlayer`, `ActionRail`, `LineCard`, `SceneView`, `DownloadRow`, `TabBar`, `NavRail`.

Charts are hand-rolled SVG; there is no chart library.
