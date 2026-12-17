# Reusing the cast

[Compare portraits and voice samples](cast-audit.md) before replacing a take or changing a face. Check the speaking and blinking poses at the closest crop. Keep glasses visible over the eyelids and match the mouth edges to the local skin or fur colour.

The [scene gallery](images/series.webp) shows all 82 conversations. Of the original 21, the café, metro and teacher clips use full paintings. The other 18 combine reusable transparent portraits and backgrounds. The illustrations were generated locally with Qwen Image. The browser loads compressed WebP files and draws the animation in SVG.

The [three portrait-based series](../content/clips/series.json) add 48 conversations. Each series has four recurring portraits and four backgrounds. A pair of overlapping SVG clips keeps the shoulders anchored while the head pivots at the collar. The player supplies timing and expression cues. The browser draws vowels, eyelids and local effects such as falling petals. The 187 painted [word illustrations](../src/features/words/art.ts) use the same offline asset directory.

Chapters 2–6 of **Star Cat Maths** each use a locally generated Qwen Image sheet with four panels. [Manga.tsx](../src/features/clips/scene/Manga.tsx) insets each crop, animates quantities and gathers the four panels for a closing quiz. Keep the source at 1280 × 768 with the gutters centred. The scaled planets, chalkboard and transit use coordinates specific to the sheets for chapters 5 and 6. Check those overlays after replacing artwork. The diagrams stay readable when paused or when reduced motion is on.

[ProfessorMo.tsx](../src/features/clips/scene/ProfessorMo.tsx) draws the rooftop in chapter 1 and the classroom in chapters 7–13. The player sends Mo the mouth shape from the playing audio. Check the pointer, pupils, glasses and tail at the closest zoom. The five fish in the basket, fractions and planets are drawn separately so the lesson controls their number and size.

The classroom and library use local Qwen Image Edit passes to clear background figures before placing the cast. Camera changes interpolate from the current view. The player's paused caption stays below the artwork. [Phone](images/paused-390.png) and [desktop](images/paused-1280.png) show the clinic after pausing.

The portrait filter smooths the alpha channel and trims fringe pixels before the neck and coat are drawn. Check hair against a dark set at phone and desktop sizes. The coloured rim lighting in [Echo Protocol](images/qiao.png) belongs to the painting.

## Ghosts and wider shots

Teacher Lin and Xiaoyu share a translucent gradient mask, cool highlights and floating lights. The mask fades the lower edge of each portrait while keeping the eyes and mouth readable. Check [their classroom scene](images/river-12.png) when adjusting the effect.

Each chapter uses one of twelve local Qwen paintings for a full-frame shot. Place the `wide` cue on a different line from the detail panel. The corresponding `wide-*.webp` fills the frame when the voice starts. Select a line long enough to read the image. A paused shot stays visible. Reduced motion keeps the portraits in view.

Chapter 15 in each drama includes a four-panel WebP sheet with new story artwork. [StoryPanel.tsx](../src/features/clips/scene/StoryPanel.tsx) uses the line’s `frame` number to select a panel. Adjacent lines with the same frame keep the camera moving continuously. The effects, including bell ripples, drifting lights and rain, stop on pause. Keep the two holes in the ferry ticket legible when resizing River of Names.

## Illustrated cutaways

Each portrait-based episode has one line with a `cutaway` chosen from the scene schema. The player shows the matching `detail-*.webp` on the listener’s side. Leave space around the subject for the diagonal crop. Keep the speaker and the captions clear. Verify the paused view and reduced motion, which both hide the panel. A line’s optional `hint` supplies the short contextual reading and meaning used on screen and in saved words. The course audit checks character readings across all 874 lines. The unit progression checks apply to the course clips.

## Adding a conversation

1. In [scenes.json](../content/clips/scenes.json), reuse each speaker’s ID. The ID connects the portrait, voice settings and links under **Meet the cast**. Use the bilingual name in the [cast stories](../content/course/stories-cast.json). Document local forms of address in the [cast tests](../tests/features/clips/clips.test.tsx). Set the speaker’s position with `spot`. The portrait and its facial features turn together.
2. Use a setting from [the scene list](../src/content/clips.ts). Check [RetroCel](../src/features/clips/scene/RetroCel.tsx) for shared sets and [SceneArt](../src/features/clips/scene/SceneArt.tsx) for the three full paintings. A new pairing in a setting with its own painting may need a separate background.
3. Include the word to highlight in the spoken line. Play the line at both normal and slow speeds. Check that the vocabulary card leaves faces visible and that the active speaker matches the caption.
4. Check the clip on a narrow phone, in the wider player and with reduced motion. The thumbnail should read clearly with the animation paused.

## Adding a character

- Keep a waist-up three-quarter view, clear space around the hair, dark outlines, warm cel shadows and a neutral expression. Match the existing cast against the gallery. Generate on a blank background. Keep pale clothing and eye whites when removing the outside matte. Clear the gaps between hair strands and the empty parts of glasses. Check the edges against dark purple and a light background. Export a transparent WebP cropped above the uneven bottom of the painting. Register its actual width and height so the player can frame the shoulders without repeating the bottom row of pixels.
- Remove the original mouth ink with nearby skin texture before exporting. The lips are a separate drawing, including at rest. A flat patch behind them will stand out when the face moves.
- Save the image under [public/scenes](../public/scenes/) and register the original pixel coordinates in [portraits.ts](../src/features/clips/scene/portraits.ts). Record the mouth centre, rotation, scale and both eyelids. Check the mirrored view as well.
- Assign an unused Mandarin speaker ID and set pace and pitch in [cast.ts](../src/features/clips/cast.ts). Cantonese uses pace and register variations of Xiaomai. Listen for intelligibility and tone accuracy. Keep reference audio for pronunciation drills unchanged.
- Use retro anime artwork for new scenes, reader covers and vocabulary. Run the clip tests and the production offline test. The latter also decodes the artwork for both languages with the network disabled.

## Reusable props and icons

The 48 transparent WebP cutouts in [public/scenes](../public/scenes) use the
filename pattern `prop-<name>.webp`. Use the original file as an image editing
reference or composite it directly over a scene. Preserve its aspect ratio and
alpha channel. [Explore](../src/app/Explore.tsx) maps the tools to 21 icons.
The 30 [clip props](../src/content/clips.ts) share the book, calendar and bag
with Explore. For a new close-up, set the beat's `prop` to its filename stem
without the prefix. The player animates the card and shows the reading.

<p>
  <img src="../public/scenes/prop-radio.webp" width="95" alt="Red walkie-talkie">
  <img src="../public/scenes/prop-bag.webp" width="95" alt="School bag">
  <img src="../public/scenes/prop-dumplings.webp" width="95" alt="Dumplings">
  <img src="../public/scenes/prop-robot.webp" width="95" alt="Robot">
</p>
