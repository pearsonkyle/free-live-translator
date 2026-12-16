import series from '../../../content/clips/series.json';
import scenes from '../../../content/clips/scenes.json';
import { clipsSchema, sceneClip, type Clip, type SceneClip } from '../../content/clips';
import { learnTrack } from '../learn/useLearn';

/** The scene clips, bundled so they work offline from the first visit. */
export const SERIES = [
  { id: 'count', name: 'Star Cat Maths', zh: '小猫学数学', theme: '0–10 · + − × ÷ · % · x · 矩阵' },
  { id: 'orbit', name: 'Orbit Pawn', zh: '星际当铺', theme: 'Retro cel' },
  { id: 'river', name: 'River of Names', zh: '小河记事', theme: 'Watercolour' },
  { id: 'echo', name: 'Echo Protocol', zh: '回声档案', theme: 'Neon noir' },
];
export const seriesOf = (id: string) => SERIES.find((s) => id.startsWith(s.id + '-'));
export const SCENE_CLIPS: readonly SceneClip[] = clipsSchema
  .parse({ clips: [...scenes.clips, ...series.clips] })
  .clips.sort(
    (a, b) => Number(a.lang === 'zh-HK') - Number(b.lang === 'zh-HK') || a.level - b.level,
  );

export function findSceneClip(id: string): Clip | null {
  const found = SCENE_CLIPS.find((clip) => clip.id === id);
  return found ? sceneClip(found) : null;
}

/** The scene after this one in the same language, or null at the end. */
export function nextSceneClip(id: string): SceneClip | null {
  const index = SCENE_CLIPS.findIndex((clip) => clip.id === id);
  const lang = SCENE_CLIPS[index]?.lang;
  return (
    SCENE_CLIPS.slice(index + 1).find(
      (clip) => clip.lang === lang && seriesOf(id) === seriesOf(clip.id),
    ) ?? null
  );
}

/** Scenes in the learner's track, in course order. */
export function scenesFor(track: string): readonly SceneClip[] {
  const which = learnTrack(track);
  return SCENE_CLIPS.filter(
    (clip) =>
      which === 'both' || (which === 'cantonese' ? clip.lang === 'zh-HK' : clip.lang === 'zh-Hans'),
  );
}
