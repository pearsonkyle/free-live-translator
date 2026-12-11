import scenes from '../../../content/clips/scenes.json';
import { clipsSchema, sceneClip, type Clip, type SceneClip } from '../../content/clips';
import { learnTrack } from '../learn/useLearn';

/** The scene clips, bundled so they work offline from the first visit. */
export const SCENE_CLIPS: readonly SceneClip[] = clipsSchema.parse(scenes).clips;

export function findSceneClip(id: string): Clip | null {
  const found = SCENE_CLIPS.find((clip) => clip.id === id);
  return found ? sceneClip(found) : null;
}

/** The scene after this one in the same language, or null at the end. */
export function nextSceneClip(id: string): SceneClip | null {
  const index = SCENE_CLIPS.findIndex((clip) => clip.id === id);
  const lang = SCENE_CLIPS[index]?.lang;
  return SCENE_CLIPS.slice(index + 1).find((clip) => clip.lang === lang) ?? null;
}

/** Scenes in the learner's track, in course order. */
export function scenesFor(track: string): readonly SceneClip[] {
  const which = learnTrack(track);
  return SCENE_CLIPS.filter(
    (clip) =>
      which === 'both' || (which === 'cantonese' ? clip.lang === 'zh-HK' : clip.lang === 'zh-Hans'),
  );
}
