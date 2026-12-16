# Reusing the cast

The [scene gallery](images/cast.webp) shows the 21 bundled conversations in course order. The café, metro and teacher clips use full paintings. The other 18 combine reusable transparent portraits and backgrounds. The illustrations were generated locally with Qwen Image. The browser loads compressed WebP files and draws the animation in SVG.

## Adding a conversation

1. In [scenes.json](../content/clips/scenes.json), reuse each speaker’s ID. The ID connects the portrait, voice settings and links under **Meet the cast**. Names and translations can vary by lesson. Set the speaker’s position with `spot`. The portrait and its facial features turn together.
2. Use a setting from [the scene list](../src/content/clips.ts). Check [RetroCel](../src/features/clips/scene/RetroCel.tsx) for shared sets and [SceneArt](../src/features/clips/scene/SceneArt.tsx) for the three full paintings. A new pairing in a setting with its own painting may need a separate background.
3. Include the word to highlight in the spoken line. Play the line at both normal and slow speeds. Check that the vocabulary card leaves faces visible and that the active speaker matches the caption.
4. Check the clip on a narrow phone, in the wider player and with reduced motion. The thumbnail should read clearly with the animation paused.

## Adding a character

- Keep a waist-up three-quarter view, clear space around the hair, dark outlines, warm cel shadows and a neutral expression. Match the existing cast against the gallery. Prepare a transparent WebP with a height of 640 pixels and enough clothing below the shoulders to cover the bottom of the frame.
- Remove the original mouth ink with nearby skin texture before exporting. The lips are a separate drawing, including at rest. A flat patch behind them will stand out when the face moves.
- Save the image under [public/scenes](../public/scenes/) and register the original pixel coordinates in [portraits.ts](../src/features/clips/scene/portraits.ts). Record the mouth centre, rotation, scale and both eyelids. Check the mirrored view as well.
- Pick a small variation in pace and pitch in [cast.ts](../src/features/clips/cast.ts). The app reuses the installed language voice. Listen for intelligibility and tone accuracy. Keep reference audio for pronunciation drills unchanged.
- Keep the vector appearance in the scene data for Flat and Storybook. Run the clip tests and the production offline test. The latter also decodes the artwork for both languages with the network disabled.
